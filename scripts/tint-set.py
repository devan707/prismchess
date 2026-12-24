#!/usr/bin/env python3
"""Make a new chess set by recoloring the marble one, which keeps every outline.

  python3 scripts/tint-set.py <folder of marble PNGs> <folder for the new PNGs> <recipe>

A recipe gives each side three colors: the darkest line, the body's shade and
its light. On the dark side the last color is the outline. Pack the result with
scripts/pack-art.py.
"""
import pathlib, sys
import numpy as np
from PIL import Image

# side: [(how light in the marble picture, 0 to 1, and the color it becomes)]
RECIPES = {
    "boxwood": {
        "white": [(0, "#150d06"), (0.35, "#6b431c"), (0.72, "#c99552"), (0.92, "#eecb8c"), (1, "#fbe8bf")],
        "black": [(0, "#140803"), (0.12, "#28120a"), (0.3, "#4c2614"), (0.48, "#c08a55"), (1, "#f6dcae")],
    },
    "jade": {
        "white": [(0, "#08130e"), (0.35, "#3f6a55"), (0.72, "#a9cdb6"), (0.92, "#def0e0"), (1, "#f6fdf4")],
        "black": [(0, "#02100a"), (0.12, "#062819"), (0.3, "#0f4a34"), (0.48, "#7fc3a2"), (1, "#dcf7e4")],
    },
    "sapphire": {
        "white": [(0, "#0a0d18"), (0.35, "#4d5777"), (0.72, "#b3bedb"), (0.92, "#e4eafa"), (1, "#fbfcff")],
        "black": [(0, "#040819"), (0.12, "#0a1438"), (0.3, "#1a2c70"), (0.48, "#8da3ea"), (1, "#e2e9ff")],
    },
    "rose-gold": {
        "white": [(0, "#190b0c"), (0.35, "#80504e"), (0.72, "#e0b3a8"), (0.92, "#f9e0d7"), (1, "#fff6f1")],
        "black": [(0, "#18050b"), (0.12, "#330e1a"), (0.3, "#5a1e2f"), (0.48, "#d9988c"), (1, "#fbdccb")],
    },
    "gold": {
        "white": [(0, "#120c03"), (0.35, "#6d4a10"), (0.72, "#c8962f"), (0.92, "#efca66"), (1, "#fff0b5")],
        "black": [(0, "#070708"), (0.12, "#121214"), (0.3, "#2a2826"), (0.48, "#c29a45"), (1, "#f6d983")],
    },
}


def ramp(stops, light):
    at = [s[0] for s in stops]
    rgb = [[int(s[1][i : i + 2], 16) for i in (1, 3, 5)] for s in stops]
    return np.stack([np.interp(light, at, [c[k] for c in rgb]) for k in range(3)], -1)


def main(src, dst, recipe):
    src, dst = pathlib.Path(src), pathlib.Path(dst)
    dst.mkdir(parents=True, exist_ok=True)
    for f in sorted(src.glob("*.png")):
        im = Image.open(f).convert("RGBA")
        side = f.stem.rsplit("_", 1)[-1]
        if side in ("white", "black"):  # the Prism has no side and keeps its own colors
            px = np.asarray(im).astype(float)
            light = (px[..., :3] @ [0.299, 0.587, 0.114]) / 255
            px[..., :3] = ramp(RECIPES[recipe][side], light)
            im = Image.fromarray(px.round().astype("uint8"), "RGBA")
        im.save(dst / f.name)
    print(dst)


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[3] not in RECIPES:
        sys.exit(f"{__doc__}\nRecipes: {', '.join(RECIPES)}")
    main(*sys.argv[1:])
