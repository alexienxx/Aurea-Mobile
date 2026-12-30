import UIKit
import WebKit

@main
final class AureaApp: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Aurea", sessionRole: session.role)
        config.delegateClass = StudioScene.self
        return config
    }
}

final class StudioScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let cover = UIView()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = StudioController()
        self.window = window
        window.makeKeyAndVisible()
    }

    func sceneWillResignActive(_ scene: UIScene) {
        guard let window else { return }
        cover.frame = window.bounds
        cover.backgroundColor = .systemBackground
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        window.addSubview(cover)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        cover.removeFromSuperview()
    }
}

final class StudioController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let page = Bundle.main.url(forResource: "Aurea", withExtension: "html")
    private var editor: WKWebView?
    private let retry = UIButton(type: .system)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.988, green: 0.969, blue: 0.961, alpha: 1)
        retry.titleLabel?.numberOfLines = 0
        retry.addTarget(self, action: #selector(startEditor), for: .touchUpInside)
        retry.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(retry)
        let guide = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            retry.centerYAnchor.constraint(equalTo: guide.centerYAnchor),
            retry.leadingAnchor.constraint(equalTo: guide.leadingAnchor, constant: 24),
            retry.trailingAnchor.constraint(equalTo: guide.trailingAnchor, constant: -24)
        ])
        startEditor()
    }

    @objc private func startEditor() {
        guard let page else {
            showFailure("The offline prompt builder is unavailable.")
            return
        }
        retry.isHidden = true
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsLinkPreview = false
        web.allowsBackForwardNavigationGestures = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.keyboardDismissMode = .interactive
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let guide = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.leadingAnchor.constraint(equalTo: guide.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: guide.trailingAnchor),
            web.topAnchor.constraint(equalTo: guide.topAnchor),
            web.bottomAnchor.constraint(equalTo: guide.bottomAnchor)
        ])
        editor = web
        web.loadFileURL(page, allowingReadAccessTo: page)
    }

    private func showFailure(_ message: String) {
        editor?.removeFromSuperview()
        editor = nil
        retry.setTitle(message + " Tap here to reopen Aurea.", for: .normal)
        retry.isHidden = false
    }

    private func local(_ url: URL?) -> Bool {
        guard let page, let url, url.isFileURL else { return false }
        return url.standardizedFileURL == page.standardizedFileURL
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let allowed = webView === editor && action.targetFrame?.isMainFrame == true &&
            local(action.request.url)
        decisionHandler(allowed ? .allow : .cancel)
    }

    private func active(_ web: WKWebView, _ frame: WKFrameInfo) -> Bool {
        web === editor && frame.isMainFrame && local(web.url) && local(frame.request.url)
            && view.window?.windowScene?.activationState == .foregroundActive
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        guard active(webView, frame), prompt == "aurea.copy", let text = defaultText,
              !text.isEmpty, text.utf16.count <= 64000 else {
            completionHandler(nil)
            return
        }
        UIPasteboard.general.setItems([["public.utf8-plain-text": text]],
            options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(600)])
        completionHandler("copied")
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard active(webView, frame), presentedViewController == nil else {
            completionHandler(false)
            return
        }
        let alert = UIAlertController(title: "Aurea", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "Continue", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView === editor { showFailure("iOS closed the editor. Your temporary draft was lost.") }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        if webView === editor { showFailure("Unable to open the prompt builder.") }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if webView === editor { showFailure("Unable to open the prompt builder.") }
    }
}