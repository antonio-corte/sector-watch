import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { aggregateAssignedTeamSkills } from "../src/ui/teamSkills.ts";
import type { SkillSet } from "../src/types/content.ts";

const skillSet = (overrides: Partial<SkillSet> = {}): SkillSet => ({
  charm: 0,
  combat: 0,
  intellect: 0,
  mobility: 0,
  vigor: 0,
  ...overrides
});

describe("aggregateAssignedTeamSkills (T39)", () => {
  it("returns raw uncapped totals when sum exceeds the radar display max", () => {
    // Four heroes contributing combat values that total 14 — the lossy pre-T39
    // implementation would have clamped this to 10 inside the accumulation
    // loop, masking the true team strength from any non-radar consumer.
    const skills: Record<string, SkillSet> = {
      "hero-1": skillSet({ combat: 5 }),
      "hero-2": skillSet({ combat: 4 }),
      "hero-3": skillSet({ combat: 3 }),
      "hero-4": skillSet({ combat: 2 })
    };

    const totals = aggregateAssignedTeamSkills(Object.keys(skills), (id) => skills[id]);

    assert.equal(totals.combat, 14, "combat should aggregate raw, not clamp at SKILL_VALUE_MAX");
    assert.equal(totals.charm, 0);
    assert.equal(totals.intellect, 0);
    assert.equal(totals.mobility, 0);
    assert.equal(totals.vigor, 0);
  });

  it("returns zeroed totals for an empty assigned set", () => {
    const totals = aggregateAssignedTeamSkills([], () => {
      throw new Error("getEffectiveHeroSkills must not be called when no heroes assigned");
    });

    assert.deepEqual(totals, skillSet());
  });

  it("sums every skill axis, not only combat", () => {
    const skills: Record<string, SkillSet> = {
      "hero-1": skillSet({ charm: 3, combat: 2, intellect: 4, mobility: 1, vigor: 5 }),
      "hero-2": skillSet({ charm: 2, combat: 7, intellect: 1, mobility: 6, vigor: 3 })
    };

    const totals = aggregateAssignedTeamSkills(Object.keys(skills), (id) => skills[id]);

    assert.deepEqual(totals, {
      charm: 5,
      combat: 9,
      intellect: 5,
      mobility: 7,
      vigor: 8
    });
  });

  it("accepts a Set<string> as the assigned-id collection", () => {
    // The panel internally tracks assignedHeroIds as a Set; the aggregator
    // accepts any Iterable<string> so it doesn't lock callers into one shape.
    const ids = new Set(["hero-1", "hero-2"]);
    const skills: Record<string, SkillSet> = {
      "hero-1": skillSet({ combat: 6 }),
      "hero-2": skillSet({ combat: 6 })
    };

    const totals = aggregateAssignedTeamSkills(ids, (id) => skills[id]);

    assert.equal(totals.combat, 12);
  });
});
