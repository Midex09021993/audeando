import { AudioDeviceSession } from "./session";\nimport { MR18Adapter } from "./adapters/mr18";\nimport { WindowsBridgeDatagramTransport } from "./osc/windows-bridge-transport";\nimport { NativeBridgeDatagramTransport } from "./osc/native-bridge-transport";\nimport { getNativeUdpBridge } from "./osc/native-runtime";
import type { ConnectionSnapshot, MixerState } from "@/lib/audio-core/types";

const DEFAULT_BRIDGE = "ws://127.0.0.1:8765";
let sharedSession: AudioDeviceSession | null = null;
let sharedBridgeUrl = DEFAULT_BRIDGE;

export function getSharedMixerSession(bridgeUrl = sharedBridgeUrl): AudioDeviceSession {
  if (sharedSession) {
    if (sharedSession.connection.state !== "connected" && sharedSession.connection.state !== "connecting" && bridgeUrl !== sharedBridgeUrl) {
      void sharedSession.disconnect();
      sharedSession = null;
    } else {
      return sharedSession;
    }
  }
  sharedBridgeUrl = bridgeUrl || DEFAULT_BRIDGE;
  const native = getNativeUdpBridge();
  const transport = native ? new NativeBridgeDatagramTransport(native) : new WindowsBridgeDatagramTransport(sharedBridgeUrl);
  sharedSession = new AudioDeviceSession(new MR18Adapter(), transport);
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
