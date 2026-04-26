---
name: content-validation
description: Use when validating Dispatch MVP hero YAML, scenario YAML, tag registry, schemas, passives, hidden requirements, and content counts before runtime use.
---

# Content Validation

## Required Reads
- `docs/spec/01-locked-decisions-v1.md`
- `docs/spec/04-content-system-spec-v1.md`
- `docs/spec/05-content-authoring-guide-v1.md`
- `docs/spec/06-acceptance-criteria-v1.md`

## Validate
- All YAML files parse.
- All JSON schema files parse.
- Exactly 6 heroes exist for MVP.
- Scenario count matches the current approved content set.
- Heroes have `id`, `codename`, all 5 skills, and structured `passive`.
- Scenarios have `scenario_id`, `clue_text`, `slot_count`, `tags`, and all 5 hidden requirements.
- Skills and hidden requirements are within 1-10.
- Scenario tags and passive tags are non-empty and exist in the tag registry.
- Passives are tag-based only. No custom logic.

## Guardrails
- Do not change hero skills, hidden requirements, clue text, or balance unless explicitly requested.
- Report weak tag semantics as PO validation, not as automatic rewrites.

## Output
Report counts, validation pass/fail, errors grouped by file, and manual PO validation for tag meaning.
