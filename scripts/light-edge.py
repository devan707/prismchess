#!/usr/bin/env python3
"""Give the black pieces a light edge, so they stand out on dark squares.

  python3 scripts/light-edge.py <color> <folder of packed pictures> [more folders]

Run it on a new set or group of looks after scripts/pack-art.py, with the
color of the set's own outline. It changes the _black pictures in place, and
running it twice does no harm. Needs Pillow and numpy.
"""
import pathlib, sys
import numpy as np
from PIL import Image

WIDTH = 5  # in a 192px picture, so a bit over 1px on a phone's board
STRENGTH = 0.92


def shrink(a, r):
    out = a.copy()
    for y in range(-r, r + 1):
        for x in range(-r, r + 1):
            if x * x + y * y <= r * r + 1:
                out = np.minimum(out, np.roll(a, (y, x), (0, 1)))
    return out


def edge(im, color):
    px = np.asarray(im.convert("RGBA")).astype(float)
    # ignore the faint shadow around the piece when looking for its edge
    solid = np.clip((px[..., 3] / 255 - 0.35) / 0.4, 0, 1)
    ring = (solid - shrink(solid, WIDTH)).clip(0, 1)[..., None] * STRENGTH
    rgb = np.array([int(color[i : i + 2], 16) for i in (1, 3, 5)], float)
    px[..., :3] = px[..., :3] * (1 - ring) + rgb * ring
    return Image.fromarray(px.round().astype("uint8"), "RGBA")


def main(color, *folders):
    n = 0
    for folder in folders:
        for f in sorted(pathlib.Path(folder).glob("*_black.webp")):
            edge(Image.open(f), color).save(f, "WEBP", quality=86, method=6)
            n += 1
    print(n, "pictures")


if __name__ == "__main__":
    if len(sys.argv) < 3 or not sys.argv[1].startswith("#"):
        sys.exit(__doc__)
    main(*sys.argv[1:])
