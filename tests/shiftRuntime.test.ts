import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { EVENT_EXPIRATION_SECONDS } from "../src/systems/eventSpawnManager.ts";
import {
  applyRuntimeHeroLevelUp,
  createShiftRuntime,
  dispatchRuntimeEvent,
  dismissRuntimeMissionResult,
  getOrCreateMissionResultPayload,
  tickShiftRuntime,
  transitionRuntimeHeroState,
  type MissionResultPayload
} from "../src/systems/shiftRuntime.ts";
import { createTravelMission, TEST_MISSION_TIMER_SECONDS } from "../src/systems/travelTimer.ts";
import { getTotalXpToLevel } from "../src/systems/xpSystem.ts";
import { SKILL_VALUE_MAX, type RuntimeHero, type RuntimeScenario, type SkillSet } from "../src/types/content.ts";

const skillSet = (value: number): SkillSet => ({
  combat: value,
  intellect: value,
  vigor: value,
  charm: value,
  mobility: value
});

const scenarios: RuntimeScenario[] = Array.from({ length: 3 }, (_, index) => ({
  id: `scenario-${index + 1}`,
  clueText: `Scenario ${index + 1}`,
  slotCount: 1,
  tags: ["rescue"],
  distanceBand: "near",
  durationBand: "fast",
  preferredShiftPhase: "early",
  difficultyTier: "easy",
  requirements: skillSet(3)
}));

const heroes: RuntimeHero[] = [
  {
    id: "hero-1",
    codename: "Hero One",
    skills: skillSet(10),
    passive: {
      type: "tag_bonus",
      tags: []
    }
  },
  {
    id: "hero-2",
    codename: "Hero Two",
    skills: skillSet(10),
    passive: {
      type: "tag_bonus",
      tags: []
    }
  }
];

describe("shift runtime", () => {
  it("pauses shift, event, and travel timers during Inspection mode", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const mission = createTravelMission(activeEvent, ["hero-1"]);
    const shiftTimerRemaining = runtime.shiftTimerRemaining;
    const eventTimerRemaining = activeEvent.expirationTimerRemaining;

    runtime.gameMode = "Inspection";
    runtime.travelMissionsByEventId.set(mission.eventId, mission);

    const tickResult = tickShiftRuntime(runtime, scenarios, 3);

    assert.equal(runtime.shiftTimerRemaining, shiftTimerRemaining);
    assert.equal(activeEvent.expirationTimerRemaining, eventTimerRemaining);
    assert.equal(runtime.travelMissionsByEventId.get(mission.eventId), mission);
    assert.equal(mission.travelTimerRemaining, TEST_MISSION_TIMER_SECONDS);
    assert.equal(tickResult.markerRevisionChanged, false);
    assert.equal(tickResult.missedEventDelta, 0);
    assert.equal(tickResult.phaseUpdates.length, 0);
  });

  it("advances travel missions and returns phase updates while Active", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const mission = createTravelMission(activeEvent, ["hero-1"]);

    runtime.travelMissionsByEventId.set(mission.eventId, mission);

    const tickResult = tickShiftRuntime(runtime, scenarios, TEST_MISSION_TIMER_SECONDS);
    const updatedMission = runtime.travelMissionsByEventId.get(mission.eventId);

    assert.equal(updatedMission?.phase, "Resolving");
    assert.equal(tickResult.markerRevisionChanged, true);
    assert.deepEqual(tickResult.phaseUpdates.map((update) => update.phaseChange), [
      {
        eventId: mission.eventId,
        from: "Traveling",
        to: "Resolving"
      }
    ]);
  });

  it("records missed event metrics when active events expire", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];

    activeEvent.expirationTimerRemaining = 1;

    const tickResult = tickShiftRuntime(runtime, scenarios, 2);

    assert.equal(tickResult.missedEventDelta, 1);
    assert.equal(tickResult.missedEventCount, 1);
    assert.equal(runtime.shiftMetrics.misses, 1);
    assert.equal(runtime.eventSpawnState.activeEvents.includes(activeEvent), false);
  });

  it("stops runtime ticking when the shift timer reaches zero", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const mission = createTravelMission(activeEvent, ["hero-1"]);

    activeEvent.expirationTimerRemaining = 1;
    runtime.shiftTimerRemaining = 1;
    runtime.travelMissionsByEventId.set(mission.eventId, mission);

    const tickResult = tickShiftRuntime(runtime, scenarios, 2);

    assert.equal(tickResult.shouldOpenEndOfShift, true);
    assert.equal(tickResult.missedEventDelta, 0);
    assert.equal(activeEvent.expirationTimerRemaining, 1);
    assert.equal(runtime.travelMissionsByEventId.get(mission.eventId), mission);
    assert.equal(mission.travelTimerRemaining, TEST_MISSION_TIMER_SECONDS);
    assert.equal(runtime.shiftTimerRemaining, 0);
  });

  it("keeps event expiration bounded by the temporary tuning constant", () => {
    const runtime = createShiftRuntime(scenarios);

    assert.equal(runtime.eventSpawnState.activeEvents[0].expirationTimerRemaining, EVENT_EXPIRATION_SECONDS);
  });

  it("dispatches an active event into a travel mission", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const previousEventRevision = runtime.eventSpawnState.revision;
    const previousTravelRevision = runtime.travelMarkerRevision;

    const result = dispatchRuntimeEvent(runtime, activeEvent.id, ["hero-1", "hero-2"]);

    assert.equal(result.ok, true);

    if (!result.ok) {
      return;
    }

    assert.deepEqual(result.dispatchedHeroIds, ["hero-1", "hero-2"]);
    assert.equal(result.mission.eventId, activeEvent.id);
    assert.deepEqual(result.mission.heroIds, ["hero-1", "hero-2"]);
    assert.equal(result.mission.phase, "Traveling");
    assert.equal(runtime.travelMissionsByEventId.get(activeEvent.id), result.mission);
    assert.equal(runtime.eventSpawnState.activeEvents.some((event) => event.id === activeEvent.id), false);
    assert.equal(runtime.eventSpawnState.revision, previousEventRevision + 1);
    assert.equal(runtime.travelMarkerRevision, previousTravelRevision + 1);
  });

  it("refuses dispatch without assigned heroes or a matching event", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const previousEventSpawnState = runtime.eventSpawnState;

    assert.deepEqual(dispatchRuntimeEvent(runtime, activeEvent.id, []), {
      ok: false,
      reason: "no-heroes"
    });
    assert.deepEqual(dispatchRuntimeEvent(runtime, "missing-event", ["hero-1"]), {
      ok: false,
      reason: "event-not-found"
    });
    assert.equal(runtime.eventSpawnState, previousEventSpawnState);
    assert.equal(runtime.travelMissionsByEventId.size, 0);
    assert.equal(runtime.travelMarkerRevision, 0);
  });

  it("computes and caches mission result payloads without Phaser", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const dispatchResult = dispatchRuntimeEvent(runtime, activeEvent.id, heroes.map((hero) => hero.id));

    assert.equal(dispatchResult.ok, true);

    if (!dispatchResult.ok) {
      return;
    }

    runtime.heroXp = new Map(heroes.map((hero) => [hero.id, 0]));
    runtime.heroLevels = new Map(heroes.map((hero) => [hero.id, 1]));

    const payload = getOrCreateMissionResultPayload(runtime, dispatchResult.mission, scenarios[0], heroes);
    const cachedPayload = getOrCreateMissionResultPayload(runtime, dispatchResult.mission, scenarios[0], heroes);

    assert.equal(cachedPayload, payload);
    assert.equal(payload.result.outcome, "success");
    assert.equal(payload.xpAward.totalXpGained, 626);
    assert.equal(payload.bondProgress.totalBondPointsGained, 1);
    assert.equal(runtime.heroXp.get("hero-1"), 0);
    assert.equal(runtime.bondStates.size, 0);
  });

  it("applies successful mission result payloads on dismissal", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const dispatchResult = dispatchRuntimeEvent(runtime, activeEvent.id, heroes.map((hero) => hero.id));

    assert.equal(dispatchResult.ok, true);

    if (!dispatchResult.ok) {
      return;
    }

    const outcomeReadyMission = {
      ...dispatchResult.mission,
      phase: "OutcomeReady" as const,
      travelTimerRemaining: 0,
      resolutionTimerRemaining: 0
    };

    runtime.travelMissionsByEventId.set(outcomeReadyMission.eventId, outcomeReadyMission);
    runtime.heroXp = new Map(heroes.map((hero) => [hero.id, 0]));
    runtime.heroLevels = new Map(heroes.map((hero) => [hero.id, 1]));

    const payload = getOrCreateMissionResultPayload(runtime, outcomeReadyMission, scenarios[0], heroes);
    const previousTravelRevision = runtime.travelMarkerRevision;
    const dismissResult = dismissRuntimeMissionResult(runtime, outcomeReadyMission.eventId, payload);

    assert.equal(dismissResult.ok, true);

    if (!dismissResult.ok) {
      return;
    }

    assert.deepEqual(dismissResult.xpAwardHeroIds, ["hero-1", "hero-2"]);
    assert.equal(runtime.heroXp.get("hero-1"), 313);
    assert.equal(runtime.heroXp.get("hero-2"), 313);
    assert.equal(runtime.bondStates.size, 1);
    assert.equal(runtime.shiftMetrics.successes, 1);
    assert.equal(runtime.shiftMetrics.xpGained, 626);
    assert.equal(runtime.shiftMetrics.bondProgressGained, 1);
    assert.equal(runtime.travelMissionsByEventId.get(outcomeReadyMission.eventId)?.phase, "Returning");
    assert.equal(runtime.missionResultPayloadsByEventId.has(outcomeReadyMission.eventId), false);
    assert.equal(runtime.travelMarkerRevision, previousTravelRevision + 1);
    assert.deepEqual(dismissResult.returnUpdate.phaseChange, {
      eventId: outcomeReadyMission.eventId,
      from: "OutcomeReady",
      to: "Returning"
    });
  });

  it("applies failed mission result payloads on dismissal", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const dispatchResult = dispatchRuntimeEvent(runtime, activeEvent.id, heroes.map((hero) => hero.id));

    assert.equal(dispatchResult.ok, true);

    if (!dispatchResult.ok) {
      return;
    }

    const outcomeReadyMission = {
      ...dispatchResult.mission,
      phase: "OutcomeReady" as const,
      travelTimerRemaining: 0,
      resolutionTimerRemaining: 0
    };
    const successPayload = getOrCreateMissionResultPayload(runtime, outcomeReadyMission, scenarios[0], heroes);
    const failurePayload: MissionResultPayload = {
      ...successPayload,
      result: {
        ...successPayload.result,
        outcome: "failure"
      },
      xpAward: {
        xpByHero: new Map(runtime.heroXp),
        awards: [],
        totalXpGained: 0
      },
      bondProgress: {
        bonds: runtime.bondStates,
        awards: [],
        totalBondPointsGained: 0
      }
    };

    runtime.travelMissionsByEventId.set(outcomeReadyMission.eventId, outcomeReadyMission);
    runtime.missionResultPayloadsByEventId.set(outcomeReadyMission.eventId, failurePayload);

    const dismissResult = dismissRuntimeMissionResult(runtime, outcomeReadyMission.eventId, failurePayload);

    assert.equal(dismissResult.ok, true);

    if (!dismissResult.ok) {
      return;
    }

    assert.deepEqual(dismissResult.xpAwardHeroIds, []);
    assert.equal(runtime.shiftMetrics.failures, 1);
    assert.equal(runtime.shiftMetrics.totalInjuries, 2);
    assert.equal(runtime.heroInjuries.get("hero-1"), 1);
    assert.equal(runtime.heroInjuries.get("hero-2"), 1);
    assert.deepEqual(
      dismissResult.injuryApplications.map((application) => application.nextState),
      ["Injured", "Injured"]
    );
    assert.equal(runtime.travelMissionsByEventId.get(outcomeReadyMission.eventId)?.phase, "Returning");
    assert.equal(runtime.missionResultPayloadsByEventId.has(outcomeReadyMission.eventId), false);
  });

  it("refuses to dismiss a result when the mission is not outcome-ready", () => {
    const runtime = createShiftRuntime(scenarios);
    const activeEvent = runtime.eventSpawnState.activeEvents[0];
    const dispatchResult = dispatchRuntimeEvent(runtime, activeEvent.id, heroes.map((hero) => hero.id));

    assert.equal(dispatchResult.ok, true);

    if (!dispatchResult.ok) {
      return;
    }

    const payload = getOrCreateMissionResultPayload(runtime, dispatchResult.mission, scenarios[0], heroes);

    assert.deepEqual(dismissRuntimeMissionResult(runtime, dispatchResult.mission.eventId, payload), {
      ok: false,
      reason: "mission-not-ready"
    });
  });

  it("applies a selected level-up to runtime progression", () => {
    const runtime = createShiftRuntime(scenarios);

    runtime.heroXp = new Map([["hero-1", getTotalXpToLevel(2)]]);
    runtime.heroLevels = new Map([["hero-1", 1]]);
    runtime.heroSkillSets = new Map([["hero-1", skillSet(5)]]);

    const result = applyRuntimeHeroLevelUp(runtime, "hero-1", "combat");

    assert.equal(result.ok, true);

    if (!result.ok) {
      return;
    }

    assert.equal(runtime.heroLevels.get("hero-1"), 2);
    assert.equal(runtime.heroSkillSets.get("hero-1")?.combat, 6);
    assert.equal(result.nextLevel, 2);
    assert.equal(result.nextSkills.combat, 6);
  });

  it("does not mutate runtime progression when a level-up is invalid", () => {
    const runtime = createShiftRuntime(scenarios);

    runtime.heroXp = new Map([["hero-1", getTotalXpToLevel(2)]]);
    runtime.heroLevels = new Map([["hero-1", 1]]);
    runtime.heroSkillSets = new Map([["hero-1", { ...skillSet(5), combat: SKILL_VALUE_MAX }]]);

    const previousLevels = runtime.heroLevels;
    const previousSkillSets = runtime.heroSkillSets;
    const result = applyRuntimeHeroLevelUp(runtime, "hero-1", "combat");

    assert.equal(result.ok, false);
    assert.equal(runtime.heroLevels, previousLevels);
    assert.equal(runtime.heroSkillSets, previousSkillSets);
  });

  it("transitions hero state through the runtime boundary", () => {
    const runtime = createShiftRuntime(scenarios);

    runtime.heroStates = new Map([["hero-1", "Ready"]]);

    const result = transitionRuntimeHeroState(runtime, "hero-1", "Traveling");

    assert.equal(result.ok, true);
    assert.equal(runtime.heroStates.get("hero-1"), "Traveling");
  });

  it("does not mutate hero state when a runtime transition is invalid", () => {
    const runtime = createShiftRuntime(scenarios);

    runtime.heroStates = new Map([["hero-1", "Ready"]]);

    const result = transitionRuntimeHeroState(runtime, "hero-1", "Resolving");

    assert.equal(result.ok, false);
    assert.equal(runtime.heroStates.get("hero-1"), "Ready");
  });
});
