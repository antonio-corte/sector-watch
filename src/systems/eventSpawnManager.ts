import type { GameMode } from "./shiftTimer";
import type { RuntimeScenario } from "../types/content";

export const MAX_ACTIVE_EVENTS = 3;
export const EVENT_SPAWN_INTERVAL_SECONDS = 8;
export const EVENT_EXPIRATION_SECONDS = 30;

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

  const targetCount = Math.min(initialEventCount, MAX_ACTIVE_EVENTS, scenarios.length);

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
  shiftTimerRemaining: number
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
    nextState.nextScenarioIndex < scenarios.length
  ) {
    nextState = spawnNextEvent(nextState, scenarios);
    nextState.spawnTimerRemaining += EVENT_SPAWN_INTERVAL_SECONDS;
  }

  return nextState;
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

function spawnNextEvent(state: EventSpawnState, scenarios: RuntimeScenario[]): EventSpawnState {
  const scenario = scenarios[state.nextScenarioIndex];

  if (!scenario || state.activeEvents.length >= MAX_ACTIVE_EVENTS) {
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
    visualSlot: getNextVisualSlot(state.activeEvents)
  };

  return {
    activeEvents: [...state.activeEvents, activeEvent],
    missedEventCount: state.missedEventCount,
    nextScenarioIndex: state.nextScenarioIndex + 1,
    spawnTimerRemaining: state.spawnTimerRemaining
  };
}

function getNextVisualSlot(activeEvents: ActiveEvent[]): number {
  const usedSlots = new Set(activeEvents.map((event) => event.visualSlot));

  for (let slot = 0; slot < MAX_ACTIVE_EVENTS; slot += 1) {
    if (!usedSlots.has(slot)) {
      return slot;
    }
  }

  return 0;
}
