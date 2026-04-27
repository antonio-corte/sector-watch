import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateSuccess,
  clampSuccessScore,
  sumTeamSkills
} from "../src/systems/successCalculator.ts";
import type { SkillSet } from "../src/types/content.ts";

const skillSet = (
  combat: number,
  intellect: number,
  vigor: number,
  charm: number,
  mobility: number
): SkillSet => ({
  combat,
  intellect,
  vigor,
  charm,
  mobility
});

describe("success calculator", () => {
  it("sums team skills across dispatched heroes", () => {
    assert.deepEqual(
      sumTeamSkills([
        skillSet(1, 2, 3, 4, 5),
        skillSet(5, 4, 3, 2, 1)
      ]),
      skillSet(6, 6, 6, 6, 6)
    );
  });

  it("calculates one capped ratio per skill", () => {
    const result = calculateSuccess({
      teamSkillTotals: skillSet(5, 12, 3, 2, 8),
      requiredSkills: skillSet(10, 6, 6, 8, 8),
      passiveBonus: 0,
      bondBonus: 0
    });

    assert.deepEqual(result.skillRatios, {
      combat: 0.5,
      intellect: 1,
      vigor: 0.5,
      charm: 0.25,
      mobility: 1
    });
  });

  it("uses the average skill ratio as base score", () => {
    const result = calculateSuccess({
      teamSkillTotals: skillSet(5, 12, 3, 2, 8),
      requiredSkills: skillSet(10, 6, 6, 8, 8),
      passiveBonus: 0,
      bondBonus: 0
    });

    assert.equal(result.baseScore, 0.65);
  });

  it("adds passive and bond bonuses to the final score", () => {
    const result = calculateSuccess({
      teamSkillTotals: skillSet(5, 5, 5, 5, 5),
      requiredSkills: skillSet(10, 10, 10, 10, 10),
      passiveBonus: 0.05,
      bondBonus: 0.1
    });

    assert.equal(result.baseScore, 0.5);
    assert.equal(result.finalScore, 0.65);
  });

  it("clamps the final score between 5% and 95%", () => {
    assert.equal(clampSuccessScore(-1), 0.05);
    assert.equal(clampSuccessScore(0.5), 0.5);
    assert.equal(clampSuccessScore(2), 0.95);
  });

  it("clamps calculated final scores", () => {
    assert.equal(
      calculateSuccess({
        teamSkillTotals: skillSet(0, 0, 0, 0, 0),
        requiredSkills: skillSet(10, 10, 10, 10, 10),
        passiveBonus: 0,
        bondBonus: 0
      }).finalScore,
      0.05
    );
    assert.equal(
      calculateSuccess({
        teamSkillTotals: skillSet(20, 20, 20, 20, 20),
        requiredSkills: skillSet(10, 10, 10, 10, 10),
        passiveBonus: 0.05,
        bondBonus: 0.15
      }).finalScore,
      0.95
    );
  });
});
