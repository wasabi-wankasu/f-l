/**
 * アセット抽象化マニフェスト。
 * v0.1〜v0.4 は src が null のままシンプル図形／絵文字で描画し、
 * v0.5 で AI 生成画像（public/assets/*.webp 等）を配置して src を指定するだけで差し替え可能にする。
 */
export type AssetId =
  | 'hero_idle'
  | 'enemy_mob'
  | 'enemy_boss'
  | 'lamp_idle'
  | 'bg_forest';

export interface AssetEntry {
  id: AssetId;
  src: string | null;
  fallbackGlyph: string;
  accentColor: string;
}

export const ASSET_MANIFEST: Record<AssetId, AssetEntry> = {
  hero_idle: {
    id: 'hero_idle',
    src: null,
    fallbackGlyph: '🍄',
    accentColor: '#38bdf8',
  },
  enemy_mob: {
    id: 'enemy_mob',
    src: null,
    fallbackGlyph: '👾',
    accentColor: '#fb7185',
  },
  enemy_boss: {
    id: 'enemy_boss',
    src: null,
    fallbackGlyph: '👹',
    accentColor: '#f59e0b',
  },
  lamp_idle: {
    id: 'lamp_idle',
    src: null,
    fallbackGlyph: '🪔',
    accentColor: '#facc15',
  },
  bg_forest: {
    id: 'bg_forest',
    src: null,
    fallbackGlyph: '',
    accentColor: '#0f172a',
  },
};

const imageCache = new Map<AssetId, HTMLImageElement | null>();

export function getLoadedAssetImage(id: AssetId): HTMLImageElement | null {
  const entry = ASSET_MANIFEST[id];
  if (!entry.src) return null;
  if (imageCache.has(id)) {
    const cached = imageCache.get(id) ?? null;
    return cached && cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  const img = new Image();
  img.src = entry.src;
  imageCache.set(id, img);
  return null;
}
