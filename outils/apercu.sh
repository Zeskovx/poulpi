#!/usr/bin/env bash
# Photographie les images que le bot fabrique (essais/__apercu.html) dans Chrome sans fenêtre :
# les bannières, le trait, des encarts habillés comme dans Discord, le passeport.
# Le serveur local doit tourner sur le port 8651 (voir verif.sh).
#   bash apercu.sh "C:/chemin/image.png"                              toutes les bannières
#   bash apercu.sh "C:/chemin/image.png" "vues=encarts" 1700          des encarts habillés (hauteur de la photo : 1700)
#   bash apercu.sh "C:/chemin/image.png" "vues=bannieres&motifs=tickets,roles&couleur=5865f2&serveur=Mon%20serveur"
ICI="$(cd "$(dirname "$0")" && pwd)"
BOT="$(cd "$ICI/.." && pwd)"
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
PROFIL="$(cygpath -m "${TEMP:-/tmp}")/bot-public-apercu-$RANDOM"
cd "$BOT" || exit 1
{
  printf '['
  find . -type f -name '*.js' -not -path './node_modules/*' -not -path './outils/*' | sed 's|^\./||' | sort | sed 's/.*/"&"/' | paste -sd, -
  printf ']'
} > "$ICI/essais/__fichiers.json"
"$CHROME" --headless=new --no-sandbox --hide-scrollbars --user-data-dir="$PROFIL" \
  --window-size=${4:-1270},${3:-1500} --virtual-time-budget=9000 --screenshot="$1" "http://localhost:8651/__apercu.html?$2" 2>/dev/null
rm -rf "$PROFIL"
echo "$1"
