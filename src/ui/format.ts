import type { InjuryCount } from "../systems/injurySystem.ts";

/**
 * UI-side formatting helpers. Pure functions, no scene state — kept here so
 * `GameplayScene` doesn't grow into a string-format dumping ground (T43).
 *
 * Phaser-free so callers under `tests/` can import directly via `node:test`.
 */

/**
 * Capitalize the first character of `value`. Used for surfacing enum-like
 * strings (distance bands, duration bands) to users without the lowercase
 * source casing leaking through.
 */
export function formatLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Render an `InjuryCount` (0 | 1 | 2) as the player-facing dossier label.
 * Mirrors the locked injury-tier copy from Gameplay Rules §10.
 */
export function formatInjuryCount(injuryCount: InjuryCount): string {
  if (injuryCount === 0) {
    return "None";
  }

  return injuryCount === 1 ? "Injured (-1 all skills)" : "Down";
}
