import { SKILLS, type Skill, type SkillSet } from "../types/content.ts";

export const MIN_SUCCESS_SCORE = 0.05;
export const MAX_SUCCESS_SCORE = 0.95;

export type SkillRatioSet = Record<Skill, number>;

export type SuccessCalculationInput = {
  teamSkillTotals: SkillSet;
  requiredSkills: SkillSet;
  passiveBonus: number;
  bondBonus: number;
};

export type SuccessCalculationResult = {
  skillRatios: SkillRatioSet;
  baseScore: number;
  passiveBonus: number;
  bondBonus: number;
  finalScore: number;
};

export function sumTeamSkills(heroSkillSets: readonly SkillSet[]): SkillSet {
  return Object.fromEntries(
    SKILLS.map((skill) => [
      skill,
      heroSkillSets.reduce((total, skillSet) => total + skillSet[skill], 0)
    ])
  ) as SkillSet;
}

export function calculateSuccess(input: SuccessCalculationInput): SuccessCalculationResult {
  const skillRatios = Object.fromEntries(
    SKILLS.map((skill) => [
      skill,
      Math.min(input.teamSkillTotals[skill] / input.requiredSkills[skill], 1)
    ])
  ) as SkillRatioSet;
  const baseScore = SKILLS.reduce((total, skill) => total + skillRatios[skill], 0) / SKILLS.length;
  const unclampedFinalScore = baseScore + input.passiveBonus + input.bondBonus;

  return {
    skillRatios,
    baseScore,
    passiveBonus: input.passiveBonus,
    bondBonus: input.bondBonus,
    finalScore: clampSuccessScore(unclampedFinalScore)
  };
}

export function clampSuccessScore(score: number): number {
  return Math.min(MAX_SUCCESS_SCORE, Math.max(MIN_SUCCESS_SCORE, score));
}
