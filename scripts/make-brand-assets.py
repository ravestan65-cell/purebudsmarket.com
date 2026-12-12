#!/usr/bin/env python3
"""
Pure Buds Market — brand asset generator.

Cuts every logo, icon and social-share file the site needs out of ONE source
image, so the artwork has a single point of truth and none of the derived assets
are unexplained binaries in the repo.

    python3 scripts/make-brand-assets.py path/to/logo.png

Requires Pillow and ImageMagick (`magick`), plus network access the first run to
fetch the two brand typefaces from the Google Fonts CDN — the same files the
site loads at runtime, so the share card's type matches the site exactly.

WHAT IT PRODUCES
    public/media/logo.png                 full lockup, dark ink (light surfaces)
    public/media/logo-light.png           full lockup, white ink (dark surfaces)
    public/media/logo-compact.png         tagline dropped, dark ink
    public/media/logo-compact-light.png   tagline dropped, white ink
    public/media/logo-mark.png            the tile alone, 256²
    public/media/og.jpg / og.png          1200×630 social card
    public/favicon.ico                    16 / 32 / 48 multi-resolution
    public/favicon-16x16.png
    public/favicon-32x32.png
    public/apple-touch-icon.png           180², opaque, full-bleed
    public/icons/icon-192.png             PWA, purpose "any"
    public/icons/icon-512.png
    public/icons/icon-maskable-512.png    PWA, purpose "maskable"

THE FOUR NON-OBVIOUS DECISIONS
 1. The wordmark ink is only recoloured to the RIGHT of the tile. The tile is
    dark too, so whitening everything would turn it into a white square and
    swallow the leaf.
 2. The compact cut composes the tile and wordmark separately. Cropping the
    lockup at the tagline line clips the bottom off the full-height tile.
 3. Platform icons are FULL-BLEED and opaque. iOS and Android apply their own
    rounding, so artwork carrying the tile's own rounded corners renders as a
    rounded shape inside a rounded mask. The maskable variant additionally keeps
    the glyph inside a 40% safe zone, because Android may crop 20% per edge.
 4. Small favicons use a DILATED glyph. The leaf is an outline with ~6px strokes
    that fall below one device pixel at 16px; a plain downscale is mush.
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "public" / "media"
ICONS = ROOT / "public" / "icons"
PUBLIC = ROOT / "public"
FONT_CACHE = ROOT / "node_modules" / ".cache" / "brand-fonts"

# design tokens, mirrored from src/styles/global.css
LEAF_950 = (5, 22, 9)
LEAF_300 = (95, 200, 132)
LEAF_200 = (167, 229, 191)
SUN_400 = (251, 191, 52)
WHITE = (255, 255, 255)
GROUND = (8, 34, 15)      # the logo tile's own dark green
LEAF_INK = (134, 209, 120)  # the leaf stroke colour

FONT_CSS = (
    "https://fonts.googleapis.com/css2"
    "?family=Outfit:wght@700;800&family=Plus+Jakarta+Sans:wght@500;700&display=swap"
)


# --------------------------------------------------------------------- fonts
def fonts() -> dict[str, Path]:
    """Fetch the site's real typefaces, cached under node_modules/.cache."""
    FONT_CACHE.mkdir(parents=True, exist_ok=True)
    cached = sorted(FONT_CACHE.glob("*.ttf"))
    if not cached:
        req = urllib.request.Request(FONT_CSS, headers={"User-Agent": "Mozilla/5.0"})
        css = urllib.request.urlopen(req).read().decode()
        urls = sorted(set(re.findall(r"https://fonts\.gstatic\.com[^)]+", css)))
        if not urls:
            sys.exit("could not resolve font URLs from the Google Fonts CSS")
        for i, u in enumerate(urls):
            (FONT_CACHE / f"font{i}.ttf").write_bytes(urllib.request.urlopen(u).read())
        cached = sorted(FONT_CACHE.glob("*.ttf"))

    # match by the name table rather than by filename order, which is not stable
    found: dict[str, Path] = {}
    for p in cached:
        family, style = ImageFont.truetype(str(p), 20).getname()
        found[f"{family} {style}"] = p
    try:
        return {
            "display_xb": found["Outfit ExtraBold"],
            "display_b": found["Outfit Bold"],
            "text_med": found["Plus Jakarta Sans Medium"],
            "text_b": found["Plus Jakarta Sans Bold"],
        }
    except KeyError as e:
        sys.exit(f"missing font weight {e}; delete {FONT_CACHE} and re-run")


# ------------------------------------------------------------------- helpers
def png(img: Image.Image, path: Path, colors: int | None = 64) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)
    if colors:
        # flat-colour artwork palettises with no visible loss at a fraction of
        # the size — the lockups drop from ~80 kB to ~12 kB
        subprocess.run(
            ["magick", str(path), "-strip", "-colors", str(colors),
             "-define", "png:compression-level=9", str(path)],
            check=True,
        )
    print(f"  {path.relative_to(ROOT)!s:44} {img.width}x{img.height}"
          f"  {path.stat().st_size // 1024} kB")


def by_height(img: Image.Image, h: int) -> Image.Image:
    return img.resize((round(img.width * h / img.height), h), Image.LANCZOS)


# ---------------------------------------------------------------------- main
def main(src_path: str) -> None:
    src = Image.open(src_path).convert("RGB")

    # 1. key the flat white studio background out to alpha, then crop tight
    white = Image.new("RGB", src.size, (255, 255, 255))
    mask = ImageChops.difference(src, white).convert("L").point(lambda v: 255 if v > 10 else 0)
    lock = src.convert("RGBA")
    lock.putalpha(mask)
    lock = lock.crop(mask.getbbox())
    W, H = lock.size
    px = lock.load()

    # 2. locate the tile/wordmark boundary and the gap above the tagline
    tile_end = next(x for x in range(int(W * 0.18), int(W * 0.45))
                    if all(px[x, y][3] < 8 for y in range(H)))
    word_start = next(x for x in range(tile_end, W)
                      if any(px[x, y][3] > 8 for y in range(H)))
    natural_gap = word_start - tile_end

    empty = [all(px[x, y][3] < 8 for x in range(tile_end, W)) for y in range(H)]
    bands, y = [], 0
    while y < H:
        if empty[y]:
            s = y
            while y < H and empty[y]:
                y += 1
            bands.append((s, y))
        y += 1
    interior = [b for b in bands if b[0] > H * 0.5 and b[1] < H - 2]
    tagline_cut = interior[-1][0] + (interior[-1][1] - interior[-1][0]) // 2

    tile = lock.crop((0, 0, tile_end, H))
    tile = tile.crop(tile.getbbox())
    word = lock.crop((tile_end, 0, W, tagline_cut))
    word = word.crop(word.getbbox())

    def whiten(img: Image.Image, from_x: int) -> Image.Image:
        """Knock the wordmark ink out to white — only right of the tile."""
        out = img.copy()
        p = out.load()
        for yy in range(out.height):
            for xx in range(from_x, out.width):
                r, g, b, a = p[xx, yy]
                if a and r < 90 and g < 95 and b < 90:
                    p[xx, yy] = (255, 255, 255, a)
        return out

    # 3. lockups
    print("lockups")
    png(by_height(lock, 160), MEDIA / "logo.png")
    png(by_height(whiten(lock, tile_end), 160), MEDIA / "logo-light.png")

    h = max(tile.height, word.height)
    compact = Image.new("RGBA", (tile.width + natural_gap + word.width, h), (0, 0, 0, 0))
    compact.paste(tile, (0, (h - tile.height) // 2), tile)
    compact.paste(word, (tile.width + natural_gap, (h - word.height) // 2), word)
    png(by_height(compact, 96), MEDIA / "logo-compact.png")
    png(by_height(whiten(compact, tile.width), 96), MEDIA / "logo-compact-light.png")

    square = Image.new("RGBA", (max(tile.size),) * 2, (0, 0, 0, 0))
    square.paste(tile, ((square.width - tile.width) // 2,
                        (square.height - tile.height) // 2), tile)
    png(square.resize((256, 256), Image.LANCZOS), MEDIA / "logo-mark.png")

    # 4. the leaf glyph on its own, for the platform icons
    tp = tile.load()
    leaf = Image.new("RGBA", tile.size, (0, 0, 0, 0))
    lp = leaf.load()
    for yy in range(tile.height):
        for xx in range(tile.width):
            r, g, b, a = tp[xx, yy]
            if a > 8 and g > 110 and g > r + 40 and g > b + 40:
                lp[xx, yy] = (r, g, b, a)
    leaf = leaf.crop(leaf.getbbox())

    def full_bleed(size: int, pad: float, opaque: bool = True) -> Image.Image:
        canvas = Image.new("RGBA", (size, size),
                           (*GROUND, 255) if opaque else (0, 0, 0, 0))
        inner = round(size * (1 - pad * 2))
        g = by_height(leaf, inner)
        if g.width > inner:
            g = leaf.resize((inner, round(leaf.height * inner / leaf.width)), Image.LANCZOS)
        canvas.paste(g, ((size - g.width) // 2, (size - g.height) // 2), g)
        return canvas.convert("RGB") if opaque else canvas

    print("platform icons")
    png(full_bleed(180, 0.16), PUBLIC / "apple-touch-icon.png", colors=32)
    png(full_bleed(192, 0.16), ICONS / "icon-192.png", colors=32)
    png(full_bleed(512, 0.16), ICONS / "icon-512.png", colors=32)
    png(full_bleed(512, 0.28), ICONS / "icon-maskable-512.png", colors=32)

    # 5. small favicons — dilate first or the outline vanishes
    def small(size: int, dilate: int, pad: float = 0.13) -> Image.Image:
        a = leaf.split()[3]
        if dilate:
            a = a.filter(ImageFilter.MaxFilter(dilate))
        glyph = Image.new("RGBA", leaf.size, (*LEAF_INK, 0))
        glyph.putalpha(a)
        canvas = Image.new("RGB", (size, size), GROUND)
        g = by_height(glyph, round(size * (1 - pad * 2)))
        canvas.paste(g, ((size - g.width) // 2, (size - g.height) // 2), g)
        return canvas

    print("favicons")
    ico = {s: small(s, d) for s, d in {16: 15, 32: 9, 48: 7}.items()}
    png(ico[16], PUBLIC / "favicon-16x16.png", colors=32)
    png(ico[32], PUBLIC / "favicon-32x32.png", colors=32)
    ico[48].save(PUBLIC / "favicon.ico", format="ICO",
                 sizes=[(16, 16), (32, 32), (48, 48)],
                 append_images=[ico[16], ico[32]])
    print(f"  {'public/favicon.ico':44} 16/32/48"
          f"      {(PUBLIC / 'favicon.ico').stat().st_size // 1024} kB")

    # 6. the 1200×630 social card
    print("social card")
    f = fonts()
    CW, CH, PAD = 1200, 630, 72
    card = Image.new("RGB", (CW, CH), LEAF_950)

    bloom = Image.new("RGB", (CW, CH), LEAF_950)
    bd = ImageDraw.Draw(bloom)
    bd.ellipse([CW - 620, -300, CW + 260, 500], fill=(19, 94, 44))
    bd.ellipse([CW - 420, 120, CW + 400, 900], fill=(15, 69, 32))
    card = Image.blend(card, bloom.filter(ImageFilter.GaussianBlur(150)), 0.85)

    # The source leaf is only ~200px wide, so a 3.5× upscale shows every jagged
    # edge. Blurring afterwards turns that into the soft wash a watermark wants.
    wm = by_height(leaf, 700).filter(ImageFilter.GaussianBlur(2.2))
    tint = Image.new("RGBA", wm.size, (*LEAF_300, 0))
    tint.putalpha(wm.split()[3].point(lambda v: int(v * 0.17)))
    card.paste(tint, (CW - wm.width + 130, -40), tint)

    d = ImageDraw.Draw(card)

    def fit(text: str, path: Path, size: int, max_w: int, max_lines: int):
        while size > 34:
            font = ImageFont.truetype(str(path), size)
            words, lines, cur = text.split(), [], ""
            for w in words:
                t = f"{cur} {w}".strip()
                if d.textlength(t, font=font) <= max_w:
                    cur = t
                else:
                    if cur:
                        lines.append(cur)
                    cur = w
            if cur:
                lines.append(cur)
            if len(lines) <= max_lines:
                return font, lines
            size -= 2
        return font, lines

    y = PAD - 8
    mark = by_height(Image.open(MEDIA / "logo-light.png").convert("RGBA"), 58)
    card.paste(mark, (PAD, y), mark)
    y += mark.height + 44

    fh, lines = fit("Premium cannabis, delivered clean and compliant",
                    f["display_xb"], 70, 700, 3)
    for ln in lines:
        d.text((PAD, y), ln, font=fh, fill=WHITE)
        y += round(fh.size * 1.06)
    y += 22

    text_b = ImageFont.truetype(str(f["text_b"]), 21)
    text_med = ImageFont.truetype(str(f["text_med"]), 24)
    display_b = ImageFont.truetype(str(f["display_b"]), 26)

    pill = "SAVE 10% SITEWIDE"
    pw = d.textlength(pill, font=text_b) + 34
    d.rounded_rectangle([PAD, y, PAD + pw, y + 40], radius=20, fill=SUN_400)
    d.text((PAD + 17, y + 9), pill, font=text_b, fill=LEAF_950)
    y += 62

    d.text((PAD, y), "Every batch third-party lab tested · shipped discreetly nationwide",
           font=text_med, fill=LEAF_200)
    sub_bottom = y + 30

    fy = CH - PAD + 4
    rule_y = fy - 30
    assert rule_y > sub_bottom + 8, "footer rule would collide with the sub line"
    d.line([PAD, rule_y, CW - PAD, rule_y], fill=(58, 92, 70), width=1)
    d.text((PAD, fy - 8), "purebudsmarket.com", font=display_b, fill=LEAF_300)
    age = "21+ ONLY"
    aw = d.textlength(age, font=text_b) + 32
    d.rounded_rectangle([CW - PAD - aw, fy - 12, CW - PAD, fy + 26], radius=19,
                        outline=SUN_400, width=2)
    d.text((CW - PAD - aw + 16, fy - 3), age, font=text_b, fill=SUN_400)

    card.save(MEDIA / "og.jpg", quality=90, optimize=True, progressive=True)
    print(f"  {'public/media/og.jpg':44} {CW}x{CH}"
          f"  {(MEDIA / 'og.jpg').stat().st_size // 1024} kB")
    png(card, MEDIA / "og.png", colors=None)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(f"usage: python3 {Path(sys.argv[0]).name} path/to/logo.png")
    main(sys.argv[1])
