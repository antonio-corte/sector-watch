import type { ActiveEvent } from "./eventSpawnManager";
import type { RandomSource } from "./rng.ts";
import type { GameMode } from "./shiftTimer";
import type { DistanceBand, DurationBand } from "../types/content";

/**
 * Travel-timer tick semantics — read this before adding new phase handlers.
 *
 * Functions in this module follow a "mutate-or-replace" contract that exists
 * to keep per-frame allocation flat (T8/T9 in `docs/review/01-tech-debt-stories-v1.md`).
 *
 * The contract:
 *   1. **Per-frame ticks mutate the input mission in place** for the
 *      timer-only path. Functions named `tick*InPlace` decrement
 *      `mission.{travel,resolution,return,rest}TimerRemaining` directly on
 *      the passed object and return that same reference. No allocation.
 *   2. **Phase transitions return a new mission object.** When a timer
 *      crosses zero and the mission moves to a new phase (Traveling →
 *      Resolving, etc.), the handler returns a new object via spread. The
 *      previous reference is left intact but stale.
 *   3. **Pure factories and explicit transitions** (`createTravelMission`,
 *      `startReturnAndRest`) never mutate. They always return either the
 *      input ref unchanged (when the operation is a no-op) or a freshly
 *      constructed object.
 *
 * Caller responsibility:
 *   - Always assign the return value back: `mission = updateTravelMission(mission, ...)`.
 *     Holding a stale reference after a tick will appear correct (timer
 *     decremented in place) until the phase transitions, at which point
 *     the stale ref will silently miss the new phase and timer fields.
 *   - Reference equality (`updated === mission`) is the canonical signal
 *     that no transition occurred this tick. `ShiftRuntime` uses this to
 *     decide whether to re-render markers (see T7 revision counter).
 *
 * Why mutate in place at all? At 60fps over a 12-minute shift, returning
 * fresh `{ ...mission }` from every tick allocates ~10MB of throwaway
 * mission objects per shift across all active missions. That's pure GC
 * pressure for no observable behavior change.
 */

// Temporary MVP testing override. Restore locked per-band/per-outcome timers before final tuning.
export const TEST_MISSION_TIMER_SECONDS = 5;

export const TRAVEL_SECONDS_BY_DISTANCE: Record<DistanceBand, number> = {
  near: TEST_MISSION_TIMER_SECONDS,
  mid: TEST_MISSION_TIMER_SECONDS,
  far: TEST_MISSION_TIMER_SECONDS
};

export const RESOLUTION_SECONDS_BY_DURATION: Record<DurationBand, { min: number; max: number }> = {
  fast: {
    min: TEST_MISSION_TIMER_SECONDS,
    max: TEST_MISSION_TIMER_SECONDS
  },
  standard: {
    min: TEST_MISSION_TIMER_SECONDS,
    max: TEST_MISSION_TIMER_SECONDS
  },
  heavy: {
    min: TEST_MISSION_TIMER_SECONDS,
    max: TEST_MISSION_TIMER_SECONDS
  }
};

export const REST_SECONDS_BY_OUTCOME = {
  success: TEST_MISSION_TIMER_SECONDS,
  failure: TEST_MISSION_TIMER_SECONDS
} as const;

export type MissionOutcomeForReturn = keyof typeof REST_SECONDS_BY_OUTCOME;
export type MissionPhase = "Traveling" | "Resolving" | "OutcomeReady" | "Returning" | "Resting" | "Complete";

export type TravelMission = {
  eventId: string;
  scenarioId: string;
  heroIds: string[];
  distanceBand: DistanceBand;
  durationBand: DurationBand;
  phase: MissionPhase;
  travelTimerRemaining: number;
  visualSlot: number;
  resolutionTimerRemaining?: number;
  returnTimerRemaining?: number;
  restTimerRemaining?: number;
  outcomeForReturn?: MissionOutcomeForReturn;
};

export type TravelMissionPhaseChange = {
  eventId: string;
  from: MissionPhase;
  to: MissionPhase;
};

export type TravelMissionUpdate = {
  mission: TravelMission;
  phaseChange?: TravelMissionPhaseChange;
};

type TravelMissionUpdateContext = {
  deltaSeconds: number;
  gameMode: GameMode;
  random: RandomSource;
};

type TravelMissionPhaseHandler = (mission: TravelMission, context: TravelMissionUpdateContext) => TravelMission;

/**
 * Pure lookup. Returns the locked travel time in seconds for the given band.
 * Does not mutate. Does not allocate.
 */
export function getTravelDurationSeconds(distanceBand: DistanceBand): number {
  return TRAVEL_SECONDS_BY_DISTANCE[distanceBand];
}

/**
 * Pure RNG-driven sample of the resolution duration band. Consumes one value
 * from `random`. Does not mutate.
 */
export function getResolutionDurationSeconds(durationBand: DurationBand, random: RandomSource): number {
  const range = RESOLUTION_SECONDS_BY_DURATION[durationBand];
  const clampedRoll = Math.min(1, Math.max(0, random()));

  return range.min + (range.max - range.min) * clampedRoll;
}

/**
 * Pure lookup. Returns the locked rest duration in seconds for the given
 * mission outcome. Does not mutate.
 */
export function getRestDurationSeconds(outcome: MissionOutcomeForReturn): number {
  return REST_SECONDS_BY_OUTCOME[outcome];
}

/**
 * Pure factory. Constructs a fresh `TravelMission` for the given event and
 * heroes; the input `event` is read but not mutated. The `heroIds` array is
 * defensively cloned so subsequent mutations on the caller's array do not
 * leak into the mission.
 */
export function createTravelMission(event: ActiveEvent, heroIds: readonly string[]): TravelMission {
  return {
    eventId: event.id,
    scenarioId: event.scenarioId,
    heroIds: [...heroIds],
    distanceBand: event.distanceBand,
    durationBand: event.durationBand,
    phase: "Traveling",
    travelTimerRemaining: getTravelDurationSeconds(event.distanceBand),
    visualSlot: event.visualSlot
  };
}

/**
 * Explicit phase transition from `OutcomeReady` to `Returning`. Pure: the
 * input `mission` is never mutated.
 *
 * @returns
 *   - SAME reference as `mission` when `mission.phase !== "OutcomeReady"`
 *     (operation is a no-op).
 *   - NEW mission object (spread copy) with `phase = "Returning"`,
 *     `returnTimerRemaining` initialized, and `outcomeForReturn` set.
 */
export function startReturnAndRest(mission: TravelMission, outcome: MissionOutcomeForReturn): TravelMission {
  if (mission.phase !== "OutcomeReady") {
    return mission;
  }

  return {
    ...mission,
    phase: "Returning",
    returnTimerRemaining: getTravelDurationSeconds(mission.distanceBand),
    restTimerRemaining: undefined,
    outcomeForReturn: outcome
  };
}

/**
 * Wrapper around `startReturnAndRest` that also returns the phase-change
 * descriptor. Pure: the input `mission` is never mutated. Used by the
 * `ShiftRuntime` to drive marker re-render and roster state transitions
 * via `tickResult.phaseUpdates[]`.
 */
export function startReturnAndRestWithPhaseChange(
  mission: TravelMission,
  outcome: MissionOutcomeForReturn
): TravelMissionUpdate {
  const previousPhase = mission.phase;
  const updatedMission = startReturnAndRest(mission, outcome);

  if (updatedMission.phase === previousPhase) {
    return {
      mission: updatedMission
    };
  }

  return {
    mission: updatedMission,
    phaseChange: {
      eventId: updatedMission.eventId,
      from: previousPhase,
      to: updatedMission.phase
    }
  };
}

function shouldHoldMissionTimer(context: TravelMissionUpdateContext): boolean {
  return context.gameMode !== "Active";
}

/**
 * Per-tick handler for `Traveling` phase missions. Follows the
 * mutate-or-replace contract documented at the top of this file.
 *
 * @mutates `mission.travelTimerRemaining` when the timer ticks but does not
 *   reach zero this frame.
 * @returns
 *   - SAME `mission` reference when the game is paused (Inspection mode)
 *     or when the timer ticks but stays positive.
 *   - NEW mission object (spread copy) with `phase = "Resolving"` when the
 *     timer reaches zero. Consumes one RNG value to seed
 *     `resolutionTimerRemaining`.
 */
function tickTravelingMissionInPlace(mission: TravelMission, context: TravelMissionUpdateContext): TravelMission {
  if (shouldHoldMissionTimer(context)) {
    return mission;
  }

  const travelTimerRemaining = Math.max(0, mission.travelTimerRemaining - context.deltaSeconds);

  if (travelTimerRemaining > 0) {
    mission.travelTimerRemaining = travelTimerRemaining;
    return mission;
  }

  return {
    ...mission,
    phase: "Resolving",
    travelTimerRemaining,
    resolutionTimerRemaining: getResolutionDurationSeconds(mission.durationBand, context.random)
  };
}

/**
 * Per-tick handler for `Resolving` phase missions. Follows the
 * mutate-or-replace contract documented at the top of this file.
 *
 * @mutates `mission.resolutionTimerRemaining` when the timer ticks but does
 *   not reach zero this frame.
 * @returns
 *   - SAME `mission` reference when the game is paused or when the timer
 *     ticks but stays positive.
 *   - NEW mission object with `phase = "OutcomeReady"` when the timer
 *     reaches zero. The actual mission roll is performed elsewhere when the
 *     player opens the result panel.
 */
function tickResolvingMissionInPlace(mission: TravelMission, context: TravelMissionUpdateContext): TravelMission {
  if (shouldHoldMissionTimer(context)) {
    return mission;
  }

  const resolutionTimerRemaining = Math.max(0, (mission.resolutionTimerRemaining ?? 0) - context.deltaSeconds);

  if (resolutionTimerRemaining > 0) {
    mission.resolutionTimerRemaining = resolutionTimerRemaining;
    return mission;
  }

  return {
    ...mission,
    phase: "OutcomeReady",
    resolutionTimerRemaining
  };
}

/**
 * No-op handler for terminal-or-paused phases (`OutcomeReady`, `Complete`).
 * Always returns the same `mission` reference. Does not mutate. Does not
 * allocate. Wired into the dispatch table so every phase has an entry.
 */
function holdMission(mission: TravelMission): TravelMission {
  return mission;
}

/**
 * Per-tick handler for `Returning` phase missions. Follows the
 * mutate-or-replace contract documented at the top of this file.
 *
 * @mutates `mission.returnTimerRemaining` when the timer ticks but does not
 *   reach zero this frame.
 * @returns
 *   - SAME `mission` reference when the game is paused or when the timer
 *     ticks but stays positive.
 *   - NEW mission object with `phase = "Resting"` when the timer reaches
 *     zero. Initializes `restTimerRemaining` from `outcomeForReturn`.
 */
function tickReturningMissionInPlace(mission: TravelMission, context: TravelMissionUpdateContext): TravelMission {
  if (shouldHoldMissionTimer(context)) {
    return mission;
  }

  const returnTimerRemaining = Math.max(0, (mission.returnTimerRemaining ?? 0) - context.deltaSeconds);

  if (returnTimerRemaining > 0) {
    mission.returnTimerRemaining = returnTimerRemaining;
    return mission;
  }

  return {
    ...mission,
    phase: "Resting",
    returnTimerRemaining,
    restTimerRemaining: mission.outcomeForReturn
      ? getRestDurationSeconds(mission.outcomeForReturn)
      : mission.restTimerRemaining
  };
}

/**
 * Per-tick handler for `Resting` phase missions. Follows the
 * mutate-or-replace contract documented at the top of this file.
 *
 * @mutates `mission.restTimerRemaining` when the timer ticks but does not
 *   reach zero this frame.
 * @returns
 *   - SAME `mission` reference when the game is paused or when the timer
 *     ticks but stays positive.
 *   - NEW mission object with `phase = "Complete"` when the timer reaches
 *     zero. The runtime then removes the mission from its index.
 */
function tickRestingMissionInPlace(mission: TravelMission, context: TravelMissionUpdateContext): TravelMission {
  if (shouldHoldMissionTimer(context)) {
    return mission;
  }

  const restTimerRemaining = Math.max(0, (mission.restTimerRemaining ?? 0) - context.deltaSeconds);

  if (restTimerRemaining > 0) {
    mission.restTimerRemaining = restTimerRemaining;
    return mission;
  }

  return {
    ...mission,
    phase: "Complete",
    restTimerRemaining
  };
}

const TRAVEL_MISSION_PHASE_HANDLERS: Record<MissionPhase, TravelMissionPhaseHandler> = {
  Traveling: tickTravelingMissionInPlace,
  Resolving: tickResolvingMissionInPlace,
  OutcomeReady: holdMission,
  Returning: tickReturningMissionInPlace,
  Resting: tickRestingMissionInPlace,
  Complete: holdMission
};

/**
 * Public dispatcher: advances a single mission one tick. Follows the
 * mutate-or-replace contract documented at the top of this file (inherited
 * from the per-phase `tick*InPlace` handlers).
 *
 * @mutates `mission.{travel,resolution,return,rest}TimerRemaining` on
 *   timer-only ticks for active phases. No mutation when paused or when
 *   the mission is in a terminal phase (`OutcomeReady`, `Complete`).
 * @returns
 *   - SAME `mission` reference on timer-only ticks (use `===` to detect
 *     "no transition this tick" — `ShiftRuntime` does this).
 *   - NEW mission object on phase transitions (Traveling → Resolving,
 *     Resolving → OutcomeReady, Returning → Resting, Resting → Complete).
 *
 * Callers must always assign the return value back: holding a stale
 * reference will silently miss phase transitions while still observing
 * decremented timers.
 */
export function updateTravelMission(
  mission: TravelMission,
  deltaSeconds: number,
  gameMode: GameMode,
  random: RandomSource
): TravelMission {
  return TRAVEL_MISSION_PHASE_HANDLERS[mission.phase](mission, {
    deltaSeconds,
    gameMode,
    random
  });
}

/**
 * As `updateTravelMission`, but additionally returns a `phaseChange`
 * descriptor when a transition occurred this tick. Used by `ShiftRuntime`
 * to drive marker re-render and roster state propagation. Same
 * mutate-or-replace contract as `updateTravelMission`.
 */
export function updateTravelMissionWithPhaseChange(
  mission: TravelMission,
  deltaSeconds: number,
  gameMode: GameMode,
  random: RandomSource
): TravelMissionUpdate {
  const previousPhase = mission.phase;
  const updatedMission = updateTravelMission(mission, deltaSeconds, gameMode, random);

  if (updatedMission.phase === previousPhase) {
    return {
      mission: updatedMission
    };
  }

  return {
    mission: updatedMission,
    phaseChange: {
      eventId: updatedMission.eventId,
      from: previousPhase,
      to: updatedMission.phase
    }
  };
}

/**
 * Array dispatcher: advances every mission one tick. Composes the per-mission
 * mutate-or-replace contract into an array-level mutate-or-replace contract.
 *
 * @mutates each mission object whose phase ticked but did not transition
 *   (timer fields decremented in place by the per-phase handlers).
 * @returns
 *   - SAME `missions` array reference when zero missions transitioned
 *     phase this tick (the array contains the same references; their
 *     timer fields may have been mutated). This keeps no-op ticks
 *     allocation-free.
 *   - NEW array (spread copy up to the first transition, then collected)
 *     when at least one mission transitioned. The mission objects
 *     themselves are a mix of same-references (for timer-only ticks) and
 *     newly-allocated objects (for transitions).
 *
 * Callers should assign the return value back if they want to detect
 * transitions, but holding the previous array reference is safe for
 * read-only iteration as long as the caller is OK with seeing decremented
 * timers but no phase changes for missions that transitioned.
 */
export function updateTravelMissions(
  missions: TravelMission[],
  deltaSeconds: number,
  gameMode: GameMode,
  random: RandomSource
): TravelMission[] {
  let updatedMissions: TravelMission[] | undefined;

  for (let index = 0; index < missions.length; index += 1) {
    const mission = missions[index];
    const updatedMission = updateTravelMission(mission, deltaSeconds, gameMode, random);

    if (updatedMission !== mission) {
      updatedMissions ??= missions.slice(0, index);
    }

    updatedMissions?.push(updatedMission);
  }

  return updatedMissions ?? missions;
}
