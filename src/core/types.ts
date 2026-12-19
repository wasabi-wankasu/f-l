import type { EquipmentRarity } from '../data/rarities';

export type EquipmentSlot =
  | 'weapon'
  | 'head'
  | 'face'
  | 'body'
  | 'back'
  | 'arm'
  | 'leg'
  | 'foot'
  | 'neck'
  | 'ring';

export const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = [
  'weapon',
  'head',
  'face',
  'body',
  'back',
  'arm',
  'leg',
  'foot',
  'neck',
  'ring',
] as const;

export const SLOT_META: Record<EquipmentSlot, { label: string; icon: string }> = {
  weapon: { label: '武器', icon: '⚔️' },
  head: { label: '頭', icon: '🪖' },
  face: { label: '顔', icon: '🎭' },
  body: { label: '胴', icon: '🛡️' },
  back: { label: '背', icon: '🪽' },
  arm: { label: '腕', icon: '🥊' },
  leg: { label: '脚', icon: '🦵' },
  foot: { label: '足', icon: '🥾' },
  neck: { label: '首', icon: '📿' },
  ring: { label: '指', icon: '💍' },
};

export type SubStatType =
  | 'crit'
  | 'combo'
  | 'counter'
  | 'evasion'
  | 'stun'
  | 'lifesteal'
  | 'skillCrit'
  | 'palCrit';

export const SUB_STAT_TYPES: readonly SubStatType[] = [
  'crit',
  'combo',
  'counter',
  'evasion',
  'stun',
  'lifesteal',
  'skillCrit',
  'palCrit',
] as const;

export const SUB_STAT_LABELS: Record<SubStatType, string> = {
  crit: '会心',
  combo: '連撃',
  counter: '反撃',
  evasion: '回避',
  stun: 'ダウン',
  lifesteal: '吸血',
  skillCrit: '技能会心',
  palCrit: '仲間会心',
};

export interface SubStat {
  type: SubStatType;
  /** パーセント値 (例: 4.5 = 4.5%) */
  value: number;
}

export interface EquipmentItem {
  id: string;
  slot: EquipmentSlot;
  rarity: EquipmentRarity;
  level: number;
  name: string;
  hp: number;
  atk: number;
  def: number;
  aspd: number;
  subStats: SubStat[];
  power: number;
}

export interface PlayerStats {
  maxHp: number;
  atk: number;
  def: number;
  aspd: number;
  crit: number;
  combo: number;
  counter: number;
  evasion: number;
  stun: number;
  lifesteal: number;
  skillCrit: number;
  palCrit: number;
  power: number;
}

export interface EnemyUnit {
  name: string;
  isBoss: boolean;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  aspd: number;
  attackTimer: number;
  stunTimer: number;
}

export interface DamageEvent {
  id: number;
  target: 'player' | 'enemy';
  amount: number;
  kind: 'normal' | 'crit' | 'combo' | 'counter' | 'evade' | 'heal' | 'stun';
  ttl: number;
}

export interface CombatState {
  stage: number; // 1以上の連番 (1 = 1-1, 10 = 1-10, 11 = 2-1)
  wave: number; // 1..3 (3の次がボス)
  isBossFight: boolean;
  /** ボス敗北後、手動再挑戦待ちの雑魚周回モード */
  bossLoopFarming: boolean;
  playerHp: number;
  playerAttackTimer: number;
  playerStunTimer: number;
  enemy: EnemyUnit;
  damageEvents: DamageEvent[];
  nextEventId: number;
  killsTotal: number;
  lastPlayerAttackFlash: number;
  lastEnemyAttackFlash: number;
}

export interface OfflineRewardSummary {
  elapsedSeconds: number;
  gold: number;
  lamps: number;
  exp: number;
}

export interface GameState {
  saveVersion: number;
  playerLevel: number;
  playerExp: number;
  gold: number;
  gems: number;
  lamps: number;
  lampLevel: number;
  totalLampsOpened: number;
  equipped: Partial<Record<EquipmentSlot, EquipmentItem>>;
  pendingEquipment: EquipmentItem | null;
  combat: CombatState;
  lastSavedAt: number;
  lastOfflineReward: OfflineRewardSummary | null;
}
