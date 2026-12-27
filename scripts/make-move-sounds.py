#!/usr/bin/env python3
"""Makes the sounds a player can give a piece as it moves: stone, a hop, hooves, wings.

  python3 scripts/make-move-sounds.py <folder>     writes <name>.wav for each
  scripts/pack-sfx.sh <folder>                     then packs them for the game

Built from numbers, not recorded, so there is nothing to license. Needs numpy.
"""
import pathlib, runpy, sys, wave
import numpy as np

made = runpy.run_path(str(pathlib.Path(__file__).with_name("make-exit-sounds.py")), run_name="parts")
RATE, quiet, add, ring, noise, knock = (made[k] for k in ("RATE", "quiet", "add", "ring", "noise", "knock"))


def gust(rnd, seconds, low, high, peak=0.4):
    """Air that swells and goes."""
    t = np.linspace(0, 1, int(RATE * seconds))
    shape = np.where(t < peak, np.sin(t / peak * np.pi / 2), np.cos((t - peak) / (1 - peak) * np.pi / 2)) ** 2
    return noise(rnd, seconds, low, high)[: len(t)] * shape


def step_stone(rnd):
    """A block of stone set down: a low thump, a knock you hear on a phone too, then grit."""
    out = quiet(0.5)
    add(out, ring(120, 0.045, bend=-260), 0, 0.45)
    for f, d, g in ((330, 0.045, 0.9), (505, 0.032, 0.7), (870, 0.018, 0.45)):
        add(out, ring(f, d), 0, g)
    add(out, knock(rnd, 0.5), 0, 0.5)
    n = int(RATE * 0.2)
    add(out, noise(rnd, 0.2, 260, 1500) * np.exp(-np.arange(n) / n * 5), 0, 0.8)
    for _ in range(16):
        at = 0.03 + min(0.25, rnd.exponential(0.07))
        grit = noise(rnd, 0.006, 700, 3600) * np.linspace(1, 0, int(RATE * 0.006)) ** 2
        add(out, grit, at, rnd.uniform(0.08, 0.3) * np.exp(-at * 6))
    return out


def hop(rnd):
    """Off one square, a breath of air, and lightly down on the next."""
    out = quiet(0.4)
    add(out, knock(rnd, 0.3), 0, 0.5)
    add(out, gust(rnd, 0.17, 500, 2600), 0.02, 0.22)
    add(out, knock(rnd, 0.55), 0.185, 0.95)
    return out


def hoof(rnd, pitch):
    """Hollow, short, and a little gravel."""
    out = quiet(0.12)
    for f, d, g in ((430, 0.022, 1.0), (760, 0.015, 0.7), (1310, 0.008, 0.35)):
        add(out, ring(f * pitch * rnd.uniform(0.98, 1.02), d), 0, g)
    add(out, noise(rnd, 0.01, 900, 5200) * np.linspace(1, 0, int(RATE * 0.01)) ** 2, 0, 0.45)
    return out


def gallop(rnd):
    """Three beats and a landing, about as long as a slide across the board."""
    out = quiet(0.62)
    for at, pitch, g in ((0, 1.0, 0.7), (0.085, 1.16, 0.6), (0.17, 0.9, 0.95), (0.33, 1.02, 0.45), (0.41, 0.88, 0.75)):
        add(out, hoof(rnd, pitch), at, g)
    return out


def wings(rnd):
    """Two beats of big, soft wings."""
    out = quiet(0.55)
    for at, g in ((0, 1.0), (0.21, 0.75)):
        add(out, gust(rnd, 0.19, 160, 1500, 0.3), at, g)
        add(out, gust(rnd, 0.12, 1500, 5000, 0.35), at + 0.02, g * 0.22)
    return out


if __name__ == "__main__":
    folder = pathlib.Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for make in (step_stone, hop, gallop, wings):
        track = make(np.random.default_rng(7))
        track = track / np.abs(track).max() * 0.8
        name = make.__name__.replace("_", "-")
        with wave.open(str(folder / f"{name}.wav"), "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes(np.int16(track * 32767).tobytes())
        print(name, f"{len(track) / RATE:.2f}s")
