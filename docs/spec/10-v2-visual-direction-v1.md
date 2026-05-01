# Sector Watch - V2 Visual Direction V1

## 1. Purpose

This document defines the approved V2 visual direction for Sector Watch, formerly Dispatch MVP.

V2 is focused on UI and visual polish before any new gameplay expansion.

This document exists to guide implementation, asset review, and future UI backlog work. It does not authorize new mechanics, new content balance, or changes to locked gameplay rules.

---

## 2. Source-of-Truth Relationship

This document refines visual presentation for V2.

It must not override:
- locked gameplay decisions
- product vision
- gameplay rules
- core UI interaction flow
- acceptance criteria
- asset manifest rules

Where this document conflicts with locked rules or gameplay behavior, the higher-priority spec wins.

Where V1 UI wording describes placeholder visual treatment, this V2 document supersedes the placeholder direction for UI polish work.

---

## 3. Approved Visual North Star

Sector Watch V2 should feel like a sharp, dark-blue emergency dispatch console viewed from a dramatic command-room workstation.

The player is not the hero. The player is a desk-office employee supporting superheroes with professional dispatch tools, personnel files, live city monitoring, and outcome reports.

The tone should combine:
- emergency dispatch console
- superhero agency command center
- professional office and HR-documentation workflow
- slightly cinematic command-room presentation

The visual fantasy is not a battlefield command system. It is an office support system for superhero response work.

---

## 4. Keystone Visual Assets

The approved keystone assets define the visual feel for V2:

- `docs/art/approved-assets/main.png`
- `docs/art/approved-assets/logo_black.png`
- `docs/art/approved-assets/logo_silver.png`
- `docs/art/approved-assets/map_downtown.png`
- `docs/art/approved-assets/bio_daystar.png`
- `docs/art/approved-assets/bio_breakline.png`
- `docs/art/approved-assets/bio_slipstream.png`
- `docs/art/approved-assets/bio_ciruit.png`
- `docs/art/approved-assets/bio_harbor.png`
- `docs/art/approved-assets/bio_relay.png`
- `docs/art/approved-assets/profile_daystar.png`
- `docs/art/approved-assets/profile_daystar_injured.png`
- `docs/art/approved-assets/profile_daystar_down.png`
- `docs/art/approved-assets/profile_breakline.png`
- `docs/art/approved-assets/profile_breakline_injured.png`
- `docs/art/approved-assets/profile_breakline_down.png`
- `docs/art/approved-assets/profile_slipstream.png`
- `docs/art/approved-assets/profile_slipstream_injured.png`
- `docs/art/approved-assets/profile_slipstream_down.png`
- `docs/art/approved-assets/profile_circuit.png`
- `docs/art/approved-assets/profile_circuit_injured.png`
- `docs/art/approved-assets/profile_circuit_down.png`
- `docs/art/approved-assets/profile_harbor.png`
- `docs/art/approved-assets/profile_harbor_injured.png`
- `docs/art/approved-assets/profile_harbor_down.png`
- `docs/art/approved-assets/profile_relay.png`
- `docs/art/approved-assets/profile_relay_injured.png`
- `docs/art/approved-assets/profile_relay_down.png`
- `docs/art/approved-assets/level_daystar.png`
- `docs/art/approved-assets/level_breakline.png`
- `docs/art/approved-assets/level_slipstream.png`
- `docs/art/approved-assets/level_circuit.png`
- `docs/art/approved-assets/level_harbor.png`
- `docs/art/approved-assets/level_relay.png`

The non-injured and non-down hero portraits are the primary style anchors. Injured and down portraits are also approved source-of-truth assets for their respective hero states.

They establish:
- cinematic superhero character energy
- dark navy base lighting
- strong silhouettes
- clean readable faces
- distinct hero accent colors
- sharp rim lighting and graphic contrast
- professional roster consistency

UI should frame these assets cleanly. It should not compete with them.

The approved `bio_*` assets are HR dossier art. They should occupy the main hero-art column in the dossier and render over the dossier background without an additional profile portrait.

The approved `level_*` assets are celebration art for the level-up screen. They should be shown when the player is choosing a hero's end-of-shift skill increase, and they should not replace roster portraits or HR dossier bio art. Level-up celebration art should be framed in a portrait-oriented rectangle and fit within that frame without cropping faces.

When a hero is Injured or Down, V2 UI should use that hero's approved Injured or Down profile portrait wherever the portrait is the primary hero representation, including roster cards. Ready and other non-injured/non-down states should use the standard approved portrait unless a future state-specific portrait is approved.

Exception: the HR dossier inspection surface uses approved bio art, not profile portraits. The bio art should occupy the dossier's hero-art column and render with transparency over the dossier background.

Status-specific portrait selection must be handled through the asset manifest or a manifest-backed resolver. Do not infer runtime paths from hero IDs or state names.

---

## 5. V2 Visual Pillars

### 5.1 Crisp Command Clarity

Every screen must be readable, sharp, and clearly defined.

V2 should feel 4K-clean:
- high-contrast typography
- clear panel edges
- stable spacing
- high-DPI canvas/text rendering so the UI does not look like a low-resolution buffer stretched to fit the browser
- no foggy overlays that obscure text
- no decorative clutter over important information
- no ambiguous state colors without text or icons

### 5.2 Hero Art Leads

Hero portraits should be the strongest visual element in roster contexts. HR dossier inspection should use the approved bio art as its main hero image.

The UI must still make these clear:
- hero codename
- hero state
- XP progress
- level
- assignment availability
- injury or down status

Portraits should dominate, but status cannot be hidden.

### 5.3 Professional Dossier Feel

Hero inspection should feel like reviewing an HR/personnel file inside a superhero operations system.

The profile surface should support:
- large approved bio image
- codename
- state
- level and XP
- skill star/radar chart with values inside the chart
- passive information
- injury state
- bond information

This should feel like a professional file, not a fantasy character sheet.

### 5.4 Satellite City Command Map

The gameplay map should move toward a satellite-style command map for a city-scale area.

For MVP, the player is managing one city or city district.

The visual language should be scalable for future versions:
- city
- state
- country
- world

The map must remain purely visual. It must not imply that precise geography, road pathing, or exact map distance changes gameplay outcomes.

### 5.5 Minimal Purposeful Animation

Animation should be restrained in this V2 pass.

Recommended animation focus:
- event marker urgency
- state transitions
- hover/selection feedback
- panel open/close polish

Avoid animation that blocks input, slows decision-making, or makes the UI harder to read.

### 5.6 Data-First Outcome Learning

Result screens must prioritize clear explanation and learning.

Data clarity comes before dramatic reveal.

Minimal result animation may be explored later, but the result screen animation treatment is an open V2 decision.

---

## 6. Color Direction

The base UI color direction is dark blue console.

Recommended palette behavior:
- dark navy and blue-black structural surfaces
- teal or cyan map/system lines
- hero-specific accent colors from approved portraits
- warm alert colors for event urgency
- restrained red/orange only for warning and failure states
- neutral document tones for HR/profile panels where useful

Avoid:
- one-note blue with no accent hierarchy
- overly purple sci-fi treatment
- military green dominance
- glossy mobile-game gradients
- beige-heavy UI
- excessive red alert states

---

## 7. Screen Direction

### 7.1 Main Menu

The approved V2 main menu direction uses `main.png` as the unobscured upper visual band and a black lower command strip.

Main menu requirements:
- use the approved Sector Watch logo in the lower center
- keep Start Shift and New Game as the only required actions
- place the buttons to the side of the logo so the logo remains the focal point
- use sharp, stylized command-console buttons built from UI shapes unless a future button asset is approved
- do not cover or dim the important character art in `main.png`
- keep the lower area clean, black, and readable
- avoid adding decorative overlays that compete with the hero art or logo

The current approved runtime logo variant is `logo_black.png`. `logo_silver.png` is approved source art but should not replace the runtime menu logo without Product Owner approval.

### 7.2 Main Gameplay Screen

The gameplay screen should feel like a live operations workstation.

The current Product Owner-approved gameplay layout is:
- city map as the dominant top region
- no persistent full-width top HUD
- compact shift timer box over the top-left of the map
- large horizontal hero portrait roster along the bottom

V2 should make the map feel like the main live surface while keeping the hero roster prominent and immediately readable.

### 7.3 Top HUD

V2 no longer uses a large persistent top HUD.

The shift timer should remain visible as a small, sharp, self-contained overlay on the map.
Inspection mode should remain visually clear through this timer overlay or an equally compact paused-state indicator.
Active event count, missed count, mission counts, and status summaries should not return as a full-width HUD unless separately approved by the Product Owner.

### 7.4 City Map

The map should use a satellite-style command-map treatment:
- city-scale visible area
- readable zones and major shapes
- subtle grid or scanline flavor if it does not reduce clarity
- clear contrast behind event markers
- no tiny labels required for gameplay

The map should support up to three active events clearly.

### 7.5 Event Markers

The current exclamation-mark event marker direction is acceptable for now.

V2 marker changes:
- keep a strong central alert icon
- remove visible second countdown text from the marker itself
- add a circular countdown gauge around the marker
- gauge begins visually full
- gauge drains as event time expires
- gauge color shifts by urgency
- marker remains readable on the map at gameplay size

The UI may still expose event timer information in inspection or supporting UI if needed for clarity.

### 7.6 Hero Roster

Hero roster cards should become portrait-led.

The current Product Owner-approved roster placement is a horizontal bottom strip.

Each card should show:
- large readable portrait
- codename
- state/status
- XP progress
- level if space allows
- compact skill/star hint if readable

State should be highly visible through a solid top badge or ribbon outside the portrait image.
The status text should be centered, uppercase, and bold.
XP should read as a solid compact bar outside the portrait image at the bottom of the card.
The hero level should be shown in front of the XP bar.
The hero codename should remain visible beneath or at the bottom of the portrait card.

### 7.7 Hero Profile / Inspection

Hero profile inspection should use the HR dossier direction.

Approved layout:
- large approved bio image as the primary hero-art column
- structured personnel/info panel
- skill star/radar chart panel
- state and XP summary
- passive and bond information
- injury/down status
- reserved bio area

The dossier should not use profile portraits. The third/info section should avoid low-value operational-state repetition and focus on useful HR summary data such as passive tags, medical status, and bonds. The profile should feel official, clean, and readable.

### 7.8 Event Inspection

Event inspection remains a paused decision surface.

The visual treatment should feel like opening a mission file or dispatch ticket, not entering a combat scene.

Must preserve:
- full time pause
- clue readability
- slots
- distance band
- hero assignment
- dispatch action
- hidden exact requirements
- hidden success probability

Current approved V2 inspection presentation:
- full-map mission-file panel over the map
- compact paused timer in the upper-left corner
- clue titled `Incoming Request`
- no duplicate mission file name
- no frozen-time label
- compact distance-band metadata
- square assignment slots positioned to leave room for decision data
- mini assigned-hero art in occupied slots without redundant `ASSIGNED` text
- assigned-team radar on the right, blank until heroes are assigned
- assigned-team radar uses a 10-point maximum per skill even for multi-hero teams
- long request text must remain inside its box and may scroll when it overflows

### 7.9 Result Screen

The result screen remains data-first.

Must show:
- success or failure
- required skill graph
- team skill graph
- final success percentage
- passive contribution
- bond contribution
- XP gained
- injuries

V2 result screens should make the outcome inferable from the data itself. A prose explanation of why the mission succeeded or failed is not required when the final chance, roll, skill comparison, bonuses, XP, and injuries are clearly presented.

The shared required/team overlap area is gameplay-significant: base skill chance is the covered required graph area divided by the full required graph area. Team skill beyond a requirement should remain visible in the team graph, but it must not increase the base skill chance.

Open V2 decision:
- final result reveal animation style

No result animation should be implemented without Product Owner approval.

### 7.10 End-of-Shift and Level-Up

These screens should continue the command-room and dossier language:
- clear grade
- success/fail/miss counts
- XP and bond progress
- level-up choices
- disabled skills at 10
- no level-up choices for Level 12 heroes
- manifest-backed grade badge on the end-of-shift mission review only
- no grade repeated on level-up screens
- approved `level_*` celebration image for the active level-up hero
- level-up celebration image framed without cutting off faces

---

## 8. Reference Direction

The first Product Owner reference image supports:
- large tactical map surface
- prominent bottom roster
- clear hero state labels
- compact status metadata
- event marker readability

Do not copy its exact layout, branding, or art style.

The second Product Owner reference image supports:
- HR/personnel dossier structure
- large hero image
- structured biographical and system data
- skill star/radar chart
- document/file personality

Do not copy its exact typography, labels, or character treatment.

---

## 9. Animation Direction

Approved for V2 exploration:
- event marker circular gauge drain
- marker urgency color change
- subtle marker pulse when near expiration
- sharp hover and selected states
- small panel transitions

Not approved without separate Product Owner review:
- heavy cinematic result reveals
- long transition animations
- animated backgrounds that reduce readability
- particle effects over text
- constant UI motion on critical information

---

## 10. Readability Requirements

V2 polish passes only if:
- important text is readable at desktop gameplay size
- hero states are visible at a glance
- event markers remain distinguishable on the map
- portraits are not obscured by state UI
- countdown state is understandable without second text on markers
- inspection mode clearly communicates time pause
- result explanations remain clear and data-first
- no UI element overlaps important text, portraits, gauges, or buttons
- fixed-height text areas either fit their content or provide a readable scroll treatment

---

## 11. Prohibited Visual Drift

Do not make V2:
- too military
- too busy
- too glossy/mobile-game-like
- too sterile or placeholder-like
- too cyberpunk-purple
- too cartoonish
- too decorative to read quickly
- focused on heroes as controllable units rather than dispatch subjects

---

## 12. Asset Integration Rules

All runtime assets must continue to route through `src/assets/asset-manifest.ts`.

Do not hardcode new runtime asset paths in scenes or UI code.

Approved assets must not be renamed, overwritten, or edited without explicit Product Owner approval.

New UI assets must follow `docs/spec/08-art-asset-pipeline-v1.md`.

---

## 13. Product Owner Validation Checklist

Before approving a V2 visual implementation, the Product Owner should validate:

1. Does it feel like an emergency dispatch console?
2. Does it preserve the desk-operator fantasy?
3. Does it use the approved hero art as the visual anchor?
4. Is the UI sharp and readable?
5. Is the map clear and not too busy?
6. Are hero states and XP visible?
7. Are event markers understandable without visible seconds on the marker?
8. Does hero inspection feel like a professional dossier?
9. Does the implementation avoid military drift?
10. Does it avoid changing gameplay mechanics?

---

## 14. Open V2 Visual Decisions

The following remain open:

- final result screen animation style
- final result graph visualization treatment
- final map art asset direction and production method
- final skill icon style
- final amount of ambient motion allowed on the main gameplay screen

These decisions require Product Owner approval before implementation.
