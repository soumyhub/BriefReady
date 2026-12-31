"""Makes every BriefReady sound from maths: no recordings, no samples, our own tune.
Usage: python3 make_sound.py <out dir>   (needs numpy, scipy and ffmpeg)"""
import json, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt
R = 44100; out = sys.argv[1]; rng = np.random.default_rng(7)
SA = 146.83  # D3
band = lambda x, lo, hi, o=2: sosfilt(butter(o, [lo / (R / 2), min(hi / (R / 2), .99)], "band", output="sos"), x)
low = lambda x, f, o=2: sosfilt(butter(o, f / (R / 2), output="sos"), x)
T = lambda s: np.arange(int(s * R)) / R
hz = lambda n: SA * 2 ** (n / 12)

def bell(f, s=1.6, bright=1.0):
    t = T(s); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in [(1, 1, 3), (2.01, .5 * bright, 4.5), (2.76, .35 * bright, 6), (4.1, .18 * bright, 9), (5.43, .1 * bright, 13)]) * np.minimum(t / .002, 1) * .4
def pluck(f, s=3.2, soft=.5):
    n = int(R / f); b = low(rng.uniform(-1, 1, n), 2600 + 2500 * soft); o = np.zeros(int(s * R)); o[:n] = b
    for i in range(1, len(o) // n): p = o[(i - 1) * n:i * n]; o[i * n:(i + 1) * n] = .4985 * (p + np.roll(p, 1))
    return o * np.exp(-T(s) * .55)[:len(o)]
def bowed(notes, beat):
    """Ravanhatta-like bowed string: one gliding line of (note, beats) with vibrato and three body tones."""
    P, A = [], []
    for n, b in notes:
        k = int(b * beat * R); t = np.arange(k) / R; d = b * beat
        P.append(np.full(k, np.nan if n is None else n, float)); A.append(np.zeros(k) if n is None else np.minimum(t / .09, 1) * np.minimum((d - t) / .1, 1).clip(0) * (.72 + .28 * np.sin(np.pi * np.clip(t / d, 0, 1))))
    p, a = np.concatenate(P), np.concatenate(A); idx = np.arange(len(p)); ok = ~np.isnan(p); p = np.interp(idx, idx[ok], p[ok])
    k = int(.085 * R); w = np.hanning(k); p = np.convolve(np.pad(p, k // 2, "edge"), w / w.sum(), "same")[k // 2:k // 2 + len(a)]
    t = idx / R; p = p + .17 * np.sin(2 * np.pi * 5.3 * t + .6 * np.sin(2 * np.pi * .31 * t)) * low(a, 3)
    ph = 2 * np.pi * np.cumsum(hz(p)) / R; s = sum(np.sin(h * ph) / h ** 1.15 for h in range(1, 15)); s += .05 * band(rng.normal(size=len(s)), 1500, 4500)
    s = .5 * s + 1.1 * band(s, 480, 760) + .8 * band(s, 1150, 1650) + .35 * band(s, 2500, 3300)
    return low(s, 4200) * low(a, 28) * .16
def flute(notes, beat):
    P = []; 
    for n, b in notes:
        k = int(b * beat * R); t = np.arange(k) / R; d = b * beat; e = 0 * t if n is None else np.minimum(t / .06, 1) * np.minimum((d - t) / .08, 1).clip(0)
        ph = 2 * np.pi * np.cumsum(hz((n or 0) + 12 + .1 * np.sin(2 * np.pi * 4.6 * t) - .35 * np.exp(-t * 28))) / R
        P.append((np.sin(ph) + .22 * np.sin(2 * ph) + .07 * np.sin(3 * ph) + .1 * band(rng.normal(size=k), 900, 5000)) * e)
    return np.concatenate(P) * .2
def morchang(s, vowel, f=SA / 2):
    t = T(s); ph = f * t; x = sum(np.cos(2 * np.pi * h * ph) for h in range(1, 40)) / 14; c = vowel[0] + (vowel[1] - vowel[0]) * t / s; o = np.zeros_like(t)
    for h in range(1, 40): o += np.cos(2 * np.pi * h * ph) * (np.exp(-((h * f - c) / 170) ** 2) + .07)
    return o * np.exp(-t * 7) * np.minimum(t / .003, 1) * .3 + 0 * x
def drum(f0, f1, s, slap=0):
    t = T(s); f = f1 + (f0 - f1) * np.exp(-t * 28); return (np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-t * 9) + slap * band(rng.normal(size=len(t)), 900, 3800) * np.exp(-t * 55)) * np.minimum(t / .002, 1)
def khartal(s=.16):
    t = T(s); return (band(rng.normal(size=len(t)), 3200, 9000) * np.exp(-t * 48) + .3 * np.sin(2 * np.pi * 3150 * t) * np.exp(-t * 60) + .22 * np.sin(2 * np.pi * 4720 * t) * np.exp(-t * 50)) * .55

# ---------- the tune: 16 bars, our own melody in a Mand-like major mood, made to loop without a seam
beat = 60 / 80; L = int(64 * beat * R); mix = np.zeros((L, 2))
def put(x, at, gain=1., pan=0.):
    i = (int(at * beat * R) + np.arange(len(x))) % L
    np.add.at(mix[:, 0], i, x * gain * np.sqrt((1 - pan) / 2)); np.add.at(mix[:, 1], i, x * gain * np.sqrt((1 + pan) / 2))
for bar in range(16):
    for k, n in enumerate([7, 12, 12, 0]): put(pluck(hz(n - 12 if n == 0 else n - 0), 4), bar * 4 + k, .15 if n else .2, [-.45, -.1, .2, .4][k])
A = [(7, 1.5), (9, .5), (12, 2), (11, .5), (9, .5), (7, 1), (9, .5), (7, .5), (5, 1), (4, 1), (5, .5), (7, .5), (4, .5), (2, .5), (0, 2.5), (None, 2.5)]
B = [(12, 1.5), (14, .5), (16, 1.5), (14, .5), (12, 1), (11, .5), (9, .5), (12, 2), (9, .5), (11, .5), (9, .5), (7, .5), (5, .5), (7, .5), (4, 1), (2, .5), (4, .5), (0, 1.5), (None, 1.5)]
C = [(0, 1), (2, .5), (4, .5), (7, 2), (9, .5), (7, .5), (5, .5), (4, .5), (2, 2), (4, .5), (5, .5), (7, 1), (4, .5), (2, .5), (0, 1.5), (None, 3.5)]
F = [(None, 1), (16, .5), (14, .5), (12, 1), (9, 1), (7, 1.5), (9, .5), (12, 2), (None, 1), (14, .5), (12, .5), (9, 1), (7, 1), (4, .5), (5, .5), (7, 3)]
assert [sum(b for _, b in x) for x in (A, B, C, F)] == [16.] * 4, [sum(b for _, b in x) for x in (A, B, C, F)]
put(bowed(A, beat), 0, .95, -.12); put(bowed(B, beat), 16, .9, -.12); put(flute(F, beat), 32, .8, .28); put(bowed(C, beat), 48, .95, -.12); put(flute([(12, 8), (None, 8)], beat), 48, .16, .3)
for bar in range(16):
    v = bar >= 2
    for b, g in [(0, 1), (1.5, .55), (2.5, .75)]: put(drum(150, 74, .5), bar * 4 + b, .3 * g * v, 0)
    for b, g in [(1, .7), (2, .4), (3, .8), (3.5, .45)]: put(drum(330, 215, .28, .5), bar * 4 + b, .1 * g * v, .15)
    if bar % 8 > 3:
        for b in np.arange(0, 4, .5): put(khartal(), bar * 4 + b, .045 * (1.5 if b % 1 else .8), .42)
    if bar % 4 in (1, 3):
        for k, b in enumerate([0, .5, 1, 1.75, 2, 2.5, 3, 3.5]): put(morchang(.42, [(500, 1500), (1300, 600), (700, 1900), (1600, 800)][k % 4]), bar * 4 + b, .085, -.4)
def hall(x, s, wet):
    n = len(x); t = np.arange(int(s * R)) / R; o = x.copy()
    for c in range(x.shape[1]): h = band(rng.normal(size=len(t)), 180, 5200) * np.exp(-t * 5.2 / s); h /= np.sqrt((h ** 2).sum()); o[:, c] += wet * np.fft.irfft(np.fft.rfft(x[:, c]) * np.fft.rfft(h, n), n)
    return o
mix = hall(mix, 2.4, .3); mix = np.tanh(mix / np.abs(mix).max() * 1.5) * .72
def save(x, name, rate):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(R), "-ac", str(x.shape[1]), "-i", "-", "-codec:a", "libmp3lame", "-b:a", rate, "-map_metadata", "-1", f"{out}/{name}"], input=x.astype("<f4").tobytes(), check=True)
pad = R // 2; save(np.concatenate([mix[-pad:], mix, mix[:pad]]), "evening.mp3", "80k")

# ---------- short sounds, all in one file
def at(*parts):
    n = max(int(s * R) + len(x) for x, s, _ in parts); o = np.zeros(n)
    for x, s, g in parts: i = int(s * R); o[i:i + len(x)] += x * g
    return o
def creak(s, up=True):
    t = T(s); f = 62 + 46 * (t / s if up else 1 - t / s) + 7 * np.sin(2 * np.pi * 3.1 * t); ph = np.cumsum(f) / R; x = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * rng.uniform(.5, 1, len(t))
    return (2.4 * band(x, 380, 620) + 2 * band(x, 1050, 1500) + band(x, 2300, 3000)) * np.sin(np.pi * t / s) ** .7 * 3
knock = lambda f, s=.14: (drum(f * 1.5, f, s) + .5 * band(rng.normal(size=int(s * R)), 500, 2200) * np.exp(-T(s) * 70)) * np.exp(-T(s) * 16)
S = {
    "open": at((creak(.62), 0, .5), (knock(170), .58, .35), (bell(hz(24), 1.2, .6), .56, .2)),
    "shut": at((creak(.2, False), 0, .25), (knock(150), .17, .6), (knock(210, .1), .23, .3)),
    "confirm": at((bell(hz(19), 1.3), 0, .26), (bell(hz(24), 1.5), .11, .3)),
    "warn": at((bell(hz(6), .7, .3), 0, .34), (bell(hz(5), .9, .3), .16, .34), (knock(110), .16, .35)),
    "tap": knock(240, .12) * .55,
    "hover": at((khartal(.12), 0, .16), (bell(hz(31), .35, .4), .01, .07)),
    "claim": at(*[(bell(hz(n), 1.3), i * .13, .24) for i, n in enumerate([12, 16, 19, 24])], (drum(150, 78, .4), 0, .35), (drum(150, 78, .4), .39, .4), (khartal(), .39, .3)),
    "finish": at(*[(pluck(hz(n), 2.4, .9), i * .15, .5) for i, n in enumerate([12, 14, 16, 19, 21, 24])], *[(bell(hz(n), 2.2), .95 + i * .02, .17) for i, n in enumerate([12, 19, 24, 28])], *[(drum(150, 76, .5), s, .4) for s in (0, .3, .6, .95)], *[(khartal(), s, .25) for s in (.3, .6, .75, .95)]),
    "page": low(rng.normal(size=int(.5 * R)), 900) * np.sin(np.pi * T(.5) / .5) ** 2 * .5,
}
o, times, p = [], {}, 0.
for k, x in S.items():
    x = hall(np.pad(x, (0, int(.35 * R)))[:, None], .7, .16); x[-2000:] *= np.linspace(1, 0, 2000)[:, None]; m = np.abs(x).max(); x = x / m * {"open": .5, "shut": .42, "confirm": .42, "warn": .42, "tap": .3, "hover": .12, "claim": .55, "finish": .62, "page": .1}[k]
    times[k] = [round(p + .05, 3), round(len(x) / R, 3)]; o += [np.zeros((int(.05 * R), 1)), x, np.zeros((int(.15 * R), 1))]; p += .05 * R // 1 / R + len(x) / R + int(.15 * R) / R
save(np.concatenate(o), "touches.mp3", "72k"); print(json.dumps({"loop": L / R, "times": times}))
