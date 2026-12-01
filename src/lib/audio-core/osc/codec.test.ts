import { describe, expect, it } from "vitest";
import { decodeOscMessage, encodeOscMessage } from "./codec";

function getTypeTag(encoded: Uint8Array, address: string): string {
  const addressBytes = new TextEncoder().encode(address + "\0").length;
  const typeTagOffset = Math.ceil(addressBytes / 4) * 4;
  return new TextDecoder().decode(encoded.slice(typeTagOffset, typeTagOffset + 4));
}

describe("OSC codec", () => {
  it("round-trips float, string and boolean arguments", () => {
    const source = { address: "/ch/01/mix/fader", args: [0.65, "test", true] as const };
    const decoded = decodeOscMessage(encodeOscMessage(source));
    expect(decoded.address).toBe(source.address);
    expect(decoded.args[0]).toBeCloseTo(0.65);
    expect(decoded.args[1]).toBe("test");
    expect(decoded.args[2]).toBe(1);
  });

  it("encodes USB recorder selection and track navigation as OSC integers", () => {
    for (const address of ["/-action/recselect", "/-action/playtrack"]) {
      const encoded = encodeOscMessage({ address, args: [1] });
      expect(decodeOscMessage(encoded).args).toEqual([1]);
      expect(getTypeTag(encoded, address)).toBe(",i\0\0");
    }
  });

  it("encodes XR12 USB recorder transport state as OSC integer, not float", () => {
    for (const state of [0, 1, 2, 6]) {
      const address = "/-stat/tape/state";
      const encoded = encodeOscMessage({ address, args: [state] });
      expect(decodeOscMessage(encoded).args).toEqual([state]);
      expect(getTypeTag(encoded, address)).toBe(",i\0\0");
    }
  });

  it("decodes OSC true/false without payload", () => {
    expect(decodeOscMessage(encodeOscMessage({address:"/mute",args:[false]})).args).toEqual([0]);
  });
  it("rejects invalid address", () => { expect(()=>decodeOscMessage(new TextEncoder().encode("bad"))).toThrow(); });
});
