import type { JobId } from '../data/jobs';
import type { EquipmentRarity, GachaRarity } from '../data/rarities';
import type { RelicSlot } from '../data/relics';
import type { ResearchNodeId } from '../data/research';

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

export interface AutoLampConfig {
  enabled: boolean;
  minRarity: EquipmentRarity;
  stopOnPowerUp: boolean;
  desiredSubStats: SubStatType[];
}

export interface LampAttributeFilter {
  excludedSubStats: SubStatType[];
}

export interface AutoLampSessionStats {
  soldCount: number;
  goldGained: number;
  expGained: number;
  levelsGained: number;
}

export type MissionKind =
  | 'open_lamps'
  | 'equip_slots'
  | 'clear_stage'
  | 'lamp_level'
  | 'kill_enemies'
  | 'player_level'
  | 'evolve_job'
  | 'equip_changes';

export interface MissionProgress {
  currentIndex: number;
  baselineValue: number;
  completedTotal: number;
}

export interface OwnedEntry {
  level: number;
  shards: number;
}

export interface GachaProgressState {
  level: number;
  pullsInLevel: number;
  totalPulls: number;
  urPityCount: number;
}

export interface GachaPullRecord {
  id: string;
  rarity: GachaRarity;
  isNew: boolean;
  triggeredPity: boolean;
}

export interface SkillSystemState {
  gacha: GachaProgressState;
  tickets: number;
  owned: Record<string, OwnedEntry>;
  equippedIds: (string | null)[];
  autoCast: boolean;
}

export interface CompanionSystemState {
  gacha: GachaProgressState;
  tickets: number;
  owned: Record<string, OwnedEntry>;
  equippedIds: (string | null)[];
}

export interface RelicsState {
  shards: number;
  /** 解放済み遺物ID -> Lv (1..20) */
  levels: Record<string, number>;
  /** 6部位の装着遺物ID */
  equipped: Partial<Record<RelicSlot, string>>;
}

export interface ResearchState {
  ore: number;
  levels: Record<ResearchNodeId, number>;
}

export interface SettingsState {
  sfxEnabled: boolean;
}

export type DungeonId = 'lamp_thief' | 'lava_beast' | 'ancient_vault';

export interface DungeonProgress {
  keys: number;
  clearedFloor: number;
  keyRegenRemainderSec: number;
}

export interface DungeonsState {
  lamp_thief: DungeonProgress;
  lava_beast: DungeonProgress;
  ancient_vault: DungeonProgress;
  bossDefeatsSinceKeyBonus: number;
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
  damageReduction: number;
  critDmgMult: number;
  comboDmgMult: number;
  counterDmgMult: number;
  skillDmgMult: number;
  palDmgMult: number;
  bossDmgMult: number;
  goldGainMult: number;
  burstEveryHits: number;
  burstAtkMult: number;
  stunDurationBonus: number;
  skillCdReduction: number;
  ownedSkillAtkPct: number;
  ownedCompanionHpPct: number;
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
  kind:
    | 'normal'
    | 'crit'
    | 'combo'
    | 'counter'
    | 'burst'
    | 'skill'
    | 'skill_crit'
    | 'pal'
    | 'pal_crit'
    | 'evade'
    | 'heal'
    | 'stun';
  ttl: number;
  offsetX: number;
}

export interface ActiveSkillVisual {
  effectKind: string;
  icon: string;
  ttl: number;
  maxTtl: number;
}

export interface CombatState {
  stage: number;
  wave: number;
  isBossFight: boolean;
  bossLoopFarming: boolean;
  playerHp: number;
  playerAttackTimer: number;
  playerStunTimer: number;
  playerHitCounter: number;
  skillCooldowns: number[];
  companionTimers: number[];
  companionFlashes: number[];
  atkBuffPct: number;
  atkBuffTimer: number;
  aspdBuffPct: number;
  aspdBuffTimer: number;
  activeSkillVfx: ActiveSkillVisual | null;
  enemy: EnemyUnit;
  damageEvents: DamageEvent[];
  nextEventId: number;
  killsTotal: number;
  lastPlayerAttackFlash: number;
  lastEnemyAttackFlash: number;
  lastBurstFlash: number;
}

export interface OfflineRewardSummary {
  elapsedSeconds: number;
  gold: number;
  lamps: number;
  exp: number;
  ore: number;
  dungeonKeysRestored: number;
}

export interface GameState {
  saveVersion: number;
  playerLevel: number;
  playerExp: number;
  jobId: JobId;
  gold: number;
  gems: number;
  lamps: number;
  lampLevel: number;
  totalLampsOpened: number;
  totalEquipsChanged: number;
  equipped: Partial<Record<EquipmentSlot, EquipmentItem>>;
  pendingEquipment: EquipmentItem | null;
  autoLamp: AutoLampConfig;
  lampFilter: LampAttributeFilter;
  mission: MissionProgress;
  skills: SkillSystemState;
  companions: CompanionSystemState;
  relics: RelicsState;
  research: ResearchState;
  settings: SettingsState;
  dungeons: DungeonsState;
  combat: CombatState;
  lastSavedAt: number;
  lastOfflineReward: OfflineRewardSummary | null;
}
