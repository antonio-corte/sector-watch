import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createEventSpawnState } from "../src/systems/eventSpawnManager.ts";
import { createBondStore } from "../src/systems/bondStore.ts";
import { resolveMissionOutcome } from "../src/systems/missionResolution.ts";
import { createSeededRng } from "../src/systems/rng.ts";
import {
  TEST_MISSION_TIMER_SECONDS,
  createTravelMission,
  updateTravelMission
} from "../src/systems/travelTimer.ts";
import type { ActiveEvent } from "../src/systems/eventSpawnManager.ts";
import type { RuntimeHero, RuntimeScenario, SkillSet } from "../src/types/content.ts";

const skillSet = (value: number): SkillSet => ({
  combat: value,
  intellect: value,
  vigor: value,
  charm: value,
  mobility: value
});

const hero = (id: string): RuntimeHero => ({
  id,
  codename: id.toUpperCase(),
  skills: skillSet(5),
  passive: {
    type: "tag_bonus",
    tags: []
  }
});

const scenario = (index: number): RuntimeScenario => ({
  id: `scenario-${index}`,
  clueText: `Scenario ${index}`,
  slotCount: 1,
  tags: ["rescue"],
  distanceBand: "near",
  durationBand: "fast",
  requirements: skillSet(10)
});

const activeEvent: ActiveEvent = {
  id: "event-1",
  scenarioId: "scenario-1",
  clueText: "A seeded timer event.",
  slotCount: 1,
  distanceBand: "near",
  durationBand: "fast",
  tags: ["rescue"],
  expirationTimerRemaining: 30,
  visualSlot: 0
};

describe("seeded gameplay RNG", () => {
  it("replays the same RNG sequence for the same seed", () => {
    const first = createSeededRng("same-seed");
    const second = createSeededRng("same-seed");

    assert.deepEqual(
      [first.next(), first.next(), first.next()],
      [second.next(), second.next(), second.next()]
    );
  });

  it("produces identical outcomes, scenario order, and phase durations from the same seed", () => {
    const runShiftSlice = () => {
      const rng = createSeededRng("shift-seed");
      const scenarios = Array.from({ length: 6 }, (_, index) => scenario(index + 1));
      const spawnState = createEventSpawnState(scenarios, rng.next, 3);
      const traveling = createTravelMission(activeEvent, ["hero1"]);
      const resolving = updateTravelMission(traveling, TEST_MISSION_TIMER_SECONDS, "Active", rng.next);
      const result = resolveMissionOutcome(
        {
          scenario: scenario(1),
          heroes: [hero("hero1")],
          bonds: createBondStore([])
        },
        rng.next
      );

      return {
        outcome: result.outcome,
        outcomeRoll: result.outcomeRoll,
        resolutionTimerRemaining: resolving.resolutionTimerRemaining,
        scenarioOrder: spawnState.activeEvents.map((event) => event.scenarioId)
      };
    };

    assert.deepEqual(runShiftSlice(), runShiftSlice());
  });
});
