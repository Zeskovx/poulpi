#!/usr/bin/env bash
# Photographie la planche des émojis du bot (essais/__emojis.html) dans Chrome sans fenêtre.
# Le serveur local doit tourner sur le port 8651 (voir verif.sh).
#   bash planche.sh "C:/chemin/planche.png"            tous les émojis
#   bash planche.sh "C:/chemin/planche.png" "ok,non"   seulement ceux-là
ICI="$(cd "$(dirname "$0")" && pwd)"
BOT="$(cd "$ICI/.." && pwd)"
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
PROFIL="$(cygpath -m "${TEMP:-/tmp}")/bot-public-planche-$RANDOM"
cd "$BOT" || exit 1
{
  printf '['
  find . -type f -name '*.js' -not -path './node_modules/*' -not -path './outils/*' | sed 's|^\./||' | sort | sed 's/.*/"&"/' | paste -sd, -
  printf ']'
} > "$ICI/essais/__fichiers.json"
"$CHROME" --headless=new --no-sandbox --hide-scrollbars --force-device-scale-factor=2 --user-data-dir="$PROFIL" \
  --window-size=1000,${3:-760} --virtual-time-budget=6000 --screenshot="$1" "http://localhost:8651/__emojis.html?cles=$2" 2>/dev/null
rm -rf "$PROFIL"
echo "$1"
