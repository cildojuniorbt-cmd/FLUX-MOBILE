import UIKit
import WebKit

/// Mostra o editor (app, embutido no aplicativo) e liga a ponte
/// `webkit.messageHandlers.flux`, usada para gravar o vídeo exportado,
/// salvar em Fotos e compartilhar. Nada sai do aparelho por aqui.
final class WebViewController: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    static let scheme = "app"
    static let host = "localhost"
    private static let fundo = UIColor(named: "Fundo") ?? .black

    private var web: WKWebView!
    private let gravador = Gravador()
    private var abriu = false

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func loadView() {
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(LocalFiles(), forURLScheme: Self.scheme)
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.applicationNameForUserAgent = "NWDFlux/\(Self.versao)"
        let ucc = cfg.userContentController
        ucc.addScriptMessageHandler(self, contentWorld: .page, name: "flux")
        ucc.addUserScript(WKUserScript(source: """
        self.FLUX_NATIVO={versao:'\(Self.versao)',titulos:false};
        navigator.vibrate=function(){try{webkit.messageHandlers.flux.postMessage({cmd:'toque'})}catch(e){}return true};
        """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #if DEBUG
        // teste automático no simulador: o roteiro é colocado na pasta Documentos de fora do app
        if FileManager.default.fileExists(atPath: LocalFiles.documentos.appendingPathComponent("teste.js").path) {
            ucc.addUserScript(WKUserScript(source: "const t=document.createElement('script');t.type='module';t.src='/_teste/teste.js';document.head.append(t)",
                                           injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        #endif

        web = WKWebView(frame: .zero, configuration: cfg)
        web.isOpaque = false
        web.backgroundColor = Self.fundo
        web.scrollView.backgroundColor = Self.fundo
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.uiDelegate = self
        web.navigationDelegate = self
        web.allowsLinkPreview = false
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        abrir()
        // se a página não abrir, tenta mais uma vez em vez de deixar a tela vazia
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in
            if let self, !self.abriu { self.abrir() }
        }
    }

    private func abrir(volta: Bool = false) {
        web.load(URLRequest(url: URL(string: "\(Self.scheme)://\(Self.host)/index.html\(volta ? "?volta=1" : "")")!))
    }

    static var versao: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0"
    }

    // MARK: pedidos do editor
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == Self.host,
              let m = message.body as? [String: Any], let cmd = m["cmd"] as? String else {
            return replyHandler(nil, "pedido")
        }
        let responde: (Result<Any, Error>) -> Void = { r in
            DispatchQueue.main.async {
                switch r {
                case .success(let v): replyHandler(v, nil)
                case .failure(let e): replyHandler(nil, e.localizedDescription)
                }
            }
        }
        switch cmd {
        case "inicio":
            UIApplication.shared.isIdleTimerDisabled = true
            gravador.inicio(responde)
        case "grava":
            gravador.grava(m["b"] as? String ?? "", em: (m["pos"] as? NSNumber)?.uint64Value ?? 0, responde)
        case "som":
            gravador.som(m["b"] as? String ?? "", responde)
        case "fim":
            gravador.fim(nome: m["nome"] as? String ?? "FLUX") { r in
                DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = false }
                responde(r)
            }
        case "desiste":
            UIApplication.shared.isIdleTimerDisabled = false
            gravador.desiste(responde)
        case "partilha":
            guard let u = gravador.pronto else { return replyHandler(nil, "nada para compartilhar") }
            let a = UIActivityViewController(activityItems: [u], applicationActivities: nil)
            a.popoverPresentationController?.sourceView = view
            a.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            a.popoverPresentationController?.permittedArrowDirections = []
            present(a, animated: true)
            replyHandler(true, nil)
        case "pronto":
            abriu = true
            replyHandler(true, nil)
        case "texto":
            let a = UIActivityViewController(activityItems: [m["t"] as? String ?? ""], applicationActivities: nil)
            a.popoverPresentationController?.sourceView = view
            a.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            a.popoverPresentationController?.permittedArrowDirections = []
            present(a, animated: true)
            replyHandler(true, nil)
        case "toque":
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            replyHandler(true, nil)
        #if DEBUG
        case "nota":
            let f = LocalFiles.documentos.appendingPathComponent("notas.txt")
            let linha = Data(((m["t"] as? String ?? "") + "\n").utf8)
            if let h = try? FileHandle(forWritingTo: f) { h.seekToEndOfFile(); h.write(linha); try? h.close() } else { try? linha.write(to: f) }
            replyHandler(true, nil)
        #endif
        default:
            replyHandler(nil, "pedido desconhecido")
        }
    }

    // MARK: links externos (site, suporte) abrem no Safari
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { return decisionHandler(.cancel) }
        if url.scheme == Self.scheme || url.scheme == "blob" || url.scheme == "about" { return decisionHandler(.allow) }
        if url.scheme == "https" || url.scheme == "mailto" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    // se o sistema fechar a página por falta de memória, ela volta com os projetos salvos
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        UIApplication.shared.isIdleTimerDisabled = false
        abrir(volta: true)
    }
}

/// Serve os arquivos do editor em app://localhost/, com leitura por partes
/// (Range), que o tocador de som do iPhone exige.
final class LocalFiles: NSObject, WKURLSchemeHandler {
    static let documentos: URL = {
        #if DEBUG
        if let p = ProcessInfo.processInfo.environment["FLUX_PASTA"] { return URL(fileURLWithPath: p) }
        #endif
        return FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    }()
    private let raiz = Bundle.main.resourceURL!.appendingPathComponent("www").standardizedFileURL

    private func arquivo(_ url: URL) -> URL? {
        var p = url.path
        if p.isEmpty || p == "/" { p = "/index.html" }
        #if DEBUG
        if p.hasPrefix("/_teste/") { return Self.documentos.appendingPathComponent((p as NSString).lastPathComponent) }
        #endif
        let f = raiz.appendingPathComponent(String(p.dropFirst())).standardizedFileURL
        return f.path.hasPrefix(raiz.path + "/") ? f : nil
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        guard let f = arquivo(url), let d = try? Data(contentsOf: f, options: .mappedIfSafe) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            return task.didFinish()
        }
        var h = ["Content-Type": Self.tipo(f.pathExtension), "Accept-Ranges": "bytes", "Cache-Control": "no-cache"]
        var corpo = d, status = 200
        if let r = task.request.value(forHTTPHeaderField: "Range"), r.hasPrefix("bytes="), !d.isEmpty {
            let p = r.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false).map { Int($0) }
            var a = p.first.flatMap { $0 } ?? 0, b = (p.count > 1 ? p[1] : nil) ?? d.count - 1
            if p.first.flatMap({ $0 }) == nil, let n = p.count > 1 ? p[1] : nil { a = max(0, d.count - n); b = d.count - 1 }
            b = min(b, d.count - 1)
            if a <= b {
                corpo = d.subdata(in: a..<(b + 1)); status = 206
                h["Content-Range"] = "bytes \(a)-\(b)/\(d.count)"
            }
        }
        h["Content-Length"] = String(corpo.count)
        task.didReceive(HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: h)!)
        task.didReceive(corpo)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private static func tipo(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "woff2": return "font/woff2"
        case "mp3": return "audio/mpeg"
        case "mp4": return "video/mp4"
        case "txt": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
