import type { RandomSource } from "./rng.ts";
import type { GameMode } from "./shiftTimer";
import type { DifficultyTier, RuntimeScenario, ShiftPhase } from "../types/content";

/**
 * Event-spawn tick semantics — read this before adding new state mutators.
 *
 * Functions in this module follow a "mutate-or-replace" contract that exists
 * to keep per-frame allocation flat (T8 in `docs/review/01-tech-debt-stories-v1.md`).
 *
 * The contract:
 *   1. **Per-frame ticks mutate selected fields of the input state in place**
 *      to avoid spread copies on every frame. Specifically, the spawn timer
 *      ticks down on the input `state` object directly via
 *      `state.spawnTimerRemaining -= deltaSeconds`. Active-event expiration
 *      timers tick down on the `event` objects in place (via the
 *      `*InPlace` helpers).
 *   2. **State-shape transitions return a new state object.** When events
 *      expire, get dispatched, or spawn — i.e., when `activeEvents` membership
 *      changes — a fresh state object is returned via spread, with the
 *      `revision` counter advanced so consumers can detect the change.
 *   3. **No-op ticks return the same state reference.** When the game is
 *      paused or the active-event slate is full and nothing expired, the
 *      function returns the input `state` ref unchanged. This is the
 *      hot-path optimization callers rely on.
 *
 * Caller responsibility:
 *   - Always assign the return value back: `state = updateEventSpawnState(state, ...)`.
 *     Holding a stale reference after an active-event change will silently
 *     show the pre-change membership while still observing the decremented
 *     spawn timer (because the timer mutation happens in place on the input).
 *   - Reference equality (`updated === state`) plus `state.revision` are
 *     the canonical signals for "did anything render-relevant change?"
 *     `ShiftRuntime` combines this with the travel-mission revision into
 *     `tickResult.markerRevisionChanged` (T7).
 *
 * Why mutate in place at all? Same reason as `travelTimer.ts`: at 60fps over
 * a 12-minute shift, returning fresh `{ ...state, ... }` from every tick
 * allocates one EventSpawnState per frame even when literally nothing has
 * changed. That's pure GC pressure for no observable behavior change.
 */

export const MAX_ACTIVE_EVENTS = 3;
export const EVENT_SPAWN_INTERVAL_SECONDS = 8;
export const EVENT_EXPIRATION_SECONDS = 30;
export const ALL_VISUAL_SLOTS_RESERVED_MASK = (1 << MAX_ACTIVE_EVENTS) - 1;
// Temporary MVP testing override. Restore full-shift scenario availability before final tuning.
export const TEST_MAX_SCENARIOS_PER_SHIFT = 6;

export const SPAWN_PHASE_THRESHOLDS = {
  earlyEnd: 0.3,
  midEnd: 0.7
} as const;

export const SPAWN_INTERVAL_SECONDS_BY_PHASE: Record<ShiftPhase, number> = {
  early: 12,
  mid: EVENT_SPAWN_INTERVAL_SECONDS,
  late: 6
};

const PREFERRED_PHASE_MATCH_WEIGHT = 4;
const PREFERRED_PHASE_MISMATCH_WEIGHT = 1;

const DIFFICULTY_WEIGHTS_BY_PHASE: Record<ShiftPhase, Record<DifficultyTier, number>> = {
  early: {
    easy: 4,
    medium: 2,
    hard: 0.5
  },
  mid: {
    easy: 1,
    medium: 3,
    hard: 1
  },
  late: {
    easy: 0.5,
    medium: 2,
    hard: 4
  }
};

export type ActiveEvent = {
  id: string;
  scenarioId: string;
  clueText: string;
  slotCount: 1 | 2 | 3;
  distanceBand: RuntimeScenario["distanceBand"];
  durationBand: RuntimeScenario["durationBand"];
  tags: string[];
  expirationTimerRemaining: number;
  visualSlot: number;
};

export type EventSpawnState = {
  activeEvents: ActiveEvent[];
  missedEventCount: number;
  nextScenarioIndex: number;
  remainingScenarioIndexes: number[];
  revision: number;
  scenarioOrder: number[];
  spawnTimerRemaining: number;
};

/**
 * Pure factory. Constructs the initial spawn state at shift boot, optionally
 * pre-populated with `initialEventCount` events drawn deterministically from
 * `random`. Does not mutate any input. Always returns a fresh state object.
 */
export function createEventSpawnState(
  scenarios: RuntimeScenario[],
  random: RandomSource,
  initialEventCount = 1,
  initialShiftPhase: ShiftPhase = "early"
): EventSpawnState {
  let state: EventSpawnState = {
    activeEvents: [],
    missedEventCount: 0,
    nextScenarioIndex: 0,
    remainingScenarioIndexes: createScenarioIndexPool(getScenarioSpawnLimit(scenarios)),
    revision: 0,
    scenarioOrder: [],
    spawnTimerRemaining: getSpawnIntervalSeconds(initialShiftPhase)
  };

  const targetCount = Math.min(initialEventCount, MAX_ACTIVE_EVENTS, state.remainingScenarioIndexes.length);

  while (state.activeEvents.length < targetCount) {
    state = spawnNextEvent(state, scenarios, initialShiftPhase, random);
  }

  return state;
}

/**
 * Per-tick spawn-state advancement. Follows the mutate-or-replace contract
 * documented at the top of this file.
 *
 * @mutates `state.spawnTimerRemaining` when the game is `Active` and at
 *   least one slot is open — the timer ticks down in place on the input
 *   state. Also mutates `event.expirationTimerRemaining` for every active
 *   event via the `expireActiveEventsInPlace` helper.
 * @returns
 *   - SAME `state` reference when the game is paused, the shift timer
 *     reached zero, or all slots are full and nothing expired this tick.
 *   - NEW state object (with `revision` advanced) when events expired,
 *     spawned, or both. The `activeEvents` array reference is replaced
 *     in those cases; individual `ActiveEvent` references inside may be
 *     reused (they were never copied — see expiry helper).
 */
export function updateEventSpawnState(
  state: EventSpawnState,
  scenarios: RuntimeScenario[],
  deltaSeconds: number,
  gameMode: GameMode,
  shiftTimerRemaining: number,
  shiftDurationSeconds: number,
  random: RandomSource,
  reservedVisualSlotMask = 0
): EventSpawnState {
  if (gameMode !== "Active" || shiftTimerRemaining <= 0) {
    return state;
  }

  let nextState = expireActiveEventsInPlace(state, deltaSeconds);

  if (nextState.activeEvents.length >= MAX_ACTIVE_EVENTS) {
    return nextState;
  }

  nextState.spawnTimerRemaining -= deltaSeconds;
  const shiftPhase = getShiftPhase(shiftTimerRemaining, shiftDurationSeconds);

  while (
    nextState.spawnTimerRemaining <= 0 &&
    nextState.activeEvents.length < MAX_ACTIVE_EVENTS &&
    nextState.remainingScenarioIndexes.length > 0
  ) {
    nextState = spawnNextEvent(nextState, scenarios, shiftPhase, random, reservedVisualSlotMask);
    nextState.spawnTimerRemaining += getSpawnIntervalSeconds(shiftPhase);
  }

  return nextState;
}

/**
 * Removes a dispatched event from the active-events list. Pure: the input
 * `state` is never mutated.
 *
 * @returns
 *   - SAME `state` reference when no event with `eventId` was active
 *     (operation is a no-op).
 *   - NEW state object with the event filtered out and `revision` advanced.
 */
export function dispatchActiveEvent(state: EventSpawnState, eventId: string): EventSpawnState {
  const activeEvents = state.activeEvents.filter((event) => event.id !== eventId);

  if (activeEvents.length === state.activeEvents.length) {
    return state;
  }

  return {
    ...state,
    activeEvents,
    revision: state.revision + 1
  };
}

/**
 * Per-tick expiry advancement. Follows the mutate-or-replace contract
 * documented at the top of this file.
 *
 * @mutates `event.expirationTimerRemaining` on every event in
 *   `state.activeEvents` — each event's expiry timer is decremented in
 *   place, regardless of whether it expires this tick.
 * @returns
 *   - SAME `state` reference when zero events expired this tick (their
 *     timers have been decremented in place but membership is unchanged).
 *   - NEW state object with a freshly-allocated `activeEvents` array
 *     (containing the survivors), `missedEventCount` incremented by the
 *     number of expirations, and `revision` advanced.
 *
 * The survivor `ActiveEvent` references inside the new array are the same
 * references as in the input — only the array container is reallocated.
 */
function expireActiveEventsInPlace(state: EventSpawnState, deltaSeconds: number): EventSpawnState {
  let expiredCount = 0;
  let activeEvents: ActiveEvent[] | undefined;

  for (let index = 0; index < state.activeEvents.length; index += 1) {
    const event = state.activeEvents[index];

    event.expirationTimerRemaining = Math.max(0, event.expirationTimerRemaining - deltaSeconds);

    if (event.expirationTimerRemaining <= 0) {
      expiredCount += 1;
      activeEvents ??= state.activeEvents.slice(0, index);
      continue;
    }

    activeEvents?.push(event);
  }

  if (expiredCount === 0) {
    return state;
  }

  return {
    ...state,
    activeEvents: activeEvents ?? [],
    missedEventCount: state.missedEventCount + expiredCount,
    revision: state.revision + 1
  };
}

/**
 * Pure: returns a new state with one additional active event spawned, or the
 * same state when no scenario can be selected or no visual slot is free.
 * Consumes one RNG value via `selectScenarioIndex`. Does not mutate input.
 */
function spawnNextEvent(
  state: EventSpawnState,
  scenarios: RuntimeScenario[],
  shiftPhase: ShiftPhase,
  random: RandomSource,
  reservedVisualSlotMask = 0
): EventSpawnState {
  const scenarioIndex = selectScenarioIndex(state.remainingScenarioIndexes, scenarios, shiftPhase, random);
  const scenario = scenarios[scenarioIndex];

  if (!scenario || state.activeEvents.length >= MAX_ACTIVE_EVENTS || state.remainingScenarioIndexes.length === 0) {
    return state;
  }

  const visualSlot = getNextVisualSlot(state.activeEvents, reservedVisualSlotMask);

  if (visualSlot === undefined) {
    return state;
  }

  const activeEvent: ActiveEvent = {
    id: `event-${state.nextScenarioIndex + 1}`,
    scenarioId: scenario.id,
    clueText: scenario.clueText,
    slotCount: scenario.slotCount,
    distanceBand: scenario.distanceBand,
    durationBand: scenario.durationBand,
    tags: scenario.tags,
    expirationTimerRemaining: EVENT_EXPIRATION_SECONDS,
    visualSlot
  };

  return {
    activeEvents: [...state.activeEvents, activeEvent],
    missedEventCount: state.missedEventCount,
    nextScenarioIndex: state.nextScenarioIndex + 1,
    remainingScenarioIndexes: state.remainingScenarioIndexes.filter((candidateIndex) => candidateIndex !== scenarioIndex),
    revision: state.revision + 1,
    scenarioOrder: [...state.scenarioOrder, scenarioIndex],
    spawnTimerRemaining: state.spawnTimerRemaining
  };
}

function getScenarioSpawnLimit(scenarios: readonly RuntimeScenario[]): number {
  return Math.min(TEST_MAX_SCENARIOS_PER_SHIFT, scenarios.length);
}

function getNextVisualSlot(activeEvents: ActiveEvent[], reservedVisualSlotMask = 0): number | undefined {
  let usedSlotMask = reservedVisualSlotMask;

  for (const event of activeEvents) {
    usedSlotMask |= 1 << event.visualSlot;
  }

  for (let slot = 0; slot < MAX_ACTIVE_EVENTS; slot += 1) {
    if ((usedSlotMask & (1 << slot)) === 0) {
      return slot;
    }
  }

  return undefined;
}

/**
 * Pure derivation of the shift phase (early / mid / late) from the elapsed
 * fraction of the shift. Used to gate spawn pacing and difficulty bias
 * (see T6). Does not mutate.
 */
export function getShiftPhase(shiftTimerRemaining: number, shiftDurationSeconds: number): ShiftPhase {
  if (shiftDurationSeconds <= 0) {
    return "early";
  }

  const elapsedRatio = Math.min(1, Math.max(0, (shiftDurationSeconds - shiftTimerRemaining) / shiftDurationSeconds));

  if (elapsedRatio < SPAWN_PHASE_THRESHOLDS.earlyEnd) {
    return "early";
  }

  if (elapsedRatio < SPAWN_PHASE_THRESHOLDS.midEnd) {
    return "mid";
  }

  return "late";
}

/**
 * Pure lookup. Returns the spawn-interval cadence in seconds for the given
 * phase. Does not mutate.
 */
export function getSpawnIntervalSeconds(shiftPhase: ShiftPhase): number {
  return SPAWN_INTERVAL_SECONDS_BY_PHASE[shiftPhase];
}

/**
 * Pure derivation of the scenario's weighted-random selection score for the
 * given phase. Combines `preferredShiftPhase` match weight with phase-keyed
 * `difficultyTier` weight. Does not mutate.
 */
export function getScenarioSpawnWeight(scenario: RuntimeScenario, shiftPhase: ShiftPhase): number {
  const phaseWeight =
    !scenario.preferredShiftPhase || scenario.preferredShiftPhase === shiftPhase
      ? PREFERRED_PHASE_MATCH_WEIGHT
      : PREFERRED_PHASE_MISMATCH_WEIGHT;
  const difficultyWeight = scenario.difficultyTier
    ? DIFFICULTY_WEIGHTS_BY_PHASE[shiftPhase][scenario.difficultyTier]
    : 1;

  return phaseWeight * difficultyWeight;
}

function createScenarioIndexPool(scenarioCount: number): number[] {
  return Array.from({ length: scenarioCount }, (_, index) => index);
}

function selectScenarioIndex(
  scenarioIndexes: readonly number[],
  scenarios: readonly RuntimeScenario[],
  shiftPhase: ShiftPhase,
  random: RandomSource
): number {
  const weightedIndexes = scenarioIndexes.map((scenarioIndex) => ({
    scenarioIndex,
    weight: getScenarioSpawnWeight(scenarios[scenarioIndex], shiftPhase)
  }));
  const totalWeight = weightedIndexes.reduce((total, weightedIndex) => total + weightedIndex.weight, 0);

  if (totalWeight <= 0) {
    return scenarioIndexes[0];
  }

  const roll = Math.min(1, Math.max(0, random())) * totalWeight;
  let cumulativeWeight = 0;

  for (const weightedIndex of weightedIndexes) {
    cumulativeWeight += weightedIndex.weight;

    if (roll <= cumulativeWeight) {
      return weightedIndex.scenarioIndex;
    }
  }

  return weightedIndexes[weightedIndexes.length - 1].scenarioIndex;
}
