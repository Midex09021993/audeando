# AUDEANDO Windows Bridge

## Initial setup
1. Install Node.js LTS and Python 3.10+ on Windows.
2. Download/clone this repository.
3. Run `windows-bridge/Start-Audeando-Bridge.bat`.
4. The launcher builds AUDEANDO, installs the bridge dependency, and asks for the **exact public website origin** (for example `https://audeando.example`). Leave blank to allow only local development origins.
5. Allow Python through Windows Firewall on **Private networks only** if prompted.
6. Open AUDEANDO on the same Windows PC. The public web app uses the local bridge URL `ws://127.0.0.1:8765`.
7. In connection settings, set the console IP and OSC UDP port `10024`, then connect.

## Public web from the same Windows PC
The bridge WebSocket listens on loopback only (`127.0.0.1`), so it is not exposed to other LAN devices. The website origin must be entered in the launcher to allow it. Chromium may show a Local Network/Loopback permission prompt; allow it for AUDEANDO.

## iPad status
The local static web server is available on the LAN at `http://PC-IP:8000`, but the WebSocket bridge currently listens on loopback only. iPad-to-Windows bridge access is not enabled by this security-focused setup yet; it will need a separate authenticated LAN mode.

## Security
Do not port-forward ports 8000 or 8765. The WebSocket relay is restricted to the Windows PC and validates browser origins. Keep the bridge running only while needed.

## Troubleshooting
- Website cannot connect to bridge: confirm the launcher is running and that the website's exact origin was entered.
- Browser permission: allow Local Network/Loopback access when prompted.
- OSC timeout: verify console IP, port 10024, same network, and that router client isolation is disabled.

## Remote relay (experimental infrastructure)

A relay server is provided in `windows-bridge/relay-server.py`. The Windows Bridge can
connect outbound to it when these environment variables are set:

- `AUDEANDO_RELAY_URL`: secure `wss://` endpoint (TLS must terminate at a trusted proxy).
- `AUDEANDO_RELAY_ROOM`: private room identifier.
- `AUDEANDO_RELAY_TOKEN`: long random shared secret.

The launcher asks for these values optionally; leave the URL blank to preserve local-only mode.
The relay server uses the same room/token and accepts one `studio` and one `control` client.
Run it behind TLS and restrict access at the reverse proxy. Never expose plain WS on the public
Internet, never use a short token, and do not reuse account passwords.

**Current status:** relay server and the Windows Bridge's outbound studio connection are
experimental groundwork. The AUDEANDO browser/iPad control client has not yet been connected
to this relay, so remote mixer control is not usable until that frontend integration and
end-to-end tests are completed. Local bridge behavior remains the default.
