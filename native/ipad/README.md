# AUDEANDO iPad Native UDP Bridge (starter)

This folder contains the native Swift implementation for the iPad shell. It uses Apple's Network.framework and WKWebView message handlers—no third-party UDP dependency.

## Files
- `AudeandoiPadApp.swift`: SwiftUI app entry.
- `AudeandoWebView.swift`: embeds the built Vite app and injects `window.audeandoNativeUdp`.
- `AudeandoUDPBridge.swift`: UDP send/receive bridge.
- `Info.plist`: local-network privacy description.

## Build preparation
1. On a Mac with Xcode, create a new iOS App project named **AudeandoiPad**, SwiftUI, and place these Swift files in its app target (replace the generated app entry).
2. Add `Info.plist` privacy key `NSLocalNetworkUsageDescription` from this folder.
3. From the repository root, run `npm ci && npm run build`.
4. Copy the generated `dist` directory into the Xcode app target and rename the folder reference to **web** (ensure `index.html` and assets retain relative paths).
5. Run on iPad, allow Local Network access, and connect the iPad + MR18 to the same Wi-Fi.
6. The web interface detects `window.audeandoNativeUdp`; the bridge uses UDP/OSC and receives packets asynchronously.

**Important:** This is native source, not a signed/buildable Xcode project yet. An Xcode project must be created on macOS and signing configured before installation on iPad.
