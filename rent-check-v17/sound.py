# Synthesized UI sounds + soft pad for dade.rentals Rent Check v17 (numpy only, no third-party audio).
# Usage: python3 sound.py out/sound.wav   -> 48 kHz stereo 16-bit WAV, 14.1 s, peak 0.7.
import sys
import wave

import numpy as np

SR = 48000
DUR = 14.1
out = np.zeros(int(round(SR * DUR)))


def add(sig, t, gain):
    i = int(round(t * SR))
    j = min(len(out), i + len(sig))
    out[i:j] += sig[: j - i] * gain


def env(n, a, d):
    x = np.arange(n) / SR
    return np.minimum(1, x / a) * np.exp(-x / d)


def tone(f, dur, a=0.003, d=0.05):
    n = int(dur * SR)
    x = np.arange(n) / SR
    return np.sin(2 * np.pi * f * x) * env(n, a, d)


def click(dur=0.02, decay=0.006):
    n = int(dur * SR)
    nz = np.random.default_rng(int(dur * 1e6)).standard_normal(n)
    nz = np.convolve(nz, np.ones(6) / 6, 'same')  # smoothed noise
    return nz * env(n, 0.0005, decay)


def mix(a, b):
    o = np.zeros(max(len(a), len(b)))
    o[: len(a)] += a
    o[: len(b)] += b
    return o


def tap():  # 1800 Hz sine (1 ms attack, 12 ms decay) x0.6 + 20 ms click x0.4
    return mix(tone(1800, 0.05, 0.001, 0.012) * 0.6, click(0.02) * 0.4)


def pop():  # incoming message: 1046 Hz then 1568 Hz
    return np.concatenate([tone(1046, 0.09, 0.002, 0.04), tone(1568, 0.25, 0.002, 0.08)])


def send():  # 0.22 s rising whoosh 500 -> 3000 Hz under a half-sine
    n = int(0.22 * SR)
    x = np.arange(n) / SR
    f = 500 + 2500 * x / 0.22
    nz = np.convolve(np.random.default_rng(3).standard_normal(n), np.ones(30) / 30, 'same')
    return (nz * 3 + 0.3 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * x / 0.22) * 0.5


def chime():
    return tone(784, 0.6, 0.004, 0.25) + 0.6 * tone(1175, 0.6, 0.004, 0.2) + 0.4 * tone(1568, 0.6, 0.004, 0.25)


def swell(dur):  # smoothed noise under a half-sine
    n = int(dur * SR)
    x = np.arange(n) / SR
    nz = np.convolve(np.random.default_rng(7).standard_normal(n), np.ones(80) / 80, 'same')
    return nz * np.sin(np.pi * x / dur) * 2


def key():  # 25 ms click x1.2 + 2400 Hz blip x0.2
    return mix(click(0.025) * 1.2, tone(2400, 0.02, 0.0005, 0.004) * 0.2)


def pad(freqs, dur):  # each note plus its octave at 0.3, 0.8 s fades
    n = int(dur * SR)
    x = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * x) + 0.3 * np.sin(4 * np.pi * f * x) for f in freqs)
    e = np.minimum(1, x / 0.8) * np.minimum(1, (dur - x) / 0.8)
    return s * e / len(freqs)


AMAJ7 = [220.0, 277.18, 329.63, 415.30]
GMAJ7 = [196.0, 246.94, 293.66, 369.99]
FMAJ7 = [174.61, 220.0, 261.63, 329.63]
for i, c in enumerate([AMAJ7, GMAJ7, FMAJ7, AMAJ7]):
    add(pad(c, 4.2), i * 3.5, 0.05)

# Cue sheet (file seconds)
add(tone(110, 1.0, 0.01, 0.35), 0.02, 0.25)   # hook low hit
add(swell(0.4), 1.15, 0.15)                   # sheet opens
add(swell(0.6), 1.25, 0.25)                   # phone rises
for t in [1.95, 2.25, 2.55, 3.05, 3.35, 3.60]:
    add(tap(), t, 0.5)
add(chime(), 3.80, 0.35)                      # Got it
add(swell(0.35), 4.55, 0.15)                  # sheet closes
for t in [4.95, 5.20, 5.85, 8.30, 8.95]:
    add(pop(), t, 0.35)
for n in range(len('Yes! Saturday?')):         # 14 keystrokes
    add(key(), 6.55 + n * 0.06, 0.45)
add(send(), 7.45, 0.4)
add(chime(), 10.20, 0.4)                      # end card

out = out / max(1e-9, np.max(np.abs(out))) * 0.7
st = np.stack([out, out], 1)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((st * 32767).astype('<i2').tobytes())
print('ok', len(out) / SR, 's peak', round(float(np.max(np.abs(out))), 3))
