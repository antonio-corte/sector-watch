import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  awardMissionXp,
  calculateBaseXpPool,
  calculateXpProgressToNextLevel,
  calculateXpPerHero,
  createHeroLevelMap,
  createHeroXpMap,
  getHeroXp,
  getTotalXpToLevel,
  getXpToNextLevel,
  MAX_HERO_LEVEL
} from "../src/systems/xpSystem.ts";

describe("xp system", () => {
  it("creates a zeroed XP map for the roster", () => {
    const xpByHero = createHeroXpMap(["hero1", "hero2"]);

    assert.equal(getHeroXp(xpByHero, "hero1"), 0);
    assert.equal(getHeroXp(xpByHero, "hero2"), 0);
    assert.equal(getHeroXp(xpByHero, "unknown"), 0);
  });

  it("uses the locked slot-count XP pools", () => {
    assert.equal(calculateBaseXpPool(1), 625);
    assert.equal(calculateBaseXpPool(2), 1125);
    assert.equal(calculateBaseXpPool(3), 1625);
  });

  it("splits XP across participants with integer rounding up", () => {
    assert.equal(calculateXpPerHero(1, 1), 625);
    assert.equal(calculateXpPerHero(2, 2), 563);
    assert.equal(calculateXpPerHero(3, 3), 542);
    assert.equal(calculateXpPerHero(3, 0), 0);
  });

  it("uses the locked XP-to-next-level curve", () => {
    assert.equal(getXpToNextLevel(1), 1000);
    assert.equal(getXpToNextLevel(2), 1300);
    assert.equal(getTotalXpToLevel(12), 27500);
    assert.equal(getXpToNextLevel(MAX_HERO_LEVEL), 0);
  });

  it("calculates XP bar progress toward the next level", () => {
    assert.equal(calculateXpProgressToNextLevel(500, 1), 0.5);
    assert.equal(calculateXpProgressToNextLevel(1000 + 650, 2), 0.5);
    assert.equal(calculateXpProgressToNextLevel(0, MAX_HERO_LEVEL), 1);
  });

  it("awards locked slot-count XP to each participating hero on success", () => {
    const xpByHero = createHeroXpMap(["hero1", "hero2"]);
    const result = awardMissionXp(xpByHero, ["hero1", "hero2"], "success", 2);

    assert.equal(result.totalXpGained, 1126);
    assert.deepEqual(result.awards, [
      {
        heroId: "hero1",
        xpGained: 563,
        totalXp: 563
      },
      {
        heroId: "hero2",
        xpGained: 563,
        totalXp: 563
      }
    ]);
    assert.equal(getHeroXp(result.xpByHero, "hero1"), 563);
    assert.equal(getHeroXp(result.xpByHero, "hero2"), 563);
  });

  it("does not award XP on failure", () => {
    const xpByHero = createHeroXpMap(["hero1"]);
    const result = awardMissionXp(xpByHero, ["hero1"], "failure", 1);

    assert.equal(result.totalXpGained, 0);
    assert.deepEqual(result.awards, []);
    assert.equal(getHeroXp(result.xpByHero, "hero1"), 0);
  });

  it("awards a duplicated participant only once", () => {
    const xpByHero = createHeroXpMap(["hero1"]);
    const result = awardMissionXp(xpByHero, ["hero1", "hero1"], "success", 1);

    assert.equal(result.totalXpGained, 625);
    assert.equal(result.awards.length, 1);
    assert.equal(getHeroXp(result.xpByHero, "hero1"), 625);
  });

  it("does not accumulate more XP for Level 12 heroes", () => {
    const xpByHero = createHeroXpMap(["hero1", "hero2"]);
    const heroLevels = createHeroLevelMap(["hero1", "hero2"]);

    heroLevels.set("hero1", MAX_HERO_LEVEL);

    const result = awardMissionXp(xpByHero, ["hero1", "hero2"], "success", 2, heroLevels);

    assert.deepEqual(result.awards, [
      {
        heroId: "hero2",
        xpGained: 563,
        totalXp: 563
      }
    ]);
    assert.equal(getHeroXp(result.xpByHero, "hero1"), 0);
    assert.equal(getHeroXp(result.xpByHero, "hero2"), 563);
  });
});
