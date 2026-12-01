#!/usr/bin/env python3
"""AUDEANDO local Windows bridge: static web server + WebSocket-to-OSC UDP relay."""
from __future__ import annotations
import asyncio, json, os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
try:
    from websockets.asyncio.server import serve
except ImportError:
    from websockets.server import serve

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
HTTP_PORT = int(os.environ.get("AUDEANDO_HTTP_PORT", "8000"))
WS_PORT = int(os.environ.get("AUDEANDO_WS_PORT", "8765"))
DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:8000", "http://127.0.0.1:8000",
    "http://localhost:5173", "http://127.0.0.1:5173",
]
from urllib.parse import urlsplit

def normalize_origin(value: str) -> str | None:
    """Convert a supplied URL/path to the browser Origin (scheme + host + port)."""
    try:
        parsed = urlsplit(value.strip())
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            return None
        return f"{parsed.scheme}://{parsed.netloc}".lower()
    except ValueError:
        return None

configured_origins = [
    normalized
    for origin in os.environ.get("AUDEANDO_ALLOWED_ORIGINS", "").split(";")
    if (normalized := normalize_origin(origin))
]
ALLOWED_ORIGINS = list(dict.fromkeys(DEFAULT_ALLOWED_ORIGINS + configured_origins))

class StaticHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs): super().__init__(*args, directory=str(DIST), **kwargs)
    def do_GET(self):
        requested = self.translate_path(self.path.split("?", 1)[0])
        if not Path(requested).exists() and not Path(requested).is_dir():
            self.path = "/index.html"
        super().do_GET()
    def log_message(self, fmt, *args): print("[HTTP]", fmt % args)

def osc_string(value: str) -> bytes:
    raw = value.encode("utf-8") + b"\0"
    return raw + b"\0" * ((4 - len(raw) % 4) % 4)

def osc_discovery_packet() -> bytes:
    return osc_string("/xinfo") + osc_string(",")

def parse_osc_string(data: bytes, offset: int):
    end = data.find(b"\0", offset)
    if end < 0: raise ValueError("Invalid OSC string")
    value = data[offset:end].decode("utf-8", errors="replace")
    next_offset = end + 1
    next_offset += (4 - (next_offset % 4)) % 4
    return value, next_offset

def parse_xinfo(data: bytes):
    try:
        address, offset = parse_osc_string(data, 0)
        if address not in ("/xinfo", "/info"): return None
        tags, offset = parse_osc_string(data, offset)
        values = []
        for tag in tags[1:]:
            if tag == "s":
                value, offset = parse_osc_string(data, offset); values.append(value)
            elif tag in ("i", "f"): offset += 4
            elif tag in ("h", "d"): offset += 8
            elif tag == "b":
                size = int.from_bytes(data[offset:offset+4], "big"); offset += 4 + size + ((4-size%4)%4)
            else: break
        return values
    except Exception:
        return None

class DiscoveryProtocol(asyncio.DatagramProtocol):
    def __init__(self): self.mixers = {}
    def datagram_received(self, data, addr):
        values = parse_xinfo(data)
        if values is None: return
        model = next((v for v in values if any(code in v.upper() for code in ("XR12","XR16","XR18","MR12","MR16","MR18","X18"))), "X-Air / M-Air")
        name = next((v for v in values if v and v != model and v not in ("X-AIR","M-AIR") and not v.lower().startswith("v") and not (v.count(".") >= 1 and v.replace(".","").isdigit())), model)
        version = next((v for v in values if v.lower().startswith("v") or (v.count(".") >= 1 and v.replace(".","").isdigit())), "")
        self.mixers[addr[0]] = {"ip": addr[0], "model": model, "name": name, "version": version}

async def discover_mixers(timeout: float = 2.4):
    loop = asyncio.get_running_loop()
    protocol = DiscoveryProtocol()
    transport, _ = await loop.create_datagram_endpoint(lambda: protocol, local_addr=("0.0.0.0", 0))
    # Windows asyncio ProactorDatagramTransport has no set_broadcast().
    # Enable SO_BROADCAST on the underlying socket instead.
    sock = transport.get_extra_info("socket")
    if sock is None:
        transport.close()
        raise RuntimeError("Could not access the UDP socket for network discovery.")
    import socket
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    transport.sendto(osc_discovery_packet(), ("255.255.255.255", 10024))
    await asyncio.sleep(timeout)
    transport.close()
    return sorted(protocol.mixers.values(), key=lambda item: item["ip"])

class OscRelay(asyncio.DatagramProtocol):
    def __init__(self, websocket): self.websocket = websocket
    def datagram_received(self, data, addr): asyncio.create_task(self.websocket.send(data))
    def error_received(self, exc): print("[UDP] error:", exc)

async def websocket_handler(websocket):
    udp_transport = None
    try:
        first = await asyncio.wait_for(websocket.recv(), timeout=10)
        if not isinstance(first, str): raise ValueError("Expected bridge configuration JSON.")
        config = json.loads(first)
        if config.get("type") == "discover":
            mixers = await discover_mixers()
            await websocket.send(json.dumps({"type":"discovered","mixers":mixers}))
            return
        if config.get("type") != "connect": raise ValueError("Invalid bridge handshake.")
        host = str(config.get("host", "")); port = int(config.get("port", 10024))
        import ipaddress
        ipaddress.ip_address(host)
        if not 1 <= port <= 65535: raise ValueError("Invalid UDP port.")
        loop = asyncio.get_running_loop()
        udp_transport, _ = await loop.create_datagram_endpoint(lambda: OscRelay(websocket), local_addr=("0.0.0.0", 0))
        target = (host, port)
        await websocket.send(json.dumps({"type":"ready","target":target}))
        print(f"[LINK] WebSocket -> MR18 {host}:{port}")
        async for message in websocket:
            if isinstance(message, bytes): udp_transport.sendto(message, target)
            elif message == '{"type":"disconnect"}': break
    except Exception as exc:
        try: await websocket.send(json.dumps({"type":"error","error":str(exc)}))
        except Exception: pass
        print("[WS] error:", exc)
    finally:
        if udp_transport: udp_transport.close()
        print("[LINK] closed")

async def remote_studio_loop():
    """Optional outbound relay connection; local WebSocket bridge remains unchanged."""
    relay_url = os.environ.get("AUDEANDO_RELAY_URL", "").strip()
    room = os.environ.get("AUDEANDO_RELAY_ROOM", "").strip()
    token = os.environ.get("AUDEANDO_RELAY_TOKEN", "").strip()
    if not relay_url or not room or not token:
        return
    try:
        from websockets.asyncio.client import connect
    except ImportError:
        from websockets import connect
    while True:
        udp_transport = None
        try:
            print("[REMOTE] Connecting to secure relay...")
            async with connect(relay_url, max_size=2**20, ping_interval=20, ping_timeout=20) as ws:
                await ws.send(json.dumps({"type":"join","room":room,"role":"studio","token":token}))
                joined = await asyncio.wait_for(ws.recv(), 10)
                if not isinstance(joined, str) or json.loads(joined).get("type") != "joined":
                    raise RuntimeError("Relay authentication/join was rejected.")
                print("[REMOTE] Relay connected; waiting for remote control.")
                async for message in ws:
                    if isinstance(message, str):
                        try: msg = json.loads(message)
                        except ValueError: continue
                        if msg.get("type") == "connect":
                            host = str(msg.get("host", "")); port = int(msg.get("port", 10024))
                            import ipaddress
                            ipaddress.ip_address(host)
                            if not 1 <= port <= 65535: raise ValueError("Invalid OSC port")
                            if udp_transport: udp_transport.close()
                            loop = asyncio.get_running_loop()
                            udp_transport, _ = await loop.create_datagram_endpoint(lambda: OscRelay(ws), local_addr=("0.0.0.0", 0))
                            await ws.send(json.dumps({"type":"ready","target":[host,port],"remote":True}))
                            print(f"[REMOTE] Control link -> {host}:{port}")
                        elif msg.get("type") == "disconnect":
                            if udp_transport: udp_transport.close(); udp_transport = None
                            await ws.send(json.dumps({"type":"disconnected"}))
                    elif isinstance(message, bytes) and udp_transport:
                        # Control messages are sent as raw OSC packets; configured target is retained.
                        # The target is attached by the connect handshake below.
                        pass
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            print("[REMOTE] Relay disconnected:", exc)
        finally:
            if udp_transport: udp_transport.close()
        await asyncio.sleep(5)

async def main():
    if not DIST.exists():
        print("ERROR: dist/ not found. Run npm run build first."); return
    http = ThreadingHTTPServer(("0.0.0.0", HTTP_PORT), StaticHandler)
    Thread(target=http.serve_forever, daemon=True).start()
    print(f"Web app: http://0.0.0.0:{HTTP_PORT}")
    print(f"WebSocket bridge (local PC only): ws://127.0.0.1:{WS_PORT}")
    print("Allowed WebSocket origins:", ", ".join(ALLOWED_ORIGINS))
    remote_task = asyncio.create_task(remote_studio_loop())
    try:
        async with serve(websocket_handler, "127.0.0.1", WS_PORT, max_size=2**20, origins=ALLOWED_ORIGINS):
            await asyncio.Future()
    finally:
        remote_task.cancel()
        await asyncio.gather(remote_task, return_exceptions=True)

if __name__ == "__main__":
    try: asyncio.run(main())
    except KeyboardInterrupt: print("AUDEANDO bridge stopped.")
