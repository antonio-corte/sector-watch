import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { calculateShiftGrade, SHIFT_GRADE_FORMULA } from "../src/systems/shiftGrade.ts";
import { createShiftMetrics, type ShiftMetrics } from "../src/systems/shiftMetrics.ts";

function metrics(overrides: Partial<ShiftMetrics>): ShiftMetrics {
  return {
    ...createShiftMetrics(),
    ...overrides
  };
}

describe("shift grade", () => {
  it("awards S only for a perfect success rate", () => {
    const result = calculateShiftGrade(metrics({
      successes: 6
    }));

    assert.equal(result.score, 100);
    assert.equal(result.grade, "S");
  });

  it("awards A for a non-perfect shift with no failures and at least one success", () => {
    const result = calculateShiftGrade(metrics({
      successes: 5,
      misses: 1
    }));

    assert.equal(result.score, 83);
    assert.equal(result.grade, "A");
  });

  it("awards D for an all-miss shift", () => {
    assert.deepEqual(calculateShiftGrade(metrics({ misses: 3 })), {
      grade: "D",
      score: 0
    });
  });

  it("uses success percentage for B/C/D once failures exist", () => {
    assert.equal(SHIFT_GRADE_FORMULA.thresholds.b, 70);
    assert.equal(SHIFT_GRADE_FORMULA.thresholds.c, 50);

    assert.deepEqual(calculateShiftGrade(metrics({ successes: 7, failures: 1, misses: 2 })), {
      grade: "B",
      score: 70
    });
    assert.deepEqual(calculateShiftGrade(metrics({ successes: 5, failures: 3, misses: 2 })), {
      grade: "C",
      score: 50
    });
    assert.deepEqual(calculateShiftGrade(metrics({ successes: 4, failures: 4, misses: 2 })), {
      grade: "D",
      score: 40
    });
  });

  it("ignores injuries, XP, and bond progress for the locked MVP grade", () => {
    const base = calculateShiftGrade(metrics({ successes: 7, failures: 1, misses: 2 }));
    const withOtherMetrics = calculateShiftGrade(metrics({
      successes: 7,
      failures: 1,
      misses: 2,
      totalInjuries: 6,
      xpGained: 9999,
      bondProgressGained: 12
    }));

    assert.deepEqual(withOtherMetrics, base);
  });

  it("awards D when no missions were completed, failed, or missed", () => {
    assert.deepEqual(calculateShiftGrade(metrics({})), {
      grade: "D",
      score: 0
    });
  });
});
