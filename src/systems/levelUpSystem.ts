import {
  getHeroLevel,
  getHeroXp,
  getTotalXpToLevel,
  MAX_HERO_LEVEL
} from "./xpSystem.ts";
import type { Skill, SkillSet } from "../types/content.ts";

export const MAX_SKILL_VALUE = 10;

export type LevelUpEligibility = {
  heroId: string;
  currentLevel: number;
  pendingLevelUps: number;
};

export type LevelUpResult =
  | {
      ok: true;
      heroLevels: Map<string, number>;
      heroSkillSets: Map<string, SkillSet>;
      nextLevel: number;
      nextSkills: SkillSet;
    }
  | {
      ok: false;
      reason: string;
      heroLevels: Map<string, number>;
      heroSkillSets: Map<string, SkillSet>;
    };

export function getPendingLevelUps(totalXp: number, currentLevel: number): number {
  let pendingLevelUps = 0;
  let nextLevel = currentLevel + 1;

  while (nextLevel <= MAX_HERO_LEVEL && totalXp >= getTotalXpToLevel(nextLevel)) {
    pendingLevelUps += 1;
    nextLevel += 1;
  }

  return pendingLevelUps;
}

export function getEligibleLevelUps(
  heroIds: readonly string[],
  xpByHero: ReadonlyMap<string, number>,
  heroLevels: ReadonlyMap<string, number>
): LevelUpEligibility[] {
  return heroIds.flatMap((heroId) => {
    const currentLevel = getHeroLevel(heroLevels, heroId);
    const pendingLevelUps = getPendingLevelUps(getHeroXp(xpByHero, heroId), currentLevel);

    if (pendingLevelUps <= 0) {
      return [];
    }

    return [{
      heroId,
      currentLevel,
      pendingLevelUps
    }];
  });
}

export function canIncreaseSkill(skills: SkillSet, skill: Skill): boolean {
  return skills[skill] < MAX_SKILL_VALUE;
}

export function applyHeroLevelUp(
  heroLevels: ReadonlyMap<string, number>,
  heroSkillSets: ReadonlyMap<string, SkillSet>,
  xpByHero: ReadonlyMap<string, number>,
  heroId: string,
  skill: Skill
): LevelUpResult {
  const nextHeroLevels = new Map(heroLevels);
  const nextHeroSkillSets = new Map(heroSkillSets);
  const currentLevel = getHeroLevel(heroLevels, heroId);
  const currentSkills = heroSkillSets.get(heroId);

  if (!currentSkills) {
    return {
      ok: false,
      reason: "Missing hero skills.",
      heroLevels: nextHeroLevels,
      heroSkillSets: nextHeroSkillSets
    };
  }

  if (currentLevel >= MAX_HERO_LEVEL) {
    return {
      ok: false,
      reason: "Hero is already at the level cap.",
      heroLevels: nextHeroLevels,
      heroSkillSets: nextHeroSkillSets
    };
  }

  if (getPendingLevelUps(getHeroXp(xpByHero, heroId), currentLevel) <= 0) {
    return {
      ok: false,
      reason: "Hero does not have a pending level-up.",
      heroLevels: nextHeroLevels,
      heroSkillSets: nextHeroSkillSets
    };
  }

  if (!canIncreaseSkill(currentSkills, skill)) {
    return {
      ok: false,
      reason: "Skill is already at the cap.",
      heroLevels: nextHeroLevels,
      heroSkillSets: nextHeroSkillSets
    };
  }

  const nextLevel = currentLevel + 1;
  const nextSkills = {
    ...currentSkills,
    [skill]: currentSkills[skill] + 1
  };

  nextHeroLevels.set(heroId, nextLevel);
  nextHeroSkillSets.set(heroId, nextSkills);

  return {
    ok: true,
    heroLevels: nextHeroLevels,
    heroSkillSets: nextHeroSkillSets,
    nextLevel,
    nextSkills
  };
}
