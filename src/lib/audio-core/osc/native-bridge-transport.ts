import type { DatagramMessageListener, DatagramTransport } from "../types";

/** Native iPad shell (WKWebView) owns UDP sockets; web code only uses this bridge. */
export interface NativeUdpBridge {
  open(host: string, port: number): Promise<void>;
  send(payload: number[]): Promise<void>;
  close(): Promise<void>;
  addMessageListener(listener: (payload: number[]) => void): () => void;
}

export class NativeBridgeDatagramTransport implements DatagramTransport {
  private opened = false;
  private listeners = new Set<DatagramMessageListener>();
  private removeBridgeListener?: () => void;

  constructor(private readonly bridge: NativeUdpBridge) {}
  get isOpen(): boolean { return this.opened; }

  async open(host: string, port: number): Promise<void> {
    if (this.opened) await this.close();
    this.removeBridgeListener = this.bridge.addMessageListener((payload) => {
      const packet = Uint8Array.from(payload);
      for (const listener of this.listeners) listener(packet);
    });
    try {
      await this.bridge.open(host, port);
      this.opened = true;
    } catch (error) {
      this.removeBridgeListener?.();
      this.removeBridgeListener = undefined;
      throw error;
    }
  }

  async send(data: Uint8Array): Promise<void> {
    if (!this.opened) throw new Error("Native UDP transport is not open.");
    await this.bridge.send(Array.from(data));
  }

  async close(): Promise<void> {
    this.opened = false;
    this.removeBridgeListener?.();
    this.removeBridgeListener = undefined;
    await this.bridge.close();
  }

  subscribe(listener: DatagramMessageListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
