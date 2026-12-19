import { COMPANION_MAP } from '../data/companions';
import { SKILL_MAP } from '../data/skills';
import { grantBossMilestoneDungeonKeys } from './dungeons';
import { calcPlayerStats } from './equipment';
import type { PRNG } from './prng';
import type { CombatState, DamageEvent, EnemyUnit, GameState } from './types';

const ENEMY_NAMES = [
  'スライム兵',
  'トゲゴブリン',
  '胞子バット',
  '岩ガメ',
  '森のウルフ',
  '鉄骨スケルトン',
  '炎のインプ',
  '深淵のガーディアン',
] as const;

const BOSS_NAMES = [
  '巨大キングスライム',
  '森の暴君ゴブリンロード',
  '古の胞子ドラゴン',
  '鋼鉄ゴーレム王',
  '深淵の魔王',
] as const;

export const WAVES_PER_STAGE = 3;
export const MAX_STAGE = 2000;
export const MAX_STAGE_EXPONENT = 220;

export function formatStageLabel(stage: number): string {
  const safe = Math.max(1, Math.floor(Number.isFinite(stage) ? stage : 1));
  const chapter = Math.floor((safe - 1) / 10) + 1;
  const sub = ((safe - 1) % 10) + 1;
  return `${chapter}-${sub}`;
}

export function spawnEnemy(stage: number, isBoss: boolean): EnemyUnit {
  const safeStage = Number.isFinite(stage) ? stage : 1;
  const s = Math.max(1, Math.min(MAX_STAGE, Math.floor(safeStage)));
  const scale = Math.pow(1.24, Math.min(s - 1, MAX_STAGE_EXPONENT)) * (1 + (s - 1) * 0.12);
  const bossMultHp = isBoss ? 3.2 : 1.0;
  const bossMultAtk = isBoss ? 1.55 : 1.0;

  const maxHp = Math.max(20, Math.round(95 * scale * bossMultHp));
  const atk = Math.max(4, Math.round(14 * scale * bossMultAtk));
  const def = Math.max(1, Math.round(4 * scale * (isBoss ? 1.3 : 1.0)));

  const namePool = isBoss ? BOSS_NAMES : ENEMY_NAMES;
  const name = namePool[(s - 1) % namePool.length] as string;

  return {
    name: isBoss ? `BOSS ${name}` : name,
    isBoss,
    maxHp,
    hp: maxHp,
    atk,
    def,
    aspd: isBoss ? 0.78 : 0.72,
    attackTimer: 0,
    stunTimer: 0,
  };
}

export function createInitialCombatState(maxHp: number): CombatState {
  return {
    stage: 1,
    wave: 1,
    isBossFight: false,
    bossLoopFarming: false,
    playerHp: maxHp,
    playerAttackTimer: 0,
    playerStunTimer: 0,
    playerHitCounter: 0,
    skillCooldowns: [0, 0, 0, 0, 0],
    companionTimers: [0, 0, 0, 0, 0],
    companionFlashes: [0, 0, 0, 0, 0],
    atkBuffPct: 0,
    atkBuffTimer: 0,
    aspdBuffPct: 0,
    aspdBuffTimer: 0,
    activeSkillVfx: null,
    enemy: spawnEnemy(1, false),
    damageEvents: [],
    nextEventId: 1,
    killsTotal: 0,
    lastPlayerAttackFlash: 0,
    lastEnemyAttackFlash: 0,
    lastBurstFlash: 0,
  };
}

function pushEvent(
  combat: CombatState,
  target: 'player' | 'enemy',
  amount: number,
  kind: DamageEvent['kind'],
): void {
  const id = combat.nextEventId++;
  const jitterPattern = [0, -0.8, 0.8, -0.4, 0.4] as const;
  const offsetX = jitterPattern[id % jitterPattern.length] ?? 0;
  combat.damageEvents.push({
    id,
    target,
    amount: Math.max(0, Math.round(amount)),
    kind,
    ttl: 0.85,
    offsetX,
  });
  if (combat.damageEvents.length > 22) {
    combat.damageEvents.splice(0, combat.damageEvents.length - 22);
  }
}

function computeRawDamage(atk: number, def: number): number {
  const mitigation = def / (def + 100 + atk * 0.4);
  return Math.max(1, Math.round(atk * (1 - mitigation)));
}

function getEffectiveAtk(baseAtk: number, combat: CombatState): number {
  return Math.max(1, Math.round(baseAtk * (1 + combat.atkBuffPct / 100)));
}

function getEffectiveAspd(baseAspd: number, combat: CombatState): number {
  return Math.min(6.0, baseAspd * (1 + combat.aspdBuffPct / 100));
}

function handleEnemyDefeated(state: GameState, rng: PRNG): void {
  const combat = state.combat;
  const stats = calcPlayerStats(state);
  const stage = Math.max(1, Math.min(MAX_STAGE, combat.stage));
  const wasBoss = combat.isBossFight;

  combat.killsTotal += 1;

  const expPow = Math.min(stage - 1, MAX_STAGE_EXPONENT);
  const baseGold = Math.round(45 * Math.pow(1.18, expPow) * stats.goldGainMult);
  state.gold += wasBoss ? baseGold * 4 : baseGold;

  if (wasBoss) {
    state.lamps += 5;
    state.gems += 50;
    state.relics.shards += 6;
    state.research.ore += 8;
    grantBossMilestoneDungeonKeys(state);
    combat.stage = Math.min(MAX_STAGE, combat.stage + 1);
    combat.wave = 1;
    combat.isBossFight = false;
    combat.bossLoopFarming = false;
    combat.playerHp = stats.maxHp;
    combat.enemy = spawnEnemy(combat.stage, false);
  } else {
    if (rng.next() < 0.65) {
      state.lamps += 1;
    }
    if (rng.next() < 0.45) {
      state.research.ore += 1;
    }
    if (combat.bossLoopFarming) {
      combat.wave = (combat.wave % WAVES_PER_STAGE) + 1;
      combat.isBossFight = false;
      combat.playerHp = Math.min(stats.maxHp, combat.playerHp + Math.round(stats.maxHp * 0.25));
      combat.enemy = spawnEnemy(combat.stage, false);
    } else if (combat.wave >= WAVES_PER_STAGE) {
      combat.isBossFight = true;
      combat.playerHp = stats.maxHp;
      combat.enemy = spawnEnemy(combat.stage, true);
    } else {
      combat.wave += 1;
      combat.isBossFight = false;
      combat.playerHp = Math.min(stats.maxHp, combat.playerHp + Math.round(stats.maxHp * 0.3));
      combat.enemy = spawnEnemy(combat.stage, false);
    }
  }
  combat.playerAttackTimer = 0;
}

/**
 * 指定スロット(0..4)のアクティブ技能を発動する（オート/手動タップ共通・DOM非依存）。
 */
export function triggerSkillSlot(state: GameState, slotIdx: number, rng: PRNG): boolean {
  if (slotIdx < 0 || slotIdx >= 5) return false;
  const combat = state.combat;
  if (combat.playerHp <= 0 || combat.enemy.hp <= 0) return false;

  const skillId = state.skills.equippedIds[slotIdx];
  if (!skillId) return false;
  const def = SKILL_MAP[skillId];
  const owned = state.skills.owned[skillId];
  if (!def || !owned) return false;

  if ((combat.skillCooldowns[slotIdx] ?? 0) > 0.001) return false;

  const stats = calcPlayerStats(state);
  const effAtk = getEffectiveAtk(stats.atk, combat);
  const power = def.basePower + (owned.level - 1) * def.powerPerLevel;
  const effectiveCd = Math.max(2.0, Number((def.cooldownSec * (1 - stats.skillCdReduction)).toFixed(2)));
  combat.skillCooldowns[slotIdx] = effectiveCd;

  combat.activeSkillVfx = {
    effectKind: def.effectKind,
    icon: def.icon,
    ttl: 0.45,
    maxTtl: 0.45,
  };

  if (def.effectKind === 'heal') {
    const heal = Math.max(1, Math.round((stats.maxHp * power) / 100));
    combat.playerHp = Math.min(stats.maxHp, combat.playerHp + heal);
    pushEvent(combat, 'player', heal, 'heal');
    return true;
  }

  if (def.effectKind === 'atk_buff') {
    combat.atkBuffPct = Math.max(combat.atkBuffPct, power);
    combat.atkBuffTimer = Math.max(combat.atkBuffTimer, def.durationSec);
    return true;
  }

  if (def.effectKind === 'aspd_buff') {
    combat.aspdBuffPct = Math.max(combat.aspdBuffPct, power);
    combat.aspdBuffTimer = Math.max(combat.aspdBuffTimer, def.durationSec);
    return true;
  }

  // 攻撃系スキル（遺物の技能ダメージ倍率＆ボス特効＆技能会心 skillCrit を反映）
  const bossMult = combat.enemy.isBoss ? stats.bossDmgMult : 1.0;
  let dmg = Math.max(
    1,
    Math.round(computeRawDamage(effAtk * power, combat.enemy.def) * stats.skillDmgMult * bossMult),
  );
  let kind: DamageEvent['kind'] = 'skill';
  if (stats.skillCrit > 0 && rng.next() * 100 < stats.skillCrit) {
    dmg = Math.round(dmg * stats.critDmgMult);
    kind = 'skill_crit';
  }
  combat.enemy.hp = Math.max(0, combat.enemy.hp - dmg);
  pushEvent(combat, 'enemy', dmg, kind);

  if (def.effectKind === 'freeze_stun' && combat.enemy.hp > 0) {
    combat.enemy.stunTimer = Math.max(
      combat.enemy.stunTimer,
      def.durationSec + stats.stunDurationBonus,
    );
    pushEvent(combat, 'enemy', 0, 'stun');
  }

  if (combat.enemy.hp <= 0) {
    handleEnemyDefeated(state, rng);
  }
  return true;
}

function performPlayerStrike(
  state: GameState,
  rng: PRNG,
  kind: 'normal' | 'combo' | 'counter',
): void {
  const combat = state.combat;
  if (combat.enemy.hp <= 0 || combat.playerHp <= 0) return;

  const stats = calcPlayerStats(state);
  const effAtk = getEffectiveAtk(stats.atk, combat);
  const bossMult = combat.enemy.isBoss ? stats.bossDmgMult : 1.0;
  let dmg = Math.max(1, Math.round(computeRawDamage(effAtk, combat.enemy.def) * bossMult));

  if (kind === 'combo') {
    dmg = Math.max(1, Math.round(dmg * stats.comboDmgMult));
  } else if (kind === 'counter') {
    dmg = Math.max(1, Math.round(dmg * stats.counterDmgMult));
  }

  let displayKind: DamageEvent['kind'] = kind;
  if (rng.next() * 100 < stats.crit) {
    dmg = Math.max(1, Math.round(dmg * stats.critDmgMult));
    displayKind = kind === 'normal' ? 'crit' : kind;
  }

  combat.enemy.hp = Math.max(0, combat.enemy.hp - dmg);
  combat.lastPlayerAttackFlash = 0.18;
  combat.playerHitCounter += 1;
  pushEvent(combat, 'enemy', dmg, displayKind);

  if (stats.lifesteal > 0) {
    const heal = Math.round((dmg * stats.lifesteal) / 100);
    if (heal > 0) {
      combat.playerHp = Math.min(stats.maxHp, combat.playerHp + heal);
      pushEvent(combat, 'player', heal, 'heal');
    }
  }

  if (combat.enemy.hp > 0 && stats.stun > 0 && rng.next() * 100 < stats.stun) {
    combat.enemy.stunTimer = Math.max(combat.enemy.stunTimer, 1.0 + stats.stunDurationBonus);
    pushEvent(combat, 'enemy', 0, 'stun');
  }

  if (
    combat.enemy.hp > 0 &&
    stats.burstEveryHits > 0 &&
    combat.playerHitCounter % stats.burstEveryHits === 0
  ) {
    let burstDmg = Math.max(
      1,
      Math.round(
        computeRawDamage(effAtk * stats.burstAtkMult, combat.enemy.def) *
          stats.skillDmgMult *
          bossMult,
      ),
    );
    if (stats.skillCrit > 0 && rng.next() * 100 < stats.skillCrit) {
      burstDmg = Math.round(burstDmg * stats.critDmgMult);
    }
    combat.enemy.hp = Math.max(0, combat.enemy.hp - burstDmg);
    combat.lastBurstFlash = 0.3;
    pushEvent(combat, 'enemy', burstDmg, 'burst');
  }
}

function handlePlayerDefeated(state: GameState): void {
  const combat = state.combat;
  const stats = calcPlayerStats(state);

  if (combat.isBossFight) {
    combat.bossLoopFarming = true;
  }
  combat.isBossFight = false;
  combat.wave = 1;
  combat.playerHp = stats.maxHp;
  combat.playerAttackTimer = 0;
  combat.playerStunTimer = 0;
  combat.playerHitCounter = 0;
  combat.enemy = spawnEnemy(combat.stage, false);
}

/**
 * 固定タイムステップ dt（秒）で戦闘・スキル5枠・仲間5枠を1ステップ進める（DOM非依存）。
 */
export function stepCombat(state: GameState, dt: number, rng: PRNG): void {
  const safeDt = Math.max(0, Math.min(0.25, Number.isFinite(dt) ? dt : 0));
  if (safeDt <= 0) return;

  const combat = state.combat;
  const stats = calcPlayerStats(state);

  if (combat.playerHp > stats.maxHp) {
    combat.playerHp = stats.maxHp;
  }

  // エフェクト・バフタイマー更新
  combat.lastPlayerAttackFlash = Math.max(0, combat.lastPlayerAttackFlash - safeDt);
  combat.lastEnemyAttackFlash = Math.max(0, combat.lastEnemyAttackFlash - safeDt);
  combat.lastBurstFlash = Math.max(0, combat.lastBurstFlash - safeDt);

  if (combat.activeSkillVfx) {
    combat.activeSkillVfx.ttl -= safeDt;
    if (combat.activeSkillVfx.ttl <= 0) {
      combat.activeSkillVfx = null;
    }
  }

  if (combat.atkBuffTimer > 0) {
    combat.atkBuffTimer = Math.max(0, combat.atkBuffTimer - safeDt);
    if (combat.atkBuffTimer === 0) combat.atkBuffPct = 0;
  }
  if (combat.aspdBuffTimer > 0) {
    combat.aspdBuffTimer = Math.max(0, combat.aspdBuffTimer - safeDt);
    if (combat.aspdBuffTimer === 0) combat.aspdBuffPct = 0;
  }

  for (let i = combat.damageEvents.length - 1; i >= 0; i--) {
    const ev = combat.damageEvents[i];
    if (!ev) continue;
    ev.ttl -= safeDt;
    if (ev.ttl <= 0) {
      combat.damageEvents.splice(i, 1);
    }
  }

  // 1. スキル5枠のクールダウン進行 ＆ オート発動
  for (let i = 0; i < 5; i++) {
    const curCd = combat.skillCooldowns[i] ?? 0;
    if (curCd > 0) {
      combat.skillCooldowns[i] = Math.max(0, curCd - safeDt);
    }
    if (
      state.skills.autoCast &&
      (combat.skillCooldowns[i] ?? 0) === 0 &&
      state.skills.equippedIds[i]
    ) {
      const fired = triggerSkillSlot(state, i, rng);
      if (fired && combat.enemy.hp <= 0) {
        return;
      }
    }
  }

  // 2. 仲間5枠の独立攻撃（palCrit を実戦反映）
  const effAtk = getEffectiveAtk(stats.atk, combat);
  for (let i = 0; i < 5; i++) {
    combat.companionFlashes[i] = Math.max(0, (combat.companionFlashes[i] ?? 0) - safeDt);
    const cid = state.companions.equippedIds[i];
    if (!cid) continue;
    const cdef = COMPANION_MAP[cid];
    const owned = state.companions.owned[cid];
    if (!cdef || !owned) continue;

    combat.companionTimers[i] = (combat.companionTimers[i] ?? 0) + safeDt * cdef.aspd;
    if ((combat.companionTimers[i] ?? 0) >= 1.0) {
      combat.companionTimers[i] = (combat.companionTimers[i] ?? 0) - 1.0;
      const lvMult = 1 + (owned.level - 1) * 0.14;
      const bossMult = combat.enemy.isBoss ? stats.bossDmgMult : 1.0;
      let pdmg = Math.max(
        1,
        Math.round(
          computeRawDamage(effAtk * cdef.atkRatio * lvMult, combat.enemy.def) *
            stats.palDmgMult *
            bossMult,
        ),
      );
      let kind: DamageEvent['kind'] = 'pal';
      if (stats.palCrit > 0 && rng.next() * 100 < stats.palCrit) {
        pdmg = Math.round(pdmg * stats.critDmgMult);
        kind = 'pal_crit';
      }
      combat.enemy.hp = Math.max(0, combat.enemy.hp - pdmg);
      combat.companionFlashes[i] = 0.22;
      pushEvent(combat, 'enemy', pdmg, kind);

      if (combat.enemy.hp <= 0) {
        handleEnemyDefeated(state, rng);
        return;
      }
    }
  }

  // 3. プレイヤーの通常攻撃サイクル
  if (combat.playerStunTimer > 0) {
    combat.playerStunTimer = Math.max(0, combat.playerStunTimer - safeDt);
  } else {
    const effAspd = getEffectiveAspd(stats.aspd, combat);
    combat.playerAttackTimer += safeDt * effAspd;
    if (combat.playerAttackTimer >= 1.0) {
      combat.playerAttackTimer -= 1.0;
      performPlayerStrike(state, rng, 'normal');

      if (combat.enemy.hp > 0 && stats.combo > 0 && rng.next() * 100 < stats.combo) {
        performPlayerStrike(state, rng, 'combo');
      }

      if (combat.enemy.hp <= 0) {
        handleEnemyDefeated(state, rng);
        return;
      }
    }
  }

  // 4. 敵の攻撃サイクル
  if (combat.enemy.stunTimer > 0) {
    combat.enemy.stunTimer = Math.max(0, combat.enemy.stunTimer - safeDt);
  } else {
    combat.enemy.attackTimer += safeDt * combat.enemy.aspd;
    if (combat.enemy.attackTimer >= 1.0) {
      combat.enemy.attackTimer -= 1.0;

      if (stats.evasion > 0 && rng.next() * 100 < stats.evasion) {
        pushEvent(combat, 'player', 0, 'evade');
      } else {
        const raw = computeRawDamage(combat.enemy.atk, stats.def);
        const dmg = Math.max(1, Math.round(raw * (1 - stats.damageReduction)));
        combat.playerHp = Math.max(0, combat.playerHp - dmg);
        combat.lastEnemyAttackFlash = 0.18;
        pushEvent(combat, 'player', dmg, 'normal');

        if (
          combat.playerHp > 0 &&
          combat.enemy.hp > 0 &&
          stats.counter > 0 &&
          rng.next() * 100 < stats.counter
        ) {
          performPlayerStrike(state, rng, 'counter');
          if (combat.enemy.hp <= 0) {
            handleEnemyDefeated(state, rng);
            return;
          }
        }
      }

      if (combat.playerHp <= 0) {
        handlePlayerDefeated(state);
      }
    }
  }
}
