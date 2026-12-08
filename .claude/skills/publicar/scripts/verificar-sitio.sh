#!/usr/bin/env bash
# Verifica que lo mergeado esté de verdad online en cuantomefalta.app.
#   verificar-sitio.sh <sha del merge>
# La app lleva su versión adentro ("2026.12.05·5bd622e"): si el JavaScript que sirve
# el sitio tiene el sha corto del merge, el deploy llegó. El CDN de GitHub Pages
# puede tardar unos minutos: reintenta hasta 10 min. Después revisa que respondan las
# páginas que no son la app (404 propia, legales, sitemap).
#
# Plan B: si el sitio no se puede abrir desde esta máquina (en la nube el proxy lo
# bloquea con 403), se pregunta a GitHub con `gh api`: el último deployment exitoso
# del entorno github-pages tiene que ser este sha. Sale con 0 y avisa con "⚠
# Verificado por GitHub"; las páginas no se miran.
set -uo pipefail
SHA="${1:?Uso: verificar-sitio.sh <sha del merge>}"
SITIO="${SITIO:-https://cuantomefalta.app}"
REPO="${REPO:-luzzaragoza/cuanto-me-falta}"
CORTO="${SHA:0:7}"

por_github() {
  echo "⚠ No se puede abrir $SITIO desde esta máquina: verifico con GitHub."
  local ultimo
  for _ in $(seq 40); do
    # El último deployment de github-pages cuyo estado más reciente es "success".
    ultimo=""
    for id in $(gh api "repos/$REPO/deployments?environment=github-pages&per_page=10" --jq '.[].id' 2>/dev/null); do
      if [ "$(gh api "repos/$REPO/deployments/$id/statuses?per_page=1" --jq '.[0].state' 2>/dev/null)" = success ]; then
        ultimo=$(gh api "repos/$REPO/deployments/$id" --jq .sha 2>/dev/null); break
      fi
    done
    if [ -n "$ultimo" ] && [[ "$ultimo" == "$SHA"* ]]; then  # sirve con sha largo o corto
      echo "⚠ Verificado por GitHub: el último deploy exitoso de github-pages es $CORTO. Las páginas no se miraron."
      return 0
    fi
    # Si este sha ya se publicó pero después vino otro, no tiene sentido esperar.
    if [ -n "$ultimo" ] && [ "$(gh api "repos/$REPO/deployments?environment=github-pages&sha=$SHA&per_page=1" --jq length 2>/dev/null)" = 1 ] \
       && [ "$(gh api "repos/$REPO/compare/$SHA...$ultimo" --jq .status 2>/dev/null)" = ahead ]; then
      echo "✖ Online hay una versión más nueva (${ultimo:0:7}), no $CORTO."
      return 1
    fi
    sleep 15
  done
  echo "✖ Después de 10 min GitHub no muestra un deploy exitoso de $CORTO (el último es ${ultimo:0:7})."
  return 1
}

if ! curl -sS -o /dev/null --max-time 20 "$SITIO/" 2>/dev/null; then
  por_github; exit $?
fi

ok=0
for _ in $(seq 40); do
  js=$(curl -fsS "$SITIO/?v=$RANDOM" | grep -o '/assets/index-[^"]*\.js' | head -1)
  if [ -n "$js" ] && curl -fsS "$SITIO$js" | grep -q "·$CORTO"; then ok=1; break; fi
  sleep 15
done
[ $ok = 1 ] && echo "✔ La app online es la versión $CORTO." || { echo "✖ Después de 10 min el sitio no sirve la versión $CORTO."; exit 1; }
falla=0
chequear() { # <ruta> <código esperado> [texto que tiene que aparecer]
  local cod; cod=$(curl -s -o /tmp/verif.$$ -w '%{http_code}' "$SITIO$1")
  if [ "$cod" != "$2" ] || { [ -n "${3:-}" ] && ! grep -q "$3" /tmp/verif.$$; }; then
    echo "✖ $1 respondió $cod (esperaba $2${3:+ con «$3»})"; falla=1
  else echo "✔ $1 → $cod"; fi
}
chequear / 200 '¿Cuánto me falta?'
chequear "/no-existe-$RANDOM" 404 'Esta página no existe'
chequear /terminos.html 200
chequear /privacidad.html 200
chequear /sitemap.xml 200 '<urlset'
chequear /uade/ 200
rm -f /tmp/verif.$$
exit $falla
