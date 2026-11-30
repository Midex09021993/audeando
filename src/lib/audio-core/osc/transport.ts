import type { DatagramMessageListener, DatagramTransport } from "../types";
/** Native transport is injected by platform integration; web builds intentionally cannot open UDP. */
export class UnsupportedDatagramTransport implements DatagramTransport {
  readonly isOpen = false;
  subscribe(_listener: DatagramMessageListener): () => void { return () => undefined; }
  async open(_host: string, _port: number): Promise<void> { throw new Error("UDP transport unavailable in browser. Use AUDEANDO's native iPad transport."); }
  async send(_data: Uint8Array): Promise<void> { throw new Error("UDP transport is not open."); }
  async close(): Promise<void> {}
}
