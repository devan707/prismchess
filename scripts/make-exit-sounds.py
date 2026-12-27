#!/usr/bin/env python3
"""Makes the sounds of a captured piece leaving: stone, glass, embers, water, light.

  python3 scripts/make-exit-sounds.py <folder>     writes <name>.wav for each
  scripts/pack-sfx.sh <folder>                     then packs them for the game

Built from numbers, not recorded, so there is nothing to license. Needs numpy.
"""
import pathlib, sys, wave
import numpy as np

RATE = 44100


def quiet(seconds):
    return np.zeros(int(RATE * seconds))


def add(track, sound, at, gain=1.0):
    i = int(at * RATE)
    n = min(len(sound), len(track) - i)
    if n > 0:
        track[i : i + n] += sound[:n] * gain


def ring(freq, decay, length=None, bend=0.0):
    """One struck tone that dies away. `decay` is the time to a third."""
    t = np.arange(int(RATE * (length or decay * 6))) / RATE
    return np.sin(2 * np.pi * (freq * t + bend * t * t / 2)) * np.exp(-t / decay) * np.minimum(1, t / 0.0004)


def noise(rnd, seconds, low, high):
    n = int(RATE * seconds)
    spectrum = np.fft.rfft(rnd.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / RATE)
    spectrum *= 1 / (1 + (low / np.maximum(f, 1)) ** 4) / (1 + (f / high) ** 4)
    out = np.fft.irfft(spectrum, n)
    return out / (np.abs(out).max() + 1e-9)


def knock(rnd, size=1.0):
    """Marble on stone: a few dull tones, a click and a low thump."""
    out = quiet(0.25)
    for f, d, g in ((540, 0.03, 0.8), (1010, 0.022, 0.7), (1730, 0.014, 0.5), (2850, 0.008, 0.35), (4300, 0.004, 0.2)):
        add(out, ring(f * rnd.uniform(0.96, 1.04) / size**0.3, d), 0, g)
    add(out, ring(135 / size**0.2, 0.035), 0, 0.9 * size)
    click = noise(rnd, 0.006, 1500, 7000) * np.linspace(1, 0, int(RATE * 0.006)) ** 2
    add(out, click, 0, 0.5)
    return out


def fall(rnd):
    out = quiet(0.5)
    add(out, knock(rnd, 1.0), 0, 1)
    add(out, knock(rnd, 0.6), 0.085, 0.42)
    add(out, knock(rnd, 0.5), 0.142, 0.2)
    add(out, knock(rnd, 0.4), 0.18, 0.1)
    return out


def splinters(rnd, count, span, low, high, decay):
    out = quiet(span + decay * 8)
    for _ in range(count):
        at = min(span, rnd.exponential(span / 3.2))
        f = np.exp(rnd.uniform(np.log(low), np.log(high)))
        for k, g in ((1, 1), (2.32, 0.4), (3.9, 0.2)):
            if f * k < 15000:
                add(out, ring(f * k, decay * rnd.uniform(0.3, 1.2) / k**0.5), at, g * rnd.uniform(0.15, 1) * np.exp(-at / span * 1.4))
    return out


def shatter(rnd):
    out = quiet(0.75)
    n = int(RATE * 0.05)
    add(out, noise(rnd, 0.05, 1800, 11000) * np.exp(-np.arange(n) / n * 5), 0, 1.6)
    add(out, ring(330, 0.012), 0, 1.2)
    add(out, splinters(rnd, 70, 0.34, 2100, 8200, 0.045), 0.002, 0.42)
    return out


def frost(rnd):
    out = quiet(0.85)
    for at, g in ((0, 0.5), (0.034, 0.35), (0.061, 0.55), (0.097, 0.4), (0.121, 0.65)):  # it creaks first
        add(out, ring(rnd.uniform(2600, 4200), 0.006), at, g)
        add(out, noise(rnd, 0.008, 2500, 9000) * np.linspace(1, 0, int(RATE * 0.008)) ** 2, at, g * 0.8)
    n = int(RATE * 0.04)
    add(out, noise(rnd, 0.04, 3000, 12000) * np.exp(-np.arange(n) / n * 5), 0.15, 1.1)
    add(out, splinters(rnd, 60, 0.36, 3000, 9800, 0.06), 0.15, 0.36)
    return out


def crumble(rnd):
    out = quiet(0.7)
    add(out, ring(95, 0.06), 0, 1.3)
    n = int(RATE * 0.3)
    add(out, noise(rnd, 0.3, 90, 900) * np.exp(-np.arange(n) / n * 5), 0, 0.7)
    for _ in range(38):
        at = min(0.5, rnd.exponential(0.13))
        f = np.exp(rnd.uniform(np.log(380), np.log(2300)))
        g = rnd.uniform(0.1, 0.6) * np.exp(-at * 4)
        add(out, ring(f, rnd.uniform(0.004, 0.014)), at, g)
        add(out, noise(rnd, 0.007, 700, 4200) * np.linspace(1, 0, int(RATE * 0.007)) ** 2, at, g * 0.8)
    return out


def burn(rnd):
    out = quiet(0.8)
    n = len(out)
    t = np.arange(n) / RATE
    swell = np.minimum(1, t / 0.05) * np.exp(-t / 0.26)
    flutter = 1 + 0.35 * np.interp(t, np.arange(0, 1, 0.03), rnd.uniform(-1, 1, 34))
    out += noise(rnd, 0.8, 350, 2600) * swell * flutter * 0.5
    out += noise(rnd, 0.8, 3500, 9000) * swell * 0.13
    for _ in range(34):
        at = rnd.uniform(0.02, 0.62)
        long = rnd.uniform(0.002, 0.006)
        snap = noise(rnd, long, 1200, 8000) * np.linspace(1, 0, int(RATE * long)) ** 2
        add(out, snap, at, rnd.uniform(0.2, 0.9) * np.exp(-at * 1.6))
    return out


def dissolve(rnd):
    out = quiet(0.85)
    scale = [1046.5, 1318.5, 1568.0, 1975.5, 2349.3, 2637.0, 3136.0, 3951.1]
    for i, f in enumerate(scale):
        for wide in (-1.5, 1.5):
            tone = ring(f + wide, 0.13 - 0.008 * i, 0.55)
            tone *= np.minimum(1, np.arange(len(tone)) / (RATE * 0.012))
            add(out, tone, 0.045 * i, 0.4 * 0.86**i)
    n = int(RATE * 0.6)
    add(out, noise(rnd, 0.6, 5000, 11000) * np.sin(np.linspace(0, np.pi, n)) ** 2, 0, 0.1)
    return out


def sink(rnd):
    out = quiet(0.6)
    n = int(RATE * 0.35)
    add(out, noise(rnd, 0.35, 120, 700) * np.sin(np.linspace(0, np.pi, n)) ** 2, 0, 0.6)
    for at, f, g in ((0.03, 260, 1), (0.13, 340, 0.75), (0.2, 420, 0.6), (0.26, 380, 0.4), (0.33, 560, 0.35), (0.38, 640, 0.2)):
        add(out, ring(f, 0.03, 0.12, bend=f * 9), at, g)
    return out


if __name__ == "__main__":
    folder = pathlib.Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for make in (fall, shatter, crumble, frost, burn, dissolve, sink):
        track = make(np.random.default_rng(7))
        track = track / np.abs(track).max() * 0.8
        with wave.open(str(folder / f"{make.__name__}.wav"), "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes(np.int16(track * 32767).tobytes())
        print(make.__name__, f"{len(track) / RATE:.2f}s")
