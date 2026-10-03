#!/usr/bin/env bash
# Vérifie tout le code du bot sans Node, dans Chrome sans fenêtre.
# 1. Dans PowerShell, démarrer le petit serveur local (celui des outils du site) :
#      powershell -ExecutionPolicy Bypass -File "..\..\Site gifnelio - outils\serveur-local.ps1" -Racine ".." -Essais "essais" -Port 8651
#    (depuis ce dossier « outils »)
# 2. Dans Git Bash, depuis ce dossier :  bash verif.sh
# La dernière ligne doit dire « 0 echec(s) ».
ICI="$(cd "$(dirname "$0")" && pwd)"
BOT="$(cd "$ICI/.." && pwd)"
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
PROFIL="$(cygpath -m "${TEMP:-/tmp}")/bot-public-essais"
MAX="${1:-90}"
cd "$BOT" || exit 1
{
  printf '['
  find . -type f -name '*.js' -not -path './node_modules/*' -not -path './outils/*' | sed 's|^\./||' | sort | sed 's/.*/"&"/' | paste -sd, -
  printf ']'
} > "$ICI/essais/__fichiers.json"
echo "fichiers .js : $(grep -o '"' "$ICI/essais/__fichiers.json" | wc -l | awk '{print $1/2}')"
rm -rf "$PROFIL"
"$CHROME" --headless=new --no-sandbox --disable-gpu --remote-debugging-port=9335 \
  --user-data-dir="$PROFIL" --window-size=1300,900 "http://localhost:8651/__verif.html" >/dev/null 2>&1 &
T=""
for i in $(seq 1 "$MAX"); do
  sleep 1
  T=$(curl -s -m 2 http://localhost:9335/json 2>/dev/null | grep -o '"title": *"FINI[^"]*"' | head -1)
  [ -n "$T" ] && break
done
echo "${T:-PAS FINI : $(curl -s -m 2 http://localhost:9335/json | grep -o '"title": *"[^"]*"' | head -3)}" | sed 's/"title": *"FINI //; s/"$//; s/ | /\n/g'
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"name='chrome.exe'\" | Where-Object { \$_.CommandLine -match 'bot-public-essais' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" >/dev/null 2>&1
sleep 1; rm -rf "$PROFIL" 2>/dev/null
