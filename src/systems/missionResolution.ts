import {
  calculateBondBonus,
  type BondBonusResult
} from "./bondBonusCalculator.ts";
import type { BondStore } from "./bondStore.ts";
import {
  calculateTagBonusPassive,
  DEFAULT_PASSIVE_TAG_BONUS,
  type PassiveBonusResult
} from "./passiveBonusCalculator.ts";
import type { RandomSource } from "./rng.ts";
import {
  calculateSuccess,
  sumTeamSkills,
  type SkillRatioSet
} from "./successCalculator.ts";
import type { RuntimeHero, RuntimeScenario, SkillSet } from "../types/content.ts";

export type MissionOutcome = "success" | "failure";

export type MissionParticipant = {
  id: string;
  codename: string;
};

export type PassiveContribution = {
  bonus: number;
  triggeredHeroIds: string[];
  matchingTagsByHero: Record<string, string[]>;
};

export type SkillComparison = {
  required: SkillSet;
  team: SkillSet;
  ratios: SkillRatioSet;
};

export type MissionResolutionInput = {
  scenario: Pick<RuntimeScenario, "id" | "requirements" | "tags">;
  heroes: readonly RuntimeHero[];
  bonds: BondStore;
  passiveBonusAmount?: number;
};

export type MissionResolutionResult = {
  scenarioId: string;
  outcome: MissionOutcome;
  outcomeRoll: number;
  finalChance: number;
  baseScore: number;
  participants: MissionParticipant[];
  passiveContribution: PassiveContribution;
  bondContribution: BondBonusResult;
  skillComparison: SkillComparison;
};

export function resolveMissionOutcome(
  input: MissionResolutionInput,
  random: RandomSource
): MissionResolutionResult {
  const teamSkillTotals = sumTeamSkills(input.heroes.map((hero) => hero.skills));
  const passiveContribution = calculateTeamPassiveContribution(
    input.heroes,
    input.scenario.tags,
    input.passiveBonusAmount
  );
  const bondContribution = calculateBondBonus(
    input.heroes.map((hero) => hero.id),
    input.bonds
  );
  const success = calculateSuccess({
    teamSkillTotals,
    requiredSkills: input.scenario.requirements,
    passiveBonus: passiveContribution.bonus,
    bondBonus: bondContribution.bonus
  });
  const outcomeRoll = clampRoll(random());

  return {
    scenarioId: input.scenario.id,
    outcome: outcomeRoll <= success.finalScore ? "success" : "failure",
    outcomeRoll,
    finalChance: success.finalScore,
    baseScore: success.baseScore,
    participants: input.heroes.map((hero) => ({
      id: hero.id,
      codename: hero.codename
    })),
    passiveContribution,
    bondContribution,
    skillComparison: {
      required: input.scenario.requirements,
      team: teamSkillTotals,
      ratios: success.skillRatios
    }
  };
}

function calculateTeamPassiveContribution(
  heroes: readonly RuntimeHero[],
  eventTags: readonly string[],
  passiveBonusAmount = DEFAULT_PASSIVE_TAG_BONUS
): PassiveContribution {
  const passiveResults = heroes.map((hero) => ({
    heroId: hero.id,
    result: calculateTagBonusPassive(hero.passive, eventTags, passiveBonusAmount)
  }));
  const triggeredResults = passiveResults.filter(({ result }) => result.triggered);

  return {
    bonus: triggeredResults.length > 0 ? passiveBonusAmount : 0,
    triggeredHeroIds: triggeredResults.map(({ heroId }) => heroId),
    matchingTagsByHero: Object.fromEntries(
      passiveResults.map(({ heroId, result }: { heroId: string; result: PassiveBonusResult }) => [
        heroId,
        result.matchingTags
      ])
    )
  };
}

function clampRoll(roll: number): number {
  return Math.min(1, Math.max(0, roll));
}
