import SwiftUI

@main
struct AudeandoiPadApp: App {
    var body: some Scene {
        WindowGroup {
            AudeandoWebView()
                .ignoresSafeArea()
        }
    }
}
