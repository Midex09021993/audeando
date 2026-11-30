import { describe, expect, it } from "vitest";
import { decodeOscMessage, encodeOscMessage } from "./codec";
describe("OSC codec", () => {
  it("round-trips float, string and boolean arguments", () => {
    const source = { address: "/ch/01/mix/fader", args: [0.65, "test", true] as const };
    const decoded = decodeOscMessage(encodeOscMessage(source));
    expect(decoded.address).toBe(source.address);
    expect(decoded.args[0]).toBeCloseTo(0.65);
    expect(decoded.args[1]).toBe("test");
    expect(decoded.args[2]).toBe(1);
  });
  it("encodes USB recorder action arguments as OSC integers", () => {
    const encoded = encodeOscMessage({ address: "/-action/recselect", args: [1] });
    const decoded = decodeOscMessage(encoded);
    expect(decoded.args).toEqual([1]);
    const addressBytes = new TextEncoder().encode("/-action/recselect\0").length;\n    const typeTagOffset = Math.ceil(addressBytes / 4) * 4;
    expect(new TextDecoder().decode(encoded.slice(typeTagOffset, typeTagOffset + 4))).toBe(",i\0");
  });
  it("decodes OSC true/false without payload", () => {
    expect(decodeOscMessage(encodeOscMessage({address:"/mute",args:[false]})).args).toEqual([0]);
  });
  it("rejects invalid address", () => { expect(()=>decodeOscMessage(new TextEncoder().encode("bad"))).toThrow(); });
});
