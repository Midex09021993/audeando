import { AudioDeviceSession } from "./session";
import { XR12Adapter } from "./adapters/xr12";
import { WindowsBridgeDatagramTransport } from "./osc/windows-bridge-transport";
import { NativeBridgeDatagramTransport } from "./osc/native-bridge-transport";
import { getNativeUdpBridge } from "./osc/native-runtime";
import type { ConnectionSnapshot, MixerState } from "@/lib/audio-core/types";

const DEFAULT_BRIDGE = "ws://127.0.0.1:8765";

export type UsbPlaybackSnapshot = { state: number | null; file: string; elapsed: number; selectedIndex: number | null; updatedAt: number };
const USB_PLAYBACK_KEY = "audeando.xr12.usbPlayback";
const usbPlaybackListeners = new Set<(snapshot: UsbPlaybackSnapshot) => void>();
const initialUsbPlayback: UsbPlaybackSnapshot = { state: null, file: "", elapsed: 0, selectedIndex: null, updatedAt: 0 };

function readUsbPlayback(): UsbPlaybackSnapshot {
  if (typeof window === "undefined") return initialUsbPlayback;
  try {
    const stored = window.localStorage.getItem(USB_PLAYBACK_KEY);
    if (!stored) return initialUsbPlayback;
    const parsed = JSON.parse(stored) as Partial<UsbPlaybackSnapshot>;
    return { ...initialUsbPlayback, ...parsed };
  } catch { return initialUsbPlayback; }
}

let usbPlaybackSnapshot = readUsbPlayback();

export function getUsbPlaybackSnapshot(): UsbPlaybackSnapshot { return usbPlaybackSnapshot; }

export function subscribeUsbPlayback(listener: (snapshot: UsbPlaybackSnapshot) => void): () => void {
  usbPlaybackListeners.add(listener);
  listener(usbPlaybackSnapshot);
  return () => usbPlaybackListeners.delete(listener);
}

export function publishUsbPlayback(update: Partial<UsbPlaybackSnapshot>): void {
  usbPlaybackSnapshot = { ...usbPlaybackSnapshot, ...update, updatedAt: Date.now() };
  if (typeof window !== "undefined") {
    try { window.localStorage.setItem(USB_PLAYBACK_KEY, JSON.stringify(usbPlaybackSnapshot)); } catch { /* storage may be unavailable */ }
  }
  usbPlaybackListeners.forEach(listener => listener(usbPlaybackSnapshot));
}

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
