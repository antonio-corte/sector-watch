import { runtimeScenarios } from "../data/runtimeScenarios";

import type { DifficultyTier, RuntimeScenario, ShiftPhase } from "../types/content";

export function getRuntimeScenarios(): RuntimeScenario[] {
  return runtimeScenarios;
}

export function getScenarioById(id: string): RuntimeScenario | undefined {
  return runtimeScenarios.find((scenario) => scenario.id === id);
}

export function getScenariosByPreferredShiftPhase(phase: ShiftPhase): RuntimeScenario[] {
  return runtimeScenarios.filter((scenario) => scenario.preferredShiftPhase === phase);
}

export function getScenariosByDifficultyTier(difficulty: DifficultyTier): RuntimeScenario[] {
  return runtimeScenarios.filter((scenario) => scenario.difficultyTier === difficulty);
}
