import type { ConnectionListener, ConnectionOptions, ConnectionSnapshot, ControlValue, DeviceAdapter, DatagramTransport, MixerState, OscMessage, StateListener, OscDiagnosticEntry, OscDiagnosticListener } from "./types";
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
  private readonly oscListeners = new Set<(message: OscMessage) => void>();
  private readonly diagnosticListeners = new Set<OscDiagnosticListener>();
  private diagnosticId = 0;
  private unsubscribeTransport?: () => void;
  private remoteRefreshTimer?: ReturnType<typeof setInterval>;
  private handshakeResolver?: (snapshot: ConnectionSnapshot) => void;
  private handshakeRejecter?: (error: Error) => void;
  private handshakeTimer?: ReturnType<typeof setTimeout>;
  private lifecycle = 0;
  private lastProbeAt?: number;
  private handshakeStartedAt?: number;

  constructor(private readonly adapter: DeviceAdapter, private readonly transport: DatagramTransport) {}

  get connection(): ConnectionSnapshot { return this.snapshot; }
  get state(): MixerState { return this.mixerState; }

  onConnection(listener: ConnectionListener): () => void {
    this.connectionListeners.add(listener);
    listener(this.snapshot);
    return () => this.connectionListeners.delete(listener);
  }

  onState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.mixerState);
    return () => this.stateListeners.delete(listener);
  }

  onOsc(listener: (message: OscMessage) => void): () => void {
    this.oscListeners.add(listener);
    return () => this.oscListeners.delete(listener);
  }

  onDiagnostic(listener: OscDiagnosticListener): () => void {
    this.diagnosticListeners.add(listener);
    return () => this.diagnosticListeners.delete(listener);
  }

  private packetDiagnostic(message: OscMessage, packet: Uint8Array, label: string): string {
    const hex = Array.from(packet, byte => byte.toString(16).padStart(2, "0")).join(" ");
    const typetags = "," + message.args.map(arg => typeof arg === "string" ? "s" : typeof arg === "boolean" || message.address === "/-action/recselect" || message.address === "/-action/playtrack" ? "i" : "f").join("");
    return `${label} · OSC ${typetags} · HEX ${hex}`;
  }

  private publishDiagnostic(direction: "tx" | "rx", message: OscMessage, note?: string): void {
    const entry: OscDiagnosticEntry = { id: ++this.diagnosticId, direction, timestamp: Date.now(), address: message.address, args: message.args, note };
    for (const listener of this.diagnosticListeners) listener(entry);
  }

  async sendOsc(message: OscMessage): Promise<void> {
    if (!this.transport.isOpen || this.snapshot.state !== "connected") throw new Error("Mixer is not connected.");
    if (message.address === "/info" || message.address === "/xinfo" || message.address === "/status") this.lastProbeAt = Date.now();
    const packet = encodeOscMessage(message);
    await this.transport.send(packet);
    this.publishDiagnostic("tx", message, this.packetDiagnostic(message, packet, "Envío OSC"));
  }

  private publishConnection(next: ConnectionSnapshot): void {
    this.snapshot = next;
    for (const listener of this.connectionListeners) listener(next);
  }

  private publishState(): void {
    for (const listener of this.stateListeners) listener(this.mixerState);
  }

  private clearHandshake(): void {
    if (this.handshakeTimer) clearTimeout(this.handshakeTimer);
    this.handshakeTimer = undefined;
    this.handshakeResolver = undefined;
    this.handshakeRejecter = undefined;
  }

  private clearRemoteRefresh(): void {
    if (this.remoteRefreshTimer) clearInterval(this.remoteRefreshTimer);
    this.remoteRefreshTimer = undefined;
  }

  async connect(options: ConnectionOptions): Promise<void> {
    if (this.snapshot.state === "connecting" || this.snapshot.state === "connected") return;
    const lifecycle = ++this.lifecycle;
    const port = options.port ?? this.adapter.descriptor.defaultPort ?? 10024;
    this.publishConnection({ state: "connecting", device: this.adapter.descriptor, host: options.host, port });

    try {
      this.unsubscribeTransport = this.transport.subscribe((packet) => this.handlePacket(packet));
      await this.transport.open(options.host, port);
      if (lifecycle !== this.lifecycle) throw new Error("Connection attempt cancelled.");

      const handshake = new Promise<ConnectionSnapshot>((resolve, reject) => {
        this.handshakeResolver = resolve;
        this.handshakeRejecter = reject;
        this.handshakeTimer = setTimeout(
          () => reject(new Error("Mixer did not answer /info. Check network, IP and protocol compatibility.")),
          options.timeoutMs ?? 2500,
        );
      });

      const infoMessage = { address: "/info", args: [] } as const;
      this.handshakeStartedAt = Date.now();
      const infoPacket = encodeOscMessage(infoMessage);
      await this.transport.send(infoPacket);
      this.publishDiagnostic("tx", infoMessage, this.packetDiagnostic(infoMessage, infoPacket, "Handshake"));
      const confirmed = await handshake;
      if (lifecycle !== this.lifecycle) throw new Error("Connection attempt cancelled.");
      if (confirmed.state !== "connected") throw new Error("Mixer handshake was not confirmed.");

      const subscription = { address: "/xremote", args: [] } as const;
      const subscriptionPacket = encodeOscMessage(subscription);
      await this.transport.send(subscriptionPacket);
      this.publishDiagnostic("tx", subscription, this.packetDiagnostic(subscription, subscriptionPacket, "Suscripción"));
      this.clearHandshake();
      this.remoteRefreshTimer = setInterval(() => {
        if (this.transport.isOpen && this.snapshot.state === "connected") {
          const subscription = { address: "/xremote", args: [] } as const;
          const packet = encodeOscMessage(subscription);\n          void this.transport.send(packet).then(() => this.publishDiagnostic("tx", subscription, this.packetDiagnostic(subscription, packet, "Keep-alive"))).catch(() => undefined);
        }
      }, 5000);
    } catch (error) {
      if (lifecycle === this.lifecycle) {
        this.clearHandshake();
        this.unsubscribeTransport?.();
        this.unsubscribeTransport = undefined;
        this.clearRemoteRefresh();
        await this.transport.close().catch(() => undefined);
        this.publishConnection({
          state: "error", device: this.adapter.descriptor, host: options.host, port,
          lastError: error instanceof Error ? error.message : String(error),
        });
      }
      throw error;
    }
  }

  async sendControl(control: ControlValue): Promise<void> {
    if (!this.transport.isOpen || this.snapshot.state !== "connected") throw new Error("Mixer is not connected.");
    for (const message of this.adapter.encodeControl(control)) {
      await this.transport.send(encodeOscMessage(message));
      this.publishDiagnostic("tx", message, `${control.channel} · ${control.control}`);
    }
  }

  async disconnect(): Promise<void> {
    ++this.lifecycle;
    this.handshakeRejecter?.(new Error("Connection attempt cancelled."));
    this.clearHandshake();
    this.unsubscribeTransport?.();
    this.unsubscribeTransport = undefined;
    this.clearRemoteRefresh();
    await this.transport.close();
    this.lastProbeAt = undefined;
    this.publishConnection({ state: "disconnected" });
  }

  private handlePacket(packet: Uint8Array): void {
    let message;
    try { message = decodeOscMessage(packet); } catch { return; }
    this.publishDiagnostic("rx", message);
    for (const listener of this.oscListeners) listener(message);
    const now = Date.now();

    if (message.address === "/info" || message.address === "/xinfo" || message.address === "/status") {
      const measuredAt = this.lastProbeAt ?? this.handshakeStartedAt;
      const connected: ConnectionSnapshot = { ...this.snapshot, state: "connected", lastSeenAt: now, ...(measuredAt !== undefined ? { latencyMs: now - measuredAt } : {}) };
      this.lastProbeAt = undefined;
      this.handshakeStartedAt = undefined;
      this.publishConnection(connected);
      this.handshakeResolver?.(connected);
      this.clearHandshake();
      return;
    }

    const decoded = this.adapter.decodeMessage(message);
    if (!decoded) return;
    const key = `${decoded.channel}:${decoded.control}`;
    this.mixerState = {
      deviceId: this.adapter.descriptor.id,
      updatedAt: now,
      values: { ...this.mixerState.values, [key]: decoded.value },
    };
    this.publishState();
    this.publishConnection({ ...this.snapshot, lastSeenAt: now });
  }
}
