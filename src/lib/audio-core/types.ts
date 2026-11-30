/** Platform-independent AUDEANDO device communication contracts. */
export type DeviceFamily = "midas-behringer" | "yamaha" | "allen-heath" | "generic";
export type ConnectionState = "disconnected" | "connecting" | "connected" | "reconnecting" | "error";
export type ControlKind = "fader" | "mute" | "solo" | "pan" | "gain" | "phantom" | "eq" | "gate" | "compressor" | "send" | "scene";
export type DeviceId = string;
export type ChannelId = string;

export interface DeviceDescriptor {
  id: DeviceId; manufacturer: string; model: string; family: DeviceFamily;
  protocol: string; capabilities: readonly ControlKind[]; transport: "udp" | "tcp" | "websocket" | "native";
  defaultPort?: number; discovery?: "manual" | "broadcast" | "mdns";
}
export interface ConnectionOptions { host: string; port?: number; timeoutMs?: number; reconnect?: boolean; }
export interface ConnectionSnapshot { state: ConnectionState; device?: DeviceDescriptor; host?: string; port?: number; lastError?: string; lastSeenAt?: number; latencyMs?: number; }
export interface ControlValue { channel: ChannelId; control: ControlKind; value: number | boolean | string; }
export interface MixerState { deviceId?: DeviceId; updatedAt: number; values: Readonly<Record<string, number | boolean | string>>; }
export interface DeviceAdapter {
  readonly descriptor: DeviceDescriptor;
  connect(options: ConnectionOptions): Promise<void>;
  disconnect(): Promise<void>;
  readOnlyProbe(): Promise<boolean>;
  encodeControl(control: ControlValue): readonly OscMessage[];
  decodeMessage(message: OscMessage): ControlValue | null;
}
export interface OscMessage { address: string; args: readonly OscArgument[]; }
export type OscArgument = number | string | boolean;
export type DatagramMessageListener = (data: Uint8Array) => void;
export interface DatagramTransport {
  open(host: string, port: number): Promise<void>;
  send(data: Uint8Array): Promise<void>;
  close(): Promise<void>;
  subscribe(listener: DatagramMessageListener): () => void;
  readonly isOpen: boolean;
}
export type StateListener = (state: MixerState) => void;
export type ConnectionListener = (snapshot: ConnectionSnapshot) => void;
export const controlKey = (channel: ChannelId, control: ControlKind) => `${channel}:${control}`;

export type OscDiagnosticEntry = { id: number; direction: "tx" | "rx"; timestamp: number; address: string; args: readonly OscArgument[]; note?: string };
export type OscDiagnosticListener = (entry: OscDiagnosticEntry) => void;
