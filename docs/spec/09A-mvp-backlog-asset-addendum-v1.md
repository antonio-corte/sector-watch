# Dispatch Game – MVP Backlog Asset Addendum V1

## 1. Purpose

This addendum updates MVP Backlog V1 to account for the Art Asset Pipeline Spec V1.

The existing backlog remains valid. These items should be inserted into the backlog so Codex can create and manage a stable asset pipeline.

---

## 2. Required New Backlog Items

## M0.4 – Create Asset Folder Structure

### Goal
Create the folder structure required by the art asset pipeline.

### Scope
Create:

```text
public/assets/
  branding/
    logo/
    wordmark/
  heroes/
    portraits/
    roster-icons/
  events/
    icons/
    markers/
  ui/
    buttons/
    panels/
    badges/
    skill-icons/
    state-icons/
  map/
    backgrounds/
    overlays/
  placeholders/
    heroes/
    events/
    ui/
docs/art/
  prompts/
  references/
  approved-assets/
src/assets/
```

### Acceptance Criteria
- Required folders exist.
- README or docs note explains asset organization.
- No gameplay implementation required.

### Codex Prompt
Read docs/spec/08-art-asset-pipeline-v1.md. Create the required asset folder structure under public/assets, docs/art, and src/assets. Do not add final art. Add a short README note explaining asset placement rules.

---

## M0.5 – Create Asset Manifest

### Goal
Create the central asset manifest used by Phaser scenes and UI code.

### Scope
- src/assets/asset-manifest.ts
- typed manifest categories
- placeholder references

### Acceptance Criteria
- Manifest exists.
- Manifest has categories for heroes, events, UI, map, and branding.
- Gameplay code can import the manifest.
- Asset paths are not hardcoded directly in scenes.

### Codex Prompt
Implement src/assets/asset-manifest.ts according to Art Asset Pipeline Spec V1. Include typed categories for heroes, events, UI, map, and branding. Use placeholder paths for now. Do not wire into scenes yet.

---

## M0.6 – Generate Placeholder Asset Set

### Goal
Create simple placeholder assets so the game can be built before final art is ready.

### Scope
Create placeholder assets for:
- 6 hero portraits
- event archetype icons
- generic event marker
- city map background
- grade badges
- state indicators

### Acceptance Criteria
- Placeholder files exist in public/assets/placeholders or appropriate folders.
- Placeholder names follow naming conventions.
- Placeholder assets are readable in game.
- Manifest references placeholders.

### Codex Prompt
Create a simple placeholder asset set according to Art Asset Pipeline Spec V1. Use SVGs or simple PNGs where practical. Include placeholders for hero portraits, event archetype icons, generic event marker, city map background, grade badges, and hero state indicators. Update the asset manifest.

---

## M1.3 – Wire Placeholder Assets Into UI Shell

### Goal
Display placeholder assets in the initial Phaser UI.

### Scope
- main menu title/wordmark placeholder
- map background placeholder
- hero portrait placeholder
- event icon placeholder

### Acceptance Criteria
- Assets load through the manifest.
- GameplayScene uses map placeholder.
- Hero cards use portrait placeholders.
- No hardcoded asset paths in scenes.
- Build still passes.

### Codex Prompt
Wire placeholder assets into the existing Phaser scenes using the asset manifest. The Main Menu should use the title/wordmark placeholder, GameplayScene should use the map background placeholder, hero cards should use hero portrait placeholders, and event markers should use event icon placeholders. Do not add gameplay logic beyond asset display.

---

## M2.6 – Connect Hero Content to Asset Keys

### Goal
Ensure hero data can reference the correct portrait/roster icon assets.

### Scope
- add or derive asset keys for each hero
- map hero IDs to manifest entries
- fallback to placeholder if missing

### Acceptance Criteria
- Each hero can resolve a portrait asset.
- Missing final art falls back to placeholder.
- No crash if hero art is missing.
- Asset mapping does not require gameplay code changes.

### Codex Prompt
Update the hero content/runtime mapping so each hero resolves to a portrait and roster icon through the asset manifest. If a final asset is missing, use a placeholder fallback. Do not alter hero gameplay stats.

---

## M4.5 – Connect Scenario Archetypes to Event Icons

### Goal
Ensure scenarios display consistent event icons.

### Scope
- map archetype to icon
- fallback icon for unknown archetype
- manifest-driven paths

### Acceptance Criteria
- Each event marker displays an icon.
- Archetype icons are resolved through manifest.
- Unknown archetype uses generic event placeholder.
- No hardcoded paths in event marker code.

### Codex Prompt
Map scenario archetypes to event marker icons using the asset manifest. Each active event marker should display the correct archetype icon or a generic placeholder fallback. Do not alter scenario mechanics.

---

## M10.5 – Asset Reference Validation

### Goal
Prevent broken asset references before playtest.

### Scope
- validate manifest paths
- detect missing files
- report unused placeholders if possible

### Acceptance Criteria
- Script checks every manifest path exists.
- Missing asset references fail validation.
- npm script exists if practical.
- Playtest build has no broken image references.

### Codex Prompt
Create an asset validation script that verifies all paths referenced by the asset manifest exist under public/assets. Add an npm script if practical. Run the validation and fix missing placeholder references only.

---

## 3. Updated Recommended Build Order

Recommended insertion points:

1. M0.1 Repo Structure
2. M0.2 Phaser + Vite
3. M0.3 Project Guardrails
4. M0.4 Create Asset Folder Structure
5. M0.5 Create Asset Manifest
6. M0.6 Generate Placeholder Asset Set
7. M1.1 Main Menu
8. M1.2 Gameplay Layout
9. M1.3 Wire Placeholder Assets Into UI Shell
10. Continue with existing content pipeline and gameplay backlog

---

## 4. Product Owner Asset Validation

After placeholder integration, the Product Owner should validate:

1. Are placeholders readable?
2. Does the UI still communicate function without final art?
3. Are asset names understandable?
4. Can final art replace placeholders without redesign?
5. Is the visual direction still aligned with tactical dispatch console fantasy?

---

## 5. Final Art Replacement Items

These are optional before the first playable MVP but should be tracked:

- Replace hero portraits with approved final portraits
- Replace event icons with approved final icons
- Replace map background with approved final city board
- Replace logo/wordmark
- Replace grade badges
- Replace skill icons
- Replace hero state indicators

These should be done after core gameplay is playable unless readability is blocked.
