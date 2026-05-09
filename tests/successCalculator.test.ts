import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateSuccess,
  clampSuccessScore,
  sumTeamSkills
} from "../src/systems/successCalculator.ts";
import type { SkillSet } from "../src/types/content.ts";

const assertAlmostEqual = (actual: number, expected: number): void => {
  assert.ok(Math.abs(actual - expected) < 0.0000001, `expected ${actual} to be close to ${expected}`);
};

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

  it("calculates one capped coverage ratio per skill", () => {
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

  it("uses covered required graph area as base score", () => {
    const result = calculateSuccess({
      teamSkillTotals: skillSet(5, 12, 3, 2, 8),
      requiredSkills: skillSet(10, 6, 6, 8, 8),
      passiveBonus: 0,
      bondBonus: 0
    });

    assertAlmostEqual(result.baseScore, 110 / 288);
  });

  it("ignores excess team skill above an individual requirement", () => {
    const result = calculateSuccess({
      teamSkillTotals: skillSet(5, 5, 10, 5, 5),
      requiredSkills: skillSet(10, 10, 1, 10, 10),
      passiveBonus: 0,
      bondBonus: 0
    });

    assert.equal(result.skillRatios.vigor, 1);
    assertAlmostEqual(result.baseScore, 85 / 320);
  });

  it("adds passive and bond bonuses to the final score", () => {
    const result = calculateSuccess({
      teamSkillTotals: skillSet(5, 5, 5, 5, 5),
      requiredSkills: skillSet(10, 10, 10, 10, 10),
      passiveBonus: 0.05,
      bondBonus: 0.1
    });

    assert.equal(result.baseScore, 0.25);
    assert.equal(result.finalScore, 0.4);
  });

  it("clamps the final score between 0% and 100%", () => {
    assert.equal(clampSuccessScore(-1), 0);
    assert.equal(clampSuccessScore(0.5), 0.5);
    assert.equal(clampSuccessScore(2), 1);
  });

  it("clamps calculated final scores", () => {
    assert.equal(
      calculateSuccess({
        teamSkillTotals: skillSet(0, 0, 0, 0, 0),
        requiredSkills: skillSet(10, 10, 10, 10, 10),
        passiveBonus: 0,
        bondBonus: 0
      }).finalScore,
      0
    );
    assert.equal(
      calculateSuccess({
        teamSkillTotals: skillSet(20, 20, 20, 20, 20),
        requiredSkills: skillSet(10, 10, 10, 10, 10),
        passiveBonus: 0.05,
        bondBonus: 0.15
      }).finalScore,
      1
    );
  });

  it("T31 worked example — area-coverage base score for an asymmetric requirement", () => {
    // Pinned to docs/spec/02-gameplay-rules-spec-v1.md §8.3.3 and
    // docs/spec/01-locked-decisions-v1.md §14 (V2 amendment).
    //
    // Inputs:
    //   required = (combat=10, intellect=6,  vigor=6, charm=8, mobility=8)
    //   team     = (combat=5,  intellect=12, vigor=3, charm=2, mobility=8)
    //
    // Per §8.2: covered_i = min(team_i, required_i)
    //   covered  = (combat=5,  intellect=6,  vigor=3, charm=2, mobility=8)
    //
    // Adjacent-skill product sums (Combat→Intellect→Vigor→Charm→Mobility→Combat):
    //   required: 10·6 + 6·6 + 6·8 + 8·8 + 8·10 = 288
    //   covered:   5·6 + 6·3 + 3·2 + 2·8 + 8·5  = 110
    //
    // base_score = 110 / 288 ≈ 0.38194
    //
    // For comparison, the V1 averaged-ratio formula would yield 0.65 on the same
    // inputs — the area-coverage formula correctly scores the team lower
    // because two adjacent-axis triangles collapse around the under-covered axes.
    const result = calculateSuccess({
      teamSkillTotals: skillSet(5, 12, 3, 2, 8),
      requiredSkills: skillSet(10, 6, 6, 8, 8),
      passiveBonus: 0,
      bondBonus: 0
    });

    assertAlmostEqual(result.baseScore, 110 / 288);
    assert.deepEqual(result.skillRatios, {
      combat: 0.5,
      intellect: 1,
      vigor: 0.5,
      charm: 0.25,
      mobility: 1
    });
  });
});
