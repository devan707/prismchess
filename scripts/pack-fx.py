#!/usr/bin/env python3
"""Turn full-size animation sheets into the small ones the game loads.

  python3 scripts/pack-fx.py <animations folder> <effects folder> src/assets/fx

The animations folder holds the sheets and animations.json (frame size, count,
columns, speed). The effects folder holds single pictures. Each packed sheet is
one row of frames, so CSS can step through it. sheets.json lists their sizes in
board squares. Needs Pillow.
"""
import json, pathlib, sys
from PIL import Image

SQUARE, QUALITY = 128, 72
# our name: (source, squares wide, squares tall)
SHEETS = {
    "arrow": ("shot_glowing-arrow", 1.25, 0.5),
    "boulder": ("shot_spinning-boulder", 0.75, 0.75),
    "lightning": ("fx_lightning-strike", 1, 2),
    "explosion": ("fx_explosion", 1.5, 1.5),
    "chomp": ("fx_chomp", 1.25, 1.25),
    "shark": ("fx_shark", 1.5, 1.5),
    "fire": ("fx_dragon-fire", 2, 0.75),
    "burst": ("fx_wizard-burst", 1.5, 1.5),
    "sparkle": ("fx_wizard-sparkle", 1, 1),
    "charge": ("fx_juggernaut-charge", 2, 1),
    "portal": ("fx_portal-open", 1.25, 1.25),
    "raise": ("fx_necromancer-raise", 1, 1.5),
}
STILLS = {
    "cannonball": ("shot_cannonball", 0.45),
    "fireball": ("shot_fireball", 0.9),
    "ice": ("shot_ice-shard", 1),
    "bolt": ("shot_magic-bolt", 1),
    "dagger": ("shot_dagger", 0.8),
    "hit-star": ("hit_star", 0.9),
    "hit-fire": ("hit_fire", 1),
    "hit-magic": ("hit_magic", 1),
    "hit-stone": ("hit_stone-chips", 1.1),
}


def main(sheets, stills, out):
    sheets, stills, out = map(pathlib.Path, (sheets, stills, out))
    out.mkdir(parents=True, exist_ok=True)
    info = json.loads((sheets / "animations.json").read_text())
    listed, total = {}, 0
    for name, (source, w, h) in SHEETS.items():
        a = info[source]
        im = Image.open(sheets / a["file"]).convert("RGBA")
        box = (round(w * SQUARE), round(h * SQUARE))
        strip = Image.new("RGBA", (box[0] * a["frames"], box[1]))
        for n in range(a["frames"]):
            x, y = n % a["columns"] * a["frame_width"], n // a["columns"] * a["frame_height"]
            frame = im.crop((x, y, x + a["frame_width"], y + a["frame_height"]))
            strip.paste(frame.resize(box, Image.LANCZOS), (n * box[0], 0))
        listed[name] = {"w": w, "h": h, "frames": a["frames"], "ms": round(1000 * a["frames"] / a["fps"])}
        total += save(strip, out / f"{name}.webp")
    for name, (source, size) in STILLS.items():
        px = round(size * SQUARE)
        im = Image.open(stills / f"{source}.png").convert("RGBA").resize((px, px), Image.LANCZOS)
        listed[name] = {"w": size, "h": size, "frames": 1, "ms": 0}
        total += save(im, out / f"{name}.webp")
    (out / "sheets.json").write_text(json.dumps(listed, indent=2) + "\n")
    print(f"{out}: {len(listed)} files, {total / 1024:.0f} KB")


def save(im, path):
    im.save(path, "WEBP", quality=QUALITY, alpha_quality=50, method=6)
    return path.stat().st_size


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
