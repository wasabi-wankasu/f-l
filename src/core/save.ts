import { MAX_LAMP_LEVEL } from '../data/lampTable';
import { RARITY_META, type EquipmentRarity } from '../data/rarities';
import { createInitialCombatState, spawnEnemy } from './combat';
import { calcItemPower, calcPlayerStats, expRequiredForLevel } from './equipment';
import {
  EQUIPMENT_SLOTS,
  SUB_STAT_TYPES,
  type EquipmentItem,
  type EquipmentSlot,
  type GameState,
  type OfflineRewardSummary,
  type SubStat,
  type SubStatType,
} from './types';

export const SAVE_VERSION = 1;
export const MAX_OFFLINE_SECONDS = 24 * 60 * 60; // 最大24時間
export const MIN_OFFLINE_REWARD_SECONDS = 60; // 1分以上離席で報酬ポップアップ

function safePositiveInt(v: unknown, fallback: number, min = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.floor(v));
}

function sanitizeEquipment(raw: unknown): EquipmentItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const slot = obj.slot as EquipmentSlot;
  const rarity = obj.rarity as EquipmentRarity;
  if (!EQUIPMENT_SLOTS.includes(slot)) return null;
  if (!(rarity in RARITY_META)) return null;

  const level = safePositiveInt(obj.level, 1, 1);
  const hp = safePositiveInt(obj.hp, 1, 1);
  const atk = safePositiveInt(obj.atk, 1, 1);
  const def = safePositiveInt(obj.def, 1, 1);
  const aspdRaw = typeof obj.aspd === 'number' && Number.isFinite(obj.aspd) ? obj.aspd : 0;
  const aspd = Number(Math.max(0, Math.min(2, aspdRaw)).toFixed(3));

  const subStats: SubStat[] = [];
  if (Array.isArray(obj.subStats)) {
    for (const s of obj.subStats.slice(0, 4)) {
      if (!s || typeof s !== 'object') continue;
      const so = s as Record<string, unknown>;
      const type = so.type as SubStatType;
      const value = typeof so.value === 'number' && Number.isFinite(so.value) ? so.value : 0;
      if (SUB_STAT_TYPES.includes(type) && value > 0) {
        subStats.push({ type, value: Number(Math.min(50, value).toFixed(1)) });
      }
    }
  }

  return {
    id: typeof obj.id === 'string' && obj.id.length > 0 ? obj.id : `eq_restored_${slot}`,
    slot,
    rarity,
    level,
    name: typeof obj.name === 'string' && obj.name.length > 0 ? obj.name : `${rarity}装備`,
    hp,
    atk,
    def,
    aspd,
    subStats,
    power: calcItemPower(hp, atk, def, aspd, subStats),
  };
}

export function createInitialGameState(nowMs: number): GameState {
  const baseState: GameState = {
    saveVersion: SAVE_VERSION,
    playerLevel: 1,
    playerExp: 0,
    gold: 200,
    gems: 100,
    lamps: 35,
    lampLevel: 1,
    totalLampsOpened: 0,
    equipped: {},
    pendingEquipment: null,
    combat: createInitialCombatState(160),
    lastSavedAt: nowMs,
    lastOfflineReward: null,
  };
  const stats = calcPlayerStats(baseState);
  baseState.combat.playerHp = stats.maxHp;
  return baseState;
}

export function serializeSave(state: GameState, nowMs: number): string {
  const payload: GameState = {
    ...state,
    saveVersion: SAVE_VERSION,
    lastSavedAt: nowMs,
    lastOfflineReward: null,
    combat: {
      ...state.combat,
      damageEvents: [],
    },
  };
  return JSON.stringify(payload);
}

/**
 * 破損JSON・欠損フィールド・不正数値に対して安全にフォールバックしつつ復元する。
 */
export function deserializeSave(rawJson: string | null | undefined, nowMs: number): GameState {
  const fallback = createInitialGameState(nowMs);
  if (!rawJson || typeof rawJson !== 'string') return fallback;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return fallback;
  }

  if (!parsed || typeof parsed !== 'object') return fallback;
  const obj = parsed as Record<string, unknown>;

  const equipped: Partial<Record<EquipmentSlot, EquipmentItem>> = {};
  if (obj.equipped && typeof obj.equipped === 'object') {
    const eqMap = obj.equipped as Record<string, unknown>;
    for (const slot of EQUIPMENT_SLOTS) {
      const item = sanitizeEquipment(eqMap[slot]);
      if (item && item.slot === slot) {
        equipped[slot] = item;
      }
    }
  }

  const playerLevel = safePositiveInt(obj.playerLevel, 1, 1);
  const rawExp = safePositiveInt(obj.playerExp, 0, 0);
  const playerExp = Math.min(rawExp, expRequiredForLevel(playerLevel) - 1);
  const lampLevel = Math.min(MAX_LAMP_LEVEL, safePositiveInt(obj.lampLevel, 1, 1));

  const restored: GameState = {
    saveVersion: SAVE_VERSION,
    playerLevel,
    playerExp: Math.max(0, playerExp),
    gold: safePositiveInt(obj.gold, fallback.gold, 0),
    gems: safePositiveInt(obj.gems, fallback.gems, 0),
    lamps: safePositiveInt(obj.lamps, fallback.lamps, 0),
    lampLevel,
    totalLampsOpened: safePositiveInt(obj.totalLampsOpened, 0, 0),
    equipped,
    pendingEquipment: sanitizeEquipment(obj.pendingEquipment),
    combat: createInitialCombatState(160),
    lastSavedAt:
      typeof obj.lastSavedAt === 'number' && Number.isFinite(obj.lastSavedAt) && obj.lastSavedAt > 0
        ? obj.lastSavedAt
        : nowMs,
    lastOfflineReward: null,
  };

  const stats = calcPlayerStats(restored);
  if (obj.combat && typeof obj.combat === 'object') {
    const c = obj.combat as Record<string, unknown>;
    const stage = Math.min(2000, safePositiveInt(c.stage, 1, 1));
    const wave = Math.max(1, Math.min(3, safePositiveInt(c.wave, 1, 1)));
    const bossLoopFarming = Boolean(c.bossLoopFarming);
    const killsTotal = safePositiveInt(c.killsTotal, 0, 0);
    restored.combat = {
      ...createInitialCombatState(stats.maxHp),
      stage,
      wave,
      isBossFight: false,
      bossLoopFarming,
      playerHp: stats.maxHp,
      enemy: spawnEnemy(stage, false),
      killsTotal,
    };
  } else {
    restored.combat.playerHp = stats.maxHp;
  }

  return restored;
}

/**
 * 端末時計の巻き戻し（負の経過時間）や24時間超過を安全に制御してオフライン放置報酬を計算・適用する。
 */
export function applyOfflineRewards(
  state: GameState,
  nowMs: number,
): OfflineRewardSummary | null {
  const diffMs = nowMs - state.lastSavedAt;
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    state.lastSavedAt = nowMs;
    state.lastOfflineReward = null;
    return null;
  }

  const elapsedSeconds = Math.min(MAX_OFFLINE_SECONDS, Math.floor(diffMs / 1000));
  state.lastSavedAt = nowMs;

  if (elapsedSeconds < MIN_OFFLINE_REWARD_SECONDS) {
    state.lastOfflineReward = null;
    return null;
  }

  const stage = Math.max(1, state.combat.stage);
  const goldPerMin = Math.round(110 * Math.pow(1.16, stage - 1));
  const lampsPerMin = 1.6 + Math.min(4.0, (stage - 1) * 0.12);
  const expPerMin = Math.round(40 * Math.pow(1.1, stage - 1));

  const minutes = elapsedSeconds / 60;
  const gold = Math.max(1, Math.round(goldPerMin * minutes));
  const lamps = Math.max(1, Math.floor(lampsPerMin * minutes));
  const exp = Math.max(1, Math.round(expPerMin * minutes));

  state.gold += gold;
  state.lamps += lamps;
  grantPlayerExp(state, exp);

  const summary: OfflineRewardSummary = {
    elapsedSeconds,
    gold,
    lamps,
    exp,
  };
  state.lastOfflineReward = summary;
  return summary;
}

export function grantPlayerExp(state: GameState, amount: number): number {
  const add = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  if (add <= 0) return 0;

  state.playerExp += add;
  let levelsGained = 0;
  while (state.playerExp >= expRequiredForLevel(state.playerLevel)) {
    state.playerExp -= expRequiredForLevel(state.playerLevel);
    state.playerLevel += 1;
    levelsGained += 1;
    if (levelsGained > 500) break; // 安全ガード
  }
  if (levelsGained > 0) {
    const stats = calcPlayerStats(state);
    state.combat.playerHp = stats.maxHp;
  }
  return levelsGained;
}
