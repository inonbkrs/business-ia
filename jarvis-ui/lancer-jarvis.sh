#!/usr/bin/env bash
# Lance Jarvis (serveur + interface) sur Mac / Linux.
# Usage : double-clic (Mac : renommer en .command) ou `bash lancer-jarvis.sh`
set -u
cd "$(dirname "$0")"

OJ_HOME="${OPENJARVIS_HOME:-$HOME/.openjarvis}"
VENV="$OJ_HOME/.venv"
JARVIS="$VENV/bin/jarvis"
API_PORT=8000
UI_PORT=5173   # port autorisé par défaut par le serveur Jarvis (CORS)

if [[ ! -x "$JARVIS" ]]; then
  echo "Jarvis n'est pas installé. Lance d'abord :"
  echo "  curl -fsSL https://open-jarvis.github.io/OpenJarvis/install.sh | bash"
  exit 1
fi

# 1. Ollama (le moteur qui fait tourner le modèle)
if command -v ollama >/dev/null 2>&1 && ! ollama list >/dev/null 2>&1; then
  echo "→ Démarrage d'Ollama…"
  nohup ollama serve >"$OJ_HOME/.state/ollama.log" 2>&1 &
  sleep 3
fi

# 2. Le serveur API de Jarvis (a besoin de l'option [server])
if ! "$VENV/bin/python" -c "import fastapi, uvicorn" 2>/dev/null; then
  echo "→ Installation du serveur API de Jarvis (une seule fois)…"
  uv pip install --python "$VENV/bin/python" -e "$OJ_HOME/src[server]" || exit 1
fi

if ! curl -s -m 2 "http://localhost:$API_PORT/v1/info" >/dev/null; then
  echo "→ Démarrage du serveur Jarvis…"
  nohup "$JARVIS" serve --port "$API_PORT" >"$OJ_HOME/.state/serve.log" 2>&1 &
  for _ in $(seq 60); do
    curl -s -m 2 "http://localhost:$API_PORT/v1/info" >/dev/null && break
    sleep 1
  done
fi

# 3. L'interface
URL="http://localhost:$UI_PORT/"
echo "→ Interface : $URL   (Ctrl+C pour arrêter l'interface)"
( sleep 1; (command -v open >/dev/null && open "$URL") || (command -v xdg-open >/dev/null && xdg-open "$URL") ) >/dev/null 2>&1 &
exec "$VENV/bin/python" -m http.server "$UI_PORT" --bind 127.0.0.1
