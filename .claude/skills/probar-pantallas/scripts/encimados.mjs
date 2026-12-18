// Busca textos que se encimen con otra cosa en lo que se ve en pantalla.
//
// Mira cada texto visible (que no esté tapado por un modal o un velo) y lo compara con:
//   - otros textos, y
//   - las cajas pintadas de los elementos que no lo contienen: fondo, borde, y también
//     los anillos de box-shadow sin desenfoque y los outline, que se dibujan POR FUERA de
//     la caja y no ocupan lugar (por eso el navegador no los separa del texto).
// Si se tocan más de 1 px, es un choque. Se usa desde capturas.mjs después de cada foto.
//
// Devuelve [{ texto, choca, px }]: qué texto, con qué (selector corto) y cuánto se pisan.

export async function buscarEncimados(page) {
  return page.evaluate(() => {
    const W = innerWidth
    const H = innerHeight
    const visible = (el) => {
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e)
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false
      }
      return true
    }
    const dentro = (r) => r.right > 0 && r.bottom > 0 && r.left < W && r.top < H
    const relacionados = (a, b) => a === b || a.contains(b) || b.contains(a)
    // ¿Lo que se ve en ese punto es el elemento (o algo de él)? Si no, está tapado.
    const arriba = (el, x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return false
      const top = document.elementFromPoint(x, y)
      return !!top && relacionados(el, top)
    }
    const nombre = (el) => {
      const cls = [...el.classList].slice(0, 2).map((c) => '.' + c).join('')
      return el.tagName.toLowerCase() + cls
    }
    // Capa: el ancestro más cercano que flota sobre el resto (fixed, sticky o con z-index).
    // Un menú o un modal tapa lo de abajo a propósito: eso no es un choque.
    const capa = (el) => {
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const cs = getComputedStyle(e)
        if (cs.position === 'fixed' || cs.position === 'sticky') return e
        if (cs.position !== 'static' && cs.zIndex !== 'auto') return e
      }
      return document.body
    }
    // Recorta el rectángulo por los ancestros con overflow (un texto con "…" o un
    // texto solo para lectores de pantalla no ocupan lo que dice su Range).
    const recortar = (el, r) => {
      let { left, top, right, bottom } = r
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const cs = getComputedStyle(e)
        if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
          const c = e.getBoundingClientRect()
          left = Math.max(left, c.left); top = Math.max(top, c.top)
          right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom)
        }
      }
      return { left, top, right, bottom, width: right - left, height: bottom - top }
    }
    const transparente = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)

    // 1. Textos visibles y no tapados
    const textos = []
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const txt = n.textContent.trim()
      const el = n.parentElement
      if (!txt || !el || el.closest('svg, script, style, noscript') || !visible(el)) continue
      const rg = document.createRange()
      rg.selectNodeContents(n)
      for (const r0 of rg.getClientRects()) {
        const r = recortar(el, r0)
        if (r.width < 2 || r.height < 2 || !dentro(r)) continue
        if (!arriba(el, r.left + r.width / 2, r.top + r.height / 2)) continue
        textos.push({ el, capa: capa(el), txt: txt.length > 30 ? txt.slice(0, 30) + '…' : txt, r })
      }
    }

    // 2. Cajas pintadas (con el anillo de box-shadow/outline sumado)
    const cajas = []
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('svg') && el.tagName !== 'svg') continue
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2 || !dentro(r) || !visible(el)) continue
      const cs = getComputedStyle(el)
      let anillo = 0
      // box-shadow: "rgb(…) 0px 0px 0px 4px, …" — cuenta solo los que no tienen desenfoque
      for (const s of cs.boxShadow === 'none' ? [] : cs.boxShadow.split(/,(?![^(]*\))/)) {
        if (/inset/.test(s)) continue
        const nums = (s.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) || []).map(parseFloat)
        const [x = 0, y = 0, blur = 0, spread = 0] = nums
        if (blur === 0 && spread > 0) anillo = Math.max(anillo, spread + Math.max(Math.abs(x), Math.abs(y)))
      }
      if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0)
        anillo = Math.max(anillo, parseFloat(cs.outlineWidth) + Math.max(0, parseFloat(cs.outlineOffset) || 0))
      const borde = ['Top', 'Right', 'Bottom', 'Left'].some(
        (l) => parseFloat(cs[`border${l}Width`]) > 0 && cs[`border${l}Style`] !== 'none' && !transparente(cs[`border${l}Color`]),
      )
      const fondo = !transparente(cs.backgroundColor) || cs.backgroundImage !== 'none'
      if (!anillo && !borde && !fondo && el.tagName !== 'IMG' && el.tagName !== 'svg') continue
      // la caja tiene que verse (no estar detrás de un velo): miro su centro y sus esquinas
      const pts = [
        [r.left + r.width / 2, r.top + r.height / 2],
        [r.left + 3, r.top + 3],
        [r.right - 3, r.bottom - 3],
      ]
      if (!pts.some(([x, y]) => arriba(el, x, y))) continue
      cajas.push({
        el,
        capa: capa(el),
        anillo,
        r: { left: r.left - anillo, top: r.top - anillo, right: r.right + anillo, bottom: r.bottom + anillo },
      })
    }

    const pisa = (a, b) => {
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      return w > 1 && h > 1 ? Math.round(Math.min(w, h)) : 0
    }

    // La caja de un texto incluye aire arriba y abajo de las letras (más en las tipografías
    // grandes). Para comparar texto con texto se usa solo la parte con letras.
    const ajustado = (t) => {
      const fs = parseFloat(getComputedStyle(t.el).fontSize) || 12
      const aire = Math.min(fs * 0.18, t.r.height / 4)
      return { left: t.r.left, right: t.r.right, top: t.r.top + aire, bottom: t.r.bottom - aire }
    }
    const choques = []
    const visto = new Set()
    const anotar = (t, choca, px) => {
      const k = t.txt + '|' + choca
      if (visto.has(k)) return
      visto.add(k)
      choques.push({ texto: t.txt, choca, px })
    }
    for (let i = 0; i < textos.length; i++) {
      const t = textos[i]
      for (let j = i + 1; j < textos.length; j++) {
        const u = textos[j]
        if (relacionados(t.el, u.el) || t.capa !== u.capa) continue
        const px = pisa(ajustado(t), ajustado(u))
        if (px) anotar(t, `el texto "${u.txt}"`, px)
      }
      for (const c of cajas) {
        if (relacionados(t.el, c.el) || t.capa !== c.capa) continue
        const px = pisa(t.r, c.r)
        if (!px) continue
        const core = c.el.getBoundingClientRect()
        if (!pisa(t.r, core)) {
          // Solo lo toca el anillo (box-shadow/outline): no se puede preguntar al navegador
          // quién está arriba, y un anillo pegado a un texto se ve mal igual. Choque.
          anotar(t, nombre(c.el) + ' (su anillo)', px)
          continue
        }
        // Se pisan las cajas: ¿quién se ve en el medio de la zona compartida? Si se ve el
        // texto, la caja está DETRÁS (un fondo, una banda, las flechas del árbol): está bien.
        const x = (Math.max(t.r.left, core.left) + Math.min(t.r.right, core.right)) / 2
        const y = (Math.max(t.r.top, core.top) + Math.min(t.r.bottom, core.bottom)) / 2
        const top = document.elementFromPoint(x, y)
        if (top && relacionados(c.el, top) && !relacionados(t.el, top)) anotar(t, nombre(c.el), px)
      }
    }
    return choques
  })
}
