import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatInjuryCount, formatLabel } from "../src/ui/format.ts";

describe("formatLabel (T43)", () => {
  it("capitalizes the first character", () => {
    assert.equal(formatLabel("near"), "Near");
    assert.equal(formatLabel("standard"), "Standard");
    assert.equal(formatLabel("far"), "Far");
  });

  it("returns an empty string unchanged", () => {
    assert.equal(formatLabel(""), "");
  });

  it("leaves single-character input handled correctly", () => {
    assert.equal(formatLabel("a"), "A");
  });

  it("does not lowercase the rest of the string", () => {
    assert.equal(formatLabel("HEAVY"), "HEAVY");
  });
});

describe("formatInjuryCount (T43)", () => {
  it("returns 'None' for zero injuries", () => {
    assert.equal(formatInjuryCount(0), "None");
  });

  it("returns the locked Injured copy for one injury", () => {
    assert.equal(formatInjuryCount(1), "Injured (-1 all skills)");
  });

  it("returns 'Down' for two injuries", () => {
    assert.equal(formatInjuryCount(2), "Down");
  });
});
