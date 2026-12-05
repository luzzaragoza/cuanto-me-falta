#!/usr/bin/env bash
# Espera a que terminen los checks de CI de un commit y dice cómo salieron.
#   esperar-checks.sh <sha>            (correrlo en segundo plano: tarda ~5 min)
# Sale con 0 si todos pasaron, 1 si alguno falló (muestra cuál y el link), 2 si se
# cansó de esperar (30 min). Usa solo `gh api` (REST): `gh pr` no anda en la nube.
set -uo pipefail
SHA="${1:?Uso: esperar-checks.sh <sha del commit>}"
REPO="${REPO:-luzzaragoza/cuanto-me-falta}"
for _ in $(seq 120); do
  o=$(gh api "repos/$REPO/commits/$SHA/check-runs?per_page=100" \
    --jq '[.check_runs[] | {nombre: .name, estado: .status, resultado: .conclusion, link: .html_url}]' 2>/dev/null) || o='[]'
  # Recién pusheado puede no haber checks todavía: "[]" no es "pasaron".
  if [ "$o" != "[]" ] && ! echo "$o" | grep -q '"estado":"\(queued\|in_progress\|pending\)"'; then
    echo "$o"
    if echo "$o" | grep -q '"resultado":"\(failure\|cancelled\|timed_out\|action_required\)"'; then
      echo "✖ Falló al menos un check."
      exit 1
    fi
    echo "✔ Todos los checks pasaron."
    exit 0
  fi
  sleep 15
done
echo "✖ Pasaron 30 minutos y los checks no terminaron."
exit 2
