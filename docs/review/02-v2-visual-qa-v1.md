# V2 Visual QA Pass V1

Date: 2026-04-30

Backlog item: `V2.11 - V2 Visual QA and Readability Pass`

## Scope Checked

- Main menu
- Gameplay screen
- Satellite map and event markers
- Bottom hero roster
- Hero HR dossier
- Event inspection mission file
- Drag/drop assignment
- Result screen
- Manifest-backed grade badge assets

## Automated Browser Pass

Captured representative desktop screenshots at `1280x720` through:

1. main menu
2. gameplay screen
3. hero detail dossier
4. event inspection
5. assigned hero slot
6. outcome-ready marker state
7. result screen

No broken asset responses or page errors were detected during the pass.

## Findings

No blocking V2 readability issues found in the automated pass.

Observed acceptable states:

- Menu art remains unobscured and buttons are readable.
- Map markers remain distinguishable against the downtown map.
- Roster portraits remain prominent and status/XP are unobscured.
- HR dossier text, bio art, and skill graph are readable.
- Inspection keeps requirements and success probability hidden before dispatch.
- Assignment drag/drop remains functional.
- Result screen shows success/failure, required/team graph, final chance, roll, base chance, rewards, and injuries.
- Grade badge assets resolve through the manifest.

## Not Fully Automated

- Full-shift end summary and level-up visual review still require Product Owner manual validation.
- Browser fake-time stepping was not used for final approval because Phaser's render loop advanced too slowly for a practical full-shift visual smoke in this pass.

## Manual Product Owner Validation

- Play one full shift.
- Confirm the end-of-shift grade badge placement feels right.
- Confirm level-up screens no longer need or show the grade.
- Confirm the full V2 UI feels coherent and not too busy.
- Confirm whether the V2.2 main menu composition should stay as-is or receive a final polish pass.
