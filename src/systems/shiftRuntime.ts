import { awardSharedMissionBondProgress, type BondProgressResult } from "./bondProgression.ts";
import { createBondStore, type BondStore } from "./bondStore.ts";
import {
  ALL_VISUAL_SLOTS_RESERVED_MASK,
  createEventSpawnState,
  dispatchActiveEvent,
  updateEventSpawnState,
  type EventSpawnState
} from "./eventSpawnManager.ts";
import { createReadyHeroStateMap, transitionHeroState, type HeroStateTransitionResult } from "./heroStateMachine.ts";
import { applyFailureInjuries, createClearInjuryStateMap, type InjuryApplication, type InjuryCount } from "./injurySystem.ts";
import { applyHeroLevelUp, type LevelUpResult } from "./levelUpSystem.ts";
import { resolveMissionOutcome, type MissionResolutionResult } from "./missionResolution.ts";
import {
  loadPlayerProfile,
  profileToRuntimeProgression,
  runtimeProgressionToProfile,
  savePlayerProfile,
  type ProfileStorage,
  type RuntimeProgressionState
} from "./playerProfile.ts";
import { createShiftRng, type SeededRng } from "./rng.ts";
import { DEFAULT_SHIFT_DURATION_SECONDS, updateShiftTimerRemaining, type GameMode } from "./shiftTimer.ts";
import { createShiftMetrics, recordMissedEvents, recordMissionMetric, type ShiftMetrics } from "./shiftMetrics.ts";
import {
  createTravelMission,
  startReturnAndRestWithPhaseChange,
  updateTravelMissionWithPhaseChange,
  type TravelMission,
  type TravelMissionUpdate
} from "./travelTimer.ts";
import { awardMissionXp, type XpAwardResult } from "./xpSystem.ts";
import type { HeroState, RuntimeHero, RuntimeScenario, Skill, SkillSet } from "../types/content.ts";

export type MissionResultPayload = {
  result: MissionResolutionResult;
  xpAward: XpAwardResult;
  bondProgress: BondProgressResult;
};

export type ShiftRuntime = {
  bondStates: BondStore;
  eventSpawnState: EventSpawnState;
  gameMode: GameMode;
  heroInjuries: Map<string, InjuryCount>;
  heroLevels: Map<string, number>;
  heroSkillSets: Map<string, SkillSet>;
  heroStates: Map<string, HeroState>;
  heroXp: Map<string, number>;
  missionResultPayloadsByEventId: Map<string, MissionResultPayload>;
  shiftEnded: boolean;
  shiftMetrics: ShiftMetrics;
  shiftRng: SeededRng;
  shiftTimerRemaining: number;
  travelMarkerRevision: number;
  travelMissionsByEventId: Map<string, TravelMission>;
};

export type ShiftRuntimeTickResult = {
  activeEventCount: number;
  markerRevisionChanged: boolean;
  missedEventCount: number;
  missedEventDelta: number;
  phaseUpdates: TravelMissionUpdate[];
  shouldOpenEndOfShift: boolean;
};

export type ShiftRuntimeDispatchResult =
  | {
      ok: true;
      dispatchedHeroIds: string[];
      mission: TravelMission;
    }
  | {
      ok: false;
      reason: "no-heroes" | "event-not-found";
    };

export type ShiftRuntimeDismissResult =
  | {
      ok: true;
      injuryApplications: InjuryApplication[];
      returnUpdate: TravelMissionUpdate;
      xpAwardHeroIds: string[];
    }
  | {
      ok: false;
      reason: "mission-not-ready";
    };

export type ShiftRuntimeLevelUpResult = LevelUpResult;

export type ShiftRuntimeHeroStateTransitionResult = HeroStateTransitionResult;

export function createShiftRuntime(scenarios: RuntimeScenario[]): ShiftRuntime {
  const shiftRng = createShiftRng();

  return {
    bondStates: createBondStore([]),
    eventSpawnState: createEventSpawnState(scenarios, shiftRng.next),
    gameMode: "Active",
    heroInjuries: new Map<string, InjuryCount>(),
    heroLevels: new Map<string, number>(),
    heroSkillSets: new Map<string, SkillSet>(),
    heroStates: new Map<string, HeroState>(),
    heroXp: new Map<string, number>(),
    missionResultPayloadsByEventId: new Map<string, MissionResultPayload>(),
    shiftEnded: false,
    shiftMetrics: createShiftMetrics(),
    shiftRng,
    shiftTimerRemaining: DEFAULT_SHIFT_DURATION_SECONDS,
    travelMarkerRevision: 0,
    travelMissionsByEventId: new Map<string, TravelMission>()
  };
}

export function tickShiftRuntime(
  runtime: ShiftRuntime,
  scenarios: RuntimeScenario[],
  deltaSeconds: number
): ShiftRuntimeTickResult {
  const previousMarkerRevision = getShiftRuntimeMarkerRevision(runtime);
  const previousMissedCount = runtime.eventSpawnState.missedEventCount;

  runtime.shiftTimerRemaining = updateShiftTimerRemaining(
    runtime.shiftTimerRemaining,
    deltaSeconds,
    runtime.gameMode
  );

  if (runtime.shiftTimerRemaining <= 0 && !runtime.shiftEnded) {
    return createTickResult(runtime, previousMarkerRevision, previousMissedCount, [], true);
  }

  const phaseUpdates = updateRuntimeTravelMissions(runtime, deltaSeconds);

  runtime.eventSpawnState = updateEventSpawnState(
    runtime.eventSpawnState,
    scenarios,
    deltaSeconds,
    runtime.gameMode,
    runtime.shiftTimerRemaining,
    DEFAULT_SHIFT_DURATION_SECONDS,
    runtime.shiftRng.next,
    getReservedMissionVisualSlotMask(runtime)
  );

  const missedEventDelta = runtime.eventSpawnState.missedEventCount - previousMissedCount;

  if (missedEventDelta > 0) {
    runtime.shiftMetrics = recordMissedEvents(runtime.shiftMetrics, missedEventDelta);
  }

  return createTickResult(runtime, previousMarkerRevision, previousMissedCount, phaseUpdates, false);
}

export function getShiftRuntimeMarkerRevision(runtime: ShiftRuntime): number {
  return runtime.eventSpawnState.revision + runtime.travelMarkerRevision;
}

export function dispatchRuntimeEvent(
  runtime: ShiftRuntime,
  eventId: string,
  assignedHeroIds: Iterable<string>
): ShiftRuntimeDispatchResult {
  const dispatchedHeroIds = [...assignedHeroIds];

  if (dispatchedHeroIds.length === 0) {
    return {
      ok: false,
      reason: "no-heroes"
    };
  }

  const activeEvent = runtime.eventSpawnState.activeEvents.find((event) => event.id === eventId);

  if (!activeEvent) {
    return {
      ok: false,
      reason: "event-not-found"
    };
  }

  const mission = createTravelMission(activeEvent, dispatchedHeroIds);

  runtime.travelMissionsByEventId.set(activeEvent.id, mission);
  runtime.travelMarkerRevision += 1;
  runtime.eventSpawnState = dispatchActiveEvent(runtime.eventSpawnState, eventId);

  return {
    ok: true,
    dispatchedHeroIds,
    mission
  };
}

export function getOrCreateMissionResultPayload(
  runtime: ShiftRuntime,
  mission: TravelMission,
  scenario: RuntimeScenario,
  heroes: readonly RuntimeHero[]
): MissionResultPayload {
  const existingPayload = runtime.missionResultPayloadsByEventId.get(mission.eventId);

  if (existingPayload) {
    return existingPayload;
  }

  const result = resolveMissionOutcome({
    scenario,
    heroes,
    bonds: runtime.bondStates
  }, runtime.shiftRng.next);
  const payload: MissionResultPayload = {
    result,
    xpAward: awardMissionXp(runtime.heroXp, mission.heroIds, result.outcome, scenario.slotCount, runtime.heroLevels),
    bondProgress: awardSharedMissionBondProgress(runtime.bondStates, mission.heroIds, result.outcome)
  };

  runtime.missionResultPayloadsByEventId.set(mission.eventId, payload);
  return payload;
}

export function dismissRuntimeMissionResult(
  runtime: ShiftRuntime,
  eventId: string,
  payload: MissionResultPayload
): ShiftRuntimeDismissResult {
  const mission = runtime.travelMissionsByEventId.get(eventId);

  if (!mission || mission.phase !== "OutcomeReady") {
    return {
      ok: false,
      reason: "mission-not-ready"
    };
  }

  let xpGained = 0;
  let bondProgressGained = 0;
  let injuriesApplied = 0;
  let injuryApplications: InjuryApplication[] = [];
  const result = payload.result;

  if (result.outcome === "success") {
    runtime.heroXp = payload.xpAward.xpByHero;
    xpGained = payload.xpAward.totalXpGained;
    runtime.bondStates = payload.bondProgress.bonds;
    bondProgressGained = payload.bondProgress.totalBondPointsGained;
  }

  if (result.outcome === "failure") {
    const injuryApplication = applyFailureInjuries(runtime.heroInjuries, mission.heroIds);

    runtime.heroInjuries = injuryApplication.injuryCounts;
    injuryApplications = injuryApplication.applications;
    injuriesApplied = injuryApplications.length;
  }

  runtime.shiftMetrics = recordMissionMetric(runtime.shiftMetrics, {
    outcome: result.outcome,
    xpGained,
    bondProgressGained,
    injuriesApplied
  });

  const returnUpdate = startReturnAndRestWithPhaseChange(mission, result.outcome);

  runtime.travelMissionsByEventId.set(eventId, returnUpdate.mission);
  runtime.missionResultPayloadsByEventId.delete(eventId);
  runtime.travelMarkerRevision += 1;

  return {
    ok: true,
    injuryApplications,
    returnUpdate,
    xpAwardHeroIds: payload.xpAward.awards.map((award) => award.heroId)
  };
}

export function applyRuntimeHeroLevelUp(
  runtime: ShiftRuntime,
  heroId: string,
  skill: Skill
): ShiftRuntimeLevelUpResult {
  const result = applyHeroLevelUp(runtime.heroLevels, runtime.heroSkillSets, runtime.heroXp, heroId, skill);

  if (result.ok) {
    runtime.heroLevels = result.heroLevels;
    runtime.heroSkillSets = result.heroSkillSets;
  }

  return result;
}

export function transitionRuntimeHeroState(
  runtime: ShiftRuntime,
  heroId: string,
  nextState: HeroState
): ShiftRuntimeHeroStateTransitionResult {
  const currentState = runtime.heroStates.get(heroId) ?? "Ready";
  const result = transitionHeroState(currentState, nextState);

  if (result.ok) {
    runtime.heroStates.set(heroId, result.state);
  }

  return result;
}

/**
 * Transitions the shift to Inspection mode (event panel open, hero detail
 * open, level-up flow, end-of-shift summary). Pauses the shift timer and
 * mission timers per the locked time-system rules.
 */
export function enterInspectionMode(runtime: ShiftRuntime): void {
  runtime.gameMode = "Inspection";
}

/**
 * Transitions the shift back to Active mode after inspection closes.
 * Resumes the shift timer and mission timers.
 */
export function enterActiveMode(runtime: ShiftRuntime): void {
  runtime.gameMode = "Active";
}

/**
 * Marks the shift as ended. Subsequent ticks will short-circuit and the
 * scene transitions to the end-of-shift summary flow. Idempotent — calling
 * twice in the same shift is a no-op the second time.
 */
export function markRuntimeShiftEnded(runtime: ShiftRuntime): void {
  runtime.shiftEnded = true;
}

/**
 * Initializes per-shift roster state — every hero starts Ready with zero
 * injuries. Called once at scene boot and again at scene.restart() since
 * shift restart clears in-shift state per Locked Decisions §9.
 */
export function initializeRuntimeRosterState(
  runtime: ShiftRuntime,
  heroIds: readonly string[]
): void {
  runtime.heroStates = createReadyHeroStateMap(heroIds);
  runtime.heroInjuries = createClearInjuryStateMap(heroIds);
}

/**
 * Bulk-loads cross-shift progression state (XP, levels, skills, bonds) from
 * a freshly-rehydrated profile. Called once on scene boot after
 * `loadPlayerProfile`. Replaces all four collections wholesale; previous
 * references become stale.
 *
 * Prefer `loadRuntimeProgressionFromStorage` for the common case where the
 * caller has a `ProfileStorage`; this lower-level method is the seam used
 * for tests that supply a synthetic progression directly.
 */
export function loadRuntimeProgression(
  runtime: ShiftRuntime,
  progression: RuntimeProgressionState
): void {
  runtime.heroXp = progression.heroXp;
  runtime.heroLevels = progression.heroLevels;
  runtime.heroSkillSets = progression.heroSkillSets;
  runtime.bondStates = progression.bondStates;
}

/**
 * Loads cross-shift progression state from a `ProfileStorage` (typically
 * `window.localStorage`) into the runtime. Strings together
 * `loadPlayerProfile` → `profileToRuntimeProgression` →
 * `loadRuntimeProgression` so the scene doesn't have to assemble the
 * pipeline by hand. Called once at scene boot.
 *
 * If `storage` is undefined (e.g., headless test or missing browser
 * `localStorage`), returns a default progression seeded from the heroes'
 * baseline skills.
 */
export function loadRuntimeProgressionFromStorage(
  runtime: ShiftRuntime,
  storage: ProfileStorage | undefined,
  heroes: readonly RuntimeHero[]
): void {
  const profile = loadPlayerProfile(storage, heroes);
  const progression = profileToRuntimeProgression(profile, heroes);

  loadRuntimeProgression(runtime, progression);
}

/**
 * Persists cross-shift progression state from the runtime to a
 * `ProfileStorage`. Strings together `runtimeProgressionToProfile` →
 * `savePlayerProfile`. Called after every level-up and at end of shift.
 *
 * If `storage` is undefined, this is a no-op (matches the existing
 * `savePlayerProfile` contract for headless test paths).
 */
export function saveRuntimeProgressionToStorage(
  runtime: ShiftRuntime,
  storage: ProfileStorage | undefined,
  heroes: readonly RuntimeHero[]
): void {
  const profile = runtimeProgressionToProfile(
    heroes,
    runtime.heroXp,
    runtime.heroLevels,
    runtime.heroSkillSets,
    runtime.bondStates
  );

  savePlayerProfile(storage, profile);
}

function createTickResult(
  runtime: ShiftRuntime,
  previousMarkerRevision: number,
  previousMissedCount: number,
  phaseUpdates: TravelMissionUpdate[],
  shouldOpenEndOfShift: boolean
): ShiftRuntimeTickResult {
  return {
    activeEventCount: runtime.eventSpawnState.activeEvents.length,
    markerRevisionChanged: getShiftRuntimeMarkerRevision(runtime) !== previousMarkerRevision,
    missedEventCount: runtime.eventSpawnState.missedEventCount,
    missedEventDelta: runtime.eventSpawnState.missedEventCount - previousMissedCount,
    phaseUpdates,
    shouldOpenEndOfShift
  };
}

function updateRuntimeTravelMissions(runtime: ShiftRuntime, deltaSeconds: number): TravelMissionUpdate[] {
  let markerRevisionChanged = false;
  const phaseUpdates: TravelMissionUpdate[] = [];

  for (const [eventId, mission] of runtime.travelMissionsByEventId) {
    const missionUpdate = updateTravelMissionWithPhaseChange(
      mission,
      deltaSeconds,
      runtime.gameMode,
      runtime.shiftRng.next
    );
    const updatedMission = missionUpdate.mission;

    if (updatedMission !== mission) {
      runtime.travelMissionsByEventId.set(eventId, updatedMission);
    }

    if (missionUpdate.phaseChange) {
      markerRevisionChanged = true;
      phaseUpdates.push(missionUpdate);
    }

    if (updatedMission.phase === "Complete") {
      runtime.travelMissionsByEventId.delete(eventId);
      markerRevisionChanged = true;
    }
  }

  if (markerRevisionChanged) {
    runtime.travelMarkerRevision += 1;
  }

  return phaseUpdates;
}

function getReservedMissionVisualSlotMask(runtime: ShiftRuntime): number {
  let reservedMask = 0;

  for (const mission of runtime.travelMissionsByEventId.values()) {
    reservedMask |= 1 << mission.visualSlot;
  }

  return reservedMask & ALL_VISUAL_SLOTS_RESERVED_MASK;
}
