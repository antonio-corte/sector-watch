# Sector Watch – UI/UX Spec V1

## 1. Purpose
This document defines the MVP user interface, interaction model, screen flow, and visual behavior for the desktop web version of the game.

The UI must prioritize:
- clarity
- speed of decision-making
- low interaction friction
- strong state readability
- effective post-event learning

The UI should support the core fantasy:
The player is operating a tactical dispatch console, not controlling heroes directly.

## 2. Platform Target
Primary Platform: Desktop web browser

Input Model:
- Mouse-first
- Click
- Hover
- Drag-and-drop

## 3. Visual Style Direction
- clean
- high-contrast
- readable
- slightly cinematic
- not cluttered

Priority: Function > Style

## 4. Primary Screen Layout
Main gameplay screen is divided into:
1. Top HUD
2. City Map Area
3. Hero Roster Panel

## 5. Top HUD
Displays:
- Shift Timer
- Active Event Count
- Status indicators

Timer pauses completely in inspection mode.

## 6. City Map Area
- Visual only
- Max 3 events
- Event markers show:
  - icon
  - slot count
  - distance band
  - timer

## 7. Hero Roster Panel
Each hero card shows:
- portrait
- codename
- state
- XP bar toward next level
- capped XP state at Level 12

## 8. Hero States
- Ready
- Traveling
- Resolving
- Returning
- Resting
- Injured
- Down

## 9. Hero Interaction
Active Mode:
- Click → detail
Inspection Mode:
- Click → detail
- Drag → assign
- Drag out → remove

## 10. Hero Detail Window
Shows:
- V2 HR dossier bio image
- codename
- level
- XP
- skills
- passive
- injuries
- bonds

## 11. Inspection Mode
Triggered by clicking event

RULE: FULL TIME PAUSE

## 12. Event Inspection Layout
Shows:
- clue
- timer
- slots
- distance
- heroes
- dispatch button

V2 presentation refinements:
- clue is titled `Incoming Request`
- long clue/request text must remain inside its card and may scroll when it overflows
- assignment uses bottom roster drag-and-drop into square slots
- occupied slots show mini assigned-hero art instead of redundant assigned text
- assigned-team radar may be shown, but it must not reveal exact requirements or success chance before dispatch

Hidden:
- requirements
- success %

## 13. Assignment Slots
- 1–3 slots
- drag to assign
- drag out to remove

## 14. Assignment Rules
Assignable:
- Ready
- Injured

Not assignable:
- all other states

## 15. Dispatch Action
- locks assignment
- resumes time
- heroes travel

## 16. Cancel Behavior
- exit inspection
- no changes saved
- time resumes

## 17. Result Screen
Shows:
- success/failure
- graphs
- final %
- bonuses
- XP gained
- injuries

## 18. Graph Visualization
Compare:
- required vs team skills
All 5 skills shown.

## 19. Result Explanation
The result screen must make the outcome understandable from its data. V2 may omit prose explanation text when final chance, roll, graphs, bonuses, XP, and injuries are clear enough to infer the reason.

## 20. Result Flow
Modal → dismiss → continue or end

## 21. End-of-Shift Summary
Shows:
- grade
- grade badge
- success/fail/miss
- XP
- bond progress

## 22. Level-Up Flow
- post shift
- show the active hero's approved level-up celebration image
- choose 1 skill
- +1
- skills at 10 are disabled
- no level-up choices are shown for Level 12 heroes
- do not repeat the shift grade on level-up screens

## 23. Main Menu
- Start Shift
- New Game

## 24. Screen Flow
Menu → Gameplay → Inspect → Result → End → Level Up

## 25. Feedback Requirements
UI must show:
- selection
- assignment
- invalid actions
- results

## 26. Readability Requirements
- clear text
- visible states
- readable timers

## 27. MVP Non-Requirements
Not required:
- mobile layout
- multiplayer UI
- cinematic UI

## 28. Acceptance Criteria
Player must be able to:
- start shift
- inspect event
- see time pause
- assign heroes
- dispatch
- see results
- finish shift
- level up
