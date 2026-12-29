#!/usr/bin/env python3
"""Generate public/og.png + PWA icons with Pillow only — no new JS deps.

Draws the Stoop mark (Windowlight geometry, same shapes/colors as
public/favicon.svg and BrandMark.jsx, no face) on the ink band with the
window-grid texture. Wordmark in Archivo 800, body in Inter, fetched
from Google Fonts into .brand-scratch/ when available; falls back to
DejaVu Sans offline (note it in the commit if that happens).
    python3 scripts/make-og.py
"""
import re
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SCRATCH = ROOT / ".brand-scratch"
INK = (0x17, 0x26, 0x3F)
CANVAS = (0xF2, 0xF4, 0xEE)
WINDOWLIGHT = (0xFF, 0xCE, 0x1F)
WINDOWLIGHT_EDGE = (0xD9, 0xA8, 0x00)
PAPER = (0xFF, 0xFF, 0xFF)


def fetch_fonts():
    """Archivo 800 + Inter 400 TTFs from Google Fonts; None if offline."""
    SCRATCH.mkdir(exist_ok=True)
    out = {}
    for family, weight, name in [("Archivo", 800, "Archivo-800.ttf"), ("Inter", 400, "Inter-400.ttf")]:
        path = SCRATCH / name
        if not path.exists():
            try:
                req = urllib.request.Request(
                    f"https://fonts.googleapis.com/css2?family={family}:wght@{weight}&display=swap",
                    headers={"User-Agent": "Mozilla/5.0"},
                )
                css = urllib.request.urlopen(req, timeout=15).read().decode()
                url = re.search(r"https://[^)]+\.ttf", css).group(0)
                urllib.request.urlretrieve(url, path)
            except Exception as e:  # offline: caller falls back to DejaVu
                print(f"font fetch failed for {family}: {e}")
                return None
        out[family] = path
    return out


FONTS = fetch_fonts()


def font(size, display=True):
    if FONTS:
        return ImageFont.truetype(str(FONTS["Archivo" if display else "Inter"]), size)
    name = "DejaVuSans-Bold.ttf" if display else "DejaVuSans.ttf"
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{name}", size)


def draw_mark(d, ox, oy, s):
    """Stoop mark in a 64x64 box at (ox, oy), scale s. Same geometry as
    BrandMark.jsx (refined Dec 29 2026): windowlight tile r12, ink
    facade x14-50 y8-46 top r5, lit window 9x11 at (36,15), canvas
    arch x26-38 y31-46, steps x11-53 / x8-56."""
    def box(x, y, w, h):
        return [round(ox + x * s), round(oy + y * s), round(ox + (x + w) * s), round(oy + (y + h) * s)]
    d.rounded_rectangle(box(0, 0, 64, 64), radius=int(12 * s), fill=WINDOWLIGHT)
    # facade: rounded top, square bottom (overdraw the bottom corners)
    d.rounded_rectangle(box(14, 8, 36, 38), radius=int(5 * s), fill=INK)
    d.rectangle(box(14, 40, 36, 6), fill=INK)
    d.rounded_rectangle(box(36, 15, 9, 11), radius=max(1, int(2.5 * s)), fill=WINDOWLIGHT)
    # arch door: semicircle top + rect
    d.pieslice(box(26, 31, 12, 12), start=180, end=360, fill=CANVAS)
    d.rectangle(box(26, 37, 12, 9), fill=CANVAS)
    d.rounded_rectangle(box(11, 46, 42, 4), radius=max(1, int(1.9 * s)), fill=INK)
    d.rounded_rectangle(box(8, 52, 48, 4), radius=max(1, int(1.9 * s)), fill=INK)


# --- OG image: ink band, window grid, mark, wordmark, one honest line ---
W, H = 1200, 630
img = Image.new("RGB", (W, H), INK)
d = ImageDraw.Draw(img, "RGBA")
for gy in range(24, H, 48):
    for gx in range(24, W, 48):
        d.rounded_rectangle([gx, gy, gx + 12, gy + 12], radius=4, fill=(255, 255, 255, 20))
d.rounded_rectangle([24 + 48 * 21, 24 + 48 * 2, 36 + 48 * 21, 36 + 48 * 2], radius=4, fill=WINDOWLIGHT)
draw_mark(d, 96, 150, 5.2)
TX = 500
d.text((TX, 150), "NYC Rent Hub", font=font(76), fill=PAPER)
lines = ["One lit window, one clear next step.", "Check a building, a broker fee, a rent", "freeze, a renewal — in 41 languages."]
y = 262
for line in lines:
    d.text((TX, y), line, font=font(37, display=False), fill=CANVAS)
    y += 54
pill = "No login · Nothing stored"
pw = d.textlength(pill, font=font(31)) + 64
d.rounded_rectangle([TX, y + 30, TX + pw, y + 104], radius=37, fill=WINDOWLIGHT_EDGE)
d.rounded_rectangle([TX, y + 24, TX + pw, y + 98], radius=37, fill=WINDOWLIGHT)
d.text((TX + 32, y + 40), pill, font=font(31), fill=INK)
out = ROOT / "public" / "og.png"
img.save(out, optimize=True)
print(out, img.size, out.stat().st_size, "bytes", "Archivo" if FONTS else "DejaVu fallback")

# --- PWA / touch icons: same mark, maskable gets safe-zone padding ---
for name, size, pad_frac in [("icon-192.png", 192, 0), ("icon-512.png", 512, 0),
                             ("icon-maskable-512.png", 512, 0.1), ("apple-touch-icon.png", 180, 0)]:
    icon = Image.new("RGB", (size, size), WINDOWLIGHT)
    dd = ImageDraw.Draw(icon)
    pad = int(size * pad_frac)
    draw_mark(dd, pad, pad, (size - 2 * pad) / 64)
    p = ROOT / "public" / name
    icon.save(p, optimize=True)
    print(p, icon.size, p.stat().st_size, "bytes")
