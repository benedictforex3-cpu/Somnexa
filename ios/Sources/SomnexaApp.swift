import SwiftUI
import WebKit

@main
struct SomnexaApp: App {
    var body: some Scene {
        WindowGroup { SomnexaView() }
    }
}

struct SomnexaView: UIViewRepresentable {
    private static let home = URL(string: "https://somnexahealth.netlify.app/")!

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.load(URLRequest(url: Self.home))
        return webView
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        private func isSomnexa(_ url: URL) -> Bool {
            url.scheme == "https" && url.host == SomnexaView.home.host &&
                (url.port == nil || url.port == 443)
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            if action.targetFrame?.isMainFrame == false { decisionHandler(.allow); return }
            if isSomnexa(url) { decisionHandler(.allow); return }
            if action.navigationType == .linkActivated,
               let scheme = url.scheme, ["https", "mailto"].contains(scheme) {
                UIApplication.shared.open(url)
            }
            decisionHandler(.cancel)
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            guard action.targetFrame == nil, let url = action.request.url else { return nil }
            if isSomnexa(url) { webView.load(action.request) }
            else if let scheme = url.scheme, ["https", "mailto"].contains(scheme) {
                UIApplication.shared.open(url)
            }
            return nil
        }
    }
}
