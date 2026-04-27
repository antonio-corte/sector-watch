import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyHeroLevelUp,
  canIncreaseSkill,
  getEligibleLevelUps,
  getPendingLevelUps,
  MAX_SKILL_VALUE
} from "../src/systems/levelUpSystem.ts";
import {
  createHeroLevelMap,
  createHeroXpMap,
  getTotalXpToLevel,
  MAX_HERO_LEVEL
} from "../src/systems/xpSystem.ts";
import type { SkillSet } from "../src/types/content.ts";

const skills = (value: number): SkillSet => ({
  combat: value,
  intellect: value,
  vigor: value,
  charm: value,
  mobility: value
});

describe("level-up system", () => {
  it("detects pending level-ups from the locked XP curve", () => {
    assert.equal(getPendingLevelUps(getTotalXpToLevel(2) - 1, 1), 0);
    assert.equal(getPendingLevelUps(getTotalXpToLevel(2), 1), 1);
    assert.equal(getPendingLevelUps(getTotalXpToLevel(4), 1), 3);
  });

  it("does not report pending level-ups past Level 12", () => {
    assert.equal(getPendingLevelUps(getTotalXpToLevel(MAX_HERO_LEVEL) + 1000, MAX_HERO_LEVEL), 0);
  });

  it("finds eligible heroes after shift XP is applied", () => {
    const heroXp = createHeroXpMap(["hero1", "hero2"]);
    const heroLevels = createHeroLevelMap(["hero1", "hero2"]);

    heroXp.set("hero1", getTotalXpToLevel(2));

    assert.deepEqual(getEligibleLevelUps(["hero1", "hero2"], heroXp, heroLevels), [
      {
        heroId: "hero1",
        currentLevel: 1,
        pendingLevelUps: 1
      }
    ]);
  });

  it("applies one selected skill increase and one level", () => {
    const heroXp = createHeroXpMap(["hero1"]);
    const heroLevels = createHeroLevelMap(["hero1"]);
    const heroSkillSets = new Map([["hero1", skills(5)]]);

    heroXp.set("hero1", getTotalXpToLevel(2));

    const result = applyHeroLevelUp(heroLevels, heroSkillSets, heroXp, "hero1", "combat");

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.nextLevel, 2);
      assert.equal(result.nextSkills.combat, 6);
      assert.equal(result.nextSkills.intellect, 5);
    }
  });

  it("prevents skills from exceeding 10", () => {
    const skillSet = {
      ...skills(5),
      combat: MAX_SKILL_VALUE
    };

    assert.equal(canIncreaseSkill(skillSet, "combat"), false);
    assert.equal(canIncreaseSkill(skillSet, "charm"), true);
  });

  it("rejects a level-up choice for a capped skill", () => {
    const heroXp = createHeroXpMap(["hero1"]);
    const heroLevels = createHeroLevelMap(["hero1"]);
    const heroSkillSets = new Map([["hero1", { ...skills(5), combat: 10 }]]);

    heroXp.set("hero1", getTotalXpToLevel(2));

    const result = applyHeroLevelUp(heroLevels, heroSkillSets, heroXp, "hero1", "combat");

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.reason, "Skill is already at the cap.");
    }
  });
});
