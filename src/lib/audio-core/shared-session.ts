import { AudioDeviceSession } from "./session";
import { XR12Adapter } from "./adapters/xr12";
import { WindowsBridgeDatagramTransport } from "./osc/windows-bridge-transport";
import { NativeBridgeDatagramTransport } from "./osc/native-bridge-transport";
import { getNativeUdpBridge } from "./osc/native-runtime";
import type { ConnectionSnapshot, MixerState } from "@/lib/audio-core/types";

const DEFAULT_BRIDGE = "ws://127.0.0.1:8765";
let sharedSession: AudioDeviceSession | null = null;
let sharedBridgeUrl = DEFAULT_BRIDGE;

export function getSharedMixerSession(bridgeUrl = sharedBridgeUrl): AudioDeviceSession {
  const requestedBridgeUrl = bridgeUrl?.trim() || DEFAULT_BRIDGE;
  if (sharedSession) {
    if (sharedSession.connection.state === "connected" || sharedSession.connection.state === "connecting") return sharedSession;
    if (requestedBridgeUrl !== sharedBridgeUrl) {
      sharedSession = null;
    } else {
      return sharedSession;
    }
  }
  sharedBridgeUrl = requestedBridgeUrl;
  const native = getNativeUdpBridge();
  const transport = native ? new NativeBridgeDatagramTransport(native) : new WindowsBridgeDatagramTransport(sharedBridgeUrl);
  sharedSession = new AudioDeviceSession(new XR12Adapter(), transport);
  return sharedSession;
}

export function getSharedMixerSnapshot(): ConnectionSnapshot {
  return sharedSession?.connection ?? { state: "disconnected" };
}

export function getSharedMixerState(): MixerState {
  return sharedSession?.state ?? { updatedAt: 0, values: {} };
}

export async function disconnectSharedMixer(): Promise<void> {
  if (sharedSession) await sharedSession.disconnect();
}

export const sharedMixerBridgeDefault = DEFAULT_BRIDGE;
