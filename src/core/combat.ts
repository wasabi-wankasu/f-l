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

export function formatStageLabel(stage: number): string {
  const safe = Math.max(1, Math.floor(stage));
  const chapter = Math.floor((safe - 1) / 10) + 1;
  const sub = ((safe - 1) % 10) + 1;
  return `${chapter}-${sub}`;
}

export const MAX_STAGE = 2000;

export function spawnEnemy(stage: number, isBoss: boolean): EnemyUnit {
  const safeStage = Number.isFinite(stage) ? stage : 1;
  const s = Math.max(1, Math.min(MAX_STAGE, Math.floor(safeStage)));
  const scale = Math.pow(1.24, Math.min(s - 1, 220)) * (1 + (s - 1) * 0.12);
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
    enemy: spawnEnemy(1, false),
    damageEvents: [],
    nextEventId: 1,
    killsTotal: 0,
    lastPlayerAttackFlash: 0,
    lastEnemyAttackFlash: 0,
  };
}

function pushEvent(
  combat: CombatState,
  target: 'player' | 'enemy',
  amount: number,
  kind: DamageEvent['kind'],
): void {
  combat.damageEvents.push({
    id: combat.nextEventId++,
    target,
    amount: Math.max(0, Math.round(amount)),
    kind,
    ttl: 0.85,
  });
  if (combat.damageEvents.length > 18) {
    combat.damageEvents.splice(0, combat.damageEvents.length - 18);
  }
}

function computeRawDamage(atk: number, def: number): number {
  const mitigation = def / (def + 100 + atk * 0.4);
  return Math.max(1, Math.round(atk * (1 - mitigation)));
}

function performPlayerStrike(
  state: GameState,
  rng: PRNG,
  kind: 'normal' | 'combo' | 'counter',
): void {
  const combat = state.combat;
  if (combat.enemy.hp <= 0 || combat.playerHp <= 0) return;

  const stats = calcPlayerStats(state);
  let dmg = computeRawDamage(stats.atk, combat.enemy.def);
  let displayKind: DamageEvent['kind'] = kind;

  if (rng.next() * 100 < stats.crit) {
    dmg = Math.round(dmg * 1.85);
    displayKind = kind === 'normal' ? 'crit' : kind;
  }

  combat.enemy.hp = Math.max(0, combat.enemy.hp - dmg);
  combat.lastPlayerAttackFlash = 0.16;
  pushEvent(combat, 'enemy', dmg, displayKind);

  if (stats.lifesteal > 0) {
    const heal = Math.round((dmg * stats.lifesteal) / 100);
    if (heal > 0) {
      combat.playerHp = Math.min(stats.maxHp, combat.playerHp + heal);
      pushEvent(combat, 'player', heal, 'heal');
    }
  }

  if (combat.enemy.hp > 0 && stats.stun > 0 && rng.next() * 100 < stats.stun) {
    combat.enemy.stunTimer = Math.max(combat.enemy.stunTimer, 1.0);
    pushEvent(combat, 'enemy', 0, 'stun');
  }
}

function handleEnemyDefeated(state: GameState, rng: PRNG): void {
  const combat = state.combat;
  const stats = calcPlayerStats(state);
  const stage = combat.stage;
  const wasBoss = combat.isBossFight;

  combat.killsTotal += 1;

  // 報酬付与
  const baseGold = Math.round(45 * Math.pow(1.18, stage - 1));
  state.gold += wasBoss ? baseGold * 4 : baseGold;

  if (wasBoss) {
    state.lamps += 5;
    state.gems += 30;
    combat.stage += 1;
    combat.wave = 1;
    combat.isBossFight = false;
    combat.bossLoopFarming = false;
    combat.playerHp = stats.maxHp;
    combat.enemy = spawnEnemy(combat.stage, false);
  } else {
    // 雑魚撃破でも高確率でランプ獲得（連打の中毒性を維持）
    if (rng.next() < 0.65) {
      state.lamps += 1;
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
  combat.enemy = spawnEnemy(combat.stage, false);
}

/**
 * 固定タイムステップ dt（秒）で戦闘を1ステップ進める（DOM非依存）。
 */
export function stepCombat(state: GameState, dt: number, rng: PRNG): void {
  const safeDt = Math.max(0, Math.min(0.25, Number.isFinite(dt) ? dt : 0));
  if (safeDt <= 0) return;

  const combat = state.combat;
  const stats = calcPlayerStats(state);

  // 最大HP変動時のクランプ
  if (combat.playerHp > stats.maxHp) {
    combat.playerHp = stats.maxHp;
  }

  // エフェクトTTL更新
  combat.lastPlayerAttackFlash = Math.max(0, combat.lastPlayerAttackFlash - safeDt);
  combat.lastEnemyAttackFlash = Math.max(0, combat.lastEnemyAttackFlash - safeDt);
  for (let i = combat.damageEvents.length - 1; i >= 0; i--) {
    const ev = combat.damageEvents[i];
    if (!ev) continue;
    ev.ttl -= safeDt;
    if (ev.ttl <= 0) {
      combat.damageEvents.splice(i, 1);
    }
  }

  // プレイヤーの攻撃サイクル
  if (combat.playerStunTimer > 0) {
    combat.playerStunTimer = Math.max(0, combat.playerStunTimer - safeDt);
  } else {
    combat.playerAttackTimer += safeDt * stats.aspd;
    if (combat.playerAttackTimer >= 1.0) {
      combat.playerAttackTimer -= 1.0;
      performPlayerStrike(state, rng, 'normal');

      // 連撃判定（敵がまだ生存している場合のみ）
      if (combat.enemy.hp > 0 && stats.combo > 0 && rng.next() * 100 < stats.combo) {
        performPlayerStrike(state, rng, 'combo');
      }

      if (combat.enemy.hp <= 0) {
        handleEnemyDefeated(state, rng);
        return;
      }
    }
  }

  // 敵の攻撃サイクル
  if (combat.enemy.stunTimer > 0) {
    combat.enemy.stunTimer = Math.max(0, combat.enemy.stunTimer - safeDt);
  } else {
    combat.enemy.attackTimer += safeDt * combat.enemy.aspd;
    if (combat.enemy.attackTimer >= 1.0) {
      combat.enemy.attackTimer -= 1.0;

      // プレイヤーの回避判定
      if (stats.evasion > 0 && rng.next() * 100 < stats.evasion) {
        pushEvent(combat, 'player', 0, 'evade');
      } else {
        const dmg = computeRawDamage(combat.enemy.atk, stats.def);
        combat.playerHp = Math.max(0, combat.playerHp - dmg);
        combat.lastEnemyAttackFlash = 0.16;
        pushEvent(combat, 'player', dmg, 'normal');

        // 生存していれば反撃判定（無限ループなし・1被弾1回のみ）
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
