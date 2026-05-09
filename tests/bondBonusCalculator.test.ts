import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateBondBonus,
  getHeroPairs
} from "../src/systems/bondBonusCalculator.ts";
import { createBondStore } from "../src/systems/bondStore.ts";
import { calculateSuccess } from "../src/systems/successCalculator.ts";
import type { BondState, SkillSet } from "../src/types/content.ts";

const bond = (heroAId: string, heroBId: string, level: BondState["level"]): BondState => ({
  heroAId,
  heroBId,
  points: 0,
  level
});

const skillSet = (value: number): SkillSet => ({
  combat: value,
  intellect: value,
  vigor: value,
  charm: value,
  mobility: value
});

describe("bond bonus calculator", () => {
  it("identifies all pairs in a dispatched team", () => {
    assert.deepEqual(getHeroPairs(["hero1", "hero2", "hero3"]), [
      ["hero1", "hero2"],
      ["hero1", "hero3"],
      ["hero2", "hero3"]
    ]);
  });

  it("returns 0% when no bond exists for a team pair", () => {
    const result = calculateBondBonus(["hero1", "hero2"], createBondStore([]));

    assert.equal(result.highestBondLevel, 0);
    assert.equal(result.bonus, 0);
    assert.equal(result.contributingPair, undefined);
  });

  it("maps bond levels to the locked bonus values", () => {
    assert.equal(calculateBondBonus(["hero1", "hero2"], createBondStore([bond("hero1", "hero2", 1)])).bonus, 0.05);
    assert.equal(calculateBondBonus(["hero1", "hero2"], createBondStore([bond("hero1", "hero2", 2)])).bonus, 0.1);
    assert.equal(calculateBondBonus(["hero1", "hero2"], createBondStore([bond("hero1", "hero2", 3)])).bonus, 0.15);
  });

  it("matches bonds regardless of stored hero order", () => {
    const result = calculateBondBonus(["hero1", "hero2"], createBondStore([bond("hero2", "hero1", 2)]));

    assert.equal(result.highestBondLevel, 2);
    assert.equal(result.bonus, 0.1);
  });

  it("uses only the highest bonded pair when multiple pairs exist", () => {
    const result = calculateBondBonus(
      ["hero1", "hero2", "hero3"],
      createBondStore([
        bond("hero1", "hero2", 1),
        bond("hero1", "hero3", 3),
        bond("hero2", "hero3", 2)
      ])
    );

    assert.equal(result.highestBondLevel, 3);
    assert.equal(result.bonus, 0.15);
    assert.deepEqual(result.contributingPair, ["hero1", "hero3"]);
  });

  it("does not stack multiple bonded pairs", () => {
    const result = calculateBondBonus(
      ["hero1", "hero2", "hero3"],
      createBondStore([
        bond("hero1", "hero2", 1),
        bond("hero1", "hero3", 1),
        bond("hero2", "hero3", 1)
      ])
    );

    assert.equal(result.highestBondLevel, 1);
    assert.equal(result.bonus, 0.05);
  });

  it("can provide the bond bonus used by the success calculator", () => {
    const bondBonus = calculateBondBonus(["hero1", "hero2"], createBondStore([bond("hero1", "hero2", 2)]));
    const success = calculateSuccess({
      teamSkillTotals: skillSet(5),
      requiredSkills: skillSet(10),
      passiveBonus: 0,
      bondBonus: bondBonus.bonus
    });

    assert.equal(success.baseScore, 0.25);
    assert.equal(success.bondBonus, 0.1);
    assert.equal(success.finalScore, 0.35);
  });
});
