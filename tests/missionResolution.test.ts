import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createBondStore } from "../src/systems/bondStore.ts";
import { getEffectiveSkillSet } from "../src/systems/injurySystem.ts";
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

const bondStore = (bonds: BondState[] = []) => createBondStore(bonds);

describe("mission resolution", () => {
  it("uses final chance and RNG roll to produce success", () => {
    const result = resolveMissionOutcome(
      {
        scenario: scenario(),
        heroes: [hero("hero1", [])],
        bonds: bondStore()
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
        bonds: bondStore()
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
        bonds: bondStore([bond("hero1", "hero2", 2)])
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
        bonds: bondStore()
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
        bonds: bondStore()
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
        bonds: bondStore()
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
          bonds: bondStore()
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
          bonds: bondStore()
        },
        () => 2
      ).outcomeRoll,
      1
    );
  });
});

describe("mission resolution — injury penalty integration (T32)", () => {
  it("reflects the injury -1 penalty in team skill totals when participants are built via getEffectiveSkillSet", () => {
    // Acceptance criterion: dispatching an injured hero must invoke
    // resolveMissionOutcome with skill-1 totals. This pins the contract that
    // GameplayScene.openMissionResultPanel relies on.
    const baseSkills = skillSet(5);
    const injuredParticipant: RuntimeHero = {
      ...hero("hero-injured", []),
      skills: getEffectiveSkillSet(baseSkills, 1)
    };

    const result = resolveMissionOutcome(
      {
        scenario: scenario(skillSet(10)),
        heroes: [injuredParticipant],
        bonds: bondStore()
      },
      () => 0
    );

    // Effective skill = 5 - 1 = 4; aggregated team total for one participant
    // matches that effective value, not the raw 5.
    assert.deepEqual(result.skillComparison.team, skillSet(4));
  });

  it("does not reduce skills for a non-injured participant built via getEffectiveSkillSet", () => {
    // Sanity: composing getEffectiveSkillSet with injuryCount = 0 must be a
    // pass-through, so the helper is safe to apply unconditionally.
    const baseSkills = skillSet(7);
    const healthyParticipant: RuntimeHero = {
      ...hero("hero-healthy", []),
      skills: getEffectiveSkillSet(baseSkills, 0)
    };

    const result = resolveMissionOutcome(
      {
        scenario: scenario(skillSet(10)),
        heroes: [healthyParticipant],
        bonds: bondStore()
      },
      () => 0
    );

    assert.deepEqual(result.skillComparison.team, skillSet(7));
  });

  it("worked example — preview radar and resolution see the same effective skills for an injured hero", () => {
    // Mirrors the GameplayScene composition: getEffectiveSkillSet(getHeroSkillSet(id), getHeroInjuryCount(id))
    // is the SAME helper the inspection radar uses (GameplayScene.getAssignedTeamSkillTotals).
    // Therefore feeding the same composition into resolveMissionOutcome means
    // result.skillComparison.team must equal the per-axis sum the radar would display.
    const baseSkills: SkillSet = {
      combat: 6,
      intellect: 4,
      vigor: 8,
      charm: 3,
      mobility: 5
    };
    const expectedRadarTotals: SkillSet = getEffectiveSkillSet(baseSkills, 1);
    const participant: RuntimeHero = {
      ...hero("hero-x", []),
      skills: expectedRadarTotals
    };

    const result = resolveMissionOutcome(
      {
        scenario: scenario(skillSet(10)),
        heroes: [participant],
        bonds: bondStore()
      },
      () => 0
    );

    assert.deepEqual(result.skillComparison.team, expectedRadarTotals);
  });
});
