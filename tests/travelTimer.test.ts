import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createTravelMission,
  getResolutionDurationSeconds,
  getRestDurationSeconds,
  getTravelDurationSeconds,
  startReturnAndRestWithPhaseChange,
  TEST_MISSION_TIMER_SECONDS,
  updateTravelMission,
  updateTravelMissionWithPhaseChange,
  updateTravelMissions
} from "../src/systems/travelTimer.ts";
import type { ActiveEvent } from "../src/systems/eventSpawnManager.ts";
import { createSeededRng } from "../src/systems/rng.ts";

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
    const rng = createSeededRng("inspection-paused");

    assert.deepEqual(updateTravelMission(mission, 3, "Inspection", rng.next), mission);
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

  it("emits a phase-change event when a mission changes phase", () => {
    const traveling = createTravelMission(activeEvent, ["hero1"]);
    const update = updateTravelMissionWithPhaseChange(traveling, TEST_MISSION_TIMER_SECONDS, "Active", () => 0);

    assert.equal(update.mission.phase, "Resolving");
    assert.deepEqual(update.phaseChange, {
      eventId: "event-1",
      from: "Traveling",
      to: "Resolving"
    });
  });

  it("emits a phase-change event when an outcome-ready mission starts returning", () => {
    const outcomeReady = {
      ...createTravelMission(activeEvent, ["hero1"]),
      phase: "OutcomeReady" as const,
      travelTimerRemaining: 0,
      resolutionTimerRemaining: 0
    };
    const update = startReturnAndRestWithPhaseChange(outcomeReady, "success");

    assert.equal(update.mission.phase, "Returning");
    assert.deepEqual(update.phaseChange, {
      eventId: "event-1",
      from: "OutcomeReady",
      to: "Returning"
    });
  });

  it("does not emit a phase-change event for timer-only ticks or paused mode", () => {
    const traveling = createTravelMission(activeEvent, ["hero1"]);
    const timerOnlyUpdate = updateTravelMissionWithPhaseChange(traveling, 1, "Active", () => 0);
    const pausedUpdate = updateTravelMissionWithPhaseChange(traveling, 1, "Inspection", () => 0);

    assert.equal(timerOnlyUpdate.mission, traveling);
    assert.equal(timerOnlyUpdate.phaseChange, undefined);
    assert.equal(pausedUpdate.mission, traveling);
    assert.equal(pausedUpdate.phaseChange, undefined);
  });

  it("keeps mission and array references stable for timer-only ticks", () => {
    const traveling = createTravelMission(activeEvent, ["hero1"]);
    const missions = [traveling];
    const nextMissions = updateTravelMissions(missions, 1, "Active", () => 0);

    assert.equal(nextMissions, missions);
    assert.equal(nextMissions[0], traveling);
    assert.equal(nextMissions[0].phase, "Traveling");
    assert.equal(nextMissions[0].travelTimerRemaining, TEST_MISSION_TIMER_SECONDS - 1);
  });

  it("rebuilds the mission array only when a phase changes", () => {
    const traveling = createTravelMission(activeEvent, ["hero1"]);
    const missions = [traveling];
    const nextMissions = updateTravelMissions(missions, TEST_MISSION_TIMER_SECONDS, "Active", () => 0);

    assert.notEqual(nextMissions, missions);
    assert.notEqual(nextMissions[0], traveling);
    assert.equal(traveling.phase, "Traveling");
    assert.equal(nextMissions[0].phase, "Resolving");
  });

  it("returns the same references for no-op phases", () => {
    const outcomeReady = {
      ...createTravelMission(activeEvent, ["hero1"]),
      phase: "OutcomeReady" as const,
      travelTimerRemaining: 0,
      resolutionTimerRemaining: 0
    };
    const missions = [outcomeReady];
    const nextMissions = updateTravelMissions(missions, 1, "Active", () => 0);

    assert.equal(nextMissions, missions);
    assert.equal(nextMissions[0], outcomeReady);
  });
});
