# Dispatch Game – Content System Spec V1

---

## 1. Purpose

Defines how content (heroes, scenarios, tags) is authored, validated, transformed, and consumed by the game.

This is the backbone of:
- Codex automation
- content scalability
- gameplay consistency

---

## 2. Content Architecture Overview

Content flows through 3 layers:

1. Source Layer (YAML)
2. Validation Layer (Schema + Rules)
3. Runtime Layer (Clean JSON)

---

## 3. Source Content (YAML)

### 3.1 Heroes

Hero YAML files are the **authoring source of truth**.

They include:
- identity fields
- skill values
- passive definition
- optional descriptive metadata

---

### 3.2 Scenarios

Scenario YAML files define:
- clue text
- slot count
- timing bands
- hidden requirements
- tags

---

### 3.3 Tags

Tags are required for:
- passive triggering
- content classification
- validation

---

## 4. Content Separation

### Runtime Fields (Required)

Used in gameplay:
- id
- skills
- passive logic
- tags
- slot count
- timing

---

### Authoring Fields (Ignored at Runtime)

Used only for design:
- author_intent
- fairness_check
- narrative text
- design notes

---

### Derived Fields

Generated during transformation:
- success calculation inputs
- graph values
- passive activation flags

---

## 5. Tag System

### 5.1 Purpose

Tags drive:
- passive effects
- scenario classification

---

### 5.2 Rules

- Every scenario MUST have tags
- Every passive MUST reference tags
- Tags must exist in the global tag registry

---

### 5.3 Tag Behavior

Passive triggers when:
event.tags ∩ passive.tags ≠ empty

---

## 6. Passive System (Content Layer)

### Allowed Structure

Passive must define:
- type
- tags

Example:
type: tag_bonus
tags: [panic, crowd]

---

### Constraints

- No custom logic
- No scripting
- No dynamic evaluation
- Only tag matching

---

## 7. Scenario Requirements

Each scenario MUST define:

- scenario_id
- clue_text
- slot_count (1–3)
- tags
- hidden_requirements

---

### Hidden Requirements

Must include all 5 skills:
- combat
- intellect
- vigor
- charm
- mobility

---

## 8. Validation System

Validation occurs BEFORE runtime.

---

### 8.1 Schema Validation

Ensures:
- required fields exist
- correct data types
- valid ranges

---

### 8.2 Rule Validation

Ensures:
- tags are valid
- passives reference valid tags
- slot count within bounds
- skills within range

---

### 8.3 Failure Conditions

Validation fails if:
- missing required fields
- invalid tag
- invalid skill value
- malformed passive

---

### 8.4 Warning Conditions

Warnings include:
- weak clue-to-tag mapping
- duplicate scenarios
- extreme difficulty imbalance

---

## 9. Transformation Pipeline

### Step 1: Load YAML
Read all hero and scenario files

### Step 2: Strip Authoring Fields
Remove:
- author_intent
- fairness_check
- narrative-only text

### Step 3: Normalize Data
- normalize skill names
- normalize tags

### Step 4: Validate
Run schema + rules

### Step 5: Output Runtime JSON

---

## 10. Runtime Data

Runtime format must be:
- minimal
- fast to read
- deterministic

---

### Example Runtime Scenario

{
  "id": "train_escape",
  "tags": ["panic", "mobility"],
  "slot_count": 2,
  "requirements": {...}
}

---

## 11. Determinism Requirements

Content must be:
- consistent
- predictable
- reproducible

No:
- hidden logic
- dynamic schema changes
- runtime mutation of definitions

---

## 12. Codex Integration Rules

Agents must:

- NEVER bypass validation
- NEVER invent tags
- NEVER modify schema without approval
- ALWAYS validate before use

---

## 13. Acceptance Criteria

Content system passes if:

- all YAML validates
- runtime JSON is generated successfully
- passives trigger correctly via tags
- no invalid data reaches gameplay
