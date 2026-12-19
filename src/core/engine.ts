import { getNextLampUpgradeCost, MAX_LAMP_LEVEL } from '../data/lampTable';
import { RARITY_META } from '../data/rarities';
import { spawnEnemy } from './combat';
import {
  calcPlayerStats,
  getUnlockedFilterSlots,
  rollEquipment,
  shouldStopAutoLamp,
} from './equipment';
import type { PRNG } from './prng';
import { calcResearchBonuses } from './research';
import { grantPlayerExp } from './save';
import type {
  AutoLampSessionStats,
  EquipmentItem,
  GameState,
  SubStatType,
} from './types';

export interface SellResult {
  goldGained: number;
  expGained: number;
  levelsGained: number;
}

export type AutoLampStepResult =
  | { action: 'out_of_lamps' }
  | { action: 'stopped_pending'; item: EquipmentItem }
  | { action: 'stopped_match'; item: EquipmentItem }
  | { action: 'auto_sold'; item: EquipmentItem; sellResult: SellResult };

export function rubLamp(state: GameState, rng: PRNG): EquipmentItem | null {
  if (state.pendingEquipment !== null) return state.pendingEquipment;
  if (state.lamps <= 0) return null;

  state.lamps -= 1;
  state.totalLampsOpened += 1;
  const item = rollEquipment(
    state.lampLevel,
    state.playerLevel,
    rng,
    state.totalLampsOpened,
    state.lampFilter.excludedSubStats,
  );
  state.pendingEquipment = item;
  return item;
}

function sellItemValue(state: GameState, item: EquipmentItem): SellResult {
  const meta = RARITY_META[item.rarity];
  state.gold += meta.sellGold;
  const levelsGained = grantPlayerExp(state, meta.sellExp);
  return {
    goldGained: meta.sellGold,
    expGained: meta.sellExp,
    levelsGained,
  };
}

/**
 * オートランプを1回進める純粋関数。
 * 停止条件に一致すれば pendingEquipment に保持して自動停止し、一致しなければ即売却する。
 */
export function stepAutoLamp(
  state: GameState,
  rng: PRNG,
  session?: AutoLampSessionStats,
): AutoLampStepResult {
  if (state.pendingEquipment !== null) {
    state.autoLamp.enabled = false;
    return { action: 'stopped_pending', item: state.pendingEquipment };
  }
  if (state.lamps <= 0) {
    state.autoLamp.enabled = false;
    return { action: 'out_of_lamps' };
  }

  state.lamps -= 1;
  state.totalLampsOpened += 1;
  const candidate = rollEquipment(
    state.lampLevel,
    state.playerLevel,
    rng,
    state.totalLampsOpened,
    state.lampFilter.excludedSubStats,
  );

  if (shouldStopAutoLamp(state, candidate)) {
    state.pendingEquipment = candidate;
    state.autoLamp.enabled = false;
    return { action: 'stopped_match', item: candidate };
  }

  const sellResult = sellItemValue(state, candidate);
  if (session) {
    session.soldCount += 1;
    session.goldGained += sellResult.goldGained;
    session.expGained += sellResult.expGained;
    session.levelsGained += sellResult.levelsGained;
  }
  return { action: 'auto_sold', item: candidate, sellResult };
}

export function toggleExcludedSubStat(state: GameState, stat: SubStatType): boolean {
  const maxSlots = getUnlockedFilterSlots(state.lampLevel);
  const list = state.lampFilter.excludedSubStats;
  const idx = list.indexOf(stat);
  if (idx >= 0) {
    list.splice(idx, 1);
    return true;
  }
  if (list.length >= maxSlots) {
    return false;
  }
  list.push(stat);
  return true;
}

export function equipPending(state: GameState): SellResult | null {
  const pending = state.pendingEquipment;
  if (!pending) return null;

  const previous = state.equipped[pending.slot] ?? null;
  state.equipped[pending.slot] = pending;
  state.pendingEquipment = null;
  state.totalEquipsChanged += 1;

  let result: SellResult = { goldGained: 0, expGained: 0, levelsGained: 0 };
  if (previous) {
    result = sellItemValue(state, previous);
  }

  const stats = calcPlayerStats(state);
  state.combat.playerHp = Math.min(
    stats.maxHp,
    state.combat.playerHp + Math.round(stats.maxHp * 0.15),
  );
  return result;
}

export function sellPending(state: GameState): SellResult | null {
  const pending = state.pendingEquipment;
  if (!pending) return null;

  state.pendingEquipment = null;
  return sellItemValue(state, pending);
}

export function getEffectiveLampUpgradeCost(
  state: Pick<GameState, 'lampLevel' | 'research'>,
): number | null {
  const base = getNextLampUpgradeCost(state.lampLevel);
  if (base === null) return null;
  const discount = calcResearchBonuses(state.research).lampDiscountRate;
  return Math.max(1, Math.round(base * (1 - discount)));
}

export function upgradeLamp(state: GameState): boolean {
  if (state.lampLevel >= MAX_LAMP_LEVEL) return false;
  const cost = getEffectiveLampUpgradeCost(state);
  if (cost === null || state.gold < cost) return false;

  state.gold -= cost;
  state.lampLevel += 1;
  return true;
}

export function challengeBoss(state: GameState): boolean {
  if (state.combat.isBossFight) return false;
  const stats = calcPlayerStats(state);
  state.combat.bossLoopFarming = false;
  state.combat.isBossFight = true;
  state.combat.playerHp = stats.maxHp;
  state.combat.playerAttackTimer = 0;
  state.combat.playerStunTimer = 0;
  state.combat.enemy = spawnEnemy(state.combat.stage, true);
  return true;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e15) return `${sign}${(abs / 1e15).toFixed(2)}Qa`;
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e4) return `${sign}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${Math.floor(abs).toLocaleString('en-US')}`;
}
