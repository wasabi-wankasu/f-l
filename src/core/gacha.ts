import {
  COMPANION_MAP,
  COMPANIONS,
  getCompanionsByRarity,
} from '../data/companions';
import {
  GACHA_LEVEL_TABLE,
  MAX_COMPANION_GACHA_LEVEL,
  MAX_SKILL_GACHA_LEVEL,
  type GachaLevelEntry,
} from '../data/gachaTable';
import { GACHA_RARITY_ORDER, type GachaRarity } from '../data/rarities';
import { getSkillsByRarity, SKILL_MAP, SKILLS } from '../data/skills';
import type { PRNG } from './prng';
import type {
  GachaProgressState,
  GachaPullRecord,
  GameState,
  OwnedEntry,
} from './types';

export type GachaBannerType = 'skill' | 'companion';
export type GachaPullCount = 1 | 15 | 35;

export const MAX_EQUIPPED_SLOTS = 5;

export const GACHA_GEM_COST: Record<GachaPullCount, number> = {
  1: 50,
  15: 700,
  35: 1500,
};

export function getMaxGachaLevel(banner: GachaBannerType): number {
  return banner === 'skill' ? MAX_SKILL_GACHA_LEVEL : MAX_COMPANION_GACHA_LEVEL;
}

export function getGachaLevelEntry(banner: GachaBannerType, level: number): GachaLevelEntry {
  const maxLv = getMaxGachaLevel(banner);
  const safe = Number.isFinite(level) ? level : 1;
  const clamped = Math.max(1, Math.min(maxLv, Math.floor(safe)));
  return GACHA_LEVEL_TABLE[clamped - 1]!;
}

export function getNextGachaLevelRequiredPulls(
  banner: GachaBannerType,
  currentLevel: number,
): number | null {
  const maxLv = getMaxGachaLevel(banner);
  if (currentLevel >= maxLv) return null;
  return GACHA_LEVEL_TABLE[currentLevel]!.requiredPulls;
}

export function rollGachaRarity(
  banner: GachaBannerType,
  gacha: GachaProgressState,
  rng: PRNG,
): { rarity: GachaRarity; triggeredPity: boolean } {
  const entry = getGachaLevelEntry(banner, gacha.level);
  const pityLimit = entry.urPityPulls;

  // 本家準拠UR天井チェック（Lv13:5000 / Lv14:3333 / Lv15:2500）
  if (pityLimit !== null && gacha.urPityCount + 1 >= pityLimit) {
    return { rarity: 'UR', triggeredPity: true };
  }

  const roll = rng.next() * 100;
  let acc = 0;
  let lastValid: GachaRarity = 'N';
  for (const r of GACHA_RARITY_ORDER) {
    const rate = entry.rates[r];
    if (rate === undefined || rate <= 0) continue;
    lastValid = r;
    acc += rate;
    if (roll < acc) {
      return { rarity: r, triggeredPity: false };
    }
  }
  return { rarity: lastValid, triggeredPity: false };
}

export function shardsRequiredForUpgrade(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.min(50, lv + 1);
}

export function canAffordGachaPull(
  state: GameState,
  banner: GachaBannerType,
  count: GachaPullCount,
): boolean {
  const sys = banner === 'skill' ? state.skills : state.companions;
  if (sys.tickets >= count) return true;
  const remaining = count - sys.tickets;
  const gemCost =
    sys.tickets === 0 ? GACHA_GEM_COST[count] : Math.round((GACHA_GEM_COST[count] * remaining) / count);
  return state.gems >= gemCost;
}

export function getGachaPullCost(
  state: GameState,
  banner: GachaBannerType,
  count: GachaPullCount,
): { ticketsUsed: number; gemsUsed: number } {
  const sys = banner === 'skill' ? state.skills : state.companions;
  const ticketsUsed = Math.min(sys.tickets, count);
  const remaining = count - ticketsUsed;
  const gemsUsed =
    remaining === 0
      ? 0
      : ticketsUsed === 0
        ? GACHA_GEM_COST[count]
        : Math.max(1, Math.round((GACHA_GEM_COST[count] * remaining) / count));
  return { ticketsUsed, gemsUsed };
}

export interface GachaPullSummary {
  banner: GachaBannerType;
  records: GachaPullRecord[];
  ticketsUsed: number;
  gemsUsed: number;
  levelsGained: number;
}

/**
 * 本家確率・ガチャLv自動上昇・UR天井リセットを完全実装したガチャ抽選関数（DOM非依存）。
 */
export function pullGacha(
  state: GameState,
  banner: GachaBannerType,
  count: GachaPullCount,
  rng: PRNG,
): GachaPullSummary | null {
  const { ticketsUsed, gemsUsed } = getGachaPullCost(state, banner, count);
  const sys = banner === 'skill' ? state.skills : state.companions;
  if (sys.tickets < ticketsUsed || state.gems < gemsUsed) {
    return null;
  }

  sys.tickets -= ticketsUsed;
  state.gems -= gemsUsed;

  const records: GachaPullRecord[] = [];
  const startLv = sys.gacha.level;
  const maxLv = getMaxGachaLevel(banner);

  for (let i = 0; i < count; i++) {
    const { rarity, triggeredPity } = rollGachaRarity(banner, sys.gacha, rng);
    const pool: readonly { id: string }[] =
      banner === 'skill' ? getSkillsByRarity(rarity) : getCompanionsByRarity(rarity);
    const chosen = rng.pick(pool);

    const existing = sys.owned[chosen.id];
    const isNew = !existing;
    if (!existing) {
      sys.owned[chosen.id] = { level: 1, shards: 0 };
    } else {
      existing.shards += 1;
    }

    // UR天井カウント更新（UR排出でリセット）
    if (rarity === 'UR') {
      sys.gacha.urPityCount = 0;
    } else if (getGachaLevelEntry(banner, sys.gacha.level).urPityPulls !== null) {
      sys.gacha.urPityCount += 1;
    }

    // ガチャLv進行
    sys.gacha.totalPulls += 1;
    if (sys.gacha.level < maxLv) {
      sys.gacha.pullsInLevel += 1;
      const req = getNextGachaLevelRequiredPulls(banner, sys.gacha.level);
      if (req !== null && sys.gacha.pullsInLevel >= req) {
        sys.gacha.pullsInLevel -= req;
        sys.gacha.level += 1;
      }
    }

    records.push({
      id: chosen.id,
      rarity,
      isNew,
      triggeredPity,
    });
  }

  // 初入手時、空きスロットがあれば自動装着して即戦力化
  for (const rec of records) {
    if (!rec.isNew) continue;
    if (sys.equippedIds.includes(rec.id)) continue;
    const emptyIdx = sys.equippedIds.indexOf(null);
    if (emptyIdx >= 0) {
      sys.equippedIds[emptyIdx] = rec.id;
    }
  }

  return {
    banner,
    records,
    ticketsUsed,
    gemsUsed,
    levelsGained: sys.gacha.level - startLv,
  };
}

export function upgradeCollectionEntry(owned: Record<string, OwnedEntry>, id: string): number {
  const entry = owned[id];
  if (!entry) return 0;
  let ups = 0;
  while (entry.shards >= shardsRequiredForUpgrade(entry.level)) {
    entry.shards -= shardsRequiredForUpgrade(entry.level);
    entry.level += 1;
    ups += 1;
    if (ups > 200) break;
  }
  return ups;
}

export function upgradeAllCollection(state: GameState, banner: GachaBannerType): number {
  const owned = banner === 'skill' ? state.skills.owned : state.companions.owned;
  let totalUps = 0;
  for (const id of Object.keys(owned)) {
    totalUps += upgradeCollectionEntry(owned, id);
  }
  return totalUps;
}

export function hasUpgradeableCollection(state: GameState, banner: GachaBannerType): boolean {
  const owned = banner === 'skill' ? state.skills.owned : state.companions.owned;
  for (const entry of Object.values(owned)) {
    if (entry.shards >= shardsRequiredForUpgrade(entry.level)) return true;
  }
  return false;
}

export function toggleEquipItem(
  state: GameState,
  banner: GachaBannerType,
  id: string,
): boolean {
  const sys = banner === 'skill' ? state.skills : state.companions;
  if (!sys.owned[id]) return false;

  const existingIdx = sys.equippedIds.indexOf(id);
  if (existingIdx >= 0) {
    sys.equippedIds[existingIdx] = null;
    if (banner === 'skill') {
      state.combat.skillCooldowns[existingIdx] = 0;
    }
    return true;
  }

  const emptyIdx = sys.equippedIds.indexOf(null);
  if (emptyIdx >= 0) {
    sys.equippedIds[emptyIdx] = id;
    if (banner === 'skill') {
      state.combat.skillCooldowns[emptyIdx] = 0;
    }
    return true;
  }

  // 満枠なら末尾スロットと入れ替え
  sys.equippedIds[MAX_EQUIPPED_SLOTS - 1] = id;
  if (banner === 'skill') {
    state.combat.skillCooldowns[MAX_EQUIPPED_SLOTS - 1] = 0;
  }
  return true;
}

export function autoEquipBest(state: GameState, banner: GachaBannerType): number {
  const sys = banner === 'skill' ? state.skills : state.companions;
  const ownedIds = Object.keys(sys.owned);
  if (ownedIds.length === 0) return 0;

  const scoreOf = (id: string): number => {
    const entry = sys.owned[id];
    if (!entry) return 0;
    if (banner === 'skill') {
      const def = SKILL_MAP[id];
      if (!def) return 0;
      const rRank = GACHA_RARITY_ORDER.indexOf(def.rarity) + 1;
      return rRank * 100 + entry.level * 12 + def.basePower * 5;
    }
    const def = COMPANION_MAP[id];
    if (!def) return 0;
    const rRank = GACHA_RARITY_ORDER.indexOf(def.rarity) + 1;
    return rRank * 100 + entry.level * 12 + def.atkRatio * def.aspd * 60;
  };

  const sorted = [...ownedIds].sort((a, b) => scoreOf(b) - scoreOf(a)).slice(0, MAX_EQUIPPED_SLOTS);
  const nextSlots: (string | null)[] = Array.from({ length: MAX_EQUIPPED_SLOTS }, (_, i) => sorted[i] ?? null);
  sys.equippedIds = nextSlots;
  if (banner === 'skill') {
    state.combat.skillCooldowns = Array.from({ length: MAX_EQUIPPED_SLOTS }, () => 0);
  }
  return sorted.length;
}

/**
 * 全所持技能の所持効果（ATK% 加算合計）を計算する。
 */
export function calcOwnedSkillsAtkPct(state: Pick<GameState, 'skills'>): number {
  let total = 0;
  for (const def of SKILLS) {
    const entry = state.skills.owned[def.id];
    if (!entry) continue;
    total += def.ownedAtkPct * (1 + (entry.level - 1) * 0.25);
  }
  return Number(total.toFixed(1));
}

/**
 * 全所持仲間の所持効果（HP% 加算合計）を計算する。
 */
export function calcOwnedCompanionsHpPct(state: Pick<GameState, 'companions'>): number {
  let total = 0;
  for (const def of COMPANIONS) {
    const entry = state.companions.owned[def.id];
    if (!entry) continue;
    total += def.ownedHpPct * (1 + (entry.level - 1) * 0.25);
  }
  return Number(total.toFixed(1));
}
