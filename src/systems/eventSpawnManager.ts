import type { GameMode } from "./shiftTimer";
import type { RuntimeScenario } from "../types/content";

export const MAX_ACTIVE_EVENTS = 3;
export const EVENT_SPAWN_INTERVAL_SECONDS = 8;
export const EVENT_EXPIRATION_SECONDS = 30;
// Temporary MVP testing override. Restore full-shift scenario availability before final tuning.
export const TEST_MAX_SCENARIOS_PER_SHIFT = 6;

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
  spawnTimerRemaining: number;
};

export function createEventSpawnState(scenarios: RuntimeScenario[], initialEventCount = 1): EventSpawnState {
  let state: EventSpawnState = {
    activeEvents: [],
    missedEventCount: 0,
    nextScenarioIndex: 0,
    spawnTimerRemaining: EVENT_SPAWN_INTERVAL_SECONDS
  };

  const targetCount = Math.min(initialEventCount, MAX_ACTIVE_EVENTS, getScenarioSpawnLimit(scenarios));

  while (state.activeEvents.length < targetCount) {
    state = spawnNextEvent(state, scenarios);
  }

  return state;
}

export function updateEventSpawnState(
  state: EventSpawnState,
  scenarios: RuntimeScenario[],
  deltaSeconds: number,
  gameMode: GameMode,
  shiftTimerRemaining: number,
  reservedVisualSlots: readonly number[] = []
): EventSpawnState {
  if (gameMode !== "Active" || shiftTimerRemaining <= 0) {
    return state;
  }

  let nextState = expireActiveEvents(state, deltaSeconds);

  if (nextState.activeEvents.length >= MAX_ACTIVE_EVENTS) {
    return nextState;
  }

  nextState = {
    ...nextState,
    spawnTimerRemaining: nextState.spawnTimerRemaining - deltaSeconds
  };

  while (
    nextState.spawnTimerRemaining <= 0 &&
    nextState.activeEvents.length < MAX_ACTIVE_EVENTS &&
    nextState.nextScenarioIndex < getScenarioSpawnLimit(scenarios)
  ) {
    nextState = spawnNextEvent(nextState, scenarios, reservedVisualSlots);
    nextState.spawnTimerRemaining += EVENT_SPAWN_INTERVAL_SECONDS;
  }

  return nextState;
}

export function dispatchActiveEvent(state: EventSpawnState, eventId: string): EventSpawnState {
  return {
    ...state,
    activeEvents: state.activeEvents.filter((event) => event.id !== eventId)
  };
}

function expireActiveEvents(state: EventSpawnState, deltaSeconds: number): EventSpawnState {
  const tickedEvents = state.activeEvents.map((event) => ({
    ...event,
    expirationTimerRemaining: Math.max(0, event.expirationTimerRemaining - deltaSeconds)
  }));
  const activeEvents = tickedEvents
    .filter((event) => event.expirationTimerRemaining > 0)
    .map((event) => ({ ...event }));
  const expiredCount = tickedEvents.length - activeEvents.length;

  return {
    ...state,
    activeEvents,
    missedEventCount: state.missedEventCount + expiredCount
  };
}

function spawnNextEvent(
  state: EventSpawnState,
  scenarios: RuntimeScenario[],
  reservedVisualSlots: readonly number[] = []
): EventSpawnState {
  const scenario = scenarios[state.nextScenarioIndex];

  if (!scenario || state.activeEvents.length >= MAX_ACTIVE_EVENTS || state.nextScenarioIndex >= getScenarioSpawnLimit(scenarios)) {
    return state;
  }

  const visualSlot = getNextVisualSlot(state.activeEvents, reservedVisualSlots);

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
    spawnTimerRemaining: state.spawnTimerRemaining
  };
}

function getScenarioSpawnLimit(scenarios: readonly RuntimeScenario[]): number {
  return Math.min(TEST_MAX_SCENARIOS_PER_SHIFT, scenarios.length);
}

function getNextVisualSlot(activeEvents: ActiveEvent[], reservedVisualSlots: readonly number[] = []): number | undefined {
  const usedSlots = new Set([...activeEvents.map((event) => event.visualSlot), ...reservedVisualSlots]);

  for (let slot = 0; slot < MAX_ACTIVE_EVENTS; slot += 1) {
    if (!usedSlots.has(slot)) {
      return slot;
    }
  }

  return undefined;
}
