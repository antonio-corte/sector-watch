# Dispatch MVP — Tech Debt User Stories V2 (Post-V2-Visual Pass)

## Purpose

Second-pass architecture review after the V2 visual work landed. The V1 review (`docs/review/01-tech-debt-stories-v1.md`) is **still applicable in full** — none of T1 through T29 were executed. The V2 work introduced new spec violations and made the GameplayScene god-class larger. This document supersedes the V1 doc by carrying forward unfixed items and adding new ones.

ID convention: T1–T29 carry over from V1 (status: not started). T30+ are new findings introduced or exposed by the V2 pass.

## Priority Definitions (Unchanged)

- **P0** — Correctness or spec violation. Game produces wrong results, or locked decisions are not honored.
- **P1** — Hot-path performance or memory. Allocates in `update()`, lacks pooling, churns the GC.
- **P2** — Algorithmic / data-structure laziness.
- **P3** — Architecture, readability, maintainability.

## V1 Items Status Audit

Re-confirmed against current code as of this review:

| ID | Title | V1 Priority | Status |
|----|-------|-------------|--------|
| T1 | Apply Injury Penalty to Mission Resolution | P0 | **NOT FIXED — actively worsened by T30** |
| T2 | Restore Locked Travel/Resolution/Rest Timers | P0 | **DEFERRED** — Product Owner intentionally keeping `TEST_MISSION_TIMER_SECONDS = 5` during V2 polish phase. Restore before content tuning / first playtest. |
| T3 | Restore Locked Shift Duration | P0 | **DEFERRED** — Product Owner intentionally keeping `TEST_SHIFT_DURATION_SECONDS = 180` during V2 polish phase. Restore before content tuning / first playtest. |
| T4 | Restore Full Scenario Availability | P0 | **DEFERRED** — Product Owner intentionally keeping `TEST_MAX_SCENARIOS_PER_SHIFT = 6` during V2 polish phase. Restore before content tuning / first playtest. |
| T5 | Implement Seedable RNG | P0 | **Implemented 2026-05-02** — seeded per-shift RNG now feeds scenario order, mission duration rolls, and outcome rolls |
| T6 | Phase-Biased Event Spawn Pacing | P0 | **Implemented 2026-05-02** — early/mid/late intervals and seeded phase/difficulty-weighted scenario picks |
| T7 | Replace Per-Frame Render Signature With Counter | P1 | **Implemented 2026-05-02** — marker redraw dirty-check now uses revision counters instead of string signatures |
| T8 | Eliminate Per-Frame Cloning in Spawn Manager | P1 | **Implemented 2026-05-02** — timer-only ticks mutate owned state in place; expiration no longer double-clones events |
| T9 | Eliminate Per-Frame Cloning in Travel Timer | P1 | **Implemented 2026-05-02** — timer-only ticks keep mission/array references stable; phase changes rebuild only changed entries |
| T10 | Cache HUD Strings; setText on Change | P1 | **Implemented 2026-05-02** — hot-path HUD labels skip unchanged `setText`; map timer formats only on displayed-second/mode changes |
| T11 | Pool Event/Mission Markers | P1 | **Implemented 2026-05-02** — `markerPool` / `markerSlots` reuse fixed map slots; render mutates pooled GameObjects |
| T12 | Pool Modal Panels | P1 | **Implemented 2026-05-02** — inspection, hero detail, mission result, level-up, and end-of-shift panels are pooled; assignment slots reuse pooled mini-cards |
| T13 | Single-Pass Mission Phase Histogram | P1 | **Superseded by T34 2026-05-02** — dead mission-status path removed instead of optimizing invisible UI |
| T14 | Stop Per-Frame Reserved Visual Slots Allocation | P1 | **Implemented 2026-05-02** — reserved mission visual slots now flow as a bitmask, avoiding per-frame array/Set allocation |
| T15 | Index Bonds by Canonical Pair Key | P2 | **Implemented 2026-05-02** — runtime bonds now use canonical-key `BondStore`; save format remains array-backed |
| T16 | Index Scenarios and Heroes by ID | P2 | **Implemented 2026-05-02** — scenario and hero repositories now expose Map-backed ID lookups; scene lookup paths use accessors |
| T17 | Index Travel Missions by Event ID | P2 | **Implemented 2026-05-02** — scene stores travel missions in an event-id Map and result handlers use O(1) lookups |
| T18 | Drive HeroState From MissionPhase via Transition Table | P2 | **Implemented 2026-05-02** — travel timer emits phase-change updates and scene applies hero states through one guarded phase map |
| T19 | Replace If-Chain in updateTravelMission | P2 | **Implemented 2026-05-02** — `updateTravelMission` now dispatches through one handler table keyed by mission phase |
| T20 | Extract ShiftRuntime From GameplayScene | P3 | **IN PROGRESS 2026-05-02** — T20a/T20b/T20c1/T20c2/T20c3/T20d1/T20d2 introduced `ShiftRuntime`, moved reset-time state, timer/spawn/travel ticks, dispatch, result payload/dismissal mutations, level-up selection mutation, and hero-state transition mutation behind a no-Phaser runtime boundary |
| T21 | Extract Modal Panel Helper | P3 | **WORSE** — V2 added more panels, all built inline |
| T22 | Extract UI Theme Constants | P3 | **PARTIAL** — V2Color exists; literal hex still scattered in scenes |
| T23 | Reconcile Duplicate Bond-Lookup APIs | P3 | **Implemented 2026-05-02** — T15 subsumed this with the canonical `getBondFromStore` Map accessor |
| T24 | Remove Redundant outcomeReadyEventIds | P3 | **Implemented 2026-05-02** — T17/T18 removed the redundant Set; result readiness now derives from mission phase |
| T25 | Replace setData/getData on Hit Zones With Closures | P3 | **Implemented 2026-05-02** — roster drag/drop now captures hero/card state via closures; no scene `setData`/`getData` remains |
| T26 | Collapse playerProfile Round-Trip | P3 | **Implemented 2026-05-02** — profile normalization now builds saved shape directly in one hero pass and one bond sanitization |
| T27 | Cache Hero Codename Map at Module Scope | P3 | **Implemented 2026-05-02** — bond summaries now use the cached `getHeroById` accessor instead of rebuilding a codename Map |
| T28 | Compute Mission Rewards Once | P3 | **Implemented 2026-05-02** — mission result payloads cache resolution, XP awards, and bond progress for preview and dismissal |
| T29 | Reconcile resetShiftRuntimeState and create | P3 | **Implemented 2026-05-02** — shift runtime fields initialize once in `resetShiftRuntimeState`; `create` only builds scene objects |

---

# New Items — Introduced or Exposed by V2

## P0 — Correctness / Spec Violations

### T30 — Decide Final Success Score Clamp Bounds

**Story.** As the Product Owner, I want the locked specs to record the deliberate V2 decision to remove the `[0.05, 0.95]` upset bounds, so that the spec and code agree and the design intent is preserved for future reviewers.

**Decision recorded.** Option B chosen. The V2 clamp `[0, 1]` is intentional. Combined with the area-coverage base-score formula (T31), the design favours deterministic outcomes when the team comprehensively covers (or fails to cover) the requirement polygon. Tail-probability upsets — the 5% chance that a fully-equipped team still loses, or that an undermanned team still wins — are explicitly removed. Mission outcomes are now a function of team composition versus requirement, not a coin flip with a stacked deck.

**Problem.** `src/systems/successCalculator.ts:3-4` declares `MIN_SUCCESS_SCORE = 0` and `MAX_SUCCESS_SCORE = 1`, but Gameplay Rules Spec V1 §8.5 still mandates `[0.05, 0.95]`. The code is correct per V2 design intent; the spec is stale.

**Scope.** Documentation-only update.
- `docs/spec/02-gameplay-rules-spec-v1.md` §8.5 — replace the `[0.05, 0.95]` clamp language with `final_score = clamp(final_score, 0, 1)` and a brief rationale.
- `docs/spec/01-locked-decisions-v1.md` §14 — update success-model wording if it references the clamp.
- `docs/spec/07-open-decisions-register-v1.md` — add a "Resolved" entry: clamp bounds widened to `[0, 1]` as part of V2; rationale: the area-coverage formula is more demanding than V1 averaged ratios and tail-probability upsets are not desired.
- Confirm `tests/successCalculator.test.ts` exercises the bounds correctly under the new clamp.

**Acceptance Criteria.**
- Spec text matches code: `[0, 1]` clamp.
- Open Decisions Register records the resolution with date and rationale.
- No code changes to `successCalculator.ts`.

**Codex Prompt.** Documentation update only. Update `docs/spec/02-gameplay-rules-spec-v1.md` §8.5 to record the V2 clamp `[0, 1]`. Update `docs/spec/01-locked-decisions-v1.md` §14 if it references the clamp. Add a "Resolved" entry to `docs/spec/07-open-decisions-register-v1.md` noting the V2 decision: bounds widened to `[0, 1]` because the area-coverage formula is more demanding than V1 averaged ratios and tail-probability upsets are not part of the V2 design. Do not change runtime code.

---

### T31 — Amend Locked Specs To Ratify Area-Coverage Base-Score Formula

**Story.** As the Product Owner, I want the locked specs to reflect the area-coverage formula that the V2 code intentionally implements, so that the locked rules and the runtime are in sync rather than nominally in conflict.

**Problem.** `src/systems/successCalculator.ts:32-52` computes `baseScore = coveredArea / requiredArea` using radar polygon area. This was an intentional design fix: V1's per-skill averaged-ratio formula undertaxed asymmetric requirements (a heavily Combat-required mission could be passed with 80%+ chance by a team with one weak Combat hero, because the deficiency only impacted 1/5 of the average). Under area coverage, missing a requirement collapses the polygon area around that axis and disproportionately reduces the base score — which matches the design intent that meeting EACH required skill matters, not just averaging them.

The code is correct. The locked specs are stale. Gameplay Rules Spec V1 §8.3 still describes the V1 averaged-ratio formula. V2 Visual Direction §2 says it must not override locked rules — so the locked rules need an authorized amendment to ratify the new formula.

**Scope.**
- `docs/spec/02-gameplay-rules-spec-v1.md` §8.3 — replace the averaged-ratio language with the area-coverage formula. Document the per-skill covered-amount derivation (`covered_i = min(team_i, required_i)`), the radar polygon area calculation, and the base-score ratio.
- `docs/spec/01-locked-decisions-v1.md` §14 — update success-model wording to reference the area-coverage formula, with a change note and date.
- `docs/spec/07-open-decisions-register-v1.md` — add an entry under "Resolved" recording the formula change with rationale (V1 undertaxed asymmetric requirements; V2 area coverage corrects this).
- Add a worked example to the spec showing how a team that misses a key requirement scores under the new formula vs the old.
- Unit tests in `tests/successCalculator.test.ts` should already assert the V2 formula; add the worked example as an explicit test fixture.

**Acceptance Criteria.**
- Locked Decisions §14 and Gameplay Rules §8.3 describe the area-coverage formula.
- Open Decisions Register records the resolution with date and rationale.
- One worked example in spec text matches one test fixture in code.
- No code changes to `successCalculator.ts` (the code is already correct).

**Codex Prompt.** This is a documentation update. Update `docs/spec/02-gameplay-rules-spec-v1.md` §8.3 and `docs/spec/01-locked-decisions-v1.md` §14 to describe the area-coverage formula as currently implemented in `src/systems/successCalculator.ts`. Add a "Resolved" entry to `docs/spec/07-open-decisions-register-v1.md` referencing the V2 design intent (require all skill axes to be covered, not just averaged). Add a worked example to both spec and tests. Do not change runtime code.

---

### T32 — Eliminate Injury-Penalty Inconsistency Between Preview and Resolution

**Story.** As the dispatcher, I want the team graph I see during inspection to match the team that actually executes the mission, so the preview is not a lie.

**Problem.** Two paths now disagree about whether injuries reduce skills:
- `GameplayScene.getAssignedTeamSkillTotals` (line 1465) uses `getEffectiveSkillSet` and includes the -1 penalty. The inspection radar shows this.
- `GameplayScene.openMissionResultPanel` (line 610) uses `this.getHeroSkillSet(hero.id)` — base skills, no penalty. The actual roll uses this.

The original review (T1) flagged that resolution doesn't apply the penalty. The V2 pass fixed the preview but did not fix resolution, creating a new player-visible inconsistency: the dispatch-time radar shows reduced numbers, the post-resolution skill comparison uses different numbers.

**Scope.** Funnel both paths through one helper that returns participants with effective skills. Update `openMissionResultPanel` to construct heroes for `resolveMissionOutcome` using `getEffectiveSkillSet(getHeroSkillSet(id), getHeroInjuryCount(id))`.

**Acceptance Criteria.**
- A test dispatches an injured hero and asserts that `resolveMissionOutcome` is invoked with `skill - 1` totals.
- The result-panel skill graph reflects the same effective values the inspection radar showed.
- No path uses raw `getHeroSkillSet` for mission-resolution input.

**Codex Prompt.** In `src/scenes/GameplayScene.ts:openMissionResultPanel`, build the participant `RuntimeHero[]` using `getEffectiveSkillSet(this.getHeroSkillSet(hero.id), getHeroInjuryCount(this.heroInjuries, hero.id))` for the `skills` field. Add a unit test in `tests/missionResolution.test.ts` that fails on the current code.

This story supersedes the original T1 with the additional preview-vs-resolution coherence requirement.

---

### T45 — Fix Shift Grade For All-Miss Shifts (Spec + Code)

**Story.** As the Product Owner, I want a shift in which the player misses every
event to grade as a failure, not a satisfactory pass, so the grade actually
reflects performance and the design intent of "missing events is bad" is
honored.

**Discovery.** Surfaced from playtest 2026-05-01: a shift with `successes=0,
failures=0, misses=N>0` graded as A. Player flagged it as nonsense — A is
documented as "satisfactory shift with a few misses," not "missed everything."

**Problem.** Both the spec and the code define grade A by the rule "no failures
and not perfect," with no clause requiring at least one success. The result is
that an all-miss shift trips the A branch before the rate-based branches can
classify it.

Code path — `src/systems/shiftGrade.ts:33-55`:

```text
1. totalMissions === 0           → D
2. successes === totalMissions   → S
3. failures === 0                → A   ← all-miss falls through here
4. successRate >= 0.70           → B
5. successRate >= 0.50           → C
6. otherwise                     → D
```

For `successes=0, failures=0, misses=N>0`: rule 1 false, rule 2 false (0 ≠ N),
rule 3 true → A. The rate-based rules never run.

Spec text matches the buggy code:
- `docs/spec/02-gameplay-rules-spec-v1.md` §17.2 — "A: no failures, but the
  shift was not perfect."
- `docs/spec/01-locked-decisions-v1.md` §15A — "A: non-perfect shift with
  `failures = 0`."

Neither requires `successes > 0`. The literal spec permits the bug.

The existing test `tests/shiftGrade.test.ts → "awards A for a non-perfect shift
with no failures"` uses `successes=5, misses=1`, which is the *intended* A
case. It does not exercise the all-miss case, which is why CI never caught
this.

**Decision recorded.** Option 1 chosen: A grade requires at least one success
in addition to zero failures. All-miss shifts fall through to the rate-based
grades and land in D (since `success_rate = 0 < 0.50`). This preserves the
existing A interpretation for "mostly succeeded with a few misses" and only
fixes the all-miss case. (Option 2 considered — collapse A entirely into the
rate-based grades — but rejected as a larger disruption to authored content
balance.)

**Scope.**
- `src/systems/shiftGrade.ts:42` — change rule 3 from `metrics.failures === 0`
  to `metrics.failures === 0 && metrics.successes > 0`. Update the explanatory
  comment at lines 20-22 to record the V2 amendment.
- `tests/shiftGrade.test.ts` — add a test case for the all-miss scenario:
  `successes=0, failures=0, misses=3` should grade as `D` with score `0`.
  Update or add a comment on the existing "awards A for a non-perfect shift
  with no failures" test confirming it still pins the intended A case
  (`successes=5, misses=1`).
- `docs/spec/02-gameplay-rules-spec-v1.md` §17.2 — replace the A grade rule
  with: "A: no failures and at least one success, but the shift was not
  perfect (i.e., misses exist)." Add a short note that an all-miss shift
  grades as D.
- `docs/spec/01-locked-decisions-v1.md` §15A — replace `A: non-perfect shift
  with failures = 0` with `A: non-perfect shift with failures = 0 and
  successes > 0`. Add the same all-miss = D note.
- `docs/spec/07-open-decisions-register-v1.md` — add a "Resolved" entry: T45,
  Option 1 chosen, dated 2026-05-01, rationale captured.

**Acceptance Criteria.**
- All-miss shift (`successes=0, failures=0, misses=N>0`) grades as D with
  `score = 0`.
- Existing A case (`successes=5, failures=0, misses=1`) still grades as A.
- Spec text and code match: the A rule explicitly requires `successes > 0`.
- A new test case in `tests/shiftGrade.test.ts` pins the all-miss = D
  outcome and would fail on the pre-fix code.
- Open Decisions Register records the resolution.

**Codex Prompt.** In `src/systems/shiftGrade.ts`, change the A branch in
`getGrade` from `metrics.failures === 0` to
`metrics.failures === 0 && metrics.successes > 0`. Update the
header comment to record the V2 amendment. Add a test in
`tests/shiftGrade.test.ts` asserting that `metrics({ misses: 3 })` grades as
`{ grade: "D", score: 0 }`. Amend `docs/spec/02-gameplay-rules-spec-v1.md`
§17.2, `docs/spec/01-locked-decisions-v1.md` §15A, and add a "Resolved" entry
to `docs/spec/07-open-decisions-register-v1.md` per the scope above.

**Origin.** Playtest finding, 2026-05-01. Not previously logged in V1 review;
surfaces a long-standing bug masked by content authoring (most playtest shifts
have at least one success or failure, so the all-miss path was never
exercised).

---

## P1 — Hot-Path Issues Introduced By V2

### T33 — Stop Per-Frame `updateMapTimerChip` setText

**Story.** As a developer, I want the map timer chip to update only when the displayed value changes, so that a redesigned HUD doesn't reintroduce the per-frame `setText` allocation pattern.

**Problem.** `GameplayScene.update` (line 272) calls `this.updateMapTimerChip()` every frame. Inside (line 376-383), `setText("PAUSED" or "TIME")` and `setText(formatShiftTimer(...))` fire every tick. The displayed minute:second value only changes once per second; the paused/active indicator only changes on game-mode transition. Both should be cached.

**Scope.** Combine with T10 (V1 backlog) — extend `setTextIfChanged` to the map timer chip. Cache the integer ceiling-seconds value and skip the format call when it hasn't changed.

**Acceptance Criteria.**
- No `setText` call fires when the displayed string matches the last rendered value.
- No template-literal allocation occurs solely to be discarded.

**Codex Prompt.** Apply the `setTextIfChanged` pattern from T10 to `updateMapTimerChip` in `src/scenes/GameplayScene.ts`. Cache the previous mode label and the integer ceiling-seconds value; skip both `setText` calls when neither changed.

---

### T34 — Remove Dead `updateMissionStatusText` Path

**Status.** Implemented 2026-05-02 — dead field, call sites, and method removed.

**Story.** As a developer, I want code paths that compute values shown nowhere in the V2 UI to be removed, so that GC pressure does not pay for invisible features.

**Problem.** V2 Visual Direction §7.3 removed the persistent top HUD. `updateMissionStatusText` is still called every frame (line 313) and after every render-marker change (line 459, 891, 1671). It does five `.filter(...).length` passes per call. The string it produces is assigned to `this.missionStatusText?.setText(...)` — a field that is never created in the V2 layout. Five array allocations per frame for an output assigned to a possibly-undefined Text reference.

**Scope.** Either remove the function entirely, or — if Product Owner wants the metric for debugging — gate it behind a debug flag.

**Acceptance Criteria.**
- `updateMissionStatusText` is removed, or moved behind a flag that is off by default.
- `this.missionStatusText` field is removed if dead.
- No allocations remain in the hot path for invisible UI.

**Codex Prompt.** In `src/scenes/GameplayScene.ts`, remove `updateMissionStatusText`, the field `this.missionStatusText`, and all call sites. If the Product Owner wants this as a debug overlay, hide it behind a `DEBUG_MISSION_STATUS` boolean and gate creation + updates accordingly.

---

### T35 — Avoid Per-Assignment Radar Polygon Reallocation

**Story.** As a developer, I want the inspection radar to redraw without re-allocating its polygon point arrays, so that frequent assignment changes do not churn the GC.

**Problem.** `updateInspectionTeamRadar` (line 1391) clears and redraws the entire radar every time an assignment changes. Each redraw allocates: a new ring polygon for each of `[0.25, 0.5, 0.75, 1]` (4 SKILLS arrays of 5 points each), a new outer-axis line per skill, and a new team-points array. Hover-only feedback could trigger this multiple times per second during dispatch decisions.

**Scope.** Cache static geometry (the four ring polygons and the axis spokes) at radar construction time. Only the team polygon and value text positions need to update per assignment change. Use pre-allocated point objects and mutate them in place.

**Acceptance Criteria.**
- Ring and axis geometry is computed once when the radar is created.
- Per-assignment update only mutates the team polygon and value labels.
- No `.map(SKILLS, ...)` allocations on the per-update path.

**Codex Prompt.** Refactor `updateInspectionTeamRadar` in `src/scenes/GameplayScene.ts`. Cache the four ring point arrays and the axis spoke endpoints in `InspectionTeamRadarView` at construction time. The per-update path mutates only the team polygon points and value-text positions.

---

### T36 — Bake Satellite Map Grid Into a Single Graphics Object

**Story.** As a developer, I want the satellite map's grid lines to render from a cached source, so that scene init does not draw 30+ individual `lineBetween` calls.

**Problem.** `addSatelliteCityMap` (line 412-417) iterates `lineBetween` in two loops (vertical + horizontal grid lines, ~30 lines total per shift). Cheap individually, but the pattern is wrong: the grid is invariant within a session and should be drawn once into a CanvasTexture or a static Graphics object, then reused. Also creates `maskShape.createGeometryMask()` twice on the same shape (lines 406-407) — two GeometryMask instances where one would suffice.

**Scope.** Render the grid into a CanvasTexture or static Graphics once at module load (or once at scene boot). Reuse a single GeometryMask for both `cityBoard` and `overlay`.

**Acceptance Criteria.**
- Grid drawn once per session, not per shift restart.
- One `createGeometryMask` call per mask shape, reused.
- Visual output unchanged.

**Codex Prompt.** In `src/scenes/GameplayScene.ts:addSatelliteCityMap`, render the grid into a CanvasTexture (or static Graphics with `setActive(false)` after first paint). Extract the GeometryMask into a single instance shared by `cityBoard` and `overlay`.

---

## P2 — Architectural Drift From V2

### T37 — Migrate Remaining Hex Color Literals To V2Color

**Story.** As a developer, I want all UI colors to flow through `V2Color`, so that re-skinning the dispatch console is a single-file change rather than half a search-and-replace.

**Problem.** `src/ui/visualTheme.ts` defines `V2Color` and is imported by both scenes. But raw hex literals remain in `GameplayScene.ts`:
- `getMissionMarkerColor` (line 581-599) — entire function uses `0x3f9f64`, `0xf4c95d`, `0x8a74d6`, `0x6f8ba1`, `0x3b78d8`. None migrated to `V2Color.status.*`.
- `createMissionPhaseGlyph` (line 533-579) — `0xf2f4f8` hard-coded.
- Marker stroke fills (line 472, 511) — `0xd85d5d`, `0xf2f4f8` hard-coded.
- `addSatelliteCityMap` background scrim alpha (line 410) — uses `V2Color.background.scrim.value`. Half-migrated.

The migration is incomplete. Updating an accent color still requires touching `GameplayScene` directly.

**Scope.** Add color tokens to `V2Color` for any missing roles (mission phase colors). Replace every remaining raw hex in `src/scenes/`.

**Acceptance Criteria.**
- `git grep "0x[0-9a-f]\{6\}" src/scenes/` returns zero results except documented one-off effect colors.
- New `V2Color.mission.{traveling, resolving, outcomeReady, returning, resting, complete}` (or similar) covers `getMissionMarkerColor`.

**Codex Prompt.** Audit `src/scenes/GameplayScene.ts` for raw hex literals. Add missing color tokens to `src/ui/visualTheme.ts:V2Color`. Replace each literal with the corresponding token. Do not change displayed colors.

---

### T38 — Deduplicate `MAX_SKILL_VALUE` and `INSPECTION_RADAR_MAX_SKILL_VALUE`

**Status.** Implemented 2026-05-08. Canonical `SKILL_VALUE_MIN = 1` and `SKILL_VALUE_MAX = 10` now live in `src/types/content.ts` alongside `SKILLS`. `levelUpSystem.ts` and `eventInspectionPanel.ts` import the canonical constant; `MAX_SKILL_VALUE` and `INSPECTION_RADAR_MAX` consts deleted. Tests (`levelUpSystem.test.ts`, `shiftRuntime.test.ts`) updated to import from `content.ts`. `git grep "MAX_SKILL_VALUE\\|INSPECTION_RADAR_MAX" src/ tests/` returns only doc-comment references in `content.ts` warning future authors not to reintroduce the duplicates.

**Story.** As a developer, I want one constant for "maximum skill value", so that the locked 1-10 skill range exists in exactly one place.

**Problem.** Locked Decisions §7.2 mandates skill range 1-10. Code has two constants:
- `MAX_SKILL_VALUE = 10` in `src/systems/levelUpSystem.ts:9`
- `INSPECTION_RADAR_MAX = 10` in `src/ui/panels/eventInspectionPanel.ts:39` (post-T41.5)

Same fact, two declarations. Lift into `src/types/content.ts` alongside the `SKILLS` constant.

**Scope.** Add `SKILL_VALUE_MIN = 1` and `SKILL_VALUE_MAX = 10` to `src/types/content.ts`. Update `levelUpSystem.ts` and `GameplayScene.ts` to consume them.

**Acceptance Criteria.**
- One source of truth for skill range bounds.
- All uses reference the canonical constants.

**Codex Prompt.** In `src/types/content.ts`, export `SKILL_VALUE_MIN = 1` and `SKILL_VALUE_MAX = 10`. Replace `MAX_SKILL_VALUE` in `levelUpSystem.ts` and `INSPECTION_RADAR_MAX_SKILL_VALUE` in `GameplayScene.ts` with the canonical constant.

---

### T39 — Move `getAssignedTeamSkillTotals` Cap Out Of Aggregation

**Status.** Implemented 2026-05-08. Aggregation extracted to `src/ui/teamSkills.ts:aggregateAssignedTeamSkills` (Phaser-free, unit-testable). `eventInspectionPanel.ts:updateRadar` calls it for raw uncapped totals; the `Math.min(totals[skill], INSPECTION_RADAR_MAX)` clamp now applies once at the `getRadarPoint` call inside `drawInspectionRadar`. Vertex value-text shows the raw value (so a Combat=14 team reads "14" while its polygon vertex sits on the 10-axis — honest data per the ticket's "tooltip 'your team Combat: 14'" example). Test coverage: `tests/teamSkills.test.ts` (4 cases incl. raw-14 assertion).

**Story.** As a developer, I want raw aggregated team skills, so that the radar's display cap doesn't leak into a method that should be reusable.

**Problem.** `eventInspectionPanel.ts:updateRadar` (line 194-212) accumulates per-axis totals while clamping each addition to `INSPECTION_RADAR_MAX = 10`. That's a *display* concern from V2.8 ("assigned-team radar uses a 10-point maximum per skill"). Capping inside the accumulation loop means the data is lossy — if any other consumer wants raw team totals (e.g., for tooltip "your team Combat: 14"), they get 10. The cap belongs at the rendering site.

**Scope.** Aggregate uncapped totals. Apply `Math.min(value, INSPECTION_RADAR_MAX)` only inside `drawInspectionRadar` at the `getRadarPoint` call where geometry is derived from the value.

**Acceptance Criteria.**
- `updateRadar` accumulates raw uncapped totals.
- `drawInspectionRadar` clamps each axis visually at 10 only when computing the radar point.
- Test exercises an "above 10" case to confirm aggregation is correct.

**Codex Prompt.** In `src/ui/panels/eventInspectionPanel.ts`, remove the `Math.min(INSPECTION_RADAR_MAX, ...)` clamp from `updateRadar`. Apply the cap inside `drawInspectionRadar` at the `getRadarPoint(...totals[skill]...)` call. Add a unit test that asserts a four-hero team with combined Combat 14 produces totals.combat === 14 (not 10).

---

### T40 — Use `getScenarioById` and Add `getHeroById` In V2 Code Paths

**Story.** As a developer, I want post-V2 mission-resolution and bio-display code to use indexed lookups, so that adding more lookups doesn't keep multiplying linear scans.

**Problem.** The V2 pass added new lookups but uses the same `.find` anti-pattern:
- `openMissionResultPanel:605` — `getRuntimeScenarios().find(s => s.id === mission?.scenarioId)`
- `openMissionResultPanel:606` — `getRuntimeHeroes().filter(h => mission?.heroIds.includes(h.id))`
- `getHeroSkillSet:2943` — fallback also does `getRuntimeHeroes().find(...)`

`scenarioRepository` exports `getScenarioById` (still O(n) under the hood, but at least a single source of truth). `heroRepository` does not export an equivalent. Subsumes T16 from V1 with the additional new sites.

**Scope.** Build module-level `Map<id, Scenario>` and `Map<id, Hero>` indexes in the repositories. Update all V2-era call sites to use `getScenarioById` / `getHeroById`.

**Acceptance Criteria.**
- `scenarioRepository.getScenarioById` returns Map lookup, not `.find`.
- `heroRepository` exports `getHeroById` returning a Map lookup.
- No `.find(s => s.id === ...)` patterns remain in `src/scenes/`.

**Codex Prompt.** In `src/content/scenarioRepository.ts` and `src/content/heroRepository.ts`, build `Map<id, T>` indexes at module load. Update all `.find(... id ...)` call sites in `src/scenes/GameplayScene.ts` to use the indexed accessors. Replace `getRuntimeHeroes().filter(h => heroIds.includes(h.id))` with `heroIds.map(getHeroById)`.

---

## P3 — V2-Era Maintainability Drift

### T41 — Extract V2 Panel Builders From GameplayScene

**Story.** As a developer, I want each V2 panel — mission file inspection, HR dossier, after-action report, level-up celebration, end-of-shift summary — to live in its own module, so that GameplayScene shrinks instead of growing.

**Problem.** GameplayScene grew from 1984 to 3091 lines across the V2 pass. Every new V2 surface (radar drawing, mission file panel, HR dossier with bio art, after-action report cards, level-up celebration) was bolted into the existing class. T20 from V1 (extract `ShiftRuntime`) is still applicable; this story is the **UI parallel** — extract panel builders into `src/ui/panels/` modules so the scene composes them rather than implementing them inline.

**Scope.** Create `src/ui/panels/` with one module per panel type:
- `eventInspectionPanel.ts`
- `heroDossierPanel.ts`
- `missionResultPanel.ts`
- `levelUpPanel.ts`
- `endOfShiftPanel.ts`

Each module exports a builder that takes a Phaser scene and panel-specific data, returns an object with `show(data)`, `hide()`, and `destroy()` methods. The scene holds one instance per panel and delegates.

**Acceptance Criteria.**
- GameplayScene drops below 1500 lines.
- Each panel module is testable with a mock Phaser scene.
- Visual output unchanged.

**Codex Prompt.** Extract V2 panel builders from `src/scenes/GameplayScene.ts` into `src/ui/panels/`. Each module exports a builder returning `show/hide/destroy`. Combine with T12 (panel pooling) so panels are constructed once and reused. Visual output must be unchanged.

---

### T42 — Rename `configureSceneForSharpLogicalViewport`

**Status.** Implemented 2026-05-08 — renamed to `applyHiDpiCamera` in `src/ui/renderResolution.ts` and at both call sites (`MainMenuScene`, `GameplayScene`). Comment block above the function still describes the same behavior; new name now matches it.


**Story.** As a developer, I want the HiDPI helper to have a name that describes what it does, so that the next person doesn't try to "fix" it.

**Problem.** `configureSceneForSharpLogicalViewport` was the function whose first implementation broke layout, then was emptied to a no-op, then rewritten with `centerOn`. The name is aspirational rather than descriptive — every reader has to read the body to understand it sets camera zoom for HiDPI rendering. Suggested name: `applyHiDpiCamera` or `setupRetinaCamera`.

**Scope.** Rename in `src/ui/renderResolution.ts` and update both call sites.

**Acceptance Criteria.**
- Function name describes effect (zoom + centerOn).
- All call sites updated.

**Codex Prompt.** Rename `configureSceneForSharpLogicalViewport` to `applyHiDpiCamera` in `src/ui/renderResolution.ts`. Update call sites in `src/scenes/MainMenuScene.ts` and `src/scenes/GameplayScene.ts`.

---

### T43 — Move Tiny Formatting Helpers Out Of GameplayScene

**Status.** Implemented 2026-05-08. `src/ui/format.ts` now hosts `formatLabel` and `formatInjuryCount` as Phaser-free pure functions (importable under `node:test`). `GameplayScene` deletes both private methods, drops the now-unused `InjuryCount` type import, and calls the module functions directly. 7 unit tests in `tests/format.test.ts`. Scene shrinkage: 1605 → 1590 lines (–15).


**Story.** As a developer, I want UI formatting helpers to live in a UI utility module, so that the scene stops being a string-format dumping ground.

**Problem.** GameplayScene contains a long tail of one-line formatting helpers that have no scene state dependency:
- `formatPercent` (line 785)
- `formatSignedPercent` (line 789)
- `formatSkill` (line 1698)
- `formatLabel` (line 1702)
- `formatInjuryCount` (line 2952)
- `getRosterStatusColor`, `getRosterStatusTextColor`, `getMissionMarkerColor`, `getHeroStateColor`, `getEventGaugeColor`

Some are fully pure functions; others read constants. None require scene access. They contribute to the god-class line count and obscure actual scene logic.

**Scope.** Extract pure formatters to `src/ui/format.ts`. Extract color-by-state helpers to `src/ui/visualTheme.ts` (next to `V2Color`).

**Acceptance Criteria.**
- All pure formatters moved to a UI utility module and imported.
- Color-resolution helpers live alongside `V2Color`.
- GameplayScene drops at least 80 lines.

**Codex Prompt.** Extract the listed formatting and color helpers from `src/scenes/GameplayScene.ts` into `src/ui/format.ts` and `src/ui/visualTheme.ts`. Update call sites. Visual output unchanged.

---

### T44 — Cache Hero Codename Lookup For Bond Summaries (Followup To T27)

**Status.** Implemented 2026-05-08 — verified by audit. `GameplayScene.getHeroBondSummary` (line 1370) calls `getHeroById(otherHeroId)?.codename` per row; the per-call codename Map is gone. Subsumed by T16's hero-id Map index in `heroRepository.ts`.

**Story.** As a developer, I want bond-summary text to use the cached hero-by-id index instead of building a fresh Map per call.

**Problem.** Same as V1 T27, but worth re-flagging because the V2 HR dossier opens this code path more often (`getHeroBondSummary` was previously inside the basic detail panel; V2's HR dossier reuses it). The cost grows with how often the panel opens.

**Scope.** Subsumed by T16/T40 once heroes are indexed; just confirm `getHeroBondSummary` consumes `getHeroById` rather than building a fresh codename Map.

**Acceptance Criteria.**
- No per-call `new Map(getRuntimeHeroes().map(...))` construction in bond/dossier paths.

**Codex Prompt.** After T40 lands, confirm `getHeroBondSummary` uses the indexed `getHeroById` accessor and does not construct a per-call Map.

---

# Recommended Order

The original V1 ordering still applies for unfixed items. New items slot in:

1. **First — correctness:**
   - **T32** (subsumes T1) — injury penalty in resolution, with the new preview-vs-resolution coherence requirement. Highest priority: this is a player-visible bug where the dispatch preview disagrees with the resolution roll. **Resolved 2026-05-01.**
   - **T31** (spec amendment) — documentation only; ratify the area-coverage formula in the locked specs. Code is already correct. **Resolved 2026-05-01.**
   - **T30** (clamp bounds) — Option B chosen; spec sync recorded. **Resolved 2026-05-01.**
   - **T45** (shift grade for all-miss shifts) — playtest-discovered correctness bug. Decision recorded (Option 1). One-line code fix + spec amendments + new test fixture. **Implemented 2026-05-02.**

2. **Deferred during V2 polish phase (Product Owner directive):**
   - **T2, T3, T4** (TEST constants) — restore before content tuning / first playtest, not during V2 visual work.

3. **Then — RNG and content scope (when ready for tuning):**
   - **T5** (seedable RNG) — **Implemented 2026-05-02.**
   - **T6** (phase-biased spawns) — **Implemented 2026-05-02.**

3. **Then — structural enabler for everything below:**
   - **T20, T41** (ShiftRuntime extraction + V2 panel extraction). These two are the unlock for safer follow-up work.

4. **Then — performance:**
   - **T11, T12** (pooling) — biggest single GC win.
   - **T7, T8, T9, T10, T13, T14, T33, T34, T35, T36** — per-frame allocation cleanups.

5. **Then — data structures:**
   - **T15, T17, T18, T19, T40** — bond/scenario/hero/mission indexes; state-machine collapse.

6. **Cleanup pass:**
   - **T22, T23, T24, T25, T26, T27, T28, T29, T37, T38, T39, T42, T43, T44** — bundle.

# What "Done" Looks Like

A V2-pass-correct codebase has:
- Success calc clamp at `[0.05, 0.95]`, formula reconciled with spec.
- Mission resolution applies injury penalty.
- All TEST constants removed; locked timings restored.
- Single seeded RNG per shift, injected at scene boundary.
- GameplayScene below 1500 lines, with `ShiftRuntime` and `src/ui/panels/` extracted.
- Zero per-frame allocations in the no-op tick path.
- Modal panels and map markers pooled; never destroyed and rebuilt during normal play.
- `Map<id, T>` indexes for scenarios, heroes, missions, and bonds.
- Single state machine drives `HeroState` from `MissionPhase` via subscription.
- All hex colors flow through `V2Color`.
- Tests cover the wiring layer between systems, not just the leaf functions.

That set was achievable when V1 had 29 items. V2 added 15 more on top. Every additional sprint without addressing the queue lengthens it disproportionately, because each new feature lands in the god-class and doubles the surface area that future work has to navigate.
