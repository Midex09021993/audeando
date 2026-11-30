import { describe, expect, it } from "vitest";
import { MR18SimulatorTransport } from "./simulator-transport";
import { decodeOscMessage, encodeOscMessage } from "./codec";

describe("MR18SimulatorTransport", () => {
  it("responds to info handshake and xremote with 18 channel states", async () => {
    const sim = new MR18SimulatorTransport();
    const received: string[] = [];
    sim.subscribe((packet) => received.push(decodeOscMessage(packet).address));
    await sim.open("127.0.0.1", 10024);
    await sim.send(encodeOscMessage({ address: "/info", args: [] }));
    expect(received).toEqual(["/info"]);
    await sim.send(encodeOscMessage({ address: "/xremote", args: [] }));
    expect(received).toHaveLength(73); // /info + fader/on/pan/solo for 18 inputs
    expect(received).toContain("/ch/18/mix/pan");
  });

  it("echoes writes and supports external state changes", async () => {
    const sim = new MR18SimulatorTransport();
    const packets: ReturnType<typeof decodeOscMessage>[] = [];
    sim.subscribe((packet) => packets.push(decodeOscMessage(packet)));
    await sim.open("127.0.0.1", 10024);
    await sim.send(encodeOscMessage({ address: "/ch/02/mix/fader", args: [0.3] }));
    expect(sim.getValue("/ch/02/mix/fader")).toBeCloseTo(0.3);
    expect(packets.at(-1)?.args[0]).toBeCloseTo(0.3);
    sim.setValue("/ch/02/mix/pan", 0.8);
    expect(packets.at(-1)?.address).toBe("/ch/02/mix/pan");
    expect(packets.at(-1)?.args[0]).toBeCloseTo(0.8);
  });

  it("rejects sends after closing", async () => {
    const sim = new MR18SimulatorTransport();
    await sim.open("host", 10024);
    await sim.close();
    await expect(sim.send(encodeOscMessage({ address: "/info", args: [] }))).rejects.toThrow("not open");
  });
});
