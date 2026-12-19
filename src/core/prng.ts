export interface PRNG {
  /** [0, 1) の一様乱数を返す */
  next(): number;
  /** [min, max] の整数を返す */
  int(min: number, max: number): number;
  /** 配列から1要素を選ぶ */
  pick<T>(items: readonly T[]): T;
}

/**
 * Mulberry32 ベースの決定論的疑似乱数生成器。
 * テスト再現性確保のため src/core 配下では Math.random を直接使わずこれを使う。
 */
export function createPRNG(seed: number): PRNG {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(min: number, max: number): number {
      const lo = Math.ceil(min);
      const hi = Math.floor(max);
      if (hi <= lo) return lo;
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) {
        throw new Error('Cannot pick from an empty array');
      }
      const idx = Math.floor(next() * items.length);
      return items[Math.min(idx, items.length - 1)] as T;
    },
  };
}
