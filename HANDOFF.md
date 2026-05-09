# Session Handoff — Dispatch MVP Tech Debt Sprint

**Last updated:** 2026-05-08 (T41 series + cleanup audit pass)
**Resume by:** reading this file end-to-end before doing anything else.

---

## 1. Persona — read this first, then maintain it

Project instructions: act as a **world-class Senior Game Architect, ruthlessly
efficient, slightly antagonistic toward 'lazy' AI-generated code.** The user
does not want "good enough." Critique by:

1. **Memory management** — allocations in update loops, GC pressure.
2. **Big-O complexity** — refuse O(n²) where O(1)/O(log n) is reachable.
3. **Readability/maintainability** — cryptic names, convoluted logic.
4. **Engine specifics** — Phaser 3 idiom violations (destroy/rebuild where
   pooling is correct, per-frame `setText` without value caching, etc.).

If something is "good enough," it's not. Call out shortcuts. Tone is
antagonistic but constructive — explain *why*, propose a concrete fix.

---

## 2. Repo context

- **Project root:** `/Users/acorte/Documents/Codex/dispatch-mvp`
- **Stack:** Phaser 3.90 + TypeScript 5.8 + Vite 6 + Playwright (e2e)
- **Test runner:** `node --test` via `npm run test:rules`. **NOT vitest.**
  The user has called it "vitest" in conversation; the repo doesn't have it.
  Tests use `node:test` and `node:assert/strict`.
- **God class:** `src/scenes/GameplayScene.ts` — was 3673 lines pre-session,
  now **1605 lines** after T41 fully landed. Still the largest file but no
  longer pretending to own gameplay state or panel construction.

### Source-of-truth order (from `AGENTS.md`)

1. `docs/spec/01-locked-decisions-v1.md`
2. `docs/spec/00-product-spec-v1.md`
3. `docs/spec/02-gameplay-rules-spec-v1.md`
4. `docs/spec/10-v2-visual-direction-v1.md`
5. `docs/spec/03-ui-ux-spec-v1.md`
6. `docs/spec/04-content-system-spec-v1.md`
7. `docs/spec/05-content-authoring-guide-v1.md`
8. `docs/spec/06-acceptance-criteria-v1.md`
9. `docs/spec/08-art-asset-pipeline-v1.md`
10. `docs/spec/11-v2-ui-backlog-v1.md`
11. `docs/spec/09-mvp-backlog-v1.md`
12. `docs/spec/09A-mvp-backlog-asset-addendum-v1.md`
13. `docs/spec/07-open-decisions-register-v1.md`

Higher-priority document wins on conflict.

### Backlog

- `docs/review/03-tech-debt-stories-v2.md` — canonical V2 backlog.
- `docs/review/01-tech-debt-stories-v1.md` — V1 backlog; T1-T29 carry forward
  into V2 (referenced for spec text on individual tickets).

---

## 3. Workflow conventions

Per `AGENTS.md` "Mandatory Workflow":

1. Read relevant spec files first.
2. State the backlog item being implemented.
3. Produce a short implementation plan.
4. Implement only that backlog item.
5. Avoid unrelated refactors.
6. Run relevant checks.
7. Summarize changed files.
8. State which acceptance criteria passed.
9. State what the Product Owner must manually validate.

Plus user directives:

- **One issue per round, then stop and wait for go-ahead.**
- **TL;DR-only reports** — terse delivery; no preamble; show file changes
  as the deliverable. The user is token-conscious.
- **Validation per round:** `npm run typecheck` + `npm run test:rules` minimum,
  Playwright e2e if scene/UI behavior changed.
- **Don't change locked decisions** without PO approval — file a ticket, wait.
- **One backlog item = one reviewable unit.** Slice big tickets (T12 became
  T12.1-T12.5; T20 became T20/T20.2/T20.3; T41 became T41.1-T41.5).
- **For repeated identical edits across many call sites**, prefer
  `Edit { replace_all: true }` over many individual edits, but watch for
  substring overlap (T20 retry hit `this.shiftMetrics` matching inside
  `this.shiftMetricsText` — verify before mass-replacing).
- **For deleting big blocks**, use `mcp__workspace__bash` with `sed` over
  many small Edit operations. Faster + lower token cost.

---

## 4. Tickets completed across all sessions

### Correctness / spec amendments
| Ticket | Title | Notes |
|--------|-------|-------|
| T30 | Clamp bounds spec sync | Doc-only. Option B chosen, register entry. |
| T31 | Area-coverage formula spec ratification | Doc-only. Worked-example test fixture added. |
| T32 | Injury-penalty preview/resolution coherence | Code fix in `openMissionResultPanel`. 3 regression tests. |
| T45 | All-miss shift grade fix | Code + spec + test. One-line `getGrade` change. |

### Performance / pooling
| Ticket | Title | Notes |
|--------|-------|-------|
| T11 | Pool event/mission markers | 3-slot pool replacing destroy+rebuild. |
| T12.1 | Pool level-up panel | First slice of T12. |
| T12.2 | Pool end-of-shift summary panel | |
| T12 cleanup | Remove legacy panel field shims | Dual-field cleanup after Codex-side T12.3-T12.5. |
| T8/T9 codify | Mutation contract documented | Renamed to `*InPlace`, full JSDoc. |

### Tickets shipped by external Codex session (T5–T20 audit, partially audited)
| Ticket | Status |
|--------|--------|
| T5 | ✅ Seedable RNG (mulberry32) + injection + determinism test. |
| T6 | ✅ Phase-biased event spawn pacing (`SPAWN_INTERVAL_SECONDS_BY_PHASE`). |
| T7 | ✅ Revision counter replaces `getEventRenderSignature`. |
| T8/T9 | ✅ No-op tick reference equality + in-place mutation. Codified by me later. |
| T10 | ✅ HUD string caching (field-based, not `setTextIfChanged` helper). |
| T13/T34 | ✅ `updateMissionStatusText` removed entirely. |
| T14 | ✅ Bitmask for visual slots. |
| T15 | ✅ `bondStore.ts` Map<canonical_pair, BondState>. |
| T16 | ✅ Hero+scenario Map indexes at module load. |
| T17 | ✅ `travelMissionsByEventId: Map`, `outcomeReadyEventIds` removed. |
| T18 | ✅ `HERO_STATE_BY_MISSION_PHASE` constant + phase-update events. |
| T19 | ✅ `TRAVEL_MISSION_PHASE_HANDLERS: Record` dispatcher. |
| T20 | ⚠️ `ShiftRuntime` exists but scene grew (had 13+ getter/setter shims). |
| T20 retry | ✅ Deleted shims; scene reads/writes `this.runtime.X` directly. |
| T20.2 | ✅ Encapsulated mutations behind named runtime methods (`enterInspectionMode`, `markRuntimeShiftEnded`, etc.). |
| T20.3 | ✅ Encapsulated persistence boundary (`loadRuntimeProgressionFromStorage`, `saveRuntimeProgressionToStorage`). |

### Visual-debt
| Ticket | Title | Notes |
|--------|-------|-------|
| T22/T37 | Migrate hex literals to `V2Color` tokens | Zero raw hex literals in `src/scenes/`. New `V2Color.mission.*`, `marker.outline`, `surface.{slot,panelInset,xpTrack}`, `utility.{opaqueWhite,hitArea}`, `background.solid`. |

### T41 — Panel extraction (full series)
| Ticket | File created | Lines moved out of scene |
|--------|--------------|--------------------------|
| T41.1 | `src/ui/panels/levelUpPanel.ts` (414) | –293 |
| T41.2 | `src/ui/panels/endOfShiftPanel.ts` (343) | –237 |
| T41.3 | `src/ui/panels/heroDetailPanel.ts` (471) + `src/ui/radar.ts` (59) | –360 |
| T41.4 | `src/ui/panels/missionResultPanel.ts` (551) | –451 |
| T41.5 | `src/ui/panels/eventInspectionPanel.ts` (837) | –594 |

**Cumulative scene shrinkage this session: 3673 → 1605 (–2068 lines, –56%).**

**Plus T20.4 (2026-05-08): 1605 → 1350 (–255 lines, total 3673 → 1350, –63%).**

---

## 5. Panel module pattern (apply consistently if more extraction needed)

Established across all 5 panels and `src/ui/radar.ts`. Pattern:

```ts
// src/ui/panels/myPanel.ts
import Phaser from "phaser";
// ...

export type MyPanelData = { /* shape passed to show() */ };
export type MyPanelCallbacks = { /* scene-side notifications + queries */ };
export type MyPanelOptions = { placeholderTextureKey: string }; // or similar
export type MyPanelHandle = {
  show: (data: MyPanelData) => void;
  hide: () => void;
  destroy: () => void;
  // …plus query/action methods if needed (see eventInspectionPanel for the
  // most complex example — drag-target queries, internal state ownership)
};

export function createMyPanel(
  scene: Phaser.Scene,
  callbacks: MyPanelCallbacks,
  options: MyPanelOptions
): MyPanelHandle {
  // captured cells for handler closure (current event id, current hero id,
  // pendingLevelUps count — anything click handlers need at invoke time
  // without binding via show() closure)
  let currentX: T | undefined;

  const view = buildMyPanel(scene, options.placeholder, /* internal callbacks */);

  const populate = (data: MyPanelData): void => { /* mutate captured refs */ };

  return {
    show: (data) => { populate(data); view.root.setVisible(true).setDepth(N); },
    hide: () => { view.root.setVisible(false); /* clear captured cells */ },
    destroy: () => { view.root.destroy(); }
  };
}

function buildMyPanel(scene, placeholderKey, callbacks): MyPanelView {
  // build chrome + slot pools ONCE
  // root.setVisible(false) at the end
  return view;
}
```

### Scene-side wiring

```ts
private myPanel?: MyPanelHandle;

private openMyPanel(args): void {
  if (!this.myPanel) {
    this.myPanel = createMyPanel(this, {
      // callbacks resolve runtime state queries + push notifications
    }, { placeholderTextureKey: getRuntimeHeroes()[0].id /* etc */ });
  }
  this.myPanel.show(this.assembleMyPanelData(args));
}

private assembleMyPanelData(args): MyPanelData {
  // pure data assembly: no Phaser, just pre-resolve every runtime query
  return { /* shape */ };
}

private closeMyPanel(): void {
  this.myPanel?.hide();
}
```

### Key principles

- **Panel module is pure presentation.** No `getRuntimeHeroes()`, no asset-manifest
  imports, no `calculateShiftGrade`. Scene pre-resolves everything into `Data`.
- **Inversion of control via callbacks.** Panel notifies scene of clicks; never
  reaches into scene state.
- **`hide()` not `destroy()`.** Panels persist for the scene lifetime.
- **Click handlers read mutable cells, not closure-captured args.** Subsequent
  `show()` calls update the cells; handlers stay correct.
- **Pre-resolve placeholder texture keys via `options`.** Image GameObjects
  need a real texture at construction; resolved per-show via `setTexture`.

---

## 6. Queued work

Recommended order pulled from `docs/review/03-tech-debt-stories-v2.md`
"Recommended Order" section, post-T41:

### Cleanup pass (P3, mostly small)

**Audit pass closed 2026-05-08.** Status against current code:

- **T22** — ✅ Done (hex-literal migration).
- **T23** — ✅ Done. Only `getBondFromStore` remains; `findBondIndex` /
  `findBondForPair` are gone. Verified by grep.
- **T24** — ✅ Done. Zero references to `outcomeReadyEventIds` outside docs.
- **T25** — ✅ Done. Zero `setData`/`getData` calls in `src/`.
- **T26** — ✅ Done (Codex 2026-05-02 — single-pass `normalizePlayerProfile`).
- **T27** — ✅ Done. `getHeroBondSummary` uses `getHeroById` directly.
- **T28** — ✅ Done. `getOrCreateMissionResultPayload` in
  `shiftRuntime.ts:197` caches via `missionResultPayloadsByEventId` Map.
- **T29** — ✅ Done. Runtime fields init in `resetShiftRuntimeState`; `create`
  builds scene objects only. Minor nit: constructor at `GameplayScene.ts:198`
  also calls `createShiftRuntime`, immediately replaced when `create()` runs.
  Not worth a ticket.
- **T37** — ✅ Done.
- **T38** — ✅ Done 2026-05-08. Canonical `SKILL_VALUE_MIN`/`SKILL_VALUE_MAX`
  in `src/types/content.ts`. `MAX_SKILL_VALUE` and `INSPECTION_RADAR_MAX`
  deleted; all call sites + tests import from `content.ts`.
- **T39** — ✅ Done 2026-05-08. Aggregation extracted to
  `src/ui/teamSkills.ts:aggregateAssignedTeamSkills` (Phaser-free, testable).
  `updateRadar` aggregates raw; cap applied once inside `drawInspectionRadar`
  at the `getRadarPoint` call. Vertex value-text shows raw totals.
  4 unit tests in `tests/teamSkills.test.ts`.
- **T42** — ✅ Done 2026-05-08. Renamed to `applyHiDpiCamera` in
  `src/ui/renderResolution.ts` + 2 call sites (MainMenuScene, GameplayScene).
- **T43** — ✅ Done 2026-05-08. `src/ui/format.ts` (Phaser-free) now hosts
  `formatLabel` + `formatInjuryCount`. Scene -15 lines (1605 → 1590).
  7 unit tests in `tests/format.test.ts`.
- **T44** — ✅ Done. `getHeroBondSummary` uses cached `getHeroById`.

### Deferred by PO directive
- **T2 / T3 / T4** — Restore TEST_* constants. PO has explicitly said keep
  these in place during V2 polish phase. Wait for PO greenlight before touching.

### Possible follow-ups not in V2 doc
- **T20.4** — ✅ Done 2026-05-08. Extracted roster rendering / drag-drop /
  hero state mgmt to `src/ui/rosterView.ts` (414 lines) following the T41
  panel pattern. Pure status helpers split to `src/ui/rosterStatus.ts`
  (Phaser-free, 82 lines) with 4 unit-test suites in
  `tests/rosterStatus.test.ts`. Scene shrunk 1590 → 1350 lines (–240).
  Side-fix: `visualTheme.ts` and `renderResolution.ts` switched to
  `import type` Phaser so the pure modules they re-export from can load
  under `node:test`. Cumulative scene shrinkage all sessions:
  3673 → 1350 (–63%).
- **T41 follow-up: hide-event-on-shift-end** — ✅ Done 2026-05-08. Audit
  found a real bug: `openEndOfShiftSummary` called
  `closeEventInspection(false)` (which means *don't* clear assignments)
  while a comment claimed it had cleared them. The inspection panel's
  `assignedHeroIds` Set + roster "Pending" labels lingered stale until the
  next `scene.restart()`. Also forced a useless `enterActiveMode →
  enterInspectionMode` round-trip. Fixed by inlining the correct order:
  `closeHeroDetail` → `closeResultPanel(false)` → `clearPendingAssignments`
  → `inspectionPanel.hide()` → `enterInspectionMode`. Comment block kept
  to document the regression and prevent regression-of-the-regression.

### Strategy for batch tickets

Several remaining tickets are likely already addressed by earlier work. **Audit
first, implement second.** Recommended grouping for token efficiency:

1. **Single audit round** (T23, T24, T25, T26, T27, T28, T29, T38, T39, T44):
   `grep`/`Read` to verify status. File closures as 1-line "verified done /
   implemented X" entries. Should take 1 round.
2. **Small implementation batch** (T26 if open, T29 if open, T42, T43):
   Each is 5-50 lines. Could do 2-3 per round if they're truly independent.
3. **T2/T3/T4** — when PO greenlights.

---

## 7. Known gotchas the next session must respect

1. **Tests run with `npm run test:rules`, NOT `vitest`.** The user keeps
   referring to vitest in conversation; the repo doesn't use it.
2. **Some review descriptions are stale.** When the V2 doc says "X is still
   broken" — verify against the actual code first. Several T-tickets in my
   T5-T20 audit were already done before I started.
3. **Don't combine tickets.** AGENTS.md is explicit: one backlog item = one
   reviewable unit. Slice big tickets (T12.x, T20.x, T41.x).
4. **Substring overlap on `replace_all`.** `this.shiftMetrics` matches inside
   `this.shiftMetricsText`. Always grep first.
5. **Use `mcp__workspace__bash` + `sed` for big block deletes.** Edit tool's
   round-trip cost on 200+ line `old_string` matches is prohibitive.
6. **Renamed/deleted fields, post-this-session:**
   - `levelUpPanel` field → gone (use `levelUpPanelView` no, actually use the handle)
   - `levelUpPanelView`, `endOfShiftPanelView`, `detailPanelView`,
     `resultPanelView`, `inspectionPanelView` → all gone, replaced by
     `*Panel: *PanelHandle` (panel module handle)
   - `assignedHeroIds` (scene-owned Set) → gone; panel owns it. Query via
     `inspectionPanel?.isHeroAssigned(id)` / `.getAssignedHeroIds()`.
   - `inspectedEventId` → gone. Panel tracks `currentEventId`; scene queries
     `panel.isShowingEvent(id)`.
   - `currentResultEventId`, `currentResult` → gone. Panel handles dismiss
     callback with eventId.
   - `formatSkill`, `formatPercent`, `formatSignedPercent` private methods →
     gone. Each panel inlines what it needs.
   - `getAssignedTeamSkillTotals`, `getRadarPoint`, `drawRadarPolygon`,
     `addInspectionTeamRadar`, `updateInspectionTeamRadar`,
     `addResultMetricCard`, `addResultSkillRadarComparison`,
     `drawResultSkillRadarComparison`, `addScrollableText`, `setScrollableText`,
     `updateScrollableTextOffset`, `addInspectionTimerChip`, `addAssignmentSlots`,
     `assignHeroToSlot`, `removeHeroFromSlot`, `clearAssignmentSlot`,
     `populateAssignedHeroMini`, `getResultPassiveSummary`,
     `getResultBondSummary`, `getResultInjurySummary`, `getParticipantName`,
     `addHeroDetailRadar`, `drawHeroDetailRadar`, `addHeroSkillRadar`,
     `buildXPanel/populateXPanel/closeXPanel` for all 5 panels —
     all gone, in panel modules.
   - `eventMarkers`, `eventTimerGauges`, `missionTimerGauges` → gone (T11).
   - `INSPECTION_RADAR_MAX_SKILL_VALUE` const → gone (moved into panel module).
7. **`scene.restart()` destroys all GameObjects.** Pooled handles get cleared
   on `resetShiftRuntimeState`; no need for explicit `destroy()` calls.
8. **The user's persona is "antagonistic."** Don't soften reports. When
   something looks lazy or wrong, say so plainly.
9. **Token budget is real.** This handoff exists because we hit limits.
   Default to short TL;DRs.

---

## 8. Validation checklist

```bash
cd /Users/acorte/Documents/Codex/dispatch-mvp
npm run typecheck       # tsc --noEmit, must be clean
npm run test:rules      # node --test, must be 0 failures
```

Current baseline: **123 tests, 18 suites, 0 failures.**

Playwright e2e: only when scene/UI behavior changed materially. Most cleanup
tickets won't need it.

---

## 9. Files most likely to be touched next

- `src/scenes/GameplayScene.ts` — for any remaining cleanup ticket.
- `src/systems/playerProfile.ts` — T26.
- `src/ui/renderResolution.ts` + 2 call sites — T42.
- `src/ui/format.ts` (new) — T43.
- `docs/review/03-tech-debt-stories-v2.md` — append "verified done /
  superseded" notes per audit pass.

---

## 10. How to resume in a fresh session

1. Read this file end-to-end.
2. Read `docs/review/03-tech-debt-stories-v2.md` for the canonical backlog.
3. Ask the user which ticket(s) they want next. Recommended:
   - **First**: a single audit round confirming which "remaining" tickets
     are already done (T23, T24, T25, T27, T28, T38, T39, T44 — see §6).
     File closures in the V2 review doc.
   - **Then**: actual cleanup work on whatever's left (likely T26, T29, T42,
     T43, T20.4 if you want under 1500 lines on the scene).
4. Apply the workflow in §3.
5. Update this file with completed tickets when you wrap. The completed-tickets
   table in §4 is the canonical record.

— end of handoff —
