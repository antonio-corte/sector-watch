import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculatePassiveBonus,
  calculateTagBonusPassive,
  DEFAULT_PASSIVE_TAG_BONUS
} from "../src/systems/passiveBonusCalculator.ts";
import { calculateSuccess } from "../src/systems/successCalculator.ts";

describe("passive bonus calculator", () => {
  it("triggers when event tags intersect hero passive tags", () => {
    const result = calculatePassiveBonus({
      eventTags: ["fire", "crowd", "panic"],
      passiveTags: ["panic", "stealth"]
    });

    assert.equal(result.triggered, true);
    assert.deepEqual(result.matchingTags, ["panic"]);
    assert.equal(result.bonus, DEFAULT_PASSIVE_TAG_BONUS);
  });

  it("does not trigger when event tags do not intersect hero passive tags", () => {
    const result = calculatePassiveBonus({
      eventTags: ["fire", "crowd"],
      passiveTags: ["tech", "stealth"]
    });

    assert.equal(result.triggered, false);
    assert.deepEqual(result.matchingTags, []);
    assert.equal(result.bonus, 0);
  });

  it("uses the configured bonus amount without custom passive logic", () => {
    const result = calculatePassiveBonus({
      eventTags: ["tech"],
      passiveTags: ["tech"],
      bonusAmount: 0.08
    });

    assert.equal(result.bonus, 0.08);
  });

  it("reads passive tags from tag_bonus passives", () => {
    const result = calculateTagBonusPassive(
      {
        type: "tag_bonus",
        tags: ["medical", "rescue"]
      },
      ["rescue", "fire"]
    );

    assert.equal(result.triggered, true);
    assert.deepEqual(result.matchingTags, ["rescue"]);
  });

  it("can provide the passive bonus used by the success calculator", () => {
    const passive = calculatePassiveBonus({
      eventTags: ["rescue"],
      passiveTags: ["rescue"]
    });
    const success = calculateSuccess({
      teamSkillTotals: {
        combat: 5,
        intellect: 5,
        vigor: 5,
        charm: 5,
        mobility: 5
      },
      requiredSkills: {
        combat: 10,
        intellect: 10,
        vigor: 10,
        charm: 10,
        mobility: 10
      },
      passiveBonus: passive.bonus,
      bondBonus: 0
    });

    assert.equal(success.baseScore, 0.5);
    assert.equal(success.passiveBonus, DEFAULT_PASSIVE_TAG_BONUS);
    assert.equal(success.finalScore, 0.55);
  });
});
