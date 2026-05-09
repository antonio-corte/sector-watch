import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getHeroPortraitVariant,
  getRosterDisplayStateLabel,
  getRosterStatusColor,
  getRosterStatusTextColor
} from "../src/ui/rosterStatus.ts";

describe("getRosterDisplayStateLabel (T20.4)", () => {
  it("passes Pending through unchanged", () => {
    assert.equal(getRosterDisplayStateLabel("Pending", 0), "Pending");
    assert.equal(getRosterDisplayStateLabel("Pending", 1), "Pending");
    assert.equal(getRosterDisplayStateLabel("Pending", 2), "Pending");
  });

  it("overrides Ready→Injured at injury count 1", () => {
    assert.equal(getRosterDisplayStateLabel("Ready", 1), "Injured");
  });

  it("forces Down at injury count 2 regardless of source label", () => {
    assert.equal(getRosterDisplayStateLabel("Ready", 2), "Down");
    assert.equal(getRosterDisplayStateLabel("Traveling", 2), "Down");
    assert.equal(getRosterDisplayStateLabel("Resting", 2), "Down");
  });

  it("returns the source label when no injury override applies", () => {
    assert.equal(getRosterDisplayStateLabel("Ready", 0), "Ready");
    assert.equal(getRosterDisplayStateLabel("Traveling", 0), "Traveling");
    assert.equal(getRosterDisplayStateLabel("Resting", 1), "Resting");
  });
});

describe("getHeroPortraitVariant (T20.4)", () => {
  it("returns 'down' for Down state", () => {
    assert.equal(getHeroPortraitVariant("Down", 0), "down");
  });

  it("returns 'down' for any state with injury count >= 2", () => {
    assert.equal(getHeroPortraitVariant("Ready", 2), "down");
    assert.equal(getHeroPortraitVariant("Traveling", 2), "down");
  });

  it("returns 'injured' for Injured state without override", () => {
    assert.equal(getHeroPortraitVariant("Injured", 0), "injured");
  });

  it("returns 'injured' for any non-Down state with injury count 1", () => {
    assert.equal(getHeroPortraitVariant("Ready", 1), "injured");
    assert.equal(getHeroPortraitVariant("Resting", 1), "injured");
  });

  it("returns 'ready' for healthy non-Down states", () => {
    assert.equal(getHeroPortraitVariant("Ready", 0), "ready");
    assert.equal(getHeroPortraitVariant("Traveling", 0), "ready");
    assert.equal(getHeroPortraitVariant("Resting", 0), "ready");
  });
});

describe("getRosterStatusColor (T20.4)", () => {
  it("returns distinct V2Color status values per role", () => {
    const danger = getRosterStatusColor("Down");
    const resting = getRosterStatusColor("Resting");
    const ready = getRosterStatusColor("Ready");
    const pending = getRosterStatusColor("Pending");
    const mission = getRosterStatusColor("Traveling");

    // Roles should not collide.
    const seen = new Set([danger, resting, ready, pending, mission]);
    assert.equal(seen.size, 5);
  });

  it("groups Ready and Injured under the same status color", () => {
    assert.equal(getRosterStatusColor("Ready"), getRosterStatusColor("Injured"));
  });

  it("groups Pending and Resolving under the same status color", () => {
    assert.equal(getRosterStatusColor("Pending"), getRosterStatusColor("Resolving"));
  });
});

describe("getRosterStatusTextColor (T20.4)", () => {
  it("returns the inverse-text color for ready/injured/pending/resolving badges", () => {
    const inverse = getRosterStatusTextColor("Ready", "#fallback");
    assert.equal(getRosterStatusTextColor("Injured", "#fallback"), inverse);
    assert.equal(getRosterStatusTextColor("Pending", "#fallback"), inverse);
    assert.equal(getRosterStatusTextColor("Resolving", "#fallback"), inverse);
  });

  it("returns the primary-text color for down/resting/traveling/returning badges", () => {
    const primary = getRosterStatusTextColor("Down", "#fallback");
    assert.equal(getRosterStatusTextColor("Resting", "#fallback"), primary);
    assert.equal(getRosterStatusTextColor("Traveling", "#fallback"), primary);
    assert.equal(getRosterStatusTextColor("Returning", "#fallback"), primary);
  });

  it("falls back to the supplied color for unknown labels", () => {
    assert.equal(getRosterStatusTextColor("CompletelyMadeUpLabel", "#fallback"), "#fallback");
  });
});
