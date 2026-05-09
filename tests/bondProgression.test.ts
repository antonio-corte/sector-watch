import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  awardSharedMissionBondProgress,
  createInitialBondStates,
  deriveBondLevel
} from "../src/systems/bondProgression.ts";
import { bondStoreToArray, createBondStore } from "../src/systems/bondStore.ts";
import type { BondState } from "../src/types/content.ts";

const bond = (heroAId: string, heroBId: string, points: number): BondState => ({
  heroAId,
  heroBId,
  points,
  level: deriveBondLevel(points)
});

describe("bond progression", () => {
  it("creates initial level 0 bonds for every hero pair", () => {
    const bonds = createInitialBondStates(["hero1", "hero2", "hero3"]);

    assert.deepEqual(bonds, [
      {
        heroAId: "hero1",
        heroBId: "hero2",
        points: 0,
        level: 0
      },
      {
        heroAId: "hero1",
        heroBId: "hero3",
        points: 0,
        level: 0
      },
      {
        heroAId: "hero2",
        heroBId: "hero3",
        points: 0,
        level: 0
      }
    ]);
  });

  it("derives bond levels from the locked thresholds", () => {
    assert.equal(deriveBondLevel(0), 0);
    assert.equal(deriveBondLevel(2), 0);
    assert.equal(deriveBondLevel(3), 1);
    assert.equal(deriveBondLevel(8), 1);
    assert.equal(deriveBondLevel(9), 2);
    assert.equal(deriveBondLevel(17), 2);
    assert.equal(deriveBondLevel(18), 3);
  });

  it("awards one bond point to every pair in a successful shared mission", () => {
    const result = awardSharedMissionBondProgress(
      createBondStore(createInitialBondStates(["hero1", "hero2", "hero3"])),
      ["hero1", "hero2", "hero3"],
      "success"
    );

    assert.equal(result.totalBondPointsGained, 3);
    assert.deepEqual(
      result.awards.map((award) => [award.heroAId, award.heroBId, award.pointsGained, award.totalPoints]),
      [
        ["hero1", "hero2", 1, 1],
        ["hero1", "hero3", 1, 1],
        ["hero2", "hero3", 1, 1]
      ]
    );
  });

  it("does not award bond progress on failure", () => {
    const initialBonds = createBondStore([bond("hero1", "hero2", 2)]);
    const result = awardSharedMissionBondProgress(initialBonds, ["hero1", "hero2"], "failure");

    assert.deepEqual(bondStoreToArray(result.bonds), bondStoreToArray(initialBonds));
    assert.deepEqual(result.awards, []);
    assert.equal(result.totalBondPointsGained, 0);
  });

  it("does not award bond progress to a solo success", () => {
    const result = awardSharedMissionBondProgress(createBondStore(createInitialBondStates(["hero1", "hero2"])), ["hero1"], "success");

    assert.deepEqual(result.awards, []);
    assert.equal(result.totalBondPointsGained, 0);
  });

  it("updates levels when bond points cross thresholds", () => {
    const result = awardSharedMissionBondProgress(createBondStore([bond("hero1", "hero2", 2)]), ["hero1", "hero2"], "success");

    assert.deepEqual(result.awards, [
      {
        heroAId: "hero1",
        heroBId: "hero2",
        pointsGained: 1,
        totalPoints: 3,
        level: 1
      }
    ]);
    assert.equal(bondStoreToArray(result.bonds)[0].level, 1);
  });
});
