import SafariServices
import SwiftUI

@main
struct SomnexaApp: App {
    var body: some Scene {
        WindowGroup { SomnexaView() }
    }
}

struct SomnexaView: View {
    private static let home = URL(string: "https://somna-sleep-health.rationalflame3.chatgpt.site/")!
    @State private var showingSomnexa = true
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "moon.stars.fill")
                .font(.system(size: 48))
                .foregroundStyle(.purple)
                .accessibilityHidden(true)
            Text("Somnexa").font(.largeTitle.bold())
            Button("Open Somnexa") { showingSomnexa = true }
                .buttonStyle(.borderedProminent)
            Button("Open in browser") { openURL(Self.home) }
                .buttonStyle(.bordered)
        }
        .padding()
        .sheet(isPresented: $showingSomnexa) {
            SomnexaBrowser(url: Self.home)
                .ignoresSafeArea()
        }
    }
}

struct SomnexaBrowser: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> SFSafariViewController {
        let configuration = SFSafariViewController.Configuration()
        configuration.barCollapsingEnabled = true
        let browser = SFSafariViewController(url: url, configuration: configuration)
        browser.dismissButtonStyle = .close
        return browser
    }

    func updateUIViewController(_ browser: SFSafariViewController, context: Context) {}
}
