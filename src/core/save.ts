import { COMPANION_MAP } from '../data/companions';
import { MAX_COMPANION_GACHA_LEVEL, MAX_SKILL_GACHA_LEVEL } from '../data/gachaTable';
import { JOBS, type JobId } from '../data/jobs';
import { MAX_LAMP_LEVEL } from '../data/lampTable';
import { RARITY_META, type EquipmentRarity } from '../data/rarities';
import { RELIC_MAP, RELIC_MAX_LEVEL, RELIC_SLOTS, type RelicSlot } from '../data/relics';
import { RESEARCH_MAP, RESEARCH_NODE_IDS } from '../data/research';
import { SKILL_MAP } from '../data/skills';
import { createInitialCombatState, MAX_STAGE, MAX_STAGE_EXPONENT, spawnEnemy } from './combat';
import { DUNGEON_KEY_REGEN_SEC, DUNGEON_MAX_KEYS, regenDungeonKeys } from './dungeons';
import { calcItemPower, calcPlayerStats, expRequiredForLevel } from './equipment';
import { MAX_EQUIPPED_SLOTS } from './gacha';
import { calcResearchBonuses, createInitialResearchLevels } from './research';
import {
  EQUIPMENT_SLOTS,
  SUB_STAT_TYPES,
  type AutoLampConfig,
  type CompanionSystemState,
  type DungeonProgress,
  type DungeonsState,
  type EquipmentItem,
  type EquipmentSlot,
  type GachaProgressState,
  type GameState,
  type LampAttributeFilter,
  type MissionProgress,
  type OfflineRewardSummary,
  type OwnedEntry,
  type RelicsState,
  type ResearchState,
  type SettingsState,
  type SkillSystemState,
  type SubStat,
  type SubStatType,
} from './types';

export const SAVE_VERSION = 4;
export const MAX_OFFLINE_SECONDS = 24 * 60 * 60;
export const MIN_OFFLINE_REWARD_SECONDS = 60;

function safePositiveInt(v: unknown, fallback: number, min = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.floor(v));
}

function sanitizeSubStatArray(raw: unknown, maxLen: number): SubStatType[] {
  if (!Array.isArray(raw)) return [];
  const result: SubStatType[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && SUB_STAT_TYPES.includes(item as SubStatType)) {
      const typed = item as SubStatType;
      if (!result.includes(typed)) {
        result.push(typed);
        if (result.length >= maxLen) break;
      }
    }
  }
  return result;
}

function sanitizeAutoLamp(raw: unknown): AutoLampConfig {
  const defaults: AutoLampConfig = {
    enabled: false,
    minRarity: 'SR',
    stopOnPowerUp: true,
    desiredSubStats: [],
  };
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  const minRarity =
    typeof obj.minRarity === 'string' && obj.minRarity in RARITY_META
      ? (obj.minRarity as EquipmentRarity)
      : defaults.minRarity;
  return {
    enabled: false,
    minRarity,
    stopOnPowerUp: typeof obj.stopOnPowerUp === 'boolean' ? obj.stopOnPowerUp : true,
    desiredSubStats: sanitizeSubStatArray(obj.desiredSubStats, 4),
  };
}

function sanitizeLampFilter(raw: unknown): LampAttributeFilter {
  if (!raw || typeof raw !== 'object') return { excludedSubStats: [] };
  const obj = raw as Record<string, unknown>;
  return {
    excludedSubStats: sanitizeSubStatArray(obj.excludedSubStats, 3),
  };
}

function sanitizeMission(raw: unknown): MissionProgress {
  if (!raw || typeof raw !== 'object') {
    return { currentIndex: 0, baselineValue: 0, completedTotal: 0 };
  }
  const obj = raw as Record<string, unknown>;
  return {
    currentIndex: safePositiveInt(obj.currentIndex, 0, 0),
    baselineValue: safePositiveInt(obj.baselineValue, 0, 0),
    completedTotal: safePositiveInt(obj.completedTotal, 0, 0),
  };
}

function sanitizeGachaProgress(raw: unknown, maxLevel: number): GachaProgressState {
  if (!raw || typeof raw !== 'object') {
    return { level: 1, pullsInLevel: 0, totalPulls: 0, urPityCount: 0 };
  }
  const obj = raw as Record<string, unknown>;
  return {
    level: Math.min(maxLevel, safePositiveInt(obj.level, 1, 1)),
    pullsInLevel: safePositiveInt(obj.pullsInLevel, 0, 0),
    totalPulls: safePositiveInt(obj.totalPulls, 0, 0),
    urPityCount: safePositiveInt(obj.urPityCount, 0, 0),
  };
}

function sanitizeOwnedMap(
  raw: unknown,
  validMap: Record<string, unknown>,
): Record<string, OwnedEntry> {
  const result: Record<string, OwnedEntry> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!(id in validMap) || !entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    result[id] = {
      level: Math.min(200, safePositiveInt(obj.level, 1, 1)),
      shards: safePositiveInt(obj.shards, 0, 0),
    };
  }
  return result;
}

function sanitizeEquippedIds(
  raw: unknown,
  owned: Record<string, OwnedEntry>,
): (string | null)[] {
  const slots: (string | null)[] = Array.from({ length: MAX_EQUIPPED_SLOTS }, () => null);
  if (!Array.isArray(raw)) return slots;
  const seen = new Set<string>();
  for (let i = 0; i < MAX_EQUIPPED_SLOTS; i++) {
    const val = raw[i];
    if (typeof val === 'string' && val in owned && !seen.has(val)) {
      slots[i] = val;
      seen.add(val);
    }
  }
  return slots;
}

function createDefaultSkills(): SkillSystemState {
  return {
    gacha: { level: 1, pullsInLevel: 0, totalPulls: 0, urPityCount: 0 },
    tickets: 5,
    owned: {
      sk_slime_bomb: { level: 1, shards: 0 },
    },
    equippedIds: ['sk_slime_bomb', null, null, null, null],
    autoCast: true,
  };
}

function createDefaultCompanions(): CompanionSystemState {
  return {
    gacha: { level: 1, pullsInLevel: 0, totalPulls: 0, urPityCount: 0 },
    tickets: 5,
    owned: {
      pal_chick: { level: 1, shards: 0 },
    },
    equippedIds: ['pal_chick', null, null, null, null],
  };
}

function createDefaultRelics(): RelicsState {
  return {
    shards: 25,
    levels: {},
    equipped: {},
  };
}

function createDefaultResearch(): ResearchState {
  return {
    ore: 20,
    levels: createInitialResearchLevels(),
  };
}

function createDefaultSettings(): SettingsState {
  return {
    sfxEnabled: true,
  };
}

function createDefaultDungeons(): DungeonsState {
  return {
    lamp_thief: { keys: 3, clearedFloor: 0, keyRegenRemainderSec: 0 },
    lava_beast: { keys: 3, clearedFloor: 0, keyRegenRemainderSec: 0 },
    ancient_vault: { keys: 3, clearedFloor: 0, keyRegenRemainderSec: 0 },
    bossDefeatsSinceKeyBonus: 0,
  };
}

function sanitizeSkillSystem(raw: unknown): SkillSystemState {
  const def = createDefaultSkills();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const owned = sanitizeOwnedMap(obj.owned, SKILL_MAP);
  return {
    gacha: sanitizeGachaProgress(obj.gacha, MAX_SKILL_GACHA_LEVEL),
    tickets: safePositiveInt(obj.tickets, def.tickets, 0),
    owned,
    equippedIds: sanitizeEquippedIds(obj.equippedIds, owned),
    autoCast: typeof obj.autoCast === 'boolean' ? obj.autoCast : true,
  };
}

function sanitizeCompanionSystem(raw: unknown): CompanionSystemState {
  const def = createDefaultCompanions();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const owned = sanitizeOwnedMap(obj.owned, COMPANION_MAP);
  return {
    gacha: sanitizeGachaProgress(obj.gacha, MAX_COMPANION_GACHA_LEVEL),
    tickets: safePositiveInt(obj.tickets, def.tickets, 0),
    owned,
    equippedIds: sanitizeEquippedIds(obj.equippedIds, owned),
  };
}

function sanitizeRelics(raw: unknown): RelicsState {
  const def = createDefaultRelics();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const levels: Record<string, number> = {};
  if (obj.levels && typeof obj.levels === 'object') {
    for (const [id, lv] of Object.entries(obj.levels as Record<string, unknown>)) {
      if (!(id in RELIC_MAP)) continue;
      const safeLv = Math.min(RELIC_MAX_LEVEL, safePositiveInt(lv, 0, 0));
      if (safeLv > 0) levels[id] = safeLv;
    }
  }

  const equipped: Partial<Record<RelicSlot, string>> = {};
  if (obj.equipped && typeof obj.equipped === 'object') {
    const eqObj = obj.equipped as Record<string, unknown>;
    for (const slot of RELIC_SLOTS) {
      const rid = eqObj[slot];
      if (typeof rid === 'string' && RELIC_MAP[rid]?.slot === slot && (levels[rid] ?? 0) > 0) {
        equipped[slot] = rid;
      }
    }
  }

  return {
    shards: safePositiveInt(obj.shards, def.shards, 0),
    levels,
    equipped,
  };
}

function sanitizeResearch(raw: unknown): ResearchState {
  const def = createDefaultResearch();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const levels = createInitialResearchLevels();
  if (obj.levels && typeof obj.levels === 'object') {
    const lvObj = obj.levels as Record<string, unknown>;
    for (const id of RESEARCH_NODE_IDS) {
      levels[id] = Math.min(RESEARCH_MAP[id].maxLevel, safePositiveInt(lvObj[id], 0, 0));
    }
  }
  return {
    ore: safePositiveInt(obj.ore, def.ore, 0),
    levels,
  };
}

function sanitizeSettings(raw: unknown): SettingsState {
  if (!raw || typeof raw !== 'object') return createDefaultSettings();
  const obj = raw as Record<string, unknown>;
  return {
    sfxEnabled: typeof obj.sfxEnabled === 'boolean' ? obj.sfxEnabled : true,
  };
}

function sanitizeDungeonProgress(raw: unknown): DungeonProgress {
  if (!raw || typeof raw !== 'object') {
    return { keys: 3, clearedFloor: 0, keyRegenRemainderSec: 0 };
  }
  const obj = raw as Record<string, unknown>;
  return {
    keys: Math.min(DUNGEON_MAX_KEYS, safePositiveInt(obj.keys, 3, 0)),
    clearedFloor: Math.min(500, safePositiveInt(obj.clearedFloor, 0, 0)),
    keyRegenRemainderSec: Math.min(
      DUNGEON_KEY_REGEN_SEC - 1,
      safePositiveInt(obj.keyRegenRemainderSec, 0, 0),
    ),
  };
}

function sanitizeDungeons(raw: unknown): DungeonsState {
  if (!raw || typeof raw !== 'object') return createDefaultDungeons();
  const obj = raw as Record<string, unknown>;
  return {
    lamp_thief: sanitizeDungeonProgress(obj.lamp_thief),
    lava_beast: sanitizeDungeonProgress(obj.lava_beast),
    ancient_vault: sanitizeDungeonProgress(obj.ancient_vault),
    bossDefeatsSinceKeyBonus: Math.min(4, safePositiveInt(obj.bossDefeatsSinceKeyBonus, 0, 0)),
  };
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
    jobId: 'adventurer',
    gold: 600,
    gems: 800,
    lamps: 35,
    lampLevel: 1,
    totalLampsOpened: 0,
    totalEquipsChanged: 0,
    equipped: {},
    pendingEquipment: null,
    autoLamp: {
      enabled: false,
      minRarity: 'SR',
      stopOnPowerUp: true,
      desiredSubStats: [],
    },
    lampFilter: {
      excludedSubStats: [],
    },
    mission: {
      currentIndex: 0,
      baselineValue: 0,
      completedTotal: 0,
    },
    skills: createDefaultSkills(),
    companions: createDefaultCompanions(),
    relics: createDefaultRelics(),
    research: createDefaultResearch(),
    settings: createDefaultSettings(),
    dungeons: createDefaultDungeons(),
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
    autoLamp: {
      ...state.autoLamp,
      enabled: false,
    },
    combat: {
      ...state.combat,
      damageEvents: [],
      activeSkillVfx: null,
    },
  };
  return JSON.stringify(payload);
}

export type SaveValidationResult =
  | { ok: true; state: GameState }
  | { ok: false; error: string };

/**
 * インポート用 JSON の厳格検証。不正・破損 JSON は現在セーブを上書きせず安全に拒否する。
 */
export function validateSaveJson(rawJson: string, nowMs: number): SaveValidationResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, error: 'セーブJSONが空です。' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'JSON構文が不正です（コピー漏れを確認してください）。' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'セーブデータの形式が不正です（オブジェクトではありません）。' };
  }
  const obj = parsed as Record<string, unknown>;
  const hasRequiredKeys =
    typeof obj.saveVersion === 'number' &&
    Number.isFinite(obj.saveVersion) &&
    obj.saveVersion >= 1 &&
    typeof obj.playerLevel === 'number' &&
    Number.isFinite(obj.playerLevel) &&
    obj.playerLevel >= 1 &&
    typeof obj.gold === 'number' &&
    Number.isFinite(obj.gold) &&
    typeof obj.lampLevel === 'number' &&
    Number.isFinite(obj.lampLevel) &&
    obj.lampLevel >= 1;

  if (!hasRequiredKeys) {
    return {
      ok: false,
      error: '必須キー（saveVersion / playerLevel / gold / lampLevel）が不足または不正です。',
    };
  }

  return { ok: true, state: deserializeSave(rawJson, nowMs) };
}

/**
 * v1 / v2 / v3 セーブからの安全な v4 マイグレーション、破損JSON・欠損フィールド・不正数値へのフォールバック。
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

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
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
  const rawJob = obj.jobId;
  const jobId: JobId =
    typeof rawJob === 'string' && rawJob in JOBS ? (rawJob as JobId) : 'adventurer';

  const restored: GameState = {
    saveVersion: SAVE_VERSION,
    playerLevel,
    playerExp: Math.max(0, playerExp),
    jobId,
    gold: safePositiveInt(obj.gold, fallback.gold, 0),
    gems: safePositiveInt(obj.gems, fallback.gems, 0),
    lamps: safePositiveInt(obj.lamps, fallback.lamps, 0),
    lampLevel,
    totalLampsOpened: safePositiveInt(obj.totalLampsOpened, 0, 0),
    totalEquipsChanged: safePositiveInt(obj.totalEquipsChanged, 0, 0),
    equipped,
    pendingEquipment: sanitizeEquipment(obj.pendingEquipment),
    autoLamp: sanitizeAutoLamp(obj.autoLamp),
    lampFilter: sanitizeLampFilter(obj.lampFilter),
    mission: sanitizeMission(obj.mission),
    skills: sanitizeSkillSystem(obj.skills),
    companions: sanitizeCompanionSystem(obj.companions),
    relics: sanitizeRelics(obj.relics),
    research: sanitizeResearch(obj.research),
    settings: sanitizeSettings(obj.settings),
    dungeons: sanitizeDungeons(obj.dungeons),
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
    const stage = Math.min(MAX_STAGE, safePositiveInt(c.stage, 1, 1));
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
 * オフライン放置報酬（最大24時間上限・時計巻き戻し安全・研究ツリーの放置報酬UP＆鍵回復加速を完全反映）。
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

  const dungeonKeysRestored = regenDungeonKeys(state, elapsedSeconds);

  if (elapsedSeconds < MIN_OFFLINE_REWARD_SECONDS) {
    state.lastOfflineReward = null;
    return null;
  }

  const stage = Math.max(1, Math.min(MAX_STAGE, state.combat.stage));
  const expPow = Math.min(stage - 1, MAX_STAGE_EXPONENT);
  const boostMult = 1 + calcResearchBonuses(state.research).offlineBoostRate;

  const goldPerMin = Math.round(110 * Math.pow(1.16, expPow) * boostMult);
  const lampsPerMin = (1.6 + Math.min(4.0, (stage - 1) * 0.12)) * boostMult;
  const expPerMin = Math.round(40 * Math.pow(1.1, expPow) * boostMult);
  const orePerMin = 0.7 * boostMult;

  const minutes = elapsedSeconds / 60;
  const gold = Math.max(1, Math.round(goldPerMin * minutes));
  const lamps = Math.max(1, Math.floor(lampsPerMin * minutes));
  const exp = Math.max(1, Math.round(expPerMin * minutes));
  const ore = Math.max(1, Math.floor(orePerMin * minutes));

  state.gold += gold;
  state.lamps += lamps;
  state.research.ore += ore;
  grantPlayerExp(state, exp);

  const summary: OfflineRewardSummary = {
    elapsedSeconds,
    gold,
    lamps,
    exp,
    ore,
    dungeonKeysRestored,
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
    if (levelsGained > 500) break;
  }
  if (levelsGained > 0) {
    const stats = calcPlayerStats(state);
    state.combat.playerHp = stats.maxHp;
  }
  return levelsGained;
}
