import { runtimeScenarios } from "../data/runtimeScenarios";

import type { DifficultyTier, RuntimeScenario, ShiftPhase } from "../types/content";

const runtimeScenarioById = new Map(runtimeScenarios.map((scenario) => [scenario.id, scenario]));

export function getRuntimeScenarios(): RuntimeScenario[] {
  return runtimeScenarios;
}

export function getScenarioById(id: string): RuntimeScenario | undefined {
  return runtimeScenarioById.get(id);
}

export function getScenariosByPreferredShiftPhase(phase: ShiftPhase): RuntimeScenario[] {
  return runtimeScenarios.filter((scenario) => scenario.preferredShiftPhase === phase);
}

export function getScenariosByDifficultyTier(difficulty: DifficultyTier): RuntimeScenario[] {
  return runtimeScenarios.filter((scenario) => scenario.difficultyTier === difficulty);
}
