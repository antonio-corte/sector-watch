import type { ActiveEvent } from "./eventSpawnManager";
import type { GameMode } from "./shiftTimer";
import type { DistanceBand, DurationBand } from "../types/content";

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

export function getTravelDurationSeconds(distanceBand: DistanceBand): number {
  return TRAVEL_SECONDS_BY_DISTANCE[distanceBand];
}

export function getResolutionDurationSeconds(durationBand: DurationBand, random = Math.random): number {
  const range = RESOLUTION_SECONDS_BY_DURATION[durationBand];
  const clampedRoll = Math.min(1, Math.max(0, random()));

  return range.min + (range.max - range.min) * clampedRoll;
}

export function getRestDurationSeconds(outcome: MissionOutcomeForReturn): number {
  return REST_SECONDS_BY_OUTCOME[outcome];
}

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

export function updateTravelMission(
  mission: TravelMission,
  deltaSeconds: number,
  gameMode: GameMode,
  random = Math.random
): TravelMission {
  if (gameMode !== "Active" || mission.phase === "OutcomeReady" || mission.phase === "Complete") {
    return mission;
  }

  if (mission.phase === "Resolving") {
    const resolutionTimerRemaining = Math.max(0, (mission.resolutionTimerRemaining ?? 0) - deltaSeconds);

    return {
      ...mission,
      phase: resolutionTimerRemaining === 0 ? "OutcomeReady" : "Resolving",
      resolutionTimerRemaining
    };
  }

  if (mission.phase === "Returning") {
    const returnTimerRemaining = Math.max(0, (mission.returnTimerRemaining ?? 0) - deltaSeconds);

    return {
      ...mission,
      phase: returnTimerRemaining === 0 ? "Resting" : "Returning",
      returnTimerRemaining,
      restTimerRemaining:
        returnTimerRemaining === 0 && mission.outcomeForReturn
          ? getRestDurationSeconds(mission.outcomeForReturn)
          : mission.restTimerRemaining
    };
  }

  if (mission.phase === "Resting") {
    const restTimerRemaining = Math.max(0, (mission.restTimerRemaining ?? 0) - deltaSeconds);

    return {
      ...mission,
      phase: restTimerRemaining === 0 ? "Complete" : "Resting",
      restTimerRemaining
    };
  }

  const travelTimerRemaining = Math.max(0, mission.travelTimerRemaining - deltaSeconds);

  return {
    ...mission,
    phase: travelTimerRemaining === 0 ? "Resolving" : "Traveling",
    travelTimerRemaining,
    resolutionTimerRemaining:
      travelTimerRemaining === 0 ? getResolutionDurationSeconds(mission.durationBand, random) : mission.resolutionTimerRemaining
  };
}

export function updateTravelMissions(
  missions: readonly TravelMission[],
  deltaSeconds: number,
  gameMode: GameMode,
  random = Math.random
): TravelMission[] {
  return missions.map((mission) => updateTravelMission(mission, deltaSeconds, gameMode, random));
}
