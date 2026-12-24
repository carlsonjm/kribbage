# Makes every sound in sounds/ from nothing but arithmetic, so they are
# Kribbage's own: python3 tools/sounds.py   (needs numpy)
#
# Cards are short breaths of filtered noise over a soft thud. Pegs and
# knocks are struck wood: a few ringing tones that die at once. The tunes
# are the same wood, tuned. The wind is noise shaped so that its end meets
# its start.
import os
import wave
import numpy as np

RATE = 48000
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "sounds")
rng = np.random.default_rng(121)


def times(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def noise(seconds, low, high, rate=RATE):
    """Noise between two frequencies, with soft shoulders. It loops."""
    n = int(seconds * rate)
    spectrum = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / rate)
    spectrum *= 1 / (1 + (low / np.maximum(f, 1)) ** 4) / (1 + (f / high) ** 4)
    x = np.fft.irfft(spectrum, n)
    return x / np.abs(x).max()


def struck(freqs, decays, weights, seconds):
    t = times(seconds)
    x = sum(w * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d, w in zip(freqs, decays, weights))
    return x * np.minimum(1, t / 0.0006)


def lay(into, sound, at, gain=1.0):
    i = int(at * RATE)
    n = min(len(sound), len(into) - i)
    into[i:i + n] += gain * sound[:n]


def card(low=1400, high=6500, length=0.05, thud=0.5):
    t = times(0.16)
    breath = noise(0.16, low, high) * np.minimum(1, t / 0.003) * np.exp(-t / (length / 2.2))
    body = np.sin(2 * np.pi * (150 - 200 * t) * t) * np.exp(-t / 0.022) * np.minimum(1, t / 0.002)
    return breath + thud * body


def peg(pitch):
    """A peg tapped into its hole."""
    x = struck([820 * pitch, 1730 * pitch, 2910 * pitch], [0.016, 0.009, 0.005], [1, 0.55, 0.3], 0.12)
    t = times(0.12)
    return x + 0.25 * noise(0.12, 1500, 7000) * np.exp(-t / 0.002)


def knock(pitch=1.0):
    return struck([172 * pitch, 318 * pitch, 610 * pitch], [0.045, 0.026, 0.012], [1, 0.6, 0.3], 0.3)


def bar(midi, length=0.55):
    """One wooden bar of a marimba, its overtones two octaves and more up."""
    f = 440 * 2 ** ((midi - 69) / 12)
    return struck([f, f * 3.93, f * 9.2], [length / 2.6, length / 9, length / 30], [1, 0.22, 0.07], length * 2)


def tune(notes, seconds):
    x = np.zeros(int(seconds * RATE))
    for midi, at, gain in notes:
        lay(x, bar(midi), at, gain)
    return x


def distant(x, seconds=0.5, wet=0.6):
    """As if across a clearing: a short, dark echo from all round."""
    t = times(seconds)
    room = noise(seconds, 300, 3500) * np.exp(-t / (seconds / 5))
    n = len(x) + len(room)
    tail = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(room, n), n)
    out = np.zeros(n)
    out[:len(x)] = x
    return out + wet * tail / np.abs(tail).max()


def whistle(notes):
    """A bird: (start, length, from Hz, to Hz, loudness) for each note."""
    x = np.zeros(int((max(n[0] + n[1] for n in notes) + 0.05) * RATE))
    for at, length, a, b, gain in notes:
        t = times(length)
        f = a + (b - a) * (t / length) ** 1.4
        lay(x, np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.sin(np.pi * t / length) ** 1.5, at, gain)
    return distant(x)


def save(name, x, peak_db, rate=RATE, loop=False):
    if not loop:
        fade = min(len(x) // 4, int(0.02 * rate))
        x = x.copy()
        x[-fade:] *= np.linspace(1, 0, fade) ** 2
    x = x / np.abs(x).max() * 10 ** (peak_db / 20)
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes((x * 32767).round().astype("<i2").tobytes())


os.makedirs(OUT, exist_ok=True)

# The shuffle and the deal, timed to the ones GameView draws: two riffles of
# 340 ms, then twelve cards 70 ms apart, each landing 300 ms after it leaves.
deal = np.zeros(int(2.1 * RATE))
for riffle in (0.0, 0.34):
    for k in range(26):
        lay(deal, card(2200, 8000, 0.012, 0.12), riffle + 0.10 + 0.19 * (k / 25) ** 0.85 + rng.uniform(0, 0.003), 0.28 + 0.2 * k / 25)
    lay(deal, card(700, 3500, 0.04, 0.8), riffle + 0.31, 0.45)
for k in range(12):
    lay(deal, card(1500 + 60 * k, 6500, 0.045, 0.3), 0.68 + 0.07 * k + rng.uniform(0, 0.006), rng.uniform(0.55, 0.75))
save("deal", deal, -15)

for k in range(3):
    save("card%d" % (k + 1), card(1200 + 200 * k, 5600 + 400 * k, 0.05, 0.3), -13)
save("pick", card(2500, 7000, 0.025, 0.1), -26)
turn = np.zeros(int(0.35 * RATE))
lay(turn, card(1800, 7500, 0.09, 0.0), 0, 0.5)
lay(turn, card(1000, 5000, 0.05, 1.0), 0.11, 1.0)
save("turn", turn, -13)

for k, pitch in enumerate((1.0, 1.06, 1.12, 1.19)):
    save("peg%d" % (k + 1), peg(pitch), -18)
save("home", peg(0.72) + 0.9 * np.pad(knock(1.9), (0, 0))[:int(0.12 * RATE)], -14)

go = np.zeros(int(0.5 * RATE))
lay(go, knock(), 0, 0.8)
lay(go, knock(1.03), 0.15, 1.0)
save("go", go, -13)

# Tunes on five notes, so nothing ever sounds wrong over the pegs.
save("good", tune([(72, 0, 0.7), (76, 0.1, 0.8), (79, 0.2, 1.0)], 1.4), -17)
save("won", tune([(67, 0, 0.7), (72, 0.13, 0.8), (74, 0.26, 0.8), (79, 0.39, 0.9), (76, 0.58, 0.7), (84, 0.76, 1.0), (72, 0.76, 0.6)], 2.0), -14)
save("lost", tune([(69, 0, 0.8), (67, 0.2, 0.8), (60, 0.44, 1.0)], 1.7), -17)
fate = tune([(72, 0, 0.5), (79, 0.07, 0.55), (84, 0.14, 0.6), (91, 0.21, 0.65), (96, 0.3, 0.7)], 1.8)
save("fate", distant(fate, 0.9, 0.5), -16)

# The woods: a wind that loops, and birds that call now and then.
RATE_WIND, LONG = 24000, 16
t = np.arange(LONG * RATE_WIND) / RATE_WIND
turns = 2 * np.pi * t / LONG
gusts = 0.62 + 0.22 * np.sin(turns + 1) + 0.16 * np.sin(3 * turns)
leaves = 0.5 + 0.5 * np.sin(2 * turns + 2.5)
wind = noise(LONG, 90, 420, RATE_WIND) * gusts + 0.16 * noise(LONG, 1200, 3800, RATE_WIND) * gusts * leaves
save("wind", wind, -24, RATE_WIND, loop=True)
save("bird1", whistle([(0, 0.16, 3900, 3300, 0.8), (0.24, 0.16, 3900, 3300, 0.9), (0.5, 0.34, 3100, 2700, 1.0)]), -27)
save("bird2", whistle([(k * 0.085, 0.06, 4300 + 90 * k, 5200, 0.5 + 0.08 * k) for k in range(6)]), -30)
save("bird3", whistle([(0, 0.3, 2300, 2650, 1.0), (0.42, 0.42, 2650, 2050, 0.8)]), -28)
