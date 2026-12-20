import SwiftUI
import WebKit
import AVFoundation

@main struct TunerApp: App {
    var body: some Scene { WindowGroup { TunerScreen() } }
}

struct TunerScreen: View {
    @AppStorage("tunerDark") private var dark = false

    var body: some View {
        TunerPage(dark: dark)
            .ignoresSafeArea(.container, edges: .all)
            .preferredColorScheme(dark ? .dark : .light)
    }
}

// Paint the entire window, keeping interactive controls inside the device insets.
final class EdgeCanvas: UIView {
    let browser: WKWebView
    var dark = false

    init(browser: WKWebView) {
        self.browser = browser
        super.init(frame: .zero)
        addSubview(browser)
        browser.scrollView.contentInsetAdjustmentBehavior = .never
    }

    required init?(coder: NSCoder) { fatalError("Use init(browser:)") }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        paint(dark)
        setNeedsLayout()
    }

    override func safeAreaInsetsDidChange() {
        super.safeAreaInsetsDidChange()
        setNeedsLayout()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        guard let window else { browser.frame = bounds; return }
        let safe = convert(window.safeAreaLayoutGuide.layoutFrame, from: window)
        let frame = bounds.intersection(safe)
        browser.frame = frame.isEmpty ? bounds : frame
    }

    func paint(_ isDark: Bool) {
        dark = isDark
        let color = dark
            ? UIColor(red: 25.0/255, green: 22.0/255, blue: 20.0/255, alpha: 1)
            : UIColor(red: 244.0/255, green: 239.0/255, blue: 229.0/255, alpha: 1)
        backgroundColor = color
        browser.backgroundColor = color
        browser.scrollView.backgroundColor = color
        browser.underPageBackgroundColor = color
        window?.backgroundColor = color
        window?.rootViewController?.view.backgroundColor = color
        window?.overrideUserInterfaceStyle = dark ? .dark : .light
        window?.rootViewController?.setNeedsStatusBarAppearanceUpdate()
    }
}

struct TunerPage: UIViewRepresentable {
    let dark: Bool
    func makeCoordinator() -> Microphone { Microphone() }
    func makeUIView(context: Context) -> EdgeCanvas {
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "mic")
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "themeChanged")
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.backgroundColor = .clear
        view.underPageBackgroundColor = .clear
        view.navigationDelegate = context.coordinator
        let folder = Bundle.main.bundleURL.appendingPathComponent("Web")
        view.loadFileURL(folder.appendingPathComponent("index.html"), allowingReadAccessTo: folder)
        let canvas = EdgeCanvas(browser: view)
        canvas.paint(dark)
        return canvas
    }
    func updateUIView(_ canvas: EdgeCanvas, context: Context) { if canvas.dark != dark { canvas.paint(dark) } }
    static func dismantleUIView(_ canvas: EdgeCanvas, coordinator: Microphone) {
        let view = canvas.browser
        coordinator.stop()
        view.configuration.userContentController.removeScriptMessageHandler(forName: "themeChanged", contentWorld: .page)
        view.configuration.userContentController.removeScriptMessageHandler(forName: "mic", contentWorld: .page)
    }
}

@MainActor final class Microphone: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    var engine: AVAudioEngine?
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.isFileURL == true ? .allow : .cancel)
    }
    func stop() {
        engine?.stop()
        engine?.inputNode.removeTap(onBus: 0)
        engine = nil
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let view = message.webView, view.url?.isFileURL == true else {
            replyHandler(nil,"Origin"); return
        }
        if message.name == "themeChanged" {
            if let dark = message.body as? Bool {
                (view.superview as? EdgeCanvas)?.paint(dark)
                UserDefaults.standard.set(dark, forKey: "tunerDark")
            }
            replyHandler(true, nil)
            return
        }
        stop()
        guard message.body as? String == "start" else { replyHandler(true,nil); return }
        Task { @MainActor in
            guard await AVAudioApplication.requestRecordPermission() else { replyHandler(false,nil); return }
            do {
                let session = AVAudioSession.sharedInstance()
                try session.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker])
                try session.setActive(true)
                let audio = AVAudioEngine()
                let input = audio.inputNode
                let format = input.outputFormat(forBus: 0)
                guard format.sampleRate > 0, format.channelCount > 0 else { replyHandler(nil,"Input"); return }
                engine = audio
                input.installTap(onBus: 0, bufferSize: 4096, format: format, block: Self.tap { [weak view, weak self, weak audio] data, rate in
                    guard let audio, self?.engine === audio else { return }
                    view?.evaluateJavaScript("window.samples('\(data)',\(rate))", completionHandler: nil)
                })
                try audio.start()
                replyHandler(true,nil)
            } catch { stop(); replyHandler(nil,error.localizedDescription) }
        }
    }
    nonisolated static func tap(_ send: @escaping @MainActor @Sendable (String, Double) -> Void) -> AVAudioNodeTapBlock {
        return { buffer, _ in
            guard let channel = buffer.floatChannelData?[0] else { return }
            let rate = buffer.format.sampleRate
            let data = Data(bytes: channel, count: Int(buffer.frameLength)*4).base64EncodedString()
            DispatchQueue.main.async { send(data,rate) }
        }
    }
}
