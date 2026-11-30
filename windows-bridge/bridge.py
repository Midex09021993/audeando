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
configured_origins = [origin.strip().rstrip("/") for origin in os.environ.get("AUDEANDO_ALLOWED_ORIGINS", "").split(";") if origin.strip()]
ALLOWED_ORIGINS = list(dict.fromkeys(DEFAULT_ALLOWED_ORIGINS + configured_origins))

class StaticHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs): super().__init__(*args, directory=str(DIST), **kwargs)
    def do_GET(self):
        requested = self.translate_path(self.path.split("?", 1)[0])
        if not Path(requested).exists() and not Path(requested).is_dir():
            self.path = "/index.html"
        super().do_GET()
    def log_message(self, fmt, *args): print("[HTTP]", fmt % args)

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

async def main():
    if not DIST.exists():
        print("ERROR: dist/ not found. Run npm run build first."); return
    http = ThreadingHTTPServer(("0.0.0.0", HTTP_PORT), StaticHandler)
    Thread(target=http.serve_forever, daemon=True).start()
    print(f"Web app: http://0.0.0.0:{HTTP_PORT}")
    print(f"WebSocket bridge (local PC only): ws://127.0.0.1:{WS_PORT}")
    print("Allowed WebSocket origins:", ", ".join(ALLOWED_ORIGINS))
    async with serve(websocket_handler, "127.0.0.1", WS_PORT, max_size=2**20, origins=ALLOWED_ORIGINS): await asyncio.Future()

if __name__ == "__main__":
    try: asyncio.run(main())
    except KeyboardInterrupt: print("AUDEANDO bridge stopped.")
