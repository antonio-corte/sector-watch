import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ALL_VISUAL_SLOTS_RESERVED_MASK,
  createEventSpawnState,
  dispatchActiveEvent,
  EVENT_EXPIRATION_SECONDS,
  EVENT_SPAWN_INTERVAL_SECONDS,
  getScenarioSpawnWeight,
  getShiftPhase,
  getSpawnIntervalSeconds,
  MAX_ACTIVE_EVENTS,
  SPAWN_INTERVAL_SECONDS_BY_PHASE,
  TEST_MAX_SCENARIOS_PER_SHIFT,
  updateEventSpawnState
} from "../src/systems/eventSpawnManager.ts";
import { createSeededRng } from "../src/systems/rng.ts";
import type { DifficultyTier, RuntimeScenario, ShiftPhase, SkillSet } from "../src/types/content.ts";

const skillSet = (value: number): SkillSet => ({
  combat: value,
  intellect: value,
  vigor: value,
  charm: value,
  mobility: value
});

const scenario = (
  index: number,
  preferredShiftPhase: ShiftPhase = "mid",
  difficultyTier: DifficultyTier = "medium"
): RuntimeScenario => ({
  id: `scenario-${index}`,
  clueText: `Scenario ${index}`,
  slotCount: 2,
  tags: ["rescue"],
  distanceBand: "near",
  durationBand: "fast",
  preferredShiftPhase,
  difficultyTier,
  requirements: skillSet(5)
});

const scenarios = Array.from({ length: 10 }, (_, index) => scenario(index + 1));

describe("event spawn manager", () => {
  it("keeps the locked max active event count", () => {
    const rng = createSeededRng("max-active-events");
    const state = createEventSpawnState(scenarios, rng.next, 10);

    assert.equal(state.activeEvents.length, MAX_ACTIVE_EVENTS);
    assert.equal(state.revision, MAX_ACTIVE_EVENTS);
  });

  it("uses the temporary total scenario cap for testing", () => {
    const rng = createSeededRng("temporary-cap");
    let state = createEventSpawnState(scenarios, rng.next);

    for (let tick = 0; tick < 6; tick += 1) {
      state = updateEventSpawnState(
        state,
        scenarios,
        EVENT_EXPIRATION_SECONDS + EVENT_SPAWN_INTERVAL_SECONDS,
        "Active",
        180,
        180,
        rng.next
      );
    }

    assert.equal(TEST_MAX_SCENARIOS_PER_SHIFT, 6);
    assert.equal(state.nextScenarioIndex, TEST_MAX_SCENARIOS_PER_SHIFT);
    assert.equal(
      state.activeEvents.every((event) => Number(event.id.replace("event-", "")) <= TEST_MAX_SCENARIOS_PER_SHIFT),
      true
    );
  });

  it("does not spawn while paused for inspection", () => {
    const rng = createSeededRng("inspection-paused");
    const state = createEventSpawnState(scenarios, rng.next);
    const nextState = updateEventSpawnState(
      state,
      scenarios,
      EVENT_SPAWN_INTERVAL_SECONDS,
      "Inspection",
      180,
      180,
      rng.next,
      ALL_VISUAL_SLOTS_RESERVED_MASK
    );

    assert.deepEqual(nextState, state);
  });

  it("returns the same state reference when only timers tick", () => {
    const rng = createSeededRng("timer-only-reference");
    const state = createEventSpawnState(scenarios, rng.next, MAX_ACTIVE_EVENTS);
    const activeEvents = state.activeEvents;
    const firstEvent = activeEvents[0];
    const revision = state.revision;
    const nextState = updateEventSpawnState(
      state,
      scenarios,
      1,
      "Active",
      180,
      180,
      rng.next
    );

    assert.equal(nextState, state);
    assert.equal(nextState.activeEvents, activeEvents);
    assert.equal(nextState.activeEvents[0], firstEvent);
    assert.equal(nextState.activeEvents[0].expirationTimerRemaining, EVENT_EXPIRATION_SECONDS - 1);
    assert.equal(nextState.revision, revision);
  });

  it("returns the same state reference when only the spawn timer ticks", () => {
    const rng = createSeededRng("spawn-timer-reference");
    const state = createEventSpawnState(scenarios, rng.next, 0);
    const nextState = updateEventSpawnState(
      state,
      scenarios,
      1,
      "Active",
      180,
      180,
      rng.next
    );

    assert.equal(nextState, state);
    assert.equal(nextState.spawnTimerRemaining, SPAWN_INTERVAL_SECONDS_BY_PHASE.early - 1);
    assert.equal(nextState.revision, 0);
  });

  it("bumps revision when active event membership changes", () => {
    const rng = createSeededRng("revision-membership");
    const state = createEventSpawnState(scenarios, rng.next);
    const dispatched = dispatchActiveEvent(state, state.activeEvents[0].id);
    const expired = updateEventSpawnState(
      state,
      scenarios,
      EVENT_EXPIRATION_SECONDS,
      "Active",
      180,
      180,
      rng.next,
      ALL_VISUAL_SLOTS_RESERVED_MASK
    );

    assert.equal(dispatched.revision, state.revision + 1);
    assert.equal(expired.revision, state.revision + 1);
  });

  it("reserves mission visual slots with a bitmask", () => {
    const rng = createSeededRng("reserved-mask");
    const state = createEventSpawnState(scenarios, rng.next, 1);
    const occupiedEventSlot = state.activeEvents[0].visualSlot;
    const missionReservedMask = (1 << occupiedEventSlot) | (1 << 1);
    const nextState = updateEventSpawnState(
      state,
      scenarios,
      SPAWN_INTERVAL_SECONDS_BY_PHASE.early,
      "Active",
      180,
      180,
      rng.next,
      missionReservedMask
    );

    assert.equal(nextState.activeEvents.length, 2);
    assert.equal(nextState.activeEvents[1].visualSlot, 2);
  });

  it("uses seed-driven scenario order inside the temporary cap", () => {
    const first = createEventSpawnState(scenarios, createSeededRng("scenario-order").next, 3);
    const second = createEventSpawnState(scenarios, createSeededRng("scenario-order").next, 3);

    assert.deepEqual(first.scenarioOrder, second.scenarioOrder);
    assert.deepEqual(
      first.activeEvents.map((event) => event.scenarioId),
      second.activeEvents.map((event) => event.scenarioId)
    );
    assert.equal(first.scenarioOrder.length, 3);
    assert.equal(first.scenarioOrder.length + first.remainingScenarioIndexes.length, TEST_MAX_SCENARIOS_PER_SHIFT);
  });

  it("derives early, mid, and late phases from elapsed shift ratio", () => {
    assert.equal(getShiftPhase(100, 100), "early");
    assert.equal(getShiftPhase(70, 100), "mid");
    assert.equal(getShiftPhase(30, 100), "late");
  });

  it("uses slower early, normal mid, and faster late spawn intervals", () => {
    assert.equal(getSpawnIntervalSeconds("mid"), EVENT_SPAWN_INTERVAL_SECONDS);
    assert.equal(getSpawnIntervalSeconds("early"), SPAWN_INTERVAL_SECONDS_BY_PHASE.early);
    assert.equal(getSpawnIntervalSeconds("late"), SPAWN_INTERVAL_SECONDS_BY_PHASE.late);
    assert.equal(getSpawnIntervalSeconds("early") > getSpawnIntervalSeconds("mid"), true);
    assert.equal(getSpawnIntervalSeconds("late") < getSpawnIntervalSeconds("mid"), true);
  });

  it("weights scenario selection toward phase and difficulty targets", () => {
    const earlyEasy = scenario(1, "early", "easy");
    const midMedium = scenario(2, "mid", "medium");
    const lateHard = scenario(3, "late", "hard");

    assert.equal(getScenarioSpawnWeight(earlyEasy, "early") > getScenarioSpawnWeight(lateHard, "early"), true);
    assert.equal(getScenarioSpawnWeight(midMedium, "mid") > getScenarioSpawnWeight(earlyEasy, "mid"), true);
    assert.equal(getScenarioSpawnWeight(lateHard, "late") > getScenarioSpawnWeight(earlyEasy, "late"), true);
  });

  it("uses deterministic phase-biased scenario picks", () => {
    const phaseScenarios = [
      scenario(1, "late", "hard"),
      scenario(2, "mid", "medium"),
      scenario(3, "early", "easy")
    ];

    assert.deepEqual(
      createEventSpawnState(phaseScenarios, () => 0.5, 1, "early").activeEvents.map((event) => event.scenarioId),
      ["scenario-3"]
    );
    assert.deepEqual(
      createEventSpawnState(phaseScenarios, () => 0.5, 1, "mid").activeEvents.map((event) => event.scenarioId),
      ["scenario-2"]
    );
    assert.deepEqual(
      createEventSpawnState(phaseScenarios, () => 0.5, 1, "late").activeEvents.map((event) => event.scenarioId),
      ["scenario-1"]
    );
  });
});
