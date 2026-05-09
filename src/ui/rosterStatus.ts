import { type HeroPortraitVariant } from "../assets/asset-manifest.ts";
import { V2Color } from "./visualTheme.ts";

/**
 * Pure roster-status logic — extracted from `rosterView.ts` so unit tests
 * can import without dragging in Phaser at module load. Both the roster
 * module and the hero-detail panel data assembly in the scene reuse these
 * helpers.
 */

/**
 * Resolve the player-facing roster state label. Injuries override `Ready` →
 * `Injured`, and any state with 2+ injuries reads as `Down`. `Pending` (the
 * inspection-mode "assigned to a slot but not yet dispatched" pseudo-state)
 * passes through unchanged.
 */
export function getRosterDisplayStateLabel(label: string, injuryCount: number): string {
  if (label === "Pending") {
    return label;
  }

  if (label === "Ready" && injuryCount === 1) {
    return "Injured";
  }

  if (injuryCount >= 2) {
    return "Down";
  }

  return label;
}

/** Map a roster display label to its V2Color status value. */
export function getRosterStatusColor(label: string): number {
  if (label === "Down") {
    return V2Color.status.danger.value;
  }

  if (label === "Resting") {
    return V2Color.status.resting.value;
  }

  if (label === "Ready" || label === "Injured") {
    return V2Color.status.ready.value;
  }

  if (label === "Pending" || label === "Resolving") {
    return V2Color.status.pending.value;
  }

  return V2Color.status.mission.value;
}

/** Map a roster display label to its appropriate text-color hex. */
export function getRosterStatusTextColor(label: string, fallbackColor: string): string {
  if (label === "Down" || label === "Resting") {
    return V2Color.text.primary.hex;
  }

  if (label === "Ready" || label === "Injured" || label === "Pending" || label === "Resolving") {
    return V2Color.text.inverse.hex;
  }

  if (label === "Traveling" || label === "Returning") {
    return V2Color.text.primary.hex;
  }

  return fallbackColor;
}

/** Resolve the portrait variant from the runtime hero state + injury count. */
export function getHeroPortraitVariant(state: string, injuryCount: number): HeroPortraitVariant {
  if (state === "Down" || injuryCount >= 2) {
    return "down";
  }

  if (state === "Injured" || injuryCount === 1) {
    return "injured";
  }

  return "ready";
}
