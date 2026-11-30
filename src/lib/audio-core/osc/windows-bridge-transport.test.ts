import { describe, expect, it, vi } from "vitest";
import { WindowsBridgeDatagramTransport } from "./windows-bridge-transport";

class FakeWebSocket {
  static OPEN = 1;
  readyState = 0;
  binaryType = "";
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((event: { reason: string }) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  sent: (string | Uint8Array)[] = [];
  constructor(public url: string) { queueMicrotask(() => { this.readyState=1; this.onopen?.(); }); }
  send(data: string | Uint8Array) { this.sent.push(data); }
  close() { this.readyState=3; this.onclose?.({reason:""}); }
}
describe("WindowsBridgeDatagramTransport", () => {
  it("configures the target and sends/receives OSC binary packets", async () => {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const transport = new WindowsBridgeDatagramTransport("ws://127.0.0.1:8765");
    const listener = vi.fn();
    transport.subscribe(listener);
    const opening = transport.open("192.168.1.20",10024);
    await new Promise(resolve => setTimeout(resolve, 0));
    const socket = (transport as unknown as {socket: FakeWebSocket}).socket;
    expect(socket.sent[0]).toBe(JSON.stringify({type:"connect",host:"192.168.1.20",port:10024}));
    socket.onmessage?.({data:JSON.stringify({type:"ready"})});
    await opening;
    expect(transport.isOpen).toBe(true);
    const packet = new Uint8Array([1,2,3]);
    await transport.send(packet);
    expect(socket.sent[1]).toEqual(packet);
    socket.onmessage?.({data:packet.buffer});
    expect(listener).toHaveBeenCalledWith(packet);
    await transport.close();
    vi.unstubAllGlobals();
  });
});
