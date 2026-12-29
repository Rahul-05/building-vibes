#!/usr/bin/env python3
"""Generate public/og.png (1200x630) with Pillow only — no new JS deps.

Draws the skyline brand mark (same shapes/colors as public/favicon.svg, no face)
on cream with the hub name and one honest line. Re-run after copy changes:
    python3 scripts/make-og.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
INK = (0x26, 0x32, 0x4B)
CREAM = (0xEF, 0xF6, 0xEC)
SUNNY = (0xFF, 0xC8, 0x00)
BUBBLEGUM = (0xFF, 0x86, 0xD0)
MINT = (0x8F, 0xDC, 0x5A)
PAPER = (0xFF, 0xFF, 0xFF)
SKY_DEEP = (0x14, 0x79, 0xC9)

W, H = 1200, 630
img = Image.new("RGB", (W, H), CREAM)
d = ImageDraw.Draw(img)

# White card with soft ledge, echoing .surface-hero.
d.rounded_rectangle([56, 64, W - 64, H - 48], radius=36, fill=(0xD8, 0xE2, 0xD2))
d.rounded_rectangle([56, 56, W - 64, H - 56], radius=36, fill=PAPER)

# Skyline mark, scaled from the 64x64 favicon geometry.
S, OX, OY = 5.2, 110, 140
def box(x, y, w, h):
    return [OX + x * S, OY + y * S, OX + (x + w) * S, OY + (y + h) * S]

d.ellipse(box(41.5, 7.5, 13, 13), fill=SUNNY)
d.rounded_rectangle(box(9, 26, 17, 24), radius=int(6 * S), fill=BUBBLEGUM)
d.rounded_rectangle(box(38, 30, 17, 20), radius=int(6 * S), fill=MINT)
d.rounded_rectangle(box(22, 9, 20, 41), radius=int(7 * S), fill=SKY_DEEP)
for wx, wy, c in [(27, 15, SUNNY), (33.5, 15, PAPER), (27, 23, PAPER), (33.5, 23, SUNNY), (13, 34, PAPER), (46, 38, PAPER)]:
    d.rounded_rectangle(box(wx, wy, 4.5, 4.5), radius=int(1.6 * S), fill=c)
d.rounded_rectangle(box(28.5, 37.5, 7, 12.5), radius=int(3.5 * S), fill=CREAM)
# Stoop steps under the buildings.
d.rounded_rectangle(box(14, 50, 36, 3.5), radius=int(1.75 * S), fill=(0x5A, 0x66, 0x7D))
d.rounded_rectangle(box(10, 54.5, 44, 3.5), radius=int(1.75 * S), fill=(0x9A, 0xA5, 0xB5))

def font(size, bold=True):
    name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{name}", size)

TX = 470
d.text((TX, 150), "NYC Rent Hub", font=font(78), fill=INK)
lines = [
    "Check a building, a broker fee,",
    "a rent freeze, a renewal,",
    "a deposit — in 41 languages.",
]
y = 272
for line in lines:
    d.text((TX, y), line, font=font(39, bold=False), fill=INK)
    y += 56
pill = "No login · Nothing stored"
pw = d.textlength(pill, font=font(32)) + 64
d.rounded_rectangle([TX, y + 24, TX + pw, y + 98], radius=37, fill=(0xD9, 0xA4, 0x00))
d.rounded_rectangle([TX, y + 18, TX + pw, y + 92], radius=37, fill=SUNNY)
d.text((TX + 32, y + 34), pill, font=font(32), fill=INK)

out = ROOT / "public" / "og.png"
img.save(out, optimize=True)
print(out, img.size, out.stat().st_size, "bytes")
