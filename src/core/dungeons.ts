import { COMPANION_MAP } from '../data/companions';
import { SKILL_MAP } from '../data/skills';
import { calcPlayerStats } from './equipment';
import type { PRNG } from './prng';
import { calcResearchBonuses } from './research';
import type { DungeonId, GameState } from './types';

export const DUNGEON_MAX_KEYS = 5;
export const DUNGEON_KEY_REGEN_SEC = 30 * 60; // 基準30分ごとに1本自動回復
export const DUNGEON_SIM_MAX_SECONDS = 30;

export interface DungeonDefinition {
  id: DungeonId;
  name: string;
  bossName: string;
  icon: string;
  rewardLabel: string;
  description: string;
}

export const DUNGEONS: readonly DungeonDefinition[] = [
  {
    id: 'lamp_thief',
    name: 'ランプの盗賊',
    bossName: '強欲ランプ盗賊団長',
    icon: '🪔',
    rewardLabel: '大量ランプ＆鉱石',
    description: '制限30秒以内に盗賊団長を撃破し、大量の魔法のランプと鉱石を奪還する。',
  },
  {
    id: 'lava_beast',
    name: '溶岩巨獣',
    bossName: '紅蓮の溶岩巨獣',
    icon: '💎',
    rewardLabel: 'ダイヤ＆ガチャ券',
    description: '灼熱の巨獣を討伐し、大量のダイヤと技能・仲間ガチャ券を獲得する。',
  },
  {
    id: 'ancient_vault',
    name: '古代秘宝',
    bossName: '黄金の守護ゴーレム',
    icon: '🪙',
    rewardLabel: '大量金貨＆遺物欠片',
    description: '古代宝物庫の守護者を打ち倒し、莫大な金貨と遺物欠片・鉱石を得る。',
  },
] as const;

export const DUNGEON_IDS: readonly DungeonId[] = [
  'lamp_thief',
  'lava_beast',
  'ancient_vault',
] as const;

export interface DungeonReward {
  lamps: number;
  gems: number;
  gold: number;
  skillTickets: number;
  companionTickets: number;
  relicShards: number;
  ore: number;
}

export interface DungeonBattleReport {
  dungeonId: DungeonId;
  floor: number;
  victory: boolean;
  elapsedSec: number;
  damageDealt: number;
  playerRemainingHp: number;
  playerMaxHp: number;
  reward: DungeonReward | null;
  isFirstClear: boolean;
}

export function getEffectiveKeyRegenSec(state: Pick<GameState, 'research'>): number {
  const speedRate = calcResearchBonuses(state.research).keyRegenSpeedRate;
  return Math.max(60, Math.round(DUNGEON_KEY_REGEN_SEC * (1 - speedRate)));
}

export function getDungeonFloorReward(
  dungeonId: DungeonId,
  floor: number,
  isFirstClear = false,
): DungeonReward {
  const f = Math.max(1, Math.min(500, Math.floor(floor)));
  const mult = isFirstClear ? 1.5 : 1.0;

  if (dungeonId === 'lamp_thief') {
    const lamps = Math.round((24 + (f - 1) * 8) * mult);
    const gold = Math.round(400 * Math.pow(1.16, Math.min(f - 1, 180)) * mult);
    const ore = Math.round((6 + (f - 1) * 2) * mult);
    return { lamps, gems: 0, gold, skillTickets: 0, companionTickets: 0, relicShards: 0, ore };
  }
  if (dungeonId === 'lava_beast') {
    const gems = Math.round((180 + (f - 1) * 45) * mult);
    const tickets = Math.max(1, Math.round((3 + Math.floor((f - 1) / 2)) * mult));
    const ore = Math.round((6 + (f - 1) * 2) * mult);
    return {
      lamps: 0,
      gems,
      gold: 0,
      skillTickets: tickets,
      companionTickets: tickets,
      relicShards: 0,
      ore,
    };
  }
  const gold = Math.round(2_400 * Math.pow(1.25, Math.min(f - 1, 180)) * mult);
  const relicShards = Math.round((14 + (f - 1) * 4) * mult);
  const ore = Math.round((10 + (f - 1) * 3) * mult);
  return { lamps: 0, gems: 0, gold, skillTickets: 0, companionTickets: 0, relicShards, ore };
}

function applyDungeonReward(state: GameState, reward: DungeonReward): void {
  state.lamps += reward.lamps;
  state.gems += reward.gems;
  state.gold += reward.gold;
  state.skills.tickets += reward.skillTickets;
  state.companions.tickets += reward.companionTickets;
  state.relics.shards += reward.relicShards;
  state.research.ore += reward.ore;
}

/**
 * 経過秒数に応じて全ダンジョンの鍵を自動回復（研究ツリーの回復時間短縮を完全反映）。
 */
export function regenDungeonKeys(state: GameState, elapsedSeconds: number): number {
  const safeSec = Math.max(0, Math.floor(Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0));
  if (safeSec <= 0) return 0;

  const interval = getEffectiveKeyRegenSec(state);
  let totalRestored = 0;
  for (const id of DUNGEON_IDS) {
    const prog = state.dungeons[id];
    if (prog.keys >= DUNGEON_MAX_KEYS) {
      prog.keyRegenRemainderSec = 0;
      continue;
    }
    const combined = prog.keyRegenRemainderSec + safeSec;
    const gained = Math.floor(combined / interval);
    if (gained > 0) {
      const actual = Math.min(DUNGEON_MAX_KEYS - prog.keys, gained);
      prog.keys += actual;
      totalRestored += actual;
    }
    prog.keyRegenRemainderSec = prog.keys >= DUNGEON_MAX_KEYS ? 0 : combined % interval;
  }
  return totalRestored;
}

export function grantBossMilestoneDungeonKeys(state: GameState): boolean {
  state.dungeons.bossDefeatsSinceKeyBonus += 1;
  if (state.dungeons.bossDefeatsSinceKeyBonus < 5) return false;
  state.dungeons.bossDefeatsSinceKeyBonus = 0;
  let granted = false;
  for (const id of DUNGEON_IDS) {
    if (state.dungeons[id].keys < DUNGEON_MAX_KEYS) {
      state.dungeons[id].keys += 1;
      granted = true;
    }
  }
  return granted;
}

function computeRawDamage(atk: number, def: number): number {
  const mitigation = def / (def + 100 + atk * 0.4);
  return Math.max(1, Math.round(atk * (1 - mitigation)));
}

/**
 * プレイヤーの現在ステータス・ジョブ・スキル5枠・仲間5枠・遺物(ボス特効等)を使った
 * 決定論的ダンジョン戦闘シミュレーション（最大30秒決着）。
 */
export function challengeDungeon(
  state: GameState,
  dungeonId: DungeonId,
  rng: PRNG,
): DungeonBattleReport | null {
  const prog = state.dungeons[dungeonId];
  if (prog.keys <= 0) return null;

  const targetFloor = prog.clearedFloor + 1;
  const stats = calcPlayerStats(state);

  const floorScale = Math.pow(1.28, Math.min(targetFloor - 1, 180)) * (1 + (targetFloor - 1) * 0.16);
  const bossMaxHp = Math.max(180, Math.round(320 * floorScale));
  const bossAtk = Math.max(8, Math.round(18 * floorScale));
  const bossDef = Math.max(2, Math.round(6 * floorScale));
  const bossAspd = 0.75;

  let playerHp = stats.maxHp;
  let bossHp = bossMaxHp;
  let playerTimer = 0;
  let bossTimer = 0;
  let bossStun = 0;
  let hitCount = 0;
  let damageDealt = 0;

  let atkBuffPct = 0;
  let atkBuffTimer = 0;
  let aspdBuffPct = 0;
  let aspdBuffTimer = 0;

  const skillCds = [0, 0, 0, 0, 0];
  const compTimers = [0, 0, 0, 0, 0];
  const dt = 0.1;
  const maxSteps = Math.round(DUNGEON_SIM_MAX_SECONDS / dt);
  let elapsed = 0;

  for (let step = 0; step < maxSteps && bossHp > 0 && playerHp > 0; step++) {
    elapsed = Number(((step + 1) * dt).toFixed(1));

    if (atkBuffTimer > 0) {
      atkBuffTimer = Math.max(0, atkBuffTimer - dt);
      if (atkBuffTimer === 0) atkBuffPct = 0;
    }
    if (aspdBuffTimer > 0) {
      aspdBuffTimer = Math.max(0, aspdBuffTimer - dt);
      if (aspdBuffTimer === 0) aspdBuffPct = 0;
    }

    const effAtk = Math.round(stats.atk * (1 + atkBuffPct / 100));
    const effAspd = Math.min(6.0, stats.aspd * (1 + aspdBuffPct / 100));

    // スキル自動発動（ボス特効＋技能倍率反映）
    for (let i = 0; i < 5; i++) {
      const sid = state.skills.equippedIds[i];
      if (!sid) continue;
      const def = SKILL_MAP[sid];
      const owned = state.skills.owned[sid];
      if (!def || !owned) continue;
      skillCds[i] = Math.max(0, (skillCds[i] ?? 0) - dt);
      if (skillCds[i] === 0 && bossHp > 0) {
        const power = def.basePower + (owned.level - 1) * def.powerPerLevel;
        skillCds[i] = Math.max(2.0, def.cooldownSec * (1 - stats.skillCdReduction));
        if (def.effectKind === 'heal') {
          playerHp = Math.min(stats.maxHp, playerHp + Math.round((stats.maxHp * power) / 100));
        } else if (def.effectKind === 'atk_buff') {
          atkBuffPct = Math.max(atkBuffPct, power);
          atkBuffTimer = Math.max(atkBuffTimer, def.durationSec);
        } else if (def.effectKind === 'aspd_buff') {
          aspdBuffPct = Math.max(aspdBuffPct, power);
          aspdBuffTimer = Math.max(aspdBuffTimer, def.durationSec);
        } else {
          let sdmg = Math.max(
            1,
            Math.round(computeRawDamage(effAtk * power, bossDef) * stats.skillDmgMult * stats.bossDmgMult),
          );
          if (stats.skillCrit > 0 && rng.next() * 100 < stats.skillCrit) {
            sdmg = Math.round(sdmg * stats.critDmgMult);
          }
          bossHp = Math.max(0, bossHp - sdmg);
          damageDealt += sdmg;
          if (def.effectKind === 'freeze_stun' && bossHp > 0) {
            bossStun = Math.max(bossStun, def.durationSec + stats.stunDurationBonus);
          }
        }
      }
    }
    if (bossHp <= 0) break;

    // 仲間攻撃（仲間倍率＋ボス特効反映）
    for (let i = 0; i < 5; i++) {
      const cid = state.companions.equippedIds[i];
      if (!cid) continue;
      const def = COMPANION_MAP[cid];
      const owned = state.companions.owned[cid];
      if (!def || !owned) continue;
      compTimers[i] = (compTimers[i] ?? 0) + dt * def.aspd;
      if ((compTimers[i] ?? 0) >= 1.0 && bossHp > 0) {
        compTimers[i] = (compTimers[i] ?? 0) - 1.0;
        const lvMult = 1 + (owned.level - 1) * 0.14;
        let pdmg = Math.max(
          1,
          Math.round(
            computeRawDamage(effAtk * def.atkRatio * lvMult, bossDef) *
              stats.palDmgMult *
              stats.bossDmgMult,
          ),
        );
        if (stats.palCrit > 0 && rng.next() * 100 < stats.palCrit) {
          pdmg = Math.round(pdmg * stats.critDmgMult);
        }
        bossHp = Math.max(0, bossHp - pdmg);
        damageDealt += pdmg;
      }
    }
    if (bossHp <= 0) break;

    // プレイヤー攻撃
    playerTimer += dt * effAspd;
    if (playerTimer >= 1.0) {
      playerTimer -= 1.0;
      const strike = (mult: number) => {
        if (bossHp <= 0) return;
        let dmg = Math.max(1, Math.round(computeRawDamage(effAtk, bossDef) * mult * stats.bossDmgMult));
        if (rng.next() * 100 < stats.crit) {
          dmg = Math.round(dmg * stats.critDmgMult);
        }
        bossHp = Math.max(0, bossHp - dmg);
        damageDealt += dmg;
        hitCount += 1;
        if (stats.lifesteal > 0) {
          playerHp = Math.min(stats.maxHp, playerHp + Math.round((dmg * stats.lifesteal) / 100));
        }
        if (bossHp > 0 && stats.stun > 0 && rng.next() * 100 < stats.stun) {
          bossStun = Math.max(bossStun, 1.0 + stats.stunDurationBonus);
        }
        if (bossHp > 0 && stats.burstEveryHits > 0 && hitCount % stats.burstEveryHits === 0) {
          let bdmg = Math.max(
            1,
            Math.round(
              computeRawDamage(effAtk * stats.burstAtkMult, bossDef) *
                stats.skillDmgMult *
                stats.bossDmgMult,
            ),
          );
          if (stats.skillCrit > 0 && rng.next() * 100 < stats.skillCrit) {
            bdmg = Math.round(bdmg * stats.critDmgMult);
          }
          bossHp = Math.max(0, bossHp - bdmg);
          damageDealt += bdmg;
        }
      };

      strike(1.0);
      if (bossHp > 0 && stats.combo > 0 && rng.next() * 100 < stats.combo) {
        strike(stats.comboDmgMult);
      }
    }
    if (bossHp <= 0) break;

    // ボス攻撃
    if (bossStun > 0) {
      bossStun = Math.max(0, bossStun - dt);
    } else {
      bossTimer += dt * bossAspd;
      if (bossTimer >= 1.0) {
        bossTimer -= 1.0;
        if (!(stats.evasion > 0 && rng.next() * 100 < stats.evasion)) {
          const bd = Math.max(
            1,
            Math.round(computeRawDamage(bossAtk, stats.def) * (1 - stats.damageReduction)),
          );
          playerHp = Math.max(0, playerHp - bd);
          if (playerHp > 0 && bossHp > 0 && stats.counter > 0 && rng.next() * 100 < stats.counter) {
            let cdmg = Math.max(
              1,
              Math.round(
                computeRawDamage(effAtk, bossDef) * stats.counterDmgMult * stats.bossDmgMult,
              ),
            );
            if (rng.next() * 100 < stats.crit) {
              cdmg = Math.round(cdmg * stats.critDmgMult);
            }
            bossHp = Math.max(0, bossHp - cdmg);
            damageDealt += cdmg;
          }
        }
      }
    }
  }

  const victory = bossHp <= 0 && playerHp > 0;
  let reward: DungeonReward | null = null;
  if (victory) {
    prog.keys -= 1;
    prog.clearedFloor = targetFloor;
    reward = getDungeonFloorReward(dungeonId, targetFloor, true);
    applyDungeonReward(state, reward);
  }

  return {
    dungeonId,
    floor: targetFloor,
    victory,
    elapsedSec: elapsed,
    damageDealt,
    playerRemainingHp: playerHp,
    playerMaxHp: stats.maxHp,
    reward,
    isFirstClear: victory,
  };
}

export function sweepDungeon(
  state: GameState,
  dungeonId: DungeonId,
  times: number,
): { count: number; floor: number; reward: DungeonReward } | null {
  const prog = state.dungeons[dungeonId];
  if (prog.clearedFloor <= 0 || prog.keys <= 0) return null;

  const actualCount = Math.max(1, Math.min(prog.keys, Math.floor(times)));
  const unit = getDungeonFloorReward(dungeonId, prog.clearedFloor, false);
  const total: DungeonReward = {
    lamps: unit.lamps * actualCount,
    gems: unit.gems * actualCount,
    gold: unit.gold * actualCount,
    skillTickets: unit.skillTickets * actualCount,
    companionTickets: unit.companionTickets * actualCount,
    relicShards: unit.relicShards * actualCount,
    ore: unit.ore * actualCount,
  };
  prog.keys -= actualCount;
  applyDungeonReward(state, total);
  return { count: actualCount, floor: prog.clearedFloor, reward: total };
}

export function hasAnyDungeonKeys(state: Pick<GameState, 'dungeons'>): boolean {
  return DUNGEON_IDS.some((id) => state.dungeons[id].keys >= DUNGEON_MAX_KEYS);
}
