#!/usr/bin/env python3
"""Turn full-size art into the small pictures the game loads.

  python3 scripts/pack-art.py set   <folder of PNGs> src/assets/sets/<set id>
  python3 scripts/pack-art.py looks <folder of PNGs> src/assets/looks/<group>
  python3 scripts/pack-art.py board <folder of PNGs> src/assets/boards

set:   files named  <LETTERS>_<name>_white.png / _black.png  (or no side: Y_prism.png)
looks: files named  <name>_white.png / <name>_black.png      (or no side: one picture)
board: files named  <theme>_light.png / <theme>_dark.png

Needs Pillow. Only files whose picture changed need a commit.
"""
import pathlib, re, sys
from PIL import Image

PIECE, BOARD, QUALITY = 192, 128, 84
SIDED = re.compile(r"^(.*)_(white|black)$")


def save(im, out, box):
    im = im.convert("RGBA")
    if im.getchannel("A").getextrema()[0] == 255:
        im = im.convert("RGB")
    im.resize(box, Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)
    return out.stat().st_size


def main(kind, src, dst):
    src, dst = pathlib.Path(src), pathlib.Path(dst)
    dst.mkdir(parents=True, exist_ok=True)
    total = n = 0
    for f in sorted(src.glob("*.png")):
        im = Image.open(f)
        name, box = f.stem, (PIECE, PIECE)
        if kind == "board":
            box = (BOARD, BOARD)
        else:
            m = SIDED.match(name)
            base, side = (m[1], "_" + m[2]) if m else (name, "")
            if kind == "set":
                base = base.split("_")[0]
            name = base + side
            if im.width == 2 * im.height:
                box = (PIECE * 2, PIECE)
        total += save(im, dst / f"{name}.webp", box)
        n += 1
    print(f"{dst}: {n} files, {total / 1024:.0f} KB")


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] not in ("set", "looks", "board"):
        sys.exit(__doc__)
    main(*sys.argv[1:])
