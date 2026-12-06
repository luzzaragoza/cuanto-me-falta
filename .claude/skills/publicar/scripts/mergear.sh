#!/usr/bin/env bash
# Mergea un PR y espera a que termine el deploy a GitHub Pages.
#   mergear.sh <número de PR>          (SOLO con el OK de Luz en la conversación)
# Imprime el sha del merge en la última línea ("merge <sha>"). Sale con 1 si no se
# pudo mergear o si el deploy falló, 2 si el deploy no terminó en 20 min.
set -uo pipefail
PR="${1:?Uso: mergear.sh <número de PR>}"
REPO="${REPO:-luzzaragoza/cuanto-me-falta}"
DEPLOY="${DEPLOY:-Deploy a GitHub Pages}"
M=$(gh api -X PUT "repos/$REPO/pulls/$PR/merge" -f merge_method=merge --jq .sha) || {
  echo "✖ GitHub no dejó mergear el PR #$PR (¿checks en rojo, conflicto o ya mergeado?)."
  exit 1
}
echo "Mergeado: $M. Espero el deploy…"
for _ in $(seq 80); do
  d=$(gh api "repos/$REPO/actions/runs?head_sha=$M&per_page=20" \
    --jq "[.workflow_runs[] | select(.name==\"$DEPLOY\") | {estado: .status, resultado: .conclusion, link: .html_url}]" 2>/dev/null) || d='[]'
  if echo "$d" | grep -q '"estado":"completed"'; then
    echo "$d"
    echo "$d" | grep -q '"resultado":"success"' || { echo "✖ El deploy falló."; echo "merge $M"; exit 1; }
    echo "✔ Deploy terminado."
    echo "merge $M"
    exit 0
  fi
  sleep 15
done
echo "✖ El deploy no terminó en 20 minutos."
echo "merge $M"
exit 2
