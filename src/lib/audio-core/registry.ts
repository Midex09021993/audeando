import type { DeviceDescriptor } from "./types";
import { XR12_DESCRIPTOR } from "./adapters/xr12";
export const deviceRegistry: readonly DeviceDescriptor[] = [XR12_DESCRIPTOR];
export function getDeviceDescriptor(id: string): DeviceDescriptor | undefined { return deviceRegistry.find(device=>device.id===id); }
export function listDevices(): readonly DeviceDescriptor[] { return deviceRegistry; }
