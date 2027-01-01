import XCTest

/// Toca na tela como uma pessoa: abre a galeria do iPhone pelo botão do app, escolhe três mídias e espera a edição montar.
final class Galeria: XCTestCase {
    private var pasta = "", lado = ""
    private let app = XCUIApplication()

    private func foto(_ n: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(pasta)/\(n).png"))
    }
    private func arvore(_ n: String) {
        try? app.debugDescription.write(toFile: "\(pasta)/\(n).txt", atomically: true, encoding: .utf8)
    }
    private func acha(_ nomes: [String], _ espera: TimeInterval) -> XCUIElement? {
        let q = app.descendants(matching: .any).matching(NSPredicate(format: "label IN %@", nomes))
        let e = q.firstMatch
        return e.waitForExistence(timeout: espera) ? e : nil
    }

    private func escolhe(_ lado: String) {
        let env = ProcessInfo.processInfo.environment
        self.lado = lado
        pasta = (env["FLUX_PASTA"] ?? "/tmp/flux-ui") + "/" + lado
        app.launchEnvironment["FLUX_PASTA"] = pasta
        app.launch()
        sleep(10)
        guard let b = acha((env["FLUX_BOTAO"] ?? "").components(separatedBy: "|"), 180) else { foto("sem-botao"); arvore("sem-botao"); return XCTFail("botão") }
        b.tap(); sleep(3); foto("1-menu"); arvore("1-menu")
        if let f = acha(["Photo Library", "Fototeca", "Biblioteca de Fotos", "Galeria", "Fotos"], 8) { f.tap() }
        sleep(7); foto("2-galeria"); arvore("2-galeria")
        let fs = app.images.matching(NSPredicate(format: "identifier == 'PXGGridLayout-Info' OR label BEGINSWITH 'Photo,' OR label BEGINSWITH 'Video,' OR label BEGINSWITH 'Foto,' OR label BEGINSWITH 'Vídeo,'"))
        _ = fs.firstMatch.waitForExistence(timeout: 60); sleep(3); foto("2-galeria")
        let n = fs.count
        for i in 0..<min(self.lado == "b" ? 9 : 3, n) { let f = fs.element(boundBy: i); if f.isHittable { f.tap() } else { f.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }; usleep(700_000) }
        foto("3-escolhidas")
        guard let ok = acha(["Add", "Adicionar", "Concluído", "Done", "OK"], 8) else { arvore("3-escolhidas"); return XCTFail("adicionar, \(n) mídias") }
        ok.tap(); sleep(3); foto("4-logo"); _ = acha(["Pronto, abrir no editor"], 120); sleep(6); foto("5-depois"); arvore("5-depois"); sleep(10); foto("6-fim")
    }

    func testA() { escolhe("a") }
    func testB() { escolhe("b") }
}
