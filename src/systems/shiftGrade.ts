import type { ShiftMetrics } from "./shiftMetrics.ts";

export type ShiftGrade = "S" | "A" | "B" | "C" | "D";

export type ShiftGradeResult = {
  grade: ShiftGrade;
  score: number;
};

export const SHIFT_GRADE_FORMULA = {
  bSuccessRate: 0.7,
  cSuccessRate: 0.5,
  thresholds: {
    b: 70,
    c: 50
  }
} as const;

export function calculateShiftGrade(metrics: ShiftMetrics): ShiftGradeResult {
  // Locked MVP formula: grade uses only successes, failures, and misses.
  // S requires a perfect shift. Per T45, A also requires at least one success;
  // all-miss shifts fall through to the success-rate grades and land in D.
  const totalMissions = metrics.successes + metrics.failures + metrics.misses;
  const successRate = totalMissions > 0 ? metrics.successes / totalMissions : 0;
  const score = Math.round(successRate * 100);

  return {
    grade: getGrade(metrics, totalMissions, successRate),
    score
  };
}

function getGrade(metrics: ShiftMetrics, totalMissions: number, successRate: number): ShiftGrade {
  if (totalMissions === 0) {
    return "D";
  }

  if (metrics.successes === totalMissions) {
    return "S";
  }

  if (metrics.failures === 0 && metrics.successes > 0) {
    return "A";
  }

  if (successRate >= SHIFT_GRADE_FORMULA.bSuccessRate) {
    return "B";
  }

  if (successRate >= SHIFT_GRADE_FORMULA.cSuccessRate) {
    return "C";
  }

  return "D";
}
