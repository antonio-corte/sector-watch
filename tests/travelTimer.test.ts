import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createTravelMission,
  getResolutionDurationSeconds,
  getRestDurationSeconds,
  getTravelDurationSeconds,
  TEST_MISSION_TIMER_SECONDS,
  updateTravelMission
} from "../src/systems/travelTimer.ts";
import type { ActiveEvent } from "../src/systems/eventSpawnManager.ts";

const activeEvent: ActiveEvent = {
  id: "event-1",
  scenarioId: "scenario-1",
  clueText: "A test event.",
  slotCount: 1,
  distanceBand: "near",
  durationBand: "fast",
  tags: ["rescue"],
  expirationTimerRemaining: 30,
  visualSlot: 0
};

describe("temporary mission timer tuning", () => {
  it("sets all travel timers to 5 seconds for testing", () => {
    assert.equal(getTravelDurationSeconds("near"), TEST_MISSION_TIMER_SECONDS);
    assert.equal(getTravelDurationSeconds("mid"), TEST_MISSION_TIMER_SECONDS);
    assert.equal(getTravelDurationSeconds("far"), TEST_MISSION_TIMER_SECONDS);
  });

  it("sets all resolution timers to 5 seconds for testing", () => {
    assert.equal(getResolutionDurationSeconds("fast", () => 0), TEST_MISSION_TIMER_SECONDS);
    assert.equal(getResolutionDurationSeconds("standard", () => 0.5), TEST_MISSION_TIMER_SECONDS);
    assert.equal(getResolutionDurationSeconds("heavy", () => 1), TEST_MISSION_TIMER_SECONDS);
  });

  it("sets all rest timers to 5 seconds for testing", () => {
    assert.equal(getRestDurationSeconds("success"), TEST_MISSION_TIMER_SECONDS);
    assert.equal(getRestDurationSeconds("failure"), TEST_MISSION_TIMER_SECONDS);
  });

  it("does not tick mission timers during Inspection mode", () => {
    const mission = createTravelMission(activeEvent, ["hero1"]);

    assert.deepEqual(updateTravelMission(mission, 3, "Inspection"), mission);
  });

  it("moves deterministically through travel to outcome-ready while Active", () => {
    const traveling = createTravelMission(activeEvent, ["hero1"]);
    const resolving = updateTravelMission(traveling, TEST_MISSION_TIMER_SECONDS, "Active", () => 0);
    const outcomeReady = updateTravelMission(resolving, TEST_MISSION_TIMER_SECONDS, "Active", () => 0);

    assert.equal(resolving.phase, "Resolving");
    assert.equal(resolving.resolutionTimerRemaining, TEST_MISSION_TIMER_SECONDS);
    assert.equal(outcomeReady.phase, "OutcomeReady");
    assert.equal(outcomeReady.resolutionTimerRemaining, 0);
  });
});
