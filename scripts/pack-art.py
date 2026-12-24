#!/usr/bin/env python3
"""Turn full-size art into the small pictures the game loads.

  python3 scripts/pack-art.py set   <folder of PNGs> src/assets/sets/<set id>
  python3 scripts/pack-art.py looks <folder of PNGs> src/assets/looks/<group>
  python3 scripts/pack-art.py board <folder of PNGs> src/assets/boards

See-through sets (Glass) take a last number, 0 to 100: how strongly to back each
piece with its side's color, so White and Black stay easy to tell apart.

set:   files named  <LETTERS>_<name>_white.png / _black.png  (or no side: Y_prism.png)
looks: files named  <name>_white.png / <name>_black.png      (or no side: one picture)
board: files named  <theme>_light.png / <theme>_dark.png

Needs Pillow. Only files whose picture changed need a commit.
"""
import pathlib, re, sys
from PIL import Image

PIECE, BOARD, QUALITY = 192, 128, 84
SIDED = re.compile(r"^(.*)_(white|black)$")


def tint(im, side, amount):
    """Back a see-through piece with its side's color, so the board can't hide
    which side it is on. Only fills inside the drawing."""
    inside = im.getchannel("A").point(lambda a: min(255, a * 5) * amount // 100)
    under = Image.new("RGBA", im.size, (255, 255, 255, 0) if side == "white" else (12, 18, 26, 0))
    under.putalpha(inside)
    return Image.alpha_composite(under, im)


def save(im, out, box):
    im = im.convert("RGBA")
    if im.getchannel("A").getextrema()[0] == 255:
        im = im.convert("RGB")
    im.resize(box, Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)
    return out.stat().st_size


def main(kind, src, dst, amount=0):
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
            if amount and m:
                im = tint(im.convert("RGBA"), m[2], int(amount))
        total += save(im, dst / f"{name}.webp", box)
        n += 1
    print(f"{dst}: {n} files, {total / 1024:.0f} KB")


if __name__ == "__main__":
    if len(sys.argv) not in (4, 5) or sys.argv[1] not in ("set", "looks", "board"):
        sys.exit(__doc__)
    main(*sys.argv[1:])
