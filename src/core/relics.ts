import {
  RELIC_MAP,
  RELIC_MAX_LEVEL,
  RELIC_SLOTS,
  RELICS,
  type RelicDefinition,
} from '../data/relics';
import type { GameState, RelicsState } from './types';

export interface RelicBonusSummary {
  ownedAtkPct: number;
  ownedHpPct: number;
  ownedDefPct: number;
  bossDmgPct: number;
  critDmgPct: number;
  comboDmgPct: number;
  counterDmgPct: number;
  skillDmgPct: number;
  palDmgPct: number;
  goldGainPct: number;
}

export function getRelicUpgradeShardCost(def: RelicDefinition, currentLevel: number): number | null {
  if (currentLevel <= 0) return def.unlockShardCost;
  if (currentLevel >= RELIC_MAX_LEVEL) return null;
  return Math.round(def.unlockShardCost * (0.65 + currentLevel * 0.45));
}

export function unlockOrUpgradeRelic(state: GameState, relicId: string): boolean {
  const def = RELIC_MAP[relicId];
  if (!def) return false;
  const curLv = state.relics.levels[relicId] ?? 0;
  const cost = getRelicUpgradeShardCost(def, curLv);
  if (cost === null || state.relics.shards < cost) return false;

  state.relics.shards -= cost;
  state.relics.levels[relicId] = curLv + 1;

  // 初解放時、該当スロットが空なら自動装着
  if (curLv === 0 && !state.relics.equipped[def.slot]) {
    state.relics.equipped[def.slot] = relicId;
  }
  return true;
}

export function equipRelic(state: GameState, relicId: string): boolean {
  const def = RELIC_MAP[relicId];
  if (!def) return false;
  if ((state.relics.levels[relicId] ?? 0) <= 0) return false;

  if (state.relics.equipped[def.slot] === relicId) {
    delete state.relics.equipped[def.slot];
  } else {
    state.relics.equipped[def.slot] = relicId;
  }
  return true;
}

export function calcRelicBonuses(relics: RelicsState): RelicBonusSummary {
  const sum: RelicBonusSummary = {
    ownedAtkPct: 0,
    ownedHpPct: 0,
    ownedDefPct: 0,
    bossDmgPct: 0,
    critDmgPct: 0,
    comboDmgPct: 0,
    counterDmgPct: 0,
    skillDmgPct: 0,
    palDmgPct: 0,
    goldGainPct: 0,
  };

  // 1. 全解放済み遺物の「所持効果」
  for (const def of RELICS) {
    const lv = relics.levels[def.id] ?? 0;
    if (lv <= 0) continue;
    const pct = def.ownedStatBasePct * (1 + (lv - 1) * 0.2);
    if (def.ownedStatKind === 'atk') sum.ownedAtkPct += pct;
    else if (def.ownedStatKind === 'hp') sum.ownedHpPct += pct;
    else sum.ownedDefPct += pct;
  }

  // 2. 6部位に装着中の「固有効果」
  for (const slot of RELIC_SLOTS) {
    const rid = relics.equipped[slot];
    if (!rid) continue;
    const lv = relics.levels[rid] ?? 0;
    const def = RELIC_MAP[rid];
    if (!def || lv <= 0) continue;
    const scale = 1 + (lv - 1) * 0.12;
    const fx = def.equipEffect;
    if (fx.bossDmgPct) sum.bossDmgPct += fx.bossDmgPct * scale;
    if (fx.critDmgPct) sum.critDmgPct += fx.critDmgPct * scale;
    if (fx.comboDmgPct) sum.comboDmgPct += fx.comboDmgPct * scale;
    if (fx.counterDmgPct) sum.counterDmgPct += fx.counterDmgPct * scale;
    if (fx.skillDmgPct) sum.skillDmgPct += fx.skillDmgPct * scale;
    if (fx.palDmgPct) sum.palDmgPct += fx.palDmgPct * scale;
    if (fx.goldGainPct) sum.goldGainPct += fx.goldGainPct * scale;
  }

  return {
    ownedAtkPct: Number(sum.ownedAtkPct.toFixed(1)),
    ownedHpPct: Number(sum.ownedHpPct.toFixed(1)),
    ownedDefPct: Number(sum.ownedDefPct.toFixed(1)),
    bossDmgPct: Number(sum.bossDmgPct.toFixed(1)),
    critDmgPct: Number(sum.critDmgPct.toFixed(1)),
    comboDmgPct: Number(sum.comboDmgPct.toFixed(1)),
    counterDmgPct: Number(sum.counterDmgPct.toFixed(1)),
    skillDmgPct: Number(sum.skillDmgPct.toFixed(1)),
    palDmgPct: Number(sum.palDmgPct.toFixed(1)),
    goldGainPct: Number(sum.goldGainPct.toFixed(1)),
  };
}

export function hasAffordableRelicAction(state: Pick<GameState, 'relics'>): boolean {
  for (const def of RELICS) {
    const curLv = state.relics.levels[def.id] ?? 0;
    const cost = getRelicUpgradeShardCost(def, curLv);
    if (cost !== null && state.relics.shards >= cost) return true;
  }
  return false;
}
