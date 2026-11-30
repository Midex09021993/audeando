# AUDEANDO iPad Native UDP Bridge

This repository includes the SwiftUI/WKWebView shell source for an iPad build. The native bridge uses Apple's Network.framework UDP client and exposes a byte-level bridge to the existing OSC codec in the web app.

## Prepare the local web bundle
On macOS with Node installed, run from the repository root:

```bash
npm ci
npm run build:ipad
native/ipad/prepare-web.sh
```

The generated `native/ipad/web` directory is ignored by Git. Add it to Xcode as a folder reference (blue folder), include it in the app target's Copy Bundle Resources, and keep the folder name `web`.

## Create the Xcode app (one-time)
1. In Xcode, create an iOS App project named `AudeandoiPad`, SwiftUI interface, Swift language.
2. Add `AudeandoiPadApp.swift`, `AudeandoWebView.swift`, and `AudeandoUDPBridge.swift` to the app target. Replace the generated app entry with the supplied entry.
3. Add the local-network permission description from `Info.plist` to the app target's Info settings / plist.
4. Set deployment target to iOS 16.4 or newer (the web view enables Web Inspector for development).
5. Add the prepared `web` folder to Copy Bundle Resources.
6. Choose the iPad, select a development team for signing, and build/run.

## Connect the MR18
- iPad and MR18 must share the same Wi-Fi network.
- Find the console's IP in its network settings.
- In AUDEANDO's connection panel, enter the IP and UDP port `10024`.
- Accept the iPadOS Local Network permission prompt.
- Connection is confirmed by OSC `/info`; opening UDP alone is not treated as success.

## Current limitations
- This source provides the native transport shell, but this repository does not yet contain a generated `.xcodeproj`, signing configuration, or a tested iPad build. These require macOS/Xcode and must be verified on-device.
- The native bridge currently provides raw UDP send/receive. OSC decoding, session handshake and mixer controls remain in the TypeScript audio-core.
