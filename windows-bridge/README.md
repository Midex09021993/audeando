# AUDEANDO Windows Bridge

## First setup
1. Install Node.js LTS and Python 3.10+ on Windows.
2. Clone/download this repository.
3. Double-click `Start-Audeando-Bridge.bat` inside `windows-bridge`.
   It builds AUDEANDO and installs the WebSocket relay dependency.
4. Allow Python through Windows Firewall on **Private networks only**.
5. Run `ipconfig` and note the Windows PC's IPv4 address.
6. On iPad, open `http://PC-IP:8000`. The iPad, PC, and MR18 must share the same local network.
7. In AUDEANDO connection settings, use bridge `ws://PC-IP:8765`, the MR18 IP, and OSC UDP port `10024`, then Connect.

## Security
For trusted LAN only. Do not expose ports 8000/8765 to the internet or configure router port-forwarding. The relay has no authentication.

## Troubleshooting
- Page inaccessible: check the PC IP, same Wi-Fi/LAN, and Windows Firewall private-network permission.
- OSC timeout: verify the MR18 IP, port 10024, and that client isolation is disabled on the router/AP.
- Leave the launcher window open while connected.
