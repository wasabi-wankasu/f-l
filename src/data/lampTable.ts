import type { EquipmentRarity } from './rarities';

export interface LampLevelEntry {
  level: number;
  /** 次レベルへ上げるために必要な金貨（Lv1→Lv2はLv2行のcostGoldを参照、Lv1は0） */
  upgradeCostGold: number;
  /** 各レアリティの排出確率（%、合計 100.000） */
  rates: Partial<Record<EquipmentRarity, number>>;
}

/**
 * 本家（キノコ伝説）ランプLv1〜Lv35 排出確率 ＆ 必要コインテーブル（完全準拠）
 * 必要コインはK単位を実数値（* 1000）へ変換して保持。
 */
export const LAMP_LEVEL_TABLE: readonly LampLevelEntry[] = [
  { level: 1, upgradeCostGold: 0, rates: { N: 80.0, HN: 15.0, R: 5.0 } },
  { level: 2, upgradeCostGold: 3_000, rates: { N: 73.5, HN: 17.0, R: 8.0, HR: 1.5 } },
  { level: 3, upgradeCostGold: 14_000, rates: { N: 68.0, HN: 20.0, R: 10.0, HR: 2.0 } },
  { level: 4, upgradeCostGold: 25_000, rates: { N: 60.0, HN: 25.0, R: 12.3, HR: 2.5, SR: 0.2 } },
  { level: 5, upgradeCostGold: 38_000, rates: { N: 50.0, HN: 30.0, R: 16.7, HR: 3.0, SR: 0.3 } },
  { level: 6, upgradeCostGold: 63_000, rates: { N: 40.0, HN: 35.0, R: 20.6, HR: 4.0, SR: 0.4 } },
  { level: 7, upgradeCostGold: 105_000, rates: { N: 30.0, HN: 40.0, R: 24.45, HR: 5.0, SR: 0.5, SSR: 0.05 } },
  { level: 8, upgradeCostGold: 171_000, rates: { N: 20.0, HN: 45.0, R: 28.32, HR: 6.0, SR: 0.6, SSR: 0.08 } },
  { level: 9, upgradeCostGold: 396_000, rates: { N: 10.0, HN: 40.0, R: 41.09, HR: 8.0, SR: 0.8, SSR: 0.1, LR: 0.01 } },
  { level: 10, upgradeCostGold: 623_200, rates: { HN: 35.0, R: 53.93, HR: 10.0, SR: 0.9, SSR: 0.15, LR: 0.02 } },
  { level: 11, upgradeCostGold: 847_200, rates: { HN: 30.0, R: 56.77, HR: 12.0, SR: 1.0, SSR: 0.2, LR: 0.03 } },
  { level: 12, upgradeCostGold: 1_208_000, rates: { HN: 25.0, R: 59.21, HR: 14.0, SR: 1.5, SSR: 0.25, LR: 0.04 } },
  { level: 13, upgradeCostGold: 1_653_200, rates: { HN: 20.0, R: 61.63, HR: 16.0, SR: 2.0, SSR: 0.3, LR: 0.06, UR: 0.01 } },
  { level: 14, upgradeCostGold: 2_190_000, rates: { HN: 10.0, R: 69.05, HR: 18.0, SR: 2.5, SSR: 0.35, LR: 0.08, UR: 0.02 } },
  { level: 15, upgradeCostGold: 2_865_200, rates: { R: 76.47, HR: 20.0, SR: 3.0, SSR: 0.4, LR: 0.1, UR: 0.03 } },
  { level: 16, upgradeCostGold: 3_523_200, rates: { R: 70.31, HR: 25.0, SR: 4.0, SSR: 0.5, LR: 0.15, UR: 0.04 } },
  { level: 17, upgradeCostGold: 4_698_000, rates: { R: 63.75, HR: 30.0, SR: 5.0, SSR: 1.0, LR: 0.2, UR: 0.05 } },
  { level: 18, upgradeCostGold: 6_377_000, rates: { R: 55.69, HR: 35.0, SR: 7.5, SSR: 1.5, LR: 0.25, UR: 0.06 } },
  { level: 19, upgradeCostGold: 8_864_000, rates: { R: 47.63, HR: 40.0, SR: 10.0, SSR: 2.0, LR: 0.3, UR: 0.07 } },
  { level: 20, upgradeCostGold: 12_650_000, rates: { R: 39.505, HR: 45.0, SR: 12.5, SSR: 2.5, LR: 0.4, UR: 0.08, 'UR+': 0.015 } },
  { level: 21, upgradeCostGold: 15_847_000, rates: { R: 31.39, HR: 50.0, SR: 15.0, SSR: 3.0, LR: 0.5, UR: 0.09, 'UR+': 0.02 } },
  { level: 22, upgradeCostGold: 24_875_400, rates: { R: 23.275, HR: 55.0, SR: 17.5, SSR: 3.5, LR: 0.6, UR: 0.1, 'UR+': 0.025 } },
  { level: 23, upgradeCostGold: 38_984_400, rates: { R: 15.15, HR: 60.0, SR: 20.0, SSR: 4.0, LR: 0.7, UR: 0.12, 'UR+': 0.03 } },
  { level: 24, upgradeCostGold: 61_989_000, rates: { R: 10.0, HR: 62.01, SR: 22.5, SSR: 4.5, LR: 0.8, UR: 0.14, 'UR+': 0.04, EX: 0.01 } },
  { level: 25, upgradeCostGold: 88_000_200, rates: { HR: 68.87, SR: 25.0, SSR: 5.0, LR: 0.9, UR: 0.16, 'UR+': 0.05, EX: 0.02 } },
  { level: 26, upgradeCostGold: 118_354_200, rates: { HR: 65.23, SR: 27.5, SSR: 6.0, LR: 1.0, UR: 0.18, 'UR+': 0.06, EX: 0.03 } },
  { level: 27, upgradeCostGold: 171_794_400, rates: { HR: 61.49, SR: 30.0, SSR: 7.0, LR: 1.2, UR: 0.2, 'UR+': 0.07, EX: 0.04 } },
  { level: 28, upgradeCostGold: 248_209_200, rates: { HR: 57.7, SR: 32.5, SSR: 8.0, LR: 1.4, UR: 0.25, 'UR+': 0.09, EX: 0.05, 'EX+': 0.01 } },
  { level: 29, upgradeCostGold: 359_536_200, rates: { HR: 53.91, SR: 35.0, SSR: 9.0, LR: 1.6, UR: 0.3, 'UR+': 0.11, EX: 0.06, 'EX+': 0.02 } },
  { level: 30, upgradeCostGold: 541_595_400, rates: { HR: 50.07, SR: 37.5, SSR: 10.0, LR: 1.8, UR: 0.4, 'UR+': 0.13, EX: 0.07, 'EX+': 0.03 } },
  { level: 31, upgradeCostGold: 812_400_000, rates: { HR: 46.23, SR: 40.0, SSR: 11.0, LR: 2.0, UR: 0.5, 'UR+': 0.15, EX: 0.08, 'EX+': 0.04 } },
  { level: 32, upgradeCostGold: 1_218_600_000, rates: { HR: 42.39, SR: 42.5, SSR: 12.0, LR: 2.2, UR: 0.6, 'UR+': 0.17, EX: 0.09, 'EX+': 0.05 } },
  { level: 33, upgradeCostGold: 1_827_600_000, rates: { HR: 38.54, SR: 45.0, SSR: 13.0, LR: 2.4, UR: 0.7, 'UR+': 0.2, EX: 0.1, 'EX+': 0.06 } },
  { level: 34, upgradeCostGold: 2_742_000_000, rates: { HR: 34.69, SR: 47.5, SSR: 14.0, LR: 2.6, UR: 0.8, 'UR+': 0.23, EX: 0.11, 'EX+': 0.07 } },
  { level: 35, upgradeCostGold: 4_112_400_000, rates: { HR: 30.84, SR: 50.0, SSR: 15.0, LR: 2.8, UR: 0.9, 'UR+': 0.26, EX: 0.12, 'EX+': 0.08 } },
] as const;

export const MAX_LAMP_LEVEL = LAMP_LEVEL_TABLE.length;

export function getLampLevelEntry(level: number): LampLevelEntry {
  const safeLevel = Number.isFinite(level) ? level : 1;
  const clamped = Math.max(1, Math.min(MAX_LAMP_LEVEL, Math.floor(safeLevel)));
  const entry = LAMP_LEVEL_TABLE[clamped - 1];
  if (!entry) {
    throw new Error(`Invalid lamp level: ${level}`);
  }
  return entry;
}

export function getNextLampUpgradeCost(currentLevel: number): number | null {
  if (currentLevel >= MAX_LAMP_LEVEL) return null;
  return getLampLevelEntry(currentLevel + 1).upgradeCostGold;
}
