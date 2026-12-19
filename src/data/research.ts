export type ResearchNodeId =
  | 'res_hp'
  | 'res_atk'
  | 'res_def'
  | 'res_lamp_discount'
  | 'res_offline_boost'
  | 'res_key_regen'
  | 'res_gold_boost'
  | 'res_substat_boost';

export interface ResearchNodeDefinition {
  id: ResearchNodeId;
  name: string;
  icon: string;
  maxLevel: number;
  /** Lv1→Lv2基準の必要金貨 */
  baseGoldCost: number;
  /** Lv1→Lv2基準の必要鉱石 */
  baseOreCost: number;
  /** 1レベルあたりの効果値（%） */
  perLevelPct: number;
  effectSummary: string;
}

export const RESEARCH_NODES: readonly ResearchNodeDefinition[] = [
  {
    id: 'res_hp',
    name: '体力基礎研究',
    icon: '❤️',
    maxLevel: 20,
    baseGoldCost: 400,
    baseOreCost: 8,
    perLevelPct: 6,
    effectSummary: '最大HP +6% / Lv',
  },
  {
    id: 'res_atk',
    name: '攻撃基礎研究',
    icon: '⚔️',
    maxLevel: 20,
    baseGoldCost: 400,
    baseOreCost: 8,
    perLevelPct: 6,
    effectSummary: '攻撃力 +6% / Lv',
  },
  {
    id: 'res_def',
    name: '防御基礎研究',
    icon: '🛡️',
    maxLevel: 20,
    baseGoldCost: 350,
    baseOreCost: 6,
    perLevelPct: 6,
    effectSummary: '防御力 +6% / Lv',
  },
  {
    id: 'res_lamp_discount',
    name: 'ランプ節約術',
    icon: '🪔',
    maxLevel: 10,
    baseGoldCost: 600,
    baseOreCost: 12,
    perLevelPct: 2,
    effectSummary: 'ランプ強化費用 -2% / Lv（最大-20%）',
  },
  {
    id: 'res_offline_boost',
    name: '放置効率化',
    icon: '🌙',
    maxLevel: 10,
    baseGoldCost: 500,
    baseOreCost: 10,
    perLevelPct: 5,
    effectSummary: 'オフライン放置報酬 +5% / Lv（最大+50%）',
  },
  {
    id: 'res_key_regen',
    name: '試練鍵鍛造',
    icon: '🔑',
    maxLevel: 10,
    baseGoldCost: 600,
    baseOreCost: 12,
    perLevelPct: 3,
    effectSummary: '試練鍵の回復時間 -3% / Lv（最大-30%）',
  },
  {
    id: 'res_gold_boost',
    name: '黄金錬金術',
    icon: '🪙',
    maxLevel: 15,
    baseGoldCost: 450,
    baseOreCost: 10,
    perLevelPct: 8,
    effectSummary: '戦闘獲得金貨 +8% / Lv',
  },
  {
    id: 'res_substat_boost',
    name: '上級属性研鑽',
    icon: '✨',
    maxLevel: 15,
    baseGoldCost: 700,
    baseOreCost: 14,
    perLevelPct: 0.8,
    effectSummary: '会心/連撃/反撃/技能会心/仲間会心 +0.8% / Lv',
  },
] as const;

export const RESEARCH_MAP: Record<ResearchNodeId, ResearchNodeDefinition> = Object.fromEntries(
  RESEARCH_NODES.map((n) => [n.id, n]),
) as Record<ResearchNodeId, ResearchNodeDefinition>;

export const RESEARCH_NODE_IDS: readonly ResearchNodeId[] = RESEARCH_NODES.map((n) => n.id);
