import { getNextLampUpgradeCost, MAX_LAMP_LEVEL } from '../data/lampTable';
import { RARITY_META } from '../data/rarities';
import { spawnEnemy } from './combat';
import { calcPlayerStats, rollEquipment } from './equipment';
import type { PRNG } from './prng';
import { grantPlayerExp } from './save';
import type { EquipmentItem, GameState } from './types';

export interface SellResult {
  goldGained: number;
  expGained: number;
  levelsGained: number;
}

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

export function equipPending(state: GameState): SellResult | null {
  const pending = state.pendingEquipment;
  if (!pending) return null;

  const previous = state.equipped[pending.slot] ?? null;
  state.equipped[pending.slot] = pending;
  state.pendingEquipment = null;

  let result: SellResult = { goldGained: 0, expGained: 0, levelsGained: 0 };
  if (previous) {
    result = sellItemValue(state, previous);
  }

  const stats = calcPlayerStats(state);
  state.combat.playerHp = Math.min(stats.maxHp, state.combat.playerHp + Math.round(stats.maxHp * 0.15));
  return result;
}

export function sellPending(state: GameState): SellResult | null {
  const pending = state.pendingEquipment;
  if (!pending) return null;

  state.pendingEquipment = null;
  return sellItemValue(state, pending);
}

export function upgradeLamp(state: GameState): boolean {
  if (state.lampLevel >= MAX_LAMP_LEVEL) return false;
  const cost = getNextLampUpgradeCost(state.lampLevel);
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
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${Math.floor(abs).toLocaleString('en-US')}`;
}
