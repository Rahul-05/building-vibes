#!/usr/bin/env python3
"""Generate public/og.png (1200x630) with Pillow only — no new JS deps.

Draws the brand house mark (same shapes/colors as public/favicon.svg, no face)
on cream with the hub name and one honest line. Re-run after copy changes:
    python3 scripts/make-og.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
INK = (0x1D, 0x1A, 0x3A)
CREAM = (0xFF, 0xF6, 0xE9)
SUNNY = (0xFF, 0xD2, 0x3F)
BUBBLEGUM = (0xFF, 0x5C, 0xA8)
MINT = (0x6E, 0xE7, 0xB7)
PAPER = (0xFF, 0xFD, 0xF8)

W, H = 1200, 630
img = Image.new("RGB", (W, H), CREAM)
d = ImageDraw.Draw(img)

# Hard-shadow card, echoing .surface-hero (3px ink border, offset shadow).
d.rounded_rectangle([64, 72, W - 56, H - 56], radius=36, fill=INK)
d.rounded_rectangle([56, 56, W - 64, H - 72], radius=36, fill=PAPER, outline=INK, width=6)

# House mark, scaled from the 64x64 favicon geometry.
S, OX, OY = 5.2, 120, 150
def box(x, y, w, h):
    return [OX + x * S, OY + y * S, OX + (x + w) * S, OY + (y + h) * S]

# Roof: quadratic curve approximated with a polygon.
roof = [(OX + (11 + 42 * t) * S, OY + (22 - 28 * 2 * t * (1 - t) - 0) * S) for t in [i / 24 for i in range(25)]]
# favicon roof: M11 22 Q32 -6 53 22 — control point pulls apex to ~y=8.
roof = []
for i in range(25):
    t = i / 24
    x = (1 - t) ** 2 * 11 + 2 * (1 - t) * t * 32 + t ** 2 * 53
    y = (1 - t) ** 2 * 22 + 2 * (1 - t) * t * (-6) + t ** 2 * 22
    roof.append((OX + x * S, OY + y * S))
d.polygon(roof, fill=SUNNY)
d.line(roof + [roof[0]], fill=INK, width=14, joint="curve")
d.rounded_rectangle(box(13, 22, 38, 36), radius=int(12 * S), fill=BUBBLEGUM, outline=INK, width=14)
for wx in (19, 36):
    d.rounded_rectangle(box(wx, 30, 9, 9), radius=int(3 * S), fill=(255, 255, 255), outline=INK, width=11)
d.rounded_rectangle(box(27, 41, 10, 17), radius=int(5 * S), fill=MINT, outline=INK, width=11)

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
d.rounded_rectangle([TX, y + 18, TX + pw, y + 92], radius=37, fill=SUNNY, outline=INK, width=5)
d.text((TX + 32, y + 34), pill, font=font(32), fill=INK)

out = ROOT / "public" / "og.png"
img.save(out, optimize=True)
print(out, img.size, out.stat().st_size, "bytes")
