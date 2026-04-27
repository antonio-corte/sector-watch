import type { MissionOutcome } from "./missionResolution.ts";

export type ShiftMetrics = {
  successes: number;
  failures: number;
  misses: number;
  totalInjuries: number;
  xpGained: number;
  bondProgressGained: number;
};

export type MissionMetricInput = {
  outcome: MissionOutcome;
  xpGained?: number;
  bondProgressGained?: number;
  injuriesApplied?: number;
};

export function createShiftMetrics(): ShiftMetrics {
  return {
    successes: 0,
    failures: 0,
    misses: 0,
    totalInjuries: 0,
    xpGained: 0,
    bondProgressGained: 0
  };
}

export function recordMissionMetric(metrics: ShiftMetrics, input: MissionMetricInput): ShiftMetrics {
  return {
    ...metrics,
    successes: metrics.successes + (input.outcome === "success" ? 1 : 0),
    failures: metrics.failures + (input.outcome === "failure" ? 1 : 0),
    totalInjuries: metrics.totalInjuries + Math.max(0, input.injuriesApplied ?? 0),
    xpGained: metrics.xpGained + Math.max(0, input.xpGained ?? 0),
    bondProgressGained: metrics.bondProgressGained + Math.max(0, input.bondProgressGained ?? 0)
  };
}

export function recordMissedEvents(metrics: ShiftMetrics, missedCount: number): ShiftMetrics {
  return {
    ...metrics,
    misses: metrics.misses + Math.max(0, missedCount)
  };
}
