import Phaser from "phaser";

import { SKILLS } from "../types/content";

/**
 * Radar-chart primitives shared across panels.
 *
 * Three panels render skill radars (hero detail, mission result skill
 * comparison, event inspection team graph). All three need the same
 * canonical 5-axis projection and the same closed-polygon path tracing —
 * keeping the math in one place avoids drift if a future visual amendment
 * ever changes the axis count or starting angle.
 *
 * The canonical orientation is: axis 0 at -π/2 (pointing up), wrapping
 * clockwise through axes 1..4, in the canonical SKILLS order from
 * `types/content` (Combat → Intellect → Vigor → Charm → Mobility).
 */

/**
 * Projects a (skill index, value) pair onto a circular radar centered at
 * `(centerX, centerY)` with radius `radius`. Values are normalized against
 * `maxValue` and clamped to [0, 1] so out-of-range inputs render at the
 * outer ring rather than escaping.
 */
export function getRadarPoint(
  centerX: number,
  centerY: number,
  radius: number,
  index: number,
  value: number,
  maxValue: number
): Phaser.Math.Vector2 {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / SKILLS.length;
  const clampedValue = Phaser.Math.Clamp(value / maxValue, 0, 1);

  return new Phaser.Math.Vector2(
    centerX + Math.cos(angle) * radius * clampedValue,
    centerY + Math.sin(angle) * radius * clampedValue
  );
}

/**
 * Traces a closed polygon path through the supplied points. The caller is
 * responsible for `lineStyle` / `fillStyle` configuration before this call
 * and `strokePath` / `fillPath` after.
 */
export function drawRadarPolygon(
  graphics: Phaser.GameObjects.Graphics,
  points: Phaser.Math.Vector2[]
): void {
  if (points.length === 0) {
    return;
  }

  graphics.beginPath();
  graphics.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((point) => graphics.lineTo(point.x, point.y));
  graphics.closePath();
}
