import type { GachaRarity } from './rarities';

export interface GachaLevelEntry {
  level: number;
  requiredPulls: number;
  rates: Partial<Record<GachaRarity, number>>;
  /** UR確定天井回数（nullは天井なし） */
  urPityPulls: number | null;
}

/**
 * 本家（キノコ伝説）技能・仲間ガチャ Lv1〜Lv25 排出確率 ＆ UR天井テーブル（完全準拠）
 * 技能ガチャは Lv15 上限、仲間ガチャは Lv25 上限。
 */
export const GACHA_LEVEL_TABLE: readonly GachaLevelEntry[] = [
  { level: 1, requiredPulls: 0, rates: { N: 100.0 }, urPityPulls: null },
  { level: 2, requiredPulls: 50, rates: { N: 80.0, HN: 20.0 }, urPityPulls: null },
  { level: 3, requiredPulls: 170, rates: { N: 60.0, HN: 30.0, R: 10.0 }, urPityPulls: null },
  { level: 4, requiredPulls: 260, rates: { N: 50.0, HN: 33.0, R: 15.0, HR: 2.0 }, urPityPulls: null },
  { level: 5, requiredPulls: 420, rates: { N: 45.0, HN: 35.0, R: 17.0, HR: 3.0 }, urPityPulls: null },
  { level: 6, requiredPulls: 300, rates: { N: 40.0, HN: 33.0, R: 22.0, HR: 4.0, SR: 1.0 }, urPityPulls: null },
  { level: 7, requiredPulls: 600, rates: { N: 35.0, HN: 30.0, R: 28.5, HR: 5.0, SR: 1.5 }, urPityPulls: null },
  { level: 8, requiredPulls: 600, rates: { N: 30.0, HN: 25.0, R: 36.8, HR: 6.0, SR: 2.0, SSR: 0.2 }, urPityPulls: null },
  { level: 9, requiredPulls: 900, rates: { N: 25.0, HN: 25.0, R: 40.2, HR: 7.0, SR: 2.5, SSR: 0.3 }, urPityPulls: null },
  { level: 10, requiredPulls: 1_500, rates: { N: 25.0, HN: 25.0, R: 38.55, HR: 8.0, SR: 3.0, SSR: 0.4, LR: 0.05 }, urPityPulls: null },
  { level: 11, requiredPulls: 2_700, rates: { N: 25.0, HN: 25.0, R: 35.9, HR: 10.0, SR: 3.5, SSR: 0.5, LR: 0.1 }, urPityPulls: null },
  { level: 12, requiredPulls: 4_500, rates: { N: 25.0, HN: 25.0, R: 33.24, HR: 12.0, SR: 4.0, SSR: 0.6, LR: 0.15, UR: 0.01 }, urPityPulls: null },
  { level: 13, requiredPulls: 8_000, rates: { N: 25.0, HN: 25.0, R: 30.58, HR: 14.0, SR: 4.5, SSR: 0.7, LR: 0.2, UR: 0.02 }, urPityPulls: 5000 },
  { level: 14, requiredPulls: 18_000, rates: { N: 25.0, HN: 25.0, R: 27.92, HR: 16.0, SR: 5.0, SSR: 0.8, LR: 0.25, UR: 0.03 }, urPityPulls: 3333 },
  { level: 15, requiredPulls: 30_000, rates: { N: 25.0, HN: 25.0, R: 24.66, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 0.3, UR: 0.04 }, urPityPulls: 2500 },
  { level: 16, requiredPulls: 50_000, rates: { N: 25.0, HN: 25.0, R: 24.55, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 0.4, UR: 0.05 }, urPityPulls: null },
  { level: 17, requiredPulls: 60_000, rates: { N: 25.0, HN: 25.0, R: 24.45, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 0.5, UR: 0.05 }, urPityPulls: null },
  { level: 18, requiredPulls: 70_000, rates: { N: 25.0, HN: 25.0, R: 24.35, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 0.6, UR: 0.05 }, urPityPulls: null },
  { level: 19, requiredPulls: 80_000, rates: { N: 25.0, HN: 25.0, R: 24.25, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 0.7, UR: 0.05 }, urPityPulls: null },
  { level: 20, requiredPulls: 100_000, rates: { N: 25.0, HN: 25.0, R: 24.14, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 0.8, UR: 0.06 }, urPityPulls: null },
  { level: 21, requiredPulls: 110_000, rates: { N: 25.0, HN: 25.0, R: 24.04, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 0.9, UR: 0.06 }, urPityPulls: null },
  { level: 22, requiredPulls: 120_000, rates: { N: 25.0, HN: 25.0, R: 23.94, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 1.0, UR: 0.06 }, urPityPulls: null },
  { level: 23, requiredPulls: 140_000, rates: { N: 25.0, HN: 25.0, R: 23.83, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 1.1, UR: 0.07 }, urPityPulls: null },
  { level: 24, requiredPulls: 150_000, rates: { N: 25.0, HN: 25.0, R: 23.73, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 1.2, UR: 0.07 }, urPityPulls: null },
  { level: 25, requiredPulls: 170_000, rates: { N: 25.0, HN: 25.0, R: 23.62, HR: 18.0, SR: 6.0, SSR: 1.0, LR: 1.3, UR: 0.08 }, urPityPulls: null },
] as const;

export const MAX_SKILL_GACHA_LEVEL = 15;
export const MAX_COMPANION_GACHA_LEVEL = 25;
