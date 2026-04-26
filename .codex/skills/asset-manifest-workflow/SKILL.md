---
name: asset-manifest-workflow
description: Use when creating, wiring, replacing, or validating Dispatch MVP assets, placeholders, asset folders, and src/assets/asset-manifest.ts.
---

# Asset Manifest Workflow

## Required Reads
- `docs/spec/08-art-asset-pipeline-v1.md`
- `docs/spec/09A-mvp-backlog-asset-addendum-v1.md`
- UI specs when assets are displayed in scenes

## Workflow
1. Put assets under `public/assets` in the specified category.
2. Put art prompts/references under `docs/art` if needed.
3. Reference runtime assets through `src/assets/asset-manifest.ts`.
4. Use placeholders when final art is missing.
5. Do not delete placeholders until nothing references them.
6. Validate every manifest path exists.
7. Run build/browser checks when assets are wired into UI.

## Guardrails
- Do not invent final art direction.
- Do not overwrite approved final assets without explicit instruction.
- Do not hardcode asset paths in scenes.
- Missing final art should not block gameplay if placeholders are readable.

## Output
List assets added/replaced, manifest entries changed, validation results, and PO visual validation needed.
