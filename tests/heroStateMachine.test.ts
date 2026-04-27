import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canTransitionHeroState,
  createReadyHeroStateMap,
  HERO_STATE_TRANSITIONS,
  isHeroStateAssignable,
  transitionHeroState
} from "../src/systems/heroStateMachine.ts";
import type { HeroState } from "../src/types/content.ts";

describe("hero state machine", () => {
  it("creates every hero in the Ready state", () => {
    assert.deepEqual([...createReadyHeroStateMap(["hero1", "hero2"]).entries()], [
      ["hero1", "Ready"],
      ["hero2", "Ready"]
    ]);
  });

  it("allows only Ready and Injured heroes to be assigned", () => {
    const assignableStates: HeroState[] = ["Ready", "Injured"];
    const unavailableStates: HeroState[] = ["Traveling", "Resolving", "Returning", "Resting", "Down"];

    assert.deepEqual(assignableStates.map(isHeroStateAssignable), [true, true]);
    assert.deepEqual(unavailableStates.map(isHeroStateAssignable), [false, false, false, false, false]);
  });

  it("allows the locked active mission progression", () => {
    const path: HeroState[] = ["Ready", "Traveling", "Resolving", "Returning", "Resting", "Ready"];

    for (let index = 0; index < path.length - 1; index += 1) {
      assert.equal(canTransitionHeroState(path[index], path[index + 1]), true);
    }
  });

  it("allows the locked failure recovery path", () => {
    assert.equal(canTransitionHeroState("Resolving", "Injured"), true);
    assert.equal(canTransitionHeroState("Resolving", "Down"), true);
    assert.equal(canTransitionHeroState("Injured", "Traveling"), true);
    assert.equal(canTransitionHeroState("Injured", "Ready"), true);
    assert.equal(canTransitionHeroState("Down", "Ready"), true);
  });

  it("rejects transitions outside the strict state machine", () => {
    assert.deepEqual(transitionHeroState("Ready", "Resolving"), {
      ok: false,
      reason: "Invalid hero state transition: Ready -> Resolving",
      state: "Ready"
    });
    assert.deepEqual(transitionHeroState("Traveling", "Ready"), {
      ok: false,
      reason: "Invalid hero state transition: Traveling -> Ready",
      state: "Traveling"
    });
  });

  it("keeps transition definitions limited to declared hero states", () => {
    const states = new Set<HeroState>(["Ready", "Traveling", "Resolving", "Returning", "Resting", "Injured", "Down"]);

    for (const [state, transitions] of Object.entries(HERO_STATE_TRANSITIONS) as [HeroState, readonly HeroState[]][]) {
      assert.equal(states.has(state), true);
      for (const transition of transitions) {
        assert.equal(states.has(transition), true);
      }
    }
  });
});
