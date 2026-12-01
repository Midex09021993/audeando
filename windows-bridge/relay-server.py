#!/usr/bin/env python3
"""AUDEANDO authenticated WebSocket relay. Terminate TLS at a trusted reverse proxy."""
import asyncio, json, os
from websockets.asyncio.server import serve

TOKEN = os.environ.get("AUDEANDO_RELAY_TOKEN", "")
rooms = {}

async def handler(ws):
    room = role = None
    try:
        raw = await asyncio.wait_for(ws.recv(), 10)
        if not isinstance(raw, str): raise ValueError("Auth message must be text")
        auth = json.loads(raw)
        if auth.get("type") != "join" or auth.get("token") != TOKEN or not TOKEN:
            await ws.close(code=4001, reason="Unauthorized"); return
        room = str(auth.get("room", ""))
        role = auth.get("role")
        if not room or len(room) > 64 or role not in ("studio", "control"):
            await ws.close(code=4002, reason="Invalid room or role"); return
        bucket = rooms.setdefault(room, {})
        if role in bucket:
            await ws.close(code=4003, reason="Role already connected"); return
        bucket[role] = ws
        await ws.send(json.dumps({"type":"joined","room":room,"role":role}))
        peer_role = "control" if role == "studio" else "studio"
        peer = bucket.get(peer_role)
        if peer:
            await peer.send(json.dumps({"type":"peer-connected","role":role}))
        async for message in ws:
            peer = rooms.get(room, {}).get(peer_role)
            if peer is not None:
                try: await peer.send(message)
                except Exception: pass
    except Exception as exc:
        print("[relay] client error:", exc)
    finally:
        if room and role:
            bucket = rooms.get(room, {})
            if bucket.get(role) is ws:
                del bucket[role]
                peer = bucket.get("control" if role == "studio" else "studio")
                if peer:
                    try: await peer.send(json.dumps({"type":"peer-disconnected","role":role}))
                    except Exception: pass
            if not bucket: rooms.pop(room, None)

async def main():
    if not TOKEN:
        raise SystemExit("Set AUDEANDO_RELAY_TOKEN to a long random secret.")
    host = os.getenv("AUDEANDO_RELAY_HOST", "127.0.0.1")
    port = int(os.getenv("AUDEANDO_RELAY_PORT", "8787"))
    async with serve(handler, host, port, max_size=2**20, ping_interval=20, ping_timeout=20):
        print(f"AUDEANDO relay listening on {host}:{port} (TLS should be provided by reverse proxy)")
        await asyncio.Future()

if __name__ == "__main__":
    asyncio.run(main())
