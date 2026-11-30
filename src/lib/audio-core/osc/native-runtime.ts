import type { NativeUdpBridge } from "./native-bridge-transport";

/**
 * Optional native UDP bridge injected by the iPad wrapper.
 * The browser/PWA intentionally has no UDP fallback.
 */
declare global {
  interface Window {
    audeandoNativeUdp?: NativeUdpBridge;
  }
}

export function getNativeUdpBridge(): NativeUdpBridge | null {
  if (typeof window === "undefined") return null;
  return window.audeandoNativeUdp ?? null;
}

export function isNativeUdpAvailable(): boolean {
  return getNativeUdpBridge() !== null;
}
