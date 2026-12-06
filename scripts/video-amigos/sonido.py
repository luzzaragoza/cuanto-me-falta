"""Los efectos de sonido de "¿Vas a la UADE?". Sin música: la canción se le pone
en TikTok, así que acá van solo sonidos cortos y casi sin tono, para no chocar
con ninguna canción:

  · golpe    cada frase del gancho: un golpe grave y suave
  · marca    aparece el nombre de la app: un "pop" con golpe
  · pop      un pop-up (lo resaltado del gancho, una lupa)
  · toque    el dedo sobre la pantalla: un clic
  · tecla    una letra tipeada: un clic chiquito
  · whoosh   un corte de plano: aire que pasa
  · abre     se abre o se cierra un panel, o la cámara se acerca: aire corto
  · aprobar  el año entero en verde: una ráfaga de tics, uno por materia

Todo sale de senos y ruido con numpy.

Uso: python3 sonido.py guion.json salida.wav
"""
import json
import sys
import wave

import numpy as np

SR = 48000
PICO_DB = -6.0  # deja lugar para la canción que se le sume encima

guion = json.load(open(sys.argv[1], encoding="utf-8"))
salida = sys.argv[2]
DUR = guion["dur"]
N = int(DUR * SR)
S = guion["compas"] / 16
rng = np.random.default_rng(1621)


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


def barrido(f0, f1, dur, tau, cambio=0.02):
    """Un seno que va de f0 a f1: según el sentido, un golpe o un pop."""
    t = tiempo(dur)
    f = f1 + (f0 - f1) * np.exp(-t / cambio)
    return entrada(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau))


def golpe():
    # grave pero con armónicos (un celular no reproduce el sub), y un poco de aire
    t = tiempo(0.5)
    s = barrido(150, 55, 0.5, 0.12, 0.03)
    s = np.tanh(2.0 * s) + 0.25 * ruido(0.5, 300, 3000) * np.exp(-t / 0.05)
    return s


def pop():
    return barrido(380, 900, 0.12, 0.035, 0.015) + 0.3 * barrido(760, 1800, 0.12, 0.02, 0.015)


def clic():
    t = tiempo(0.05)
    return barrido(900, 700, 0.05, 0.008) + 0.3 * ruido(0.05, 2000, 8000) * np.exp(-t / 0.003)


def aire(dur):
    t = tiempo(dur)
    return ruido(dur, 300, 3000) * np.sin(np.pi * t / dur) ** 2


def tic(brillo):
    """Un tic corto: ruido filtrado, cada vez más brillante."""
    t = tiempo(0.04)
    return ruido(0.04, 1500 + 400 * brillo, 5000 + 900 * brillo) * np.exp(-t / 0.006)


mix = np.zeros((N, 2))


def poner(s, t, gan, pan=0.0):
    i = int(round(t * SR))
    if i < 0 or i >= N:
        return
    s = s[: N - i] * gan
    mix[i : i + len(s), 0] += s * np.cos((pan + 1) * np.pi / 4)
    mix[i : i + len(s), 1] += s * np.sin((pan + 1) * np.pi / 4)


for e in guion["sonido"]:
    t, tipo = e["t"], e["tipo"]
    if tipo == "golpe":
        poner(golpe(), t, 0.7)
    elif tipo == "marca":
        poner(pop(), t, 0.55)
        poner(golpe(), t, 0.35)
    elif tipo == "pop":  # un pop-up (lo resaltado del gancho, una lupa)
        poner(pop(), t, 0.42)
    elif tipo == "toque":
        poner(clic(), t, 0.45)
    elif tipo == "tecla":  # una letra tipeada: un clic chiquito
        poner(clic(), t, 0.18, pan=0.15)
    elif tipo == "whoosh":
        poner(aire(0.45), t, 0.22)
    elif tipo == "abre":
        poner(aire(0.3), t - 0.05, 0.16)
    elif tipo == "aprobar":
        for i in range(e["cuantas"]):
            poner(tic(i), t + i * S / 2, 0.35 + 0.02 * i, pan=-0.4 + 0.08 * i)

mix *= 10 ** (PICO_DB / 20) / np.max(np.abs(mix))
with wave.open(salida, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())

eventos = {}
for e in guion["sonido"]:
    eventos[e["tipo"]] = eventos.get(e["tipo"], 0) + 1
print(f"✓ efectos: {DUR:.1f} s · pico {PICO_DB:.0f} dB · " + ", ".join(f"{n} {k}" for k, n in eventos.items()))
