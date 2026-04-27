import type { BondState } from "../types/content.ts";

export const BOND_BONUS_PER_LEVEL = 0.05;
export const MAX_BOND_BONUS = 0.15;

export type BondBonusResult = {
  highestBondLevel: BondState["level"];
  bonus: number;
  contributingPair?: readonly [string, string];
};

export function calculateBondBonus(heroIds: readonly string[], bonds: readonly BondState[]): BondBonusResult {
  let highestBondLevel: BondState["level"] = 0;
  let contributingPair: readonly [string, string] | undefined;

  for (const [heroAId, heroBId] of getHeroPairs(heroIds)) {
    const bond = findBondForPair(bonds, heroAId, heroBId);

    if (bond && bond.level > highestBondLevel) {
      highestBondLevel = bond.level;
      contributingPair = [heroAId, heroBId];
    }
  }

  return {
    highestBondLevel,
    bonus: Math.min(highestBondLevel * BOND_BONUS_PER_LEVEL, MAX_BOND_BONUS),
    contributingPair
  };
}

export function getHeroPairs(heroIds: readonly string[]): Array<readonly [string, string]> {
  const pairs: Array<readonly [string, string]> = [];

  for (let firstIndex = 0; firstIndex < heroIds.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < heroIds.length; secondIndex += 1) {
      pairs.push([heroIds[firstIndex], heroIds[secondIndex]]);
    }
  }

  return pairs;
}

function findBondForPair(bonds: readonly BondState[], heroAId: string, heroBId: string): BondState | undefined {
  return bonds.find(
    (bond) =>
      (bond.heroAId === heroAId && bond.heroBId === heroBId) ||
      (bond.heroAId === heroBId && bond.heroBId === heroAId)
  );
}
