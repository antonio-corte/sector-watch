import { getHeroPairs } from "./bondBonusCalculator.ts";
import type { MissionOutcome } from "./missionResolution.ts";
import type { BondState } from "../types/content.ts";

export const BOND_LEVEL_THRESHOLDS = {
  level1: 3,
  level2: 9,
  level3: 18
} as const;

export type BondProgressAward = {
  heroAId: string;
  heroBId: string;
  pointsGained: number;
  totalPoints: number;
  level: BondState["level"];
};

export type BondProgressResult = {
  bonds: BondState[];
  awards: BondProgressAward[];
  totalBondPointsGained: number;
};

export function createInitialBondStates(heroIds: readonly string[]): BondState[] {
  return getHeroPairs([...new Set(heroIds)]).map(([heroAId, heroBId]) => ({
    heroAId,
    heroBId,
    points: 0,
    level: 0
  }));
}

export function deriveBondLevel(points: number): BondState["level"] {
  if (points >= BOND_LEVEL_THRESHOLDS.level3) {
    return 3;
  }

  if (points >= BOND_LEVEL_THRESHOLDS.level2) {
    return 2;
  }

  if (points >= BOND_LEVEL_THRESHOLDS.level1) {
    return 1;
  }

  return 0;
}

export function awardSharedMissionBondProgress(
  bonds: readonly BondState[],
  heroIds: readonly string[],
  outcome: MissionOutcome
): BondProgressResult {
  const currentBonds = bonds.map((bond) => ({ ...bond }));
  const uniqueHeroIds = [...new Set(heroIds)];

  if (outcome !== "success" || uniqueHeroIds.length < 2) {
    return {
      bonds: currentBonds,
      awards: [],
      totalBondPointsGained: 0
    };
  }

  const awards = getHeroPairs(uniqueHeroIds).map(([heroAId, heroBId]) => {
    const existingBondIndex = findBondIndex(currentBonds, heroAId, heroBId);
    const previousBond =
      existingBondIndex >= 0
        ? currentBonds[existingBondIndex]
        : {
            heroAId,
            heroBId,
            points: 0,
            level: 0 as BondState["level"]
          };
    const nextPoints = previousBond.points + 1;
    const nextBond: BondState = {
      ...previousBond,
      points: nextPoints,
      level: deriveBondLevel(nextPoints)
    };

    if (existingBondIndex >= 0) {
      currentBonds[existingBondIndex] = nextBond;
    } else {
      currentBonds.push(nextBond);
    }

    return {
      heroAId: nextBond.heroAId,
      heroBId: nextBond.heroBId,
      pointsGained: 1,
      totalPoints: nextBond.points,
      level: nextBond.level
    };
  });

  return {
    bonds: currentBonds,
    awards,
    totalBondPointsGained: awards.length
  };
}

function findBondIndex(bonds: readonly BondState[], heroAId: string, heroBId: string): number {
  return bonds.findIndex(
    (bond) =>
      (bond.heroAId === heroAId && bond.heroBId === heroBId) ||
      (bond.heroAId === heroBId && bond.heroBId === heroAId)
  );
}
