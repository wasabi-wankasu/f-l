import {
  RESEARCH_MAP,
  RESEARCH_NODE_IDS,
  RESEARCH_NODES,
  type ResearchNodeId,
} from '../data/research';
import type { GameState, ResearchState } from './types';

export interface ResearchBonuses {
  hpPct: number;
  atkPct: number;
  defPct: number;
  /** ランプ強化費用割引率 (0..0.20) */
  lampDiscountRate: number;
  /** オフライン放置報酬増加率 (0..0.50) */
  offlineBoostRate: number;
  /** 試練鍵の回復時間短縮率 (0..0.30) */
  keyRegenSpeedRate: number;
  /** 撃破獲得金貨増加率 */
  goldBoostRate: number;
  /** 会心/連撃/反撃/技能会心/仲間会心 の一律底上げ (%) */
  subStatFlatBonus: number;
}

export function createInitialResearchLevels(): Record<ResearchNodeId, number> {
  return {
    res_hp: 0,
    res_atk: 0,
    res_def: 0,
    res_lamp_discount: 0,
    res_offline_boost: 0,
    res_key_regen: 0,
    res_gold_boost: 0,
    res_substat_boost: 0,
  };
}

export function getResearchUpgradeCost(
  nodeId: ResearchNodeId,
  currentLevel: number,
): { gold: number; ore: number } | null {
  const def = RESEARCH_MAP[nodeId];
  if (!def || currentLevel >= def.maxLevel) return null;
  const lv = Math.max(0, Math.floor(currentLevel));
  const gold = Math.round(def.baseGoldCost * Math.pow(1.48, lv));
  const ore = Math.round(def.baseOreCost * Math.pow(1.32, lv));
  return { gold, ore };
}

export function upgradeResearchNode(state: GameState, nodeId: ResearchNodeId): boolean {
  const curLv = state.research.levels[nodeId] ?? 0;
  const cost = getResearchUpgradeCost(nodeId, curLv);
  if (!cost) return false;
  if (state.gold < cost.gold || state.research.ore < cost.ore) return false;

  state.gold -= cost.gold;
  state.research.ore -= cost.ore;
  state.research.levels[nodeId] = curLv + 1;
  return true;
}

export function calcResearchBonuses(research: ResearchState): ResearchBonuses {
  const lv = (id: ResearchNodeId) => Math.max(0, research.levels[id] ?? 0);
  return {
    hpPct: lv('res_hp') * RESEARCH_MAP.res_hp.perLevelPct,
    atkPct: lv('res_atk') * RESEARCH_MAP.res_atk.perLevelPct,
    defPct: lv('res_def') * RESEARCH_MAP.res_def.perLevelPct,
    lampDiscountRate: Math.min(0.2, (lv('res_lamp_discount') * RESEARCH_MAP.res_lamp_discount.perLevelPct) / 100),
    offlineBoostRate: Math.min(0.5, (lv('res_offline_boost') * RESEARCH_MAP.res_offline_boost.perLevelPct) / 100),
    keyRegenSpeedRate: Math.min(0.3, (lv('res_key_regen') * RESEARCH_MAP.res_key_regen.perLevelPct) / 100),
    goldBoostRate: (lv('res_gold_boost') * RESEARCH_MAP.res_gold_boost.perLevelPct) / 100,
    subStatFlatBonus: Number((lv('res_substat_boost') * RESEARCH_MAP.res_substat_boost.perLevelPct).toFixed(1)),
  };
}

export function hasAffordableResearch(state: Pick<GameState, 'gold' | 'research'>): boolean {
  for (const id of RESEARCH_NODE_IDS) {
    const cost = getResearchUpgradeCost(id, state.research.levels[id] ?? 0);
    if (cost && state.gold >= cost.gold && state.research.ore >= cost.ore) {
      return true;
    }
  }
  return false;
}

export { RESEARCH_NODES };
