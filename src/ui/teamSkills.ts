import { SKILLS, type SkillSet } from "../types/content.ts";

/**
 * Sum effective per-skill values across an assigned team. Returns RAW uncapped
 * totals — visual-axis caps (e.g. the inspection radar's 10-point ceiling)
 * belong at the geometry/render site, not in the aggregation. This keeps the
 * data lossless for any non-radar consumer (tooltips, debug overlays, future
 * mission-resolution preview math).
 *
 * Lives in a Phaser-free module so it can be unit-tested under `node:test`
 * without dragging in panel-side imports that fail at module load on Node.
 */
export function aggregateAssignedTeamSkills(
  assignedHeroIds: Iterable<string>,
  getEffectiveHeroSkills: (heroId: string) => SkillSet
): SkillSet {
  const totals: SkillSet = {
    charm: 0,
    combat: 0,
    intellect: 0,
    mobility: 0,
    vigor: 0
  };

  for (const heroId of assignedHeroIds) {
    const effective = getEffectiveHeroSkills(heroId);

    for (const skill of SKILLS) {
      totals[skill] += effective[skill];
    }
  }

  return totals;
}
