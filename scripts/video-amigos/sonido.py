"""La canción de "¿Vas a la UADE?", sintetizada. Nada de muestras ni música ajena:
todo sale de senos y ruido con numpy.

Un beat tipo trap a 100 pulsos por minuto (el pulso de la imagen), en La menor:
808 con glissandos, hi-hats en semicorcheas con redobles, palmas en el tercer
tiempo y una melodía punteada con ritmo de tresillo (3-3-2) que se repite.

La forma sigue al video:
  · el gancho        el beat entero desde el primer segundo
  · cada pregunta    se cae el beat: quedan el colchón, la melodía apagada y una
                     subida (riser + redoble) que desemboca en…
  · cada respuesta   el beat de vuelta, con un golpe
  · la última        "¿Y cuánto me falta?": frenazo de cinta y silencio
  · la respuesta     el beat más fuerte (melodía doblada a la octava)
  · el remate        sigue, y termina en un acorde de La menor con novena

Escribe dos archivos: la mezcla completa y otra con SOLO los efectos (toques,
cortes), por si se le quiere poner una canción de TikTok encima.

Uso: python3 sonido.py guion.json salida.wav [solo-efectos.wav]
"""
import json
import sys
import wave

import numpy as np

SR = 48000
PICO_DB = -5.0  # el AAC le agrega ~2,5 dB al 808 saturado: así el MP4 queda cerca de −3

guion = json.load(open(sys.argv[1], encoding="utf-8"))
salida = sys.argv[2]
salida_efectos = sys.argv[3] if len(sys.argv) > 3 else None
DUR = guion["dur"]
N = int(DUR * SR)
B = guion["compas"]
S = B / 16  # una semicorchea
rng = np.random.default_rng(1621)
COMPASES = int(np.ceil(DUR / B - 1e-6))


def T(compas, paso=0.0):
    """El instante de un compás y de una de sus 16 semicorcheas."""
    return compas * B + paso * S


SEMITONO = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def hz(nombre):
    """'A1' → 55 Hz (notación inglesa: C = Do, A = La)."""
    return 261.63 * 2 ** ((SEMITONO[nombre[0]] + 12 * (int(nombre[1:]) - 4)) / 12)


# ── La mesa ──────────────────────────────────────────────────────────────────
class Capa:
    """Una pista: señal seca en estéreo más lo que se manda a la reverb."""

    def __init__(self):
        self.seco = np.zeros((N, 2))
        self.envio = np.zeros((N, 2))

    def poner(self, s, t, gan=1.0, pan=0.0, rev=0.1):
        i = int(round(t * SR))
        if i >= N or i < 0:
            return
        s = s[: N - i]
        if s.ndim == 1:
            izq, der = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
            s = np.stack([s * izq, s * der], axis=1)
        self.seco[i : i + len(s)] += s * gan
        self.envio[i : i + len(s)] += s * gan * rev


def tiempo(dur):
    return np.arange(int(dur * SR)) / SR


def ruido(dur, f_min, f_max):
    """Ruido blanco con solo una franja de frecuencias."""
    n = int(dur * SR)
    espectro = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    espectro[(f < f_min) | (f > f_max)] = 0
    s = np.fft.irfft(espectro, n)
    return s / np.max(np.abs(s))


def entrada(s, ms=2):
    n = int(ms / 1000 * SR)
    s[:n] *= np.linspace(0, 1, n)
    return s


# ── La batería ───────────────────────────────────────────────────────────────
def bombo(f0=170, f1=52, tau=0.07, dur=0.3):
    """Corto y con golpe: la cola la pone el 808."""
    t = tiempo(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.022)
    fase = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(fase) * np.exp(-t / tau) + 0.45 * ruido(dur, 2500, 9000) * np.exp(-t / 0.004)
    return entrada(np.tanh(2.2 * s), 1)


def ochocientos(f, dur, hasta=None):
    """El 808: un seno grave saturado (la saturación le da armónicos que un
    celular sí reproduce). `hasta` = glissando a esa nota en el último tramo."""
    t = tiempo(dur)
    fr = f * (1 + 0.06 * np.exp(-t / 0.02))
    if hasta:
        k = np.clip((t - dur * 0.65) / (dur * 0.35), 0, 1)
        fr = fr * (hasta / f) ** (k * k)
    fase = 2 * np.pi * np.cumsum(fr) / SR
    env = np.clip(t / 0.003, 0, 1) * np.exp(-t / 1.5) * np.clip((dur - t) / 0.03, 0, 1)
    # más saturación = más armónicos (110, 165, 220 Hz…), que son lo que se oye en un celular
    return np.tanh(4.2 * (np.sin(fase) + 0.35 * np.sin(2 * fase)) * env) * 0.9


def palmas():
    t = tiempo(0.4)
    env = sum(np.where(t >= d, np.exp(-(t - d) / 0.01), 0) for d in (0, 0.009, 0.019)) * 0.55
    env = env + np.where(t >= 0.026, np.exp(-(t - 0.026) / 0.1), 0)
    return ruido(0.4, 900, 6000) * env


def caja():
    t = tiempo(0.3)
    cuerpo = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.04)
    return entrada(0.5 * cuerpo + ruido(0.3, 1500, 9500) * np.exp(-t / 0.07), 1)


def platillo(dur=0.045, tau=0.011):
    t = tiempo(dur)
    return ruido(dur, 7000, 16000) * np.exp(-t / tau)


BOMBO, PALMAS, CAJA = bombo(), palmas(), caja()
HATS = [platillo() for _ in range(4)]  # unos pocos, para que no suenen todos idénticos
HAT_ABIERTO = platillo(0.32, 0.08)


def crash(dur=2.6):
    t = tiempo(dur)
    return ruido(dur, 3500, 14000) * np.clip(t / 0.004, 0, 1) * np.exp(-t / 0.75)


def riser(dur):
    """La subida antes del golpe: ruido que crece y un tono que trepa."""
    t = tiempo(dur)
    env = (t / dur) ** 2.2
    f = 280 * 5 ** (t / dur)
    tono = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return ruido(dur, 1500, 12000) * env * 0.7 + tono * env * 0.3


# ── Lo melódico ──────────────────────────────────────────────────────────────
def pluck(f, dur=0.9, brillo=1.0):
    """La melodía: cuerda punteada (los armónicos agudos se apagan primero) con
    una capa de campana FM, apenas desafinada. `brillo` bajo = sordina."""
    t = tiempo(dur)
    s = np.zeros(len(t))
    k = 1
    while k * f < 9000 and k <= 12:
        s += np.sin(2 * np.pi * k * f * t) / k**1.1 * np.exp(-t * (3.2 + k * 3.0 / brillo))
        k += 1
    campana = np.sin(2 * np.pi * f * 1.004 * t + 1.4 * brillo * np.exp(-t / 0.12) * np.sin(2 * np.pi * 2 * f * t))
    s += 0.45 * campana * np.exp(-t / 0.45)
    return entrada(s, 2) * np.clip((dur - t) / 0.05, 0, 1)


def colchon(notas, dur, ataque=0.25, suelta=0.5):
    """Un colchón de cuerdas sintéticas: tres voces apenas desafinadas por nota."""
    n = int((dur + suelta) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for nombre in notas:
        f = hz(nombre)
        for desaf, pan in ((-0.005, -0.7), (0.0, 0.0), (0.0055, 0.7)):
            s = np.zeros(n)
            k = 1
            while k * f < 3500 and k <= 6:
                s += np.sin(2 * np.pi * k * f * (1 + desaf) * t + rng.uniform(0, 6.28)) / k**1.5
                k += 1
            out[:, 0] += s * np.cos((pan + 1) * np.pi / 4)
            out[:, 1] += s * np.sin((pan + 1) * np.pi / 4)
    env = np.clip(t / ataque, 0, 1) ** 1.5 * np.clip((dur + suelta - t) / suelta, 0, 1) ** 1.5
    return out * env[:, None] / np.sqrt(len(notas))


def toquecito(f0, f1, tau=0.012, dur=0.08):
    t = tiempo(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.02)
    return entrada(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau), 2)


def aire(dur=0.45):
    t = tiempo(dur)
    return ruido(dur, 300, 2600) * np.sin(np.pi * t / dur) ** 2


# ── La forma ─────────────────────────────────────────────────────────────────
ACORDES = {  # bajo del 808 y notas del colchón
    "Am": ("A1", ["A3", "C4", "E4", "G4"]),
    "F": ("F1", ["F3", "A3", "C4", "E4"]),
    "C": ("C2", ["G3", "C4", "E4", "B4"]),
    "G": ("G1", ["G3", "B3", "D4", "A4"]),
    "Am9": ("A1", ["A3", "C4", "E4", "G4", "B4"]),
}
VUELTA = ["Am", "F", "C", "G"]
# La melodía, en semicorcheas: ritmo de tresillo (0, 3, 6 · 8, 11, 14), pegadizo.
MELODIA = {
    "Am": [(0, "E5"), (3, "C5"), (6, "A4"), (8, "E5"), (11, "D5"), (14, "C5")],
    "F": [(0, "C5"), (3, "A4"), (6, "F4"), (8, "A4"), (11, "C5"), (14, "D5")],
    "C": [(0, "E5"), (3, "G5"), (6, "E5"), (8, "C5"), (11, "D5"), (14, "E5")],
    "G": [(0, "D5"), (3, "B4"), (6, "G4"), (10, "B4"), (12, "D5")],
}

preguntas = [round(p["t0"] / B) for p in guion["preguntas"]]
c_cierre = round(guion["marcas"]["cierre"] / B)
c_frena = preguntas[-1]  # "¿Y cuánto me falta?"
modo = {}
for c in range(COMPASES):
    if c == COMPASES - 1:
        modo[c] = "fin"
    elif c == c_frena:
        modo[c] = "frena"
    elif c in preguntas:
        modo[c] = "corte"
    elif c_frena < c < c_cierre:
        modo[c] = "explota"
    else:
        modo[c] = "beat"


def acorde_de(c):
    """El acorde del compás: la vuelta arranca de nuevo en La menor con cada respuesta."""
    m = modo[c]
    if m == "corte":
        return "G"  # el VII, que pide volver a La menor
    if m == "fin":
        return "Am9"
    inicio = c
    while inicio > 0 and modo[inicio - 1] in ("beat", "explota"):
        inicio -= 1
    return VUELTA[(c - inicio) % 4]


musica, colch, despues, efectos = Capa(), Capa(), Capa(), Capa()
golpes_bombo = []

for c in range(COMPASES):
    m = modo[c]
    ac = acorde_de(c)
    raiz, notas = ACORDES[ac]
    beat = m in ("beat", "explota", "frena")
    # en el compás que frena, solo el primer tiempo: el resto lo come el frenazo
    vale = (lambda p: p < 4) if m == "frena" else (lambda p: True)

    if beat:
        # bombo + 808: en los compases pares 0·7·10, en los impares 0·10·13
        pasos = [0, 7, 10] if c % 2 == 0 else [0, 10, 13]
        sig = ACORDES[acorde_de(c + 1) if c + 1 < COMPASES else ac][0]
        for i, p in enumerate(pasos):
            if not vale(p):
                continue
            fin = pasos[i + 1] if i + 1 < len(pasos) else 16
            ultimo = i == len(pasos) - 1
            # el último 808 del compás impar se desliza a la nota que viene
            glis = hz(sig) if (ultimo and c % 2 == 1 and sig != raiz) else None
            musica.poner(ochocientos(hz(raiz), (fin - p) * S, glis), T(c, p), 0.36, rev=0.0)
            musica.poner(BOMBO, T(c, p), 0.55 if p == 0 else 0.42, rev=0.02)
            golpes_bombo.append(T(c, p))
        # palmas en el tercer tiempo (medio tiempo, como el trap)
        if vale(8):
            musica.poner(PALMAS, T(c, 8), 0.55, pan=0.05, rev=0.22)
            musica.poner(CAJA, T(c, 8), 0.32, rev=0.15)
        if m == "explota" and c % 2 == 1:
            musica.poner(PALMAS, T(c, 15), 0.2, pan=-0.1, rev=0.2)
        # hi-hats: semicorcheas con acentos, y redobles al final de los compases impares
        vel = [1.0, 0.45, 0.7, 0.45]
        for p in range(16):
            if not vale(p):
                continue
            if c % 2 == 1 and p >= 12:
                n = 3 if c % 4 == 3 and p >= 13 else 2  # fusas, y tresillos de fusa cada cuatro
                for k in range(n):
                    musica.poner(HATS[(p + k) % 4], T(c, p + k / n), 0.15 + 0.03 * k, pan=0.25, rev=0.03)
                continue
            musica.poner(HATS[p % 4], T(c, p), 0.22 * vel[p % 4] * (1.15 if m == "explota" else 1), pan=0.25, rev=0.03)
        if c % 2 == 0 and vale(14):
            musica.poner(HAT_ABIERTO, T(c, 14), 0.15, pan=0.25, rev=0.05)
        # la melodía, con un eco a las tres semicorcheas
        for p, nota in MELODIA[ac]:
            if not vale(p):
                continue
            s = pluck(hz(nota))
            musica.poner(s, T(c, p), 0.34, pan=-0.1, rev=0.25)
            musica.poner(s, T(c, p + 3), 0.11, pan=0.55, rev=0.35)
            if m == "explota":
                musica.poner(pluck(2 * hz(nota), 0.7), T(c, p), 0.12, pan=0.2, rev=0.3)
        if m != "frena":
            colch.poner(colchon(notas, B, 0.2, 0.5), T(c), 0.1, rev=0.4)

    elif m == "corte":
        # se cae el beat: colchón, melodía con sordina, hats en corcheas y la subida
        colch.poner(colchon(notas, B, 0.15, 0.3), T(c), 0.14, rev=0.5)
        for p, nota in MELODIA[ac]:
            musica.poner(pluck(hz(nota), 0.9, 0.35), T(c, p), 0.22, pan=-0.1, rev=0.45)
        for p in range(0, 8, 2):
            musica.poner(HATS[p % 4], T(c, p), 0.05, pan=0.25, rev=0.05)
        musica.poner(riser(B / 2), T(c, 8), 0.12, rev=0.2)
        for k, p in enumerate(range(8, 16)):
            musica.poner(CAJA, T(c, p), 0.06 + 0.035 * k, rev=0.15)
        for k in range(4):  # el último tiempo, en fusas
            musica.poner(CAJA, T(c, 14 + k / 2), 0.3 + 0.03 * k, rev=0.15)

    elif m == "fin":
        # el último acorde: un 808 largo, el colchón y la melodía que cierra en La
        despues.poner(ochocientos(hz(raiz), B * 0.95), T(c), 0.42, rev=0.0)
        despues.poner(BOMBO, T(c), 0.55)
        despues.poner(crash(), T(c), 0.12, rev=0.4)
        despues.poner(colchon(notas, B * 0.7, 0.05, 0.7), T(c), 0.13, rev=0.5)
        for i, nota in enumerate(["E5", "A5"]):
            despues.poner(pluck(hz(nota), 1.6), T(c, i * 3), 0.34, pan=-0.1, rev=0.4)

# Un golpe en cada respuesta (después de cada pregunta) y en el remate.
for c in [*preguntas, c_cierre - 1]:
    t = T(c + 1)
    grande = c == c_frena
    despues.poner(crash(), t, 0.16 if grande else 0.11, rev=0.4)
    despues.poner(bombo(130, 42, 0.3, 1.0), t, 0.45 if grande else 0.32, rev=0.1)
# La última pregunta: después del frenazo, silencio, y la subida más larga.
despues.poner(riser(B * 0.55), T(c_frena + 1) - B * 0.55, 0.15, rev=0.2)

# ── Los efectos (lo que pasa en pantalla) ────────────────────────────────────
PENTA = ["A4", "C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6", "A6"]
for e in guion["sonido"]:
    t, tipo = e["t"], e["tipo"]
    if tipo == "toque":
        efectos.poner(toquecito(720, 640), t, 0.2, rev=0.0)
    elif tipo == "whoosh":
        efectos.poner(aire(), t, 0.05, rev=0.15)
    elif tipo == "pregunta":
        efectos.poner(aire(0.3), t - 0.05, 0.04, rev=0.2)
    elif tipo == "aprobar":  # el año entero en verde: una nota por materia, subiendo
        for i in range(e["cuantas"]):
            efectos.poner(pluck(hz(PENTA[i % len(PENTA)]), 0.6, 1.3), t + i * S / 2, 0.16 + 0.01 * i, pan=-0.4 + 0.08 * i, rev=0.25)


# ── Mezcla ───────────────────────────────────────────────────────────────────
def reverb(x):
    largo = int(1.3 * SR)
    t = np.arange(largo) / SR
    canales = []
    for c in range(2):
        ir = rng.standard_normal(largo) * np.exp(-t / 0.22)
        ir[: int(0.012 * SR)] = 0
        ir = np.convolve(ir, np.ones(12) / 12, mode="same")
        ir /= np.sqrt(np.sum(ir**2))
        m = len(x) + largo
        canales.append(np.fft.irfft(np.fft.rfft(x[:, c], m) * np.fft.rfft(ir, m), m)[: len(x)])
    return np.stack(canales, axis=1)


def mezclar(capa):
    return capa.seco + 0.45 * reverb(capa.envio)


# El colchón "respira" con el bombo (sidechain): baja de golpe y vuelve.
respira = np.ones(N)
largo = int(0.35 * SR)
curva = 1 - 0.7 * np.exp(-np.arange(largo) / SR / 0.11)
for tb in golpes_bombo:
    i = int(tb * SR)
    j = min(N, i + largo)
    respira[i:j] = np.minimum(respira[i:j], curva[: j - i])
mus = mezclar(musica) + mezclar(colch) * respira[:, None]

# El frenazo de cinta: la velocidad cae de 1 a 0 en 0,7 s, y después silencio.
i0 = int(T(c_frena) * SR)
d = 0.7
n = int(d * SR)
tt = np.arange(n) / SR
pos = i0 + (tt - tt**2 / (2 * d)) * SR
eje = np.arange(N)
frenado = np.stack([np.interp(pos, eje, mus[:, k]) for k in range(2)], axis=1)
mus[i0 : i0 + n] = frenado * ((1 - tt / d) ** 0.6)[:, None]
mus[i0 + n : int(T(c_frena + 1) * SR)] = 0

mus = mus + mezclar(despues)
fx = mezclar(efectos)
mix = mus + fx
cola = int(1.6 * SR)
mix[-cola:] *= (np.linspace(1, 0, cola) ** 1.4)[:, None]

# Limitador suave: redondea los picos para que el resto no quede bajo.
escala = 1 / np.percentile(np.abs(mix), 99.9)
mix = np.tanh(mix * escala * 0.9) / np.tanh(0.9)
ganancia = 10 ** (PICO_DB / 20) / np.max(np.abs(mix))
mix *= ganancia


def escribir(ruta, x):
    with wave.open(ruta, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


escribir(salida, mix)
if salida_efectos:
    # los mismos efectos, al mismo volumen relativo que en la mezcla
    solo = np.tanh(fx * escala * 0.9) / np.tanh(0.9) * ganancia
    escribir(salida_efectos, solo)


def db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def rms(t0, t1):
    return db(np.sqrt(np.mean(mix[int(t0 * SR) : int(t1 * SR)] ** 2)))


print(f"✓ sonido: {DUR:.1f} s · pico {db(np.max(np.abs(mix))):.1f} dB")
print("  compases:", " ".join(f"{c}:{modo[c][:3]}" for c in range(COMPASES)))
print(f"  beat (respuesta 1): {rms(T(3), T(6)):.1f} dB · pregunta: {rms(T(6), T(7)):.1f} dB")
print(f"  frenazo y silencio: {rms(T(c_frena) + 0.75, T(c_frena, 10)):.0f} dB · la respuesta final: {rms(T(c_frena + 1), T(c_cierre)):.1f} dB")
