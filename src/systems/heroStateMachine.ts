import type { HeroState } from "../types/content";

export const HERO_STATE_TRANSITIONS = {
  Ready: ["Traveling"],
  Traveling: ["Resolving"],
  Resolving: ["Returning", "Injured", "Down"],
  Returning: ["Resting"],
  Resting: ["Ready"],
  Injured: ["Traveling", "Ready", "Down"],
  Down: ["Ready"]
} as const satisfies Record<HeroState, readonly HeroState[]>;

export type HeroStateTransitionResult =
  | {
      ok: true;
      state: HeroState;
    }
  | {
      ok: false;
      reason: string;
      state: HeroState;
    };

export function createReadyHeroStateMap(heroIds: readonly string[]): Map<string, HeroState> {
  return new Map(heroIds.map((heroId) => [heroId, "Ready" as const]));
}

export function isHeroStateAssignable(state: HeroState): boolean {
  return state === "Ready" || state === "Injured";
}

export function canTransitionHeroState(currentState: HeroState, nextState: HeroState): boolean {
  return (HERO_STATE_TRANSITIONS[currentState] as readonly HeroState[]).includes(nextState);
}

export function transitionHeroState(currentState: HeroState, nextState: HeroState): HeroStateTransitionResult {
  if (canTransitionHeroState(currentState, nextState)) {
    return {
      ok: true,
      state: nextState
    };
  }

  return {
    ok: false,
    reason: `Invalid hero state transition: ${currentState} -> ${nextState}`,
    state: currentState
  };
}
