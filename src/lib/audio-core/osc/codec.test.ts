import { describe, expect, it } from "vitest";
import { decodeOscMessage, encodeOscMessage } from "./codec";
describe("OSC codec", () => {
  it("round-trips float, string and boolean arguments", () => {
    const source = { address: "/ch/01/mix/fader", args: [0.65, "test", true] as const };
    const decoded = decodeOscMessage(encodeOscMessage(source));
    expect(decoded.address).toBe(source.address);
    expect(decoded.args[0]).toBeCloseTo(0.65);
    expect(decoded.args[1]).toBe("test");
    expect(decoded.args[2]).toBe(true);
  });
  it("decodes OSC true/false without payload", () => {
    expect(decodeOscMessage(encodeOscMessage({address:"/mute",args:[false]})).args).toEqual([false]);
  });
  it("rejects invalid address", () => { expect(()=>decodeOscMessage(new TextEncoder().encode("bad"))).toThrow(); });
});
