# Sector Watch – Locked Decisions V1

---

## 1. Purpose of This Document

This document defines all **non-negotiable product decisions** for MVP.

These rules:
- MUST be followed by all agents
- MUST NOT be overridden without explicit Product Owner approval
- Take precedence over all other documents except direct PO instruction

---

## 2. Platform & Scope

- Platform: Desktop Web (Phaser + Vite)
- Input: Mouse primary, click + drag interactions
- Single-player only
- One persistent player profile
- No multiplayer, no monetization, no live services

---

## 3. Core Time Model

### 3.1 Active Mode
Time is running when:
- no event is being inspected
- heroes are traveling, resolving, or returning
- events are spawning or expiring

### 3.2 Inspection Mode
Time is **fully paused** when:
- player selects an event

While paused:
- no timers advance
- no events spawn
- no heroes change state
- no durations tick down

This is a **hard system rule**

---

## 4. Event Interaction Rules

### 4.1 Event Selection
- Player may select any active event
- Only one event may be inspected at a time

### 4.2 Inspection Behavior
Player may:
- read clue text
- inspect any hero
- assign heroes via drag-and-drop
- remove heroes before dispatch
- exit inspection without dispatching

### 4.3 Dispatch Requirements
- Minimum: 1 hero
- Maximum: defined by event (1–3)
- Player is NOT required to fill all slots

### 4.4 Lock-In Rule
After dispatch:
- hero assignment is locked
- no recall
- no changes allowed

---

## 5. Map Model

- Map is **purely visual**
- Spatial position has NO gameplay effect
- Travel time is determined ONLY by distance band

### Distance Bands (Locked Values)
- Near = 5 seconds
- Mid = 10 seconds
- Far = 15 seconds

---

## 6. Event System Constraints

- Maximum active events: 3
- Slot count per event: 1–3
- Events may expire if unattended

### Event Design Rule
- Some events are intentionally inefficient or unwinnable with fewer heroes
- This is a **core gameplay mechanic**, not a balance issue

---

## 7. Hero System Rules

### 7.1 Roster
- Exactly 6 heroes in MVP

### 7.2 Skills
Allowed skills:
- Combat
- Intellect
- Vigor
- Charm
- Mobility

Constraints:
- Range: 1–10
- All heroes must define all 5 skills

---

## 8. Hero States (Strict State Machine)

Each hero MUST be in exactly one state:

- Ready
- Traveling
- Resolving
- Returning
- Resting
- Injured
- Down

### State Rules

- Ready → available for dispatch
- Traveling → locked
- Resolving → locked
- Returning → locked
- Resting → unavailable
- Injured → usable with debuff
- Down → unavailable for remainder of shift

---

## 9. Injury Rules

### First Failure
- Hero receives injury
- Effect: -1 to ALL skills
- Duration: rest of current shift only

### Second Injury
- Hero becomes Down
- Unavailable for remainder of shift

### Reset Rule
- All injuries cleared at end of shift

---

## 10. Progression Rules

### XP
- Earned only from successful missions
- Failed missions grant 0 XP
- Missed events grant 0 XP
- No XP is granted from reading clues, spawning events, or inspecting events
- Persists across runs

### XP Award Formula
Each successful event pays one XP pool based on its slot count `S`.

- `xp_pool_base = 500`
- `base_xp_pool(S) = 500 * (S + 0.25)`
- 1-slot event pool = 625 XP
- 2-slot event pool = 1125 XP
- 3-slot event pool = 1625 XP

The XP pool is split among participating heroes:

- `xp_per_hero = ceil(base_xp_pool(S) / participating_heroes_count)`
- Participating heroes are the locked dispatched hero IDs for that mission
- Heroes who were not dispatched do not receive XP
- Heroes at Level 12 do not accumulate more XP

### Leveling
- Occurs ONLY at end of shift
- Player selects 1 skill to increase by +1
- Heroes start at Level 1
- MVP level cap is Level 12
- A hero receives one level-up choice for each level gained after Level 1
- Skills cannot be increased above 10

### Reset Conditions
- End of shift → heroes fully recover
- New Game → full progression reset

---

## 11. Bond System (Fully Locked)

### Structure
- Bonds exist between ALL hero pairs
- Initial value: 0

### Progression
- +1 bond point per successful shared mission

### Thresholds
- Level 1 → 3 points
- Level 2 → 9 points
- Level 3 → 18 points

### Effect
- Only highest bonded pair applies
- +5% per level
- Max bonus: +15%

---

## 12. Passive System Rules

- Passives are **tag-based only**
- No custom logic allowed in MVP
- All passive triggers must reference valid tags

---

## 13. Information Visibility Rules

### Before Dispatch (Hidden)
- Exact skill requirements
- Success probability
- Internal calculations

### After Resolution (Revealed)
- Required 5-skill graph
- Team 5-skill graph
- Final success %
- Passive contribution
- Bond contribution
- Success / failure result

---

## 14. Success Model Constraints

- Success is determined by:
  - covered required skill area
  - passive bonuses
  - bond bonuses
- Base skill success uses only the portion of the required skill graph covered by the team's skill graph.
- Hero skill totals above an individual scenario requirement do not increase base skill success.
- If the capped team graph fully covers the required graph, base skill success is 100%.
- If the capped team graph covers 50% of the required graph area, base skill success is 50%.
- Passive and bond bonuses add to the base skill success chance.
- Final success chance is clamped between 0% and 100%.

### Base Score Formula (V2 Amendment, ratified per T31)

Base skill success is computed by area coverage of two 5-axis polygons traced
through the canonical skill order Combat → Intellect → Vigor → Charm → Mobility.
Per §8.2 of the Gameplay Rules Spec, `covered_i = min(team_i, required_i)`. Per
§8.3 of the Gameplay Rules Spec, the polygon area reduces to
`sin(2π/5)/2 · Σ_i max(v_i, 0) · max(v_(i+1 mod 5), 0)`, and the constant
cancels in the ratio:

```text
base_score = area(covered_graph) / area(required_graph)
```

This supersedes the V1 averaged-ratio formulation. Rationale: the averaged
formulation undertaxed asymmetric requirements (a single missing axis cost only
1/5 of the score), so a heavily-required axis could be defeated by one weak
hero. Area coverage collapses both triangles adjacent to a missing axis,
correcting the V1 imbalance and enforcing the design intent that meeting EACH
required skill matters.

### Design Rule
- Outcomes must feel:
  - fair
  - explainable
  - consistent

---

## 15. Save System

- Single profile only
- Game saves:
  - after each shift

No mid-shift save required for MVP

---

## 15A. Shift Scoring

Shift grade uses only:
- successes
- failures
- misses

Injuries, XP, bond progress, and other metrics do NOT affect grade in MVP.

Let:

```text
total_missions = successes + failures + misses
success_rate   = successes / total_missions
```

If `total_missions = 0`, grade is D.

Grade rules:
- S: `successes = total_missions`
- A: non-perfect shift with `failures = 0` and `successes > 0`
- B: failures exist and `success_rate >= 70%`
- C: failures exist and `success_rate >= 50%`
- D: `success_rate < 50%`, including all-miss shifts

All-miss shifts (`successes = 0`, `failures = 0`, `misses > 0`) grade as D.

---

## 16. Content System Rules

### Source Format
- YAML is source-of-truth

### Runtime Format
- transformed JSON

### Required Fields

Heroes:
- id
- codename
- skills
- passive

Scenarios:
- scenario_id
- clue_text
- slot_count
- tags
- hidden_requirements

---

## 17. Tag System Rules

- All tags must exist in tag registry
- Passives must reference valid tags
- Scenarios must include tags

---

## 18. UI Interaction Rules

- Drag-and-drop is primary assignment method
- Click/tap opens inspection panels
- UI must prioritize:
  - clarity
  - speed
  - readability

---

## 19. Performance Rules

- Game must remain responsive at all times
- No blocking interactions during Active Mode
- Inspection Mode must be instant

---

## 20. Forbidden Behaviors

Agents MUST NOT:
- invent new mechanics
- change core rules
- introduce new systems
- bypass schema validation
- add hidden complexity

---

## 21. Authority Hierarchy

1. Product Owner
2. Locked Decisions
3. Product Spec
4. Gameplay Rules Spec
5. Content Schema
6. Implementation

---

## 22. Change Management

Any modification to this document:
- must be explicitly approved
- must be versioned
- must include justification
