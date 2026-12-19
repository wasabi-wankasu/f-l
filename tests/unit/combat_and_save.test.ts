import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { stepCombat } from '../../src/core/combat';
import {
  challengeBoss,
  equipPending,
  rubLamp,
  sellPending,
  upgradeLamp,
} from '../../src/core/engine';
import { calcPlayerStats, compareEquipment } from '../../src/core/equipment';
import { createPRNG } from '../../src/core/prng';
import {
  applyOfflineRewards,
  createInitialGameState,
  deserializeSave,
  MAX_OFFLINE_SECONDS,
  serializeSave,
} from '../../src/core/save';
import { RARITY_META } from '../../src/data/rarities';

describe('コアゲームループ・戦闘・セーブ検証', () => {
  it('ランプ開封→比較→装備→旧装備自動売却→ランプLvUPが整合的に動作する', () => {
    const rng = createPRNG(12345);
    const state = createInitialGameState(1_000_000);
    const initialPower = calcPlayerStats(state).power;

    const item1 = rubLamp(state, rng);
    expect(item1).not.toBeNull();
    expect(state.lamps).toBe(34);
    expect(state.pendingEquipment).toBe(item1);

    const cmp = compareEquipment(null, item1!);
    expect(cmp.powerDiff).toBe(item1!.power);

    const equipRes = equipPending(state);
    expect(equipRes).not.toBeNull();
    expect(state.equipped[item1!.slot]?.id).toBe(item1!.id);
    expect(calcPlayerStats(state).power).toBeGreaterThan(initialPower);

    // 売却テスト
    const goldBeforeSell = state.gold;
    const item2 = rubLamp(state, rng)!;
    const sellRes = sellPending(state)!;
    expect(sellRes.goldGained).toBe(RARITY_META[item2.rarity].sellGold);
    expect(state.gold).toBe(goldBeforeSell + sellRes.goldGained);

    // ランプ強化テスト（金貨不足なら失敗、十分なら成功）
    state.gold = 2_999;
    expect(upgradeLamp(state)).toBe(false);
    state.gold = 3_000;
    expect(upgradeLamp(state)).toBe(true);
    expect(state.lampLevel).toBe(2);
    expect(state.gold).toBe(0);
  });

  it('10,000フレームの戦闘シミュレーションで NaN / Infinity / 負数が一切発生しない', () => {
    const rng = createPRNG(999);
    const state = createInitialGameState(1_000_000);

    // いくつか装備を付けて強化
    for (let i = 0; i < 10; i++) {
      const item = rubLamp(state, rng);
      if (item) equipPending(state);
    }

    for (let frame = 0; frame < 10_000; frame++) {
      stepCombat(state, 0.05, rng);
      expect(Number.isFinite(state.combat.playerHp)).toBe(true);
      expect(state.combat.playerHp).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(state.combat.enemy.hp)).toBe(true);
      expect(state.combat.enemy.hp).toBeGreaterThanOrEqual(0);
      expect(state.gold).toBeGreaterThanOrEqual(0);
      expect(state.lamps).toBeGreaterThanOrEqual(0);
    }

    expect(state.combat.killsTotal).toBeGreaterThan(10);
    expect(state.gold).toBeGreaterThan(200);
  });

  it('手動ボス挑戦でボス戦へ遷移する', () => {
    const state = createInitialGameState(1_000_000);
    expect(state.combat.isBossFight).toBe(false);
    expect(challengeBoss(state)).toBe(true);
    expect(state.combat.isBossFight).toBe(true);
    expect(state.combat.enemy.isBoss).toBe(true);
  });

  it('セーブ/ロード復元、破損JSONフォールバック、オフライン報酬の境界条件が安全に動く', () => {
    const rng = createPRNG(777);
    const t0 = 1_700_000_000_000;
    const state = createInitialGameState(t0);
    const item = rubLamp(state, rng)!;
    equipPending(state);
    state.gold = 5_432;

    const json = serializeSave(state, t0);
    const restored = deserializeSave(json, t0 + 1000);
    expect(restored.gold).toBe(5_432);
    expect(restored.equipped[item.slot]?.id).toBe(item.id);

    // 破損JSONや不正数値の安全フォールバック
    const broken = deserializeSave('{broken json', t0);
    expect(broken.playerLevel).toBe(1);
    const negative = deserializeSave(
      JSON.stringify({ gold: -999, lamps: Number.NaN, playerLevel: -5, lampLevel: 999 }),
      t0,
    );
    expect(negative.gold).toBe(0);
    expect(negative.lamps).toBe(35);
    expect(negative.playerLevel).toBe(1);
    expect(negative.lampLevel).toBe(35);

    // 時計巻き戻し（負の経過時間）は報酬0
    const rewound = applyOfflineRewards(restored, t0 - 600_000);
    expect(rewound).toBeNull();

    // 48時間放置しても24時間上限でクランプされる
    restored.lastSavedAt = t0;
    const reward = applyOfflineRewards(restored, t0 + 48 * 3600 * 1000);
    expect(reward).not.toBeNull();
    expect(reward!.elapsedSeconds).toBe(MAX_OFFLINE_SECONDS);
    expect(reward!.gold).toBeGreaterThan(0);
    expect(reward!.lamps).toBeGreaterThan(0);
  });

  it('src/core 配下がブラウザ DOM / window / localStorage に依存していない', () => {
    const coreDir = path.resolve(process.cwd(), 'src/core');
    const files = fs.readdirSync(coreDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);

    const forbidden = /\b(window|document|localStorage|sessionStorage|HTMLElement)\b/;
    for (const file of files) {
      const content = fs.readFileSync(path.join(coreDir, file), 'utf8');
      expect(content).not.toMatch(forbidden);
    }
  });
});
