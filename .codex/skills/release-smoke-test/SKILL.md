---
name: release-smoke-test
description: Use near Dispatch MVP hardening to run or prepare full-shift smoke testing, playtest checklists, known issues, and Product Owner validation notes.
---

# Release Smoke Test

## Required Reads
- `docs/spec/06-acceptance-criteria-v1.md`
- `docs/spec/09-mvp-backlog-v1.md` M10 items
- Relevant specs for any failing area

## Smoke Flow
Verify:

1. App launches.
2. Start Shift works.
3. Events spawn.
4. Event inspection opens.
5. Time fully pauses during inspection.
6. Heroes can be assigned.
7. Dispatch locks assignment and resumes time.
8. Mission resolves.
9. Result screen reveals required/team skill data and bonuses.
10. Shift ends.
11. Summary appears.
12. Level-up flow works when applicable.
13. Save persists after shift.
14. New Game resets progression.

## Guardrails
- Fix blocking issues only unless the Product Owner approves broader polish.
- Keep known issues honest and concrete.

## Output
Report build/test commands, smoke status, blockers, known issues, and PO playtest checklist.
