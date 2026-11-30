import { describe, expect, it } from "vitest";
import { MR18Adapter } from "./mr18";
describe("MR18 adapter mapping", () => {
  const adapter = new MR18Adapter();
  it("maps fader to channel OSC and clamps range", () => { expect(adapter.encodeControl({channel:"input:3",control:"fader",value:1.4})).toEqual([{address:"/ch/03/mix/fader",args:[1]}]); });
  it("maps mute and pan", () => {
    expect(adapter.encodeControl({channel:"1",control:"mute",value:true})[0].address).toBe("/ch/01/mix/on");
    expect(adapter.encodeControl({channel:"1",control:"pan",value:-2})[0].args).toEqual([0]);
  });
  it("rejects invalid channel", () => { expect(()=>adapter.encodeControl({channel:"input:19",control:"fader",value:0.5})).toThrow(); });
  it("decodes state messages", () => { expect(adapter.decodeMessage({address:"/ch/02/mix/pan",args:[0.4]})).toEqual({channel:"input:2",control:"pan",value:0.4}); });
});
