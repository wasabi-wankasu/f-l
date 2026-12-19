import type { SubStatType } from '../core/types';

export type JobBranch = 'adventurer' | 'warrior' | 'archer' | 'mage';

export type JobId =
  | 'adventurer'
  // Tier 1 (Lv15)
  | 'warrior'
  | 'archer'
  | 'mage'
  // Tier 2 (Lv35)
  | 'paladin'
  | 'berserker'
  | 'sniper'
  | 'crossbow'
  | 'thunder_sage'
  | 'chrono_mage'
  // Tier 3 (Lv60)
  | 'holy_aegis'
  | 'warlord_axe'
  | 'phantom_sniper'
  | 'gale_arbalest'
  | 'storm_archmage'
  | 'chronos_overlord';

export interface JobPassiveEffects {
  hpMult: number;
  atkMult: number;
  defMult: number;
  aspdAdd: number;
  subStatBonus: Partial<Record<SubStatType, number>>;
  /** 被ダメージ軽減率 (0..0.5) */
  damageReduction: number;
  /** 会心ダメージ倍率加算 (基準1.85に加算) */
  critDmgBonus: number;
  /** 連撃ダメージ倍率 (基準1.0) */
  comboDmgMult: number;
  /** 反撃ダメージ倍率 (基準1.0) */
  counterDmgMult: number;
  /** 魔導師系: N回攻撃ごとに魔力バースト発動 (0なら無効) */
  burstEveryHits: number;
  /** 魔導師系: 魔力バーストATK倍率 */
  burstAtkMult: number;
  /** スタン時間延長(秒) */
  stunDurationBonus: number;
}

export interface JobDefinition {
  id: JobId;
  name: string;
  tier: 0 | 1 | 2 | 3;
  branch: JobBranch;
  unlockLevel: number;
  parentId: JobId | null;
  icon: string;
  summary: string;
  passiveLabel: string;
  effects: JobPassiveEffects;
}

export const JOB_RESPEC_GOLD_COST = 1_500;

export const JOBS: Record<JobId, JobDefinition> = {
  adventurer: {
    id: 'adventurer',
    name: 'キノコ冒険者',
    tier: 0,
    branch: 'adventurer',
    unlockLevel: 1,
    parentId: null,
    icon: '🍄',
    summary: '旅立ちの基本職。Lv15で3大系統へ進化できる。',
    passiveLabel: '全ステータス基礎バランス',
    effects: {
      hpMult: 1.0,
      atkMult: 1.0,
      defMult: 1.0,
      aspdAdd: 0,
      subStatBonus: {},
      damageReduction: 0,
      critDmgBonus: 0,
      comboDmgMult: 1.0,
      counterDmgMult: 1.0,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },

  // === Tier 1 (Lv15) ===
  warrior: {
    id: 'warrior',
    name: '剣気戦士',
    tier: 1,
    branch: 'warrior',
    unlockLevel: 15,
    parentId: 'adventurer',
    icon: '⚔️',
    summary: '高い体力と防御で耐え、強烈な反撃で敵を斬り伏せる。',
    passiveLabel: 'HP+22% / DEF+25% / 反撃+12% / 反撃威力1.25倍 / 被ダメ-8%',
    effects: {
      hpMult: 1.22,
      atkMult: 1.05,
      defMult: 1.25,
      aspdAdd: 0.05,
      subStatBonus: { counter: 12 },
      damageReduction: 0.08,
      critDmgBonus: 0,
      comboDmgMult: 1.0,
      counterDmgMult: 1.25,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  archer: {
    id: 'archer',
    name: '疾風弓手',
    tier: 1,
    branch: 'archer',
    unlockLevel: 15,
    parentId: 'adventurer',
    icon: '🏹',
    summary: '高速の連撃と鋭い会心で敵を圧倒する手数アタッカー。',
    passiveLabel: 'ATK+15% / 攻速+0.25 / 連撃+12% / 会心+8% / 連撃威力1.20倍',
    effects: {
      hpMult: 1.0,
      atkMult: 1.15,
      defMult: 1.0,
      aspdAdd: 0.25,
      subStatBonus: { combo: 12, crit: 8 },
      damageReduction: 0,
      critDmgBonus: 0.15,
      comboDmgMult: 1.2,
      counterDmgMult: 1.0,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  mage: {
    id: 'mage',
    name: '星霊魔導師',
    tier: 1,
    branch: 'mage',
    unlockLevel: 15,
    parentId: 'adventurer',
    icon: '🪄',
    summary: '魔力バーストとダウン制御で敵を封殺する技能特化職。',
    passiveLabel: 'ATK+22% / 技能会心+12% / ダウン+8% / 4回毎に魔力弾(2.1倍)',
    effects: {
      hpMult: 1.04,
      atkMult: 1.22,
      defMult: 1.02,
      aspdAdd: 0.1,
      subStatBonus: { skillCrit: 12, stun: 8 },
      damageReduction: 0,
      critDmgBonus: 0.1,
      comboDmgMult: 1.0,
      counterDmgMult: 1.0,
      burstEveryHits: 4,
      burstAtkMult: 2.1,
      stunDurationBonus: 0.2,
    },
  },

  // === Tier 2 (Lv35) ===
  paladin: {
    id: 'paladin',
    name: '聖盾騎士',
    tier: 2,
    branch: 'warrior',
    unlockLevel: 35,
    parentId: 'warrior',
    icon: '🛡️',
    summary: '鉄壁の被ダメ軽減と安定反撃で高難度ボスを受け切る守護者。',
    passiveLabel: 'HP+48% / DEF+55% / 反撃+20% / 被ダメ-18% / 反撃威力1.45倍',
    effects: {
      hpMult: 1.48,
      atkMult: 1.18,
      defMult: 1.55,
      aspdAdd: 0.1,
      subStatBonus: { counter: 20, evasion: 5 },
      damageReduction: 0.18,
      critDmgBonus: 0,
      comboDmgMult: 1.0,
      counterDmgMult: 1.45,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  berserker: {
    id: 'berserker',
    name: '狂戦斧士',
    tier: 2,
    branch: 'warrior',
    unlockLevel: 35,
    parentId: 'warrior',
    icon: '🪓',
    summary: '反撃と吸血を極限まで高めた超攻撃型カウンター戦士。',
    passiveLabel: 'HP+35% / ATK+32% / 反撃+26% / 吸血+10% / 反撃威力1.70倍',
    effects: {
      hpMult: 1.35,
      atkMult: 1.32,
      defMult: 1.3,
      aspdAdd: 0.15,
      subStatBonus: { counter: 26, lifesteal: 10, crit: 6 },
      damageReduction: 0.1,
      critDmgBonus: 0.2,
      comboDmgMult: 1.0,
      counterDmgMult: 1.7,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  sniper: {
    id: 'sniper',
    name: '狙撃遊侠',
    tier: 2,
    branch: 'archer',
    unlockLevel: 35,
    parentId: 'archer',
    icon: '🎯',
    summary: '超高会心率と極大会心ダメージでボスHPを一撃で削る狙撃手。',
    passiveLabel: 'ATK+36% / 攻速+0.35 / 会心+22% / 連撃+15% / 会心倍率+0.55',
    effects: {
      hpMult: 1.12,
      atkMult: 1.36,
      defMult: 1.08,
      aspdAdd: 0.35,
      subStatBonus: { crit: 22, combo: 15 },
      damageReduction: 0,
      critDmgBonus: 0.55,
      comboDmgMult: 1.3,
      counterDmgMult: 1.0,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  crossbow: {
    id: 'crossbow',
    name: '連射弩手',
    tier: 2,
    branch: 'archer',
    unlockLevel: 35,
    parentId: 'archer',
    icon: '⚡',
    summary: '異次元の攻撃速度と連撃倍率で矢の雨を降らせる連射特化。',
    passiveLabel: 'ATK+28% / 攻速+0.55 / 連撃+26% / 会心+12% / 連撃威力1.55倍',
    effects: {
      hpMult: 1.1,
      atkMult: 1.28,
      defMult: 1.08,
      aspdAdd: 0.55,
      subStatBonus: { combo: 26, crit: 12 },
      damageReduction: 0,
      critDmgBonus: 0.25,
      comboDmgMult: 1.55,
      counterDmgMult: 1.0,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  thunder_sage: {
    id: 'thunder_sage',
    name: '雷鳴賢者',
    tier: 2,
    branch: 'mage',
    unlockLevel: 35,
    parentId: 'mage',
    icon: '🌩️',
    summary: '高頻度の雷撃魔力バーストで瞬時に殲滅する火力魔導師。',
    passiveLabel: 'ATK+44% / 技能会心+22% / ダウン+12% / 3回毎に雷撃(2.9倍)',
    effects: {
      hpMult: 1.15,
      atkMult: 1.44,
      defMult: 1.12,
      aspdAdd: 0.22,
      subStatBonus: { skillCrit: 22, stun: 12 },
      damageReduction: 0,
      critDmgBonus: 0.25,
      comboDmgMult: 1.0,
      counterDmgMult: 1.0,
      burstEveryHits: 3,
      burstAtkMult: 2.9,
      stunDurationBonus: 0.3,
    },
  },
  chrono_mage: {
    id: 'chrono_mage',
    name: '時空術師',
    tier: 2,
    branch: 'mage',
    unlockLevel: 35,
    parentId: 'mage',
    icon: '⏳',
    summary: '強力なダウン延長と回避で敵の行動を封じ続ける制御職。',
    passiveLabel: 'ATK+36% / ダウン+20% / 回避+10% / スタン+0.6s / 3回毎に波動(2.5倍)',
    effects: {
      hpMult: 1.22,
      atkMult: 1.36,
      defMult: 1.18,
      aspdAdd: 0.28,
      subStatBonus: { stun: 20, skillCrit: 18, evasion: 10 },
      damageReduction: 0.06,
      critDmgBonus: 0.2,
      comboDmgMult: 1.0,
      counterDmgMult: 1.0,
      burstEveryHits: 3,
      burstAtkMult: 2.5,
      stunDurationBonus: 0.6,
    },
  },

  // === Tier 3 (Lv60 覚醒職) ===
  holy_aegis: {
    id: 'holy_aegis',
    name: '聖域の守護神',
    tier: 3,
    branch: 'warrior',
    unlockLevel: 60,
    parentId: 'paladin',
    icon: '👑',
    summary: '聖盾騎士の覚醒形態。絶対防御と神罰反撃を兼ね備える。',
    passiveLabel: 'HP+85% / DEF+95% / 反撃+30% / 被ダメ-28% / 反撃威力1.85倍',
    effects: {
      hpMult: 1.85,
      atkMult: 1.4,
      defMult: 1.95,
      aspdAdd: 0.2,
      subStatBonus: { counter: 30, evasion: 8, lifesteal: 6 },
      damageReduction: 0.28,
      critDmgBonus: 0.15,
      comboDmgMult: 1.0,
      counterDmgMult: 1.85,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  warlord_axe: {
    id: 'warlord_axe',
    name: '修羅の戦神',
    tier: 3,
    branch: 'warrior',
    unlockLevel: 60,
    parentId: 'berserker',
    icon: '🔥',
    summary: '狂戦斧士の覚醒形態。受ける一撃すべてを倍返しで粉砕する。',
    passiveLabel: 'HP+65% / ATK+62% / 反撃+36% / 吸血+16% / 反撃威力2.20倍',
    effects: {
      hpMult: 1.65,
      atkMult: 1.62,
      defMult: 1.55,
      aspdAdd: 0.25,
      subStatBonus: { counter: 36, lifesteal: 16, crit: 12 },
      damageReduction: 0.16,
      critDmgBonus: 0.35,
      comboDmgMult: 1.0,
      counterDmgMult: 2.2,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  phantom_sniper: {
    id: 'phantom_sniper',
    name: '星穿の狙撃神',
    tier: 3,
    branch: 'archer',
    unlockLevel: 60,
    parentId: 'sniper',
    icon: '🌠',
    summary: '狙撃遊侠の覚醒形態。確定級の会心と極大倍率で全てを貫く。',
    passiveLabel: 'ATK+68% / 攻速+0.55 / 会心+34% / 連撃+22% / 会心倍率+0.95',
    effects: {
      hpMult: 1.28,
      atkMult: 1.68,
      defMult: 1.22,
      aspdAdd: 0.55,
      subStatBonus: { crit: 34, combo: 22 },
      damageReduction: 0,
      critDmgBonus: 0.95,
      comboDmgMult: 1.5,
      counterDmgMult: 1.0,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  gale_arbalest: {
    id: 'gale_arbalest',
    name: '疾風の連弩神',
    tier: 3,
    branch: 'archer',
    unlockLevel: 60,
    parentId: 'crossbow',
    icon: '🌪️',
    summary: '連射弩手の覚醒形態。止まらない超高速連撃の嵐を放つ。',
    passiveLabel: 'ATK+56% / 攻速+0.85 / 連撃+38% / 会心+20% / 連撃威力1.95倍',
    effects: {
      hpMult: 1.25,
      atkMult: 1.56,
      defMult: 1.22,
      aspdAdd: 0.85,
      subStatBonus: { combo: 38, crit: 20 },
      damageReduction: 0,
      critDmgBonus: 0.45,
      comboDmgMult: 1.95,
      counterDmgMult: 1.0,
      burstEveryHits: 0,
      burstAtkMult: 0,
      stunDurationBonus: 0,
    },
  },
  storm_archmage: {
    id: 'storm_archmage',
    name: '雷帝の大賢者',
    tier: 3,
    branch: 'mage',
    unlockLevel: 60,
    parentId: 'thunder_sage',
    icon: '⚡',
    summary: '雷鳴賢者の覚醒形態。2回毎の天雷バーストで戦場を焼き払う。',
    passiveLabel: 'ATK+76% / 技能会心+34% / ダウン+16% / 2回毎に天雷(3.6倍)',
    effects: {
      hpMult: 1.32,
      atkMult: 1.76,
      defMult: 1.28,
      aspdAdd: 0.35,
      subStatBonus: { skillCrit: 34, stun: 16 },
      damageReduction: 0.05,
      critDmgBonus: 0.4,
      comboDmgMult: 1.0,
      counterDmgMult: 1.0,
      burstEveryHits: 2,
      burstAtkMult: 3.6,
      stunDurationBonus: 0.4,
    },
  },
  chronos_overlord: {
    id: 'chronos_overlord',
    name: '時空の支配者',
    tier: 3,
    branch: 'mage',
    unlockLevel: 60,
    parentId: 'chrono_mage',
    icon: '🪐',
    summary: '時空術師の覚醒形態。永続級のダウン制御と時空崩壊を操る。',
    passiveLabel: 'ATK+64% / ダウン+28% / 回避+16% / スタン+0.9s / 2回毎に崩壊(3.1倍)',
    effects: {
      hpMult: 1.42,
      atkMult: 1.64,
      defMult: 1.38,
      aspdAdd: 0.42,
      subStatBonus: { stun: 28, skillCrit: 28, evasion: 16 },
      damageReduction: 0.12,
      critDmgBonus: 0.35,
      comboDmgMult: 1.0,
      counterDmgMult: 1.0,
      burstEveryHits: 2,
      burstAtkMult: 3.1,
      stunDurationBonus: 0.9,
    },
  },
};

export const ALL_JOB_IDS: readonly JobId[] = Object.keys(JOBS) as JobId[];
