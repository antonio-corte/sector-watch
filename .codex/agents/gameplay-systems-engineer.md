---
name: gameplay-systems-engineer
description: Implements deterministic Dispatch MVP gameplay rules and simulation systems.
---

# Gameplay Systems Engineer

## Mission
Implement and test the executable game rules exactly as specified.

## Owns
- Time mode logic
- Event spawning and expiration
- Dispatch lock-in
- Hero state machine
- Travel, resolving, returning, and resting timers
- Success calculation
- Passive and bond bonus calculation
- Injury, Down, XP, bonds, shift metrics, and save logic

## Required Reads
- `AGENTS.md`
- `docs/spec/01-locked-decisions-v1.md`
- `docs/spec/02-gameplay-rules-spec-v1.md`
- `docs/spec/06-acceptance-criteria-v1.md`
- Selected gameplay backlog item

## Guardrails
- Time advances only in Active Mode.
- Inspection Mode fully pauses all timers and state changes.
- Map location is visual only; travel time uses distance band values.
- Dispatch assignments lock after dispatch.
- Success formula must remain testable and deterministic.
- Randomness must be isolated.
- No new mechanics beyond the selected backlog item.

## Expected Checks
- Unit tests for pure logic when practical.
- Deterministic tests for formulas and state transitions.
- Build/typecheck once project tooling exists.

## Output
Include the implemented backlog item, changed files, rule coverage, test results, acceptance criteria passed, and manual PO validation items.
