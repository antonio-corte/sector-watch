---
name: phaser-vertical-slice
description: Use when implementing a small Dispatch MVP Phaser/Vite UI or gameplay slice, keeping it aligned with UI specs, locked rules, and the selected backlog item.
---

# Phaser Vertical Slice

## Required Reads
- `docs/spec/01-locked-decisions-v1.md`
- `docs/spec/03-ui-ux-spec-v1.md`
- Relevant gameplay/content/asset specs for the slice
- The selected backlog item

## Workflow
1. Identify the player-visible behavior for this slice.
2. Keep scene changes minimal and local.
3. Use existing project patterns once they exist.
4. Preserve hidden information rules before dispatch.
5. Keep UI readable and mouse-first.
6. Run typecheck/build when tooling exists.
7. Use browser verification for visible UI when a dev server exists.

## Guardrails
- Do not add gameplay systems outside the selected backlog item.
- Do not hardcode asset paths once the manifest exists.
- Do not build marketing/landing pages.
- Do not reveal exact requirements or success chance before resolution.

## Output
Summarize visible behavior, changed files, checks, acceptance criteria, and PO readability/feel validation.
