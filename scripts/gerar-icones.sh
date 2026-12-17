#!/usr/bin/env bash
# Gera os PNGs do app a partir do SVG-fonte (public/icons/favicon.svg).
# Requer o Inkscape. Edite o SVG, nunca os PNGs. Uso: bash scripts/gerar-icones.sh
set -euo pipefail
cd "$(dirname "$0")/../public/icons"

# Tamanhos do manifest (192/512) e o ícone do iOS (180), com os cantos arredondados do SVG.
inkscape favicon.svg -w 192 -h 192 -o icon-192.png
inkscape favicon.svg -w 512 -h 512 -o icon-512.png
inkscape favicon.svg -w 180 -h 180 -o apple-touch-icon.png

# Ícone "maskable": fundo sangrando até a borda e o cadeado menor, dentro da zona
# segura (o Android recorta em círculo, quadrado arredondado, etc.).
tmp="$(mktemp --suffix=.svg)"
trap 'rm -f "$tmp"' EXIT
sed -e 's/rx="226"/rx="0"/' -e 's/scale(1.1)/scale(0.9)/' favicon.svg > "$tmp"
inkscape "$tmp" -w 512 -h 512 -o icon-maskable-512.png
