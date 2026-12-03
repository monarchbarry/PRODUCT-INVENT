#!/usr/bin/env python3
"""
Stock Studio — 100% Free ($0, Unlimited) Local PC Studio Background Cleaner
===========================================================================
Strips messy shelf/hand backgrounds from ALL photos in a Stock Studio ZIP
(or any folder of JPG/PNG images) completely offline on your PC, centers each
shoe/accessory on a crisp photo-box studio white background with a soft
natural shadow, and saves a WooCommerce-ready cleaned ZIP!

One-time setup (free open-source AI model, ~170 MB downloaded once):
  pip install "rembg[cpu]" pillow

Usage:
  python local_studio_cleaner.py stock-studio-2026-12-03.zip
  python local_studio_cleaner.py path/to/photos_folder

Options:
  --size 1600          Output canvas size (default: 1600 -> 1600x1200 4:3, or --square for 1600x1600)
  --square             Output 1:1 square WooCommerce catalog images (recommended for grid uniformity)
  --bg "#FFFFFF"       Studio background hex color (default: #FFFFFF pure white; try #F5F4F0 for boutique ivory)
  --padding 0.10       Margin around product (0.10 = 10% breathing room)
  --no-shadow          Disable subtle contact drop shadow
  --model isnet-general-use   rembg model (default: isnet-general-use — sharp edges on shoes & accessories)
  --extract-photos     Also save cleaned photos to a folder next to the output ZIP for easy inspection
"""

import argparse
import io
import sys
import zipfile
from pathlib import Path

try:
    from PIL import Image, ImageFilter, ImageOps
    from rembg import new_session, remove
except ImportError:
    print("Missing free local AI packages. Install them once with:")
    print('  pip install "rembg[cpu]" pillow')
    sys.exit(1)


def parse_hex_color(hex_str: str) -> tuple[int, int, int]:
    h = hex_str.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def clean_photo_bytes(
    raw_bytes: bytes,
    session,
    canvas_w: int,
    canvas_h: int,
    bg_rgb: tuple[int, int, int],
    padding_ratio: float,
    add_shadow: bool,
    quality: int,
) -> bytes:
    src = Image.open(io.BytesIO(raw_bytes))
    src = ImageOps.exif_transpose(src).convert("RGB")

    # Remove background locally with rembg
    cutout = remove(src, session=session).convert("RGBA")

    # Trim transparent border cleanly around the product
    alpha = cutout.getchannel("A")
    bbox = alpha.getbbox()
    if bbox:
        cutout = cutout.crop(bbox)

    # Fit inside target canvas with neat padding
    max_w = max(1, int(canvas_w * (1.0 - 2.0 * padding_ratio)))
    max_h = max(1, int(canvas_h * (1.0 - 2.0 * padding_ratio)))
    scale = min(max_w / cutout.width, max_h / cutout.height)
    new_w = max(1, int(round(cutout.width * scale)))
    new_h = max(1, int(round(cutout.height * scale)))
    cutout = cutout.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (canvas_w, canvas_h), (*bg_rgb, 255))
    x = (canvas_w - new_w) // 2
    y = (canvas_h - new_h) // 2

    if add_shadow:
        # Soft ambient studio drop shadow beneath product
        sh_alpha = cutout.getchannel("A").point(lambda p: int(p * 0.22))
        shadow = Image.new("RGBA", cutout.size, (0, 0, 0, 0))
        shadow.putalpha(sh_alpha)
        shadow_layer = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        offset_y = max(4, int(canvas_h * 0.014))
        shadow_layer.paste(shadow, (x, min(canvas_h - new_h, y + offset_y)))
        blur_r = max(8, int(canvas_w * 0.018))
        shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=blur_r))
        canvas = Image.alpha_composite(canvas, shadow_layer)

    canvas.paste(cutout, (x, y), cutout)
    out = io.BytesIO()
    canvas.convert("RGB").save(out, format="JPEG", quality=quality, optimize=True)
    return out.getvalue()


def process_zip(in_path: Path, out_path: Path, session, args, bg_rgb, canvas_w, canvas_h):
    img_exts = {".jpg", ".jpeg", ".png", ".webp"}
    cleaned_count = 0
    preview_dir = out_path.with_name(out_path.stem + "_photos") if args.extract_photos else None

    with zipfile.ZipFile(in_path, "r") as zin, zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED) as zout:
        entries = zin.infolist()
        photo_entries = [zi for zi in entries if zi.filename.startswith("photos/") and not zi.is_dir() and Path(zi.filename).suffix.lower() in img_exts]
        total = len(photo_entries)
        print(f"Found {total} photo(s) inside {in_path.name} — cleaning locally ($0)...")

        idx = 0
        for zi in entries:
            data = zin.read(zi.filename)
            is_photo = zi.filename.startswith("photos/") and not zi.is_dir() and Path(zi.filename).suffix.lower() in img_exts
            if is_photo:
                idx += 1
                try:
                    cleaned = clean_photo_bytes(data, session, canvas_w, canvas_h, bg_rgb, args.padding, not args.no_shadow, args.quality)
                    zout.writestr(zi.filename, cleaned, compress_type=zipfile.ZIP_STORED)
                    if preview_dir:
                        dest = preview_dir / zi.filename
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        dest.write_bytes(cleaned)
                    cleaned_count += 1
                    print(f"  [{idx}/{total}] ✓ {zi.filename}")
                except Exception as exc:
                    print(f"  [{idx}/{total}] ✗ {zi.filename} (kept original): {exc}")
                    zout.writestr(zi.filename, data, compress_type=zipfile.ZIP_STORED)
            else:
                zout.writestr(zi.filename, data)

    print(f"\nDone! Cleaned {cleaned_count} photo(s) at $0 cost.")
    print(f"Saved cleaned ZIP: {out_path}")
    if preview_dir:
        print(f"Preview folder:    {preview_dir}")


def process_folder(in_dir: Path, out_dir: Path, session, args, bg_rgb, canvas_w, canvas_h):
    img_exts = {".jpg", ".jpeg", ".png", ".webp"}
    files = [p for p in in_dir.rglob("*") if p.is_file() and p.suffix.lower() in img_exts]
    print(f"Found {len(files)} image(s) in {in_dir} — cleaning locally ($0)...")
    for idx, fp in enumerate(files, 1):
        rel = fp.relative_to(in_dir)
        dest = (out_dir / rel).with_suffix(".jpg")
        dest.parent.mkdir(parents=True, exist_ok=True)
        try:
            cleaned = clean_photo_bytes(fp.read_bytes(), session, canvas_w, canvas_h, bg_rgb, args.padding, not args.no_shadow, args.quality)
            dest.write_bytes(cleaned)
            print(f"  [{idx}/{len(files)}] ✓ {rel}")
        except Exception as exc:
            print(f"  [{idx}/{len(files)}] ✗ {rel}: {exc}")
    print(f"\nDone! Cleaned images saved to: {out_dir}")


def main():
    ap = argparse.ArgumentParser(description="100% Free ($0) unlimited local PC studio white-background cleaner for Stock Studio ZIPs or folders.")
    ap.add_argument("input", help="Path to Stock Studio .zip file OR a folder of product photos")
    ap.add_argument("--size", type=int, default=1600, help="Long-edge canvas resolution in px (default: 1600)")
    ap.add_argument("--square", action="store_true", help="Output 1:1 square catalog photos instead of 4:3")
    ap.add_argument("--bg", default="#FFFFFF", help="Background hex color (default: #FFFFFF)")
    ap.add_argument("--padding", type=float, default=0.10, help="Padding ratio around product (default: 0.10)")
    ap.add_argument("--quality", type=int, default=88, help="JPEG quality 1-95 (default: 88)")
    ap.add_argument("--no-shadow", action="store_true", help="Disable subtle studio drop shadow")
    ap.add_argument("--model", default="isnet-general-use", help="rembg model (default: isnet-general-use)")
    ap.add_argument("--extract-photos", action="store_true", help="Also extract cleaned photos next to output ZIP")
    ap.add_argument("--out", help="Custom output ZIP or folder path")
    args = ap.parse_args()

    in_path = Path(args.input).resolve()
    if not in_path.exists():
        sys.exit(f"Not found: {in_path}")

    bg_rgb = parse_hex_color(args.bg)
    canvas_w = args.size
    canvas_h = args.size if args.square else int(round(args.size * 0.75))

    print(f"Loading local open-source AI cutout model '{args.model}' (first run downloads once, then 100% offline)...")
    session = new_session(args.model)

    if in_path.is_file() and in_path.suffix.lower() == ".zip":
        out_path = Path(args.out).resolve() if args.out else in_path.with_name(in_path.stem + "_clean.zip")
        process_zip(in_path, out_path, session, args, bg_rgb, canvas_w, canvas_h)
    elif in_path.is_dir():
        out_dir = Path(args.out).resolve() if args.out else in_path.with_name(in_path.name + "_clean")
        process_folder(in_path, out_dir, session, args, bg_rgb, canvas_w, canvas_h)
    else:
        sys.exit("Input must be a .zip file or a folder of images.")


if __name__ == "__main__":
    main()
