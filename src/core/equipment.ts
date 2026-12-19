import { getLampLevelEntry } from '../data/lampTable';
import {
  EQUIPMENT_RARITY_ORDER,
  RARITY_META,
  type EquipmentRarity,
} from '../data/rarities';
import type { PRNG } from './prng';
import {
  EQUIPMENT_SLOTS,
  SLOT_META,
  SUB_STAT_TYPES,
  type EquipmentItem,
  type EquipmentSlot,
  type GameState,
  type PlayerStats,
  type SubStat,
  type SubStatType,
} from './types';

const SLOT_WEIGHTS: Record<
  EquipmentSlot,
  { hp: number; atk: number; def: number; aspd: number }
> = {
  weapon: { hp: 0.4, atk: 1.9, def: 0.3, aspd: 0.08 },
  head: { hp: 1.2, atk: 0.6, def: 1.0, aspd: 0.02 },
  face: { hp: 0.9, atk: 0.9, def: 0.8, aspd: 0.04 },
  body: { hp: 1.7, atk: 0.5, def: 1.5, aspd: 0.0 },
  back: { hp: 1.0, atk: 1.0, def: 0.8, aspd: 0.05 },
  arm: { hp: 0.7, atk: 1.4, def: 0.7, aspd: 0.06 },
  leg: { hp: 1.3, atk: 0.7, def: 1.2, aspd: 0.02 },
  foot: { hp: 0.9, atk: 0.8, def: 0.9, aspd: 0.07 },
  neck: { hp: 0.8, atk: 1.2, def: 0.6, aspd: 0.04 },
  ring: { hp: 0.6, atk: 1.5, def: 0.5, aspd: 0.05 },
};

const NAME_PREFIX: Record<EquipmentRarity, string> = {
  N: '素朴な',
  HN: '頑丈な',
  R: '精巧な',
  HR: '魔力の',
  SR: '英雄の',
  SSR: '伝説の',
  LR: '神話の',
  UR: '超越の',
  'UR+': '星辰の',
  EX: '究極の',
  'EX+': '創世の',
};

export function rollLampRarity(lampLevel: number, rng: PRNG): EquipmentRarity {
  const entry = getLampLevelEntry(lampLevel);
  const roll = rng.next() * 100;
  let acc = 0;
  let lastValid: EquipmentRarity = 'N';

  for (const rarity of EQUIPMENT_RARITY_ORDER) {
    const rate = entry.rates[rarity];
    if (rate === undefined || rate <= 0) continue;
    lastValid = rarity;
    acc += rate;
    if (roll < acc) {
      return rarity;
    }
  }
  return lastValid;
}

export function calcItemPower(
  hp: number,
  atk: number,
  def: number,
  aspd: number,
  subStats: readonly SubStat[],
): number {
  const base = hp * 0.25 + atk * 4.0 + def * 2.2 + aspd * 320;
  const subBonus = subStats.reduce((sum, s) => sum + s.value * 18, 0);
  return Math.max(1, Math.round(base + subBonus));
}

export function rollEquipment(
  lampLevel: number,
  playerLevel: number,
  rng: PRNG,
  idSeq: number,
): EquipmentItem {
  const rarity = rollLampRarity(lampLevel, rng);
  const slot = rng.pick(EQUIPMENT_SLOTS);
  const meta = RARITY_META[rarity];
  const w = SLOT_WEIGHTS[slot];

  const levelOffset = rng.int(-1, 1);
  const itemLevel = Math.max(1, Math.floor(playerLevel) + levelOffset);
  const levelScale = 1 + (itemLevel - 1) * 0.22 + Math.pow(itemLevel - 1, 1.25) * 0.06;
  const variance = () => 0.92 + rng.next() * 0.16;

  const hp = Math.max(1, Math.round(48 * levelScale * meta.statMultiplier * w.hp * variance()));
  const atk = Math.max(1, Math.round(12 * levelScale * meta.statMultiplier * w.atk * variance()));
  const def = Math.max(1, Math.round(7 * levelScale * meta.statMultiplier * w.def * variance()));
  const aspd = Number((w.aspd * (0.9 + Math.min(2.5, meta.statMultiplier * 0.12)) * variance()).toFixed(3));

  const subStats: SubStat[] = [];
  const pool: SubStatType[] = [...SUB_STAT_TYPES];
  for (let i = 0; i < meta.subStatCount && pool.length > 0; i++) {
    const pickIdx = Math.floor(rng.next() * pool.length);
    const statType = pool.splice(pickIdx, 1)[0] as SubStatType;
    const rawVal = (1.5 + Math.log2(meta.statMultiplier + 1) * 2.1) * (0.85 + rng.next() * 0.35);
    subStats.push({
      type: statType,
      value: Number(rawVal.toFixed(1)),
    });
  }

  const power = calcItemPower(hp, atk, def, aspd, subStats);
  return {
    id: `eq_${idSeq}_${itemLevel}_${slot}`,
    slot,
    rarity,
    level: itemLevel,
    name: `${NAME_PREFIX[rarity]}${SLOT_META[slot].label}`,
    hp,
    atk,
    def,
    aspd,
    subStats,
    power,
  };
}

export interface EquipmentComparison {
  slot: EquipmentSlot;
  current: EquipmentItem | null;
  candidate: EquipmentItem;
  powerDiff: number;
  hpDiff: number;
  atkDiff: number;
  defDiff: number;
  aspdDiff: number;
}

export function compareEquipment(
  current: EquipmentItem | null | undefined,
  candidate: EquipmentItem,
): EquipmentComparison {
  const cur = current ?? null;
  return {
    slot: candidate.slot,
    current: cur,
    candidate,
    powerDiff: candidate.power - (cur?.power ?? 0),
    hpDiff: candidate.hp - (cur?.hp ?? 0),
    atkDiff: candidate.atk - (cur?.atk ?? 0),
    defDiff: candidate.def - (cur?.def ?? 0),
    aspdDiff: Number((candidate.aspd - (cur?.aspd ?? 0)).toFixed(3)),
  };
}

export function calcPlayerStats(state: Pick<GameState, 'playerLevel' | 'equipped'>): PlayerStats {
  const lv = Math.max(1, Math.floor(state.playerLevel));
  let maxHp = Math.round(160 + (lv - 1) * 32);
  let atk = Math.round(24 + (lv - 1) * 6);
  let def = Math.round(8 + (lv - 1) * 3);
  let aspd = 1.0;

  let crit = 5;
  let combo = 0;
  let counter = 0;
  let evasion = 0;
  let stun = 0;
  let lifesteal = 0;
  let skillCrit = 0;
  let palCrit = 0;

  for (const slot of EQUIPMENT_SLOTS) {
    const item = state.equipped[slot];
    if (!item) continue;
    maxHp += item.hp;
    atk += item.atk;
    def += item.def;
    aspd += item.aspd;
    for (const sub of item.subStats) {
      switch (sub.type) {
        case 'crit':
          crit += sub.value;
          break;
        case 'combo':
          combo += sub.value;
          break;
        case 'counter':
          counter += sub.value;
          break;
        case 'evasion':
          evasion += sub.value;
          break;
        case 'stun':
          stun += sub.value;
          break;
        case 'lifesteal':
          lifesteal += sub.value;
          break;
        case 'skillCrit':
          skillCrit += sub.value;
          break;
        case 'palCrit':
          palCrit += sub.value;
          break;
      }
    }
  }

  // 安全クランプ（0除算や極端な値防止）
  aspd = Number(Math.max(0.4, Math.min(5.0, aspd)).toFixed(3));
  const cap = (v: number, max: number) => Number(Math.max(0, Math.min(max, v)).toFixed(1));
  crit = cap(crit, 95);
  combo = cap(combo, 90);
  counter = cap(counter, 90);
  evasion = cap(evasion, 75);
  stun = cap(stun, 60);
  lifesteal = cap(lifesteal, 60);
  skillCrit = cap(skillCrit, 95);
  palCrit = cap(palCrit, 95);

  const power = Math.max(
    1,
    Math.round(
      maxHp * 0.25 +
        atk * 4.0 +
        def * 2.2 +
        aspd * 320 +
        (crit + combo + counter + evasion + stun + lifesteal + skillCrit + palCrit) * 18,
    ),
  );

  return {
    maxHp,
    atk,
    def,
    aspd,
    crit,
    combo,
    counter,
    evasion,
    stun,
    lifesteal,
    skillCrit,
    palCrit,
    power,
  };
}

export function expRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.round(180 * Math.pow(lv, 1.38));
}
