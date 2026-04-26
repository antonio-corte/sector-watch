# Dispatch MVP

Spec-driven MVP for a single-player desktop web tactical dispatch game built with Phaser + Vite.

## Folder Purpose

- `docs/spec/` - Product, gameplay, UI, content, asset, acceptance, and backlog specifications. These are the source of truth for implementation.
- `data/source/` - Authored YAML content for heroes, scenarios, and tags. YAML remains the source-of-truth content format.
- `data/runtime/` - Generated runtime JSON content. Files in this folder should be produced by the content transform pipeline, not hand-authored.
- `data/schemas/` - Local schema files used by validation tooling.
- `src/game/` - Game bootstrap and shared Phaser game setup.
- `src/scenes/` - Phaser scenes such as menu, gameplay, inspection, result, and summary screens.
- `src/systems/` - Deterministic gameplay systems such as timers, dispatch, state machines, mission resolution, hero availability, injuries, and relationship/bond effects if included by the specs.
- `src/content/` - Runtime content loading, content repository code, and access APIs used by gameplay/UI.
- `src/data/` - Generated runtime data import boundary only. Do not place hand-authored content here.
- `src/ui/` - Reusable UI components and presentation helpers.
- `src/types/` - Shared TypeScript types for content, gameplay state, profile data, and UI contracts.
- `src/assets/` - Asset manifest and asset lookup helpers. Runtime code should reference assets through this boundary once the manifest exists.
- `scripts/` - Repository scripts for validation, transformation, asset checks, and build support.
- `public/assets/` - Runtime game assets. Use the asset pipeline folders for branding, heroes, events, UI, map art, and placeholders.
- `docs/art/` - Art prompts, references, and approved asset notes for Product Owner review and future replacement work.
- `.codex/` - Local Codex agents, skills, and project guardrails for spec-driven development.

## Asset Placement Rules

- Put runtime-ready assets under `public/assets/` in the matching category folder.
- Put prompt/reference material and approved-art notes under `docs/art/`.
- Keep filenames lowercase and kebab-case.
- Do not hardcode runtime asset paths in gameplay or UI code once `src/assets/asset-manifest.ts` exists.
- Do not place hand-authored source content in `src/data/`; source content belongs in `data/source/`.

## Working Rules

Follow `AGENTS.md` before every non-trivial task. Implement one backlog item at a time, cite the relevant specs, run the relevant checks, and list Product Owner validation items.
