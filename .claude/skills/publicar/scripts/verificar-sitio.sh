#!/usr/bin/env bash
# Verifica que lo mergeado esté de verdad online en cuantomefalta.app.
#   verificar-sitio.sh <sha del merge>
# La app lleva su versión adentro ("2026.12.05·5bd622e"): si el JavaScript que sirve
# el sitio tiene el sha corto del merge, el deploy llegó. El CDN de GitHub Pages
# puede tardar unos minutos: reintenta hasta 10 min. Después revisa que respondan las
# páginas que no son la app (404 propia, legales, sitemap).
set -uo pipefail
SHA="${1:?Uso: verificar-sitio.sh <sha del merge>}"
SITIO="${SITIO:-https://cuantomefalta.app}"
CORTO="${SHA:0:7}"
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
