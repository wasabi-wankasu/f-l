export type EquipmentRarity =
  | 'N'
  | 'HN'
  | 'R'
  | 'HR'
  | 'SR'
  | 'SSR'
  | 'LR'
  | 'UR'
  | 'UR+'
  | 'EX'
  | 'EX+';

export type GachaRarity = 'N' | 'HN' | 'R' | 'HR' | 'SR' | 'SSR' | 'LR' | 'UR';

export const EQUIPMENT_RARITY_ORDER: readonly EquipmentRarity[] = [
  'N',
  'HN',
  'R',
  'HR',
  'SR',
  'SSR',
  'LR',
  'UR',
  'UR+',
  'EX',
  'EX+',
] as const;

export const GACHA_RARITY_ORDER: readonly GachaRarity[] = [
  'N',
  'HN',
  'R',
  'HR',
  'SR',
  'SSR',
  'LR',
  'UR',
] as const;

export interface RarityMeta {
  id: EquipmentRarity;
  label: string;
  color: string;
  bgColor: string;
  statMultiplier: number;
  sellExp: number;
  sellGold: number;
  subStatCount: number;
}

/**
 * 装備売却時の経験値・金貨は本家（キノコ伝説）公開テーブルに準拠。
 */
export const RARITY_META: Record<EquipmentRarity, RarityMeta> = {
  N: {
    id: 'N',
    label: 'N',
    color: '#cbd5e1',
    bgColor: '#334155',
    statMultiplier: 1.0,
    sellExp: 96,
    sellGold: 82,
    subStatCount: 0,
  },
  HN: {
    id: 'HN',
    label: 'HN',
    color: '#4ade80',
    bgColor: '#14532d',
    statMultiplier: 1.35,
    sellExp: 115,
    sellGold: 98,
    subStatCount: 1,
  },
  R: {
    id: 'R',
    label: 'R',
    color: '#60a5fa',
    bgColor: '#1e3a8a',
    statMultiplier: 1.85,
    sellExp: 138,
    sellGold: 118,
    subStatCount: 1,
  },
  HR: {
    id: 'HR',
    label: 'HR',
    color: '#c084fc',
    bgColor: '#581c87',
    statMultiplier: 2.55,
    sellExp: 166,
    sellGold: 142,
    subStatCount: 1,
  },
  SR: {
    id: 'SR',
    label: 'SR',
    color: '#fb923c',
    bgColor: '#7c2d12',
    statMultiplier: 3.55,
    sellExp: 200,
    sellGold: 171,
    subStatCount: 2,
  },
  SSR: {
    id: 'SSR',
    label: 'SSR',
    color: '#f87171',
    bgColor: '#7f1d1d',
    statMultiplier: 5.0,
    sellExp: 240,
    sellGold: 205,
    subStatCount: 2,
  },
  LR: {
    id: 'LR',
    label: 'LR',
    color: '#facc15',
    bgColor: '#713f12',
    statMultiplier: 7.2,
    sellExp: 288,
    sellGold: 247,
    subStatCount: 2,
  },
  UR: {
    id: 'UR',
    label: 'UR',
    color: '#f472b6',
    bgColor: '#831843',
    statMultiplier: 10.5,
    sellExp: 346,
    sellGold: 295,
    subStatCount: 2,
  },
  'UR+': {
    id: 'UR+',
    label: 'UR+',
    color: '#fb7185',
    bgColor: '#881337',
    statMultiplier: 15.2,
    sellExp: 413,
    sellGold: 353,
    subStatCount: 2,
  },
  EX: {
    id: 'EX',
    label: 'EX',
    color: '#22d3ee',
    bgColor: '#164e63',
    statMultiplier: 22.5,
    sellExp: 499,
    sellGold: 426,
    subStatCount: 2,
  },
  'EX+': {
    id: 'EX+',
    label: 'EX+',
    color: '#fde047',
    bgColor: '#4c1d95',
    statMultiplier: 33.0,
    sellExp: 599,
    sellGold: 512,
    subStatCount: 2,
  },
};

export function rarityRank(rarity: EquipmentRarity): number {
  return EQUIPMENT_RARITY_ORDER.indexOf(rarity);
}
