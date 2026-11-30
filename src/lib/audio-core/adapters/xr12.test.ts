import { describe, expect, it } from "vitest";
import { XR12Adapter, XR12_DESCRIPTOR } from "./xr12";

describe("XR12 adapter", () => {
  const adapter = new XR12Adapter();

  it("identifies Behringer XR12", () => {
    expect(XR12_DESCRIPTOR.model).toBe("XR12");
    expect(XR12_DESCRIPTOR.defaultPort).toBe(10024);
  });

  it("maps USB stereo return fader to the auxiliary return OSC path", () => {
    expect(adapter.encodeControl({ channel: "usb:17", control: "fader", value: 0.65 }))
      .toEqual([{ address: "/rtn/aux/mix/fader", args: [0.65] }]);
  });

  it("maps USB stereo return mute and balance", () => {
    expect(adapter.encodeControl({ channel: "usb:return", control: "mute", value: true }))
      .toEqual([{ address: "/rtn/aux/mix/on", args: [0] }]);
    expect(adapter.encodeControl({ channel: "usb:17", control: "pan", value: 0.5 }))
      .toEqual([{ address: "/rtn/aux/mix/pan", args: [0.5] }]);
  });

  it("keeps physical input OSC paths zero-padded", () => {
    expect(adapter.encodeControl({ channel: "input:1", control: "fader", value: 0.65 }))
      .toEqual([{ address: "/ch/01/mix/fader", args: [0.65] }]);
  });

  it("clamps values", () => {
    expect(adapter.encodeControl({ channel: "input:12", control: "fader", value: 2 })[0].args).toEqual([1]);
    expect(adapter.encodeControl({ channel: "input:12", control: "pan", value: -1 })[0].args).toEqual([0]);
  });

  it("decodes USB return status from /rtn/aux", () => {
    expect(adapter.decodeMessage({ address: "/rtn/aux/mix/fader", args: [0.4] }))
      .toEqual({ channel: "usb:17", control: "fader", value: 0.4 });
    expect(adapter.decodeMessage({ address: "/rtn/aux/mix/on", args: [0] }))
      .toEqual({ channel: "usb:17", control: "mute", value: true });
    expect(adapter.decodeMessage({ address: "/rtn/aux/mix/pan", args: [0.5] }))
      .toEqual({ channel: "usb:17", control: "pan", value: 0.5 });
  });

  it("rejects unsupported XR12 input channels", () => {
    expect(() => adapter.encodeControl({ channel: "input:13", control: "fader", value: 0.5 })).toThrow();
  });

  it("does not map unsupported USB return controls", () => {
    expect(() => adapter.encodeControl({ channel: "usb:17", control: "solo", value: true })).toThrow();
  });
});
