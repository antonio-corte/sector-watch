# Sector Watch - V2 UI Backlog V1

## 1. Purpose

This backlog converts the approved V2 visual direction into small reviewable UI polish tasks.

V2 is focused on visual polish, readability, and presentation. It must not change gameplay mechanics, scenario balance, hero stats, progression rules, or content YAML unless explicitly approved by the Product Owner.

---

## 2. Required Specs

Before implementing any V2 UI backlog item, read:

1. `docs/spec/01-locked-decisions-v1.md`
2. `docs/spec/00-product-spec-v1.md`
3. `docs/spec/02-gameplay-rules-spec-v1.md`
4. `docs/spec/10-v2-visual-direction-v1.md`
5. `docs/spec/03-ui-ux-spec-v1.md`
6. `docs/spec/06-acceptance-criteria-v1.md`
7. `docs/spec/08-art-asset-pipeline-v1.md`
8. this backlog item

If documents conflict, follow `AGENTS.md`.

---

## 3. V2 Definition of Done

Each V2 UI backlog item is done only when:

- it satisfies the item acceptance criteria
- it does not violate Locked Decisions V1
- it preserves V1 gameplay behavior
- it uses approved assets through the asset manifest
- it does not hardcode runtime asset paths
- it keeps UI readable at desktop gameplay size
- relevant checks pass
- changed files are summarized
- Product Owner manual validation items are listed

Do not combine multiple V2 backlog items unless explicitly approved.

---

## 4. V2 Build Order

Recommended order:

1. V2.1 - Visual System Foundation
2. V2.2 - Main Menu Visual Refresh
3. V2.3 - Gameplay Frame and Top HUD Polish
4. V2.4 - Satellite City Map Treatment
5. V2.5 - Event Marker Countdown Gauge
6. V2.6 - Portrait-Led Hero Roster
7. V2.7 - Hero Profile HR Dossier
8. V2.8 - Event Inspection Mission File
9. V2.9 - Result Screen Data-First Polish
10. V2.10 - End-of-Shift and Level-Up Polish
11. V2.11 - V2 Visual QA and Readability Pass

---

# V2.1 - Visual System Foundation

## Goal

Create the shared visual foundation for V2 UI polish.

## Scope

- shared colors for dark-blue console base
- hero accent color mapping if needed
- text styles
- panel and border styles
- spacing constants
- reusable UI helper functions or components consistent with the current architecture

## Acceptance Criteria

- Existing screens still render.
- Shared visual constants or helpers exist.
- The foundation supports dark-blue command console styling.
- No gameplay behavior changes.
- No source YAML changes.

## Product Owner Validation

- Confirm the base visual language feels like Dispatch V2.
- Confirm the foundation does not look too military, too busy, or too sterile.

---

# V2.2 - Main Menu Visual Refresh

## Goal

Refresh the main menu so it matches the V2 visual direction.

## Scope

- use approved visual direction from `main.png`
- keep Start Shift and New Game
- use the approved Sector Watch logo in the lower center
- place stylized command-console buttons on the side of the logo
- use a black lower command strip and keep the upper `main.png` art unobscured
- keep menu readable and fast

## Acceptance Criteria

- Player can start a shift.
- Player can access New Game behavior.
- Menu uses V2 dark-blue superhero dispatch direction.
- Menu uses approved branding through the asset manifest.
- Buttons are readable, visibly interactive, and styled beyond plain text controls.
- The upper `main.png` artwork remains the primary unobscured visual.
- No gameplay systems are changed.

## Product Owner Validation

- Confirm the menu feels like the entry point to a superhero dispatch office.
- Confirm the approved art style is respected without clutter.
- Confirm the Sector Watch logo placement and button style are approved.

---

# V2.3 - Gameplay Frame and Top HUD Polish

## Goal

Polish the main gameplay frame and top HUD into a clean operations workstation.

## Scope

- reduce debug-strip feeling
- improve shift timer presentation
- improve active event, missed, and status readability
- group secondary counters more cleanly
- preserve required information

## Acceptance Criteria

- Shift timer remains visible.
- Shift timer may be shown as a compact map overlay instead of a full top HUD.
- Active event count and missed count are no longer required as persistent HUD metrics unless re-approved by the Product Owner.
- Inspection pause remains visible when applicable.
- No timers or gameplay behavior are changed.

## Product Owner Validation

- Confirm the HUD is readable at a glance.
- Confirm it feels operational, not placeholder/debug-heavy.

---

# V2.4 - Satellite City Map Treatment

## Goal

Replace the placeholder map feel with a satellite-style city command map treatment.

## Scope

- city-scale tactical board
- readable map contrast behind event markers
- subtle grid or scanline treatment only if clear
- manifest-driven map asset usage
- preserve map as visual-only

## Acceptance Criteria

- Map supports up to 3 active events clearly.
- Map does not imply exact pathfinding or exact travel distance.
- Event markers remain readable.
- Map asset references go through the manifest.
- No distance band rules are changed.

## Product Owner Validation

- Confirm the map feels like a small city or city district.
- Confirm it feels scalable toward future state/country/world scope.
- Confirm it is not too busy behind markers.

---

# V2.5 - Event Marker Countdown Gauge

## Goal

Upgrade event markers with a circular countdown gauge.

## Scope

- keep strong exclamation-mark marker direction
- remove visible second countdown text from the marker itself
- add circular gauge around marker
- gauge drains as expiration time decreases
- urgency color changes remain or improve
- marker selection and hover remain clear

## Acceptance Criteria

- Events remain clickable/selectable.
- Player can distinguish active events.
- Countdown urgency is understandable without seconds printed on the marker.
- Inspection still shows required event information.
- Event expiration behavior is unchanged.

## Product Owner Validation

- Confirm the drain gauge is immediately understandable.
- Confirm the marker remains sharp and readable on the map.
- Confirm urgency color is clear without becoming visually noisy.

---

# V2.6 - Portrait-Led Hero Roster

## Goal

Rebuild hero roster cards so approved portraits are the primary visual read.

## Scope

- display approved non-injured portraits for available heroes
- display each hero's approved injured portrait when the hero state is Injured
- display each hero's approved down portrait when the hero state is Down
- use manifest-backed portrait resolution for hero/state combinations
- place the roster as a large horizontal portrait strip at the bottom of gameplay
- show codename
- show state/status clearly in a solid top bar outside the portrait
- show XP progress in a solid bottom bar outside the portrait
- show level in front of the XP bar
- optionally show compact skill/star hint if readable

## Acceptance Criteria

- All 6 heroes display in the roster.
- The roster is horizontal along the bottom of the gameplay screen.
- Portraits dominate the card without hiding state.
- Ready, Injured, Down, and busy states are visually distinct.
- Injured heroes use approved injured portraits.
- Down heroes use approved down portraits.
- XP remains visible.
- Assignable vs unavailable heroes are clear in inspection mode.
- Asset paths remain manifest-driven.

## Product Owner Validation

- Confirm the portraits carry the roster visually.
- Confirm status and XP are still obvious.
- Confirm the card does not become too crowded.

---

# V2.7 - Hero Profile HR Dossier

## Goal

Create the V2 hero inspection profile as a professional HR/personnel dossier.

## Scope

- large approved bio image
- codename
- level and XP
- current state
- skill star/radar chart with values inside the chart
- passive information
- injuries
- bonds

## Acceptance Criteria

- Hero detail still opens from valid interactions.
- All V1-required hero detail information remains present.
- HR dossier does not use profile portraits; roster remains responsible for state-specific portrait presentation.
- Skills are readable from the radar/star chart values and text labels.
- Approved bio image appears as the primary hero-art column.
- No hero stats or progression behavior are changed.

## Product Owner Validation

- Confirm it feels like a professional superhero personnel file.
- Confirm the large bio image and star chart match the intended reference feel.

---

# V2.8 - Event Inspection Mission File

## Goal

Polish event inspection so it feels like opening a dispatch mission file.

## Scope

- clue presentation
- slots
- distance band
- assignment slots
- assigned hero presentation in occupied slots
- roster cards as the assignment drag source
- dispatch and cancel actions
- paused-state visual clarity
- centered mission-file panel over the map with no duplicate mission-file name or frozen-time label
- clue titled `Incoming Request`
- compact side metadata for distance band
- square assignment slots with mini hero art when occupied
- full-map inspection panel with the paused timer preserved in the upper-left corner
- assigned-team skill radar that starts blank and updates only from heroes assigned to slots
- assigned-team skill radar uses the hero skill scale and caps each displayed combined skill at 10
- long `Incoming Request` text remains inside the clue box, using a scroll treatment when needed

## Acceptance Criteria

- Selecting an event fully pauses time.
- Clue text remains readable.
- Long clue text does not overflow its card.
- Slots remain visible.
- Distance band remains visible.
- Exact requirements remain hidden.
- Success probability remains hidden.
- Drag-and-drop assignment still works.
- Dragging assignable heroes from the bottom roster into slots works.
- Occupied slots show a mini assigned-hero presentation.
- Occupied slots do not show redundant `ASSIGNED` text.
- Assigned-team radar is blank with no assignments and updates when heroes are assigned or removed.
- Assigned-team radar does not reveal exact mission requirements or success probability.
- Assigned-team radar remains on a 10-point maximum scale even for 2- and 3-slot events.
- Dispatch lock-in behavior is unchanged.

## Product Owner Validation

- Confirm inspection feels calm, analytical, and official.
- Confirm it does not look like direct hero combat control.
- Confirm pause state is unmistakable.

---

# V2.9 - Result Screen Data-First Polish

## Goal

Improve result screen readability while keeping data-first learning.

## Scope

- success/failure presentation
- required vs team graph readability
- final success percentage
- passive contribution
- bond contribution
- XP gained
- injuries
- overlaid required/team radar graph with transparent polygons
- non-transparent overlap highlight for the shared covered area
- result data reflects the corrected rule that base skill chance comes from covered required graph area, not excess team skill

## Acceptance Criteria

- Required skill graph is shown after resolution.
- Team skill graph is shown after resolution.
- Required and team skill graphs are superimposed in the same comparison area.
- The shared required/team coverage area is highlighted with a non-transparent overlap color.
- Base skill chance matches the shared coverage area divided by the required graph area.
- Final success percent is shown after resolution.
- Passive and bond contributions are shown.
- XP and injury consequences are clear.
- Result screen does not include a prose why-it-succeeded-or-failed explanation section.
- No result reveal animation is added without Product Owner approval.

## Product Owner Validation

- Confirm the screen teaches why the outcome happened.
- Confirm data is easier to read than V1.
- Confirm any proposed animation is reviewed separately before implementation.

---

# V2.10 - End-of-Shift and Level-Up Polish

## Goal

Polish end-of-shift and level-up screens to match the V2 command-room and dossier style.

## Scope

- grade presentation
- grade badge presentation on the end-of-shift mission review only
- success/fail/miss counts
- XP summary
- bond progress
- level-up choices
- disabled skills at cap
- Level 12 no-choice state
- approved `level_*` celebration art for the active hero on the level-up screen
- portrait-oriented level-up art frame that preserves the image aspect ratio and avoids face cropping

## Acceptance Criteria

- Shift grade formula is unchanged.
- Shift grade is visible on the end-of-shift mission review.
- Shift grade is paired with a manifest-backed grade badge.
- Shift grade is not repeated on level-up screens.
- Success/fail/miss counts are visible.
- XP and bond progress are visible.
- Level-up choice behavior is unchanged.
- Level-up screen shows the active hero's manifest-backed celebration art.
- Level-up celebration art is framed without cutting off faces.
- Skills at 10 are disabled.
- Level 12 heroes do not show invalid level-up choices.

## Product Owner Validation

- Confirm the summary feels satisfying and clear.
- Confirm level-up choices are easy to understand.
- Confirm the presentation supports replay motivation.

---

# V2.11 - V2 Visual QA and Readability Pass

## Goal

Perform a full visual QA pass across the V2 UI.

## Scope

- main menu
- revisit the approved V2.2 main menu logo, black lower strip, and stylized side-button treatment after the rest of the V2 backlog is complete
- gameplay screen
- map
- event markers
- roster
- hero profile
- event inspection
- result screen
- end-of-shift
- level-up
- high-DPI rendering sharpness

## Acceptance Criteria

- UI is readable.
- Runtime rendering does not look visibly pixelated or upscaled at desktop gameplay size.
- Hero states are clear.
- Events are distinguishable.
- Drag/drop interactions still work.
- No critical text overlaps.
- No portrait-critical information is obscured.
- No asset references are broken.
- V2.2 main menu still feels appropriate once the full V2 visual language is present.
- Build and relevant checks pass.

## Product Owner Validation

- Play one full shift.
- Confirm V2 feels visually coherent.
- Confirm the UI is not too busy.
- Confirm the game still feels like Dispatch, not a different product.
- Confirm whether the main menu buttons and logo composition should stay as-is or receive a final polish pass.

---

## 5. Open V2 Backlog Decisions

These require Product Owner approval before implementation:

- final result reveal animation style
- final result graph visualization type
- final map asset production method
- final skill icon style
- final level of ambient map animation

---

## 6. Forbidden V2 Backlog Drift

Do not use V2 polish tasks to:

- add new mechanics
- rebalance heroes or scenarios
- change YAML source balance
- alter locked time rules
- change event spawn logic
- change success calculations
- bypass validation
- hardcode asset paths outside the manifest
- replace approved art without approval
- combine unrelated backlog items
