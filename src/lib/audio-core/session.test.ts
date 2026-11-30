import { describe, expect, it } from "vitest";
import { AudioDeviceSession } from "../session";
import { MR18Adapter } from "./mr18";
import { decodeOscMessage } from "../osc/codec";
import type { DatagramMessageListener, DatagramTransport } from "../../types";

class FakeTransport implements DatagramTransport {
  isOpen = false;
  listener?: DatagramMessageListener;
  sent: Uint8Array[] = [];
  async open(): Promise<void> { this.isOpen = true; }
  async send(data: Uint8Array): Promise<void> { if (!this.isOpen) throw new Error("closed"); this.sent.push(data); }
  async close(): Promise<void> { this.isOpen = false; }
  subscribe(listener: DatagramMessageListener): () => void { this.listener = listener; return () => { this.listener = undefined; }; }
  emit(data: Uint8Array): void { this.listener?.(data); }
}

describe("AudioDeviceSession", () => {
  it("opens, sends protocol handshake and sends mapped controls", async () => {
    const transport = new FakeTransport();
    const session = new AudioDeviceSession(new MR18Adapter(), transport);
    await session.connect({ host: "192.168.1.10" });
    expect(session.connection.state).toBe("connected");
    expect(transport.sent.map((packet) => decodeOscMessage(packet).address)).toEqual(["/info", "/xremote"]);
    await session.sendControl({ channel: "input:1", control: "fader", value: 0.5 });
    expect(decodeOscMessage(transport.sent[2]).address).toBe("/ch/01/mix/fader");
  });
  it("updates shared state from incoming OSC", async () => {
    const transport = new FakeTransport();
    const session = new AudioDeviceSession(new MR18Adapter(), transport);
    await session.connect({ host: "10.0.0.2" });
    transport.emit(new TextEncoder().encode("not osc"));
    transport.emit(new Uint8Array([47,99,104,47,48,49,47,109,105,120,47,112,97,110,0,0,0,0,44,102,0,0,0,0,63,0,0,0]));
    expect(session.state.values["input:1:pan"]).toBeCloseTo(0.5);
  });
  it("requires an active connection to write", async () => {
    const session = new AudioDeviceSession(new MR18Adapter(), new FakeTransport());
    await expect(session.sendControl({ channel: "1", control: "fader", value: 0.4 })).rejects.toThrow("not connected");
  });
});
