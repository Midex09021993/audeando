import type { DeviceAdapter, ConnectionOptions, ControlValue, OscMessage } from "../types";

/** X-Air/M-Air family adapter. Transport lifecycle is supplied by platform layer. */
export const MR18_DESCRIPTOR = {
  id: "midas-mr18", manufacturer: "Midas", model: "MR18", family: "midas-behringer",
  protocol: "OSC", transport: "native", defaultPort: 10024, discovery: "manual",
  capabilities: ["fader","mute","solo","pan","gain","phantom","eq","gate","compressor","send","scene"],
} as const;
const channelNumber = (id: string) => {
  const match = id.match(/^(?:input:)?(\d{1,2})$/);
  if (!match) throw new Error(`Invalid MR18 input channel id: ${id}`);
  const n = Number(match[1]); if (n < 1 || n > 18) throw new Error("MR18 channel must be 1–18");
  return String(n).padStart(2,"0");
};
const normalizeFader = (v: number) => Math.max(0, Math.min(1, v));
export class MR18Adapter implements DeviceAdapter {
  readonly descriptor = MR18_DESCRIPTOR;
  async connect(_options: ConnectionOptions): Promise<void> { /* platform transport owns socket */ }
  async disconnect(): Promise<void> {}
  async readOnlyProbe(): Promise<boolean> { return false; /* implemented when native transport is bound */ }
  encodeControl(control: ControlValue): readonly OscMessage[] {
    const ch = channelNumber(control.channel); const root = `/ch/${ch}/mix`;
    switch (control.control) {
      case "fader": if(typeof control.value!=="number") throw new Error("Fader value must be numeric"); return [{address:`${root}/fader`,args:[normalizeFader(control.value)]}];
      case "mute": return [{address:`${root}/on`,args:[control.value === true ? 0 : 1]}];
      case "solo": return [{address:`/ch/${ch}/solo`,args:[control.value === true ? 1 : 0]}];
      case "pan": if(typeof control.value!=="number") throw new Error("Pan value must be numeric"); return [{address:`${root}/pan`,args:[Math.max(0,Math.min(1,control.value))]}];
      case "gain": if(typeof control.value!=="number") throw new Error("Gain must be numeric"); return [{address:`/headamp/${ch}/gain`,args:[control.value]}];
      case "phantom": return [{address:`/headamp/${ch}/phantom`,args:[control.value===true ? 1 : 0]}];
      default: throw new Error(`MR18 adapter: control not mapped yet (${control.control})`);
    }
  }
  decodeMessage(message: OscMessage): ControlValue | null {
    // OSC paths arrive with literal forward slashes, e.g. /ch/01/mix/fader.
    const match = message.address.match(/^\/ch\/(\d{2})\/(?:mix\/(fader|on|pan)|solo)$/);
    if (!match || message.args.length === 0) return null;
    const control = match[2] === undefined ? "solo" : match[2] === "on" ? "mute" : match[2] as "fader" | "pan";
    const raw = message.args[0];
    const value = control === "mute" ? raw === 0 || raw === false : control === "solo" ? raw === 1 || raw === true : raw;
    return { channel: `input:${Number(match[1])}`, control, value };
  }
}
