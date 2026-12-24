#!/usr/bin/env python3
"""
Deterministic Social Card Updater for nousgent.ai & ia.nousgent.ai.
Updates raster social sharing & brand cards to daether.to .aeth crystals & $AETH royalties:
  - public/og-image.png
  - public/og-image.jpg (< 145 KB 4:4:4 JPEG)
  - public/brand/og-design-1-solar-xray.jpg
  - public/brand/og-design-3-bipartite-heraldic.jpg
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
BRAND_DIR = PUBLIC_DIR / "brand"

SUBTITLE_FONT_CANDIDATES = [
    ("/System/Library/Fonts/Avenir Next.ttc", 5),  # Medium
    ("/System/Library/Fonts/Avenir Next.ttc", 0),
    ("/System/Library/Fonts/SFNS.ttf", 0),
    ("/System/Library/Fonts/HelveticaNeue.ttc", 0),
]

MONO_FONT_CANDIDATES = [
    "/System/Library/Fonts/SFNSMono.ttf",
    "/Users/dcarrith/Library/Fonts/JetBrainsMonoNLNerdFont-Regular.ttf",
    "/System/Library/Fonts/Menlo.ttc",
]


def load_subtitle_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for fp, idx in SUBTITLE_FONT_CANDIDATES:
        if Path(fp).exists():
            try:
                return ImageFont.truetype(fp, size=size, index=idx)
            except Exception:
                continue
    return ImageFont.load_default()


def load_mono_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for fp in MONO_FONT_CANDIDATES:
        if Path(fp).exists():
            return ImageFont.truetype(fp, size=size)
    return ImageFont.load_default()


def save_jpeg_444(img: Image.Image, target: Path, max_bytes: int = 145_000) -> None:
    for quality in (92, 88, 84, 80, 76):
        img.save(target, format="JPEG", quality=quality, optimize=True, subsampling=0)
        if target.stat().st_size <= max_bytes:
            return
    img.save(target, format="JPEG", quality=72, optimize=True, subsampling=0)


def update_solar_xray_card(source_path: Path) -> Image.Image:
    img = Image.open(source_path).convert("RGB")
    draw = ImageDraw.Draw(img)

    # Sample exact flat background (#140c09 / #120d0a dark obsidian-espresso) on the right panel
    bg = img.getpixel((565, 302))
    subtitle_fill = (199, 178, 163)
    pill_text_fill = (200, 138, 88)

    # 1. Clear legacy 2-line subtitle cleanly inside right panel (frame right border is at x=1179)
    draw.rectangle([568, 302, 1170, 374], fill=bg)

    f_sub = load_subtitle_font(20)
    line1 = "Community Second Brains compound daether.to .aeth crystals"
    line2 = "with 24/7 autonomous self-improvement on Chia."
    assert 572 + draw.textlength(line1, font=f_sub) <= 1168, "Line 1 exceeds right frame margin"
    assert 572 + draw.textlength(line2, font=f_sub) <= 1168, "Line 2 exceeds right frame margin"

    draw.text((572, 307), line1, fill=subtitle_fill, font=f_sub)
    draw.text((572, 341), line2, fill=subtitle_fill, font=f_sub)

    # 2. Clear interior of bottom-left amber pill [572, 462, 728, 493] while preserving rounded border
    pill_bg = img.getpixel((584, 467))
    draw.rectangle([580, 467, 720, 488], fill=pill_bg)

    f_pill = load_mono_font(13)
    pill_label = "$AETH ROYALTIES"
    tw = draw.textlength(pill_label, font=f_pill)
    pill_x = round(572 + (156 - tw) / 2)
    draw.text((pill_x, 470), pill_label, fill=pill_text_fill, font=f_pill)

    return img


def update_bipartite_heraldic_card(source_path: Path) -> Image.Image:
    img = Image.open(source_path).convert("RGB")
    draw = ImageDraw.Draw(img)

    bg = img.getpixel((565, 302))
    subtitle_fill = (204, 188, 178)

    # Clear legacy 2-line subtitle cleanly inside right panel (frame right border is at x=1179)
    draw.rectangle([564, 305, 1170, 378], fill=bg)

    f_sub = load_subtitle_font(20)
    line1 = "Community Second Brains supply daether.to .aeth crystals."
    line2 = "Autonomous self-play compounds capability under CHIP-0043."
    assert 568 + draw.textlength(line1, font=f_sub) <= 1168, "Design 3 Line 1 exceeds margin"
    assert 568 + draw.textlength(line2, font=f_sub) <= 1168, "Design 3 Line 2 exceeds margin"

    draw.text((568, 310), line1, fill=subtitle_fill, font=f_sub)
    draw.text((568, 346), line2, fill=subtitle_fill, font=f_sub)

    return img


def main() -> None:
    # Use lossless og-image.png as master source for og-image.png, og-image.jpg, and og-design-1-solar-xray.jpg
    solar = update_solar_xray_card(PUBLIC_DIR / "og-image.png")
    solar.save(PUBLIC_DIR / "og-image.png", format="PNG", optimize=True)
    save_jpeg_444(solar, PUBLIC_DIR / "og-image.jpg")
    save_jpeg_444(solar, BRAND_DIR / "og-design-1-solar-xray.jpg")

    heraldic = update_bipartite_heraldic_card(BRAND_DIR / "og-design-3-bipartite-heraldic.jpg")
    save_jpeg_444(heraldic, BRAND_DIR / "og-design-3-bipartite-heraldic.jpg")

    print("✓ Updated og-image.{png,jpg}, brand/og-design-1-solar-xray.jpg, and brand/og-design-3-bipartite-heraldic.jpg")


if __name__ == "__main__":
    main()
