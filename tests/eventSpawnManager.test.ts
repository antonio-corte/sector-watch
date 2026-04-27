import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createEventSpawnState,
  EVENT_EXPIRATION_SECONDS,
  EVENT_SPAWN_INTERVAL_SECONDS,
  MAX_ACTIVE_EVENTS,
  TEST_MAX_SCENARIOS_PER_SHIFT,
  updateEventSpawnState
} from "../src/systems/eventSpawnManager.ts";
import type { RuntimeScenario, SkillSet } from "../src/types/content.ts";

const skillSet = (value: number): SkillSet => ({
  combat: value,
  intellect: value,
  vigor: value,
  charm: value,
  mobility: value
});

const scenario = (index: number): RuntimeScenario => ({
  id: `scenario-${index}`,
  clueText: `Scenario ${index}`,
  slotCount: 2,
  tags: ["rescue"],
  distanceBand: "near",
  durationBand: "fast",
  requirements: skillSet(5)
});

const scenarios = Array.from({ length: 10 }, (_, index) => scenario(index + 1));

describe("event spawn manager", () => {
  it("keeps the locked max active event count", () => {
    const state = createEventSpawnState(scenarios, 10);

    assert.equal(state.activeEvents.length, MAX_ACTIVE_EVENTS);
  });

  it("uses the temporary total scenario cap for testing", () => {
    let state = createEventSpawnState(scenarios);

    for (let tick = 0; tick < 6; tick += 1) {
      state = updateEventSpawnState(
        state,
        scenarios,
        EVENT_EXPIRATION_SECONDS + EVENT_SPAWN_INTERVAL_SECONDS,
        "Active",
        180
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
    const state = createEventSpawnState(scenarios);
    const nextState = updateEventSpawnState(
      state,
      scenarios,
      EVENT_SPAWN_INTERVAL_SECONDS,
      "Inspection",
      180
    );

    assert.deepEqual(nextState, state);
  });
});
