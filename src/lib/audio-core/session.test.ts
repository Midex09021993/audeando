import { describe, expect, it } from "vitest";
import { AudioDeviceSession } from "./session";
import { MR18Adapter } from "./adapters/mr18";
import { decodeOscMessage, encodeOscMessage } from "./osc/codec";
import type { DatagramMessageListener, DatagramTransport } from "./types";

class FakeTransport implements DatagramTransport {
  isOpen = false;
  listener?: DatagramMessageListener;
  sent: Uint8Array[] = [];
  async open(): Promise<void> { this.isOpen = true; }
  async send(data: Uint8Array): Promise<void> {
    if (!this.isOpen) throw new Error("closed");
    this.sent.push(data);
    if (decodeOscMessage(data).address === "/info") {
      queueMicrotask(() => this.emit(encodeOscMessage({ address: "/info", args: ["server", "device", "M-Air", "MR18"] })));
    }
  }
  async close(): Promise<void> { this.isOpen = false; }
  subscribe(listener: DatagramMessageListener): () => void {
    this.listener = listener;
    return () => { this.listener = undefined; };
  }
  emit(data: Uint8Array): void { this.listener?.(data); }
}

describe("AudioDeviceSession", () => {
  it("opens, confirms handshake and sends mapped controls", async () => {
    const transport = new FakeTransport();
    const session = new AudioDeviceSession(new MR18Adapter(), transport);
    await session.connect({ host: "192.168.1.10" });
    expect(session.connection.state).toBe("connected");
    expect(transport.sent.map((packet) => decodeOscMessage(packet).address)).toEqual(["/info", "/xremote"]);
    await session.sendControl({ channel: "input:1", control: "fader", value: 0.5 });
    expect(decodeOscMessage(transport.sent[2]).address).toBe("/ch/01/mix/fader");
    await session.disconnect();
    expect(session.connection.state).toBe("disconnected");
  });

  it("updates shared state from incoming OSC", async () => {
    const transport = new FakeTransport();
    const session = new AudioDeviceSession(new MR18Adapter(), transport);
    await session.connect({ host: "10.0.0.2" });
    transport.emit(new TextEncoder().encode("not osc"));
    transport.emit(encodeOscMessage({ address: "/ch/01/mix/pan", args: [0.5] }));
    expect(session.state.values["input:1:pan"]).toBeCloseTo(0.5);
    await session.disconnect();
  });

  it("fails instead of claiming connection if the mixer does not answer", async () => {
    const transport = new FakeTransport();
    transport.send = async (data: Uint8Array) => {
      if (!transport.isOpen) throw new Error("closed");
      transport.sent.push(data);
    };
    const session = new AudioDeviceSession(new MR18Adapter(), transport);
    await expect(session.connect({ host: "192.168.1.99", timeoutMs: 10 })).rejects.toThrow("did not answer");
    expect(session.connection.state).toBe("error");
  });

  it("cancels a pending handshake when disconnect is requested", async () => {
    const transport = new FakeTransport();
    transport.send = async (data: Uint8Array) => {
      if (!transport.isOpen) throw new Error("closed");
      transport.sent.push(data);
    };
    const session = new AudioDeviceSession(new MR18Adapter(), transport);
    const connecting = session.connect({ host: "192.168.1.20", timeoutMs: 5000 });
    await Promise.resolve();
    await session.disconnect();
    await expect(connecting).rejects.toThrow("cancelled");
    expect(session.connection.state).toBe("disconnected");
    expect(transport.isOpen).toBe(false);
  });

  it("encodes mute as the inverse of channel on", () => {
    const adapter = new MR18Adapter();
    expect(adapter.encodeControl({ channel: "1", control: "mute", value: true })[0].args).toEqual([0]);
    expect(adapter.encodeControl({ channel: "1", control: "mute", value: false })[0].args).toEqual([1]);
  });

  it("requires an active connection to write", async () => {
    const session = new AudioDeviceSession(new MR18Adapter(), new FakeTransport());
    await expect(session.sendControl({ channel: "1", control: "fader", value: 0.4 })).rejects.toThrow("not connected");
  });

  it("runs a complete simulated MR18 session and synchronizes channel values", async () => {
    const { MR18SimulatorTransport } = await import("./osc/simulator-transport");
    const transport = new MR18SimulatorTransport();
    const session = new AudioDeviceSession(new MR18Adapter(), transport);
    await session.connect({ host: "127.0.0.1" });
    expect(session.connection.state).toBe("connected");
    expect(session.state.values["input:1:fader"]).toBeCloseTo(0.72);
    expect(session.state.values["input:18:pan"]).toBeCloseTo(0.5);
    await session.sendControl({ channel: "input:2", control: "fader", value: 0.25 });
    expect(session.state.values["input:2:fader"]).toBeCloseTo(0.25);
    await session.disconnect();
  });

});