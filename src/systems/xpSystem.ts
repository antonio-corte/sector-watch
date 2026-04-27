import type { MissionOutcome } from "./missionResolution.ts";
import type { RuntimeScenario } from "../types/content.ts";

export const XP_POOL_BASE = 500;
export const XP_POOL_SLOT_PREMIUM = 0.25;
export const HERO_STARTING_LEVEL = 1;
export const MAX_HERO_LEVEL = 12;

export type XpAward = {
  heroId: string;
  xpGained: number;
  totalXp: number;
};

export type XpAwardResult = {
  xpByHero: Map<string, number>;
  awards: XpAward[];
  totalXpGained: number;
};

export function createHeroXpMap(heroIds: readonly string[], initialXp = 0): Map<string, number> {
  return new Map(heroIds.map((heroId) => [heroId, initialXp]));
}

export function createHeroLevelMap(heroIds: readonly string[], initialLevel = HERO_STARTING_LEVEL): Map<string, number> {
  return new Map(heroIds.map((heroId) => [heroId, initialLevel]));
}

export function getHeroXp(xpByHero: ReadonlyMap<string, number>, heroId: string): number {
  return xpByHero.get(heroId) ?? 0;
}

export function getHeroLevel(levelByHero: ReadonlyMap<string, number>, heroId: string): number {
  return levelByHero.get(heroId) ?? HERO_STARTING_LEVEL;
}

export function calculateBaseXpPool(slotCount: RuntimeScenario["slotCount"]): number {
  return XP_POOL_BASE * (slotCount + XP_POOL_SLOT_PREMIUM);
}

export function calculateXpPerHero(
  slotCount: RuntimeScenario["slotCount"],
  participatingHeroCount: number
): number {
  if (participatingHeroCount <= 0) {
    return 0;
  }

  return Math.ceil(calculateBaseXpPool(slotCount) / participatingHeroCount);
}

export function getXpToNextLevel(currentLevel: number): number {
  if (currentLevel >= MAX_HERO_LEVEL) {
    return 0;
  }

  return 1000 + 300 * (currentLevel - 1);
}

export function getTotalXpToLevel(level: number): number {
  const completedLevels = Math.max(0, Math.min(MAX_HERO_LEVEL, level) - 1);

  return completedLevels * 1000 + 300 * completedLevels * (completedLevels - 1) / 2;
}

export function calculateXpProgressToNextLevel(totalXp: number, currentLevel: number): number {
  const xpToNext = getXpToNextLevel(currentLevel);

  if (xpToNext <= 0) {
    return 1;
  }

  const xpIntoCurrentLevel = totalXp - getTotalXpToLevel(currentLevel);

  return Math.min(1, Math.max(0, xpIntoCurrentLevel / xpToNext));
}

export function awardMissionXp(
  xpByHero: ReadonlyMap<string, number>,
  heroIds: readonly string[],
  outcome: MissionOutcome,
  slotCount: RuntimeScenario["slotCount"],
  heroLevels: ReadonlyMap<string, number> = new Map()
): XpAwardResult {
  const nextXpByHero = new Map(xpByHero);
  const uniqueHeroIds = [...new Set(heroIds)];
  const xpPerHero = calculateXpPerHero(slotCount, uniqueHeroIds.length);

  if (outcome !== "success" || xpPerHero <= 0) {
    return {
      xpByHero: nextXpByHero,
      awards: [],
      totalXpGained: 0
    };
  }

  const awards = uniqueHeroIds.flatMap((heroId) => {
    if (getHeroLevel(heroLevels, heroId) >= MAX_HERO_LEVEL) {
      return [];
    }

    const totalXp = getHeroXp(nextXpByHero, heroId) + xpPerHero;

    nextXpByHero.set(heroId, totalXp);
    return [{
      heroId,
      xpGained: xpPerHero,
      totalXp
    }];
  });

  return {
    xpByHero: nextXpByHero,
    awards,
    totalXpGained: awards.reduce((total, award) => total + award.xpGained, 0)
  };
}
