import type { DeviceAdapter, ConnectionOptions, ControlValue, OscMessage } from "../types";

export const XR12_DESCRIPTOR = {
  id: "behringer-xr12",
  manufacturer: "Behringer",
  model: "XR12",
  family: "midas-behringer",
  protocol: "OSC",
  transport: "native",
  defaultPort: 10024,
  discovery: "manual",
  capabilities: ["fader", "mute", "solo", "pan", "gain", "phantom", "eq", "gate", "compressor", "send", "scene"],
} as const;

const isUsbReturn = (id: string) => id === "usb:17" || id === "usb:return";
const channelNumber = (id: string) => {
  const match = id.match(/^(?:input:)?(\\d{1,2})$/);
  if (!match) throw new Error(`Invalid XR12 channel id: ${id}`);
  const number = Number(match[1]);
  if (number < 1 || number > 12) throw new Error("XR12 input channel must be 1–12");
  return String(number).padStart(2, "0");
};
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));

export class XR12Adapter implements DeviceAdapter {
  readonly descriptor = XR12_DESCRIPTOR;

  async connect(_options: ConnectionOptions): Promise<void> {}
  async disconnect(): Promise<void> {}
  async readOnlyProbe(): Promise<boolean> { return false; }

  encodeControl(control: ControlValue): readonly OscMessage[] {
    const usb = isUsbReturn(control.channel);
    const root = usb ? "/rtn/aux/mix" : `/ch/${channelNumber(control.channel)}/mix`;

    switch (control.control) {
      case "fader":
        if (typeof control.value !== "number") throw new Error("Fader value must be numeric");
        return [{ address: `${root}/fader`, args: [clamp(control.value)] }];
      case "mute":
        return [{ address: `${root}/on`, args: [control.value === true ? 0 : 1] }];
      case "solo":
        if (usb) throw new Error("Solo is not mapped for the XR12 USB stereo return");
        return [{ address: `/ch/${channelNumber(control.channel)}/solo`, args: [control.value === true ? 1 : 0] }];
      case "pan":
        if (typeof control.value !== "number") throw new Error("Pan/balance value must be numeric");
        return [{ address: `${root}/pan`, args: [clamp(control.value)] }];
      case "gain":
        if (usb) throw new Error("Gain is not available on the XR12 USB stereo return");
        if (typeof control.value !== "number") throw new Error("Gain must be numeric");
        return [{ address: `/headamp/${channelNumber(control.channel)}/gain`, args: [control.value] }];
      case "phantom":
        if (usb) throw new Error("Phantom power is not available on the XR12 USB stereo return");
        return [{ address: `/headamp/${channelNumber(control.channel)}/phantom`, args: [control.value === true ? 1 : 0] }];
      default:
        throw new Error(`XR12 adapter: control not mapped (${control.control})`);
    }
  }

  decodeMessage(message: OscMessage): ControlValue | null {
    const usbMatch = message.address.match(/^\\/rtn\\/aux\\/mix\\/(fader|on|pan)$/);
    const channelMatch = message.address.match(/^\\/ch\\/(\\d{2})\\/(?:mix\\/(fader|on|pan)|solo)$/);
    const match = usbMatch ?? channelMatch;
    if (!match || !message.args.length) return null;

    const usb = Boolean(usbMatch);
    const channel = usb ? "usb:17" : `input:${Number(channelMatch![1])}`;
    const controlName = usbMatch ? usbMatch[1] : channelMatch![2] ?? "solo";
    const control: "solo" | "mute" | "fader" | "pan" = controlName === "on" ? "mute" : controlName as "solo" | "fader" | "pan";
    const raw = message.args[0];
    const value = control === "mute" ? raw === 0 || raw === false : control === "solo" ? raw === 1 || raw === true : raw;
    return { channel, control, value };
  }
}
