import { formatStageLabel } from './combat';
import { EQUIPMENT_SLOTS, type GameState, type MissionKind } from './types';

export interface MissionDefinition {
  index: number;
  kind: MissionKind;
  title: string;
  target: number;
  /** trueなら現在累計値を直接評価、falseなら baselineValue からの増分で評価 */
  isAbsolute: boolean;
  rewardLamps: number;
  rewardGold: number;
  rewardGems: number;
}

export interface MissionStatus {
  definition: MissionDefinition;
  current: number;
  target: number;
  claimable: boolean;
}

const STORY_MISSIONS: readonly Omit<MissionDefinition, 'index'>[] = [
  {
    kind: 'open_lamps',
    title: 'ランプを5回磨く',
    target: 5,
    isAbsolute: true,
    rewardLamps: 12,
    rewardGold: 400,
    rewardGems: 150,
  },
  {
    kind: 'equip_slots',
    title: '装備を3部位装着する',
    target: 3,
    isAbsolute: true,
    rewardLamps: 15,
    rewardGold: 700,
    rewardGems: 200,
  },
  {
    kind: 'clear_stage',
    title: 'ステージ 1-1 ボスを撃破',
    target: 2,
    isAbsolute: true,
    rewardLamps: 20,
    rewardGold: 2_500,
    rewardGems: 350,
  },
  {
    kind: 'lamp_level',
    title: 'ランプを Lv.2 へ強化',
    target: 2,
    isAbsolute: true,
    rewardLamps: 25,
    rewardGold: 1_500,
    rewardGems: 300,
  },
  {
    kind: 'kill_enemies',
    title: '敵を25体討伐する',
    target: 25,
    isAbsolute: true,
    rewardLamps: 25,
    rewardGold: 3_000,
    rewardGems: 300,
  },
  {
    kind: 'equip_slots',
    title: '装備を8部位装着する',
    target: 8,
    isAbsolute: true,
    rewardLamps: 30,
    rewardGold: 5_000,
    rewardGems: 400,
  },
  {
    kind: 'clear_stage',
    title: 'ステージ 1-3 ボスを撃破',
    target: 4,
    isAbsolute: true,
    rewardLamps: 35,
    rewardGold: 10_000,
    rewardGems: 500,
  },
  {
    kind: 'lamp_level',
    title: 'ランプを Lv.3 へ強化',
    target: 3,
    isAbsolute: true,
    rewardLamps: 40,
    rewardGold: 14_000,
    rewardGems: 500,
  },
  {
    kind: 'player_level',
    title: 'プレイヤー Lv.15 に到達',
    target: 15,
    isAbsolute: true,
    rewardLamps: 45,
    rewardGold: 20_000,
    rewardGems: 600,
  },
  {
    kind: 'evolve_job',
    title: '1次転職（戦士/弓手/魔導師）を行う',
    target: 1,
    isAbsolute: true,
    rewardLamps: 60,
    rewardGold: 30_000,
    rewardGems: 800,
  },
];

export const STORY_MISSION_COUNT = STORY_MISSIONS.length;

function getMetricValue(state: GameState, kind: MissionKind): number {
  switch (kind) {
    case 'open_lamps':
      return state.totalLampsOpened;
    case 'equip_slots':
      return EQUIPMENT_SLOTS.filter((s) => Boolean(state.equipped[s])).length;
    case 'clear_stage':
      return state.combat.stage;
    case 'lamp_level':
      return state.lampLevel;
    case 'kill_enemies':
      return state.combat.killsTotal;
    case 'player_level':
      return state.playerLevel;
    case 'evolve_job':
      return state.jobId === 'adventurer' ? 0 : 1;
    case 'equip_changes':
      return state.totalEquipsChanged;
  }
}

export function getMissionDefinition(
  index: number,
  currentStage: number,
  baselineValue = 0,
): MissionDefinition {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  if (safeIndex < STORY_MISSIONS.length) {
    const base = STORY_MISSIONS[safeIndex]!;
    return { index: safeIndex, ...base };
  }

  // 全ストーリーミッション完了後：スケールする無限リピート循環（全4スロット差分カウント型で確実に達成可能）
  const repeatIdx = safeIndex - STORY_MISSIONS.length;
  const cycle = Math.floor(repeatIdx / 4);
  const slot = repeatIdx % 4;
  const stageScale = Math.pow(1.15, Math.min(Math.max(0, currentStage - 1), 160));
  const baseGold = Math.round(12_000 * stageScale * (1 + cycle * 0.25));
  const baseLamps = Math.min(200, 30 + cycle * 5);
  const baseGems = 200 + Math.min(400, cycle * 25);

  if (slot === 0) {
    const target = 20 + Math.min(180, cycle * 10);
    return {
      index: safeIndex,
      kind: 'open_lamps',
      title: `ランプを${target}回磨く`,
      target,
      isAbsolute: false,
      rewardLamps: baseLamps,
      rewardGold: baseGold,
      rewardGems: baseGems,
    };
  }
  if (slot === 1) {
    const target = 15 + Math.min(85, cycle * 5);
    return {
      index: safeIndex,
      kind: 'kill_enemies',
      title: `敵を${target}体討伐する`,
      target,
      isAbsolute: false,
      rewardLamps: baseLamps + 5,
      rewardGold: Math.round(baseGold * 1.15),
      rewardGems: baseGems,
    };
  }
  if (slot === 2) {
    const target = 3 + Math.min(12, Math.floor(cycle / 2));
    return {
      index: safeIndex,
      kind: 'equip_changes',
      title: `装備を${target}回更新する`,
      target,
      isAbsolute: false,
      rewardLamps: baseLamps + 10,
      rewardGold: Math.round(baseGold * 1.2),
      rewardGems: baseGems + 50,
    };
  }
  // FIX: 動くゴールポストバグを解消。開始時ステージ(baselineValue)から+1ステージ突破で確実に達成
  const fixedStage = Math.max(1, baselineValue > 0 ? baselineValue : currentStage);
  return {
    index: safeIndex,
    kind: 'clear_stage',
    title: `ステージ ${formatStageLabel(fixedStage)} ボス撃破`,
    target: 1,
    isAbsolute: false,
    rewardLamps: baseLamps + 15,
    rewardGold: Math.round(baseGold * 1.5),
    rewardGems: baseGems + 100,
  };
}

export function getCurrentMissionStatus(state: GameState): MissionStatus {
  const def = getMissionDefinition(
    state.mission.currentIndex,
    state.combat.stage,
    state.mission.baselineValue,
  );
  const rawMetric = getMetricValue(state, def.kind);
  const current = def.isAbsolute
    ? rawMetric
    : Math.max(0, rawMetric - state.mission.baselineValue);

  const displayCurrent =
    def.kind === 'clear_stage' && def.isAbsolute
      ? Math.min(1, rawMetric >= def.target ? 1 : 0)
      : Math.min(def.target, current);
  const displayTarget = def.kind === 'clear_stage' && def.isAbsolute ? 1 : def.target;

  return {
    definition: def,
    current: displayCurrent,
    target: displayTarget,
    claimable: current >= def.target,
  };
}

export interface MissionClaimResult {
  lamps: number;
  gold: number;
  gems: number;
  completedTitle: string;
}

export function claimCurrentMission(state: GameState): MissionClaimResult | null {
  const status = getCurrentMissionStatus(state);
  if (!status.claimable) return null;

  const { definition } = status;
  state.lamps += definition.rewardLamps;
  state.gold += definition.rewardGold;
  state.gems += definition.rewardGems;
  state.relics.shards += 5;
  state.research.ore += 6;
  state.mission.completedTotal += 1;
  state.mission.currentIndex += 1;

  const nextDef = getMissionDefinition(state.mission.currentIndex, state.combat.stage, 0);
  state.mission.baselineValue = nextDef.isAbsolute ? 0 : getMetricValue(state, nextDef.kind);

  return {
    lamps: definition.rewardLamps,
    gold: definition.rewardGold,
    gems: definition.rewardGems,
    completedTitle: definition.title,
  };
}
