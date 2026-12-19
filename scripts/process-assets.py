#!/usr/bin/env python3
"""
AI生成ゲームアセット自動後処理スクリプト。
- スプライト用: 外周フラッドフィル(BFS)による単色マゼンタ背景除去 + 縁のピンクスピル抑制 + 余白自動トリミング + リサイズ + WebP最適化
- 背景用(--keep-bg): アスペクト維持リサイズ + WebP最適化
"""
import argparse
from collections import deque
from pathlib import Path

try:
    from PIL import Image
except ImportError as exc:
    raise SystemExit("Pillow is required: pip install pillow") from exc


def is_bg_pixel(r: int, g: int, b: int, bg_r: int, bg_g: int, bg_b: int, tol: int) -> bool:
    # マゼンタ系背景の広い判定（R高・B高・G低）も併用してアンチエイリアス境界を綺麗に抜く
    dist = abs(r - bg_r) + abs(g - bg_g) + abs(b - bg_b)
    if dist <= tol * 3:
        return True
    if bg_r > 200 and bg_b > 200 and bg_g < 80:
        if r > 155 and b > 145 and g < 110 and (r - g) > 75 and (b - g) > 65:
            return True
    return False


def flood_remove_bg(img: Image.Image, tolerance: int = 45) -> Image.Image:
    rgba = img.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size

    # 4隅の平均から背景色推定
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg_r = sum(c[0] for c in corners) // 4
    bg_g = sum(c[1] for c in corners) // 4
    bg_b = sum(c[2] for c in corners) // 4

    visited = bytearray(w * h)
    queue: deque[tuple[int, int]] = deque()

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, _ = px[x, y]
        if is_bg_pixel(r, g, b, bg_r, bg_g, bg_b, tolerance):
            visited[idx] = 1
            queue.append((x, y))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while queue:
        cx, cy = queue.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, _ = px[nx, ny]
                    if is_bg_pixel(r, g, b, bg_r, bg_g, bg_b, tolerance):
                        visited[idx] = 1
                        queue.append((nx, ny))

    # ランプ取っ手や弓の弦の内側など、閉じた純粋マゼンタ穴も追加透過
    if bg_r > 200 and bg_b > 200 and bg_g < 80:
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a > 0 and r > 195 and b > 185 and g < 85 and (r - g) > 110 and (b - g) > 100:
                    px[x, y] = (0, 0, 0, 0)

    # 透過境界1pxのマゼンタスピル（フリンジ）を軽減
    for _pass in range(2):
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                touches_transparent = (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                )
                if touches_transparent and r > g + 35 and b > g + 30:
                    if r > 170 and b > 160 and g < 120:
                        px[x, y] = (0, 0, 0, 0)
                    else:
                        new_r = min(r, g + 20)
                        new_b = min(b, g + 20)
                        px[x, y] = (new_r, g, new_b, int(a * 0.5))

    # 余白トリミング（わずかなパディングを残す）
    bbox = rgba.getbbox()
    if bbox:
        pad = 4
        x0 = max(0, bbox[0] - pad)
        y0 = max(0, bbox[1] - pad)
        x1 = min(w, bbox[2] + pad)
        y1 = min(h, bbox[3] + pad)
        rgba = rgba.crop((x0, y0, x1, y1))

    return rgba


def main() -> None:
    parser = argparse.ArgumentParser(description="Auto-process generated game assets")
    parser.add_argument("input", type=Path, help="Input PNG/JPG path")
    parser.add_argument("output", type=Path, help="Output WebP/PNG path")
    parser.add_argument("--size", type=int, default=256, help="Max width/height in pixels")
    parser.add_argument("--tolerance", type=int, default=48, help="Background color tolerance")
    parser.add_argument("--keep-bg", action="store_true", help="Skip background transparency removal")
    parser.add_argument("--quality", type=int, default=86, help="WebP quality (1..100)")
    args = parser.parse_args()

    img = Image.open(args.input)
    if not args.keep_bg:
        img = flood_remove_bg(img, tolerance=args.tolerance)
    else:
        img = img.convert("RGB")
    img.thumbnail((args.size, args.size), Image.Resampling.LANCZOS)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    if args.output.suffix.lower() == ".webp":
        img.save(args.output, format="WEBP", quality=args.quality, method=6)
    else:
        img.save(args.output)
    print(f"Processed {args.input} -> {args.output} ({img.size})")


if __name__ == "__main__":
    main()
