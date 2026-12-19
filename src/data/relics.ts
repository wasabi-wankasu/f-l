export type RelicSlot =
  | 'mask'
  | 'fossil'
  | 'treasure'
  | 'book'
  | 'statue'
  | 'necklace';

export const RELIC_SLOTS: readonly RelicSlot[] = [
  'mask',
  'fossil',
  'treasure',
  'book',
  'statue',
  'necklace',
] as const;

export const RELIC_SLOT_LABELS: Record<RelicSlot, { label: string; icon: string }> = {
  mask: { label: '仮面', icon: '🎭' },
  fossil: { label: '化石', icon: '🦴' },
  treasure: { label: '地宝', icon: '🔮' },
  book: { label: '書物', icon: '📜' },
  statue: { label: '彫像', icon: '🗿' },
  necklace: { label: '首飾', icon: '📿' },
};

export interface RelicEquipEffect {
  bossDmgPct?: number;
  critDmgPct?: number;
  comboDmgPct?: number;
  counterDmgPct?: number;
  skillDmgPct?: number;
  palDmgPct?: number;
  goldGainPct?: number;
}

export interface RelicDefinition {
  id: string;
  slot: RelicSlot;
  name: string;
  icon: string;
  unlockShardCost: number;
  /** 所持しているだけで常時加算される基礎ステ% (Lv1基準) */
  ownedStatKind: 'atk' | 'hp' | 'def';
  ownedStatBasePct: number;
  /** 装着中のみ発動する固有効果（Lv1基準、LvUPでスケーリング） */
  equipEffect: RelicEquipEffect;
  equipEffectLabel: string;
}

export const RELIC_MAX_LEVEL = 20;

/**
 * 本家キノコ伝説準拠：6部位 × 各2種 = 計12種の遺物
 */
export const RELICS: readonly RelicDefinition[] = [
  // 仮面
  {
    id: 'rel_demon_mask',
    slot: 'mask',
    name: '鬼神の仮面',
    icon: '👹',
    unlockShardCost: 20,
    ownedStatKind: 'atk',
    ownedStatBasePct: 4.0,
    equipEffect: { critDmgPct: 18 },
    equipEffectLabel: '会心ダメージ +18%（Lvで上昇）',
  },
  {
    id: 'rel_iron_mask',
    slot: 'mask',
    name: '反逆の鉄仮面',
    icon: '🎭',
    unlockShardCost: 25,
    ownedStatKind: 'hp',
    ownedStatBasePct: 5.0,
    equipEffect: { counterDmgPct: 24 },
    equipEffectLabel: '反撃ダメージ +24%（Lvで上昇）',
  },
  // 化石
  {
    id: 'rel_raptor_claw',
    slot: 'fossil',
    name: '疾風竜の爪化石',
    icon: '🦖',
    unlockShardCost: 20,
    ownedStatKind: 'atk',
    ownedStatBasePct: 4.0,
    equipEffect: { comboDmgPct: 22 },
    equipEffectLabel: '連撃ダメージ +22%（Lvで上昇）',
  },
  {
    id: 'rel_amber_core',
    slot: 'fossil',
    name: '太古の琥珀核',
    icon: '🦴',
    unlockShardCost: 25,
    ownedStatKind: 'def',
    ownedStatBasePct: 6.0,
    equipEffect: { bossDmgPct: 16 },
    equipEffectLabel: 'ボス与ダメージ +16%（Lvで上昇）',
  },
  // 地宝
  {
    id: 'rel_gold_chalice',
    slot: 'treasure',
    name: '黄金の聖杯',
    icon: '🏆',
    unlockShardCost: 20,
    ownedStatKind: 'hp',
    ownedStatBasePct: 4.5,
    equipEffect: { goldGainPct: 20 },
    equipEffectLabel: '撃破獲得金貨 +20%（Lvで上昇）',
  },
  {
    id: 'rel_dragon_orb',
    slot: 'treasure',
    name: '星龍の宝珠',
    icon: '🔮',
    unlockShardCost: 30,
    ownedStatKind: 'atk',
    ownedStatBasePct: 5.0,
    equipEffect: { palDmgPct: 25 },
    equipEffectLabel: '仲間与ダメージ +25%（Lvで上昇）',
  },
  // 書物
  {
    id: 'rel_flame_grimoire',
    slot: 'book',
    name: '紅蓮の魔導書',
    icon: '📕',
    unlockShardCost: 20,
    ownedStatKind: 'atk',
    ownedStatBasePct: 4.5,
    equipEffect: { skillDmgPct: 24 },
    equipEffectLabel: '技能与ダメージ +24%（Lvで上昇）',
  },
  {
    id: 'rel_boss_chronicle',
    slot: 'book',
    name: '討伐者の戦記',
    icon: '📜',
    unlockShardCost: 30,
    ownedStatKind: 'hp',
    ownedStatBasePct: 5.0,
    equipEffect: { bossDmgPct: 22 },
    equipEffectLabel: 'ボス与ダメージ +22%（Lvで上昇）',
  },
  // 彫像
  {
    id: 'rel_guardian_idol',
    slot: 'statue',
    name: '守護神の彫像',
    icon: '🗿',
    unlockShardCost: 25,
    ownedStatKind: 'def',
    ownedStatBasePct: 6.5,
    equipEffect: { counterDmgPct: 20, bossDmgPct: 10 },
    equipEffectLabel: '反撃 +20% / ボス特効 +10%',
  },
  {
    id: 'rel_wind_totem',
    slot: 'statue',
    name: '風神のトーテム',
    icon: '🦅',
    unlockShardCost: 25,
    ownedStatKind: 'atk',
    ownedStatBasePct: 4.5,
    equipEffect: { comboDmgPct: 18, palDmgPct: 16 },
    equipEffectLabel: '連撃 +18% / 仲間ダメ +16%',
  },
  // 首飾り
  {
    id: 'rel_star_pendant',
    slot: 'necklace',
    name: '星辰の首飾り',
    icon: '📿',
    unlockShardCost: 30,
    ownedStatKind: 'atk',
    ownedStatBasePct: 5.5,
    equipEffect: { skillDmgPct: 20, critDmgPct: 14 },
    equipEffectLabel: '技能ダメ +20% / 会心ダメ +14%',
  },
  {
    id: 'rel_royal_amulet',
    slot: 'necklace',
    name: '王家の護符',
    icon: '👑',
    unlockShardCost: 30,
    ownedStatKind: 'hp',
    ownedStatBasePct: 6.0,
    equipEffect: { goldGainPct: 18, bossDmgPct: 14 },
    equipEffectLabel: '獲得金貨 +18% / ボス特効 +14%',
  },
] as const;

export const RELIC_MAP: Record<string, RelicDefinition> = Object.fromEntries(
  RELICS.map((r) => [r.id, r]),
);
