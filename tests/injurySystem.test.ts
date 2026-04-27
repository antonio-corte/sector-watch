import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyFailureInjuries,
  applyFailureInjury,
  clearShiftInjuries,
  clearShiftInjuryState,
  createClearInjuryStateMap,
  getEffectiveSkillSet,
  getHeroInjuryCount,
  INJURY_SKILL_PENALTY
} from "../src/systems/injurySystem.ts";
import type { SkillSet } from "../src/types/content.ts";

const skills: SkillSet = {
  combat: 5,
  intellect: 4,
  vigor: 3,
  charm: 2,
  mobility: 1
};

describe("injury system", () => {
  it("starts each shift with clear injury counts", () => {
    const injuryCounts = createClearInjuryStateMap(["hero1", "hero2"]);

    assert.equal(getHeroInjuryCount(injuryCounts, "hero1"), 0);
    assert.equal(getHeroInjuryCount(injuryCounts, "hero2"), 0);
    assert.equal(getHeroInjuryCount(injuryCounts, "unknown"), 0);
  });

  it("applies the first failure as an Injured state", () => {
    assert.deepEqual(applyFailureInjury("hero1", 0), {
      heroId: "hero1",
      previousInjuryCount: 0,
      injuryCount: 1,
      nextState: "Injured"
    });
  });

  it("applies the second failure as a Down state", () => {
    assert.deepEqual(applyFailureInjury("hero1", 1), {
      heroId: "hero1",
      previousInjuryCount: 1,
      injuryCount: 2,
      nextState: "Down"
    });
  });

  it("applies failure injuries to every participating hero", () => {
    const result = applyFailureInjuries(createClearInjuryStateMap(["hero1", "hero2"]), ["hero1", "hero2"]);

    assert.equal(getHeroInjuryCount(result.injuryCounts, "hero1"), 1);
    assert.equal(getHeroInjuryCount(result.injuryCounts, "hero2"), 1);
    assert.deepEqual(result.applications.map((application) => application.nextState), ["Injured", "Injured"]);
  });

  it("applies the locked -1 all-skills injury penalty for the shift", () => {
    assert.equal(INJURY_SKILL_PENALTY, 1);
    assert.deepEqual(getEffectiveSkillSet(skills, 1), {
      combat: 4,
      intellect: 3,
      vigor: 2,
      charm: 1,
      mobility: 0
    });
  });

  it("clears injuries and down states at shift end", () => {
    assert.deepEqual([...clearShiftInjuries(["hero1", "hero2"]).values()], [0, 0]);
    assert.equal(clearShiftInjuryState("Injured"), "Ready");
    assert.equal(clearShiftInjuryState("Down"), "Ready");
    assert.equal(clearShiftInjuryState("Ready"), "Ready");
  });
});
