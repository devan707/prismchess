"""Bakes the shapes used in share pictures into src/lib/share-glyphs.server.ts.

The server that draws share pictures has no fonts and no browser, so the letters,
chess symbols and emoji shapes are drawn once here and packed into one file.

  pip install pillow fonttools brotli
  python scripts/bake-share-glyphs.py <cinzel-700.ttf> <inter-500.ttf> <NotoColorEmoji.ttf> <DejaVuSans.ttf>

Fonts: Cinzel, Inter and Noto Color Emoji (SIL Open Font License), DejaVu Sans
(free licence). Only their drawn shapes are stored.
"""
import base64, json, pathlib, sys, zlib
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

title_ttf, body_ttf, emoji_ttf, chess_ttf = sys.argv[1:5]
root = pathlib.Path(__file__).resolve().parent.parent
BOX = 72
blob, index = bytearray(), {"box": BOX, "piece": {}, "title": {}, "body": {}}

def put(raw: bytes):
    packed = zlib.compress(raw, 9)
    at = len(blob); blob.extend(packed)
    return [at, len(packed)]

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
for cp in sorted(TTFont(emoji_ttf).getBestCmap()):
    if cp < 0x2190 or 0x1F1E6 <= cp <= 0x1F1FF or 0x1F3FB <= cp <= 0x1F3FF or cp in (0xFE0F, 0x200D) or cp >= 0xE0000:
        continue
    ch = chr(cp)
    if ch in chess: continue
    im = Image.new("RGBA", (160, 160)); ImageDraw.Draw(im).text((8, 8), ch, font=emoji, embedded_color=True)
    if cp == 0x1F480:  # skull: keep the eyes open, like the Necromancer on the board
        px = im.load()
        for y in range(160):
            for x in range(160):
                r, g, b, a = px[x, y]
                if a and (r + g + b) < 300: px[x, y] = (0, 0, 0, 0)
    mask = fit(im.getchannel("A"))
    if mask: index["piece"][ch] = put(mask.tobytes())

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

def picture(path, size):
    im = Image.open(path).convert("RGBA"); im = im.crop(im.getbbox())
    if "app-icon" in str(path):  # round its corners, like on a phone
        corner = Image.new("L", im.size); ImageDraw.Draw(corner).rounded_rectangle([0, 0, im.width - 1, im.height - 1], im.width // 5, fill=255); im.putalpha(corner)
    im.thumbnail((size, size), Image.LANCZOS)
    out = Image.new("RGBA", (size, size)); out.paste(im, ((size - im.width) // 2, (size - im.height) // 2))
    return [size, size, *put(out.tobytes())]
index["juggernaut"] = picture(root / "src/assets/juggernaut-top.png", 224)
index["logo"] = picture(root / "src/assets/app-icon.png", 96)

out = root / "src/lib/share-glyphs.server.ts"
out.write_text(
    "// Made by scripts/bake-share-glyphs.py. Don't edit by hand.\n/* eslint-disable */\n"
    f"export const INDEX: any = {json.dumps(index, ensure_ascii=False, separators=(',', ':'))};\n"
    f'export const BLOB = "{base64.b64encode(blob).decode()}";\n', encoding="utf-8")
print(len(index["piece"]), "shapes,", out.stat().st_size // 1024, "KB")
