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
- Level-up celebration art
- Scrollable long mission request text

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
- Long `Incoming Request` text is constrained to its card with scroll support when needed.
- Level-up screens use approved hero celebration art and do not repeat the shift grade.

## Post-QA Product Owner Follow-Up

After the initial automated pass, the Product Owner reviewed and approved the late V2 visual fixes for:

- end-of-shift grade badge placement
- level-up celebration art direction
- larger portrait-oriented level-up art frame
- scrollable mission request text for overflow cases

## Not Fully Automated

- Full-shift end summary and level-up visual review were Product Owner validated during follow-up, but not fully automated.
- Browser fake-time stepping was not used for final approval because Phaser's render loop advanced too slowly for a practical full-shift visual smoke in this pass.

## Manual Product Owner Validation

- Play one full shift.
- Confirm the end-of-shift grade badge placement feels right.
- Confirm level-up screens no longer need or show the grade.
- Confirm level-up celebration art remains framed without cutting off faces.
- Confirm long mission request text scrolls naturally.
- Confirm the full V2 UI feels coherent and not too busy.
- Confirm whether the V2.2 main menu composition should stay as-is or receive a final polish pass.
