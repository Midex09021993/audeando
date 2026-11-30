import type { ConnectionListener, ConnectionOptions, ConnectionSnapshot, ControlValue, DeviceAdapter, DatagramTransport, MixerState, StateListener } from "./types";
import { decodeOscMessage, encodeOscMessage } from "./osc/codec";

/**
 * Platform-neutral session orchestration. The native platform supplies the UDP transport.
 * This class owns handshake, remote-change subscription, control writes and state events.
 */
export class AudioDeviceSession {
  private snapshot: ConnectionSnapshot = { state: "disconnected" };
  private mixerState: MixerState = { updatedAt: 0, values: {} };
  private readonly connectionListeners = new Set<ConnectionListener>();
  private readonly stateListeners = new Set<StateListener>();
  private unsubscribeTransport?: () => void;
  private remoteRefreshTimer?: ReturnType<typeof setInterval>;
  private handshakeResolver?: (snapshot: ConnectionSnapshot) => void;
  private handshakeTimer?: ReturnType<typeof setTimeout>;

  constructor(private readonly adapter: DeviceAdapter, private readonly transport: DatagramTransport) {}

  get connection(): ConnectionSnapshot { return this.snapshot; }
  get state(): MixerState { return this.mixerState; }

  onConnection(listener: ConnectionListener): () => void {
    this.connectionListeners.add(listener); listener(this.snapshot);
    return () => this.connectionListeners.delete(listener);
  }
  onState(listener: StateListener): () => void {
    this.stateListeners.add(listener); listener(this.mixerState);
    return () => this.stateListeners.delete(listener);
  }

  private publishConnection(next: ConnectionSnapshot): void {
    this.snapshot = next; for (const listener of this.connectionListeners) listener(next);
  }
  private publishState(): void {
    for (const listener of this.stateListeners) listener(this.mixerState);
  }

  async connect(options: ConnectionOptions): Promise<void> {
    if (this.snapshot.state === "connecting" || this.snapshot.state === "connected") return;
    const port = options.port ?? this.adapter.descriptor.defaultPort ?? 10024;
    this.publishConnection({ state: "connecting", device: this.adapter.descriptor, host: options.host, port });
    try {
      this.unsubscribeTransport = this.transport.subscribe((packet) => this.handlePacket(packet));
      await this.transport.open(options.host, port);
      const handshake = new Promise<ConnectionSnapshot>((resolve, reject) => {
        this.handshakeResolver = resolve;
        this.handshakeTimer = setTimeout(() => reject(new Error("Mixer did not answer /info. Check network, IP and protocol compatibility.")), options.timeoutMs ?? 2500);
      });
      await this.transport.send(encodeOscMessage({ address: "/info", args: [] }));
      await handshake;
      await this.transport.send(encodeOscMessage({ address: "/xremote", args: [] }));
      // X-Air/M-Air remote subscription expires after roughly 10 seconds; refresh at 5 seconds.
      this.remoteRefreshTimer = setInterval(() => {
        if (this.transport.isOpen) void this.transport.send(encodeOscMessage({ address: "/xremote", args: [] })).catch(() => undefined);
      }, 5000);
    } catch (error) {
      this.handshakeResolver = undefined;
      if (this.handshakeTimer) clearTimeout(this.handshakeTimer); this.handshakeTimer = undefined;
      this.unsubscribeTransport?.(); this.unsubscribeTransport = undefined;
      if (this.remoteRefreshTimer) clearInterval(this.remoteRefreshTimer); this.remoteRefreshTimer = undefined;
      await this.transport.close().catch(() => undefined);
      this.publishConnection({ state: "error", device: this.adapter.descriptor, host: options.host, port, lastError: error instanceof Error ? error.message : String(error) });
      throw error;
    }
  }

  async sendControl(control: ControlValue): Promise<void> {
    if (!this.transport.isOpen || this.snapshot.state !== "connected") throw new Error("Mixer is not connected.");
    for (const message of this.adapter.encodeControl(control)) await this.transport.send(encodeOscMessage(message));
  }

  async disconnect(): Promise<void> {
    this.handshakeResolver = undefined;
    if (this.handshakeTimer) clearTimeout(this.handshakeTimer); this.handshakeTimer = undefined;
    this.unsubscribeTransport?.(); this.unsubscribeTransport = undefined;
    if (this.remoteRefreshTimer) clearInterval(this.remoteRefreshTimer); this.remoteRefreshTimer = undefined;
    await this.transport.close();
    this.publishConnection({ state: "disconnected" });
  }

  private handlePacket(packet: Uint8Array): void {
    let message;
    try { message = decodeOscMessage(packet); } catch { return; }
    const now = Date.now();
    if (message.address === "/info" || message.address === "/xinfo" || message.address === "/status") {
      const connected = { ...this.snapshot, state: "connected" as const, lastSeenAt: now };
      this.publishConnection(connected);
      this.handshakeResolver?.(connected); this.handshakeResolver = undefined;
      if (this.handshakeTimer) clearTimeout(this.handshakeTimer); this.handshakeTimer = undefined;
      return;
    }
    const decoded = this.adapter.decodeMessage(message);
    if (!decoded) return;
    const key = `${decoded.channel}:${decoded.control}`;
    this.mixerState = { deviceId: this.adapter.descriptor.id, updatedAt: now, values: { ...this.mixerState.values, [key]: decoded.value } };
    this.publishState();
    this.publishConnection({ ...this.snapshot, lastSeenAt: now });
  }
}
