import Foundation
import Network
import WebKit

final class AudeandoUDPBridge: NSObject, WKScriptMessageHandler {
    private let queue = DispatchQueue(label: "audeando.udp.bridge")
    private var connection: NWConnection?
    private weak var webView: WKWebView?

    func attach(_ webView: WKWebView) { self.webView = webView }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let command = message.body as? [String: Any],
              let id = command["id"] as? Int,
              let method = command["method"] as? String else { return }
        switch method {
        case "open":
            guard let host = command["host"] as? String, let port = command["port"] as? Int, (1...65535).contains(port) else {
                respond(id, false, "IP o puerto inválido."); return
            }
            open(host, UInt16(port), id)
        case "send":
            guard let payload = command["payload"] as? [NSNumber], let connection else {
                respond(id, false, "UDP no está conectado."); return
            }
            let data = Data(payload.map { UInt8(truncating: $0) })
            queue.async {
                guard let activeConnection = self.connection else {
                    self.respond(id, false, "UDP no está conectado.")
                    return
                }
                activeConnection.send(content: data, completion: .contentProcessed { error in
                    self.respond(id, error == nil, error?.localizedDescription)
                })
            }
        case "close":
            queue.async {
                self.connection?.cancel()
                self.connection = nil
                self.respond(id, true, nil)
            }
        default:
            respond(id, false, "Método no reconocido.")
        }
    }

    private func open(_ host: String, _ port: UInt16, _ id: Int) {
        queue.async {
            self.connection?.cancel()
            let endpoint = NWEndpoint.hostPort(host: .init(host), port: .init(rawValue: port)!)
            let connection = NWConnection(to: endpoint, using: .udp)
            self.connection = connection
            connection.stateUpdateHandler = { state in
                switch state {
                case .ready:
                    self.respond(id, true, nil); self.receive(connection)
                case .failed(let error): self.respond(id, false, error.localizedDescription)
                default: break
                }
            }
            connection.start(queue: self.queue)
        }
    }

    private func receive(_ current: NWConnection) {
        current.receiveMessage { data, _, _, error in
            if let data, !data.isEmpty { self.emit(Array(data)) }
            if let error { self.emitError(error.localizedDescription); return }
            if self.connection === current { self.receive(current) }
        }
    }

    private func respond(_ id: Int, _ ok: Bool, _ error: String?) {
        var payload: [String: Any] = ["id": id, "ok": ok]
        if let error { payload["error"] = error }
        dispatch("audeandoUDP:result", payload)
    }
    private func emit(_ bytes: [UInt8]) { dispatch("audeandoUDP:message", ["payload": bytes]) }
    private func emitError(_ error: String) { dispatch("audeandoUDP:error", ["error": error]) }
    private func dispatch(_ event: String, _ data: [String: Any]) {
        guard let webView, let jsonData = try? JSONSerialization.data(withJSONObject: data),
              let json = String(data: jsonData, encoding: .utf8) else { return }
        DispatchQueue.main.async { webView.evaluateJavaScript("window.dispatchEvent(new CustomEvent('\\(event)', { detail: \\(json) }));") }
    }
}
