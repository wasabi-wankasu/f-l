import { describe, expect, it } from 'vitest';
import { stepCombat } from '../../src/core/combat';
import {
  formatNumber,
  stepAutoLamp,
  toggleExcludedSubStat,
} from '../../src/core/engine';
import {
  calcPlayerStats,
  getUnlockedFilterSlots,
  rollEquipment,
  shouldStopAutoLamp,
} from '../../src/core/equipment';
import { canEvolveTo, evolveJob, respecJob } from '../../src/core/jobs';
import { claimCurrentMission, getCurrentMissionStatus } from '../../src/core/missions';
import { createPRNG } from '../../src/core/prng';
import {
  applyOfflineRewards,
  createInitialGameState,
  deserializeSave,
  SAVE_VERSION,
} from '../../src/core/save';
import type { AutoLampSessionStats, SubStatType } from '../../src/core/types';

describe('Round 1 新システム検証（オートランプ・属性フィルター・ジョブ・ミッション・v2セーブ）', () => {
  it('ランプ属性除外フィルターが本家準拠 Lv12/20/26 で解放され、除外OPが抽選されない', () => {
    expect(getUnlockedFilterSlots(1)).toBe(0);
    expect(getUnlockedFilterSlots(11)).toBe(0);
    expect(getUnlockedFilterSlots(12)).toBe(1);
    expect(getUnlockedFilterSlots(19)).toBe(1);
    expect(getUnlockedFilterSlots(20)).toBe(2);
    expect(getUnlockedFilterSlots(25)).toBe(2);
    expect(getUnlockedFilterSlots(26)).toBe(3);
    expect(getUnlockedFilterSlots(35)).toBe(3);

    const state = createInitialGameState(1_000_000);
    state.lampLevel = 26;
    expect(toggleExcludedSubStat(state, 'evasion')).toBe(true);
    expect(toggleExcludedSubStat(state, 'stun')).toBe(true);
    expect(toggleExcludedSubStat(state, 'lifesteal')).toBe(true);
    // 4枠目は上限で拒否
    expect(toggleExcludedSubStat(state, 'palCrit')).toBe(false);

    const rng = createPRNG(2026);
    const banned = new Set<SubStatType>(state.lampFilter.excludedSubStats);
    for (let i = 0; i < 400; i++) {
      const item = rollEquipment(26, 50, rng, i + 1, state.lampFilter.excludedSubStats);
      for (const s of item.subStats) {
        expect(banned.has(s.type)).toBe(false);
      }
    }
  });

  it('オートランプ開封が条件外を自動売却し、条件一致で停止してセッション集計する', () => {
    const rng = createPRNG(5555);
    const state = createInitialGameState(1_000_000);
    state.lampLevel = 10; // HN/R/HR/SR/SSR/LR 排出
    state.lamps = 200;
    state.autoLamp = {
      enabled: true,
      minRarity: 'SR',
      stopOnPowerUp: false,
      desiredSubStats: [],
    };
    const session: AutoLampSessionStats = {
      soldCount: 0,
      goldGained: 0,
      expGained: 0,
      levelsGained: 0,
    };

    let matched = false;
    for (let i = 0; i < 200; i++) {
      const res = stepAutoLamp(state, rng, session);
      if (res.action === 'stopped_match') {
        matched = true;
        expect(shouldStopAutoLamp(state, res.item)).toBe(true);
        expect(state.pendingEquipment?.id).toBe(res.item.id);
        expect(state.autoLamp.enabled).toBe(false);
        break;
      }
      if (res.action === 'out_of_lamps') break;
    }

    expect(session.soldCount).toBeGreaterThan(0);
    expect(session.goldGained).toBeGreaterThan(0);
    expect(session.expGained).toBeGreaterThan(0);
    // 200回以内にSR以上(1%超)が出るか、使い切って安全停止
    expect(matched || state.lamps === 0).toBe(true);
  });

  it('ジョブ進化ツリー（Tier1→Tier2→Tier3）と転職リセット・魔導師バースト等の戦闘挙動差が動作する', () => {
    const state = createInitialGameState(1_000_000);
    expect(canEvolveTo(state, 'mage')).toBe(false);

    state.playerLevel = 65;
    state.gold = 5_000;
    expect(evolveJob(state, 'mage')).toBe(true);
    expect(evolveJob(state, 'thunder_sage')).toBe(true);
    expect(evolveJob(state, 'storm_archmage')).toBe(true);

    const mageStats = calcPlayerStats(state);
    expect(mageStats.burstEveryHits).toBe(2);
    expect(mageStats.burstAtkMult).toBeGreaterThan(3.0);

    // 戦闘ステップで魔導師の魔力バースト（burstイベント）が実際に発動することを確認
    const rng = createPRNG(101);
    state.combat.enemy.maxHp = 1_000_000;
    state.combat.enemy.hp = 1_000_000;
    let sawBurst = false;
    for (let i = 0; i < 200; i++) {
      stepCombat(state, 0.05, rng);
      if (state.combat.damageEvents.some((e) => e.kind === 'burst')) {
        sawBurst = true;
        break;
      }
    }
    expect(sawBurst).toBe(true);

    // 転職リセットで冒険者に戻り、戦士系へ再分岐できる
    expect(respecJob(state)).toBe(true);
    expect(state.jobId).toBe('adventurer');
    expect(evolveJob(state, 'warrior')).toBe(true);
    const warriorStats = calcPlayerStats(state);
    expect(warriorStats.damageReduction).toBeGreaterThan(0);
    expect(warriorStats.counter).toBeGreaterThanOrEqual(12);
  });

  it('メインミッションが序盤導線から無限リピート循環まで正常に受取遷移する', () => {
    const state = createInitialGameState(1_000_000);
    const m0 = getCurrentMissionStatus(state);
    expect(m0.claimable).toBe(false);
    expect(m0.definition.title).toContain('ランプを5回');

    state.totalLampsOpened = 5;
    expect(getCurrentMissionStatus(state).claimable).toBe(true);
    const lampsBefore = state.lamps;
    const claimed = claimCurrentMission(state);
    expect(claimed).not.toBeNull();
    expect(state.lamps).toBe(lampsBefore + claimed!.lamps);
    expect(state.mission.currentIndex).toBe(1);

    // ストーリー全完了後の無限リピート（index 10以降）
    state.mission.currentIndex = 10;
    state.mission.baselineValue = state.totalLampsOpened;
    const rep = getCurrentMissionStatus(state);
    expect(rep.claimable).toBe(false);
    state.totalLampsOpened += rep.target;
    expect(getCurrentMissionStatus(state).claimable).toBe(true);
    expect(claimCurrentMission(state)).not.toBeNull();
    expect(state.mission.currentIndex).toBe(11);
  });

  it('v1セーブからv2への安全なマイグレーションと、高ステージ(1999)での数値安全性・T/Qaフォーマットを検証', () => {
    const t0 = 1_700_000_000_000;
    const v1Raw = JSON.stringify({
      saveVersion: 1,
      playerLevel: 18,
      playerExp: 50,
      gold: 12_345,
      gems: 200,
      lamps: 40,
      lampLevel: 4,
      totalLampsOpened: 88,
      equipped: {},
      combat: { stage: 1999, wave: 2, killsTotal: 500 },
      lastSavedAt: t0,
    });

    const migrated = deserializeSave(v1Raw, t0 + 3_600_000);
    expect(migrated.saveVersion).toBe(SAVE_VERSION);
    expect(migrated.jobId).toBe('adventurer');
    expect(migrated.autoLamp.minRarity).toBe('SR');
    expect(migrated.lampFilter.excludedSubStats).toEqual([]);
    expect(migrated.mission.currentIndex).toBe(0);

    // 高ステージでもオフライン報酬・戦闘が Infinity/NaN にならない
    const off = applyOfflineRewards(migrated, t0 + 3_600_000);
    expect(off).not.toBeNull();
    expect(Number.isFinite(off!.gold)).toBe(true);
    expect(Number.isFinite(migrated.gold)).toBe(true);

    const rng = createPRNG(888);
    for (let i = 0; i < 60; i++) {
      stepCombat(migrated, 0.05, rng);
    }
    expect(Number.isFinite(migrated.combat.enemy.hp)).toBe(true);
    expect(Number.isFinite(migrated.gold)).toBe(true);

    expect(formatNumber(1.5e12)).toBe('1.50T');
    expect(formatNumber(2.25e15)).toBe('2.25Qa');
  });
});
