import {
  ALL_JOB_IDS,
  JOB_RESPEC_GOLD_COST,
  JOBS,
  type JobDefinition,
  type JobId,
} from '../data/jobs';
import { calcPlayerStats } from './equipment';
import type { GameState } from './types';

export function getJobDefinition(jobId: JobId): JobDefinition {
  return JOBS[jobId] ?? JOBS.adventurer;
}

export function getChildJobs(jobId: JobId): JobDefinition[] {
  return ALL_JOB_IDS.map((id) => JOBS[id]).filter((job) => job.parentId === jobId);
}

export function canEvolveTo(state: Pick<GameState, 'jobId' | 'playerLevel'>, targetId: JobId): boolean {
  const target = JOBS[targetId];
  if (!target) return false;
  if (target.parentId !== state.jobId) return false;
  return state.playerLevel >= target.unlockLevel;
}

export function hasAvailableJobEvolution(state: Pick<GameState, 'jobId' | 'playerLevel'>): boolean {
  return getChildJobs(state.jobId).some((child) => state.playerLevel >= child.unlockLevel);
}

export function evolveJob(state: GameState, targetId: JobId): boolean {
  if (!canEvolveTo(state, targetId)) return false;
  state.jobId = targetId;
  const stats = calcPlayerStats(state);
  state.combat.playerHp = stats.maxHp;
  state.combat.playerHitCounter = 0;
  return true;
}

export function canRespecJob(state: Pick<GameState, 'jobId' | 'gold'>): boolean {
  return state.jobId !== 'adventurer' && state.gold >= JOB_RESPEC_GOLD_COST;
}

export function respecJob(state: GameState): boolean {
  if (!canRespecJob(state)) return false;
  state.gold -= JOB_RESPEC_GOLD_COST;
  state.jobId = 'adventurer';
  const stats = calcPlayerStats(state);
  state.combat.playerHp = Math.min(state.combat.playerHp, stats.maxHp);
  state.combat.playerHitCounter = 0;
  return true;
}
