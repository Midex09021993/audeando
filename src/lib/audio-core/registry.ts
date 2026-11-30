import type { DeviceDescriptor } from "./types";
import { MR18_DESCRIPTOR } from "./adapters/mr18";
export const deviceRegistry: readonly DeviceDescriptor[] = [MR18_DESCRIPTOR];
export function getDeviceDescriptor(id: string): DeviceDescriptor | undefined { return deviceRegistry.find(device=>device.id===id); }
export function listDevices(): readonly DeviceDescriptor[] { return deviceRegistry; }
