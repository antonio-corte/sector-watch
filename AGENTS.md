# Dispatch MVP – Codex Working Rules

## Human Role

The human is the Product Owner and final validator.

Codex may implement code, propose plans, run checks, and review changes, but Codex must not invent product direction.

## Source of Truth Order

Use this priority order:

1. docs/spec/01-locked-decisions-v1.md
2. docs/spec/00-product-spec-v1.md
3. docs/spec/02-gameplay-rules-spec-v1.md
4. docs/spec/10-v2-visual-direction-v1.md
5. docs/spec/03-ui-ux-spec-v1.md
6. docs/spec/04-content-system-spec-v1.md
7. docs/spec/05-content-authoring-guide-v1.md
8. docs/spec/06-acceptance-criteria-v1.md
9. docs/spec/08-art-asset-pipeline-v1.md
10. docs/spec/11-v2-ui-backlog-v1.md
11. docs/spec/09-mvp-backlog-v1.md
12. docs/spec/09A-mvp-backlog-asset-addendum-v1.md
13. docs/spec/07-open-decisions-register-v1.md

If documents conflict, follow the higher-priority document.

For V2 UI and visual polish, `docs/spec/10-v2-visual-direction-v1.md`
defines the approved presentation direction. It may refine V1 placeholder
visual treatment, but it must not override locked gameplay decisions, product
vision, gameplay rules, acceptance criteria, or required UI interactions.

## Mandatory Workflow

For every non-trivial task:

1. Read the relevant spec files first.
2. State the backlog item being implemented.
3. Produce a short implementation plan.
4. Implement only that backlog item.
5. Avoid unrelated refactors.
6. Run relevant checks.
7. Summarize changed files.
8. State which acceptance criteria passed.
9. State what the Product Owner must manually validate.

## Forbidden Behavior

Do not:
- invent mechanics
- change locked decisions
- add systems outside MVP scope
- change source YAML balance unless explicitly asked
- bypass validation
- hardcode asset paths outside the asset manifest
- modify unrelated files
- rewrite large architecture without approval

## Commit Discipline

One backlog item equals one reviewable unit of work.

Do not combine multiple backlog items unless explicitly asked.

## Product Owner Validation

After each task, clearly list:
- what changed
- what passed
- what remains unverified
- what should be manually tested
