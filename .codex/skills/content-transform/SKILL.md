---
name: content-transform
description: Use when building or updating the Dispatch MVP YAML-to-runtime-JSON transformation pipeline, including deterministic output and stripping authoring-only fields.
---

# Content Transform

## Required Reads
- `docs/spec/01-locked-decisions-v1.md`
- `docs/spec/04-content-system-spec-v1.md`
- The selected M2 backlog item

## Workflow
1. Run content validation first.
2. Load source YAML from `data/source`.
3. Normalize IDs, skill names, and tags only when the spec allows it.
4. Strip authoring-only fields such as `author_intent`, `fairness_check`, narrative notes, and design notes from runtime JSON.
5. Preserve runtime fields needed by gameplay: IDs, skills, passive data, tags, slot count, timing bands, and hidden requirements.
6. Write deterministic JSON to `data/runtime`.
7. Re-run validation/build checks.

## Guardrails
- YAML remains source of truth.
- Generated runtime files must not be manually edited.
- Do not mutate source definitions during transform.

## Output
List generated files, stripped fields, validation results, and any source content issues discovered.
