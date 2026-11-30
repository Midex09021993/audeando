import SwiftUI
import WebKit

struct AudeandoWebView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let controller = WKUserContentController()
        controller.add(context.coordinator.bridge, name: "audeandoUDP")
        controller.addUserScript(WKUserScript(source: context.coordinator.bridgeScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let config = WKWebViewConfiguration()
        config.userContentController = controller
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isInspectable = true
        context.coordinator.bridge.attach(webView)
        if let url = Bundle.main.url(forResource: "web", withExtension: nil) {
            webView.loadFileURL(url.appendingPathComponent("index.html"), allowingReadAccessTo: url)
        } else {
            webView.loadHTMLString("<main style='font-family:system-ui;padding:24px'>AUDEANDO: no se encontró el paquete web. Ejecuta el script de preparación.</main>", baseURL: nil)
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator {
        let bridge = AudeandoUDPBridge()
        let bridgeScript = """
        (() => {
          let nextId = 1;
          const pending = new Map();
          const request = (method, args = {}) => new Promise((resolve, reject) => {
            const id = nextId++;
            const timeout = setTimeout(() => { pending.delete(id); reject(new Error("UDP native request timed out")); }, 6000);
            pending.set(id, { resolve, reject, timeout });
            window.webkit.messageHandlers.audeandoUDP.postMessage({ id, method, ...args });
          });
          window.addEventListener('audeandoUDP:result', event => {
            const item = pending.get(event.detail.id);
            if (!item) return;
            pending.delete(event.detail.id);
            clearTimeout(item.timeout);
            event.detail.ok ? item.resolve() : item.reject(new Error(event.detail.error || 'UDP error'));
          });
          window.addEventListener('audeandoUDP:message', event => {
            for (const callback of listeners) callback(event.detail.payload || []);
          });
          const listeners = new Set();
          window.audeandoNativeUdp = {
            open: (host, port) => request('open', { host, port }),
            send: payload => request('send', { payload }),
            close: () => request('close'),
            addMessageListener: callback => {
              listeners.add(callback);
              return () => listeners.delete(callback);
            }
          };
        })();
        """
        init() {}
    }
}
