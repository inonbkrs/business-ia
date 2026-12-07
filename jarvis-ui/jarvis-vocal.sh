#!/usr/bin/env bash
# Jarvis en mode vocal, avec accès à l'ordinateur (fichiers, commandes, web).
# Première fois : installe ce qu'il faut. Ensuite : lance directement.
# Usage : bash jarvis-vocal.sh
set -u

OJ_HOME="${OPENJARVIS_HOME:-$HOME/.openjarvis}"
VENV="$OJ_HOME/.venv"
PY="$VENV/bin/python"
JARVIS="$VENV/bin/jarvis"
DONE_FLAG="$OJ_HOME/.state/vocal-setup-done"

if [[ ! -x "$JARVIS" ]]; then
  echo "Jarvis n'est pas installé. Lance d'abord :"
  echo "  curl -fsSL https://open-jarvis.github.io/OpenJarvis/install.sh | bash"
  exit 1
fi
mkdir -p "$OJ_HOME/.state"

# Ollama doit tourner
if command -v ollama >/dev/null 2>&1 && ! ollama list >/dev/null 2>&1; then
  nohup ollama serve >"$OJ_HOME/.state/ollama.log" 2>&1 &
  sleep 3
fi

if [[ ! -f "$DONE_FLAG" ]]; then
  echo "=== Installation du mode vocal (une seule fois, quelques minutes) ==="

  echo "→ 1/4 Micro + voix (reconnaissance et synthèse vocale)…"
  if [[ "$(uname)" == "Darwin" ]] && command -v brew >/dev/null 2>&1; then
    brew list espeak-ng >/dev/null 2>&1 || brew install espeak-ng
  fi
  uv pip install --python "$PY" -e "$OJ_HOME/src[speech,voice]" || { echo "Échec de l'installation de la voix."; exit 1; }

  echo "→ 2/4 Choix du modèle selon ta mémoire (RAM)…"
  if [[ "$(uname)" == "Darwin" ]]; then RAM_GB=$(( $(sysctl -n hw.memsize) / 1073741824 ));
  else RAM_GB=$(( $(awk '/MemTotal/{print $2}' /proc/meminfo) / 1048576 )); fi
  if (( RAM_GB >= 16 )); then MODEL="qwen3.5:9b"; else MODEL="qwen3.5:2b"; fi
  echo "   RAM : ${RAM_GB} Go → modèle $MODEL"
  ollama pull "$MODEL" || { echo "Téléchargement du modèle échoué."; exit 1; }

  echo "→ 3/4 Mode agent (fichiers, commandes, web)…"
  [[ -f "$OJ_HOME/config.toml" ]] && cp "$OJ_HOME/config.toml" "$OJ_HOME/config.toml.avant-vocal"
  "$JARVIS" init --preset code-assistant --force --no-download >/dev/null

  echo "→ 4/4 Réglages en français…"
  "$JARVIS" config set intelligence.default_model "$MODEL" >/dev/null
  "$JARVIS" config set speech.language fr >/dev/null
  "$JARVIS" config set speech.voice_id ff_siwis >/dev/null
  "$JARVIS" config set speech.compute_type int8 >/dev/null

  touch "$DONE_FLAG"
  echo "=== Installation terminée ==="
  echo
fi

cat <<'TXT'
Jarvis t'écoute.
  • Parle, puis fais une pause : il comprend que tu as fini.
  • Pour une commande sur l'ordinateur, il te demandera la permission.
  • Pour quitter : dis ou tape /quit (ou Ctrl+C).
TXT
exec "$JARVIS" chat --voice --system "Tu es Jarvis, l'assistant personnel de l'utilisateur. Réponds toujours en français, de façon naturelle et courte, comme à l'oral : pas de listes, pas de titres, pas de symboles. Tu peux utiliser tes outils pour lire des fichiers, lancer des commandes et chercher sur le web quand c'est utile."
