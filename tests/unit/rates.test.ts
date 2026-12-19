import { describe, expect, it } from 'vitest';
import { rollLampRarity } from '../../src/core/equipment';
import { createPRNG } from '../../src/core/prng';
import { GACHA_LEVEL_TABLE } from '../../src/data/gachaTable';
import { LAMP_LEVEL_TABLE, MAX_LAMP_LEVEL } from '../../src/data/lampTable';
import {
  EQUIPMENT_RARITY_ORDER,
  GACHA_RARITY_ORDER,
  RARITY_META,
} from '../../src/data/rarities';

describe('本家準拠の確率テーブル検証', () => {
  it('ランプ Lv1〜Lv35 すべての排出確率合計が 100.000% である', () => {
    expect(LAMP_LEVEL_TABLE.length).toBe(35);
    for (const entry of LAMP_LEVEL_TABLE) {
      const sum = EQUIPMENT_RARITY_ORDER.reduce(
        (acc, r) => acc + (entry.rates[r] ?? 0),
        0,
      );
      expect(Math.abs(sum - 100)).toBeLessThan(0.001);
    }
  });

  it('技能・仲間ガチャ Lv1〜Lv25 すべての排出確率合計が 100.00% である', () => {
    expect(GACHA_LEVEL_TABLE.length).toBe(25);
    for (const entry of GACHA_LEVEL_TABLE) {
      const sum = GACHA_RARITY_ORDER.reduce(
        (acc, r) => acc + (entry.rates[r] ?? 0),
        0,
      );
      expect(Math.abs(sum - 100)).toBeLessThan(0.001);
    }
  });

  it('装備売却の経験値・金貨テーブルが単調増加かつ正の値である', () => {
    let prevExp = 0;
    let prevGold = 0;
    for (const r of EQUIPMENT_RARITY_ORDER) {
      const meta = RARITY_META[r];
      expect(meta.sellExp).toBeGreaterThan(prevExp);
      expect(meta.sellGold).toBeGreaterThan(prevGold);
      prevExp = meta.sellExp;
      prevGold = meta.sellGold;
    }
  });

  it('ランプ Lv1 で 10,000 回抽選すると理論値 (N:80% / HN:15% / R:5%) に収束する', () => {
    const rng = createPRNG(20261219);
    const counts: Record<string, number> = { N: 0, HN: 0, R: 0 };
    const trials = 10_000;
    for (let i = 0; i < trials; i++) {
      const r = rollLampRarity(1, rng);
      counts[r] = (counts[r] ?? 0) + 1;
    }
    expect(Math.abs((counts.N ?? 0) / trials - 0.8)).toBeLessThan(0.02);
    expect(Math.abs((counts.HN ?? 0) / trials - 0.15)).toBeLessThan(0.02);
    expect(Math.abs((counts.R ?? 0) / trials - 0.05)).toBeLessThan(0.015);
  });

  it('ランプ Lv35 で EX / EX+ を含む高レアが正常に抽選される', () => {
    const rng = createPRNG(42);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 30_000; i++) {
      const r = rollLampRarity(MAX_LAMP_LEVEL, rng);
      counts[r] = (counts[r] ?? 0) + 1;
    }
    expect(counts.N).toBeUndefined();
    expect((counts.HR ?? 0)).toBeGreaterThan(8000);
    expect((counts.EX ?? 0)).toBeGreaterThan(10);
    expect((counts['EX+'] ?? 0)).toBeGreaterThan(5);
  });
});
