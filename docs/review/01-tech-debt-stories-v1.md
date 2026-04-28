# Dispatch MVP — Tech Debt User Stories V1

## Purpose

These stories cover defects and shortcuts identified during a senior-architect review of `src/`. Each story is one reviewable unit of work, matching the format in `docs/spec/09-mvp-backlog-v1.md`. Priorities reflect impact on gameplay correctness, runtime performance, and long-term maintainability — not implementation effort.

Citations point at exact files and line numbers in the codebase as of this review.

## Priority Definitions

- **P0** — Correctness or spec violation. The game produces wrong results, or locked decisions are not honored. Ship-blocker.
- **P1** — Hot-path performance or memory. Allocates in `update()`, lacks pooling, or churns the GC. Will manifest as jank/stutter under sustained play.
- **P2** — Algorithmic / data-structure laziness. Linear scans where lookups are warranted; parallel state machines stitched by hand.
- **P3** — Architecture, readability, and maintainability. Doesn't break anything today; punishes the next person to touch the code.

---

# P0 — Correctness / Spec Violations

## T1 — Apply Injury Penalty to Mission Resolution

### Story
As the Product Owner, I want injured heroes to fight at -1 to all skills during mission resolution, so that the locked injury rule actually affects outcomes instead of decorating a tooltip.

### Problem
`getEffectiveSkillSet(baseSkills, injuryCount)` is defined in `src/systems/injurySystem.ts:68` and called in exactly one place: `GameplayScene.openHeroDetail` (`src/scenes/GameplayScene.ts:1239`) for display only. `openMissionResultPanel` (line 511) passes raw `this.getHeroSkillSet(hero.id)` into `resolveMissionOutcome`. Locked Decisions §9 and Gameplay Rules §12 both require the -1 debuff to apply during resolution.

### Scope
- `src/scenes/GameplayScene.ts` mission-resolution paths (`openMissionResultPanel`, anywhere a `RuntimeHero[]` is built for `resolveMissionOutcome`).
- A regression test that constructs an injured hero and asserts that their effective skill total enters the success calculation.

### Acceptance Criteria
- Resolving a mission with an `Injured` hero uses skill values reduced by 1 in `teamSkillTotals`.
- A `Down` hero is not included in resolution at all (already enforced by state machine).
- A unit test asserts `resolveMissionOutcome` is invoked with effective (post-penalty) skills when at least one participant is injured.
- Result-screen "Skill Comparison" graph reflects effective values.

### Codex Prompt
Read `docs/spec/01-locked-decisions-v1.md` §9 and `docs/spec/02-gameplay-rules-spec-v1.md` §12. In `src/scenes/GameplayScene.ts`, build the participant `RuntimeHero[]` for `resolveMissionOutcome` using `getEffectiveSkillSet(currentSkills, injuryCount)` instead of the base skill set. Add a regression test in `tests/` that fails on the current code and passes on the fix.

---

## T2 — Restore Locked Travel / Resolution / Rest Timer Constants

### Story
As the Product Owner, I want travel, resolution, and rest durations to use the locked spec values, so that pacing matches the design and shifts are not 5-second blurs.

### Problem
`src/systems/travelTimer.ts:6` defines `TEST_MISSION_TIMER_SECONDS = 5` and uses it for **every** distance band, every duration band, and both rest outcomes. Locked Decisions §5 and Gameplay Rules §6, §7, §14 specify 5/10/15s travel, 20-30/30-45/45-60s resolution, 20s success rest, 35s failure rest.

### Scope
- `src/systems/travelTimer.ts` — replace test constants with locked values.
- Update or add tests that assert the locked durations.

### Acceptance Criteria
- `TRAVEL_SECONDS_BY_DISTANCE` returns 5 / 10 / 15.
- `RESOLUTION_SECONDS_BY_DURATION` returns the correct min/max ranges per band.
- `REST_SECONDS_BY_OUTCOME` returns 20 / 35.
- All test overrides removed (no `TEST_*` constants left in production code paths).
- Existing tests updated; new tests assert each locked band.

### Codex Prompt
Restore the locked timing constants in `src/systems/travelTimer.ts` per `docs/spec/01-locked-decisions-v1.md` §5 and `docs/spec/02-gameplay-rules-spec-v1.md` §6/§7/§14. Remove all `TEST_*` exports. Run tests.

---

## T3 — Restore Locked Shift Duration

### Story
As the Product Owner, I want shifts to last 8–12 minutes per the product spec, so that the session pacing experiment matches the validation goal.

### Problem
`src/systems/shiftTimer.ts:4` sets `TEST_SHIFT_DURATION_SECONDS = 3 * 60`. Product Spec §6 specifies 8–12 minute shifts. The MVP cannot validate the dispatch loop's pacing at one-third of the intended length.

### Scope
- `src/systems/shiftTimer.ts`.
- Tune `DEFAULT_SHIFT_DURATION_SECONDS` to the agreed MVP target inside the 8–12 minute range.

### Acceptance Criteria
- `DEFAULT_SHIFT_DURATION_SECONDS` is between 480 and 720.
- `TEST_*` constants removed.
- Smoke test confirms shift completes in expected duration in Active Mode.

### Codex Prompt
Set `DEFAULT_SHIFT_DURATION_SECONDS` in `src/systems/shiftTimer.ts` to a locked value within the 8–12 minute range specified by `docs/spec/00-product-spec-v1.md` §6. Remove `TEST_SHIFT_DURATION_SECONDS`. Confirm gameplay timing.

---

## T4 — Restore Full Scenario Availability per Shift

### Story
As the Product Owner, I want the spawn manager to draw from all 48 scenarios, so that 42 of the 48 scenarios I authored are not dead content.

### Problem
`src/systems/eventSpawnManager.ts:8` declares `TEST_MAX_SCENARIOS_PER_SHIFT = 6`, and `getScenarioSpawnLimit` (line 142) caps the spawn pool at this value. Only the first six scenarios in array order will ever spawn.

### Scope
- `src/systems/eventSpawnManager.ts` — remove the cap; use full scenario count.
- Verify scenario-selection order is randomized rather than index-based, or document deterministic order if intentional.

### Acceptance Criteria
- `getScenarioSpawnLimit` returns `scenarios.length` (or a runtime config-driven cap).
- `TEST_MAX_SCENARIOS_PER_SHIFT` removed.
- Sequential-index spawn replaced with seeded selection (depends on T5).

### Codex Prompt
Remove the `TEST_MAX_SCENARIOS_PER_SHIFT` cap in `src/systems/eventSpawnManager.ts`. Replace sequential `nextScenarioIndex` selection with a seeded shuffle so all 48 scenarios are eligible. Coordinate with T5 (seedable RNG).

---

## T5 — Implement Seedable RNG and Inject at Scene Boundary

### Story
As the Product Owner, I want all gameplay randomness to flow from a single seedable RNG, so that the determinism rule in the gameplay spec is something the game actually has rather than something the docstrings claim.

### Problem
`Math.random()` is the default for every `random` parameter in `src/systems/travelTimer.ts`, `src/systems/missionResolution.ts`, and any spawn selection. The scene never injects a seeded source. Gameplay Rules §19 requires isolated, seeded RNG.

### Scope
- New `src/systems/rng.ts` exporting a seedable PRNG (e.g., mulberry32) and a per-shift factory.
- `GameplayScene` constructs one RNG per shift and injects it into all randomness consumers (resolution duration, outcome roll, scenario selection, event spawn pacing).
- Save/replay seed in profile if useful; minimum: deterministic given seed.

### Acceptance Criteria
- One seeded RNG instance is constructed per shift and reused for all random decisions in that shift.
- No `Math.random()` calls remain in `src/systems/*` or `src/scenes/*`.
- Unit test: same seed + same inputs ⇒ identical resolution outcomes, identical scenario order, identical phase durations.

### Codex Prompt
Create `src/systems/rng.ts` with a seedable PRNG factory. Replace `Math.random()` defaults across `src/systems/travelTimer.ts`, `src/systems/missionResolution.ts`, and `src/systems/eventSpawnManager.ts` (when T4 lands) with injected RNG callable. Wire the scene to construct one RNG per shift. Add a determinism test.

---

## T6 — Implement Phase-Biased Event Spawn Pacing

### Story
As the Product Owner, I want spawn rate and difficulty bias to vary by shift phase (early/mid/late), so that the pacing curve described in the gameplay spec actually exists.

### Problem
Gameplay Rules §4.3 specifies slower spawn / lower difficulty in the first 30%, normal in the middle 40%, faster / higher difficulty in the final 30%. `src/systems/eventSpawnManager.ts:5` uses a flat `EVENT_SPAWN_INTERVAL_SECONDS = 8` regardless of shift phase. `RuntimeScenario.preferredShiftPhase` exists in the schema and is unused.

### Scope
- `src/systems/eventSpawnManager.ts` — derive current shift phase from `shiftTimerRemaining` vs total duration.
- Apply per-phase spawn interval and difficulty-tier weighting using existing `preferredShiftPhase` and `difficultyTier` fields.

### Acceptance Criteria
- Spawn interval varies by phase per spec.
- Scenario selection prefers matching `preferredShiftPhase` when available.
- Tests cover early/mid/late behavior using deterministic RNG (depends on T5).

### Codex Prompt
Implement phase-biased spawn pacing in `src/systems/eventSpawnManager.ts` per `docs/spec/02-gameplay-rules-spec-v1.md` §4.3. Use shift-time elapsed to derive phase. Weight scenario selection by `preferredShiftPhase`/`difficultyTier`. Use the seeded RNG from T5.

---

# P1 — Hot-Path Performance and Memory

## T7 — Replace Per-Frame Render Signature With Revision Counter

### Story
As a player, I want the game to stop hashing its own state to a string 60 times per second, so that GC pauses don't ruin the smoothness of inspection and dispatch.

### Problem
`GameplayScene.getEventRenderSignature` (`src/scenes/GameplayScene.ts:1908`) builds two arrays of strings via `.map(...)`, joins them with `|`, and concatenates with `::` — every frame, only to detect whether marker layout changed. This is GC-intensive dirty-checking by string concat in the hottest possible loop.

### Scope
- `src/systems/eventSpawnManager.ts` — add a `revision` integer; bump on every state mutation that should cause a re-render.
- Same for `travelMissions` (or wrap missions in a managed structure).
- `GameplayScene.update` compares the integer revision against last-rendered revision.

### Acceptance Criteria
- `getEventRenderSignature` removed.
- No string allocations in the dirty-check path.
- Re-render still fires on dispatch, expiration, phase change, and visual-slot change.

### Codex Prompt
In `src/systems/eventSpawnManager.ts`, add a `revision` field that increments on any change to `activeEvents`, `missedEventCount`, or `visualSlot` assignments. Do the same for the travel-mission system. In `GameplayScene.update`, replace the `getEventRenderSignature` string compare with an integer revision compare.

---

## T8 — Eliminate Per-Frame State Cloning in Event Spawn Manager

### Story
As a player, I want the spawn manager to stop allocating fresh state objects every frame, so that the GC has less work to do during a 12-minute shift.

### Problem
`updateEventSpawnState` returns a fresh `{ ...nextState, ... }` every frame even when nothing changed (`src/systems/eventSpawnManager.ts:64`). `expireActiveEvents` (line 88) clones every event with `state.activeEvents.map(event => ({ ...event, ... }))` and then **clones the already-cloned events a second time** at line 95 with `tickedEvents.filter(...).map(event => ({ ...event }))`.

### Scope
- `src/systems/eventSpawnManager.ts` `expireActiveEvents` and `updateEventSpawnState`.
- Choose: either keep the immutable contract (return same reference when nothing changed; mutate only on change) or mutate state in place behind an opaque API. The functional shape is fine; the per-frame churn is not.

### Acceptance Criteria
- When no event expires and no event spawns this tick, `updateEventSpawnState` returns the same reference (or only mutates `spawnTimerRemaining` with no allocation).
- The double-clone in `expireActiveEvents` is removed.
- Tests verify reference equality on no-op ticks.

### Codex Prompt
Refactor `expireActiveEvents` and `updateEventSpawnState` in `src/systems/eventSpawnManager.ts` so that no-op ticks allocate zero objects. Eliminate the double-clone of active events. Preserve the existing immutable shape on tick-with-changes; on no-op return the input reference.

---

## T9 — Eliminate Per-Frame Cloning in Travel Timer System

### Story
As a player, I want the travel timer system to allocate proportionally to actual change, not proportionally to frame count, so that the per-frame baseline is flat instead of garbage-shaped.

### Problem
`updateTravelMissions` (`src/systems/travelTimer.ts:149`) `.map`s every mission to a new object every frame regardless of state change. `updateTravelMission` (line 94) returns `{ ...mission, ... }` even when the only thing that changed is a single timer value. `GameplayScene.updateTravelTimers` (line 1774) builds `new Map(this.travelMissions.map(...))` every frame for phase-change detection.

### Scope
- `src/systems/travelTimer.ts` — return same reference when no phase or timer change is meaningful.
- `GameplayScene.updateTravelTimers` — replace the per-frame Map construction with a previous-phase tracked alongside each mission, or use the revision pattern from T7.

### Acceptance Criteria
- No-op ticks (Inspection mode, or all missions in `OutcomeReady`/`Complete`) allocate zero objects.
- Phase transitions are detected without rebuilding a Map per frame.

### Codex Prompt
In `src/systems/travelTimer.ts`, refactor `updateTravelMission`/`updateTravelMissions` so unchanged missions return their original reference and the array is rebuilt only when at least one mission changed. In `src/scenes/GameplayScene.ts:updateTravelTimers`, replace the per-frame Map with a prev-phase field tracked on each mission or via the revision pattern.

---

## T10 — Cache HUD Strings; Only setText on Actual Change

### Story
As a player, I want HUD text fields to update only when their displayed value changes, so that we stop allocating template-literal strings 60 times per second per timer.

### Problem
`GameplayScene.update` (line 241) and several render helpers call `.setText(\`Shift Timer  ${formatShiftTimer(...)}\`)`, `.setText(\`Active Events  ${count} / ${MAX_ACTIVE_EVENTS}\`)`, `.setText(\`Missed  ${count}\`)`, `.setText(\`Missions T:.. R:.. Pending:.. Back:.. Rest:..\`)`, plus per-event and per-mission timer texts — every frame. None are cached. `Math.ceil(seconds)` only changes once per second.

### Scope
- Wrap each HUD text field with a small helper that compares against the last rendered value.
- Apply to: shift timer, active event count, missed count, mission status, per-event timer, per-mission timer, shift metrics text.

### Acceptance Criteria
- Each text field is updated only when the displayed string differs from the last rendered value.
- No template-literal string is allocated solely to discard it.
- Manual playtest confirms timer behavior unchanged.

### Codex Prompt
Add a small `setTextIfChanged(text, value)` helper. Apply it to every `setText` call inside `GameplayScene.update`, `updateEventMarkerTimers`, `updateMissionMarkerTimers`, `updateMissionStatusText`, and `updateShiftMetricsText`. Where the input to the format function is itself stable across frames (e.g. per-second timer), cache the integer value too and skip the format call.

---

## T11 — Pool Event and Mission Markers

### Story
As a player, I want map markers to reuse Phaser GameObjects instead of being destroyed and rebuilt, so that the map area doesn't allocate ~15+ GameObjects on every dispatch and phase change.

### Problem
`GameplayScene.renderEventMarkers` (line 294) calls `this.eventMarkers?.destroy()` and rebuilds every container, circle, rectangle, and text from scratch on each render-signature change. Max 3 markers + N missions in flight; this is textbook Phaser pool territory.

### Scope
- Build a fixed pool of marker prefabs (3 event slots + N mission slots) in `create()`.
- On render, mutate the pooled containers (position, text, fill, visibility) instead of destroying.

### Acceptance Criteria
- `renderEventMarkers` no longer destroys or recreates containers.
- Marker pool is sized to MAX_ACTIVE_EVENTS + max concurrent missions.
- Visual behavior unchanged.

### Codex Prompt
Refactor `renderEventMarkers`, `createEventMarker`, and `createMissionMarker` in `src/scenes/GameplayScene.ts` to use a fixed pool of marker containers built once in `create()`. Render mutates pooled markers and sets visibility; never destroys them. Drag/click handlers should be installed once on the pool.

---

## T12 — Pool Inspection / Detail / Result / Level-Up / Summary Panels

### Story
As a player, I want modal panels to be hidden and re-shown rather than destroyed and recreated, so that every panel interaction stops allocating dozens of Text/Rectangle objects.

### Problem
`openEventInspection`, `openHeroDetail`, `openMissionResultPanel`, `openLevelUpPanel`, `openEndOfShiftSummaryPanel`, and the inspection hero-card rendering all build full panels (12+ Text objects each, plus rectangles, hit zones, and event listeners) on every open and call `.destroy()` on every close. The structure of each panel is invariant — only the data inside changes.

### Scope
- For each panel type, build the chrome (overlay, background, title, dismiss button, slot frames) once.
- On open, populate text/colors and call `setVisible(true)`.
- Hero cards inside inspection panel: pool 6 hero card containers since the roster is fixed at 6.

### Acceptance Criteria
- Opening any panel allocates zero new Phaser GameObjects after first construction.
- Closing any panel hides instead of destroys.
- Drag-and-drop hero assignment continues to work.

### Codex Prompt
Refactor the six panel-builder methods in `src/scenes/GameplayScene.ts` to construct chrome and content slots once in `create()` (or lazily on first open). Subsequent opens populate text and colors and call `setVisible(true)`; closes call `setVisible(false)`. Pool the 6 inspection hero cards.

---

## T13 — Single-Pass Mission Phase Histogram

### Story
As a player, I want the mission status text to be computed in one pass over the missions array, so that we stop allocating five filtered arrays per frame to count phases.

### Problem
`updateMissionStatusText` (`src/scenes/GameplayScene.ts:1827`) calls `.filter(...).length` five separate times — once per phase — to build a one-line summary. Each filter allocates a fresh array.

### Scope
- Replace with a single `for` loop maintaining five counters.

### Acceptance Criteria
- One pass through `this.travelMissions`.
- No intermediate arrays allocated.
- Output string identical.

### Codex Prompt
Rewrite `updateMissionStatusText` in `src/scenes/GameplayScene.ts` to make a single pass over `this.travelMissions` with five counters. Combine with T10 so the resulting string is only set when changed.

---

## T14 — Stop Per-Frame Reserved Visual Slots Allocation

### Story
As a player, I want visual-slot reservation to use a stable structure, so that we stop allocating an array and a Set per frame for a maximum of 3 elements.

### Problem
`GameplayScene.getReservedMissionVisualSlots` (line 1931) returns `this.travelMissions.map(...)` every frame. `getNextVisualSlot` (`src/systems/eventSpawnManager.ts:146`) builds a fresh `Set` from it on every spawn check.

### Scope
- Track reserved slots as a 3-bit field (bitmask) or a fixed-size boolean[3] maintained by the scene.
- Spawn manager queries the bitmask directly.

### Acceptance Criteria
- No allocations in the spawn-check path under normal ticks.
- Visual slot reservation behavior unchanged.

### Codex Prompt
Replace the array+Set construction in `getReservedMissionVisualSlots` and `getNextVisualSlot` with a bitmask or fixed-size boolean array maintained on the scene as missions enter/leave the map. Update the spawn manager to accept the bitmask.

---

# P2 — Algorithmic / Data Structure

## T15 — Index Bonds by Canonical Pair Key

### Story
As a developer, I want bond lookups to be O(1) keyed by canonical pair, so that the bond system stops walking the array per pair.

### Problem
`BondState[]` is searched linearly throughout: `findBondIndex` in `src/systems/bondProgression.ts:106`, `findBondForPair` in `src/systems/bondBonusCalculator.ts:44`, and `sanitizeBondStates` in `src/systems/playerProfile.ts:177`. The canonical pair-key generator (`getBondKey` at `src/systems/playerProfile.ts:208`) exists but is not used as an index in the runtime path.

### Scope
- Introduce a `BondStore` (or `Map<string, BondState>`) keyed by `getBondKey(a, b)`.
- Convert `awardSharedMissionBondProgress` and `calculateBondBonus` to use the Map directly.
- Persist as array on save; rehydrate as Map on load.

### Acceptance Criteria
- No linear `.find` / `.findIndex` over bonds in the runtime hot path.
- Pure-function tests pass with the new structure.
- Save format unchanged (JSON array of bond pairs).

### Codex Prompt
Replace `BondState[]` linear scans across `src/systems/bondProgression.ts`, `src/systems/bondBonusCalculator.ts`, and `src/systems/playerProfile.ts` with a `Map<canonicalPairKey, BondState>`. Use the existing `getBondKey` generator. Keep the on-disk profile format as an array.

---

## T16 — Index Scenarios and Heroes by ID at Module Load

### Story
As a developer, I want scenario and hero lookups by id to be O(1), so that the scene stops doing linear scans on every result-screen open.

### Problem
`src/scenes/GameplayScene.ts` reaches into `getRuntimeScenarios().find(...)` at lines 506, 679, 1147 and `getRuntimeHeroes().filter(...)` at line 507. The repository even exports `getScenarioById` (`src/content/scenarioRepository.ts:9`) — itself an O(n) `.find`. `getRuntimeHeroes()` is called three times within a single `openMissionResultPanel` invocation.

### Scope
- `src/content/scenarioRepository.ts` and `src/content/heroRepository.ts` build a `Map<id, T>` once at module load.
- `getScenarioById` / `getHeroById` return Map lookups.
- `GameplayScene` uses the `byId` accessors instead of inline `find`.

### Acceptance Criteria
- No `.find(scenario.id === ...)` or `.filter(includes id)` patterns remain in `src/scenes/`.
- `getScenarioById` and `getHeroById` are O(1).
- `getRuntimeHeroes()` called at most once per handler.

### Codex Prompt
In `src/content/scenarioRepository.ts` and `src/content/heroRepository.ts`, build module-level `Map<id, T>` indexes. Add `getScenarioById` and `getHeroById` that return Map lookups. Update `src/scenes/GameplayScene.ts` to use them and to hoist `getRuntimeHeroes()` calls to one per handler.

---

## T17 — Index Travel Missions by Event ID

### Story
As a developer, I want mission lookups by event id to be O(1), so that result-panel handlers stop linearly scanning the missions array.

### Problem
`this.travelMissions.find(m => m.eventId === eventId && m.phase === "OutcomeReady")` appears verbatim at `src/scenes/GameplayScene.ts:503` and `src/scenes/GameplayScene.ts:676`. The parallel `outcomeReadyEventIds: Set<string>` (line 112) is queried only for membership and never as a lookup.

### Scope
- Replace `travelMissions: TravelMission[]` with a `Map<eventId, TravelMission>` (or wrap behind a manager class).
- Remove `outcomeReadyEventIds` (covered partially by T22).

### Acceptance Criteria
- No `.find(m => m.eventId === ...)` patterns remain.
- Mission iteration order is deterministic where it matters (rendering, save).

### Codex Prompt
Replace the `travelMissions: TravelMission[]` field in `src/scenes/GameplayScene.ts` with a `Map<eventId, TravelMission>` (or a `MissionManager` class wrapping one). Update all read sites; eliminate `outcomeReadyEventIds`.

---

## T18 — Drive HeroState From MissionPhase via One Transition Table

### Story
As a developer, I want one source of truth for hero-state transitions during a mission, so that we stop hand-coding five sequential `if` blocks for what is plainly a state table.

### Problem
`updateTravelTimers` (`src/scenes/GameplayScene.ts:1781`) hand-codes five `if (mission.phase === X && previousPhase === Y)` blocks, four of which duplicate an `if (heroState !== "Down") apply(state)` guard. `heroStateMachine.ts:3` declares `HERO_STATE_TRANSITIONS` as a clean lookup table — and the scene never references it.

### Scope
- Define a single `MissionPhase -> HeroState` mapping (data, not code).
- Have the travel system emit `phase-change` events; scene subscribes and applies hero state per the mapping.
- Use `HERO_STATE_TRANSITIONS` to guard the application.

### Acceptance Criteria
- The five `if` blocks in `updateTravelTimers` collapse to one event-driven loop.
- `HERO_STATE_TRANSITIONS` is referenced in the runtime path.
- Behavior unchanged; tests pass.

### Codex Prompt
In `src/systems/travelTimer.ts`, emit a phase-change event when a mission transitions phases. In `src/scenes/GameplayScene.ts`, replace the five sequential `if` blocks in `updateTravelTimers` with a single subscription that applies the corresponding `HeroState` per a data-driven `MissionPhase -> HeroState` map. Use `HERO_STATE_TRANSITIONS` from `heroStateMachine.ts` to validate.

---

## T19 — Replace If-Chain in updateTravelMission With Phase-Handler Map

### Story
As a developer, I want `updateTravelMission` to dispatch phases through one structured handler map, so that adding a sixth phase doesn't require choosing between three different fall-through points.

### Problem
`src/systems/travelTimer.ts:94` short-circuits `OutcomeReady`/`Complete` at the top, then runs four sequential `if` blocks for `Resolving`/`Returning`/`Resting`, with the implicit default handling `Traveling`. Phase logic lives in three locations within one function.

### Scope
- Convert to `Record<MissionPhase, (mission, delta, gameMode, random) => TravelMission>` or a `switch` with explicit `Complete`/`OutcomeReady` cases.

### Acceptance Criteria
- One unambiguous insertion point for new phases.
- All existing tests pass.

### Codex Prompt
Refactor `updateTravelMission` in `src/systems/travelTimer.ts` to a `Record<MissionPhase, handler>` or exhaustive `switch`. Each phase has exactly one handler. No early-return at the top of the function.

---

# P3 — Architecture / Maintainability

## T20 — Extract ShiftRuntime From GameplayScene

### Story
As a developer, I want shift state to live in a testable aggregate outside the Phaser scene, so that the scene becomes a presentation layer and gameplay logic is unit-testable end-to-end.

### Problem
`src/scenes/GameplayScene.ts` is 1984 lines with 35+ instance fields holding hero state, injuries, levels, skills, XP, bond states, six panel references, drag-and-drop state, save/load, formatting helpers, and color helpers. Pure-function unit tests cover the leaf systems but cannot exercise the wiring between them — which is exactly where the T1 (injury penalty) bug lived.

### Scope
- New `src/systems/shiftRuntime.ts` exporting a `ShiftRuntime` aggregate that owns: hero states, injuries, levels, skills, XP, bond states, travel missions, event spawn state, shift metrics, shift timer, game mode.
- Scene observes the aggregate and renders.
- Methods like `dispatch`, `tick`, `dismissResult` are testable without Phaser.

### Acceptance Criteria
- `GameplayScene` shrinks substantially (target: under 800 lines, aspirational).
- A new test exercises a full mock shift through `ShiftRuntime` with no Phaser dependency.
- Behavior unchanged.

### Codex Prompt
Create `src/systems/shiftRuntime.ts` exporting a `ShiftRuntime` aggregate that owns shift-level state currently spread across `GameplayScene` private fields. Move logic methods (`dispatch`, `tick`, `dismissResult`, `applyLevelUp`) to the aggregate. The scene retains only rendering and input. Add a no-Phaser integration test that runs a mock shift through the aggregate.

---

## T21 — Extract Modal Panel Helper

### Story
As a developer, I want a `Modal` helper that builds the standard panel chrome once, so that six panel-builder methods stop reinventing overlay/background/title/dismiss button.

### Problem
`openEventInspection`, `openHeroDetail`, `openMissionResultPanel`, `openLevelUpPanel`, and `openEndOfShiftSummaryPanel` each construct the same modal scaffolding (semi-opaque backdrop, panel rectangle, title text, dismiss button) with copy-pasted style and layout numbers.

### Scope
- New `src/ui/modal.ts` (or `src/scenes/widgets/`) with a `createModal({ width, height, title, onClose })` helper returning typed handles to header, body, and footer regions.
- Rewrite the five panel functions on top of it.

### Acceptance Criteria
- Modal chrome defined in one place.
- All five panels open with consistent visuals.
- No duplicated overlay/background/border code in `GameplayScene`.

### Codex Prompt
Extract a `createModal` helper to a new file under `src/ui/`. Rewrite `openEventInspection`, `openHeroDetail`, `openMissionResultPanel`, `openLevelUpPanel`, and `openEndOfShiftSummaryPanel` to use it. Keep visual output identical.

---

## T22 — Extract UI Theme Constants

### Story
As a developer, I want UI colors and text styles centralized, so that re-skinning the dispatch console is a single-file change rather than a global search-and-replace.

### Problem
Hex literals like `0x142232`, `0x6f8ba1`, `0x8fd6a3`, `0x263d50`, `0xf4c95d`, `0xd85d5d`, `0x12202c`, `0x2b4558` are scattered dozens of times each across `GameplayScene.ts` and `MainMenuScene.ts`. `labelStyle` and `mutedLabelStyle` exist as a half-done abstraction.

### Scope
- New `src/ui/theme.ts` exporting named color and text-style constants.
- Replace hex literals throughout `src/scenes/`.

### Acceptance Criteria
- No raw hex color literals in `src/scenes/` (excluding intentional one-offs documented inline).
- All text styles compose `theme.textStyles.*`.

### Codex Prompt
Create `src/ui/theme.ts` with named color constants (background, panel, border, accent, success, failure, warning, muted) and reusable text-style objects. Replace hex literals in `src/scenes/GameplayScene.ts` and `src/scenes/MainMenuScene.ts` with theme references.

---

## T23 — Reconcile Duplicate Bond-Lookup APIs

### Story
As a developer, I want one bond-lookup API, so that I don't have to remember which function returns -1 vs `undefined` for a missing bond.

### Problem
`findBondIndex` (`src/systems/bondProgression.ts:106`) returns -1; `findBondForPair` (`src/systems/bondBonusCalculator.ts:44`) returns `undefined`. They do the same lookup with two return conventions.

### Scope
- Delete one. Update call sites.
- Likely subsumed by T15 (the Map-based store).

### Acceptance Criteria
- One canonical bond-by-pair lookup function (or Map accessor) remains.

### Codex Prompt
Reconcile `findBondIndex` and `findBondForPair`. Prefer the Map-based store from T15; if T15 is deferred, keep one function returning `BondState | undefined` and update both modules.

---

## T24 — Remove Redundant outcomeReadyEventIds

### Story
As a developer, I want one source of truth for whether a mission is in `OutcomeReady`, so that we don't have a Set field tracking what `mission.phase === "OutcomeReady"` already encodes.

### Problem
`outcomeReadyEventIds: Set<string>` (`src/scenes/GameplayScene.ts:112`) is populated at line 1795 and never queried as a lookup with meaningful logic. The same fact is already on `mission.phase`.

### Scope
- Delete the field and any code maintaining it.
- Phase-driven event handling per T18.

### Acceptance Criteria
- Field removed; no behavioral regression.

### Codex Prompt
Remove `outcomeReadyEventIds` from `src/scenes/GameplayScene.ts`. Replace any membership check with `mission.phase === "OutcomeReady"` derived from the indexed mission map (T17). Delete the now-empty bookkeeping branch in `updateTravelTimers`.

---

## T25 — Replace setData/getData on Hit Zones With Closures

### Story
As a developer, I want drag-and-drop hit zones to capture their data via closure, so that we stop `setData`-ing values we already have in scope and `as`-casting them back out.

### Problem
`GameplayScene.addInspectionHeroCards` (line 1017–1020) stores `homeX`, `homeY`, `heroId`, `card` via `setData` on each hit zone, then `resetInspectionHeroCard` (line 1116) reads them back via `getData(...) as ...`. The variables exist in the enclosing scope; the round-trip is performative and unsafe.

### Scope
- Capture `homeX`, `homeY`, `heroId`, `card` as closure variables.
- Remove `setData`/`getData` calls.

### Acceptance Criteria
- No `setData`/`getData` calls in inspection-hero-card creation or reset.
- Drag-and-drop behavior unchanged.

### Codex Prompt
In `src/scenes/GameplayScene.ts`, refactor `addInspectionHeroCards` and `resetInspectionHeroCard` to capture per-card state via closures instead of `setData`/`getData`. Remove unsafe `as` casts.

---

## T26 — Collapse playerProfile Round-Trip

### Story
As a developer, I want loading a profile to be one normalization pass, so that future readers don't have to chase three nested round-trips through three sanitizers.

### Problem
`loadPlayerProfile` calls `normalizePlayerProfile` (`src/systems/playerProfile.ts:123`), which constructs three separate Maps by iterating `heroes` three times, then calls `runtimeProgressionToProfile`, which calls `sanitizeBondStates` again, which itself falls back to `createInitialBondStates`. The same pair-key gets normalized two or three times.

### Scope
- One pass through heroes producing all three Maps.
- One bond normalization step.
- Direct `PlayerProfile` output.

### Acceptance Criteria
- `normalizePlayerProfile` walks heroes exactly once.
- `sanitizeBondStates` is invoked exactly once per load.
- Existing tests pass; add one to confirm the load result is reference-identical for unchanged stored profiles.

### Codex Prompt
Rewrite `normalizePlayerProfile` in `src/systems/playerProfile.ts` to walk heroes in a single pass and call `sanitizeBondStates` once. Keep public types and storage format unchanged.

---

## T27 — Cache Hero Codename Map at Module Scope

### Story
As a developer, I want the hero codename map to be built once, so that `getHeroBondSummary` doesn't reconstruct it on every detail-panel open.

### Problem
`GameplayScene.getHeroBondSummary` (line 1737) constructs `new Map(getRuntimeHeroes().map(hero => [hero.id, hero.codename]))` on every call.

### Scope
- Cache hero-by-id Map (covered by T16).
- `getHeroBondSummary` reuses the cached Map.

### Acceptance Criteria
- Per-call Map construction removed.

### Codex Prompt
Replace the per-call Map construction in `getHeroBondSummary` with the cached `getHeroById` accessor from T16.

---

## T28 — Compute Mission Rewards Once

### Story
As a developer, I want mission XP and bond previews to share state with the actual application, so that the result panel and the dismissal logic agree by construction rather than by coincidence.

### Problem
`openMissionResultPanel` (line 528-529) calls `awardMissionXp` and `awardSharedMissionBondProgress` to render previews, then `dismissMissionResult` (lines 690, 698) calls them **again** to apply. Pure functions today; brittle the moment either becomes non-pure. Also wasted CPU.

### Scope
- Compute once on transition to `OutcomeReady` (or on result-panel open) and store the computed `MissionResolutionResult` plus reward awards on the mission.
- Apply on dismiss without recomputation.

### Acceptance Criteria
- One invocation of `awardMissionXp` and `awardSharedMissionBondProgress` per mission resolution.
- Preview values match applied values by construction.

### Codex Prompt
Compute mission resolution and reward awards once in `src/scenes/GameplayScene.ts:openMissionResultPanel` and store on the mission (or a parallel results map keyed by `eventId`). `dismissMissionResult` consumes the stored results and applies them. Remove the duplicate compute path.

---

## T29 — Reconcile resetShiftRuntimeState and create

### Story
As a developer, I want shift initialization to happen exactly once per shift start, so that we stop running the same field assignments through two paths simultaneously.

### Problem
`GameplayScene.create` (line 128) calls `resetShiftRuntimeState`, then immediately re-assigns several of the same fields (e.g. `shiftMetrics = createShiftMetrics()` at line 177) that the reset already cleared. `startNextShift` calls `scene.restart()` which invokes `create` again, which calls `resetShiftRuntimeState` again. Two layers of redundant initialization.

### Scope
- `create` is the single initialization path; `resetShiftRuntimeState` is removed or kept only as a private helper called by `create`.
- Remove redundant assignments.

### Acceptance Criteria
- Each shift-start field is assigned exactly once on shift start.
- `scene.restart()` continues to work for next-shift transitions.

### Codex Prompt
Reconcile `create` and `resetShiftRuntimeState` in `src/scenes/GameplayScene.ts`. Make `create` the only initialization path; if `resetShiftRuntimeState` survives, ensure each field is set exactly once and the helper is private. Verify next-shift behavior via `scene.restart()`.

---

# Recommended Order of Attack

1. **T1, T2, T3** — fix correctness before performance; without these the MVP cannot validate its own pacing or rules.
2. **T4, T6, T5** — restore content scope and seedable RNG so spawn pacing can be tuned.
3. **T20** — extract `ShiftRuntime`. This unblocks proper integration testing for the wiring layer that hid T1. Doing it earlier than other refactors is intentional.
4. **T11, T12** — pool markers and panels. Single biggest GC win; visible smoothness improvement.
5. **T7, T8, T9, T10, T13, T14** — the per-frame allocation cleanups. Mostly mechanical once the structure is in place.
6. **T15, T16, T17, T18, T19** — data-structure and state-machine corrections.
7. **T21, T22, T25, T28** — readability and maintenance work suitable for any quiet sprint.
8. **T23, T24, T26, T27, T29** — small hygiene items; bundle into a single cleanup PR.

# Manual Validation After Each Story

For every story:
- Confirm relevant unit tests pass.
- Run a full smoke shift (start → spawn → dispatch → resolve → dismiss → end → level up → save → restart).
- For P0 items, confirm acceptance against the cited spec section.
- For P1 items, take a Chrome DevTools allocation profile during a 60-second active-mode hold; confirm the targeted allocation pattern is gone.
