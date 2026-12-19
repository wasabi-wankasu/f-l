import type { JobBranch } from '../data/jobs';

export type AssetId =
  | 'bg_forest'
  | 'bg_boss'
  | 'hero_adventurer'
  | 'hero_warrior'
  | 'hero_archer'
  | 'hero_mage'
  | 'enemy_slime'
  | 'enemy_goblin'
  | 'enemy_boss'
  | 'lamp_magic'
  | 'pal_chick'
  | 'pal_fox'
  | 'pal_bear'
  | 'pal_dragon';

export interface AssetEntry {
  id: AssetId;
  src: string;
  fallbackGlyph: string;
  accentColor: string;
}

/**
 * 完全オフラインの相対パスアセットマニフェスト（Vite base:'./' & LiveContainer WKURLSchemeHandler 対応）。
 */
export const ASSET_MANIFEST: Record<AssetId, AssetEntry> = {
  bg_forest: {
    id: 'bg_forest',
    src: './assets/bg_forest.webp',
    fallbackGlyph: '',
    accentColor: '#1e3a5f',
  },
  bg_boss: {
    id: 'bg_boss',
    src: './assets/bg_boss.webp',
    fallbackGlyph: '',
    accentColor: '#3b1024',
  },
  hero_adventurer: {
    id: 'hero_adventurer',
    src: './assets/hero_adventurer.webp',
    fallbackGlyph: '🍄',
    accentColor: '#f59e0b',
  },
  hero_warrior: {
    id: 'hero_warrior',
    src: './assets/hero_warrior.webp',
    fallbackGlyph: '⚔️',
    accentColor: '#38bdf8',
  },
  hero_archer: {
    id: 'hero_archer',
    src: './assets/hero_archer.webp',
    fallbackGlyph: '🏹',
    accentColor: '#4ade80',
  },
  hero_mage: {
    id: 'hero_mage',
    src: './assets/hero_mage.webp',
    fallbackGlyph: '🪄',
    accentColor: '#c084fc',
  },
  enemy_slime: {
    id: 'enemy_slime',
    src: './assets/enemy_slime.webp',
    fallbackGlyph: '👾',
    accentColor: '#4ade80',
  },
  enemy_goblin: {
    id: 'enemy_goblin',
    src: './assets/enemy_goblin.webp',
    fallbackGlyph: '👺',
    accentColor: '#84cc16',
  },
  enemy_boss: {
    id: 'enemy_boss',
    src: './assets/enemy_boss.webp',
    fallbackGlyph: '👹',
    accentColor: '#ef4444',
  },
  lamp_magic: {
    id: 'lamp_magic',
    src: './assets/lamp_magic.webp',
    fallbackGlyph: '🪔',
    accentColor: '#facc15',
  },
  pal_chick: {
    id: 'pal_chick',
    src: './assets/pal_chick.webp',
    fallbackGlyph: '🐥',
    accentColor: '#fde047',
  },
  pal_fox: {
    id: 'pal_fox',
    src: './assets/pal_fox.webp',
    fallbackGlyph: '🦊',
    accentColor: '#bae6fd',
  },
  pal_bear: {
    id: 'pal_bear',
    src: './assets/pal_bear.webp',
    fallbackGlyph: '🐻',
    accentColor: '#f59e0b',
  },
  pal_dragon: {
    id: 'pal_dragon',
    src: './assets/pal_dragon.webp',
    fallbackGlyph: '🐉',
    accentColor: '#38bdf8',
  },
};

const imageCache = new Map<AssetId, HTMLImageElement>();

export function getHeroAssetId(branch: JobBranch): AssetId {
  switch (branch) {
    case 'warrior':
      return 'hero_warrior';
    case 'archer':
      return 'hero_archer';
    case 'mage':
      return 'hero_mage';
    default:
      return 'hero_adventurer';
  }
}

export function getEnemyAssetId(isBoss: boolean, stage: number): AssetId {
  if (isBoss) return 'enemy_boss';
  return stage % 2 === 1 ? 'enemy_slime' : 'enemy_goblin';
}

/**
 * 全16種の仲間を4系統の専用チビスプライト（鳥・獣・守護熊・星龍）へマッピング
 */
export function getCompanionAssetId(companionId: string): AssetId {
  switch (companionId) {
    case 'pal_chick':
    case 'pal_owl':
    case 'pal_bat':
    case 'pal_phoenix':
      return 'pal_chick';
    case 'pal_fox':
    case 'pal_wolf':
    case 'pal_cat':
    case 'pal_tiger':
      return 'pal_fox';
    case 'pal_snail':
    case 'pal_frog':
    case 'pal_boar':
    case 'pal_turtle':
    case 'pal_bear':
      return 'pal_bear';
    case 'pal_unicorn':
    case 'pal_star_dragon':
    case 'pal_celestial_deer':
      return 'pal_dragon';
    default:
      return 'pal_chick';
  }
}

export function preloadAssets(): void {
  if (typeof Image === 'undefined') return;
  for (const id of Object.keys(ASSET_MANIFEST) as AssetId[]) {
    if (imageCache.has(id)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = ASSET_MANIFEST[id].src;
    imageCache.set(id, img);
  }
}

export function getLoadedAssetImage(id: AssetId): HTMLImageElement | null {
  if (!imageCache.has(id)) {
    if (typeof Image === 'undefined') return null;
    const img = new Image();
    img.decoding = 'async';
    img.src = ASSET_MANIFEST[id].src;
    imageCache.set(id, img);
    return null;
  }
  const cached = imageCache.get(id);
  return cached && cached.complete && cached.naturalWidth > 0 ? cached : null;
}
