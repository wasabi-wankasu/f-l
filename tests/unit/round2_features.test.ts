import { describe, expect, it } from 'vitest';
import { stepCombat, triggerSkillSlot } from '../../src/core/combat';
import {
  challengeDungeon,
  DUNGEON_KEY_REGEN_SEC,
  grantBossMilestoneDungeonKeys,
  regenDungeonKeys,
  sweepDungeon,
} from '../../src/core/dungeons';
import { calcPlayerStats } from '../../src/core/equipment';
import {
  autoEquipBest,
  pullGacha,
  upgradeAllCollection,
} from '../../src/core/gacha';
import {
  claimCurrentMission,
  getCurrentMissionStatus,
  STORY_MISSION_COUNT,
} from '../../src/core/missions';
import { createPRNG } from '../../src/core/prng';
import {
  applyOfflineRewards,
  createInitialGameState,
  deserializeSave,
  SAVE_VERSION,
} from '../../src/core/save';

describe('Round 2 新システム検証（リピート任務修正・技能/仲間ガチャ・戦闘統合・試練ダンジョン・v3セーブ）', () => {
  it('リピート任務の全4スロット（特に clear_stage）が動くゴールポストにならず達成・受取できる', () => {
    const state = createInitialGameState(1_000_000);
    state.combat.stage = 5;
    state.mission.currentIndex = STORY_MISSION_COUNT; // slot 0: open_lamps
    state.mission.baselineValue = state.totalLampsOpened;

    // slot 0: open_lamps
    const m0 = getCurrentMissionStatus(state);
    expect(m0.definition.kind).toBe('open_lamps');
    expect(m0.claimable).toBe(false);
    state.totalLampsOpened += m0.target;
    expect(claimCurrentMission(state)).not.toBeNull();

    // slot 1: kill_enemies
    const m1 = getCurrentMissionStatus(state);
    expect(m1.definition.kind).toBe('kill_enemies');
    expect(m1.claimable).toBe(false);
    state.combat.killsTotal += m1.target;
    expect(claimCurrentMission(state)).not.toBeNull();

    // slot 2: equip_changes
    const m2 = getCurrentMissionStatus(state);
    expect(m2.definition.kind).toBe('equip_changes');
    expect(m2.claimable).toBe(false);
    state.totalEquipsChanged += m2.target;
    expect(claimCurrentMission(state)).not.toBeNull();

    // slot 3: clear_stage（バグ修正検証：ステージが1つ進めば確実に達成可能！）
    const m3 = getCurrentMissionStatus(state);
    expect(m3.definition.kind).toBe('clear_stage');
    expect(m3.claimable).toBe(false);
    const titleBefore = m3.definition.title;
    state.combat.stage += 1;
    const m3After = getCurrentMissionStatus(state);
    expect(m3After.definition.title).toBe(titleBefore);
    expect(m3After.claimable).toBe(true);
    expect(claimCurrentMission(state)).not.toBeNull();
    expect(state.mission.currentIndex).toBe(STORY_MISSION_COUNT + 4);
  });

  it('技能・仲間ガチャの公式確率・ガチャLv上昇・UR天井(Lv15:2500回)・一括強化・所持効果が正確に動く', () => {
    const rng = createPRNG(202602);
    const state = createInitialGameState(1_000_000);
    const atkBefore = calcPlayerStats(state).atk;
    const hpBefore = calcPlayerStats(state).maxHp;

    state.gems = 100_000;
    state.skills.tickets = 5;
    // 50回以上引いて Lv1 → Lv2 へ上がることを確認（本家 Lv2必要回数 = 50）
    const sum1 = pullGacha(state, 'skill', 35, rng)!;
    expect(sum1.ticketsUsed).toBe(5);
    expect(sum1.records.length).toBe(35);
    expect(state.skills.gacha.level).toBe(1);

    const sum2 = pullGacha(state, 'skill', 15, rng)!;
    expect(sum2.levelsGained).toBe(1);
    expect(state.skills.gacha.level).toBe(2);

    // 一括強化で被り欠片がLvアップし、未装備でも所持効果でATKが増える
    const ups = upgradeAllCollection(state, 'skill');
    expect(ups).toBeGreaterThan(0);
    expect(calcPlayerStats(state).atk).toBeGreaterThan(atkBefore);

    // 仲間ガチャ＆所持HP効果＆最強自動編成
    const compSum = pullGacha(state, 'companion', 35, rng)!;
    expect(compSum.records.length).toBe(35);
    upgradeAllCollection(state, 'companion');
    const equippedCount = autoEquipBest(state, 'companion');
    expect(equippedCount).toBeGreaterThan(0);
    expect(calcPlayerStats(state).maxHp).toBeGreaterThan(hpBefore);

    // UR天井テスト：技能ガチャ Lv15（天井2500回）で urPityCount=2499 → 次回確定UR＆カウント0リセット
    state.skills.gacha.level = 15;
    state.skills.gacha.urPityCount = 2499;
    const pitySum = pullGacha(state, 'skill', 1, rng)!;
    expect(pitySum.records[0]?.rarity).toBe('UR');
    expect(pitySum.records[0]?.triggeredPity).toBe(true);
    expect(state.skills.gacha.urPityCount).toBe(0);
  });

  it('技能5枠（skillCrit）と仲間5枠（palCrit）が戦闘シミュレーションで実際に発動する', () => {
    const rng = createPRNG(303);
    const state = createInitialGameState(1_000_000);
    state.skills.owned.sk_lightning_spear = { level: 3, shards: 0 };
    state.skills.equippedIds = ['sk_lightning_spear', null, null, null, null];
    state.skills.autoCast = false;

    state.companions.owned.pal_star_dragon = { level: 3, shards: 0 };
    state.companions.equippedIds = ['pal_star_dragon', null, null, null, null];

    const stats = calcPlayerStats(state);
    expect(stats.skillCdReduction).toBeGreaterThan(0);
    expect(stats.palCrit).toBeGreaterThanOrEqual(22);

    state.combat.enemy.maxHp = 500_000;
    state.combat.enemy.hp = 500_000;

    // 手動スキル発動
    expect(triggerSkillSlot(state, 0, rng)).toBe(true);
    expect(state.combat.skillCooldowns[0]).toBeGreaterThan(0);
    expect(
      state.combat.damageEvents.some((e) => e.kind === 'skill' || e.kind === 'skill_crit'),
    ).toBe(true);

    // 仲間の攻撃および仲間会心が発動することを確認
    let sawPal = false;
    let sawPalCrit = false;
    for (let i = 0; i < 400; i++) {
      stepCombat(state, 0.05, rng);
      for (const ev of state.combat.damageEvents) {
        if (ev.kind === 'pal') sawPal = true;
        if (ev.kind === 'pal_crit') sawPalCrit = true;
      }
      if (sawPal && sawPalCrit) break;
    }
    expect(sawPal || sawPalCrit).toBe(true);
    expect(sawPalCrit).toBe(true);
  });

  it('試練ダンジョン3種の挑戦・階層進行・掃討・鍵自動回復・オフライン回復が正常に動く', () => {
    const rng = createPRNG(707);
    const state = createInitialGameState(1_000_000);
    state.playerLevel = 25;
    state.skills.owned.sk_meteor_fall = { level: 5, shards: 0 };
    state.skills.equippedIds[0] = 'sk_meteor_fall';

    // Lv1挑戦 → 勝利＆階層+1＆鍵1消費＆報酬獲得
    const lampsBefore = state.lamps;
    const rep = challengeDungeon(state, 'lamp_thief', rng)!;
    expect(rep.victory).toBe(true);
    expect(rep.floor).toBe(1);
    expect(state.dungeons.lamp_thief.clearedFloor).toBe(1);
    expect(state.dungeons.lamp_thief.keys).toBe(2);
    expect(state.lamps).toBeGreaterThan(lampsBefore);

    // 掃討（残り2本一括）
    const sweep = sweepDungeon(state, 'lamp_thief', 2)!;
    expect(sweep.count).toBe(2);
    expect(state.dungeons.lamp_thief.keys).toBe(0);
    expect(sweep.reward.lamps).toBeGreaterThan(0);

    // 30分経過で1本回復
    expect(regenDungeonKeys(state, DUNGEON_KEY_REGEN_SEC)).toBeGreaterThanOrEqual(1);
    expect(state.dungeons.lamp_thief.keys).toBe(1);

    // ボス5体撃破マイルストーンで全ダンジョン鍵+1
    for (let i = 0; i < 4; i++) {
      expect(grantBossMilestoneDungeonKeys(state)).toBe(false);
    }
    expect(grantBossMilestoneDungeonKeys(state)).toBe(true);
    expect(state.dungeons.lamp_thief.keys).toBe(2);
  });

  it('v2 セーブから v3 への安全なマイグレーションとオフライン鍵回復を確認', () => {
    const t0 = 1_700_000_000_000;
    const v2Raw = JSON.stringify({
      saveVersion: 2,
      playerLevel: 20,
      jobId: 'archer',
      gold: 8888,
      gems: 500,
      lamps: 20,
      lampLevel: 5,
      lastSavedAt: t0,
    });
    const restored = deserializeSave(v2Raw, t0 + 3600_000);
    expect(restored.saveVersion).toBe(SAVE_VERSION);
    expect(restored.jobId).toBe('archer');
    expect(restored.skills.equippedIds.length).toBe(5);
    expect(restored.companions.equippedIds.length).toBe(5);
    expect(restored.dungeons.lamp_thief.keys).toBe(3);

    // 1時間離席で鍵も2本回復（上限5本まで）
    restored.dungeons.lamp_thief.keys = 1;
    const off = applyOfflineRewards(restored, t0 + 3600_000);
    expect(off).not.toBeNull();
    expect(off!.dungeonKeysRestored).toBeGreaterThanOrEqual(2);
    expect(restored.dungeons.lamp_thief.keys).toBe(3);
  });
});
