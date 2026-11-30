import type { OscArgument, OscMessage } from "../types";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const integerAddresses = new Set([
  "/-action/recselect",
  "/-action/playtrack",
  "/-stat/tape/state",
]);
function paddedString(value: string): Uint8Array {
  const bytes = encoder.encode(value + "\0");
  const size = Math.ceil(bytes.length / 4) * 4;
  const out = new Uint8Array(size); out.set(bytes); return out;
}
function readString(data: Uint8Array, offset: number): { value: string; next: number } {
  let end = offset; while (end < data.length && data[end] !== 0) end++;
  const value = decoder.decode(data.slice(offset, end));
  return { value, next: Math.ceil((end + 1) / 4) * 4 };
}
export function encodeOscMessage(message: OscMessage): Uint8Array {
  const integerMessage = integerAddresses.has(message.address);
  const tags = "," + message.args.map(arg => typeof arg === "string" ? "s" : typeof arg === "boolean" || integerMessage ? "i" : "f").join("");
  const parts: Uint8Array[] = [paddedString(message.address), paddedString(tags)];
  for (const arg of message.args) {
    if (typeof arg === "string") { parts.push(paddedString(arg)); continue; }
    if (typeof arg === "boolean" || integerMessage) {
      const buffer = new ArrayBuffer(4);
      new DataView(buffer).setInt32(0, typeof arg === "boolean" ? (arg ? 1 : 0) : Math.trunc(arg), false);
      parts.push(new Uint8Array(buffer));
      continue;
    }
    const buffer = new ArrayBuffer(4); new DataView(buffer).setFloat32(0, arg, false); parts.push(new Uint8Array(buffer));
  }
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total); let cursor = 0;
  for (const part of parts) { output.set(part, cursor); cursor += part.length; }
  return output;
}
export function decodeOscMessage(data: Uint8Array): OscMessage {
  const address = readString(data, 0); if (!address.value.startsWith("/")) throw new Error("Invalid OSC address");
  const tags = readString(data, address.next); if (!tags.value.startsWith(",")) throw new Error("Invalid OSC type tag");
  let cursor = tags.next; const args: OscArgument[] = [];
  for (const tag of tags.value.slice(1)) {
    if (tag === "f" || tag === "i") {
      if (cursor + 4 > data.length) throw new Error("Truncated OSC argument");
      const view = new DataView(data.buffer, data.byteOffset + cursor, 4);
      args.push(tag === "f" ? view.getFloat32(0, false) : view.getInt32(0, false)); cursor += 4;
    } else if (tag === "s") { const item = readString(data, cursor); args.push(item.value); cursor = item.next; }
    else if (tag === "T") args.push(true);
    else if (tag === "F") args.push(false);
    else throw new Error(`Unsupported OSC type: ${tag}`);
  }
  return { address: address.value, args };
}
