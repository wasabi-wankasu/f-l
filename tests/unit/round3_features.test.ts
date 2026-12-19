import { describe, expect, it } from 'vitest';
import { stepCombat } from '../../src/core/combat';
import {
  DUNGEON_KEY_REGEN_SEC,
  getEffectiveKeyRegenSec,
  regenDungeonKeys,
} from '../../src/core/dungeons';
import { getEffectiveLampUpgradeCost, upgradeLamp } from '../../src/core/engine';
import { calcPlayerStats } from '../../src/core/equipment';
import { createPRNG } from '../../src/core/prng';
import { calcRelicBonuses, equipRelic, unlockOrUpgradeRelic } from '../../src/core/relics';
import { calcResearchBonuses, upgradeResearchNode } from '../../src/core/research';
import {
  applyOfflineRewards,
  createInitialGameState,
  deserializeSave,
  SAVE_VERSION,
  serializeSave,
  validateSaveJson,
} from '../../src/core/save';

describe('Round 4 新システム検証（遺物6部位・研究ツリー・セーブバックアップ検証・v4マイグレーション）', () => {
  it('遺物6部位の解放・装着・強化が所持効果と固有効果（ボス特効・金貨UP等）を戦闘へ反映する', () => {
    const state = createInitialGameState(1_000_000);
    state.relics.shards = 500;

    const statsBefore = calcPlayerStats(state);
    expect(statsBefore.bossDmgMult).toBe(1.0);
    expect(statsBefore.goldGainMult).toBe(1.0);

    // 解放＆自動装着（書物：討伐者の戦記 ボス特効+22%、地宝：黄金の聖杯 獲得金貨+20%）
    expect(unlockOrUpgradeRelic(state, 'rel_boss_chronicle')).toBe(true);
    expect(unlockOrUpgradeRelic(state, 'rel_gold_chalice')).toBe(true);
    expect(state.relics.equipped.book).toBe('rel_boss_chronicle');
    expect(state.relics.equipped.treasure).toBe('rel_gold_chalice');

    // さらに強化してLv2へ
    expect(unlockOrUpgradeRelic(state, 'rel_boss_chronicle')).toBe(true);
    expect(state.relics.levels.rel_boss_chronicle).toBe(2);

    const bonus = calcRelicBonuses(state.relics);
    expect(bonus.ownedHpPct).toBeGreaterThan(9);
    expect(bonus.bossDmgPct).toBeGreaterThan(22);
    expect(bonus.goldGainPct).toBeGreaterThanOrEqual(20);

    const statsAfter = calcPlayerStats(state);
    expect(statsAfter.bossDmgMult).toBeGreaterThan(1.22);
    expect(statsAfter.goldGainMult).toBeGreaterThanOrEqual(1.2);
    expect(statsAfter.maxHp).toBeGreaterThan(statsBefore.maxHp);

    // 装着解除トグル確認
    expect(equipRelic(state, 'rel_gold_chalice')).toBe(true);
    expect(state.relics.equipped.treasure).toBeUndefined();
  });

  it('研究ツリー（ランプ割引・放置効率UP・鍵回復短縮・ステ上昇）が全システムへ連動する', () => {
    const t0 = 1_700_000_000_000;
    const state = createInitialGameState(t0);
    state.gold = 500_000;
    state.research.ore = 5_000;

    // 1. ランプ節約術を最大Lv10（-20%）まで強化
    for (let i = 0; i < 10; i++) {
      expect(upgradeResearchNode(state, 'res_lamp_discount')).toBe(true);
    }
    expect(calcResearchBonuses(state.research).lampDiscountRate).toBeCloseTo(0.2, 5);
    // Lv1→Lv2 の本家費用3000Gが -20% の 2400G に割引される
    expect(getEffectiveLampUpgradeCost(state)).toBe(2400);
    const goldBeforeUpgrade = state.gold;
    expect(upgradeLamp(state)).toBe(true);
    expect(state.gold).toBe(goldBeforeUpgrade - 2400);

    // 2. 試練鍵鍛造を最大Lv10（-30%短縮）まで強化
    for (let i = 0; i < 10; i++) {
      expect(upgradeResearchNode(state, 'res_key_regen')).toBe(true);
    }
    const reducedInterval = getEffectiveKeyRegenSec(state);
    expect(reducedInterval).toBe(Math.round(DUNGEON_KEY_REGEN_SEC * 0.7));
    state.dungeons.lamp_thief.keys = 0;
    state.dungeons.lamp_thief.keyRegenRemainderSec = 0;
    expect(regenDungeonKeys(state, reducedInterval)).toBeGreaterThanOrEqual(1);
    expect(state.dungeons.lamp_thief.keys).toBe(1);

    // 3. 放置効率化 Lv10（+50%）がオフライン報酬を増やす
    const baseState = createInitialGameState(t0);
    const baseOff = applyOfflineRewards(baseState, t0 + 3600_000)!;

    const boostedState = createInitialGameState(t0);
    boostedState.gold = 500_000;
    boostedState.research.ore = 5_000;
    for (let i = 0; i < 10; i++) {
      expect(upgradeResearchNode(boostedState, 'res_offline_boost')).toBe(true);
    }
    const boostedOff = applyOfflineRewards(boostedState, t0 + 3600_000)!;
    expect(boostedOff.gold).toBeGreaterThan(baseOff.gold * 1.4);
    expect(boostedOff.lamps).toBeGreaterThan(baseOff.lamps * 1.3);
    expect(boostedOff.ore).toBeGreaterThan(0);

    // 戦闘ステップも安全に回る
    const rng = createPRNG(404);
    for (let i = 0; i < 50; i++) {
      stepCombat(state, 0.05, rng);
    }
    expect(Number.isFinite(state.gold)).toBe(true);
  });

  it('validateSaveJson が有効JSONを受け入れ、破損・欠損・配列JSONを安全に拒否する', () => {
    const t0 = 1_700_000_000_000;
    const state = createInitialGameState(t0);
    state.playerLevel = 22;
    state.gold = 98_765;
    const validJson = serializeSave(state, t0);

    const okRes = validateSaveJson(validJson, t0 + 1000);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.state.playerLevel).toBe(22);
      expect(okRes.state.gold).toBe(98_765);
    }

    // 異常系すべて安全拒否
    expect(validateSaveJson('', t0).ok).toBe(false);
    expect(validateSaveJson('{broken', t0).ok).toBe(false);
    expect(validateSaveJson('[1,2,3]', t0).ok).toBe(false);
    expect(validateSaveJson(JSON.stringify({ hello: 'world' }), t0).ok).toBe(false);
    expect(
      validateSaveJson(
        JSON.stringify({ saveVersion: 4, playerLevel: 0, gold: 100, lampLevel: 1 }),
        t0,
      ).ok,
    ).toBe(false);
  });

  it('v3 セーブから v4 への安全なマイグレーションを確認する', () => {
    const t0 = 1_700_000_000_000;
    const v3Raw = JSON.stringify({
      saveVersion: 3,
      playerLevel: 30,
      jobId: 'mage',
      gold: 50_000,
      gems: 1_200,
      lamps: 80,
      lampLevel: 8,
      lastSavedAt: t0,
    });
    const restored = deserializeSave(v3Raw, t0 + 1000);
    expect(restored.saveVersion).toBe(SAVE_VERSION);
    expect(restored.jobId).toBe('mage');
    expect(restored.relics.shards).toBe(25);
    expect(restored.research.ore).toBe(20);
    expect(restored.research.levels.res_lamp_discount).toBe(0);
    expect(restored.settings.sfxEnabled).toBe(true);
  });
});
