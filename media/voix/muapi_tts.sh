#!/bin/bash
# Génère une voix off via MuAPI (clé injectée par le proxy de l'environnement cloud).
# usage: muapi_tts.sh <endpoint> <json_payload> <output_file>
EP=$1; PAYLOAD=$2; OUT=$3; B=https://api.muapi.ai/api/v1
R=$(curl -s --max-time 60 -X POST -H 'Content-Type: application/json' "$B/$EP" -d "$PAYLOAD")
ID=$(echo "$R" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("request_id") or d.get("id") or "")' 2>/dev/null)
[ -z "$ID" ] && { echo "SUBMIT FAIL $OUT: $R"; exit 1; }
for i in $(seq 1 90); do sleep 2
  P=$(curl -s --max-time 30 "$B/predictions/$ID/result")
  ST=$(echo "$P" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("status",""))' 2>/dev/null)
  case "$ST" in completed|succeeded)
    URL=$(echo "$P" | python3 -c 'import sys,json;d=json.load(sys.stdin);o=d.get("outputs") or [];print(o[0] if o else d.get("url") or (d.get("output") or {}).get("url",""))')
    curl -s -L --max-time 60 -o "$OUT" "$URL"; echo "OK $OUT ($URL)"; exit 0;;
  failed|error) echo "FAIL $OUT: $P"; exit 1;; esac
done; echo "TIMEOUT $OUT"
