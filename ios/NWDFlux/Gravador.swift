import AVFoundation
import Photos

/// Recebe do editor o vídeo já codificado (partes de um MP4 sem som) e o som
/// (PCM 16 bits, estéreo, 48 kHz), junta os dois num MP4 com AAC e salva em Fotos.
final class Gravador {
    struct Falha: LocalizedError { let errorDescription: String? }

    private let fila = DispatchQueue(label: "flux.gravador", qos: .userInitiated)
    private let pasta = FileManager.default.temporaryDirectory.appendingPathComponent("flux", isDirectory: true)
    private var video: URL { pasta.appendingPathComponent("imagem.mp4") }
    private var wav: URL { pasta.appendingPathComponent("som.wav") }
    private var hv: FileHandle?, hs: FileHandle?, bytesSom = 0
    private(set) var pronto: URL?

    typealias Resposta = (Result<Any, Error>) -> Void

    private func faz(_ r: @escaping Resposta, _ f: @escaping () throws -> Void) {
        fila.async { do { try f(); r(.success(true)) } catch { r(.failure(error)) } }
    }

    func inicio(_ r: @escaping Resposta) {
        pronto = nil
        faz(r) { [self] in
            fecha()
            try? FileManager.default.removeItem(at: pasta)
            try FileManager.default.createDirectory(at: pasta, withIntermediateDirectories: true)
            FileManager.default.createFile(atPath: video.path, contents: nil)
            hv = try FileHandle(forWritingTo: video)
            bytesSom = 0
        }
    }

    func grava(_ b: String, em pos: UInt64, _ r: @escaping Resposta) {
        faz(r) { [self] in
            guard let hv, let d = Data(base64Encoded: b) else { throw Falha(errorDescription: "gravação fechada") }
            try hv.seek(toOffset: pos)
            try hv.write(contentsOf: d)
        }
    }

    func som(_ b: String, _ r: @escaping Resposta) {
        faz(r) { [self] in
            guard let d = Data(base64Encoded: b) else { throw Falha(errorDescription: "som") }
            if hs == nil {
                FileManager.default.createFile(atPath: wav.path, contents: Data(count: 44))
                hs = try FileHandle(forWritingTo: wav)
                try hs?.seekToEnd()
            }
            try hs?.write(contentsOf: d)
            bytesSom += d.count
        }
    }

    func desiste(_ r: @escaping Resposta) {
        faz(r) { [self] in
            fecha()
            try? FileManager.default.removeItem(at: pasta)
        }
    }

    func fim(nome: String, _ r: @escaping Resposta) {
        Task {
            do {
                let temSom: Bool = try await withCheckedThrowingContinuation { c in
                    fila.async { [self] in
                        do {
                            if let hs, bytesSom > 0 { try hs.seek(toOffset: 0); try hs.write(contentsOf: Self.cabecalho(bytesSom)) }
                            fecha()
                            c.resume(returning: bytesSom > 0)
                        } catch { c.resume(throwing: error) }
                    }
                }
                let limpo = nome.components(separatedBy: CharacterSet.alphanumerics.union(.init(charactersIn: " -_")).inverted)
                    .joined().trimmingCharacters(in: .whitespaces)
                let saida = pasta.appendingPathComponent((limpo.isEmpty ? "FLUX" : String(limpo.prefix(60))) + ".mp4")
                try? FileManager.default.removeItem(at: saida)
                anota("juntar, som \(bytesSom), video \((try? FileManager.default.attributesOfItem(atPath: video.path)[.size] as? Int) ?? -1)")
                try await junta(saida, temSom: temSom)
                try? FileManager.default.removeItem(at: video)
                try? FileManager.default.removeItem(at: wav)
                let bytes = (try? FileManager.default.attributesOfItem(atPath: saida.path)[.size] as? Int) ?? 0
                anota("juntou \(bytes)")
                let fotos = await salva(saida)
                anota("fotos \(fotos)")
                await MainActor.run { self.pronto = saida }
                #if DEBUG
                try? FileManager.default.removeItem(at: LocalFiles.documentos.appendingPathComponent("saida.mp4"))
                try? FileManager.default.copyItem(at: saida, to: LocalFiles.documentos.appendingPathComponent("saida.mp4"))
                #endif
                r(.success(["fotos": fotos, "bytes": bytes]))
            } catch { anota("falhou \(error)"); r(.failure(error)) }
        }
    }

    /// Anotação do teste automático; na versão de verdade não faz nada.
    private func anota(_ t: String) {
        #if DEBUG
        let f = LocalFiles.documentos.appendingPathComponent("notas.txt")
        if let h = try? FileHandle(forWritingTo: f) { h.seekToEndOfFile(); h.write(Data(("nativo " + t + "\n").utf8)); try? h.close() }
        #endif
    }

    private func fecha() {
        try? hv?.close(); hv = nil
        try? hs?.close(); hs = nil
    }

    private static func cabecalho(_ n: Int) -> Data {
        var d = Data()
        func t(_ s: String) { d.append(contentsOf: Array(s.utf8)) }
        func u32(_ v: Int) { withUnsafeBytes(of: UInt32(truncatingIfNeeded: v).littleEndian) { d.append(contentsOf: $0) } }
        func u16(_ v: Int) { withUnsafeBytes(of: UInt16(truncatingIfNeeded: v).littleEndian) { d.append(contentsOf: $0) } }
        t("RIFF"); u32(n + 36); t("WAVEfmt "); u32(16); u16(1); u16(2); u32(48000); u32(192000); u16(4); u16(16); t("data"); u32(n)
        return d
    }

    /// A imagem passa como está, sem perder qualidade; só o som é comprimido.
    private func junta(_ saida: URL, temSom: Bool) async throws {
        let av = AVURLAsset(url: video)
        guard let tv = try await av.loadTracks(withMediaType: .video).first else { throw Falha(errorDescription: "vídeo sem imagem") }
        let formato = try await tv.load(.formatDescriptions).first
        let lv = try AVAssetReader(asset: av)
        let ov = AVAssetReaderTrackOutput(track: tv, outputSettings: nil)
        ov.alwaysCopiesSampleData = false
        lv.add(ov)
        let w = try AVAssetWriter(outputURL: saida, fileType: .mp4)
        w.shouldOptimizeForNetworkUse = true
        let iv = AVAssetWriterInput(mediaType: .video, outputSettings: nil, sourceFormatHint: formato)
        iv.expectsMediaDataInRealTime = false
        w.add(iv)
        var pares: [(AVAssetReader, AVAssetReaderTrackOutput, AVAssetWriterInput)] = [(lv, ov, iv)]
        if temSom {
            let aa = AVURLAsset(url: wav)
            guard let ta = try await aa.loadTracks(withMediaType: .audio).first else { throw Falha(errorDescription: "som") }
            let la = try AVAssetReader(asset: aa)
            let oa = AVAssetReaderTrackOutput(track: ta, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16,
                AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false])
            la.add(oa)
            let ia = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000,
                AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 192000])
            ia.expectsMediaDataInRealTime = false
            w.add(ia)
            pares.append((la, oa, ia))
        }
        for (l, _, _) in pares { guard l.startReading() else { throw l.error ?? Falha(errorDescription: "leitura") } }
        guard w.startWriting() else { throw w.error ?? Falha(errorDescription: "gravação") }
        w.startSession(atSourceTime: .zero)
        anota("lendo \(pares.count)")
        await withTaskGroup(of: Void.self) { g in
            for (n, (_, o, i)) in pares.enumerated() {
                g.addTask {
                    await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
                        var acabou = false
                        i.requestMediaDataWhenReady(on: DispatchQueue(label: "flux.junta.\(n)")) {
                            while i.isReadyForMoreMediaData && !acabou {
                                if let s = o.copyNextSampleBuffer(), i.append(s) { continue }
                                acabou = true
                                i.markAsFinished()
                                c.resume()
                            }
                        }
                    }
                }
            }
        }
        for (l, _, _) in pares where l.status == .failed { w.cancelWriting(); throw l.error ?? Falha(errorDescription: "leitura") }
        anota("copiou")
        await w.finishWriting()
        guard w.status == .completed else { throw w.error ?? Falha(errorDescription: "gravação") }
    }

    private func salva(_ u: URL) async -> Bool {
        anota("permissao \(PHPhotoLibrary.authorizationStatus(for: .addOnly).rawValue)")
        let p = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
        guard p == .authorized || p == .limited else { return false }
        do {
            try await PHPhotoLibrary.shared().performChanges { PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: u) }
            return true
        } catch { return false }
    }
}
