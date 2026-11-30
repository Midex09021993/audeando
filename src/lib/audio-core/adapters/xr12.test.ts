import {describe,expect,it} from "vitest";import {XR12Adapter,XR12_DESCRIPTOR} from "./xr12";
describe("XR12 adapter",()=>{const a=new XR12Adapter();
it("identifies Behringer XR12",()=>{expect(XR12_DESCRIPTOR.model).toBe("XR12");expect(XR12_DESCRIPTOR.defaultPort).toBe(10024);});
it("maps USB-return fader",()=>expect(a.encodeControl({channel:"usb:17",control:"fader",value:.65})).toEqual([{address:"/ch/17/mix/fader",args:[.65]}]));
it("maps USB-return mute and balance",()=>{expect(a.encodeControl({channel:"usb:17",control:"mute",value:true})).toEqual([{address:"/ch/17/mix/on",args:[0]}]);expect(a.encodeControl({channel:"usb:17",control:"pan",value:.5})).toEqual([{address:"/ch/17/mix/pan",args:[.5]}]);});
it("clamps values",()=>{expect(a.encodeControl({channel:"input:12",control:"fader",value:2})[0].args).toEqual([1]);expect(a.encodeControl({channel:"input:12",control:"pan",value:-1})[0].args).toEqual([0]);});
it("decodes USB return status",()=>{expect(a.decodeMessage({address:"/ch/17/mix/fader",args:[.4]})).toEqual({channel:"usb:17",control:"fader",value:.4});expect(a.decodeMessage({address:"/ch/17/mix/on",args:[0]})).toEqual({channel:"usb:17",control:"mute",value:true});});
it("rejects invalid channel",()=>expect(()=>a.encodeControl({channel:"input:19",control:"fader",value:.5})).toThrow());});