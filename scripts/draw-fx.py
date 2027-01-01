#!/usr/bin/env python3
"""Draws the attack animations: thin light, fine sparks, glass and soft fades.

  python3 scripts/draw-fx.py [name ...]      all of them, or just the ones named

Writes src/assets/fx/<name>.webp, one row of frames each, and sheets.json with
their sizes in board squares. To use a hand-drawn effect instead, save it over
one of these in the same shape: one row, the same number of frames.
Needs Pillow and numpy. The same input always draws the same picture.
"""
import json, math, pathlib, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = pathlib.Path(__file__).parent.parent / "src/assets/fx"
SQUARE, SS = 128, 2  # pixels a square, and how much larger to draw first
U = SQUARE * SS

IVORY, GOLD, AMBER = (1, 0.95, 0.84), (1, 0.76, 0.34), (0.86, 0.5, 0.14)
EMBER, ASH, NAVY = (1, 0.42, 0.12), (0.2, 0.19, 0.22), (0.05, 0.08, 0.16)
ICE, VIOLET, JADE = (0.5, 0.8, 1), (0.55, 0.38, 1), (0.22, 0.78, 0.55)
PRISM = [(1, 0.55, 0.62), (1, 0.76, 0.5), (0.95, 0.88, 0.55), (0.5, 0.86, 0.68), (0.5, 0.76, 1), (0.74, 0.58, 1)]  # soft, never a flag


def out(t, p=2.2):
    """Starts fast and settles."""
    return 1 - (1 - min(1, max(0, t))) ** p


def ramp(t, a, b):
    """0 before a, 1 after b, smooth between."""
    x = min(1, max(0, (t - a) / (b - a)))
    return x * x * (3 - 2 * x)


def blend(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


class Frame:
    """Solid paint underneath, light added on top."""

    def __init__(self, w, h):
        self.size = (round(w * U), round(h * U))
        self.paint = np.zeros((self.size[1], self.size[0], 4))  # premultiplied
        self.light = np.zeros((self.size[1], self.size[0], 3))

    def mask(self, draw, blur=0.0):
        im = Image.new("L", self.size, 0)
        draw(ImageDraw.Draw(im))
        if blur:
            im = im.filter(ImageFilter.GaussianBlur(blur * U))
        return np.asarray(im) / 255

    def fill(self, mask, color, alpha=1.0):
        a = (mask * alpha)[..., None]
        color = np.asarray(color, float)
        rgb = color if color.ndim == 3 else np.broadcast_to(color, (*mask.shape, 3))
        self.paint = np.concatenate([rgb * a, a], 2) + self.paint * (1 - a)

    def glow(self, mask, color, gain=1.0):
        self.light += mask[..., None] * np.asarray(color) * gain

    def beam(self, points, width, color, gain=1.0, halo=1.0):
        """A line of light: a bright thread inside a colored glow."""
        px = [(x * U, y * U) for x, y in points]
        line = lambda w: lambda d: d.line(px, fill=255, width=max(1, round(w * U)), joint="curve")
        self.glow(self.mask(line(width), width * 0.4), blend(color, (1, 1, 1), 0.55), gain)
        self.glow(self.mask(line(width * 2.2), width * 1.6), color, gain * 0.8 * halo)
        self.glow(self.mask(line(width * 4), width * 5), color, gain * 0.5 * halo)

    def streak(self, x, y, dx, dy, width, color, gain):
        """A spark: bright at (x, y), fading back along (dx, dy)."""
        n = 5
        for i in range(n):
            a, b = i / n, (i + 1) / n
            seg = [((x - dx * a) * U, (y - dy * a) * U), ((x - dx * b) * U, (y - dy * b) * U)]
            self.sparks.append((seg, width * (1 - a * 0.7), color, gain * (1 - a) ** 1.5))

    sparks = ()

    def begin(self):
        self.sparks = []

    def end(self, blur=0.004):
        layers = [Image.new("L", self.size, 0) for _ in range(3)]
        pens = [ImageDraw.Draw(im) for im in layers]
        for seg, width, color, gain in self.sparks:
            for pen, c in zip(pens, color):
                pen.line(seg, fill=min(255, round(255 * c * gain)), width=max(1, round(width * U)))
        for blurred, gain in ((blur, 1.1), (blur * 5, 0.9)):
            got = [np.asarray(im.filter(ImageFilter.GaussianBlur(blurred * U))) / 255 for im in layers]
            self.light += np.stack(got, 2) * gain

    def ring(self, x, y, r, width, color, gain, squash=1.0, prism=False, spin=0.0):
        yy, xx = np.mgrid[0 : self.size[1], 0 : self.size[0]] / U
        d = np.hypot(xx - x, (yy - y) / squash)
        band = np.exp(-(((d - r) / width) ** 2)) + 0.35 * np.exp(-(((d - r) / (width * 3.5)) ** 2))
        if prism:
            a = (np.arctan2((yy - y) / squash, xx - x) / (2 * math.pi) + spin) % 1 * len(PRISM)
            i, f = a.astype(int) % len(PRISM), (a % 1)[..., None]
            p = np.asarray(PRISM)
            self.light += band[..., None] * (p[i] * (1 - f) + p[(i + 1) % len(PRISM)] * f) * gain
        else:
            self.glow(band, color, gain)

    def orb(self, x, y, r, color, gain):
        yy, xx = np.mgrid[0 : self.size[1], 0 : self.size[0]] / U
        self.glow(np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (r * r)), color, gain)

    def haze(self, x, y, r, color, alpha, seed, squash=1.0):
        """Smoke or dust: a soft patch with an uneven edge."""
        yy, xx = np.mgrid[0 : self.size[1], 0 : self.size[0]] / U
        d = np.hypot(xx - x, (yy - y) / squash) / max(r, 1e-3)
        n = noise(self.size, seed)
        self.fill(np.clip(1.15 - d + (n - 0.5) * 0.7, 0, 1) ** 2.2, color, alpha)

    def image(self):
        light = np.clip(self.light, 0, None)
        light = 1 - np.exp(-1.25 * light)  # bright light goes soft, never flat white
        a = light.max(2, keepdims=True)
        rgb = light + self.paint[..., :3] * (1 - a)
        alpha = a + self.paint[..., 3:] * (1 - a)
        # On a pale square light needs a little depth behind it to be seen.
        soft = Image.fromarray(np.uint8(np.clip(a[..., 0], 0, 1) * 255)).filter(ImageFilter.GaussianBlur(0.03 * U))
        depth = (np.asarray(soft) / 255)[..., None] * 0.42
        rgb = rgb + np.asarray(NAVY) * depth * (1 - alpha)
        alpha = alpha + depth * (1 - alpha)
        rgb = np.where(alpha > 1e-4, rgb / np.maximum(alpha, 1e-4), 0)
        alpha = np.where(alpha < 0.008, 0, alpha)
        im = Image.fromarray(np.uint8(np.clip(np.concatenate([rgb, alpha], 2), 0, 1) * 255), "RGBA")
        return im.resize((self.size[0] // SS, self.size[1] // SS), Image.LANCZOS)


_noise = {}


def noise(size, seed):
    if (size, seed) not in _noise:
        rnd = np.random.default_rng(seed)
        total = np.zeros((size[1], size[0]))
        for cells, weight in ((5, 0.5), (10, 0.3), (22, 0.2)):
            small = Image.fromarray(np.uint8(rnd.random((max(2, cells * size[1] // max(size)), max(2, cells * size[0] // max(size)))) * 255))
            total += np.asarray(small.resize(size, Image.BICUBIC)) / 255 * weight
        _noise[(size, seed)] = total
    return _noise[(size, seed)]


def spray(f, t, x, y, count, reach, seed, colors, life=1.0, gravity=0.0, length=0.1, width=0.012, start=0.03, up=0.0):
    """Fine sparks thrown outward."""
    rnd = random.Random(seed)
    f.begin()
    for i in range(count):
        a = (i + rnd.random() * 0.8) / count * 2 * math.pi
        speed, end = reach * rnd.uniform(0.45, 1), life * rnd.uniform(0.6, 1)
        if t >= end:
            continue
        p = t / end
        go = lambda q: (start + speed * out(q, 2.6), gravity * q * q - up * q)
        d, fall = go(p)
        d0, fall0 = go(max(0, p - 0.2))
        px, py = x + math.cos(a) * d, y + math.sin(a) * d + fall
        qx, qy = x + math.cos(a) * d0, y + math.sin(a) * d0 + fall0
        k = length / max(length, math.hypot(px - qx, py - qy))
        f.streak(px, py, (px - qx) * k, (py - qy) * k, width * (1 - 0.4 * p), colors[i % len(colors)], 2 * (1 - p) ** 0.7)
    f.end()


# ---- things that fly. They point right. ----


def tail(f, x, y, length, width, color, gain, seed, phase):
    """A tapering trail of light behind something that flies."""
    n = 26
    for i in range(n):
        a = i / n
        wob = math.sin(a * 9 - phase * 2 * math.pi + seed) * width * 0.35 * a
        f.orb(x - a * length, y + wob, width * (1 - a) ** 0.8 + 0.004, color, gain * (1 - a) ** 1.7 / 3.2)


def arrow(t):
    f = Frame(1.25, 0.4)
    y = 0.2
    tail(f, 1.0, y, 0.95, 0.05, GOLD, 0.9, 1, t)
    f.beam([(0.42, y), (1.04, y)], 0.012, GOLD, 0.9, 0.7)
    shine = 0.45 + 0.6 * t
    f.orb(shine, y, 0.045, IVORY, 0.7)
    head = [(1.17, y), (1.0, y - 0.052), (1.035, y), (1.0, y + 0.052)]
    for a, b in ((0.36, 0), (0.41, 0), (0.46, 0)):
        for s in (-1, 1):
            f.beam([(a + 0.05, y), (a, y + s * 0.05)], 0.006, GOLD, 0.6, 0.4)
    m = f.mask(lambda d: d.polygon([(u * U, v * U) for u, v in head], fill=255), 0.003)
    f.glow(m, IVORY, 1.6)
    f.glow(f.mask(lambda d: d.polygon([(u * U, v * U) for u, v in head], fill=255), 0.03), GOLD, 0.8)
    return f


def fireball(t):
    f = Frame(1, 0.5)
    tail(f, 0.78, 0.25, 0.7, 0.13, EMBER, 1.5, 2, t)
    tail(f, 0.8, 0.25, 0.42, 0.08, GOLD, 1.3, 4, t)
    f.orb(0.8, 0.25, 0.07, IVORY, 1.6)
    f.begin()
    rnd = random.Random(5)
    for i in range(9):
        p = (rnd.random() + t) % 1
        f.streak(0.72 - 0.6 * p, 0.25 + rnd.uniform(-0.13, 0.13) * (0.4 + p), -0.05, 0, 0.01, GOLD, 1.1 * (1 - p))
    f.end()
    return f


def bolt(t):
    f = Frame(1, 0.4)
    tail(f, 0.84, 0.2, 0.75, 0.07, VIOLET, 1.7, 0, t)
    f.beam([(0.3, 0.2), (0.84, 0.2)], 0.008, VIOLET, 0.7, 0.6)
    f.orb(0.84, 0.2, 0.045, (0.92, 0.88, 1), 2.2)
    return f


def solid(f, polygon, color, alpha=1.0):
    f.fill(f.mask(lambda d: d.polygon([(x * U, y * U) for x, y in polygon], fill=255), 0.002), color, alpha)


def curve(points, closed=True, steps=8):
    """The same shape with its corners rounded into curves."""
    n, made = len(points), []
    for i in range(n if closed else n - 1):
        p = [points[(i + k) % n] if closed else points[min(n - 1, max(0, i + k))] for k in (-1, 0, 1, 2)]
        for j in range(steps):
            u = j / steps
            w = (-0.5 * u + u * u - 0.5 * u**3, 1 - 2.5 * u * u + 1.5 * u**3, 0.5 * u + 2 * u * u - 1.5 * u**3, 0.5 * (u**3 - u * u))
            made.append(tuple(sum(k * q[axis] for k, q in zip(w, p)) for axis in (0, 1)))
    return made if closed else made + [points[-1]]


def ice(t):
    f = Frame(1, 0.4)
    y = 0.2
    tail(f, 0.6, y, 0.5, 0.05, ICE, 0.8, 3, 0)
    solid(f, [(0.93, y), (0.66, y - 0.07), (0.34, y - 0.02), (0.5, y)], (0.86, 0.95, 1), 0.92)
    solid(f, [(0.93, y), (0.5, y), (0.34, y - 0.02), (0.4, y + 0.035), (0.64, y + 0.06)], (0.42, 0.66, 0.86), 0.92)
    solid(f, [(0.93, y), (0.66, y - 0.07), (0.7, y - 0.012)], (1, 1, 1), 0.95)
    f.beam([(0.36, y - 0.02), (0.66, y - 0.07), (0.93, y)], 0.004, VIOLET, 0.5, 0.6)
    f.beam([(0.4, y + 0.035), (0.64, y + 0.06), (0.93, y)], 0.004, PRISM[3], 0.35, 0.6)
    return f


def dagger(t):
    f = Frame(0.8, 0.3)
    y = 0.15
    tail(f, 0.5, y, 0.45, 0.03, IVORY, 0.4, 0, 0)
    solid(f, [(0.75, y), (0.66, y - 0.035), (0.31, y - 0.035), (0.31, y)], (0.9, 0.92, 0.95))
    solid(f, [(0.75, y), (0.66, y + 0.035), (0.31, y + 0.035), (0.31, y)], (0.5, 0.54, 0.6))
    solid(f, [(0.285, y - 0.075), (0.315, y - 0.075), (0.315, y + 0.075), (0.285, y + 0.075)], (0.78, 0.6, 0.28))
    solid(f, [(0.285, y - 0.02), (0.285, y + 0.02), (0.1, y + 0.02), (0.1, y - 0.02)], (0.13, 0.14, 0.18))
    solid(f, [(0.1, y - 0.03), (0.1, y + 0.03), (0.07, y + 0.03), (0.07, y - 0.03)], (0.78, 0.6, 0.28))
    return f


def cannonball(t):
    f = Frame(0.4, 0.4)
    yy, xx = np.mgrid[0 : f.size[1], 0 : f.size[0]] / U - 0.2
    r = 0.13
    d = np.hypot(xx, yy)
    lit = np.clip(1 - np.hypot(xx + 0.045, yy + 0.05) / 0.2, 0, 1)
    color = np.asarray((0.08, 0.09, 0.12)) + lit[..., None] ** 1.6 * np.asarray((0.5, 0.52, 0.58))
    f.fill(np.clip((r - d) * U / 2 + 0.5, 0, 1), color)
    f.orb(0.155, 0.148, 0.02, (1, 1, 1), 0.7)
    return f


def rock(f, cx, cy, r, turn, seed, alpha=1.0):
    """A dark faceted stone. The light stays put while the stone turns."""
    rnd = random.Random(seed)
    n = 9
    edge = [(turn + (i + rnd.uniform(-0.25, 0.25)) / n * 2 * math.pi, r * rnd.uniform(0.82, 1.04)) for i in range(n)]
    inner = [(turn + (i + 0.5 + rnd.uniform(-0.3, 0.3)) / 4 * 2 * math.pi, r * rnd.uniform(0.3, 0.5)) for i in range(4)]
    at = lambda p: (cx + math.cos(p[0]) * p[1], cy + math.sin(p[0]) * p[1])
    near = lambda p: min(inner, key=lambda q: abs((p[0] - q[0] + math.pi) % (2 * math.pi) - math.pi))
    face = lambda ps, k: solid(f, [at(p) for p in ps], blend((0.13, 0.13, 0.16), (0.66, 0.64, 0.63), k), alpha)
    face(inner, 0.5)
    for i in range(n):
        a, b = edge[i], edge[(i + 1) % n]
        mid = (a[0] + math.pi / n)
        k = 0.42 - 0.42 * math.cos(mid + math.radians(-50) + math.pi / 2 + math.radians(10)) * -1
        k = 0.4 + 0.4 * math.cos(mid - math.radians(-125))
        ia, ib = near(a), near(b)
        face([a, b, ib] + ([ia] if ia != ib else []), max(0, min(1, k)))


def boulder(t):
    f = Frame(0.6, 0.6)
    rock(f, 0.3, 0.3, 0.2, t * 2 * math.pi, 11)
    return f


def snowball(t):
    """A packed ball with a little powder coming off it."""
    f = Frame(0.8, 0.4)
    yy, xx = np.mgrid[0 : f.size[1], 0 : f.size[0]] / U
    cx, cy, r = 0.6, 0.2, 0.115
    rnd = random.Random(21)
    for i in range(16):
        p = (rnd.random() + t) % 1
        x, y = cx - 0.05 - 0.48 * p, cy + rnd.uniform(-0.07, 0.07) * (0.5 + p)
        s = rnd.uniform(0.012, 0.026) * (1 - 0.6 * p)
        f.fill(np.clip((s - np.hypot(xx - x, yy - y)) * U / 3 + 0.5, 0, 1), (0.95, 0.98, 1), 0.85 * (1 - p))
    d = np.hypot(xx - cx, yy - cy)
    lumps = 0.0035 * np.sin(5 * np.arctan2(yy - cy, xx - cx) + t * 2 * math.pi)
    inside = np.clip((r + lumps - d) * U / 2 + 0.5, 0, 1)
    f.fill(np.clip((r + 0.014 + lumps - d) * U / 2 + 0.5, 0, 1), (0.36, 0.47, 0.62), 0.9)
    lit = np.clip(1 - np.hypot(xx - cx + 0.04, yy - cy + 0.045) / 0.2, 0, 1)
    f.fill(inside, np.asarray((0.7, 0.8, 0.92)) + lit[..., None] * np.asarray((0.34, 0.24, 0.12)))
    return f


# ---- what happens on the target ----


def snowburst(t):
    """The ball bursts: a soft puff, lumps that fall, a few slow flakes."""
    f = Frame(1.3, 1.3)
    yy, xx = np.mgrid[0 : f.size[1], 0 : f.size[0]] / U
    rnd = random.Random(33)
    fade = 1 - ramp(t, 0.35, 1)
    for i in range(11):
        a, reach = rnd.uniform(0, 2 * math.pi), rnd.uniform(0.1, 0.34)
        x, y = 0.65 + math.cos(a) * reach * out(t), 0.62 + math.sin(a) * reach * 0.8 * out(t) - 0.03 * t
        s = rnd.uniform(0.09, 0.17) * (0.55 + 0.6 * out(t))
        soft = np.clip(1.25 * (1 - np.hypot(xx - x, yy - y) / s), 0, 1) ** 1.3
        f.fill(soft, (0.93, 0.96, 1), 0.62 * fade)
    for i in range(18):
        a, reach = rnd.uniform(0, 2 * math.pi), rnd.uniform(0.25, 0.55)
        x = 0.65 + math.cos(a) * reach * out(t, 1.8)
        y = 0.62 + math.sin(a) * reach * 0.75 * out(t, 1.8) + 0.3 * t * t
        s = rnd.uniform(0.012, 0.032) * (1 - 0.5 * t)
        dot = lambda grow: np.clip((s + grow - np.hypot(xx - x, yy - y)) * U / 3 + 0.5, 0, 1)
        f.fill(dot(0.008), (0.42, 0.54, 0.7), 0.6 * (1 - ramp(t, 0.55, 1)))
        f.fill(dot(0), (1, 1, 1), 1 - ramp(t, 0.55, 1))
    return f


def glint(t):
    f = Frame(1, 1)
    f.orb(0.5, 0.5, 0.07 + 0.17 * out(t), GOLD, 1.6 * (1 - t) ** 2.2)
    f.orb(0.5, 0.5, 0.05, IVORY, 1.8 * (1 - t) ** 4)
    f.ring(0.5, 0.5, 0.06 + 0.37 * out(t), 0.01, GOLD, 1.3 * (1 - t) ** 1.4)
    spray(f, t, 0.5, 0.5, 14, 0.44, 3, [GOLD, AMBER, GOLD], length=0.16, width=0.017, gravity=0.06)
    return f


def embers(t):
    f = Frame(1, 1)
    f.haze(0.5, 0.48 - 0.08 * t, 0.12 + 0.2 * out(t), ASH, 0.35 * ramp(t, 0.1, 0.4) * (1 - ramp(t, 0.5, 1)), 8)
    f.orb(0.5, 0.5, 0.08 + 0.13 * out(t), EMBER, 1.7 * (1 - t) ** 1.8)
    f.orb(0.5, 0.5, 0.07, GOLD, 1.8 * (1 - t) ** 3.4)
    spray(f, t, 0.5, 0.5, 20, 0.44, 6, [GOLD, EMBER], length=0.13, width=0.018, up=0.12)
    return f


def shimmer(t):
    f = Frame(1, 1)
    f.orb(0.5, 0.5, 0.08 + 0.17 * out(t), VIOLET, 1.6 * (1 - t) ** 2)
    f.orb(0.5, 0.5, 0.05, (0.95, 0.95, 1), 1.8 * (1 - t) ** 4)
    f.ring(0.5, 0.5, 0.05 + 0.38 * out(t), 0.012, None, 1.5 * (1 - t) ** 1.3, prism=True, spin=0.15 * t)
    spray(f, t, 0.5, 0.5, 16, 0.44, 9, [ICE, VIOLET, PRISM[0]], length=0.12, width=0.016)
    return f


def shards(t):
    f = Frame(1.1, 1.1)
    f.haze(0.55, 0.62, 0.2 + 0.32 * out(t), (0.6, 0.56, 0.51), 0.85 * (1 - ramp(t, 0.25, 1)) * ramp(t, 0, 0.12), 4, 0.62)
    rnd = random.Random(21)
    for i in range(9):
        a, reach = i / 9 * 2 * math.pi + rnd.random() * 0.5, rnd.uniform(0.24, 0.48)
        size, spin = rnd.uniform(0.035, 0.085), rnd.uniform(-5, 5)
        d = reach * out(t)
        y = 0.56 + math.sin(a) * d * 0.7 - 0.22 * t + 0.45 * t * t
        rock(f, 0.55 + math.cos(a) * d, y, size, spin * t + i, 30 + i, 1 - ramp(t, 0.5, 0.95))
    f.orb(0.55, 0.58, 0.16, IVORY, 1.2 * (1 - t) ** 5)
    return f


def lightning(t):
    f = Frame(1, 2)
    rnd = random.Random(14)

    def path(a, b, wander, depth):
        if not depth:
            return [a, b]
        k = wander * math.hypot(b[0] - a[0], b[1] - a[1])
        m = ((a[0] + b[0]) / 2 + rnd.uniform(-k, k), (a[1] + b[1]) / 2 + rnd.uniform(-k, k) * 0.3)
        return path(a, m, wander, depth - 1)[:-1] + path(m, b, wander, depth - 1)

    main = path((0.56, -0.02), (0.5, 1.52), 0.13, 5)
    forks = [path(main[i], (main[i][0] + dx, main[i][1] + dy), 0.16, 3) for i, dx, dy in ((9, 0.26, 0.4), (15, -0.27, 0.36), (21, 0.24, 0.3))]
    color = blend(VIOLET, ICE, 0.45)
    if t < 0.16:  # feeling its way down
        f.beam(main[: 8 + int(t / 0.16 * 18)], 0.006, color, 0.8)
    else:
        k = (1 - ramp(t, 0.3, 0.62)) * (1 if t < 0.24 or t > 0.31 else 0.75)
        if k > 0.02:
            f.beam(main, 0.014, color, 1.5 * k)
            for fork in forks:
                f.beam(fork, 0.006, color, 0.85 * k)
        s = (t - 0.16) / 0.84
        f.orb(0.5, 1.5, 0.1 + 0.12 * out(s), color, 1.6 * (1 - s) ** 2.6)
        f.orb(0.5, 1.5, 0.06, (1, 1, 1), 1.8 * (1 - s) ** 4)
        f.ring(0.5, 1.56, 0.08 + 0.32 * out(s), 0.008, color, 0.9 * (1 - s) ** 1.6, 0.45)
        spray(f, s, 0.5, 1.5, 14, 0.34, 2, [ICE, VIOLET], length=0.15, width=0.016, gravity=0.14)
    return f


def explosion(t):
    f = Frame(1.6, 1.6)
    c = 0.8
    rise = 0.16 * t
    for i, (dx, dy, r) in enumerate(((-0.17, 0.04, 0.24), (0.18, 0.02, 0.25), (0.0, -0.13, 0.28), (0.03, 0.13, 0.22))):
        k = out(t, 1.8)
        a = 0.55 * ramp(t, 0.08, 0.3) * (1 - ramp(t, 0.42, 1))
        f.haze(c + dx * (0.5 + k), c + dy * (0.5 + k) - rise, r * (0.55 + 0.75 * k), blend((0.3, 0.2, 0.16), ASH, ramp(t, 0.1, 0.4)), a, 40 + i)
    heat = (1 - ramp(t, 0.05, 0.6)) * ramp(t, -0.06, 0.06)
    f.orb(c, c - rise * 0.5, 0.14 + 0.2 * out(t), EMBER, 1.7 * heat)
    f.orb(c, c - rise * 0.5, 0.1 + 0.11 * out(t), GOLD, 1.5 * heat**1.6)
    f.orb(c, c, 0.12, IVORY, 2 * heat**3)
    f.ring(c, c, 0.08 + 0.6 * out(t, 2.6), 0.009, GOLD, 1.1 * (1 - t) ** 2.6)
    spray(f, t, c, c, 40, 0.72, 17, [GOLD, EMBER, GOLD, AMBER], length=0.22, width=0.02, gravity=0.18)
    return f


def fangs(f, x, y, half, way, reach, alpha):
    """A curved row of slender glass fangs. way 1 points down, -1 up."""
    n = 7
    bow = lambda u: y - way * 0.12 * (1 - u * u)  # the gum line arches away
    for i in range(n):
        u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
        mid = (u0 + u1) / 2
        long = reach * (1 - 0.45 * mid * mid) * (1.12 if i % 2 == 0 else 0.8)
        a, b = (x + u0 * half, bow(u0)), (x + u1 * half, bow(u1))
        tip = (x + mid * half * 0.92, bow(mid) + way * long)
        lean = (x + mid * half * 1.0, bow(mid) + way * long * 0.45)
        solid(f, [a, (x + mid * half, bow(mid)), tip, (lean[0] - half / n * 0.62, lean[1])], (0.97, 0.94, 0.86), alpha)
        solid(f, [b, (x + mid * half, bow(mid)), tip, (lean[0] + half / n * 0.62, lean[1])], (0.7, 0.68, 0.66), alpha)
    arc = [(x + (-1 + k / 10) * half, bow(-1 + k / 10)) for k in range(21)]
    f.beam(arc, 0.01, GOLD, 0.8 * alpha, 0.7)


def chomp(t):
    f = Frame(1.25, 1.25)
    shut = ramp(t, 0.18, 0.43) ** 1.6
    alpha = ramp(t, -0.02, 0.12) * (1 - ramp(t, 0.6, 1))
    gap = 0.34 * (1 - shut) + 0.02 * ramp(t, 0.6, 1)
    fangs(f, 0.625, 0.55 - gap * 0.8, 0.42, 1, 0.23, alpha)
    fangs(f, 0.625, 0.7 + gap * 0.8, 0.42, -1, 0.23, alpha)
    if t > 0.4:
        s = (t - 0.4) / 0.6
        f.beam([(0.625 - 0.36 * out(s), 0.625), (0.625 + 0.36 * out(s), 0.625)], 0.007, IVORY, 0.9 * (1 - s) ** 2.4)
        spray(f, s, 0.625, 0.625, 14, 0.42, 5, [GOLD, AMBER], length=0.14, width=0.016, start=0.14, gravity=0.08)
    return f


def shark(t):
    f = Frame(1.5, 1.5)
    x, sea = 0.75, 1.1
    calm = ramp(t, 0, 0.1) * (1 - ramp(t, 0.78, 1))
    yy, xx = np.mgrid[0 : f.size[1], 0 : f.size[0]] / U
    pool = np.clip(1.25 - np.hypot((xx - x) / 0.56, (yy - sea) / 0.17), 0, 1) ** 0.8
    f.fill(np.clip(pool, 0, 1), (0.05, 0.16, 0.27), 0.82 * calm)
    up = ramp(t, 0.24, 0.42) * (1 - ramp(t, 0.6, 0.82))
    if t < 0.3:  # a fin comes in
        fx, sink = x - 0.34 + 0.34 * out(t / 0.28, 1.6), 0.2 * ramp(t, 0.2, 0.3)
        above = lambda pts: [(a, min(b + sink, sea)) for a, b in pts]
        fin = [(fx - 0.13, sea), (fx - 0.04, sea - 0.13), (fx + 0.05, sea - 0.24), (fx + 0.045, sea - 0.12), (fx + 0.09, sea)]
        solid(f, above(fin), (0.09, 0.15, 0.24), calm)
        f.beam(above(fin[:3]), 0.005, ICE, 0.6 * calm, 0.6)
        f.beam([(fx + 0.1, sea + 0.004), (fx - 0.2, sea + 0.03)], 0.004, ICE, 0.5 * calm)
    if up > 0.02:
        jaws = ramp(t, 0.24, 0.36) * (1 - ramp(t, 0.41, 0.47))
        y = sea + 0.86 * (1 - up)
        wet = lambda px: sea + 0.035 * math.sqrt(max(0, 1 - ((px - x) / 0.3) ** 2))  # the waterline curves round it
        cut = lambda pts: [(a, min(b, wet(a))) for a, b in pts]
        g = 0.16 * jaws
        hinge, snout = (x - 0.03, y - 0.4), (x + 0.03 + g, y - 0.86)
        lip = [snout, (x - 0.02 + g * 0.75, y - 0.72), (x - 0.035 + g * 0.3, y - 0.54), hinge]
        chin = [hinge, (x - 0.065 - g * 0.55, y - 0.52), (x - 0.05 - g * 1.15, y - 0.68)]
        spine = [(x + 0.1 + g * 0.95, y - 0.78), (x + 0.2 + g * 0.6, y - 0.56), (x + 0.27, y - 0.26), (x + 0.27, y + 0.1)]
        throat = [(x - 0.11 - g * 1.25, y - 0.7), (x - 0.19 - g * 0.8, y - 0.5), (x - 0.25, y - 0.24), (x - 0.25, y + 0.1)]
        lip, chin = curve(lip, False), curve(chin, False)
        back = curve([snout] + spine, False)
        front = curve([chin[-1]] + throat, False)
        if jaws > 0.05:
            solid(f, cut(lip + chin + [(x + g * 0.2, y - 0.62)]), (0.3, 0.06, 0.1), 0.95)
        body = lip[::-1] + back + front[::-1] + chin[::-1]
        solid(f, cut(body), (0.8, 0.85, 0.88))
        side = curve([(x + 0.02, y + 0.1), (x + 0.02, y - 0.2), (x + 0.0, y - 0.38), (x + 0.03 + g * 0.45, y - 0.56), snout], False)
        solid(f, cut(side + back), (0.13, 0.2, 0.31))
        shade = curve([(x + 0.17, y + 0.1), (x + 0.18, y - 0.25), (x + 0.14 + g * 0.5, y - 0.55), (x + 0.07 + g * 0.95, y - 0.77), snout], False)
        solid(f, cut(shade + back), (0.08, 0.13, 0.22))
        for edge, way in ((lip, -1), (chin[::-1], 1)):
            for k in range(6):
                a = int((0.06 + k * 0.13) * (len(edge) - 1))
                b = int((0.06 + k * 0.13 + 0.12) * (len(edge) - 1)) or 1
                p, q = edge[a], edge[max(b, a + 1)]
                solid(f, cut([p, q, ((p[0] + q[0]) / 2 + way * 0.042, (p[1] + q[1]) / 2 - 0.004)]), (0.98, 0.97, 0.93), 0.35 + 0.65 * jaws)
        ex, ey = x + 0.095 + g * 0.65, y - 0.6
        if ey < sea - 0.02:
            f.fill(f.mask(lambda d: d.ellipse([(ex - 0.016) * U, (ey - 0.016) * U, (ex + 0.016) * U, (ey + 0.016) * U], fill=255)), (0.01, 0.01, 0.03))
            f.orb(ex - 0.005, ey - 0.006, 0.006, (1, 1, 1), 1)
        for k in range(3):
            gill = [(x + 0.06 + k * 0.032, y - 0.34), (x + 0.045 + k * 0.032, y - 0.28), (x + 0.05 + k * 0.032, y - 0.21)]
            if gill[2][1] < sea:
                f.beam(gill, 0.005, ICE, 0.35, 0.3)
        f.beam(cut(back[:28]), 0.007, ICE, 0.9, 0.7)
        f.beam([(px, sea + 0.035 * math.sqrt(max(0, 1 - ((px - x) / 0.3) ** 2))) for px in np.linspace(x - 0.28, x + 0.28, 24)], 0.007, ICE, 1.0 * up, 0.8)
    for i in range(3):  # slow rings on the water
        p = (t * 1.5 + i / 3) % 1
        f.ring(x, sea, 0.2 + 0.36 * p, 0.007, ICE, 0.7 * (1 - p) * calm, 0.32)
    for at, seed in ((0.27, 7), (0.62, 12)):
        s = (t - at) / 0.34
        if 0 < s < 1:
            spray(f, s, x, sea - 0.02, 20, 0.42, seed, [ICE, (0.9, 0.97, 1)], length=0.1, width=0.018, gravity=0.5, up=0.5, start=0.12)
    return f


def fire(t):
    f = Frame(2, 0.75)
    y = 0.375
    rnd = random.Random(8)
    puffs = []
    for i in range(90):
        born = rnd.random() * 0.5
        age = (t - born) / 0.5
        if not 0 <= age < 1:
            continue
        gx = 0.02 + 1.86 * out(age, 1.5) * rnd.uniform(0.8, 1)
        gy = y + rnd.uniform(-1, 1) * 0.17 * (gx / 1.9) ** 0.8 - 0.05 * age
        puffs.append((age, gx, gy, 0.035 + 0.12 * (gx / 1.9)))
    for age, gx, gy, r in puffs:
        if age > 0.55:
            f.haze(gx, gy - 0.04, r * 1.5, ASH, 0.16 * (1 - age) * 2, 3)
    for age, gx, gy, r in puffs:
        f.orb(gx, gy, r, blend(GOLD, EMBER, min(1, age * 1.5)), 0.62 * (1 - age) ** 1.1)
        f.orb(gx, y + (gy - y) * 0.5, r * 0.45, IVORY, 0.4 * (1 - age) ** 3)
    f.begin()
    for i in range(22):
        born = rnd.random() * 0.55
        age = (t - born) / 0.45
        if 0 < age < 1:
            gx = 0.1 + 1.75 * out(age, 1.4) * rnd.uniform(0.7, 1)
            f.streak(gx, y + rnd.uniform(-0.26, 0.26) * gx / 1.9 - 0.08 * age, 0.07, 0, 0.008, GOLD, 1.2 * (1 - age))
    f.end()
    return f


def burst(t):
    f = Frame(1.6, 1.6)
    c = 0.8
    grow, fade = out(t, 2.4), (1 - t) ** 1.5
    for i in range(12):  # light splitting through a prism
        a = i / 12 * 2 * math.pi + 0.2 + 0.25 * t
        r0, r1 = 0.1 + 0.34 * grow * t**0.4, 0.16 + 0.52 * grow
        f.beam([(c + math.cos(a) * r0, c + math.sin(a) * r0), (c + math.cos(a) * r1, c + math.sin(a) * r1)], 0.01, PRISM[i % 6], 1.4 * fade, 0.9)
    f.ring(c, c, 0.1 + 0.42 * grow, 0.009, None, 1.1 * fade, prism=True, spin=0.2 * t)
    f.orb(c, c, 0.08 + 0.15 * grow, VIOLET, 1.1 * (1 - t) ** 2.4)
    f.orb(c, c, 0.07, (1, 1, 1), 1.8 * (1 - t) ** 4)
    spray(f, t, c, c, 30, 0.7, 23, PRISM, length=0.1, width=0.016, up=0.06)
    return f


def star(f, x, y, size, color, gain):
    f.beam([(x - size, y), (x + size, y)], 0.006, color, gain, 0.8)
    f.beam([(x, y - size * 1.4), (x, y + size * 1.4)], 0.006, color, gain, 0.8)


def sparkle(t):
    f = Frame(1, 1)
    rnd = random.Random(31)
    for i in range(13):
        born, x, y0 = rnd.random() * 0.45, rnd.uniform(0.16, 0.84), rnd.uniform(0.3, 0.92)
        size, p = rnd.uniform(0.018, 0.05), (t - born) / 0.55
        if 0 < p < 1:
            k = math.sin(p * math.pi)
            star(f, x + 0.03 * math.sin(p * 4 + i), y0 - 0.2 * p, size * k, PRISM[i % 6] if i % 3 else GOLD, 1.4 * k)
    return f


def charge(t):
    f = Frame(2, 1)
    rnd = random.Random(12)
    for i in range(3):
        f.haze(0.35 + 0.5 * i, 0.5 + 0.12 * (i - 1), 0.32, (0.5, 0.47, 0.44), 0.2 * (0.4 + 0.3 * i), 60 + i, 0.6)
    f.begin()
    for i in range(20):
        y, long, p = 0.06 + 0.88 * ((i * 7) % 20 + rnd.random()) / 20, rnd.uniform(0.25, 0.7), (rnd.random() - t) % 1
        x = 0.4 + 1.6 * p
        k = math.sin(min(1, p * 1.1) * math.pi) ** 0.6
        f.streak(x, y, long * 0.7, 0, rnd.uniform(0.012, 0.022), GOLD if i % 3 else IVORY, 1.3 * k)
    f.end(0.003)
    return f


def portal(t):
    f = Frame(1.25, 1.25)
    c = 0.625
    size = ramp(t, 0, 0.32) * (1 - ramp(t, 0.72, 1))
    r = 0.46 * size
    if r < 0.01:
        return f
    yy, xx = np.mgrid[0 : f.size[1], 0 : f.size[0]] / U - c
    d, a = np.hypot(xx, yy), np.arctan2(yy, xx)
    inside = np.clip((r - d) / 0.02, 0, 1)
    depth = np.clip(d / max(r, 1e-3), 0, 1)
    f.fill(inside, np.asarray((0.03, 0.03, 0.09)) + depth[..., None] ** 3 * np.asarray((0.12, 0.08, 0.3)), 0.95)
    turn = a * 3 + np.log(np.maximum(depth, 0.02)) * 5 + t * 9  # three slow arms of light
    arms = np.exp(-(((np.cos(turn) - 1) / 0.05) ** 2)) * inside * depth**0.7
    f.glow(arms, VIOLET, 0.75)
    f.glow(arms**3, ICE, 0.7)
    f.orb(c, c, 0.05 * size, ICE, 0.8)
    f.ring(c, c, r, 0.01, None, 1.35, prism=True, spin=t * 0.5)
    f.ring(c, c, r * 0.9, 0.004, ICE, 0.35)
    return f


def raise_(t):
    f = Frame(1, 1.5)
    base = 1.32
    k = ramp(t, 0, 0.25) * (1 - ramp(t, 0.6, 1))
    yy, xx = np.mgrid[0 : f.size[1], 0 : f.size[0]] / U
    high = np.clip((base - yy) / (0.3 + 0.95 * ramp(t, 0, 0.45)), 0, 1.2)
    n = np.roll(noise(f.size, 71), -int(t * 0.9 * U), 0)
    wide = 0.26 + 0.05 * high
    column = np.exp(-(((xx - 0.5) / wide) ** 4)) * np.clip(1 - high, 0, 1) ** 1.2 * (yy < base + 0.02) * (0.35 + 1.1 * n)
    f.glow(column, JADE, 0.95 * k)
    f.ring(0.5, base, 0.3 * ramp(t, 0, 0.2), 0.01, JADE, 1.2 * k, 0.3)
    f.ring(0.5, base, 0.2 * ramp(t, 0, 0.3), 0.005, (0.8, 1, 0.9), 0.6 * k, 0.3)
    rnd = random.Random(72)
    f.begin()
    for i in range(20):
        born, x = rnd.random() * 0.55, 0.5 + rnd.uniform(-0.24, 0.24)
        p = (t - born) / 0.45
        if 0 < p < 1:
            y = base - 1.1 * p * rnd.uniform(0.6, 1)
            f.streak(x + 0.02 * math.sin(p * 7 + i), y, 0, -0.05, 0.009, (0.75, 1, 0.88), 1.2 * math.sin(p * math.pi))
    f.end()
    return f


# ---- what is left of a captured piece ----


def glass(t):
    """Slivers turning in the light, with a hint of prism."""
    f = Frame(1.6, 1.6)
    rnd = random.Random(52)
    c = 0.8
    for i in range(22):
        a, reach = i / 22 * 2 * math.pi + rnd.random() * 0.4, rnd.uniform(0.3, 0.74)
        size, spin, end = rnd.uniform(0.02, 0.055), rnd.uniform(-9, 9), rnd.uniform(0.6, 1)
        if t >= end:
            continue
        p = t / end
        d = 0.12 + reach * out(p, 2.4)
        x, y = c + math.cos(a) * d, c + math.sin(a) * d + 0.26 * p * p
        turn, thin = a + spin * p, 0.25 + 0.75 * abs(math.cos(spin * p * 1.6 + i))
        tri = [(x + math.cos(turn + k) * size * m, y + math.sin(turn + k) * size * m * thin) for k, m in ((0, 1.6), (2.2, 0.9), (4.1, 0.8))]
        tint = PRISM[i % 6]
        solid(f, tri, blend(tint, (1, 1, 1), 0.6), 0.5 * (1 - p) ** 0.6)
        f.beam([tri[0], tri[1]], 0.005, blend(tint, (1, 1, 1), 0.4), 1.3 * thin * (1 - p) ** 0.8, 0.5)
    f.orb(c, c, 0.14, (0.9, 0.96, 1), 1.1 * (1 - t) ** 6)
    return f


def dust(t):
    """A low puff where something heavy came down."""
    f = Frame(1.4, 1.2)
    for i, dx in enumerate((-0.3, -0.12, 0.1, 0.3)):
        k = out(t, 2)
        f.haze(0.7 + dx * (0.6 + 1.1 * k), 0.94 - 0.05 * k, 0.11 + 0.13 * k, (0.66, 0.63, 0.58), 0.5 * ramp(t, 0, 0.12) * (1 - ramp(t, 0.2, 1)), 80 + i, 0.55)
    rnd = random.Random(55)
    for i in range(6):
        way, reach = -1 if i % 2 else 1, rnd.uniform(0.2, 0.52)
        rock(f, 0.7 + way * reach * out(t), 0.98 - 0.7 * t * (1 - t) * rnd.uniform(0.5, 1), rnd.uniform(0.012, 0.026), 5 * t + i, 90 + i, 1 - ramp(t, 0.55, 0.95))
    return f


def smoulder(t):
    """Embers and thin smoke going up."""
    f = Frame(1.2, 1.5)
    base = 1.36
    rnd = random.Random(58)
    for i in range(4):
        k = ramp(t, 0.1 + 0.08 * i, 1)
        f.haze(0.6 + (i - 1.5) * 0.11 + 0.05 * math.sin(4 * t + i), base - 0.15 - 0.75 * k, 0.1 + 0.13 * k, ASH, 0.34 * ramp(t, 0.08, 0.3) * (1 - ramp(t, 0.5, 1)), 95 + i)
    f.begin()
    for i in range(34):
        born, x = rnd.random() * 0.6, 0.6 + rnd.uniform(-0.3, 0.3)
        p = (t - born) / 0.4
        if 0 < p < 1:
            y = base - born * 0.95 - 0.5 * out(p, 1.4) * rnd.uniform(0.5, 1)
            f.streak(x + 0.05 * math.sin(p * 6 + i), y, 0.012 * math.cos(p * 6 + i), -0.05, rnd.uniform(0.01, 0.018), GOLD if i % 3 else EMBER, 1.9 * (1 - p) ** 0.8)
    f.end()
    return f


def motes(t):
    """Specks of light drifting up and out."""
    f = Frame(1.4, 1.4)
    rnd = random.Random(61)
    f.begin()
    for i in range(38):
        born = rnd.random() * 0.4
        p = (t - born) / 0.6
        if not 0 < p < 1:
            continue
        x, y = 0.7 + rnd.uniform(-0.28, 0.28), 0.8 + rnd.uniform(-0.32, 0.32)
        x += (x - 0.7) * 0.7 * out(p) + 0.04 * math.sin(p * 5 + i)
        y -= 0.45 * out(p, 1.5)
        f.streak(x, y, 0.005, -0.03, rnd.uniform(0.012, 0.024), PRISM[i % 6] if i % 2 else VIOLET, 1.8 * math.sin(p * math.pi) ** 0.8)
    f.end()
    f.orb(0.7, 0.72, 0.3, VIOLET, 0.5 * math.sin(min(1, t * 1.6) * math.pi))
    return f


def slash(t):
    """A sword swings across the square and leaves an arc of light behind it."""
    f = Frame(1.5, 1.5)
    swing, fade = out(min(1, t / 0.42), 2.6), 1 - ramp(t, 0.42, 1)
    cx, cy, r = 0.58, 1.02, 0.66
    a0, a1 = math.radians(-118), math.radians(28)
    now = a0 + (a1 - a0) * swing
    back = a0 + (a1 - a0) * ramp(t, 0.16, 0.8) * 0.9
    at = lambda a, k: (cx + math.cos(a) * r * k, cy + math.sin(a) * r * k)
    if now - back > 0.03:
        n = 22
        angles = [back + (now - back) * i / n for i in range(n + 1)]
        outer = [at(a, 1.0) for a in angles]
        inner = [at(a, 1 - 0.34 * math.sin(math.pi * min(1, i / n * 0.9 + 0.1))) for i, a in enumerate(angles)]
        edge = [(x * U, y * U) for x, y in outer + inner[::-1]]
        f.glow(f.mask(lambda d: d.polygon(edge, fill=255), 0.012), ICE, 0.55 * fade)
        f.glow(f.mask(lambda d: d.polygon(edge, fill=255), 0.045), ICE, 0.4 * fade)
        f.beam(outer, 0.014, IVORY, 1.5 * fade)
    # The blade itself, gone once the swing is done.
    steel = 1 - ramp(t, 0.36, 0.56)
    if steel > 0.02:
        d, s = (math.cos(now), math.sin(now)), (-math.sin(now), math.cos(now))
        p = lambda along, side: (cx + d[0] * along + s[0] * side, cy + d[1] * along + s[1] * side)
        solid(f, [p(0.7, 0), p(0.6, -0.042), p(0.2, -0.042), p(0.2, 0)], (0.95, 0.97, 1), steel)
        solid(f, [p(0.7, 0), p(0.6, 0.042), p(0.2, 0.042), p(0.2, 0)], (0.56, 0.62, 0.72), steel)
        solid(f, [p(0.165, -0.12), p(0.205, -0.12), p(0.205, 0.12), p(0.165, 0.12)], (0.78, 0.6, 0.28), steel)
        solid(f, [p(0.165, -0.024), p(0.165, 0.024), p(0.03, 0.024), p(0.03, -0.024)], (0.16, 0.12, 0.12), steel)
        solid(f, [p(0.035, -0.04), p(0.035, 0.04), p(-0.01, 0.04), p(-0.01, -0.04)], (0.78, 0.6, 0.28), steel)
    if t > 0.2:
        spray(f, (t - 0.2) / 0.8, 0.78, 0.72, 12, 0.4, 17, [IVORY, GOLD, ICE], length=0.13, width=0.014, gravity=0.08)
    return f


# name: (draw, frames, milliseconds, loops)
SHEETS = {
    "arrow": (arrow, 8, 480, True),
    "boulder": (boulder, 10, 900, True),
    "cannonball": (cannonball, 1, 0, True),
    "fireball": (fireball, 8, 480, True),
    "ice": (ice, 1, 0, True),
    "bolt": (bolt, 8, 480, True),
    "dagger": (dagger, 1, 0, True),
    "snowball": (snowball, 8, 480, True),
    "hit-snow": (snowburst, 12, 560, False),
    "hit-star": (glint, 10, 420, False),
    "hit-fire": (embers, 12, 560, False),
    "hit-magic": (shimmer, 12, 520, False),
    "hit-stone": (shards, 12, 600, False),
    "lightning": (lightning, 14, 700, False),
    "explosion": (explosion, 18, 950, False),
    "chomp": (chomp, 14, 700, False),
    "shark": (shark, 24, 1300, False),
    "fire": (fire, 18, 850, False),
    "burst": (burst, 16, 800, False),
    "sparkle": (sparkle, 14, 750, False),
    "charge": (charge, 8, 420, True),
    "portal": (portal, 18, 900, False),
    "raise": (raise_, 18, 1050, False),
    "glass": (glass, 14, 620, False),
    "dust": (dust, 10, 460, False),
    "smoulder": (smoulder, 16, 760, False),
    "motes": (motes, 14, 720, False),
    "slash": (slash, 14, 560, False),
}


def main(names):
    OUT.mkdir(parents=True, exist_ok=True)
    listing = OUT / "sheets.json"
    listed = json.loads(listing.read_text()) if listing.exists() and names else {}
    for name in names or SHEETS:
        draw, frames, ms, loops = SHEETS[name]
        made = [draw(n / frames if loops else n / max(1, frames - 1)) for n in range(frames)]
        w, h = (round(v / U, 3) for v in made[0].size)
        ims = [f.image() for f in made]
        strip = Image.new("RGBA", (ims[0].width * frames, ims[0].height))
        for n, im in enumerate(ims):
            strip.paste(im, (n * im.width, 0))
        path = OUT / f"{name}.webp"
        strip.save(path, "WEBP", quality=70, alpha_quality=85, method=6)
        listed[name] = {"w": w, "h": h, "frames": frames, "ms": ms}
        print(f"{name}: {path.stat().st_size / 1024:.0f} KB")
    listing.write_text(json.dumps({k: listed[k] for k in SHEETS if k in listed}, indent=2) + "\n")


if __name__ == "__main__":
    main(sys.argv[1:])
