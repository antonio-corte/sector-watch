---
name: gameplay-rule-tests
description: Use when creating or reviewing deterministic tests for Dispatch MVP gameplay rules such as time pause, success calculation, passives, bonds, injuries, hero states, and event timers.
---

# Gameplay Rule Tests

## Required Reads
- `docs/spec/01-locked-decisions-v1.md`
- `docs/spec/02-gameplay-rules-spec-v1.md`
- `docs/spec/06-acceptance-criteria-v1.md`
- The selected gameplay backlog item

## Test Targets
- Time advances only in Active Mode.
- Inspection Mode pauses shift timer, event timers, hero timers, spawns, and state changes.
- Success formula: skill ratios, averaging, passive bonus, bond bonus, 0.05-0.95 clamp.
- Passive matching: tag intersection only.
- Bond bonus: highest bonded pair only, +5% per level, max +15%.
- Injury: first failure gives -1 all skills for shift, second makes Down.
- Hero state transitions follow the strict state machine.
- Travel times use distance bands only.

## Guardrails
- Keep randomness isolated or seeded.
- Prefer pure function tests for rules.
- Test names should map to spec rules.

## Output
List covered rules, test files changed, commands run, and any remaining untested rules.
