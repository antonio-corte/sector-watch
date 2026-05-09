export const SKILLS = ["combat", "intellect", "vigor", "charm", "mobility"] as const;

export type Skill = (typeof SKILLS)[number];

export type SkillSet = Record<Skill, number>;

/**
 * Locked skill range bounds (Locked Decisions §7.2). Single source of truth —
 * any constant duplicating these values (e.g. `MAX_SKILL_VALUE`,
 * `INSPECTION_RADAR_MAX`) should import from here.
 */
export const SKILL_VALUE_MIN = 1;
export const SKILL_VALUE_MAX = 10;

export const HERO_STATES = [
  "Ready",
  "Traveling",
  "Resolving",
  "Returning",
  "Resting",
  "Injured",
  "Down"
] as const;

export type HeroState = (typeof HERO_STATES)[number];

export type PassiveDefinition = {
  type: "tag_bonus";
  tags: string[];
};

export type HeroDefinition = {
  id: string;
  codename: string;
  skills: SkillSet;
  passive: PassiveDefinition;
};

export type SourceHeroDefinition = HeroDefinition & {
  hero_id?: string;
  hero_name?: string;
  hero_codename?: string;
  core_fantasy?: string;
  short_description?: string;
  passive_name?: string;
  passive_description?: string;
  strengths?: string[];
  weaknesses?: string[];
  recommended_dispatch_uses?: string[];
  role_summary?: string;
  roster_fit_notes?: string;
};

export type DistanceBand = "near" | "mid" | "far";

export type DurationBand = "fast" | "standard" | "heavy";

export type ShiftPhase = "early" | "mid" | "late";

export type DifficultyTier = "easy" | "medium" | "hard";

export type ScenarioDefinition = {
  id: string;
  clueText: string;
  slotCount: 1 | 2 | 3;
  tags: string[];
  distanceBand: DistanceBand;
  durationBand: DurationBand;
  preferredShiftPhase?: ShiftPhase;
  difficultyTier?: DifficultyTier;
  requirements: SkillSet;
};

export type SourceScenarioDefinition = {
  scenario_id: string;
  title?: string;
  archetype?: string;
  clue_text: string;
  slot_count: 1 | 2 | 3;
  tags: string[];
  distance_band: DistanceBand;
  duration_band: DurationBand;
  clarity_tier?: string;
  difficulty_tier?: DifficultyTier;
  preferred_shift_phase?: ShiftPhase;
  requirement_shape?: string;
  hidden_requirements: SkillSet;
  author_intent?: string;
  fairness_check?: string;
};

export type RuntimeScenario = ScenarioDefinition;

export type RuntimeHero = HeroDefinition;

export type TagRegistry = {
  tags: string[];
};

export type BondState = {
  heroAId: string;
  heroBId: string;
  points: number;
  level: 0 | 1 | 2 | 3;
};

export type HeroProgression = {
  heroId: string;
  xp: number;
  level: number;
  skills: SkillSet;
};

export type PlayerProfile = {
  heroes: Record<string, HeroProgression>;
  bonds: BondState[];
};

export type RuntimeHeroState = {
  heroId: string;
  state: HeroState;
  targetEventId?: string;
  travelTimerRemaining?: number;
  resolutionTimerRemaining?: number;
  returnTimerRemaining?: number;
  restTimerRemaining?: number;
  injuryCount: 0 | 1 | 2;
};
