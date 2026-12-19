import type { GachaRarity } from './rarities';

export type SkillEffectKind =
  | 'damage'
  | 'multihit'
  | 'thunder'
  | 'meteor'
  | 'heal'
  | 'atk_buff'
  | 'aspd_buff'
  | 'freeze_stun';

export interface SkillDefinition {
  id: string;
  name: string;
  rarity: GachaRarity;
  icon: string;
  effectKind: SkillEffectKind;
  cooldownSec: number;
  /** Lv1基準の威力倍率 (atk倍率、healはmaxHp割合%、buffは上昇率%) */
  basePower: number;
  /** Lv毎の威力増加 */
  powerPerLevel: number;
  /** バフやスタンの持続時間(秒) */
  durationSec: number;
  /** 所持しているだけで常時加算される ATK% (Lv1基準) */
  ownedAtkPct: number;
  description: string;
}

/**
 * N〜UR 全16種のアクティブ技能（最大5枠編成・所持効果付き）
 */
export const SKILLS: readonly SkillDefinition[] = [
  // N (2)
  {
    id: 'sk_slime_bomb',
    name: '胞子ボム',
    rarity: 'N',
    icon: '💥',
    effectKind: 'damage',
    cooldownSec: 7,
    basePower: 2.2,
    powerPerLevel: 0.25,
    durationSec: 0,
    ownedAtkPct: 1.0,
    description: '胞子弾を投擲し単体にダメージを与える。',
  },
  {
    id: 'sk_quick_slash',
    name: '連続斬り',
    rarity: 'N',
    icon: '🗡️',
    effectKind: 'multihit',
    cooldownSec: 8,
    basePower: 2.4,
    powerPerLevel: 0.28,
    durationSec: 0,
    ownedAtkPct: 1.0,
    description: '素早い3連撃で敵を切り刻む。',
  },
  // HN (2)
  {
    id: 'sk_herb_heal',
    name: '森の癒やし',
    rarity: 'HN',
    icon: '💚',
    effectKind: 'heal',
    cooldownSec: 12,
    basePower: 18,
    powerPerLevel: 1.8,
    durationSec: 0,
    ownedAtkPct: 1.5,
    description: '最大HPの一定割合を即時回復する。',
  },
  {
    id: 'sk_battle_cry',
    name: '闘気咆哮',
    rarity: 'HN',
    icon: '📣',
    effectKind: 'atk_buff',
    cooldownSec: 13,
    basePower: 24,
    powerPerLevel: 2.2,
    durationSec: 5,
    ownedAtkPct: 1.5,
    description: '5秒間、自身の攻撃力を大幅に高める。',
  },
  // R (2)
  {
    id: 'sk_frost_nova',
    name: '氷結波動',
    rarity: 'R',
    icon: '❄️',
    effectKind: 'freeze_stun',
    cooldownSec: 11,
    basePower: 2.6,
    powerPerLevel: 0.32,
    durationSec: 1.5,
    ownedAtkPct: 2.5,
    description: '冷気ダメージを与え敵を1.5秒間ダウンさせる。',
  },
  {
    id: 'sk_wind_rush',
    name: '疾風加速',
    rarity: 'R',
    icon: '💨',
    effectKind: 'aspd_buff',
    cooldownSec: 12,
    basePower: 35,
    powerPerLevel: 2.8,
    durationSec: 5,
    ownedAtkPct: 2.5,
    description: '5秒間、自身の攻撃速度を大幅アップする。',
  },
  // HR (2)
  {
    id: 'sk_coin_storm',
    name: '金貨嵐',
    rarity: 'HR',
    icon: '🪙',
    effectKind: 'multihit',
    cooldownSec: 9,
    basePower: 3.6,
    powerPerLevel: 0.42,
    durationSec: 0,
    ownedAtkPct: 4.0,
    description: '黄金の弾幕を浴びせ大ダメージを与える。',
  },
  {
    id: 'sk_lightning_spear',
    name: '雷光の槍',
    rarity: 'HR',
    icon: '⚡',
    effectKind: 'thunder',
    cooldownSec: 10,
    basePower: 4.0,
    powerPerLevel: 0.48,
    durationSec: 0,
    ownedAtkPct: 4.0,
    description: '頭上から雷柱を落とし敵を貫く。',
  },
  // SR (2)
  {
    id: 'sk_meteor_fall',
    name: '紅蓮メテオ',
    rarity: 'SR',
    icon: '☄️',
    effectKind: 'meteor',
    cooldownSec: 11,
    basePower: 5.2,
    powerPerLevel: 0.6,
    durationSec: 0,
    ownedAtkPct: 6.5,
    description: '灼熱の隕石を叩きつけ超高威力の爆発を起こす。',
  },
  {
    id: 'sk_sanctuary_bloom',
    name: '聖樹の祝福',
    rarity: 'SR',
    icon: '🌿',
    effectKind: 'heal',
    cooldownSec: 13,
    basePower: 30,
    powerPerLevel: 2.5,
    durationSec: 0,
    ownedAtkPct: 6.5,
    description: '最大HPの30%以上を回復し長期戦を支える。',
  },
  // SSR (2)
  {
    id: 'sk_blade_tempest',
    name: '剣刃テンペスト',
    rarity: 'SSR',
    icon: '🌪️',
    effectKind: 'multihit',
    cooldownSec: 10,
    basePower: 6.8,
    powerPerLevel: 0.78,
    durationSec: 0,
    ownedAtkPct: 10.0,
    description: '暴風の連撃で敵防御を突き破る。',
  },
  {
    id: 'sk_chrono_freeze',
    name: '時空凍結',
    rarity: 'SSR',
    icon: '🧊',
    effectKind: 'freeze_stun',
    cooldownSec: 12,
    basePower: 5.8,
    powerPerLevel: 0.68,
    durationSec: 2.2,
    ownedAtkPct: 10.0,
    description: '空間を凍らせ大ダメージ＋2.2秒ダウンを付与。',
  },
  // LR (2)
  {
    id: 'sk_dragon_thunder',
    name: '天龍落雷',
    rarity: 'LR',
    icon: '🌩️',
    effectKind: 'thunder',
    cooldownSec: 10,
    basePower: 9.2,
    powerPerLevel: 1.05,
    durationSec: 0,
    ownedAtkPct: 15.0,
    description: '蒼穹から天龍の雷撃を呼び寄せる秘奥義。',
  },
  {
    id: 'sk_berserk_aura',
    name: '戦神降臨',
    rarity: 'LR',
    icon: '🔥',
    effectKind: 'atk_buff',
    cooldownSec: 14,
    basePower: 58,
    powerPerLevel: 4.5,
    durationSec: 6,
    ownedAtkPct: 15.0,
    description: '6秒間、攻撃力を爆発的に引き上げる覚醒バフ。',
  },
  // UR (2)
  {
    id: 'sk_starfall_genesis',
    name: '星辰創世メテオ',
    rarity: 'UR',
    icon: '🌠',
    effectKind: 'meteor',
    cooldownSec: 11,
    basePower: 13.5,
    powerPerLevel: 1.5,
    durationSec: 0,
    ownedAtkPct: 24.0,
    description: '星々を墜とし戦場を焼き尽くす究極UR技能。',
  },
  {
    id: 'sk_phantom_clone',
    name: '分身乱舞',
    rarity: 'UR',
    icon: '👥',
    effectKind: 'aspd_buff',
    cooldownSec: 13,
    basePower: 75,
    powerPerLevel: 5.5,
    durationSec: 6,
    ownedAtkPct: 24.0,
    description: '分身と共に6秒間、攻撃速度を極限まで加速するUR技能。',
  },
] as const;

export const SKILL_MAP: Record<string, SkillDefinition> = Object.fromEntries(
  SKILLS.map((s) => [s.id, s]),
);

export function getSkillsByRarity(rarity: GachaRarity): SkillDefinition[] {
  return SKILLS.filter((s) => s.rarity === rarity);
}
