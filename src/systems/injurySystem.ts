import { SKILLS, type HeroState, type SkillSet } from "../types/content.ts";

export type InjuryCount = 0 | 1 | 2;

export const INJURY_SKILL_PENALTY = 1;
export const MAX_INJURY_COUNT = 2;

export type InjuryApplication = {
  heroId: string;
  previousInjuryCount: InjuryCount;
  injuryCount: InjuryCount;
  nextState: Extract<HeroState, "Injured" | "Down">;
};

export type TeamInjuryApplication = {
  injuryCounts: Map<string, InjuryCount>;
  applications: InjuryApplication[];
};

export function createClearInjuryStateMap(heroIds: readonly string[]): Map<string, InjuryCount> {
  return new Map(heroIds.map((heroId) => [heroId, 0 as const]));
}

export function getHeroInjuryCount(injuryCounts: ReadonlyMap<string, InjuryCount>, heroId: string): InjuryCount {
  return injuryCounts.get(heroId) ?? 0;
}

export function applyFailureInjury(
  heroId: string,
  previousInjuryCount: InjuryCount
): InjuryApplication {
  const injuryCount = Math.min(MAX_INJURY_COUNT, previousInjuryCount + 1) as InjuryCount;

  return {
    heroId,
    previousInjuryCount,
    injuryCount,
    nextState: injuryCount >= MAX_INJURY_COUNT ? "Down" : "Injured"
  };
}

export function applyFailureInjuries(
  injuryCounts: ReadonlyMap<string, InjuryCount>,
  heroIds: readonly string[]
): TeamInjuryApplication {
  const nextInjuryCounts = new Map(injuryCounts);
  const applications = heroIds.map((heroId) => {
    const application = applyFailureInjury(heroId, getHeroInjuryCount(nextInjuryCounts, heroId));

    nextInjuryCounts.set(heroId, application.injuryCount);
    return application;
  });

  return {
    injuryCounts: nextInjuryCounts,
    applications
  };
}

export function clearShiftInjuries(heroIds: readonly string[]): Map<string, InjuryCount> {
  return createClearInjuryStateMap(heroIds);
}

export function clearShiftInjuryState(state: HeroState): HeroState {
  return state === "Injured" || state === "Down" ? "Ready" : state;
}

export function getEffectiveSkillSet(baseSkills: SkillSet, injuryCount: InjuryCount): SkillSet {
  const penalty = injuryCount > 0 ? INJURY_SKILL_PENALTY : 0;

  return Object.fromEntries(SKILLS.map((skill) => [skill, baseSkills[skill] - penalty])) as SkillSet;
}
