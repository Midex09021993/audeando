import type { DatagramMessageListener, DatagramTransport } from "../types";

/** Browser transport relays OSC packets through AUDEANDO's Windows UDP bridge. */
export class WindowsBridgeDatagramTransport implements DatagramTransport {
  private socket: WebSocket | null = null;
  private opened = false;
  private listeners = new Set<DatagramMessageListener>();
  private openReject?: (error: Error) => void;
  private readyTimer?: ReturnType<typeof setTimeout>;

  constructor(private readonly bridgeUrl: string) {}
  get isOpen(): boolean { return this.opened; }

  async open(host: string, port: number): Promise<void> {
    await this.close();
    if (!/^wss?:\/\//.test(this.bridgeUrl)) throw new Error("Bridge URL must start with ws:// or wss://");
    const socket = new WebSocket(this.bridgeUrl);
    socket.binaryType = "arraybuffer";
    this.socket = socket;
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        if (this.readyTimer) clearTimeout(this.readyTimer);
        this.readyTimer = undefined;
        this.openReject = undefined;
        if (error) reject(error);
        else resolve();
      };
      this.openReject = finish;
      this.readyTimer = setTimeout(() => finish(new Error("Windows bridge did not respond. Check that it is running and reachable.")), 5000);
      socket.onopen = () => socket.send(JSON.stringify({ type: "connect", host, port }));
      socket.onerror = () => finish(new Error("Could not connect to AUDEANDO Windows bridge."));
      socket.onclose = (event) => {
        this.opened = false;
        finish(new Error(event.reason || "Windows bridge connection closed."));
      };
      socket.onmessage = (event) => {
        if (typeof event.data === "string") {
          try {
            const message = JSON.parse(event.data) as { type?: string; error?: string };
            if (message.type === "ready") { this.opened = true; finish(); }
            else if (message.type === "error") finish(new Error(message.error || "Bridge error."));
          } catch { /* Ignore malformed text messages. */ }
          return;
        }
        const deliver = (packet: Uint8Array) => { for (const listener of this.listeners) listener(packet); };
        if (event.data instanceof ArrayBuffer) deliver(new Uint8Array(event.data));
        else if (event.data instanceof Blob) void event.data.arrayBuffer().then(buffer => deliver(new Uint8Array(buffer)));
      };
    });
  }

  async send(data: Uint8Array): Promise<void> {
    if (!this.opened || !this.socket || this.socket.readyState !== WebSocket.OPEN) throw new Error("Windows bridge is not connected.");
    this.socket.send(new Uint8Array(data));
  }

  async close(): Promise<void> {
    this.opened = false;
    if (this.readyTimer) clearTimeout(this.readyTimer);
    this.readyTimer = undefined;
    this.openReject?.(new Error("Bridge connection cancelled."));
    this.openReject = undefined;
    const socket = this.socket;
    this.socket = null;
    if (socket) { socket.onclose = null; socket.close(); }
  }

  subscribe(listener: DatagramMessageListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
