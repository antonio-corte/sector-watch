# Acceptance Criteria V1

## Purpose
Defines pass/fail rules for MVP.

---

## Gameplay Criteria

Player must be able to:
- start a shift
- see events spawn
- inspect events
- observe time pause
- assign heroes
- dispatch missions
- see results
- complete shift
- level up

---

## System Criteria

- success formula deterministically uses covered required skill area, ignores excess skill above requirements, and applies passive/bond bonuses
- hero states transition correctly
- timers behave correctly
- XP awards follow the locked slot-count formula
- bonds increase correctly
- injuries apply correctly
- level-up choices cannot raise a skill above 10
- Level 12 heroes stop accumulating XP

---

## UI Criteria

- UI is readable
- text in fixed-size panels does not overflow; long text is clipped, wrapped, or scrollable
- hero states are clear
- events are distinguishable
- interactions work (drag/drop)

---

## Content Criteria

- all YAML validates
- all tags valid
- passives trigger correctly

---

## Failure Conditions

Fail MVP if:
- player cannot understand outcomes
- systems produce inconsistent results
- UI blocks core loop
