"""Bakes the shapes used in share pictures into src/lib/share-glyphs.server.ts.

The server that draws share pictures has no fonts and no browser, so the letters,
chess symbols, emoji, piece sets and boards are drawn once here and packed into
one file. Run it again after adding art to src/assets, or new looks show up in
share pictures as a plain shape.

  pip install pillow fonttools brotli
  python scripts/bake-share-glyphs.py <cinzel-700.ttf> <inter-500.ttf> <NotoColorEmoji.ttf> <DejaVuSans.ttf>

After changing only sets, looks or boards, this is enough, and needs no fonts:

  python scripts/bake-share-glyphs.py --art

Fonts: Cinzel, Inter and Noto Color Emoji (SIL Open Font License), DejaVu Sans
(free licence). Only their drawn shapes are stored.
"""
import base64, json, pathlib, re, sys, zlib
from PIL import Image, ImageDraw, ImageFont

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "src/lib/share-glyphs.server.ts"
BOX = 72
blob, index = bytearray(), {"box": BOX, "piece": {}, "title": {}, "body": {}}

def put(raw: bytes):
    packed = zlib.compress(raw, 9)
    at = len(blob); blob.extend(packed)
    return [at, len(packed)]

def sprite(im: Image.Image, w: int, h: int, colours: int):
    """A small picture with its own list of colours: [w, h, colours, at, length]."""
    im = im.convert("RGBA"); box = im.getbbox()
    out = Image.new("RGBA", (w, h))
    if box:
        im = im.crop(box); im.thumbnail((w, h), Image.LANCZOS)
        out.paste(im, ((w - im.width) // 2, (h - im.height) // 2))
    q = out.quantize(colours, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    pal = q.getpalette("RGBA"); n = len(pal) // 4
    return [w, h, n, *put(bytes(pal) + q.tobytes())]

def art():
    """The sets, gallery looks and boards, by the names src/looks/catalog.ts uses."""
    index["art"], index["board"] = {}, {}
    for f in sorted([*root.glob("src/assets/sets/*/*.webp"), *root.glob("src/assets/looks/*/*.webp")]):
        if "@" in f.parent.name: continue  # share pictures show gallery looks in one finish
        im = Image.open(f); wide = im.width > im.height * 1.5
        # The whole file ships inside the server, so only the everyday set gets more detail.
        gallery = f.parent.parent.name == "looks"
        size, colours = (96, 64) if f.parent.name == "emerald" else (64, 16) if gallery else (72, 24)
        index["art"][f"art:{f.parent.name}/{f.stem}"] = sprite(im, size * 2 if wide else size, size, colours)
    for f in sorted(root.glob("src/assets/boards/*.webp")):
        index["board"][f.stem] = sprite(Image.open(f), 64, 64, 32)

def save():
    out.write_text(
        "// Made by scripts/bake-share-glyphs.py. Don't edit by hand.\n/* eslint-disable */\n"
        f"export const INDEX: any = {json.dumps(index, ensure_ascii=False, separators=(',', ':'))};\n"
        f'export const BLOB = "{base64.b64encode(blob).decode()}";\n', encoding="utf-8")
    print(len(index["emoji"]), "emoji,", len(index["art"]), "looks,", out.stat().st_size // 1024, "KB")

if sys.argv[1:] == ["--art"]:
    was = out.read_text(encoding="utf-8")
    index = json.loads(re.search(r"INDEX: any = (.*);\n", was)[1])
    old = base64.b64decode(re.search(r'BLOB = "(.*)"', was)[1])
    del index["art"], index["board"]

    def move(node):
        """Keep everything else as it is: the last two numbers say where its bytes are."""
        for key, v in node.items():
            if isinstance(v, dict): move(v)
            elif isinstance(v, list) and len(v) > 1 and not key.endswith("Line"):
                at, size = v[-2:]
                v[-2:] = [len(blob), size]; blob.extend(old[at:at + size])
    keep = {k: index.pop(k) for k in [*index] if k.endswith("Line")}
    move(index); index.update(keep)
    art(); save(); sys.exit()

from fontTools.ttLib import TTFont
title_ttf, body_ttf, emoji_ttf, chess_ttf = sys.argv[1:5]

def fit(mask: Image.Image, scale=None):
    """Centre a mask in the BOX square."""
    box = mask.getbbox()
    if not box: return None
    mask = mask.crop(box)
    k = scale or (BOX - 2) / max(mask.size)
    mask = mask.resize((max(1, round(mask.width * k)), max(1, round(mask.height * k))), Image.LANCZOS)
    out = Image.new("L", (BOX, BOX))
    out.paste(mask, ((BOX - mask.width) // 2, (BOX - mask.height) // 2))
    # 8 levels are plenty for an edge and pack much smaller.
    return out.point(lambda v: min(255, round(v / 255 * 7) * 255 // 7))

# Chess symbols share one scale, so a pawn stays smaller than a king.
big = ImageFont.truetype(chess_ttf, 400)
chess = {}
for ch in "♚♛♜♝♞♟":
    im = Image.new("L", (600, 600)); ImageDraw.Draw(im).text((60, 60), ch, font=big, fill=255); chess[ch] = im
tallest = max(max(im.crop(im.getbbox()).size) for im in chess.values())
for ch, im in chess.items():
    index["piece"][ch] = put(fit(im, (BOX - 6) / tallest).tobytes())

emoji = ImageFont.truetype(emoji_ttf, 109)
index["emoji"] = {}
for cp in sorted(TTFont(emoji_ttf).getBestCmap()):
    if cp < 0x2190 or 0x1F1E6 <= cp <= 0x1F1FF or 0x1F3FB <= cp <= 0x1F3FF or cp in (0xFE0F, 0x200D) or cp >= 0xE0000 or 0x1F500 <= cp <= 0x1F567 or 0x1F6B9 <= cp <= 0x1F6C5:
        continue
    im = Image.new("RGBA", (160, 160)); ImageDraw.Draw(im).text((8, 8), chr(cp), font=emoji, embedded_color=True)
    if im.getbbox(): index["emoji"][chr(cp)] = sprite(im, 60, 60, 12)

art()

def letters(path, size, key):
    font = ImageFont.truetype(path, size)
    cmap = TTFont(path).getBestCmap()
    asc, desc = font.getmetrics()
    index[key + "Line"] = [asc, desc]
    for cp in [*range(32, 127), *range(0xA1, 0x100), 0x2019, 0x2018, 0x201C, 0x201D, 0x2026, 0x2013, 0xD7]:
        if cp not in cmap: continue
        ch = chr(cp); adv = font.getlength(ch)
        l, t, r, b = font.getbbox(ch)
        if r <= l or b <= t:
            index[key][ch] = [round(adv, 1)]; continue
        im = Image.new("L", (r - l, b - t)); ImageDraw.Draw(im).text((-l, -t), ch, font=font, fill=255)
        index[key][ch] = [round(adv, 1), l, t, r - l, b - t, *put(im.tobytes())]
letters(title_ttf, 64, "title")
letters(body_ttf, 30, "body")

icon = Image.open(root / "src/assets/app-icon.png").convert("RGBA")
corner = Image.new("L", icon.size)
ImageDraw.Draw(corner).rounded_rectangle([0, 0, icon.width - 1, icon.height - 1], icon.width // 5, fill=255)
icon.putalpha(corner)
index["logo"] = sprite(icon, 96, 96, 128)
index["juggernaut"] = sprite(Image.open(root / "src/assets/juggernaut-top.webp"), 224, 224, 32)

save()
