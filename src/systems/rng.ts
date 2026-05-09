export type RandomSource = () => number;

export type SeededRng = {
  readonly seed: string;
  readonly next: RandomSource;
};

let shiftSeedCounter = 0;

export function createShiftSeed(now = Date.now()): string {
  shiftSeedCounter += 1;
  return `shift-${now}-${shiftSeedCounter}`;
}

export function createShiftRng(seed = createShiftSeed()): SeededRng {
  return createSeededRng(seed);
}

export function createSeededRng(seed: string | number): SeededRng {
  const normalizedSeed = String(seed);
  let state = hashSeed(normalizedSeed);

  return {
    seed: normalizedSeed,
    next: () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;

      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    }
  };
}

function hashSeed(seed: string): number {
  let hash = 2166136261;

  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}
