# AUDEANDO iPad Native UDP Bridge

This repository includes the SwiftUI/WKWebView shell source for an iPad build. The native bridge uses Apple's Network.framework UDP client and exposes a byte-level bridge to the existing OSC codec in the web app.

## Prepare the local web bundle
On macOS with Node installed, run from the repository root:

```bash
npm install
npm run build:ipad
bash native/ipad/prepare-web.sh
```

The generated `native/ipad/web` directory is ignored by Git. Add it to Xcode as a folder reference (blue folder), include it in the app target's Copy Bundle Resources, and keep the folder name `web`.

## Open and build the native iPad app
1. Run the preparation script above so `native/ipad/web` exists.
2. Open `native/ipad/AudeandoiPad.xcodeproj` in Xcode.
3. Select the `AudeandoiPad` target and a connected iPad.
4. Set your Apple development team under Signing & Capabilities; the bundle ID is `com.delgadorecords.audeando`.
5. Verify `web` is included in Copy Bundle Resources, then build/run. The project targets iPadOS 16.4+.

## Connect the MR18
- iPad and MR18 must share the same Wi-Fi network.
- Find the console's IP in its network settings.
- In AUDEANDO's connection panel, enter the IP and UDP port `10024`.
- Accept the iPadOS Local Network permission prompt.
- Connection is confirmed by OSC `/info`; opening UDP alone is not treated as success.

## Current limitations
- This source provides the native transport shell, but this repository does not yet contain a generated `.xcodeproj`, signing configuration, or a tested iPad build. These require macOS/Xcode and must be verified on-device.
- The native bridge currently provides raw UDP send/receive. OSC decoding, session handshake and mixer controls remain in the TypeScript audio-core.
