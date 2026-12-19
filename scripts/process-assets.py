#!/usr/bin/env python3
"""
v0.5 以降の AI 生成アセット向け自動後処理スクリプト。
単色背景（マゼンタ/グリーン/白など角ピクセル基準）を自動透過し、指定サイズへリサイズして出力する。
"""
import argparse
from pathlib import Path

try:
    from PIL import Image
except ImportError as exc:
    raise SystemExit("Pillow is required: pip install pillow") from exc


def remove_solid_bg(img: Image.Image, tolerance: int = 38) -> Image.Image:
    rgba = img.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size
    bg_r, bg_g, bg_b, _ = px[0, 0]

    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if (
                abs(r - bg_r) <= tolerance
                and abs(g - bg_g) <= tolerance
                and abs(b - bg_b) <= tolerance
            ):
                px[x, y] = (r, g, b, 0)
    return rgba


def main() -> None:
    parser = argparse.ArgumentParser(description="Auto-process generated game assets")
    parser.add_argument("input", type=Path, help="Input PNG/JPG path")
    parser.add_argument("output", type=Path, help="Output WebP/PNG path")
    parser.add_argument("--size", type=int, default=256, help="Square output size")
    parser.add_argument("--tolerance", type=int, default=38, help="Background color tolerance")
    parser.add_argument("--keep-bg", action="store_true", help="Skip background transparency removal")
    args = parser.parse_args()

    img = Image.open(args.input)
    if not args.keep_bg:
        img = remove_solid_bg(img, tolerance=args.tolerance)
    img.thumbnail((args.size, args.size), Image.Resampling.LANCZOS)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    img.save(args.output)
    print(f"Processed {args.input} -> {args.output} ({img.size})")


if __name__ == "__main__":
    main()
