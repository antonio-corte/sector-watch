# Dispatch Game – MVP Backlog V1

## 1. Purpose

This backlog converts the SDD spec pack into a buildable sequence of vertical slices for Codex.

The goal is to build the MVP incrementally while preserving:
- product alignment
- small testable steps
- minimal drift
- clear validation gates
- visible progress after each slice

This backlog assumes the following spec files exist:

- docs/spec/00-product-spec-v1.md
- docs/spec/01-locked-decisions-v1.md
- docs/spec/02-gameplay-rules-spec-v1.md
- docs/spec/03-ui-ux-spec-v1.md
- docs/spec/04-content-system-spec-v1.md
- docs/spec/05-content-authoring-guide-v1.md
- docs/spec/06-acceptance-criteria-v1.md
- docs/spec/07-open-decisions-register-v1.md

---

## 2. Build Philosophy

Codex should not build the entire game at once.

Each task must:
1. Read the relevant specs.
2. Produce a short implementation plan.
3. Implement the smallest useful vertical slice.
4. Run validation/checks.
5. Summarize changed files.
6. List remaining manual validation items.

The Product Owner validates:
- feel
- clarity
- pacing
- UI readability
- whether the implementation matches intent

Codex validates:
- type correctness
- tests
- schema validation
- file organization
- regressions
- acceptance criteria mapping

---

## 3. Global Definition of Done

A backlog item is done only when:

- It satisfies the acceptance criteria in this backlog item.
- It does not violate Locked Decisions V1.
- Relevant specs are cited in the Codex summary.
- Code compiles.
- Relevant tests/checks pass.
- No unrelated systems were modified.
- Manual validation notes are listed for the Product Owner.

---

## 4. Milestone Overview

### Milestone 0 – Repo and Spec Foundation
Goal: Create the project foundation and enforce spec-driven workflow.

### Milestone 1 – Bootable Phaser Shell
Goal: Get a playable browser shell running with menu and empty gameplay scene.

### Milestone 2 – Content Pipeline
Goal: Load, validate, and transform authored YAML content into runtime data.

### Milestone 3 – Core Gameplay Screen
Goal: Display HUD, city map, and hero roster using real content.

### Milestone 4 – Event Spawn and Inspection
Goal: Spawn events, click into inspection mode, and pause time.

### Milestone 5 – Hero Assignment and Dispatch
Goal: Drag heroes into slots, dispatch them, and lock assignment.

### Milestone 6 – Simulation and State Machine
Goal: Implement travel, resolve, return, rest, injury, and down states.

### Milestone 7 – Mission Resolution and Feedback
Goal: Calculate success, show result screen, reveal hidden data after resolution.

### Milestone 8 – Progression, Bonds, and Save
Goal: Award XP, bond progress, post-shift level-ups, and one-profile persistence.

### Milestone 9 – Shift Scoring and Replay Loop
Goal: Complete full shift loop, grade performance, replay.

### Milestone 10 – MVP Hardening
Goal: Validate content, balance, regression test, polish enough for first playtest.

---

# MILESTONE 0 – REPO AND SPEC FOUNDATION

## M0.1 – Create Project Repository Structure

### Goal
Create the initial repository structure for the Phaser + Vite game and SDD spec pack.

### Scope
Create folders for:
- docs/spec
- src
- src/game
- src/data
- src/content
- src/systems
- src/ui
- src/scenes
- src/types
- scripts
- data/source
- data/runtime
- data/schemas
- .codex

### Acceptance Criteria
- Repository has expected folder structure.
- Spec files are placed in docs/spec.
- Source content folders exist for heroes and scenarios.
- No gameplay systems implemented yet.

### Codex Prompt
Read docs/spec/00-product-spec-v1.md and docs/spec/01-locked-decisions-v1.md. Create the initial repository folder structure for a Phaser + Vite TypeScript game using the SDD layout described in the specs. Do not implement gameplay yet. Add a README section explaining the folder purpose. Summarize the structure and any assumptions.

---

## M0.2 – Install Phaser + Vite + TypeScript

### Goal
Create a working Phaser + Vite TypeScript app.

### Scope
- package.json
- Vite config
- TypeScript config
- Phaser dependency
- dev script
- build script
- simple main entry point

### Acceptance Criteria
- npm install works.
- npm run dev starts local server.
- npm run build completes.
- Browser shows a basic Phaser canvas.

### Codex Prompt
Set up a Phaser + Vite + TypeScript project in this repo. Keep the implementation minimal: a bootable Phaser canvas with a placeholder scene. Add npm scripts for dev, build, typecheck, and lint if practical. Do not add gameplay logic yet. Run available checks and summarize results.

---

## M0.3 – Add Project Guardrails

### Goal
Add local repo instructions so Codex follows the SDD workflow.

### Scope
- AGENTS.md
- .codex/config.toml
- optional .codex/agents placeholder folder
- optional .codex/skills placeholder folder

### Acceptance Criteria
- AGENTS.md states source-of-truth order.
- AGENTS.md requires planning before implementation.
- AGENTS.md forbids invented mechanics.
- Config uses safe local settings.

### Codex Prompt
Create AGENTS.md and .codex/config.toml for this project. The rules must force spec-first work, small vertical slices, validation before completion, and no invented mechanics. Use Locked Decisions V1 as the top rule source. Do not implement gameplay.

---

# MILESTONE 1 – BOOTABLE PHASER SHELL

## M1.1 – Main Menu Scene

### Goal
Create the MVP main menu.

### Scope
- MainMenuScene
- Start Shift button
- New Game button
- basic navigation to GameplayScene

### Acceptance Criteria
- Player can launch the app.
- Player sees Start Shift.
- Player sees New Game.
- Start Shift transitions to gameplay scene.
- New Game can be stubbed but must exist.

### Codex Prompt
Read Product Spec V1 and UI/UX Spec V1. Implement a MainMenuScene with Start Shift and New Game buttons. Start Shift should transition to an empty GameplayScene. New Game may call a placeholder reset function for now. Keep styling minimal but readable. Run checks.

---

## M1.2 – Empty Gameplay Scene With HUD Regions

### Goal
Create the main gameplay screen layout without interactive systems yet.

### Scope
- GameplayScene
- Top HUD region
- city map region
- hero roster region
- placeholder labels

### Acceptance Criteria
- GameplayScene displays three major regions: Top HUD, City Map, Hero Roster.
- Layout matches UI/UX Spec V1 at a rough MVP level.
- No event spawning yet.
- No hero data required yet.

### Codex Prompt
Implement the basic GameplayScene layout according to UI/UX Spec V1. Create visible placeholder regions for Top HUD, City Map Area, and Hero Roster Panel. Do not implement event spawning or dispatch yet. Keep it simple and readable.

---

# MILESTONE 2 – CONTENT PIPELINE

## M2.1 – Import Source YAML Files

### Goal
Place all authored hero and scenario YAML files in the repo.

### Scope
- data/source/heroes
- data/source/scenarios
- content tag registry file

### Acceptance Criteria
- All 6 hero YAML files are present.
- All 4 scenario batch YAML files are present.
- Content tags registry exists.
- Source files are not manually altered except path normalization.

### Codex Prompt
Create the source content folder structure and add placeholders or import existing YAML files for heroes, scenarios, and tag registry. Do not transform content yet. Document expected file locations in README.

---

## M2.2 – Define Runtime Types

### Goal
Create TypeScript types for runtime hero, scenario, tags, and progression data.

### Scope
- HeroDefinition
- ScenarioDefinition
- RuntimeScenario
- SkillSet
- HeroState
- PassiveDefinition
- BondState
- PlayerProfile

### Acceptance Criteria
- Types reflect spec names and constraints.
- All 5 skills are represented.
- Hero states match Locked Decisions V1.
- Types separate source data from runtime data.

### Codex Prompt
Read Content System Spec V1, Gameplay Rules Spec V1, and Locked Decisions V1. Create TypeScript runtime types for heroes, scenarios, skills, passives, hero states, bonds, and player profile data. Keep source types separate from runtime types. Do not implement gameplay logic yet.

---

## M2.3 – Add Schema Validation

### Goal
Validate source YAML before runtime use.

### Scope
- JSON schemas for hero source, scenario source, tag registry
- validation script
- npm script: validate:content

### Acceptance Criteria
- Validation command exists.
- Missing required fields fail validation.
- Invalid skills fail validation.
- Invalid tags fail validation.
- Current known missing tags are reported clearly if source files are not yet tagged.

### Codex Prompt
Implement content validation according to Content System Spec V1 and Validation Rules V1. Add JSON schemas and a scripts/validate-content.ts script. The script should load source YAML, validate required fields, and report clear errors. Add npm script validate:content. Do not load content into gameplay yet.

---

## M2.4 – Add Scenario Tags

### Goal
Update all 48 scenarios with MVP tags from Content Tags V1.

### Scope
- Add tags to every scenario.
- Ensure tags come only from registry.
- Preserve authoring metadata.

### Acceptance Criteria
- Every scenario has non-empty tags.
- All tags validate.
- No invalid tags.
- Passive tags can match scenario tags.

### Codex Prompt
Using Content Tags V1 and Content Authoring Guide V1, add tags to all scenario YAML entries. Do not change clue text or hidden requirements unless required to fix validation errors. After editing, run validate:content and summarize any warnings.

---

## M2.5 – Transform YAML to Runtime JSON

### Goal
Generate clean runtime content files from source YAML.

### Scope
- transform-content.ts
- runtime heroes JSON
- runtime scenarios JSON
- strips authoring-only fields

### Acceptance Criteria
- data/runtime/heroes.json is generated.
- data/runtime/scenarios.json is generated.
- authoring-only fields are excluded.
- runtime JSON is deterministic.
- validation runs before transformation.

### Codex Prompt
Implement a content transformation script according to Content Transformation Spec V1. It should validate source YAML first, strip authoring-only fields, normalize IDs/tags/skills, and output runtime JSON files. Add npm script build:content. Run validate:content and build:content.

---

# MILESTONE 3 – CORE GAMEPLAY SCREEN

## M3.1 – Load Runtime Heroes Into Game

### Goal
Render hero roster from runtime data.

### Scope
- load heroes JSON
- create hero roster cards
- show portrait placeholder, codename, state, XP bar

### Acceptance Criteria
- All 6 heroes appear.
- Each hero card shows codename.
- Each hero starts Ready.
- XP bar is visible.
- State is visible.

### Codex Prompt
Load runtime hero data into GameplayScene and render the hero roster according to UI/UX Spec V1. Use placeholder portraits if no art exists. Each card must show codename, state, and XP bar. All heroes start in Ready state.

---

## M3.2 – Hero Detail Window

### Goal
Allow player to inspect hero details.

### Scope
- click hero card
- detail modal/panel
- show level, XP, current skills, passive, injuries, bonds

### Acceptance Criteria
- Clicking hero opens detail.
- Detail shows all five skills.
- Detail shows passive text.
- Detail shows current state.
- Detail shows level and XP.
- Detail can be closed.

### Codex Prompt
Implement Hero Detail Window according to UI/UX Spec V1. It should open when clicking a hero card and show all required hero fields. Keep bonds simple for now, showing Level 0 with all other heroes if no progress exists. Do not implement dispatch yet.

---

## M3.3 – HUD Shift Timer

### Goal
Add basic shift timer display.

### Scope
- shift timer starts at MVP default
- displays countdown
- can be paused/resumed by state manager later

### Acceptance Criteria
- Timer appears in Top HUD.
- Timer counts down in Active Mode.
- Timer can be paused by a game mode flag.
- Timer does not reach negative values.

### Codex Prompt
Implement the Top HUD shift timer. It should count down only when the game is in Active Mode. Create a simple game mode flag with Active and Inspection states, but do not implement inspection UI yet. Add tests or isolated logic where practical.

---

# MILESTONE 4 – EVENT SPAWN AND INSPECTION

## M4.1 – Load Runtime Scenarios

### Goal
Load scenario runtime content for use by spawn manager.

### Scope
- load scenarios JSON
- runtime scenario repository/service
- basic filtering by preferred shift phase

### Acceptance Criteria
- Runtime scenarios load successfully.
- Scenario count is visible in debug/log.
- Data includes clue, slots, distance band, duration band, hidden requirements, tags.

### Codex Prompt
Load runtime scenarios into a ScenarioRepository or equivalent service. Do not spawn them yet. Confirm the repository can return scenario definitions and filter by phase or difficulty if those fields exist.

---

## M4.2 – Event Spawn Manager

### Goal
Spawn up to 3 active events on the visual city map.

### Scope
- event spawn manager
- active event list
- basic spawn timer
- max 3 active events
- event markers

### Acceptance Criteria
- Events appear on the map.
- Never more than 3 active events.
- Each event marker shows slot count, distance band, and timer.
- Event marker position is visual only.

### Codex Prompt
Implement Event Spawn Manager according to Gameplay Rules Spec V1. Spawn events from runtime scenarios onto the visual city map. Enforce max 3 active events. Render event markers with slot count, distance band, and expiration timer. Keep spawn pacing simple but structured.

---

## M4.3 – Event Expiration

### Goal
Events expire when ignored.

### Scope
- expiration timer
- remove expired event
- increment missed count

### Acceptance Criteria
- Event timers count down in Active Mode.
- Events expire at zero.
- Expired events are removed.
- Missed count increments.
- Timers pause during Inspection Mode once inspection exists.

### Codex Prompt
Implement event expiration logic. Active event timers should decrement only in Active Mode. When an event expires, remove it and increment missed event count. Add basic tests for expiration if practical.

---

## M4.4 – Event Inspection Mode

### Goal
Click event to open inspection UI and pause time.

### Scope
- event inspection panel/modal
- game mode switches to Inspection
- timer freeze
- cancel/back button

### Acceptance Criteria
- Clicking event opens inspection.
- Shift timer stops.
- Event timer stops.
- No hero state timers advance.
- Cancel closes inspection and resumes time.
- Only one event can be inspected at a time.

### Codex Prompt
Implement Event Inspection Mode. When the player clicks an active event, open an inspection panel with clue text, distance band, slot count, and timer. Switch game mode to Inspection and freeze all timers. Cancel closes inspection and resumes Active Mode. Do not implement hero assignment yet.

---

# MILESTONE 5 – HERO ASSIGNMENT AND DISPATCH

## M5.1 – Assignment Slots

### Goal
Display event slots in inspection mode.

### Scope
- slot UI
- number of slots based on event
- empty slot state

### Acceptance Criteria
- Inspection shows 1–3 slots based on event slot_count.
- Slots are visually clear.
- Empty slots can accept hero cards later.

### Codex Prompt
Add assignment slots to Event Inspection Mode. The number of slots must match the selected event slot_count. Do not implement drag-and-drop yet.

---

## M5.2 – Drag Hero Into Slot

### Goal
Assign available heroes by drag-and-drop.

### Scope
- draggable hero cards in inspection mode
- drop into slot
- assigned hero displayed in slot

### Acceptance Criteria
- Ready heroes can be dragged into slots.
- Injured heroes can be dragged into slots.
- Unavailable heroes cannot be assigned.
- Same hero cannot be assigned twice.
- Assigned heroes remain visible in roster as assigned/pending.

### Codex Prompt
Implement drag-and-drop hero assignment in Event Inspection Mode. Ready and Injured heroes may be assigned. Traveling, Resolving, Returning, Resting, and Down heroes may not be assigned. Prevent duplicate assignment. Do not dispatch yet.

---

## M5.3 – Remove Assigned Hero

### Goal
Allow pre-dispatch removal.

### Scope
- drag out of slot
- optional remove button
- re-enable hero in roster

### Acceptance Criteria
- Assigned hero can be removed before dispatch.
- Slot becomes empty.
- Hero becomes assignable again.
- No dispatch lock happens until Dispatch button is clicked.

### Codex Prompt
Implement removal of assigned heroes before dispatch. The player should be able to drag a hero out of a slot or use a simple remove control. Ensure this does not affect hero state until dispatch is confirmed.

---

## M5.4 – Dispatch Button

### Goal
Confirm assignment and transition heroes to Traveling.

### Scope
- dispatch button enabled with at least 1 hero
- closes inspection
- resumes time
- locks assignment
- marks event dispatched

### Acceptance Criteria
- Dispatch disabled with zero heroes.
- Dispatch enabled with one or more heroes.
- Player can dispatch fewer than max slots.
- Assigned heroes enter Traveling.
- Event becomes dispatched/resolving and no longer inspectable as active/unassigned.
- Time resumes.

### Codex Prompt
Implement the Dispatch action according to Locked Decisions V1. Dispatch is enabled if at least one hero is assigned, even if not all slots are filled. On dispatch, close inspection, resume time, set assigned heroes to Traveling, and lock the assignment.

---

# MILESTONE 6 – SIMULATION AND STATE MACHINE

## M6.1 – Hero State Machine

### Goal
Create strict hero state transitions.

### Scope
- Ready
- Traveling
- Resolving
- Returning
- Resting
- Injured
- Down

### Acceptance Criteria
- Each hero has exactly one state.
- Invalid transitions are prevented or logged.
- State transitions match Gameplay Rules Spec V1.

### Codex Prompt
Implement a Hero State Machine according to Locked Decisions V1 and Gameplay Rules Spec V1. Enforce valid transitions and provide a simple API for systems to move heroes through Ready, Traveling, Resolving, Returning, Resting, Injured, and Down.

---

## M6.2 – Travel Timers

### Goal
Move dispatched heroes through travel.

### Scope
- travel timer based on distance band
- transition Traveling to Resolving

### Acceptance Criteria
- Near = 5 seconds.
- Mid = 10 seconds.
- Far = 15 seconds.
- Travel timers tick only in Active Mode.
- When all assigned heroes arrive, mission resolution timer starts.

### Codex Prompt
Implement travel timers for dispatched heroes. Travel time must use distance bands only. When travel completes, transition heroes from Traveling to Resolving and start the mission resolution timer for the event.

---

## M6.3 – Mission Duration Timers

### Goal
Run mission resolution duration.

### Scope
- duration bands Fast, Standard, Heavy
- transition to outcome resolution

### Acceptance Criteria
- Fast resolves in 20–30 seconds.
- Standard resolves in 30–45 seconds.
- Heavy resolves in 45–60 seconds.
- Timers tick only in Active Mode.
- Outcome resolution triggers when timer reaches zero.

### Codex Prompt
Implement mission duration timers according to Gameplay Rules Spec V1. Use explicit randomness only for choosing a duration inside the band. Ensure timers pause in Inspection Mode and trigger outcome resolution at zero.

---

## M6.4 – Return and Rest

### Goal
Return heroes to availability after mission.

### Scope
- return timer mirrors travel time
- rest after return
- success/failure rest durations

### Acceptance Criteria
- Return time equals outbound travel time.
- After return, heroes enter Resting.
- Success rest = 20 seconds.
- Failure rest = 35 seconds.
- After rest, non-down heroes become Ready.

### Codex Prompt
Implement return and rest systems. After mission resolution, heroes return for the same duration as outbound travel, then rest. Rest duration depends on success or failure. After rest, available heroes return to Ready unless Down.

---

## M6.5 – Injury and Down States

### Goal
Apply failure consequences.

### Scope
- first injury = -1 to all skills
- second injury = Down
- reset at shift end

### Acceptance Criteria
- Failed event injures all participating heroes.
- First injury applies -1 to all skills for current shift.
- Second injury makes hero Down.
- Down heroes cannot be assigned.
- End of shift clears injuries and Down state.

### Codex Prompt
Implement injury and Down logic. On failure, each participating hero receives an injury. First injury applies -1 to all skills for the rest of the shift. Second injury makes the hero Down for the rest of the shift. Ensure shift end clears injuries and restores heroes.

---

# MILESTONE 7 – MISSION RESOLUTION AND FEEDBACK

## M7.1 – Success Calculator

### Goal
Implement exact success formula.

### Scope
- team skill totals
- event requirements
- capped skill coverage ratios
- required skill graph area coverage
- passive bonus
- bond bonus
- clamp 0% to 100%

### Acceptance Criteria
- Calculates capped coverage ratio per skill.
- Hero skill above a scenario requirement does not increase that skill's coverage.
- Base score equals covered required graph area divided by required graph area.
- Adds passive and bond bonus.
- Clamps final score between 0.0 and 1.0.
- Function is unit-tested.

### Codex Prompt
Implement the Success Calculator as a pure function according to Gameplay Rules Spec V1. Include unit tests for capped coverage ratios, area coverage, clamping, passive bonus, bond bonus, and final score. Do not connect to UI yet.

---

## M7.2 – Passive Bonus Calculation

### Goal
Apply tag-driven passives.

### Scope
- event tags
- hero passive tags
- bonus amount
- no custom logic

### Acceptance Criteria
- Passive triggers if event tags intersect hero passive tags.
- Bonus is included in success calculation.
- Invalid passive tags fail validation.
- No custom passive logic exists.

### Codex Prompt
Implement tag-driven passive calculation. Passive triggers when event.tags intersects passive.tags. Keep the MVP implementation generic and data-driven. Add tests for matching and non-matching tags.

---

## M7.3 – Bond Bonus Calculation

### Goal
Apply highest bonded pair bonus.

### Scope
- identify hero pairs in team
- read bond levels
- highest pair only
- +5% per level

### Acceptance Criteria
- Bond level 0 gives 0%.
- Level 1 gives +5%.
- Level 2 gives +10%.
- Level 3 gives +15%.
- Multiple pairs do not stack.
- Highest pair only applies.

### Codex Prompt
Implement bond bonus calculation according to Locked Decisions V1. For a dispatched team, evaluate all pairs and apply only the highest bond level bonus. Add tests for no bond, single pair, and multiple pairs.

---

## M7.4 – Outcome Roll and Result Object

### Goal
Resolve success/failure and create a full result object.

### Scope
- roll RNG
- success/failure
- final chance
- bonus breakdown
- skill comparison data

### Acceptance Criteria
- Outcome uses final_score and RNG.
- Result object includes final chance.
- Result object includes passive contribution.
- Result object includes bond contribution.
- Result object includes required/team skill graph data.
- Result object is suitable for UI rendering.

### Codex Prompt
Connect the Success Calculator to mission resolution. Generate a result object containing success/failure, final success chance, required skills, team skills, passive bonus, bond bonus, and participating heroes. Keep RNG isolated and testable.

---

## M7.5 – Result Screen

### Goal
Show post-event outcome feedback.

### Scope
- result modal
- success/failure
- skill graph
- final chance
- bonus breakdown
- XP/bond/injury info

### Acceptance Criteria
- Result screen appears after mission resolves.
- Hidden requirements are revealed.
- Final success chance shown.
- Passive and bond bonuses shown.
- Skill comparison is visible.
- Player can dismiss result.

### Codex Prompt
Implement Result Screen according to UI/UX Spec V1. It should display success/failure, required vs team skill comparison, final success chance, passive bonus, bond bonus, XP gained, bond progress, and injury result. Player dismisses manually.

---

# MILESTONE 8 – PROGRESSION, BONDS, AND SAVE

## M8.1 – XP Award System

### Goal
Award XP for successful missions.

### Scope
- XP gained only on success
- XP pool derived from event slot count
- XP split across locked mission participants using integer rounding up
- store pending shift XP
- apply to profile at shift end or track during shift

### Acceptance Criteria
- Success grants XP to participating heroes.
- Failure grants no XP.
- Missed events grant no XP.
- 1-slot events award a 625 XP pool.
- 2-slot events award a 1125 XP pool.
- 3-slot events award a 1625 XP pool.
- XP is split with `ceil(pool / participating hero count)`.
- Level 12 heroes do not accumulate more XP.
- XP persists after shift save.
- XP is visible on hero cards.

### Codex Prompt
Implement XP award logic. XP is awarded only on successful missions to participating heroes. Derive the XP pool from event slot count using Locked Decisions V1, split it across locked mission participants with integer rounding up, store XP in the player profile or pending shift progression, and update hero card XP bars. Do not award XP for failures, misses, or Level 12 heroes.

---

## M8.2 – Bond Progress System

### Goal
Award bond points for successful shared missions.

### Scope
- all hero pairs in successful team
- +1 bond point
- thresholds 3, 9, 18

### Acceptance Criteria
- Successful mission with 2+ heroes increments each pair by +1 point.
- Failure gives no bond progress.
- Bond levels derive from thresholds.
- Bond level displayed in hero detail.

### Codex Prompt
Implement bond progression. On successful missions, each participating hero pair gains +1 bond point. Bond levels are derived from thresholds 3, 9, and 18. Update Hero Detail Window to show current bond levels.

---

## M8.3 – End-of-Shift Level-Up Flow

### Goal
Apply post-shift skill upgrades.

### Scope
- detect eligible level-ups
- show hero and skills
- choose one skill
- +1 permanently
- enforce Level 12 cap
- enforce skill cap 10

### Acceptance Criteria
- Level-up choices appear only after shift ends.
- Player chooses one skill per level gained.
- Skill increases by +1.
- Skills at 10 cannot be selected.
- Level 12 heroes receive no further level-up choices.
- Upgrade persists.
- Skill cap is respected.

### Codex Prompt
Implement post-shift Level-Up Flow according to UI/UX Spec V1 and Locked Decisions V1. If a hero qualifies for a level-up using the locked XP curve, show the hero, current skills, and allow one skill choice. Apply +1 permanently, prevent skills from exceeding 10, stop progression at Level 12, and save after completion.

---

## M8.4 – One-Profile Save System

### Goal
Persist progression after every shift.

### Scope
- local storage or file-like browser persistence
- one profile only
- save after shift
- New Game reset

### Acceptance Criteria
- XP persists between browser sessions.
- Levels persist.
- Skill upgrades persist.
- Bonds persist.
- New Game resets all progression.
- Save occurs after every shift.

### Codex Prompt
Implement one-profile persistence for MVP using browser localStorage unless another simple approach is already present. Save XP, levels, skill upgrades, and bond progress after every shift. Implement New Game reset from Main Menu.

---

# MILESTONE 9 – SHIFT SCORING AND REPLAY LOOP

## M9.1 – Shift Metrics

### Goal
Track shift-level performance.

### Scope
- successes
- failures
- misses
- total injuries
- XP gained
- bond progress gained

### Acceptance Criteria
- Metrics update during shift.
- Metrics reset at start of new shift.
- End-of-shift summary reads metrics.

### Codex Prompt
Implement shift metrics tracking. Track successful events, failed events, missed events, total injuries, XP gained, and bond progress gained for the current shift. Reset metrics at shift start and show them at shift end.

---

## M9.2 – Shift Grade

### Goal
Assign S/A/B/C/D grade.

### Scope
- locked MVP grade formula
- based only on successes, failures, and misses
- percentage of total missions per shift

### Acceptance Criteria
- Grade appears at end of shift.
- S is awarded only for a perfect shift.
- A is awarded for a non-perfect shift with no failures.
- B/C/D are based on success percentage once failures exist.
- Injuries, XP, and bond progress do not affect grade.
- Formula is documented.

### Codex Prompt
Implement the locked MVP shift grade formula from Locked Decisions V1. Grade uses only successes, failures, and misses. S requires 100% success. A requires no failures but at least one miss. When failures exist, B is at least 70% success, C is at least 50% success, and D is below 50% success. Document the formula in code comments.

---

## M9.3 – End-of-Shift Summary

### Goal
Show full shift summary.

### Scope
- summary screen
- metrics
- grade
- XP
- bonds
- level-up entry point
- replay/start next shift

### Acceptance Criteria
- Shift ends when timer reaches zero.
- Summary screen appears.
- Player sees grade and metrics.
- Player can proceed to level-ups.
- Player can start another shift after completion.

### Codex Prompt
Implement End-of-Shift Summary. When the shift timer reaches zero, stop gameplay, show final grade, successes, failures, misses, total injuries, XP gained, and bond progress. Then guide player into level-up flow if needed and allow starting another shift.

---

# MILESTONE 10 – MVP HARDENING

## M10.1 – Full Content Validation Pass

### Goal
Ensure all source content is valid.

### Scope
- all heroes
- all scenarios
- tag registry
- runtime transform

### Acceptance Criteria
- validate:content passes.
- build:content passes.
- no invalid tags.
- all scenarios have tags.
- all passives map to valid tags.

### Codex Prompt
Run a full content validation and transformation pass. Fix only schema or content formatting issues required for validation. Do not rewrite clue text, hidden requirements, or balance unless explicitly necessary. Summarize all changes.

---

## M10.2 – Full Shift Smoke Test

### Goal
Validate one complete shift.

### Scope
- start shift
- spawn events
- inspect
- assign
- dispatch
- resolve
- result
- summary
- level-up
- save

### Acceptance Criteria
- Player can complete one full shift without errors.
- No broken states after shift.
- Save persists.
- New Game resets.

### Codex Prompt
Perform a full MVP smoke test by reviewing and, where possible, running the app. Verify the player can start a shift, inspect events, assign heroes, dispatch, resolve missions, see results, complete shift, level up, save, replay, and reset with New Game. Fix blocking issues only.

---

## M10.3 – Regression Test Suite

### Goal
Add tests for core rules.

### Scope
- success calculator
- passive matching
- bond bonus
- bond progression
- injury logic
- hero state transitions
- event timer pause behavior

### Acceptance Criteria
- Tests cover core deterministic logic.
- Tests pass.
- Test names map to spec rules.

### Codex Prompt
Create or expand the regression test suite for the core game rules. Cover success calculation, passive matching, bond bonus, bond progression, injury logic, state transitions, and timer pause behavior. Ensure tests are deterministic and mapped to spec rules.

---

## M10.4 – First Playtest Build

### Goal
Prepare MVP for human validation.

### Scope
- dev build
- known issues list
- playtest checklist
- PO validation form

### Acceptance Criteria
- App builds.
- Playtest checklist exists.
- Known issues documented.
- PO can validate core loop.

### Codex Prompt
Prepare the first playtest build. Ensure npm run build passes, create a short playtest checklist based on Acceptance Criteria V1, and document known issues. Do not add new features.

---

# 5. Recommended Build Order

For the fastest useful progress:

1. M0.1 Repo Structure
2. M0.2 Phaser + Vite
3. M1.1 Main Menu
4. M1.2 Gameplay Layout
5. M2.2 Runtime Types
6. M2.3 Schema Validation
7. M2.4 Add Scenario Tags
8. M2.5 Transform YAML
9. M3.1 Hero Roster
10. M3.2 Hero Detail
11. M4.2 Event Spawn
12. M4.4 Inspection Mode
13. M5.2 Drag Assignment
14. M5.4 Dispatch
15. M6.1 State Machine
16. M6.2 Travel
17. M6.3 Mission Duration
18. M7.1 Success Calculator
19. M7.5 Result Screen
20. M8.1 XP
21. M8.2 Bonds
22. M9.3 End-of-Shift
23. M10.2 Full Shift Smoke Test

---

# 6. Product Owner Validation Checklist

After each meaningful slice, the Product Owner should answer:

1. Does this match the spec?
2. Did Codex invent anything?
3. Is the UI understandable?
4. Is the interaction awkward?
5. Is the game becoming easier to extend?
6. Is this ready to commit?

If any answer is no, create a follow-up bug or refinement item.

---

# 7. First Codex Session Recommendation

Start with this exact prompt:

Read the full spec pack in docs/spec before making changes. Then implement backlog item M0.1 only from docs/spec/09-mvp-backlog-v1.md. Do not implement gameplay. Produce a short plan first, then create the folder structure and README notes. After implementation, summarize changed files and confirm which acceptance criteria are satisfied.

---

# 8. Backlog Status Table

| ID | Title | Status | Priority |
|---|---|---|---|
| M0.1 | Create Project Repository Structure | Ready | P0 |
| M0.2 | Install Phaser + Vite + TypeScript | Ready | P0 |
| M0.3 | Add Project Guardrails | Ready | P0 |
| M1.1 | Main Menu Scene | Ready | P0 |
| M1.2 | Empty Gameplay Scene With HUD Regions | Ready | P0 |
| M2.1 | Import Source YAML Files | Ready | P0 |
| M2.2 | Define Runtime Types | Ready | P0 |
| M2.3 | Add Schema Validation | Ready | P0 |
| M2.4 | Add Scenario Tags | Ready | P0 |
| M2.5 | Transform YAML to Runtime JSON | Ready | P0 |
| M3.1 | Load Runtime Heroes Into Game | Ready | P1 |
| M3.2 | Hero Detail Window | Ready | P1 |
| M3.3 | HUD Shift Timer | Ready | P1 |
| M4.1 | Load Runtime Scenarios | Ready | P1 |
| M4.2 | Event Spawn Manager | Ready | P1 |
| M4.3 | Event Expiration | Ready | P1 |
| M4.4 | Event Inspection Mode | Ready | P1 |
| M5.1 | Assignment Slots | Ready | P1 |
| M5.2 | Drag Hero Into Slot | Ready | P1 |
| M5.3 | Remove Assigned Hero | Ready | P1 |
| M5.4 | Dispatch Button | Ready | P1 |
| M6.1 | Hero State Machine | Ready | P1 |
| M6.2 | Travel Timers | Ready | P1 |
| M6.3 | Mission Duration Timers | Ready | P1 |
| M6.4 | Return and Rest | Ready | P1 |
| M6.5 | Injury and Down States | Ready | P1 |
| M7.1 | Success Calculator | Ready | P1 |
| M7.2 | Passive Bonus Calculation | Ready | P1 |
| M7.3 | Bond Bonus Calculation | Ready | P1 |
| M7.4 | Outcome Roll and Result Object | Ready | P1 |
| M7.5 | Result Screen | Ready | P1 |
| M8.1 | XP Award System | Ready | P2 |
| M8.2 | Bond Progress System | Ready | P2 |
| M8.3 | End-of-Shift Level-Up Flow | Ready | P2 |
| M8.4 | One-Profile Save System | Ready | P2 |
| M9.1 | Shift Metrics | Ready | P2 |
| M9.2 | Shift Grade | Ready | P2 |
| M9.3 | End-of-Shift Summary | Ready | P2 |
| M10.1 | Full Content Validation Pass | Ready | P2 |
| M10.2 | Full Shift Smoke Test | Ready | P2 |
| M10.3 | Regression Test Suite | Ready | P2 |
| M10.4 | First Playtest Build | Ready | P2 |
