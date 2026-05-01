# Sector Watch – Product Spec V1

---

## 1. Product Overview

### Working Title
Sector Watch

Earlier project docs and code may still use `Dispatch MVP` or `Dispatch Game` as historical/internal names. The approved V2 product name is `Sector Watch`.

### Genre
Single-player, session-based tactical dispatch strategy game

### Platform (V1)
Desktop web (Phaser + Vite)

---

## 2. Product Vision

The player is not the hero.

The player is the **dispatcher**, responsible for coordinating a small team of superheroes across a city during an active shift.

The game is about:
- making decisions under uncertainty
- interpreting incomplete information
- managing limited resources (heroes)
- learning from outcomes
- improving over repeated runs

---

## 3. Alpha Objective (V1 Goal)

The MVP must validate:

- The dispatch decision loop is engaging
- Event clues feel fair and learnable
- Roster availability creates meaningful tension
- Outcomes feel understandable and earned
- Players want to replay immediately

The MVP is NOT validating:
- narrative depth
- monetization
- large content scale
- long-term progression systems
- multiplayer or social features

---

## 4. Core Fantasy

You are responsible for outcomes.

You are:
- choosing who goes where
- deciding under pressure
- adapting when your best heroes are unavailable
- learning how the system works

The emotional experience should include:
- tension
- responsibility
- learning
- consequence
- recovery
- mastery

---

## 5. Design Pillars

### 5.1 Informed Guessing
Players never see exact requirements, but always receive enough information to make a reasoned decision.

### 5.2 Consequences Without Collapse
Mistakes matter, but one bad decision should not end a run.

### 5.3 Roster Tension Creates Strategy
The challenge comes from limited hero availability over time.

### 5.4 Session-Based Pressure
Each shift is a contained experience (8–12 minutes).

### 5.5 Feedback Teaches Mastery
The game must clearly explain outcomes after each event.

---

## 6. Session Structure

### Shift Length
Target: 8–12 minutes

### Shift Flow
1. Shift begins
2. Events begin spawning
3. Player responds to events
4. Heroes become unavailable over time
5. Shift ends when timer expires
6. Results + progression
7. Replay

### Shift Grade
End-of-shift grade is based only on successes, failures, and misses.

- S requires a perfect shift.
- A means no failures, but at least one event was missed.
- B/C/D are based on success percentage once failures exist.
- Injuries, XP, and bond progress are shown as metrics but do not affect grade.

---

## 7. Core Gameplay Loop

1. Event appears on map
2. Player selects event
3. Game enters **inspection mode (time paused)**
4. Player reads clue and assigns heroes
5. Player confirms dispatch
6. Game resumes (time continues)
7. Event resolves
8. Player receives feedback
9. Heroes enter new states (rest, injured, etc.)
10. Loop repeats

---

## 8. Time Model

### Active Mode
- Time advances
- Events spawn and expire
- Heroes travel and resolve missions

### Inspection Mode
- Triggered when player selects an event
- **All time pauses completely**
- Player makes decisions without time pressure

This is a core rule, not a UI effect.

---

## 9. Map Model

- The map is **visual only**
- Event positions are for readability and clarity
- Travel time is determined by **distance bands**, not spatial distance

Distance bands:
- Near
- Mid
- Far

---

## 10. Event Interaction Model

### Player Can:
- select event
- read clue
- inspect heroes
- assign heroes via drag-and-drop
- remove heroes before dispatch
- confirm dispatch

### Dispatch Rules:
- minimum 1 hero required
- maximum defined by event (1–3)
- full slot usage is optional

### After Dispatch:
- assignment is locked
- no recall
- no mid-mission changes

---

## 11. Hero System (High-Level)

### Roster
- 6 heroes in MVP

### Skills
- Combat
- Intellect
- Vigor
- Charm
- Mobility

Range: 1–10

### States
- Ready
- Traveling
- Resolving
- Returning
- Resting
- Injured
- Down

---

## 12. Progression System

### XP
- gained from successful missions
- not gained from failures or missed events
- mission XP pools are derived from event slot count
- persists across runs

### Leveling
- occurs **after shift ends**
- player selects 1 skill to increase (+1 permanently)
- MVP level cap is Level 12
- skills cannot increase above 10

### Reset Rules
- heroes fully recover after each shift
- injuries do not persist between shifts
- New Game resets all progression

---

## 13. Bond System

### Structure
- pair-based
- all heroes can bond with each other
- all bonds start at 0

### Progression
- successful missions together increase bond

### Thresholds
- Level 1: 3 missions
- Level 2: 9 missions
- Level 3: 18 missions

### Effect
- highest bonded pair grants bonus
- +5% per level (max 15%)

---

## 14. Event System

### Constraints
- max 3 active events
- each event requires 1–3 heroes

### Player Visibility

Before dispatch:
- clue text
- slots
- timer

Hidden:
- skill requirements
- success chance

After resolution:
- required skill graph
- team skill graph
- final success %
- bonus breakdown

---

## 15. Success Model

- based on how much of the event's required skill graph is covered by the team's capped skill graph
- excess team skill above an individual requirement does not improve the base chance
- influenced by:
  - team composition
  - passives
  - bond bonus

Design intent:
- outcomes must feel earned, not random

---

## 16. Passive System

- passives are **tag-driven**
- events contain tags
- passives trigger when matching tags are present

This is a simplified MVP system.

---

## 17. UI Principles

- clarity over complexity
- fast decision-making
- minimal friction
- readable under pressure

### Key Screens
- map view
- event inspection view
- result view
- end-of-shift summary

---

## 18. MVP Content Scope

- 6 heroes
- 48 scenarios
- 1 city
- no narrative systems
- no monetization
- no multiplayer

---

## 19. Success Criteria

The MVP is successful if players:
- understand the system quickly
- feel responsible for outcomes
- learn from feedback
- want to replay immediately

---

## 20. Product Definition Summary

A tactical dispatch game where the player:
- interprets clues
- assigns heroes
- manages availability
- learns through feedback
- improves over time

The core experience is:
**decision → consequence → learning → mastery**
