"""El sonido de "Anótense juntos", sintetizado. Nada de muestras ni música ajena:
todo sale de senos y ruido con numpy (los instrumentos son los mismos del video
de la abuela: scripts/video/sonido.py).

Una base moderna a 100 pulsos por minuto, el mismo pulso de la imagen:

  · el grupo      pulso nervioso, platillos en semicorcheas y un "pop" por mensaje
                  (cada persona con su nota). En "¿Y Juli?" se corta todo
  · la app        entra la base completa; un acento en "Anotarme al mismo"
  · el grupo      la base sigue, más cálida
  · el cierre     vuelve todo, y un acorde que queda sonando

Uso: python3 sonido.py guion.json salida.wav
"""
import json
import sys
import wave

import numpy as np

SR = 48000
PICO_DB = -3.0

guion = json.load(open(sys.argv[1], encoding="utf-8"))
salida = sys.argv[2]
DUR = guion["dur"]
N = int(DUR * SR)
rng = np.random.default_rng(2027)
B = guion["compas"]
Q = B / 4
S = B / 16
COMPASES = round(DUR / B)


def T(compas, paso=0):
    """El instante de un compás y de una de sus 16 semicorcheas."""
    return compas * B + paso * S


SEMITONO = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def hz(nombre):
    return 261.63 * 2 ** ((SEMITONO[nombre[0]] + 12 * (int(nombre[1:]) - 4)) / 12)


ACORDES = {
    "C": ("C2", ["E3", "G3", "B3", "E4"]),
    "Am": ("A2", ["G3", "C4", "E4", "G4"]),
    "F": ("F2", ["A3", "C4", "E4", "A4"]),
    "G": ("G2", ["B3", "D4", "E4", "G4"]),
    "Dm": ("D3", ["F3", "A3", "C4", "E4"]),
    "Gsus": ("G2", ["C4", "D4", "G4", "A4"]),
}

# ── La mesa de mezcla ────────────────────────────────────────────────────────
class Capa:
    """Una pista: señal seca en estéreo más lo que se manda a la reverb."""

    def __init__(self):
        self.seco = np.zeros((N, 2))
        self.envio = np.zeros((N, 2))

    def poner(self, s, t, gan=1.0, pan=0.0, rev=0.15):
        i = int(round(t * SR))
        if i >= N or i < 0:
            return
        s = s[: N - i]
        if s.ndim == 1:  # mono: se ubica con el paneo
            izq, der = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
            s = np.stack([s * izq, s * der], axis=1)
        self.seco[i : i + len(s)] += s * gan
        self.envio[i : i + len(s)] += s * gan * rev


def tiempo(dur):
    return np.arange(int(dur * SR)) / SR


def ruido(dur, f_min, f_max):
    """Ruido blanco al que se le deja solo una franja de frecuencias."""
    n = int(dur * SR)
    espectro = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    espectro[(f < f_min) | (f > f_max)] = 0
    s = np.fft.irfft(espectro, n)
    return s / np.max(np.abs(s))


def suavizar_inicio(s, ms=3):
    n = int(ms / 1000 * SR)
    s[:n] *= np.linspace(0, 1, n)
    return s


# ── La batería ───────────────────────────────────────────────────────────────
def hacer_bombo(f0=140, f1=46, tau=0.17, dur=0.5):
    """Grave, pero con armónicos: un parlante de celular no reproduce los 46 Hz."""
    t = tiempo(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.03)
    fase = 2 * np.pi * np.cumsum(f) / SR
    s = (np.sin(fase) + 0.45 * np.sin(2 * fase) + 0.25 * np.sin(3 * fase) + 0.12 * np.sin(5 * fase)) * np.exp(-t / tau)
    s += 0.3 * ruido(dur, 1500, 6000) * np.exp(-t / 0.006)
    return suavizar_inicio(np.tanh(1.4 * s), 1.5)


def hacer_caja():
    t = tiempo(0.3)
    cuerpo = np.sin(2 * np.pi * 195 * t) * np.exp(-t / 0.045)
    return suavizar_inicio(0.55 * cuerpo + ruido(0.3, 1400, 8500) * np.exp(-t / 0.075), 1)


def hacer_palmas():
    t = tiempo(0.35)
    env = sum(np.where(t >= d, np.exp(-(t - d) / 0.012), 0) for d in (0, 0.011, 0.023)) * 0.6 + np.where(t >= 0.03, np.exp(-(t - 0.03) / 0.09), 0)
    return ruido(0.35, 900, 5000) * env


def hacer_platillo(abierto=False):
    dur = 0.4 if abierto else 0.08
    t = tiempo(dur)
    return ruido(dur, 6500, 14000) * np.exp(-t / (0.11 if abierto else 0.02))


BOMBO, CAJA, PALMAS = hacer_bombo(), hacer_caja(), hacer_palmas()
PLATILLO, PLATILLO_ABIERTO = hacer_platillo(), hacer_platillo(True)


# ── Los instrumentos con nota ────────────────────────────────────────────────
def teclas(f, dur=2.6):
    """Piano eléctrico: un seno modulado por otro (FM). Cálido, sin campanilleo."""
    t = tiempo(dur)
    indice = 1.3 * np.exp(-t / 0.3) + 0.2
    s = np.sin(2 * np.pi * f * t + indice * np.sin(2 * np.pi * f * t)) * np.exp(-t / 1.3)
    s *= 1 + 0.06 * np.sin(2 * np.pi * 4.5 * t)  # un vibrato de volumen muy leve
    return suavizar_inicio(s, 6) * np.clip((dur - t) / 0.15, 0, 1)


def punteo(f, brillo=1.0, dur=0.9):
    """Una nota punteada: los armónicos agudos se apagan primero (suena a cuerda, no a campana)."""
    t = tiempo(dur)
    s = np.zeros(len(t))
    k = 1
    while k * f < 7000 and k <= 14:
        s += np.sin(2 * np.pi * k * f * t) / k * np.exp(-t * (2.6 + k * 2.8 / brillo))
        k += 1
    return suavizar_inicio(s, 2)


def bajo(f, dur):
    t = tiempo(dur)
    s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) + 0.28 * np.sin(2 * np.pi * 3 * f * t) + 0.1 * np.sin(2 * np.pi * 4 * f * t)
    env = np.clip(t / 0.012, 0, 1) * (0.55 + 0.45 * np.exp(-t / 0.25)) * np.clip((dur - t) / 0.06, 0, 1)
    return np.tanh(1.3 * s * env)


def colchon(notas, dur, ataque=0.6, suelta=0.6, curva=None):
    """Un fondo de cuerdas sintéticas: tres voces apenas desafinadas por nota."""
    n = int((dur + suelta) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for nombre in notas:
        f = hz(nombre)
        for desaf, pan in ((-0.004, -0.7), (0.0, 0.0), (0.0045, 0.7)):
            s = np.zeros(n)
            k = 1
            while k * f < 4200 and k <= 6:
                s += np.sin(2 * np.pi * k * f * (1 + desaf) * t + rng.uniform(0, 6.28)) / k**1.4
                k += 1
            out[:, 0] += s * np.cos((pan + 1) * np.pi / 4)
            out[:, 1] += s * np.sin((pan + 1) * np.pi / 4)
    env = np.clip(t / ataque, 0, 1) ** 1.5 * np.clip((dur + suelta - t) / suelta, 0, 1) ** 1.5
    if curva is not None:
        env = env * curva(t)
    return out * env[:, None] / np.sqrt(len(notas))


# ── Los efectos ──────────────────────────────────────────────────────────────
def toquecito(f0, f1, tau=0.03, dur=0.12):
    t = tiempo(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.02)
    fase = 2 * np.pi * np.cumsum(f) / SR
    return suavizar_inicio((np.sin(fase) + 0.3 * np.sin(2 * fase)) * np.exp(-t / tau), 2)


def aire(dur=0.5):
    """Un cambio de plano: ruido grave que pasa. Corto y discreto."""
    t = tiempo(dur)
    return ruido(dur, 300, 2400) * np.sin(np.pi * t / dur) ** 2


def lapiz(largo=False):
    """El lápiz sobre el papel: trazos cortos de ruido, con el raspado adentro."""
    trazos = [0.34, 0.3] if largo else [0.13, 0.1, 0.16]
    partes = []
    for d in trazos:
        t = tiempo(d)
        raspa = 0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(38, 60) * t) ** 2
        partes.append(ruido(d, 1800, 7000) * np.sin(np.pi * t / d) ** 0.6 * raspa)
        partes.append(np.zeros(int(rng.uniform(0.03, 0.06) * SR)))
    return np.concatenate(partes)



capa = Capa()


def compas(acorde, bateria=None, bajo_=0.0, teclas_=0.2, lento=False):
    return dict(acorde=acorde, bateria=bateria, bajo=bajo_, teclas=teclas_, lento=lento)


# ── 1. El plan: qué suena en cada compás ─────────────────────────────────────
VUELTA = ["Am", "F", "C", "G"]
M = guion["marcas"]
C_APP = round(M["app"] / B)  #        donde entra la app
C_VUELTA = round(M["vuelta"] / B)  #  de vuelta en el grupo
C_CIERRE = round(M["cierre"] / B)
PLAN = {}
for c in range(0, C_APP - 1):  #       el grupo: pulso nervioso
    PLAN[c] = compas(VUELTA[c % 4], "nervio", 0.5 + 0.03 * c, 0.0)
PLAN[C_APP - 1] = compas("G", "nervio", 0.0, 0.0)  # "¿Y Juli?": se corta (ver suena)
for c in range(C_APP, C_VUELTA):  #   la app
    PLAN[c] = compas(VUELTA[c % 4], "base", 0.6, 0.18)
for c in range(C_VUELTA, C_CIERRE):  # de vuelta en el grupo, más cálido
    PLAN[c] = compas(["C", "G", "Am", "F"][(c - C_VUELTA) % 4], "base", 0.6, 0.22)
for c in range(C_CIERRE, COMPASES):  # el cierre
    ultimo = c == COMPASES - 1
    PLAN[c] = compas(["Am", "F", "C"][min(c - C_CIERRE, 2)], None if ultimo else "fuerte", 0.0 if ultimo else 0.7, 0.24, lento=ultimo)

PATRON = {
    "nervio": dict(bombo=[0, 8], caja=[], plato=range(16), aro=[4, 12]),
    "base": dict(bombo=[0, 6, 10], caja=[4, 12], plato=range(0, 16, 2), abierto=[14]),
    "fuerte": dict(bombo=[0, 6, 10, 13], caja=[4, 12], palmas=[4, 12], plato=range(16), abierto=[14]),
}

# "¿Y Juli?" cae en el último tiempo del compás 2: desde ahí la base se calla.
FRENO = next((e["t"] for e in guion["sonido"] if e["tipo"] == "freno"), None)


def suena(c, paso):
    return FRENO is None or not (FRENO - 0.01 <= T(c, paso) < M["app"])


for c, p in PLAN.items():
    t0 = T(c)
    bajo_nota, notas = ACORDES[p["acorde"]]
    fuerte = p["bateria"] == "fuerte"
    pat = PATRON.get(p["bateria"])
    if pat:
        for paso in [x for x in pat["bombo"] if suena(c, x)]:
            capa.poner(BOMBO, T(c, paso), 0.62 if fuerte else 0.5, rev=0.03)
        for paso in pat.get("caja", []):
            capa.poner(CAJA, T(c, paso), 0.42 if fuerte else 0.35, rev=0.18)
        for paso in pat.get("palmas", []):
            capa.poner(PALMAS, T(c, paso), 0.26, pan=0.15, rev=0.25)
        for paso in [x for x in pat.get("aro", []) if suena(c, x)]:
            capa.poner(toquecito(820, 760, 0.012, 0.06), T(c, paso), 0.2, pan=0.2, rev=0.2)
        for paso in [x for x in pat["plato"] if suena(c, x)]:
            acento = 1.0 if paso % 4 == 2 else 0.6 if paso % 2 == 0 else 0.35
            capa.poner(PLATILLO, T(c, paso), 0.13 * acento * (1.15 if fuerte else 1), pan=0.3, rev=0.08)
        for paso in pat.get("abierto", []):
            capa.poner(PLATILLO_ABIERTO, T(c, paso), 0.1, pan=0.3, rev=0.1)
    if p["bajo"]:
        f = hz(bajo_nota)
        if p["bateria"] == "nervio":  # corcheas repetidas: la ansiedad
            for paso in [x for x in range(0, 16, 2) if suena(c, x)]:
                capa.poner(bajo(f, S * 1.7), T(c, paso), 0.3 * p["bajo"], rev=0.03)
        else:
            for paso, dur, k in ((0, 5, 1), (6, 3, 1), (10, 2, 1), (13, 2, 2 if c % 2 else 1.5)):
                capa.poner(bajo(f * k, dur * S * 0.95), T(c, paso), 0.36 * p["bajo"], rev=0.03)
    if p["teclas"]:
        golpes = [(0, 1.0)] if p["lento"] else [(0, 1.0), (10, 0.6)]
        for paso, fuerza in golpes:
            for i, nota in enumerate(notas):
                capa.poner(teclas(hz(nota), 3.2 if p["lento"] else 2.2), T(c, paso) + i * 0.018, p["teclas"] * fuerza, pan=-0.3 + 0.2 * i, rev=0.3)

# Un redoble que lleva del "Pará, me fijo" a la app, y aire que se junta.
for i, paso in enumerate([8, 10, 12, 13, 14, 15]):
    capa.poner(CAJA, T(C_APP - 1, paso), 0.1 + 0.05 * i, rev=0.15)
capa.poner(ruido(1.0, 1500, 9000) * (tiempo(1.0) / 1.0) ** 3, M["app"] - 1.0, 0.16, rev=0.1)
capa.poner(hacer_bombo(120, 42, 0.4, 1.4), M["app"], 0.7, rev=0.2)
# Un remate de melodía en el cierre, sobre la base.
for c, frase in ((C_CIERRE, [(0, "E5"), (4, "A5"), (8, "C6"), (14, "B5")]), (C_CIERRE + 1, [(0, "A5"), (6, "G5"), (10, "E5"), (12, "G5")])):
    for paso, nota in frase:
        s = punteo(hz(nota), 1.6, 1.1)
        capa.poner(s, T(c, paso), 0.4, pan=-0.15, rev=0.3)
        capa.poner(s, T(c, paso) + 3 * S, 0.14, pan=0.5, rev=0.4)
capa.poner(hacer_bombo(120, 40, 0.5, 1.8), M["cierre"], 0.6, rev=0.2)
capa.poner(ruido(2.6, 3500, 12000) * np.exp(-tiempo(2.6) / 0.7), M["cierre"], 0.1, rev=0.4)
for i, nota in enumerate(["A2", "E3", "C4", "G4", "B4"]):
    capa.poner(teclas(hz(nota), 5.0), T(COMPASES - 1) + i * 0.03, 0.2, pan=-0.4 + 0.2 * i, rev=0.4)

# ── 2. Lo que pasa en pantalla ───────────────────────────────────────────────
NOTA_DE = {"mati": "D5", "sofi": "G5", "cami": "E5", "nico": "A4"}
for e in guion["sonido"]:
    t, tipo = e["t"], e["tipo"]
    if tipo == "pop":  # un mensaje de alguien: cada persona con su nota
        f = hz(NOTA_DE.get(e.get("quien"), "D5"))
        capa.poner(punteo(f, 0.9, 0.35), t, 0.3, pan=-0.35, rev=0.15)
        capa.poner(toquecito(f * 0.75, f * 0.6, 0.03), t, 0.16, pan=-0.35, rev=0.05)
    elif tipo == "pop_yo":
        capa.poner(punteo(hz("C6"), 0.9, 0.35), t, 0.28, pan=0.35, rev=0.15)
        capa.poner(toquecito(640, 760), t, 0.16, pan=0.35, rev=0.05)
    elif tipo == "toque":
        capa.poner(toquecito(700, 620, 0.012, 0.08), t, 0.18, rev=0.0)
    elif tipo == "whoosh":
        capa.poner(aire(), t, 0.05, rev=0.2)
    elif tipo == "abre":  # se abre el panel de Amigos
        capa.poner(aire(0.35), t - 0.05, 0.06, rev=0.2)
    elif tipo == "acento":  # anotado al mismo pack
        capa.poner(PLATILLO_ABIERTO, t, 0.14, rev=0.3)
        for i, nota in enumerate(["A4", "C5", "E5", "A5"]):
            capa.poner(punteo(hz(nota), 1.6, 1.4), t + i * 0.025, 0.36, pan=-0.3 + 0.2 * i, rev=0.35)
    elif tipo == "lapiz":
        capa.poner(lapiz(), t, 0.12, pan=-0.2, rev=0.05)

# ── Mezcla ───────────────────────────────────────────────────────────────────
def reverb(x):
    """Una sala chica: ruido que se apaga rápido, pasado por un filtro suave."""
    largo = int(1.2 * SR)
    t = np.arange(largo) / SR
    canales = []
    for c in range(2):
        ir = rng.standard_normal(largo) * np.exp(-t / 0.2)
        ir[: int(0.01 * SR)] = 0
        ir = np.convolve(ir, np.ones(12) / 12, mode="same")
        ir /= np.sqrt(np.sum(ir**2))
        m = len(x) + largo
        canales.append(np.fft.irfft(np.fft.rfft(x[:, c], m) * np.fft.rfft(ir, m), m)[: len(x)])
    return np.stack(canales, axis=1)


def mezclar(capa):
    return capa.seco + 0.45 * reverb(capa.envio)



mix = mezclar(capa)
cola = int(2.4 * SR)
mix[-cola:] *= (np.linspace(1, 0, cola) ** 1.5)[:, None]
mix /= np.percentile(np.abs(mix), 99.9)
mix = np.tanh(mix * 0.9) / np.tanh(0.9)
mix *= 10 ** (PICO_DB / 20) / np.max(np.abs(mix))
with wave.open(salida, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())


def db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def rms(t0, t1):
    return db(np.sqrt(np.mean(mix[int(t0 * SR) : int(t1 * SR)] ** 2)))


print(f"✓ sonido: {DUR:.1f} s · pico {db(np.max(np.abs(mix))):.1f} dB")
for nombre, t0, t1 in [("el grupo", 0, T(C_APP - 1)), ("el freno", T(C_APP - 1, 1), M["app"] - 1.0), ("la app", M["app"], M["vuelta"]), ("el grupo, de vuelta", M["vuelta"], M["cierre"]), ("el cierre", M["cierre"], DUR)]:
    print(f"  {nombre}: {rms(t0, t1):.1f} dB RMS")
