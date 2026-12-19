import type { SubStatType } from '../core/types';
import type { GachaRarity } from './rarities';

export interface CompanionDefinition {
  id: string;
  name: string;
  rarity: GachaRarity;
  icon: string;
  /** 攻撃間隔 (回/秒) */
  aspd: number;
  /** プレイヤーATKに対する係数 */
  atkRatio: number;
  /** 編成中のみ発動するビルド固有パッシブ */
  equipPassiveLabel: string;
  equipSubStatBonus?: Partial<Record<SubStatType, number>>;
  equipAspdBonus?: number;
  equipDamageReduction?: number;
  /** スキルCT短縮率 (例: 0.12 = 12%短縮) */
  equipSkillCdReduction?: number;
  /** 所持しているだけで常時加算される HP% (Lv1基準) */
  ownedHpPct: number;
}

/**
 * N〜UR 全16種の仲間マスタデータ（最大5枠編成・固有ビルドパッシブ・所持効果付き）
 */
export const COMPANIONS: readonly CompanionDefinition[] = [
  // N (2)
  {
    id: 'pal_snail',
    name: 'のんびりカタツムリ',
    rarity: 'N',
    icon: '🐌',
    aspd: 0.55,
    atkRatio: 0.24,
    equipPassiveLabel: '被ダメ軽減 +3%',
    equipDamageReduction: 0.03,
    ownedHpPct: 1.2,
  },
  {
    id: 'pal_chick',
    name: '元気ヒヨコ',
    rarity: 'N',
    icon: '🐥',
    aspd: 0.78,
    atkRatio: 0.2,
    equipPassiveLabel: '攻撃速度 +0.08',
    equipAspdBonus: 0.08,
    ownedHpPct: 1.2,
  },
  // HN (2)
  {
    id: 'pal_frog',
    name: '森ガエル',
    rarity: 'HN',
    icon: '🐸',
    aspd: 0.65,
    atkRatio: 0.28,
    equipPassiveLabel: '回避 +4%',
    equipSubStatBonus: { evasion: 4 },
    ownedHpPct: 1.8,
  },
  {
    id: 'pal_boar',
    name: '突撃ウリ坊',
    rarity: 'HN',
    icon: '🐗',
    aspd: 0.7,
    atkRatio: 0.3,
    equipPassiveLabel: '反撃 +5%',
    equipSubStatBonus: { counter: 5 },
    ownedHpPct: 1.8,
  },
  // R (2)
  {
    id: 'pal_fox',
    name: '銀尾キツネ',
    rarity: 'R',
    icon: '🦊',
    aspd: 0.85,
    atkRatio: 0.34,
    equipPassiveLabel: '会心 +6% / 仲間会心 +6%',
    equipSubStatBonus: { crit: 6, palCrit: 6 },
    ownedHpPct: 2.8,
  },
  {
    id: 'pal_turtle',
    name: '鉄甲ガメ',
    rarity: 'R',
    icon: '🐢',
    aspd: 0.55,
    atkRatio: 0.32,
    equipPassiveLabel: '被ダメ軽減 +6% / 反撃 +5%',
    equipDamageReduction: 0.06,
    equipSubStatBonus: { counter: 5 },
    ownedHpPct: 2.8,
  },
  // HR (2)
  {
    id: 'pal_wolf',
    name: '疾風ウルフ',
    rarity: 'HR',
    icon: '🐺',
    aspd: 0.95,
    atkRatio: 0.4,
    equipPassiveLabel: '連撃 +8% / 攻撃速度 +0.12',
    equipSubStatBonus: { combo: 8 },
    equipAspdBonus: 0.12,
    ownedHpPct: 4.5,
  },
  {
    id: 'pal_owl',
    name: '星詠みフクロウ',
    rarity: 'HR',
    icon: '🦉',
    aspd: 0.78,
    atkRatio: 0.42,
    equipPassiveLabel: 'スキルCT -10% / 技能会心 +8%',
    equipSkillCdReduction: 0.1,
    equipSubStatBonus: { skillCrit: 8 },
    ownedHpPct: 4.5,
  },
  // SR (2)
  {
    id: 'pal_cat',
    name: '宝探しネコ',
    rarity: 'SR',
    icon: '🐱',
    aspd: 1.0,
    atkRatio: 0.48,
    equipPassiveLabel: '会心 +10% / 連撃 +8%',
    equipSubStatBonus: { crit: 10, combo: 8 },
    ownedHpPct: 7.0,
  },
  {
    id: 'pal_bat',
    name: '紅月コウモリ',
    rarity: 'SR',
    icon: '🦇',
    aspd: 0.92,
    atkRatio: 0.5,
    equipPassiveLabel: '吸血 +8% / 仲間会心 +10%',
    equipSubStatBonus: { lifesteal: 8, palCrit: 10 },
    ownedHpPct: 7.0,
  },
  // SSR (2)
  {
    id: 'pal_bear',
    name: '戦斧グリズリー',
    rarity: 'SSR',
    icon: '🐻',
    aspd: 0.8,
    atkRatio: 0.62,
    equipPassiveLabel: '反撃 +14% / 被ダメ軽減 +8%',
    equipSubStatBonus: { counter: 14 },
    equipDamageReduction: 0.08,
    ownedHpPct: 11.0,
  },
  {
    id: 'pal_unicorn',
    name: '聖光ユニコーン',
    rarity: 'SSR',
    icon: '🦄',
    aspd: 0.95,
    atkRatio: 0.58,
    equipPassiveLabel: 'スキルCT -14% / ダウン +8%',
    equipSkillCdReduction: 0.14,
    equipSubStatBonus: { stun: 8, skillCrit: 10 },
    ownedHpPct: 11.0,
  },
  // LR (2)
  {
    id: 'pal_phoenix',
    name: '不死鳥フェニックス',
    rarity: 'LR',
    icon: '🦅',
    aspd: 1.1,
    atkRatio: 0.78,
    equipPassiveLabel: '会心 +14% / 吸血 +10% / 仲間会心 +16%',
    equipSubStatBonus: { crit: 14, lifesteal: 10, palCrit: 16 },
    ownedHpPct: 16.0,
  },
  {
    id: 'pal_tiger',
    name: '白虎の武神',
    rarity: 'LR',
    icon: '🐯',
    aspd: 1.15,
    atkRatio: 0.8,
    equipPassiveLabel: '連撃 +16% / 攻撃速度 +0.22',
    equipSubStatBonus: { combo: 16, palCrit: 14 },
    equipAspdBonus: 0.22,
    ownedHpPct: 16.0,
  },
  // UR (2)
  {
    id: 'pal_star_dragon',
    name: '星龍アストラル',
    rarity: 'UR',
    icon: '🐉',
    aspd: 1.2,
    atkRatio: 1.05,
    equipPassiveLabel: 'スキルCT -18% / 技能会心 +18% / 仲間会心 +22%',
    equipSkillCdReduction: 0.18,
    equipSubStatBonus: { skillCrit: 18, palCrit: 22, crit: 12 },
    ownedHpPct: 26.0,
  },
  {
    id: 'pal_celestial_deer',
    name: '神鹿セレスティア',
    rarity: 'UR',
    icon: '🦌',
    aspd: 1.15,
    atkRatio: 1.0,
    equipPassiveLabel: '被ダメ軽減 +12% / 反撃 +18% / 連撃 +14%',
    equipDamageReduction: 0.12,
    equipSubStatBonus: { counter: 18, combo: 14, palCrit: 20 },
    ownedHpPct: 26.0,
  },
] as const;

export const COMPANION_MAP: Record<string, CompanionDefinition> = Object.fromEntries(
  COMPANIONS.map((c) => [c.id, c]),
);

export function getCompanionsByRarity(rarity: GachaRarity): CompanionDefinition[] {
  return COMPANIONS.filter((c) => c.rarity === rarity);
}
