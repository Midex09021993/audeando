import { describe, expect, it, vi } from "vitest";
import { NativeBridgeDatagramTransport, type NativeUdpBridge } from "./native-bridge-transport";

function createBridge() {
  let listener: ((payload: number[]) => void) | undefined;
  const bridge = {
    open: vi.fn(async () => undefined),
    send: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    addMessageListener: vi.fn((next: (payload: number[]) => void) => {
      listener = next;
      return () => { listener = undefined; };
    }),
  };
  return { bridge: bridge as NativeUdpBridge, emit: (payload: number[]) => listener?.(payload) };
}

describe("NativeBridgeDatagramTransport", () => {
  it("opens and forwards native packets", async () => {
    const { bridge, emit } = createBridge();
    const transport = new NativeBridgeDatagramTransport(bridge);
    const received: Uint8Array[] = [];
    transport.subscribe((packet) => received.push(packet));
    await transport.open("192.168.1.10", 10024);
    expect(transport.isOpen).toBe(true);
    expect(bridge.open).toHaveBeenCalledWith("192.168.1.10", 10024);
    emit([1, 2, 3]);
    expect(Array.from(received[0])).toEqual([1, 2, 3]);
  });

  it("converts outgoing bytes to bridge payloads", async () => {
    const { bridge } = createBridge();
    const transport = new NativeBridgeDatagramTransport(bridge);
    await transport.open("host", 10024);
    await transport.send(new Uint8Array([9, 8]));
    expect(bridge.send).toHaveBeenCalledWith([9, 8]);
  });

  it("rejects send before open and cleans up failed opening", async () => {
    const { bridge } = createBridge();
    const transport = new NativeBridgeDatagramTransport(bridge);
    await expect(transport.send(new Uint8Array([1]))).rejects.toThrow("not open");
    vi.mocked(bridge.open).mockRejectedValueOnce(new Error("native unavailable"));
    await expect(transport.open("host", 10024)).rejects.toThrow("native unavailable");
    expect(transport.isOpen).toBe(false);
  });

  it("closes native transport", async () => {
    const { bridge } = createBridge();
    const transport = new NativeBridgeDatagramTransport(bridge);
    await transport.open("host", 10024);
    await transport.close();
    expect(transport.isOpen).toBe(false);
    expect(bridge.close).toHaveBeenCalledOnce();
  });
});
