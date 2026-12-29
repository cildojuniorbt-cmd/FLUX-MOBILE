#!/bin/bash
# Abre o app num simulador, roda teste.js e guarda fotos, anotações e o vídeo exportado em $2.
set -e; APP="$1"; OUT="$2"; NOME="${3:-iPhone 17}"; ID=com.nexusworksdigital.flux; D="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$OUT"
U=$(xcrun simctl list devices available | grep -E "^ +$NOME \(" | head -1 | grep -oE '[0-9A-F-]{36}')
[ -n "$U" ] || { xcrun simctl list devices available; exit 1; }
xcrun simctl boot "$U" 2>/dev/null || true; xcrun simctl bootstatus "$U" >/dev/null
xcrun simctl install "$U" "$APP"; xcrun simctl privacy "$U" grant photos-add $ID || true
C=$(xcrun simctl get_app_container "$U" $ID data)/Documents; mkdir -p "$C"; cp "$D/teste.js" "$D/conta.mp4" "$C/"
xcrun simctl launch "$U" $ID
F=""; for i in $(seq 1 300); do sleep 2; N=$(cat "$C/notas.txt" 2>/dev/null || true)
  for k in porta foto-editor foto-exportar exportou; do if echo "$N" | grep -q "^$k" && [[ "$F" != *"$k"* ]]; then F="$F $k"; xcrun simctl io "$U" screenshot "$OUT/$k.png" >/dev/null 2>&1; fi; done
  if echo "$N" | grep -q "^copiar" && [ ! -f "$OUT/h264.mp4" ]; then cp "$C/saida.mp4" "$OUT/h264.mp4" 2>/dev/null || true; fi
  echo "$N" | grep -q '^FIM' && break; done
cat "$C/notas.txt" | tee "$OUT/notas.txt"; cp "$C/saida.mp4" "$OUT/" 2>/dev/null || true; xcrun simctl shutdown "$U"
grep -qE "^(QUEBROU|ERRO|REJEITOU|exportou.*FALHOU)" "$OUT/notas.txt" && exit 1; grep -q "^exportou" "$OUT/notas.txt"
