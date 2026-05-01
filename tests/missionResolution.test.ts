import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveMissionOutcome } from "../src/systems/missionResolution.ts";
import type { BondState, RuntimeHero, RuntimeScenario, SkillSet } from "../src/types/content.ts";

const skillSet = (value: number): SkillSet => ({
  combat: value,
  intellect: value,
  vigor: value,
  charm: value,
  mobility: value
});

const hero = (id: string, passiveTags: string[], skills = skillSet(5)): RuntimeHero => ({
  id,
  codename: id.toUpperCase(),
  skills,
  passive: {
    type: "tag_bonus",
    tags: passiveTags
  }
});

const scenario = (requirements = skillSet(10), tags = ["rescue"]): RuntimeScenario => ({
  id: "scenario-1",
  clueText: "A test emergency needs a clean result object.",
  slotCount: 2,
  tags,
  distanceBand: "near",
  durationBand: "fast",
  requirements
});

const bond = (heroAId: string, heroBId: string, level: BondState["level"]): BondState => ({
  heroAId,
  heroBId,
  points: 0,
  level
});

describe("mission resolution", () => {
  it("uses final chance and RNG roll to produce success", () => {
    const result = resolveMissionOutcome(
      {
        scenario: scenario(),
        heroes: [hero("hero1", [])],
        bonds: []
      },
      () => 0.25
    );

    assert.equal(result.finalChance, 0.25);
    assert.equal(result.outcomeRoll, 0.25);
    assert.equal(result.outcome, "success");
  });

  it("uses final chance and RNG roll to produce failure", () => {
    const result = resolveMissionOutcome(
      {
        scenario: scenario(),
        heroes: [hero("hero1", [])],
        bonds: []
      },
      () => 0.26
    );

    assert.equal(result.finalChance, 0.25);
    assert.equal(result.outcomeRoll, 0.26);
    assert.equal(result.outcome, "failure");
  });

  it("includes passive and bond contributions in final chance", () => {
    const result = resolveMissionOutcome(
      {
        scenario: scenario(),
        heroes: [hero("hero1", ["rescue"]), hero("hero2", [])],
        bonds: [bond("hero1", "hero2", 2)]
      },
      () => 0.64
    );

    assert.equal(result.baseScore, 1);
    assert.equal(result.passiveContribution.bonus, 0.05);
    assert.deepEqual(result.passiveContribution.triggeredHeroIds, ["hero1"]);
    assert.equal(result.bondContribution.bonus, 0.1);
    assert.equal(result.finalChance, 1);
    assert.equal(result.outcome, "success");
  });

  it("does not stack multiple matching passive triggers", () => {
    const result = resolveMissionOutcome(
      {
        scenario: scenario(skillSet(20), ["rescue"]),
        heroes: [hero("hero1", ["rescue"]), hero("hero2", ["rescue"])],
        bonds: []
      },
      () => 0
    );

    assert.deepEqual(result.passiveContribution.triggeredHeroIds, ["hero1", "hero2"]);
    assert.equal(result.passiveContribution.bonus, 0.05);
    assert.equal(result.finalChance, 0.3);
  });

  it("includes required and team skill graph data", () => {
    const result = resolveMissionOutcome(
      {
        scenario: scenario(skillSet(10)),
        heroes: [
          hero("hero1", [], {
            combat: 5,
            intellect: 10,
            vigor: 2,
            charm: 8,
            mobility: 4
          })
        ],
        bonds: []
      },
      () => 0
    );

    assert.deepEqual(result.skillComparison.required, skillSet(10));
    assert.deepEqual(result.skillComparison.team, {
      combat: 5,
      intellect: 10,
      vigor: 2,
      charm: 8,
      mobility: 4
    });
    assert.deepEqual(result.skillComparison.ratios, {
      combat: 0.5,
      intellect: 1,
      vigor: 0.2,
      charm: 0.8,
      mobility: 0.4
    });
  });

  it("includes scenario and participating heroes for UI rendering", () => {
    const result = resolveMissionOutcome(
      {
        scenario: scenario(),
        heroes: [hero("hero1", []), hero("hero2", [])],
        bonds: []
      },
      () => 0
    );

    assert.equal(result.scenarioId, "scenario-1");
    assert.deepEqual(result.participants, [
      {
        id: "hero1",
        codename: "HERO1"
      },
      {
        id: "hero2",
        codename: "HERO2"
      }
    ]);
  });

  it("clamps RNG rolls to the expected 0 to 1 range", () => {
    assert.equal(
      resolveMissionOutcome(
        {
          scenario: scenario(),
          heroes: [hero("hero1", [])],
          bonds: []
        },
        () => -1
      ).outcomeRoll,
      0
    );
    assert.equal(
      resolveMissionOutcome(
        {
          scenario: scenario(),
          heroes: [hero("hero1", [])],
          bonds: []
        },
        () => 2
      ).outcomeRoll,
      1
    );
  });
});
