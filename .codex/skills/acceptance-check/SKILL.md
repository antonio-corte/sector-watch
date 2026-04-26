---
name: acceptance-check
description: Use after any Dispatch MVP implementation to map changed behavior to backlog acceptance criteria and docs/spec/06-acceptance-criteria-v1.md.
---

# Acceptance Check

## Required Reads
- `AGENTS.md`
- `docs/spec/06-acceptance-criteria-v1.md`
- The completed backlog item
- Relevant specs and changed files

## Workflow
1. List each backlog acceptance criterion.
2. Mark each as passed, failed, or unverified.
3. Map relevant global MVP criteria from `06-acceptance-criteria-v1.md`.
4. Confirm checks were run or explain why not.
5. Identify Product Owner manual validation items.

## Guardrails
- Do not claim a criterion passed unless there is code, content, or check evidence.
- Treat feel, clarity, pacing, and readability as PO validation unless directly testable.

## Output
Use:

- `Passed`
- `Failed`
- `Unverified`
- `Checks`
- `Manual PO validation`
