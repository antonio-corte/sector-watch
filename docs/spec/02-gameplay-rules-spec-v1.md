# Sector Watch – Gameplay Rules Spec V1

---

## 1. Purpose

This document defines all **executable gameplay logic**.

All systems described here must:
- be deterministic
- be testable
- be reproducible
- avoid ambiguity

---

## 2. Core Game State

At any moment, the game state consists of:

- current_time (seconds since shift start)
- shift_timer_remaining
- active_events (max 3)
- hero_states (for all 6 heroes)
- pending_resolutions
- player_progression (xp, levels, bonds)

---

## 3. Time System

### 3.1 Time Advancement

Time advances ONLY in Active Mode.

Time does NOT advance in Inspection Mode.

---

### 3.2 Tick Rate

Recommended:
- 10 ticks per second (0.1s resolution)

All timers:
- decrement based on delta time
- must remain consistent across frame rates

---

## 4. Event Spawn System

### 4.1 Max Active Events
- Maximum: 3

---

### 4.2 Spawn Conditions

An event may spawn if:
- active_events < 3
- shift_timer_remaining > 0

---

### 4.3 Spawn Timing

Use structured randomness:

- Early phase (0–30%)
  - slower spawn rate
  - lower difficulty bias

- Mid phase (30–70%)
  - normal spawn rate
  - mixed difficulty

- Late phase (70–100%)
  - faster spawn rate
  - higher difficulty bias

---

### 4.4 Event Expiration

Each event has:
- expiration_timer

If expiration_timer reaches 0:
- event is removed
- counts as **missed event**

---

## 5. Dispatch System

### 5.1 Dispatch Trigger

Dispatch occurs when:
- player presses dispatch button
- at least 1 hero is assigned

---

### 5.2 Dispatch Output

For each assigned hero:

Set state:
- Ready → Traveling

Assign:
- target_event_id
- travel_timer

---

## 6. Travel System

### 6.1 Travel Time

Based on distance_band:

- Near → 5 seconds
- Mid → 10 seconds
- Far → 15 seconds

---

### 6.2 Travel Completion

When travel_timer reaches 0:

- Traveling → Resolving
- resolution_timer starts

---

## 7. Mission Resolution System

### 7.1 Mission Duration

Based on duration_band:

- Fast → random(20–30)
- Standard → random(30–45)
- Heavy → random(45–60)

---

### 7.2 Resolution Trigger

When resolution_timer reaches 0:
- resolve mission outcome

---

## 8. Success Calculation

### 8.1 Inputs

- team_skill_totals (sum of hero skills)
- event_required_skills
- passive_bonus
- bond_bonus

---

### 8.2 Skill Coverage Calculation

For each skill:

covered_skill = min(team_skill, required_skill)

coverage_ratio = covered_skill / required_skill

Clamp:
coverage_ratio = min(coverage_ratio, 1.0)

Team skill above the required skill does not increase coverage for that skill.

---

### 8.3 Base Score

Construct two 5-axis skill graphs:

- required_graph from event_required_skills
- covered_graph from covered_skill values (per §8.2)

```text
base_score = area(covered_graph) / area(required_graph)
```

If `area(required_graph) = 0`, then `base_score = 1`.

#### 8.3.1 Polygon Area Formula

Each graph is a closed polygon traced from the origin out along five evenly-spaced
axes — one per skill, in the canonical order Combat, Intellect, Vigor, Charm,
Mobility — with each vertex placed at distance `value_i` along axis `i`.

The polygon is decomposed into 5 triangles sharing the origin. Adjacent axis
vertices `v_i` and `v_(i+1 mod 5)` form the third side of each triangle, and the
angle between adjacent axes is constant `θ = 2π / 5`. Each triangle's area is
`(1/2) · v_i · v_(i+1) · sin(θ)`. Summing across all five gives:

```text
area(graph) = sin(2π/5) / 2 · Σ_{i=0..4}  max(value_i, 0) · max(value_(i+1 mod 5), 0)
```

The leading constant `sin(2π/5) / 2` is shared by both `area(covered_graph)` and
`area(required_graph)` and therefore cancels in the ratio. Only the sum of
adjacent-skill products matters for `base_score`.

#### 8.3.2 Why Area Coverage (Design Intent)

Area coverage is intentionally non-linear in per-axis coverage: a skill that
contributes to two adjacent triangles drops two products toward zero when it
goes uncovered. This is the design fix V1's averaged-ratio formula was missing —
under averaging, a missing axis costs only `1 / SKILLS.length` of the score, so
an asymmetric requirement could be passed with one weak hero. Under area
coverage, missing a required axis collapses both triangles touching that axis
and disproportionately reduces the base score, so meeting EACH required skill
matters, not just the average.

#### 8.3.3 Worked Example

Inputs (one mission, one team):

- `required = (combat=10, intellect=6, vigor=6, charm=8, mobility=8)`
- `team     = (combat=5,  intellect=12, vigor=3, charm=2, mobility=8)`

Step 1 — covered skills per §8.2 (`covered_i = min(team_i, required_i)`):

- `covered  = (combat=5,  intellect=6,  vigor=3, charm=2, mobility=8)`

Step 2 — adjacent-skill product sum (axis order Combat → Intellect → Vigor → Charm → Mobility → Combat):

- required: `10·6 + 6·6 + 6·8 + 8·8 + 8·10 = 60 + 36 + 48 + 64 + 80 = 288`
- covered:  ` 5·6 + 6·3 + 3·2 + 2·8 + 8·5  = 30 + 18 +  6 + 16 + 40 = 110`

Step 3 — base score (the `sin(2π/5)/2` constant cancels):

```text
base_score = 110 / 288 ≈ 0.3819
```

For comparison, the V1 averaged-ratio formula on the same inputs would give
`mean(0.5, 1.0, 0.5, 0.25, 1.0) = 0.65`. V2's area-coverage formula scores the
team materially lower because the two weak axes (charm, vigor) sit between two
others that are also under-covered, collapsing two triangles each. This is the
intended correction.

This worked example is pinned by the test fixture
`tests/successCalculator.test.ts → "T31 worked example — area-coverage base
score for an asymmetric requirement"`.

---

### 8.4 Apply Bonuses

final_score = base_score + passive_bonus + bond_bonus

---

### 8.5 Clamp Final Score

```text
final_score = clamp(final_score, 0.0, 1.0)
```

The clamp bounds are `[0, 1]` (V2 amendment, ratified per T30). Earlier draft
language used `[0.05, 0.95]` to guarantee tail-probability upsets — a 5% chance
the team still loses when fully-equipped, and a 5% chance they still win when
under-equipped. The V2 area-coverage formula (§8.3) is materially more
demanding than the V1 averaged-ratio formula it replaces, and tail-probability
upsets are explicitly out of design intent: outcomes should be deterministic
functions of team composition versus requirement, not coin flips on a stacked
deck. See `docs/spec/07-open-decisions-register-v1.md` for the resolution
record.

---

### 8.6 Outcome Roll

Generate random number R in [0,1]

If R <= final_score:
- SUCCESS
Else:
- FAILURE

---

## 9. Passive System Execution

### 9.1 Passive Trigger

Passive activates if:
- event.tags intersects passive.tags

---

### 9.2 Passive Effect

MVP rule:
- passive_bonus = fixed value (e.g. +0.05)

(No stacking beyond defined limits)

---

## 10. Bond System Execution

### 10.1 Determine Highest Bond Pair

For all hero pairs in team:
- find highest bond level

---

### 10.2 Apply Bonus

bond_bonus = bond_level × 0.05

Max: 0.15

---

## 11. Post-Resolution Effects

### 11.1 Success

- grant XP to all participating heroes
- increment bond progress for each pair

---

### 11.2 Failure

For each hero:
- apply injury

---

## 12. Injury System

### 12.1 First Injury

- apply -1 to all skills
- flag hero as injured

---

### 12.2 Second Injury

- hero becomes Down

---

## 13. Return System

After resolution:

- Resolving → Returning
- return_timer = travel_time

---

### 13.1 Return Completion

- Returning → Resting

---

## 14. Rest System

### 14.1 Rest Duration

- Success → 20 seconds
- Failure → 35 seconds

---

### 14.2 Rest Completion

- Resting → Ready

---

## 15. XP System

### 15.1 XP Gain

XP is awarded ONLY when a mission resolves as a success.

No XP is awarded for:
- failed missions
- missed events
- reading clues
- spawning events
- inspecting events

### 15.2 XP Pool

Each event has a slot count `S` in the range 1-3.

Use:

```text
xp_pool_base = 500
base_xp_pool(S) = 500 * (S + 0.25)
```

Pools:

- 1-slot event → 625 XP
- 2-slot event → 1125 XP
- 3-slot event → 1625 XP

### 15.3 XP Distribution

The success XP pool is split across the participating heroes:

```text
xp_per_hero = ceil(base_xp_pool(S) / participating_heroes_count)
```

Rules:

- Participating heroes are the locked dispatched hero IDs for that mission.
- Heroes who were not dispatched do not receive XP.
- Heroes at Level 12 do not accumulate more XP.
- XP uses integer values only; no decimal XP is stored or displayed.

---

## 16. Level-Up System

- occurs only after shift ends
- player selects 1 skill
- skill += 1
- heroes start at Level 1
- MVP level cap is Level 12
- skills cannot exceed 10
- skill choices already at 10 are not selectable

### 16.1 XP Required

XP required to advance from the current level to the next level:

```text
xp_to_next(current_level) = 1000 + 300 * (current_level - 1)
```

Total lifetime XP required to reach level `N`:

```text
total_xp_to_level(N) = (N - 1) * 1000 + 300 * (N - 1) * (N - 2) / 2
```

MVP cap:

- Level 12 is the maximum level.
- Total XP required to reach Level 12 is 27,500.
- Leveling can grant at most 11 permanent skill increases per hero in MVP.

---

## 17. Shift End

Trigger:
- shift_timer_remaining = 0

---

### 17.1 End Processing

- calculate shift score
- apply XP
- allow level-ups
- persist progression

### 17.2 Shift Grade

Grade uses only:
- successes
- failures
- misses

```text
total_missions = successes + failures + misses
success_rate   = successes / total_missions
```

If `total_missions = 0`, grade is D.

Grade rules:
- S: all missions succeeded
- A: no failures and at least one success, but the shift was not perfect
- B: failures exist and success rate is at least 70%
- C: failures exist and success rate is at least 50%
- D: success rate is below 50%, including all-miss shifts

All-miss shifts (`successes = 0`, `failures = 0`, `misses > 0`) grade as D.

Injuries, XP, and bond progress are displayed as shift metrics but do not affect the grade.

---

## 18. State Transition Summary

Ready → Traveling → Resolving → Returning → Resting → Ready

Failure path:
- Ready → Traveling → Resolving → Returning → Injured/Down

---

## 19. Determinism Rules

All systems must:
- produce same result given same inputs
- isolate randomness to explicit steps
- use seeded RNG where possible

---

## 20. Validation Requirements

System must support:
- unit testing of success calculation
- simulation of full shifts
- reproducible outcomes
