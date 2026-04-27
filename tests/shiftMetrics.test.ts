import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createShiftMetrics,
  recordMissedEvents,
  recordMissionMetric
} from "../src/systems/shiftMetrics.ts";

describe("shift metrics", () => {
  it("starts each shift with zeroed metrics", () => {
    assert.deepEqual(createShiftMetrics(), {
      successes: 0,
      failures: 0,
      misses: 0,
      totalInjuries: 0,
      xpGained: 0,
      bondProgressGained: 0
    });
  });

  it("records successful mission metrics", () => {
    const metrics = recordMissionMetric(createShiftMetrics(), {
      outcome: "success",
      xpGained: 20,
      bondProgressGained: 1
    });

    assert.deepEqual(metrics, {
      successes: 1,
      failures: 0,
      misses: 0,
      totalInjuries: 0,
      xpGained: 20,
      bondProgressGained: 1
    });
  });

  it("records failed mission metrics and injuries", () => {
    const metrics = recordMissionMetric(createShiftMetrics(), {
      outcome: "failure",
      injuriesApplied: 2
    });

    assert.deepEqual(metrics, {
      successes: 0,
      failures: 1,
      misses: 0,
      totalInjuries: 2,
      xpGained: 0,
      bondProgressGained: 0
    });
  });

  it("records missed events without changing resolved mission counts", () => {
    const metrics = recordMissedEvents(createShiftMetrics(), 2);

    assert.equal(metrics.successes, 0);
    assert.equal(metrics.failures, 0);
    assert.equal(metrics.misses, 2);
  });

  it("clamps negative metric deltas to zero", () => {
    const metrics = recordMissedEvents(
      recordMissionMetric(createShiftMetrics(), {
        outcome: "success",
        xpGained: -10,
        bondProgressGained: -1,
        injuriesApplied: -1
      }),
      -2
    );

    assert.deepEqual(metrics, {
      successes: 1,
      failures: 0,
      misses: 0,
      totalInjuries: 0,
      xpGained: 0,
      bondProgressGained: 0
    });
  });
});
