#!/bin/bash
# Teste da galeria: $1 pasta de resultado, $2 nome do botão do app (opções separadas por |).
set -e; D="$(cd "$(dirname "$0")" && pwd)"; OUT="$1"; mkdir -p "$OUT/a" "$OUT/b"
U=$(xcrun simctl list devices available | grep -E "^ +iPhone 17 \(" | head -1 | grep -oE '[0-9A-F-]{36}')
cp "$D/galeria.js" "$OUT/a/teste.js"; { echo 'self.FLUX_LADO_B=1;'; cat "$D/galeria.js"; } > "$OUT/b/teste.js"
cp "$D/conta.mp4" "$D/galeria/IMG_0001.MOV" "$OUT/a/"
xcrun simctl boot "$U" 2>/dev/null || true; xcrun simctl bootstatus "$U" >/dev/null; xcrun simctl addmedia "$U" "$D"/galeria/*; xcrun simctl launch "$U" com.apple.mobileslideshow || true; sleep 75
cd "$D/.."; set +e
TEST_RUNNER_FLUX_PASTA="$OUT" TEST_RUNNER_FLUX_BOTAO="$2" xcodebuild -project NWDFlux.xcodeproj -scheme TesteUI -configuration Debug -destination "id=$U" -derivedDataPath "$OUT/../dd" CODE_SIGN_IDENTITY=- test > "$OUT/../ui.log" 2>&1; R=$?
grep -E "error:|Test Case.*(passed|failed)|XCTFail" "$OUT/../ui.log" | sort -u | head -20 | tee "$OUT/ui.txt"; for l in a b; do echo "== $l"; cat "$OUT/$l/notas.txt"; done; rm -f "$OUT"/*/teste.js "$OUT"/a/*.mp4 "$OUT"/a/*.MOV
# o primeiro lado pega o simulador ainda frio; o segundo, com nove mídias, é o que decide
grep -q "\"auto\",[1-9]" "$OUT/b/notas.txt" || { echo "a edição não montou"; exit 1; }
if grep -hE "^(ERRO|REJEITOU)" "$OUT"/*/notas.txt; then exit 1; fi
exit 0
