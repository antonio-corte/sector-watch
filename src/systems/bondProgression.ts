import { getHeroPairs } from "./bondBonusCalculator.ts";
import {
  createBondStore,
  getBondFromStore,
  getBondKey,
  type BondStore
} from "./bondStore.ts";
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
  bonds: BondStore;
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
  bonds: BondStore,
  heroIds: readonly string[],
  outcome: MissionOutcome
): BondProgressResult {
  const currentBonds = createBondStore(bonds.values());
  const uniqueHeroIds = [...new Set(heroIds)];

  if (outcome !== "success" || uniqueHeroIds.length < 2) {
    return {
      bonds: currentBonds,
      awards: [],
      totalBondPointsGained: 0
    };
  }

  const awards = getHeroPairs(uniqueHeroIds).map(([heroAId, heroBId]) => {
    const previousBond =
      getBondFromStore(currentBonds, heroAId, heroBId) ?? {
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

    currentBonds.set(getBondKey(heroAId, heroBId), nextBond);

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
