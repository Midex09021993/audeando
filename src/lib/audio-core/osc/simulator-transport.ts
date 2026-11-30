import type { DatagramMessageListener, DatagramTransport, OscMessage } from "../types";
import { decodeOscMessage, encodeOscMessage } from "./codec";

/** Deterministic local MR18-like simulator used for UI/core development without hardware. */
export class MR18SimulatorTransport implements DatagramTransport {
  private opened = false;
  private listeners = new Set<DatagramMessageListener>();
  private values = new Map<string, number>();
  private host = "";
  private port = 0;

  constructor() {
    for (let channel = 1; channel <= 18; channel++) {
      const ch = String(channel).padStart(2, "0");
      this.values.set(`/ch/${ch}/mix/fader`, channel === 1 ? 0.72 : 0.6);
      this.values.set(`/ch/${ch}/mix/on`, 1);
      this.values.set(`/ch/${ch}/mix/pan`, 0.5);\n      this.values.set(`/ch/${ch}/solo`, 0);
    }
  }

  get isOpen(): boolean { return this.opened; }
  get endpoint(): { host: string; port: number } { return { host: this.host, port: this.port }; }

  async open(host: string, port: number): Promise<void> {
    this.host = host; this.port = port; this.opened = true;
  }

  async send(packet: Uint8Array): Promise<void> {
    if (!this.opened) throw new Error("Simulator transport is not open.");
    const message = decodeOscMessage(packet);
    if (message.address === "/info") {
      this.emit({ address: "/info", args: ["AUDEANDO", "Simulator", "M-Air", "MR18"] });
      return;
    }
    if (message.address === "/xremote") {
      for (const [address, value] of this.values) this.emit({ address, args: [value] });
      return;
    }
    if (this.values.has(message.address) && message.args.length) {
      const value = Number(message.args[0]);
      if (!Number.isFinite(value)) return;
      this.values.set(message.address, value);
      this.emit({ address: message.address, args: [value] });
    }
  }

  /** Test/dev helper: simulate external changes from the mixer. */
  setValue(address: string, value: number): void {
    if (!this.values.has(address)) throw new Error(`Unknown simulator control: ${address}`);
    this.values.set(address, value);
    if (this.opened) this.emit({ address, args: [value] });
  }

  getValue(address: string): number | undefined { return this.values.get(address); }

  async close(): Promise<void> { this.opened = false; }
  subscribe(listener: DatagramMessageListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(message: OscMessage): void {
    if (!this.opened) return;
    const packet = encodeOscMessage(message);
    for (const listener of this.listeners) listener(packet);
  }
}
