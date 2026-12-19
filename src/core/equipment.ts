import { COMPANION_MAP } from '../data/companions';
import { JOBS, type JobId } from '../data/jobs';
import { getLampLevelEntry } from '../data/lampTable';
import {
  EQUIPMENT_RARITY_ORDER,
  RARITY_META,
  rarityRank,
  type EquipmentRarity,
} from '../data/rarities';
import { calcOwnedCompanionsHpPct, calcOwnedSkillsAtkPct } from './gacha';
import type { PRNG } from './prng';
import { calcRelicBonuses } from './relics';
import { calcResearchBonuses } from './research';
import {
  EQUIPMENT_SLOTS,
  SLOT_META,
  SUB_STAT_TYPES,
  type CompanionSystemState,
  type EquipmentItem,
  type EquipmentSlot,
  type GameState,
  type PlayerStats,
  type RelicsState,
  type ResearchState,
  type SkillSystemState,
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

export function getUnlockedFilterSlots(lampLevel: number): number {
  const lv = Number.isFinite(lampLevel) ? Math.floor(lampLevel) : 1;
  if (lv >= 26) return 3;
  if (lv >= 20) return 2;
  if (lv >= 12) return 1;
  return 0;
}

export function getActiveExcludedSubStats(
  lampLevel: number,
  excludedSubStats: readonly SubStatType[],
): SubStatType[] {
  const maxSlots = getUnlockedFilterSlots(lampLevel);
  if (maxSlots <= 0) return [];
  const unique: SubStatType[] = [];
  for (const s of excludedSubStats) {
    if (SUB_STAT_TYPES.includes(s) && !unique.includes(s)) {
      unique.push(s);
      if (unique.length >= maxSlots) break;
    }
  }
  return unique;
}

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
  excludedSubStats: readonly SubStatType[] = [],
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
  const aspd = Number(
    (w.aspd * (0.9 + Math.min(2.5, meta.statMultiplier * 0.12)) * variance()).toFixed(3),
  );

  const activeExcluded = new Set(getActiveExcludedSubStats(lampLevel, excludedSubStats));
  const preferredPool: SubStatType[] = SUB_STAT_TYPES.filter((t) => !activeExcluded.has(t));
  const fallbackPool: SubStatType[] = SUB_STAT_TYPES.filter((t) => activeExcluded.has(t));

  const subStats: SubStat[] = [];
  for (let i = 0; i < meta.subStatCount; i++) {
    const activePool = preferredPool.length > 0 ? preferredPool : fallbackPool;
    if (activePool.length === 0) break;
    const pickIdx = Math.floor(rng.next() * activePool.length);
    const statType = activePool.splice(pickIdx, 1)[0] as SubStatType;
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

export function shouldStopAutoLamp(
  state: Pick<GameState, 'autoLamp' | 'equipped'>,
  candidate: EquipmentItem,
): boolean {
  const cfg = state.autoLamp;
  if (rarityRank(candidate.rarity) >= rarityRank(cfg.minRarity)) {
    return true;
  }
  const current = state.equipped[candidate.slot] ?? null;
  if (cfg.stopOnPowerUp && candidate.power > (current?.power ?? 0)) {
    return true;
  }
  if (
    cfg.desiredSubStats.length > 0 &&
    candidate.subStats.some((s) => cfg.desiredSubStats.includes(s.type))
  ) {
    return true;
  }
  return false;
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

export function calcPlayerStats(
  state: Pick<GameState, 'playerLevel' | 'equipped'> & {
    jobId?: JobId;
    skills?: SkillSystemState;
    companions?: CompanionSystemState;
    relics?: RelicsState;
    research?: ResearchState;
  },
): PlayerStats {
  const lv = Math.max(1, Math.floor(state.playerLevel));
  const job = JOBS[state.jobId ?? 'adventurer'] ?? JOBS.adventurer;
  const fx = job.effects;

  const relicFx = state.relics ? calcRelicBonuses(state.relics) : null;
  const resFx = state.research ? calcResearchBonuses(state.research) : null;
  const subFlat = resFx?.subStatFlatBonus ?? 0;

  let maxHp = Math.round(160 + (lv - 1) * 32);
  let atk = Math.round(24 + (lv - 1) * 6);
  let def = Math.round(8 + (lv - 1) * 3);
  let aspd = 1.0 + fx.aspdAdd;

  let crit = 5 + (fx.subStatBonus.crit ?? 0) + subFlat;
  let combo = (fx.subStatBonus.combo ?? 0) + subFlat;
  let counter = (fx.subStatBonus.counter ?? 0) + subFlat;
  let evasion = fx.subStatBonus.evasion ?? 0;
  let stun = fx.subStatBonus.stun ?? 0;
  let lifesteal = fx.subStatBonus.lifesteal ?? 0;
  let skillCrit = (fx.subStatBonus.skillCrit ?? 0) + subFlat;
  let palCrit = (fx.subStatBonus.palCrit ?? 0) + subFlat;
  let damageReduction = fx.damageReduction;
  let skillCdReduction = 0;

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

  if (state.companions) {
    for (const cid of state.companions.equippedIds) {
      if (!cid || !state.companions.owned[cid]) continue;
      const cdef = COMPANION_MAP[cid];
      if (!cdef) continue;
      if (cdef.equipAspdBonus) aspd += cdef.equipAspdBonus;
      if (cdef.equipDamageReduction) damageReduction += cdef.equipDamageReduction;
      if (cdef.equipSkillCdReduction) skillCdReduction += cdef.equipSkillCdReduction;
      if (cdef.equipSubStatBonus) {
        crit += cdef.equipSubStatBonus.crit ?? 0;
        combo += cdef.equipSubStatBonus.combo ?? 0;
        counter += cdef.equipSubStatBonus.counter ?? 0;
        evasion += cdef.equipSubStatBonus.evasion ?? 0;
        stun += cdef.equipSubStatBonus.stun ?? 0;
        lifesteal += cdef.equipSubStatBonus.lifesteal ?? 0;
        skillCrit += cdef.equipSubStatBonus.skillCrit ?? 0;
        palCrit += cdef.equipSubStatBonus.palCrit ?? 0;
      }
    }
  }

  const ownedSkillAtkPct = state.skills ? calcOwnedSkillsAtkPct({ skills: state.skills }) : 0;
  const ownedCompanionHpPct = state.companions
    ? calcOwnedCompanionsHpPct({ companions: state.companions })
    : 0;

  const totalHpPct = ownedCompanionHpPct + (relicFx?.ownedHpPct ?? 0) + (resFx?.hpPct ?? 0);
  const totalAtkPct = ownedSkillAtkPct + (relicFx?.ownedAtkPct ?? 0) + (resFx?.atkPct ?? 0);
  const totalDefPct = (relicFx?.ownedDefPct ?? 0) + (resFx?.defPct ?? 0);

  maxHp = Math.max(1, Math.round(maxHp * fx.hpMult * (1 + totalHpPct / 100)));
  atk = Math.max(1, Math.round(atk * fx.atkMult * (1 + totalAtkPct / 100)));
  def = Math.max(1, Math.round(def * fx.defMult * (1 + totalDefPct / 100)));

  aspd = Number(Math.max(0.4, Math.min(5.0, aspd)).toFixed(3));
  damageReduction = Number(Math.max(0, Math.min(0.65, damageReduction)).toFixed(3));
  skillCdReduction = Number(Math.max(0, Math.min(0.5, skillCdReduction)).toFixed(3));
  const cap = (v: number, max: number) => Number(Math.max(0, Math.min(max, v)).toFixed(1));
  crit = cap(crit, 95);
  combo = cap(combo, 90);
  counter = cap(counter, 90);
  evasion = cap(evasion, 75);
  stun = cap(stun, 60);
  lifesteal = cap(lifesteal, 60);
  skillCrit = cap(skillCrit, 95);
  palCrit = cap(palCrit, 95);

  const critDmgMult = Number((1.85 + fx.critDmgBonus + (relicFx?.critDmgPct ?? 0) / 100).toFixed(2));
  const comboDmgMult = Number((fx.comboDmgMult * (1 + (relicFx?.comboDmgPct ?? 0) / 100)).toFixed(2));
  const counterDmgMult = Number(
    (fx.counterDmgMult * (1 + (relicFx?.counterDmgPct ?? 0) / 100)).toFixed(2),
  );
  const skillDmgMult = Number((1 + (relicFx?.skillDmgPct ?? 0) / 100).toFixed(2));
  const palDmgMult = Number((1 + (relicFx?.palDmgPct ?? 0) / 100).toFixed(2));
  const bossDmgMult = Number((1 + (relicFx?.bossDmgPct ?? 0) / 100).toFixed(2));
  const goldGainMult = Number(
    (1 + (relicFx?.goldGainPct ?? 0) / 100 + (resFx?.goldBoostRate ?? 0)).toFixed(2),
  );

  const power = Math.max(
    1,
    Math.round(
      maxHp * 0.25 +
        atk * 4.0 +
        def * 2.2 +
        aspd * 320 +
        (crit + combo + counter + evasion + stun + lifesteal + skillCrit + palCrit) * 18 +
        skillCdReduction * 600 +
        damageReduction * 500 +
        (bossDmgMult - 1) * 450 +
        (skillDmgMult - 1) * 350 +
        (palDmgMult - 1) * 350,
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
    damageReduction,
    critDmgMult,
    comboDmgMult,
    counterDmgMult,
    skillDmgMult,
    palDmgMult,
    bossDmgMult,
    goldGainMult,
    burstEveryHits: fx.burstEveryHits,
    burstAtkMult: fx.burstAtkMult,
    stunDurationBonus: fx.stunDurationBonus,
    skillCdReduction,
    ownedSkillAtkPct,
    ownedCompanionHpPct,
  };
}

export function expRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.round(180 * Math.pow(lv, 1.38));
}
