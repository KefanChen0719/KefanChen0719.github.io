"""Regenerates the site icons and the share-preview image.

    python3 _src/michelin/assets.py

Needs Pillow, plus a serif and a sans font (paths below). Run it when the look changes;
the preview image shows the shape of the year chart but no numbers, so it rarely needs redoing.
Writes: favicon.svg, favicon.png, favicon.ico, apple-touch-icon.png (site root) and michelin/og.png.
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SERIF = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc"
SANS = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"
S = {1: "#8FA8EE", 2: "#4466D6", 3: "#172A80"}
INK, INK2, LINE, WHITE = "#111B3D", "#56617D", "#DAE0EB", "#FFFFFF"

# ---- icon: three stacked blocks, light to dark, like one column of the year chart ----
(ROOT / "favicon.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">'
    '<rect width="32" height="32" rx="7" fill="#fff"/>'
    f'<rect x="9" y="5" width="14" height="5" rx="1.5" fill="{S[1]}"/>'
    f'<rect x="9" y="11.5" width="14" height="7" rx="1.5" fill="{S[2]}"/>'
    f'<rect x="9" y="20" width="14" height="7.5" rx="1.5" fill="{S[3]}"/></svg>\n')

def icon(size, pad_bg=True):
    k = size / 32 * 4  # draw at 4x, then downsample
    im = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=7 * k, fill=WHITE)
    for y, h, c in [(5, 5, S[1]), (11.5, 7, S[2]), (20, 7.5, S[3])]:
        d.rounded_rectangle([9 * k, y * k, 23 * k, (y + h) * k], radius=1.5 * k, fill=c)
    return im.resize((size, size), Image.LANCZOS)

icon(32).save(ROOT / "favicon.png")
icon(180).save(ROOT / "apple-touch-icon.png")
icon(48).save(ROOT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

# ---- share preview, 1200 x 630 ----
data = json.loads((HERE / "data.json").read_text(encoding="utf8"))["restaurants"]
W, H = 1200, 630
im = Image.new("RGB", (W, H), WHITE)
d = ImageDraw.Draw(im)
d.text((80, 84), "My Michelin Stars", font=ImageFont.truetype(SERIF, 92), fill=INK)
d.text((84, 214), "Kefan Chen", font=ImageFont.truetype(SANS, 34), fill=INK2)
years = sorted({r["year"] for r in data if r["year"]})
lo, hi = years[0], years[-1]
cols = hi - lo + 1
x0, x1, base, unit, bw = 80, W - 80, H - 96, 8.2, 44
slot = (x1 - x0) / cols
d.line([x0, base + 1, x1, base + 1], fill=LINE, width=2)
small = ImageFont.truetype(SANS, 22)
for i, y in enumerate(range(lo, hi + 1)):
    cx = x0 + slot * (i + 0.5)
    top = base
    for r in sorted((r for r in data if r["year"] == y), key=lambda r: (-r["stars"], r["name"])):
        h = r["stars"] * unit
        d.rounded_rectangle([cx - bw / 2, top - h + 3, cx + bw / 2, top], radius=3, fill=S[r["stars"]])
        top -= h
    label = str(y)
    d.text((cx - d.textlength(label, font=small) / 2, base + 16), label, font=small, fill=INK2)
(ROOT / "michelin").mkdir(exist_ok=True)
im.save(ROOT / "michelin" / "og.png", optimize=True)
print("wrote icons and michelin/og.png")
