# Sector Watch – Art Asset Pipeline Spec V1

## 1. Purpose

This document defines how visual assets are planned, generated, reviewed, named, stored, integrated, and replaced for the Sector Watch MVP.

The goal is to keep the project buildable while allowing the visual style to improve over time.

This pipeline exists because Codex should not be treated as the primary art generator. Codex should function as the asset pipeline engineer:
- creates placeholder assets when needed
- defines file structure
- wires assets into Phaser
- validates asset references
- updates manifests
- replaces placeholders with approved final assets

Image generation tools or human-created artwork should produce final visual assets.

---

## 2. Core Asset Philosophy

For MVP, the game should prioritize:

1. Functional clarity
2. Consistent sizing
3. Stable filenames
4. Placeholder-friendly implementation
5. Easy replacement with final art later

The game should never block core gameplay implementation because final art is missing.

Placeholder art is acceptable if:
- it clearly communicates function
- it uses the correct dimensions
- it is stored in the correct folder
- it is referenced through the asset manifest
- it can be replaced later without changing gameplay code

---

## 3. Role Separation

## 3.1 Product Owner

The Product Owner validates:
- visual direction
- style consistency
- hero identity
- readability
- whether an asset is acceptable for MVP

## 3.2 Image Generator / Art Tool

The image generator creates:
- hero portraits
- event icons
- UI badges
- map backgrounds
- logo/wordmark
- skill icons
- grade badges

## 3.3 Codex

Codex handles:
- asset folder structure
- placeholder generation
- asset manifest creation
- loading assets in Phaser
- wiring assets into UI
- validating references
- replacing placeholders with approved final assets
- resizing/optimizing scripts if needed

Codex must not:
- invent final art direction
- overwrite approved final assets without explicit instruction
- create new asset categories without updating this spec
- hardcode paths outside the manifest system

---

## 4. Asset Folder Structure

All game assets must be stored under:

```text
public/assets/
```

Recommended structure:

```text
public/assets/
  branding/
    logo/
    wordmark/
  heroes/
    bios/
    level-up/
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
```

Source prompt/reference files may be stored under:

```text
docs/art/
  prompts/
  references/
  approved-assets/
```

Runtime asset references must be defined in a manifest:

```text
src/assets/asset-manifest.ts
```

---

## 5. Required MVP Asset Categories

## 5.1 Branding

Required:
- game wordmark or text logo
- simple app/game title treatment

Optional:
- compact logo mark
- loading screen logo

## 5.2 Hero Assets

Required per hero:
- portrait image
- roster icon or cropped portrait

For MVP, the same portrait may be used for both portrait and roster display if it remains readable.

V2 HR dossier bio art is stored separately from portraits:

```text
public/assets/heroes/bios/
```

These runtime assets are sourced from approved `docs/art/approved-assets/bio_*` images and must be referenced through the asset manifest. Bio art is used by the HR dossier and should not replace roster portraits.

V2 level-up celebration art is stored separately from portraits and bio art:

```text
public/assets/heroes/level-up/
```

These runtime assets are sourced from approved `docs/art/approved-assets/level_*` images and must be referenced through the asset manifest. Level-up art should be displayed in a portrait-oriented frame using aspect-ratio-preserving fit so faces are not cropped.

## 5.3 Event Assets

Required:
- generic event marker
- event archetype icons

Recommended archetype icons:
- Combat
- Rescue
- Pursuit
- Disaster
- Social / Negotiation
- Technical / Anomaly

## 5.4 UI Assets

Required:
- assignment slot frame
- dispatch button style
- modal/panel background
- grade badges: S, A, B, C, D
- hero state indicators

## 5.5 Skill Icons

Recommended:
- Combat
- Intellect
- Vigor
- Charm
- Mobility

Skill icons are optional for the first implementation if text labels are clear.

## 5.6 Map Assets

Required:
- simple city map background or board
- event marker locations / visual anchors

The map is visual only. The asset must not imply that exact geography affects travel time.

Runtime copies for the V2 main menu background, V2 logo, and downtown map may be regenerated from approved masters with `npm run sync:visuals`. These runtime copies should target the current HiDPI display sizes so large surfaces are not upscaled inside the Phaser canvas. Generated runtime copies still require Product Owner visual approval if their appearance materially changes.

---

## 6. Asset Naming Conventions

All filenames must be:
- lowercase
- kebab-case
- no spaces
- no special characters except hyphen and underscore
- include category and purpose when helpful

Examples:

```text
hero-daystar-portrait.png
hero-breakline-portrait.png
event-rescue-icon.png
event-technical-anomaly-icon.png
ui-grade-s-badge.png
skill-combat-icon.png
map-city-board-v1.png
```

Version suffixes are allowed for draft assets:

```text
hero-daystar-portrait-v1.png
hero-daystar-portrait-v2.png
```

Only one approved asset should be referenced by the runtime manifest at a time.

---

## 7. Recommended Asset Dimensions

These are MVP defaults and may be tuned later.

## 7.1 Hero Portraits

Recommended:
- 1024 x 1024 source image
- square aspect ratio
- centered bust or half-body
- readable at small roster sizes

Runtime hero portrait copies may be regenerated from approved masters with `npm run sync:art`.
The sync tool should prefer ImageMagick when available and may fall back to macOS `sips`.
Generated runtime portraits still require Product Owner visual approval if their appearance materially changes.
Runtime backup folders such as `public/assets/heroes/portraits/_originals_1254/` are local recovery artifacts only. They should not be referenced by the manifest or committed unless the Product Owner explicitly approves adding backup originals to source control.

Runtime display sizes:
- detail view: 256 x 256
- roster card: 64 x 64 or 96 x 96

## 7.2 Event Icons

Recommended:
- 512 x 512 source image
- square aspect ratio
- readable at 48 x 48

Runtime display:
- map marker icon: 48 x 48 to 72 x 72

## 7.3 Skill Icons

Recommended:
- 256 x 256 source image
- simple silhouette or symbol
- readable at 24 x 24

## 7.4 UI Badges

Recommended:
- 256 x 256 source
- readable at 48 x 48

## 7.5 Map Background

Recommended:
- 1920 x 1080 source
- designed for desktop browser
- should not include tiny critical details

## 7.6 Level-Up Celebration Art

Recommended:
- portrait-oriented source image
- face and upper body should remain readable inside a UI card
- no text baked into the image
- approved background may be included in the source image

Runtime display:
- use a portrait-oriented frame
- preserve source aspect ratio
- fit image inside the frame rather than cropping important facial detail

---

## 8. Placeholder Asset Rules

Codex may create placeholder assets using:
- simple Phaser shapes
- simple SVGs
- flat PNG placeholders
- labeled rectangles
- geometric icons

Placeholder assets must:
- be clearly labeled as placeholder
- use the correct dimensions
- appear in `public/assets/placeholders/`
- be referenced through the manifest
- not block gameplay implementation

Placeholder filenames should include:

```text
placeholder-
```

Examples:

```text
placeholder-hero-portrait.png
placeholder-event-marker.svg
placeholder-map-city-board.svg
```

---

## 9. Final Asset Replacement Rules

When replacing placeholder assets:

1. Add final asset to the correct asset folder.
2. Do not delete placeholder assets immediately unless no longer referenced.
3. Update `asset-manifest.ts`.
4. Run the game.
5. Verify the asset appears correctly.
6. Confirm no path references are broken.
7. Only then remove unused placeholder assets if desired.

Codex should summarize:
- which placeholder was replaced
- which final asset was added
- which manifest entries changed
- where the asset appears in game

---

## 10. Asset Manifest Rules

All runtime assets must be referenced through a central manifest.

Example structure:

```ts
export const AssetManifest = {
  heroes: {
    daystar: {
      portrait: "/assets/heroes/portraits/hero-daystar-portrait.png",
      rosterIcon: "/assets/heroes/roster-icons/hero-daystar-roster-icon.png"
    }
  },
  events: {
    rescue: {
      icon: "/assets/events/icons/event-rescue-icon.png"
    }
  },
  ui: {
    grades: {
      s: "/assets/ui/badges/ui-grade-s-badge.png"
    }
  }
} as const;
```

Gameplay code must not hardcode asset paths directly.

---

## 11. Art Prompt Format

Every generated asset prompt should use the same structure:

```text
ASSET TYPE:
SUBJECT:
PURPOSE IN GAME:
COMPOSITION:
STYLE ANCHORS:
COLOR DIRECTION:
READABILITY REQUIREMENTS:
TECHNICAL REQUIREMENTS:
NEGATIVE PROMPT:
OUTPUT REQUIREMENTS:
```

## 11.1 Example Hero Portrait Prompt Template

```text
ASSET TYPE:
Hero portrait

SUBJECT:
[Hero codename], [short role description]

PURPOSE IN GAME:
Used as roster portrait and hero detail portrait.

COMPOSITION:
Centered bust or half-body portrait, readable at small size, face clearly visible.

STYLE ANCHORS:
Bold graphic flat illustration, tactical superhero operations theme, clean high-contrast shapes.

COLOR DIRECTION:
Use hero-specific accent colors while preserving roster-wide consistency.

READABILITY REQUIREMENTS:
Must remain recognizable at 64 x 64.

TECHNICAL REQUIREMENTS:
Square image, 1024 x 1024 source, no text, no background clutter.

NEGATIVE PROMPT:
Photorealism, excessive gradients, tiny details, comic speech bubbles, cluttered background, unreadable silhouette.

OUTPUT REQUIREMENTS:
PNG preferred.
```

## 11.2 Example Event Icon Prompt Template

```text
ASSET TYPE:
Event archetype icon

SUBJECT:
[Archetype name]

PURPOSE IN GAME:
Used as event marker icon on city map.

COMPOSITION:
Simple centered icon, strong silhouette, no text.

STYLE ANCHORS:
Tactical UI symbol, flat vector, high contrast.

READABILITY REQUIREMENTS:
Must remain readable at 48 x 48.

TECHNICAL REQUIREMENTS:
Square image, transparent background preferred.

NEGATIVE PROMPT:
Photorealism, complex scenery, small details, decorative clutter.

OUTPUT REQUIREMENTS:
PNG or SVG.
```

---

## 12. Style Consistency Rules

All MVP assets should share:
- flat or semi-flat graphic style
- strong silhouettes
- limited detail density
- readable contrast
- tactical operations-console tone
- restrained superhero energy

Avoid:
- overly childish cartoon style
- overly gritty realism
- photorealistic portraits
- inconsistent rendering styles between heroes
- decorative clutter that hurts readability

---

## 13. Hero Portrait Style Rules

Hero portraits should:
- communicate role identity
- be readable at small size
- use distinct silhouettes and accents
- feel like members of the same roster
- avoid extreme pose/action complexity

All hero portraits must support:
- roster card crop
- detail panel display
- potential circular or square crop

Hero portraits must not include:
- visible text
- speech bubbles
- extra characters
- busy action scenes
- large props that obscure the face

---

## 14. Event Icon Style Rules

Event icons should:
- quickly communicate archetype
- use consistent icon framing
- be readable on map background
- avoid detailed scene illustrations for MVP

Event icons are functional symbols, not story illustrations.

---

## 15. UI Asset Style Rules

UI assets should feel like:
- mission control
- emergency dispatch
- tactical operations
- clean superhero agency tooling

UI assets should not feel like:
- fantasy RPG inventory
- casino UI
- mobile gacha shop
- comic-book splash page first, interface second

---

## 16. Map Art Rules

The city map should:
- act as a readable tactical board
- provide visual interest
- support up to 3 active events clearly
- not imply exact pathfinding or travel distance

The map should not:
- contain tiny readable labels required for gameplay
- visually contradict distance bands
- become too busy behind event markers

---

## 17. Asset Review Checklist

Before an asset is approved, the Product Owner should answer:

1. Does it match the tactical dispatch tone?
2. Is it readable at gameplay size?
3. Does it match the rest of the roster/UI?
4. Does it avoid unnecessary detail?
5. Does it communicate its gameplay purpose?
6. Can Codex integrate it without special handling?
7. Is the filename and category clear?

If any answer is no, the asset should remain draft or placeholder.

---

## 18. Codex Asset Integration Rules

When asked to integrate assets, Codex must:

1. Inspect this spec.
2. Inspect the asset folder structure.
3. Add the asset to the correct folder.
4. Update the asset manifest.
5. Replace placeholder references if requested.
6. Run checks/build.
7. Summarize changes.

Codex must not:
- rename approved assets unless requested
- alter art files unless asked
- add generated assets into runtime without manifest entries
- bypass the manifest

---

## 19. MVP Asset Minimum

The MVP can be considered visually playable with:

- 1 map background
- 6 hero portraits or placeholders
- 6 roster icons or reused portraits
- 6 event archetype icons or placeholders
- 5 skill icons or text-only fallback
- 7 hero state indicators or text-only fallback
- 5 grade badges or text-only fallback
- 1 logo/wordmark or text-only title

The game should be implemented so any of these can begin as placeholders.

---

## 20. Backlog Integration

The MVP backlog must include asset-related tasks.

Required backlog additions:
- Create asset folder structure
- Create asset manifest
- Generate placeholder assets
- Wire placeholders into scenes
- Define prompt templates for final assets
- Replace placeholder hero portraits
- Replace event icons
- Replace map background
- Validate no broken asset references before playtest

Asset tasks should not block core gameplay unless a missing asset prevents readability.

---

## 21. Acceptance Criteria

The art asset pipeline passes MVP acceptance if:

- asset folder structure exists
- asset manifest exists
- all runtime assets load through the manifest
- placeholders exist for missing final art
- hero roster displays portraits/placeholders
- event markers display icons/placeholders
- result and UI screens do not depend on missing assets
- final assets can replace placeholders without gameplay code changes
- Codex can identify where assets belong without guessing

---

## 22. Future Improvements

Future versions may add:
- sprite atlases
- animation sheets
- advanced UI skinning
- asset compression pipeline
- image generation batch workflows
- automatic thumbnail generation
- visual regression tests
- art direction bible
- prompt library per hero/event type

These are out of scope for MVP unless explicitly approved.
