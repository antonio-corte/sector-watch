---
name: tag-authoring
description: Use when adding or reviewing Dispatch MVP scenario tags or passive tags from the approved registry without changing scenario balance or inventing custom passive behavior.
---

# Tag Authoring

## Required Reads
- `docs/spec/04-content-system-spec-v1.md`
- `docs/spec/05-content-authoring-guide-v1.md`
- `data/source/content-tags.yaml` when present

## Rules
- Tags must come from the approved registry.
- Every scenario must have non-empty tags.
- Every passive must reference valid tags.
- Tags should reflect actual mechanics and clue meaning.
- Passive triggers are `event.tags` intersecting `passive.tags`.
- No custom passive logic, scripting, or dynamic evaluation.

## Workflow
1. Inspect the clue, archetype, requirement shape, and hidden requirements.
2. Add the minimum useful tags from the registry.
3. Do not change clue text or requirements.
4. Run content validation.
5. Flag questionable semantic matches for Product Owner review.

## Output
Summarize tag changes, validation status, and PO semantic review items.
