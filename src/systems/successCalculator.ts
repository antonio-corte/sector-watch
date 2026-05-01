import { SKILLS, type Skill, type SkillSet } from "../types/content.ts";

export const MIN_SUCCESS_SCORE = 0;
export const MAX_SUCCESS_SCORE = 1;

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
  const coveredSkillTotals = getCoveredSkillTotals(input.teamSkillTotals, input.requiredSkills);
  const skillRatios = Object.fromEntries(
    SKILLS.map((skill) => [
      skill,
      getSkillCoverageRatio(coveredSkillTotals[skill], input.requiredSkills[skill])
    ])
  ) as SkillRatioSet;
  const requiredArea = calculateSkillGraphArea(input.requiredSkills);
  const coveredArea = calculateSkillGraphArea(coveredSkillTotals);
  const baseScore = requiredArea > 0 ? coveredArea / requiredArea : 1;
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

function getCoveredSkillTotals(teamSkillTotals: SkillSet, requiredSkills: SkillSet): SkillSet {
  return Object.fromEntries(
    SKILLS.map((skill) => [
      skill,
      Math.min(Math.max(teamSkillTotals[skill], 0), Math.max(requiredSkills[skill], 0))
    ])
  ) as SkillSet;
}

function getSkillCoverageRatio(coveredSkill: number, requiredSkill: number): number {
  if (requiredSkill <= 0) {
    return 1;
  }

  return Math.min(coveredSkill / requiredSkill, 1);
}

function calculateSkillGraphArea(skillSet: SkillSet): number {
  const axisAngle = (Math.PI * 2) / SKILLS.length;
  const triangleAreaFactor = Math.sin(axisAngle) / 2;

  return SKILLS.reduce((area, skill, index) => {
    const nextSkill = SKILLS[(index + 1) % SKILLS.length];

    return area + Math.max(skillSet[skill], 0) * Math.max(skillSet[nextSkill], 0) * triangleAreaFactor;
  }, 0);
}
