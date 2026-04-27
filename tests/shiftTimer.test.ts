import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_SHIFT_DURATION_SECONDS,
  formatShiftTimer,
  TEST_SHIFT_DURATION_SECONDS,
  updateShiftTimerRemaining
} from "../src/systems/shiftTimer.ts";

describe("shift timer", () => {
  it("uses the temporary 3 minute shift duration for testing", () => {
    assert.equal(TEST_SHIFT_DURATION_SECONDS, 3 * 60);
    assert.equal(DEFAULT_SHIFT_DURATION_SECONDS, TEST_SHIFT_DURATION_SECONDS);
    assert.equal(formatShiftTimer(DEFAULT_SHIFT_DURATION_SECONDS), "3:00");
  });

  it("ticks only in Active mode", () => {
    assert.equal(updateShiftTimerRemaining(10, 3, "Active"), 7);
    assert.equal(updateShiftTimerRemaining(10, 3, "Inspection"), 10);
  });

  it("does not tick below zero", () => {
    assert.equal(updateShiftTimerRemaining(2, 3, "Active"), 0);
  });
});
