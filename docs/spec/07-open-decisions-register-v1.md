# Open Decisions Register V1

## Purpose
Tracks unresolved design decisions.

---

## Gameplay

- Event spawn weighting details

### Resolved

- Exact XP values per mission → locked in `docs/spec/01-locked-decisions-v1.md` and `docs/spec/02-gameplay-rules-spec-v1.md`
- Exact shift scoring formula → locked in `docs/spec/01-locked-decisions-v1.md` and `docs/spec/02-gameplay-rules-spec-v1.md`
- Base-score formula (T31, resolved 2026-05-01) → ratified the V2 area-coverage formula in `docs/spec/02-gameplay-rules-spec-v1.md` §8.3 and `docs/spec/01-locked-decisions-v1.md` §14. Rationale: the V1 averaged-ratio formula undertaxed asymmetric requirements (a single uncovered axis cost only 1/5 of the score); area coverage collapses both triangles adjacent to a missing axis, enforcing the design intent that meeting EACH required skill matters. No runtime code change — `src/systems/successCalculator.ts` already implements the area-coverage formula; this entry records the spec amendment.
- Final-score clamp bounds (T30, Option B chosen, resolved 2026-05-01) → clamp widened from the early-draft `[0.05, 0.95]` to `[0, 1]` in `docs/spec/02-gameplay-rules-spec-v1.md` §8.5. Rationale: the V2 area-coverage formula (T31) is materially more demanding than the V1 averaged-ratio formula, and tail-probability upsets — the 5% chance a fully-equipped team still loses or a fully-deficient team still wins — are explicitly out of V2 design intent. Mission outcomes are now a function of team composition versus requirement, not a coin flip on a stacked deck. No runtime code change — `src/systems/successCalculator.ts:3-4` already declares `MIN_SUCCESS_SCORE = 0` and `MAX_SUCCESS_SCORE = 1`; this entry records the spec amendment.
- Shift grade all-miss handling (T45, Option 1 chosen, resolved 2026-05-01) → A now requires `failures = 0` and `successes > 0`; all-miss shifts (`successes = 0`, `failures = 0`, `misses > 0`) grade as D. Rationale: the previous no-failures rule incorrectly treated a shift where the player missed every event as satisfactory, while preserving A for the intended case of at least one success with some misses.

---

## Content

- Final tag taxonomy expansion
- Passive balancing values
- Scenario difficulty tuning

---

## UI

- Final visual style
- Animation depth
- Graph visualization type

---

## Systems

- RNG seeding strategy
- Save system expansion
- Future passive system replacement

---

## Notes

These do NOT block MVP but must be resolved later.
