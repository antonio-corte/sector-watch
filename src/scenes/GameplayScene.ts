import Phaser from "phaser";

import {
  AssetManifest,
  GRADE_KEYS,
  HERO_PORTRAIT_VARIANTS,
  RuntimeHeroAssetKeys,
  getGradeBadgeAsset,
  getGradeBadgeTextureKey,
  getHeroAssetKey,
  getHeroBioAsset,
  getHeroBioTextureKey,
  getHeroLevelUpAsset,
  getHeroLevelUpTextureKey,
  getHeroPortraitAsset,
  getHeroPortraitTextureKey,
  type GradeKey
} from "../assets/asset-manifest";
import { getHeroById, getRuntimeHeroes } from "../content/heroRepository";
import { getRuntimeScenarios, getScenarioById } from "../content/scenarioRepository";
import { bondStoreToArray } from "../systems/bondStore";
import {
  EVENT_EXPIRATION_SECONDS,
  MAX_ACTIVE_EVENTS,
  type ActiveEvent
} from "../systems/eventSpawnManager";
import {
  HERO_STATE_TRANSITIONS,
  isHeroStateAssignable
} from "../systems/heroStateMachine";
import { getEffectiveSkillSet, getHeroInjuryCount } from "../systems/injurySystem";
import { getEligibleLevelUps } from "../systems/levelUpSystem";
import {
  type MissionResolutionResult
} from "../systems/missionResolution";
import { getBrowserProfileStorage } from "../systems/playerProfile";
import { formatShiftTimer } from "../systems/shiftTimer";
import type { ShiftMetrics } from "../systems/shiftMetrics";
import {
  applyRuntimeHeroLevelUp,
  createShiftRuntime,
  dispatchRuntimeEvent,
  dismissRuntimeMissionResult,
  enterActiveMode,
  enterInspectionMode,
  getOrCreateMissionResultPayload,
  initializeRuntimeRosterState,
  loadRuntimeProgressionFromStorage,
  markRuntimeShiftEnded,
  saveRuntimeProgressionToStorage,
  tickShiftRuntime,
  transitionRuntimeHeroState,
  type MissionResultPayload,
  type ShiftRuntime
} from "../systems/shiftRuntime";
import { calculateShiftGrade } from "../systems/shiftGrade";
import {
  createEndOfShiftPanel,
  type EndOfShiftPanelData,
  type EndOfShiftPanelHandle
} from "../ui/panels/endOfShiftPanel";
import {
  createEventInspectionPanel,
  type EventInspectionPanelHandle
} from "../ui/panels/eventInspectionPanel";
import {
  createHeroDetailPanel,
  type HeroDetailPanelData,
  type HeroDetailPanelHandle
} from "../ui/panels/heroDetailPanel";
import {
  createLevelUpPanel,
  type LevelUpPanelData,
  type LevelUpPanelHandle
} from "../ui/panels/levelUpPanel";
import {
  createMissionResultPanel,
  type MissionResultPanelHandle
} from "../ui/panels/missionResultPanel";
import {
  RESOLUTION_SECONDS_BY_DURATION,
  getRestDurationSeconds,
  getTravelDurationSeconds,
  type TravelMission,
  type TravelMissionPhaseChange
} from "../systems/travelTimer";
import {
  calculateXpProgressToNextLevel,
  getHeroLevel,
  getHeroXp
} from "../systems/xpSystem";
import { type HeroState, type RuntimeHero, type Skill, type SkillSet } from "../types/content";
import { formatInjuryCount, formatLabel } from "../ui/format";
import { applyHiDpiCamera, getLogicalGameSize } from "../ui/renderResolution";
import {
  getHeroPortraitVariant,
  getRosterDisplayStateLabel,
  getRosterStatusColor,
  getRosterStatusTextColor
} from "../ui/rosterStatus";
import {
  createRosterView,
  type RosterHeroRenderData,
  type RosterViewHandle
} from "../ui/rosterView";
import {
  drawV2Panel,
  setV2SceneBackground,
  V2Color,
  V2TextStyle
} from "../ui/visualTheme";

const labelStyle = V2TextStyle.label;
const mutedLabelStyle = V2TextStyle.muted;
const MAP_CITY_BOARD_KEY = "map-city-board";
const MAP_OVERLAY_KEY = "map-overlay";

// T11 — pooled map markers. There are exactly MAX_ACTIVE_EVENTS (3) visual
// slots on the map; at any moment a slot is either empty, displaying an
// unattended event, or displaying a travel mission. The slot owns its own
// container/gauge/circle/glyph/label/hit-zone for its lifetime; render
// mutates these fields rather than destroying and rebuilding.
type MarkerSlotOccupant =
  | { kind: "empty" }
  | { kind: "event"; eventId: string }
  | { kind: "mission"; eventId: string; phase: TravelMission["phase"] };

type MarkerSlotView = {
  container: Phaser.GameObjects.Container;
  gauge: Phaser.GameObjects.Graphics;
  circle: Phaser.GameObjects.Arc;
  eventLabel: Phaser.GameObjects.Text;
  missionGlyph: Phaser.GameObjects.Graphics;
  hitZone: Phaser.GameObjects.Zone;
  occupant: MarkerSlotOccupant;
};

// T12 — pooled level-up panel. The panel has two mutually-exclusive view
// states: "empty" (no eligible level-ups remain) and "active" (one hero has
// pending level-ups; player picks one of 5 skill axes to advance). Both
// states share the chrome (backdrop, panel rect, header band, title labels).
// All child GameObjects are constructed exactly once on first open; subsequent
// opens hide one state, show the other, and mutate text / colors / textures.
// T12 — pooled end-of-shift summary panel. Chrome (backdrop, panel rect,
// header band, static labels, grade-badge frame) and the 7 metric-card
// frames are all built once. Per-open mutation: scoreText, gradeBadge
// texture, the 7 metric value Texts (color too on the conditional ones),
// continue button label and click dispatch.


const HERO_STATE_BY_MISSION_PHASE: Partial<Record<TravelMission["phase"], HeroState>> = {
  Resolving: "Resolving",
  Returning: "Returning",
  Resting: "Resting",
  Complete: "Ready"
};

type GameplayLayout = {
  gutter: number;
  mapX: number;
  mapY: number;
  mapWidth: number;
  mapHeight: number;
  rosterX: number;
  rosterY: number;
  rosterWidth: number;
  rosterHeight: number;
};

export class GameplayScene extends Phaser.Scene {
  private detailPanel?: HeroDetailPanelHandle;
  private markerPool?: Phaser.GameObjects.Container;
  private markerSlots: MarkerSlotView[] = [];
  private endOfShiftPanel?: EndOfShiftPanelHandle;
  private inspectionPanel?: EventInspectionPanelHandle;
  private levelUpPanel?: LevelUpPanelHandle;
  private activeEventCountText?: Phaser.GameObjects.Text;
  private missedEventCountText?: Phaser.GameObjects.Text;
  private resultPanel?: MissionResultPanelHandle;
  private rosterView?: RosterViewHandle;
  private shiftMetricsText?: Phaser.GameObjects.Text;
  private shiftTimerModeText?: Phaser.GameObjects.Text;
  private shiftTimerText?: Phaser.GameObjects.Text;
  private statusText?: Phaser.GameObjects.Text;
  private renderedActiveEventCount?: number;
  private renderedMissedEventCount?: number;
  private renderedShiftMetrics?: ShiftMetrics;
  private renderedShiftTimerModeLabel?: string;
  private renderedShiftTimerSeconds?: number;
  private runtime: ShiftRuntime;

  constructor() {
    super("GameplayScene");
    this.runtime = createShiftRuntime(getRuntimeScenarios());
  }

  preload(): void {
    this.load.image(MAP_CITY_BOARD_KEY, AssetManifest.map.cityBoard);
    this.load.image(MAP_OVERLAY_KEY, AssetManifest.map.overlay);

    for (const grade of GRADE_KEYS) {
      this.load.image(getGradeBadgeTextureKey(grade), getGradeBadgeAsset(grade));
    }

    for (const heroId of Object.keys(RuntimeHeroAssetKeys)) {
      this.load.image(getHeroBioTextureKey(heroId), getHeroBioAsset(heroId));
      this.load.image(getHeroLevelUpTextureKey(heroId), getHeroLevelUpAsset(heroId));

      for (const variant of HERO_PORTRAIT_VARIANTS) {
        this.load.image(getHeroPortraitTextureKey(heroId, variant), getHeroPortraitAsset(heroId, variant));
      }
    }
  }

  create(): void {
    applyHiDpiCamera(this);
    this.resetShiftRuntimeState();

    const layout = this.getGameplayLayout();

    setV2SceneBackground(this);

    this.drawPanel(layout.mapX, layout.mapY, layout.mapWidth, layout.mapHeight, "map");
    this.addSatelliteCityMap(layout.mapX, layout.mapY, layout.mapWidth, layout.mapHeight);
    this.createMapTimerChip(layout.mapX + 18, layout.mapY + 18);

    this.buildMarkerPool(layout.mapX, layout.mapY, layout.mapWidth, layout.mapHeight);
    this.renderEventMarkers();
    this.openRosterView({
      x: layout.rosterX,
      y: layout.rosterY,
      width: layout.rosterWidth,
      height: layout.rosterHeight
    });
  }

  private openRosterView(bounds: { x: number; y: number; width: number; height: number }): void {
    const heroes = getRuntimeHeroes();
    const heroIds = heroes.map((hero) => hero.id);

    initializeRuntimeRosterState(this.runtime, heroIds);
    this.loadProgressionProfile(heroes);

    this.rosterView = createRosterView(this, {
      resolveHeroPortraitTextureKey: (heroId) => this.resolveHeroPortraitTextureKey(heroId),
      onHeroClicked: (hero) => this.openHeroDetail(hero),
      canStartDrag: (hero) =>
        this.runtime.gameMode === "Inspection" &&
        (this.inspectionPanel?.isOpen() ?? false) &&
        this.isHeroAssignable(hero.id) &&
        !(this.inspectionPanel?.isHeroAssigned(hero.id) ?? false),
      onHeroDragStart: (hero) => this.refreshRosterCardAlpha(hero.id),
      onHeroDragEnd: (hero, worldX, worldY) => {
        // T41.5 — panel decides whether the drop hits a valid slot and
        // performs the assignment internally. The scene only sees the
        // onAssign callback.
        this.inspectionPanel?.tryDropHeroAt(hero, worldX, worldY);
      },
      resolveCardAlpha: (heroId) => this.resolveRosterCardAlpha(heroId)
    });

    const renderData: RosterHeroRenderData[] = heroes.map((hero) => ({
      hero,
      level: getHeroLevel(this.runtime.heroLevels, hero.id),
      xpLabel: this.getHeroXpLabel(hero.id),
      xpProgress: calculateXpProgressToNextLevel(
        getHeroXp(this.runtime.heroXp, hero.id),
        getHeroLevel(this.runtime.heroLevels, hero.id)
      ),
      displayState: getRosterDisplayStateLabel(
        this.getHeroState(hero.id),
        getHeroInjuryCount(this.runtime.heroInjuries, hero.id)
      ),
      portraitTextureKey: this.resolveHeroPortraitTextureKey(hero.id)
    }));

    this.rosterView.render(renderData, bounds);
  }

  private resolveHeroPortraitTextureKey(heroId: string): string {
    const state = this.getHeroState(heroId);
    const injuryCount = getHeroInjuryCount(this.runtime.heroInjuries, heroId);
    return getHeroPortraitTextureKey(heroId, getHeroPortraitVariant(state, injuryCount));
  }

  private resolveRosterCardAlpha(heroId: string): number {
    const isAssigned = this.inspectionPanel?.isHeroAssigned(heroId) ?? false;
    const isAssignable = this.isHeroAssignable(heroId);
    return isAssigned ? 0.72 : isAssignable ? 1 : 0.5;
  }

  private refreshRosterCardAlpha(heroId: string): void {
    this.rosterView?.refreshCardAlpha(heroId);
  }

  private applyRosterStateUpdate(heroId: string, label: string, fallbackTextColor: string): void {
    const displayState = getRosterDisplayStateLabel(
      label,
      getHeroInjuryCount(this.runtime.heroInjuries, heroId)
    );

    this.rosterView?.setHeroState(
      heroId,
      {
        displayState,
        portraitTextureKey: this.resolveHeroPortraitTextureKey(heroId)
      },
      fallbackTextColor
    );
  }

  private applyRosterLevelXpUpdate(heroId: string): void {
    this.rosterView?.setHeroLevelXp(heroId, {
      level: getHeroLevel(this.runtime.heroLevels, heroId),
      xpLabel: this.getHeroXpLabel(heroId),
      xpProgress: calculateXpProgressToNextLevel(
        getHeroXp(this.runtime.heroXp, heroId),
        getHeroLevel(this.runtime.heroLevels, heroId)
      )
    });
  }

  private resetShiftRuntimeState(): void {
    this.runtime = createShiftRuntime(getRuntimeScenarios());
    this.detailPanel = undefined;
    this.markerPool = undefined;
    this.markerSlots = [];
    this.endOfShiftPanel = undefined;
    this.inspectionPanel = undefined;
    this.levelUpPanel = undefined;
    this.activeEventCountText = undefined;
    this.missedEventCountText = undefined;
    this.renderedActiveEventCount = undefined;
    this.renderedMissedEventCount = undefined;
    this.renderedShiftMetrics = undefined;
    this.renderedShiftTimerModeLabel = undefined;
    this.renderedShiftTimerSeconds = undefined;
    this.resultPanel = undefined;
    this.rosterView = undefined;
    this.shiftMetricsText = undefined;
    this.shiftTimerModeText = undefined;
    this.shiftTimerText = undefined;
    this.statusText = undefined;
  }

  update(_time: number, delta: number): void {
    const tickResult = tickShiftRuntime(this.runtime, getRuntimeScenarios(), delta / 1000);

    this.updateMapTimerChip();

    if (tickResult.shouldOpenEndOfShift) {
      this.openEndOfShiftSummary();
      return;
    }

    for (const phaseUpdate of tickResult.phaseUpdates) {
      if (phaseUpdate.phaseChange) {
        this.applyMissionPhaseHeroStates(phaseUpdate.mission, phaseUpdate.phaseChange);
      }
    }

    if (tickResult.missedEventDelta > 0) {
      this.updateShiftMetricsText();
    }

    if (tickResult.markerRevisionChanged) {
      this.renderCurrentEventMarkers();
      return;
    }

    this.updateActiveEventCountText(tickResult.activeEventCount);
    this.updateMissedEventCountText(tickResult.missedEventCount);
    this.updateEventMarkerTimers();
    this.updateMissionMarkerTimers();

    // T41 fully landed: all panels set depth at build + show. The vestigial
    // missed-event-delta re-assert is no longer needed.
  }

  private getGameplayLayout(): GameplayLayout {
    const { width, height } = getLogicalGameSize();
    const horizontalGutter = 18;
    const verticalGutter = 12;
    const rosterHeight = 270;
    const mapX = horizontalGutter;
    const mapY = verticalGutter;
    const mapWidth = width - horizontalGutter * 2;
    const mapHeight = height - rosterHeight - verticalGutter * 3;
    const rosterX = horizontalGutter;
    const rosterY = mapY + mapHeight + verticalGutter;
    const rosterWidth = mapWidth;

    return {
      gutter: verticalGutter,
      mapX,
      mapY,
      mapWidth,
      mapHeight,
      rosterX,
      rosterY,
      rosterWidth,
      rosterHeight
    };
  }

  private createMapTimerChip(x: number, y: number): void {
    const chip = this.add.container(x, y).setDepth(30);

    chip.add(
      this.add
        .rectangle(0, 0, 118, 54, V2Color.background.scrim.value, 0.84)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.accent.value, 0.95)
    );
    chip.add(this.add.rectangle(0, 0, 4, 54, V2Color.heroAccent.daystar.value, 0.96).setOrigin(0));
    this.shiftTimerModeText = this.add.text(14, 8, "TIME", {
      ...mutedLabelStyle,
      color: V2Color.text.dim.hex,
      fontSize: "11px",
      fontStyle: "bold"
    });
    this.shiftTimerText = this.add.text(14, 24, formatShiftTimer(this.runtime.shiftTimerRemaining), {
      ...labelStyle,
      fontSize: "22px",
      fontStyle: "bold"
    });

    chip.add(this.shiftTimerModeText);
    chip.add(this.shiftTimerText);
    this.updateMapTimerChip();
  }

  private updateMapTimerChip(): void {
    const isPaused = this.runtime.gameMode === "Inspection";
    const modeLabel = isPaused ? "PAUSED" : "TIME";
    const timerSeconds = Math.max(0, Math.ceil(this.runtime.shiftTimerRemaining));

    if (this.shiftTimerModeText && this.renderedShiftTimerModeLabel !== modeLabel) {
      this.renderedShiftTimerModeLabel = modeLabel;
      this.shiftTimerModeText
        .setText(modeLabel)
        .setColor(isPaused ? V2Color.status.pending.hex : V2Color.text.dim.hex);
    }

    if (this.shiftTimerText && this.renderedShiftTimerSeconds !== timerSeconds) {
      this.renderedShiftTimerSeconds = timerSeconds;
      this.shiftTimerText.setText(formatShiftTimer(timerSeconds));
    }
  }

  private addSatelliteCityMap(x: number, y: number, width: number, height: number): void {
    const inset = 10;
    const mapX = x + inset;
    const mapY = y + inset;
    const mapWidth = width - inset * 2;
    const mapHeight = height - inset * 2;
    const cityBoard = this.add
      .image(mapX + mapWidth / 2, mapY + mapHeight / 2, MAP_CITY_BOARD_KEY)
      .setAlpha(1);
    const overlay = this.add
      .image(mapX + mapWidth / 2, mapY + mapHeight / 2, MAP_OVERLAY_KEY)
      .setDisplaySize(mapWidth, mapHeight)
      .setAlpha(0.05);
    const maskShape = this.add
      .graphics()
      .fillStyle(V2Color.utility.opaqueWhite.value, 1)
      .fillRect(mapX, mapY, mapWidth, mapHeight)
      .setVisible(false);
    const graphics = this.add.graphics();
    const imageScale = Math.max(mapWidth / cityBoard.width, mapHeight / cityBoard.height);

    cityBoard.setScale(imageScale).setMask(maskShape.createGeometryMask());
    overlay.setMask(maskShape.createGeometryMask());

    graphics.fillStyle(V2Color.background.scrim.value, 0.03);
    graphics.fillRect(mapX, mapY, mapWidth, mapHeight);
    graphics.lineStyle(1, V2Color.border.accent.value, 0.14);
    for (let gridX = mapX + 48; gridX < mapX + mapWidth; gridX += 48) {
      graphics.lineBetween(gridX, mapY, gridX, mapY + mapHeight);
    }
    for (let gridY = mapY + 48; gridY < mapY + mapHeight; gridY += 48) {
      graphics.lineBetween(mapX, gridY, mapX + mapWidth, gridY);
    }
    graphics.lineStyle(2, V2Color.heroAccent.daystar.value, 0.28);
    graphics.strokeRect(mapX, mapY, mapWidth, mapHeight);

    cityBoard.setDepth(0);
    overlay.setDepth(0);
    maskShape.setDepth(0);
    graphics.setDepth(0);
  }

  // T11 — fixed pool of MAX_ACTIVE_EVENTS (3) marker slots. Each slot's
  // child GameObjects (gauge, circle, label, glyph, hit zone) are constructed
  // exactly once here. Subsequent renders mutate them; never destroy.
  // visualSlot from ActiveEvent / TravelMission is the index into markerSlots.
  private buildMarkerPool(mapX: number, mapY: number, mapWidth: number, mapHeight: number): void {
    if (this.markerPool) {
      return;
    }

    const markerPositions = [
      { x: 0.24, y: 0.32 },
      { x: 0.64, y: 0.44 },
      { x: 0.42, y: 0.72 }
    ];

    this.markerPool = this.add.container(0, 0).setDepth(10);
    this.markerSlots = markerPositions.map((position) =>
      this.createMarkerSlot(mapX + mapWidth * position.x, mapY + mapHeight * position.y)
    );
  }

  private createMarkerSlot(x: number, y: number): MarkerSlotView {
    const container = this.add.container(x, y);
    const gauge = this.add.graphics();
    const circle = this.add
      .circle(0, 0, 24, V2Color.status.danger.value)
      .setStrokeStyle(3, V2Color.marker.outline.value);
    const eventLabel = this.add
      .text(0, -1, "!", {
        ...labelStyle,
        align: "center",
        fontSize: "28px",
        fontStyle: "bold"
      })
      .setOrigin(0.5);
    const missionGlyph = this.add.graphics();
    const hitZone = this.add.zone(0, 0, 180, 180);

    container.setSize(180, 180);
    container.add(gauge);
    container.add(circle);
    container.add(eventLabel);
    container.add(missionGlyph);
    container.add(hitZone);
    container.setVisible(false);

    hitZone.setInteractive({ useHandCursor: true });
    hitZone.on("pointerover", () => container.setScale(1.04));
    hitZone.on("pointerout", () => container.setScale(1));

    const slot: MarkerSlotView = {
      container,
      gauge,
      circle,
      eventLabel,
      missionGlyph,
      hitZone,
      occupant: { kind: "empty" }
    };

    // Click handler reads the CURRENT occupant via closure-captured slot.
    // The slot's occupant field is mutated on each render; the handler must
    // never bind to a stale event/mission reference.
    hitZone.on("pointerdown", () => {
      const occupant = slot.occupant;

      if (occupant.kind === "event") {
        const event = this.runtime.eventSpawnState?.activeEvents.find((candidate) => candidate.id === occupant.eventId);

        if (event) {
          this.openEventInspection(event);
        }

        return;
      }

      if (occupant.kind === "mission" && occupant.phase === "OutcomeReady") {
        this.openMissionResultPanel(occupant.eventId);
      }
    });

    this.markerPool?.add(container);
    return slot;
  }

  private renderEventMarkers(): void {
    if (!this.markerPool) {
      return;
    }

    const activeEvents = this.runtime.eventSpawnState?.activeEvents ?? [];

    this.updateActiveEventCountText(activeEvents.length);
    this.updateMissedEventCountText(this.runtime.eventSpawnState?.missedEventCount ?? 0);

    // Reset every slot to empty/hidden, then re-apply current occupants.
    // Active events take their visualSlot first; travel missions then take
    // theirs. The spawn manager guarantees they don't collide on visualSlot.
    for (const slot of this.markerSlots) {
      this.clearMarkerSlot(slot);
    }

    for (const event of activeEvents) {
      const slot = this.markerSlots[event.visualSlot];

      if (slot) {
        this.applyEventToSlot(slot, event);
      }
    }

    for (const mission of this.runtime.travelMissionsByEventId.values()) {
      const slot = this.markerSlots[mission.visualSlot];

      if (slot) {
        this.applyMissionToSlot(slot, mission);
      }
    }

  }

  private clearMarkerSlot(slot: MarkerSlotView): void {
    slot.occupant = { kind: "empty" };
    slot.container.setVisible(false);
    slot.container.setScale(1);
    slot.gauge.clear();
    slot.missionGlyph.clear();
    slot.eventLabel.setVisible(false);
  }

  private applyEventToSlot(slot: MarkerSlotView, event: ActiveEvent): void {
    slot.occupant = { kind: "event", eventId: event.id };
    slot.container.setVisible(true);
    slot.circle.setFillStyle(V2Color.status.danger.value).setStrokeStyle(3, V2Color.marker.outline.value);
    slot.eventLabel.setVisible(true);
    slot.missionGlyph.clear();
    if (slot.hitZone.input) {
      slot.hitZone.input.cursor = "pointer";
    }
    this.drawEventCountdownGauge(slot.gauge, event.expirationTimerRemaining);
  }

  private applyMissionToSlot(slot: MarkerSlotView, mission: TravelMission): void {
    const markerColor = this.getMissionMarkerColor(mission.phase);

    slot.occupant = { kind: "mission", eventId: mission.eventId, phase: mission.phase };
    slot.container.setVisible(true);
    slot.circle.setFillStyle(markerColor).setStrokeStyle(3, V2Color.marker.outline.value);
    slot.eventLabel.setVisible(false);
    if (slot.hitZone.input) {
      slot.hitZone.input.cursor = mission.phase === "OutcomeReady" ? "pointer" : "default";
    }
    this.drawMissionPhaseGlyph(slot.missionGlyph, mission.phase);
    this.drawMissionCountdownGauge(slot.gauge, mission, markerColor);
  }

  private drawMissionPhaseGlyph(glyph: Phaser.GameObjects.Graphics, phase: TravelMission["phase"]): void {
    glyph.clear();
    glyph.lineStyle(3, V2Color.marker.outline.value, 1);
    glyph.fillStyle(V2Color.marker.outline.value, 1);

    if (phase === "Resolving") {
      glyph.strokeCircle(0, 0, 8);
      glyph.fillCircle(0, 0, 3);
      return;
    }

    if (phase === "OutcomeReady" || phase === "Complete") {
      glyph.beginPath();
      glyph.moveTo(-10, 0);
      glyph.lineTo(-3, 8);
      glyph.lineTo(11, -9);
      glyph.strokePath();
      return;
    }

    if (phase === "Returning") {
      glyph.beginPath();
      glyph.moveTo(-10, 0);
      glyph.lineTo(8, 0);
      glyph.moveTo(-10, 0);
      glyph.lineTo(-1, -9);
      glyph.moveTo(-10, 0);
      glyph.lineTo(-1, 9);
      glyph.strokePath();
      return;
    }

    if (phase === "Resting") {
      glyph.fillRect(-8, -10, 5, 20);
      glyph.fillRect(3, -10, 5, 20);
      return;
    }

    glyph.beginPath();
    glyph.moveTo(10, 0);
    glyph.lineTo(-8, -10);
    glyph.lineTo(-8, 10);
    glyph.closePath();
    glyph.strokePath();
  }

  private getMissionMarkerColor(phase: TravelMission["phase"]): number {
    if (phase === "OutcomeReady") {
      return V2Color.mission.outcomeReady.value;
    }

    if (phase === "Resolving") {
      return V2Color.mission.resolving.value;
    }

    if (phase === "Resting") {
      return V2Color.mission.resting.value;
    }

    if (phase === "Complete") {
      return V2Color.mission.complete.value;
    }

    // Traveling and Returning both render as the in-transit blue.
    return V2Color.mission.traveling.value;
  }

  private getOutcomeReadyMission(eventId: string): TravelMission | undefined {
    const mission = this.runtime.travelMissionsByEventId.get(eventId);

    return mission?.phase === "OutcomeReady" ? mission : undefined;
  }

  private openMissionResultPanel(eventId: string): void {
    const mission = this.getOutcomeReadyMission(eventId);
    const scenario = mission ? getScenarioById(mission.scenarioId) : undefined;
    const heroes = (mission?.heroIds ?? []).flatMap((heroId) => {
      const hero = getHeroById(heroId);

      if (!hero) {
        return [];
      }

      return [{
        ...hero,
        skills: getEffectiveSkillSet(
          this.getHeroSkillSet(hero.id),
          getHeroInjuryCount(this.runtime.heroInjuries, hero.id)
        )
      }];
    });

    if (!mission || !scenario || heroes.length === 0) {
      return;
    }

    this.closeHeroDetail();
    enterInspectionMode(this.runtime);
    this.statusText?.setText("RESULT");

    const payload = getOrCreateMissionResultPayload(this.runtime, mission, scenario, heroes);

    // T41.4 — panel module owns build/populate/close. Lazy creation on first open.
    if (!this.resultPanel) {
      this.resultPanel = createMissionResultPanel(this, {
        onDismiss: (dismissedEventId) => {
          const dismissPayload = this.runtime.missionResultPayloadsByEventId.get(dismissedEventId);

          if (dismissPayload) {
            this.dismissMissionResult(dismissedEventId, dismissPayload.result, dismissPayload);
          }
        },
        onSuppressNextRosterClick: () => this.rosterView?.suppressNextClick()
      });
    }

    this.resultPanel.show({
      eventId: mission.eventId,
      scenarioLabel: mission.scenarioId.toUpperCase(),
      result: payload.result,
      totalXpGained: payload.xpAward.totalXpGained,
      totalBondPointsGained: payload.bondProgress.totalBondPointsGained,
      injurySummary: this.computeResultInjurySummary(payload.result, mission)
    });
  }

  private computeResultInjurySummary(result: MissionResolutionResult, mission: TravelMission): string {
    if (result.outcome === "success") {
      return "None";
    }

    const injuryLines: string[] = [];

    for (const heroId of mission.heroIds) {
      const participant = result.participants.find((candidate) => candidate.id === heroId);

      if (!participant) {
        continue;
      }

      const nextInjuryCount = Math.min(2, getHeroInjuryCount(this.runtime.heroInjuries, participant.id) + 1);
      injuryLines.push(`${participant.codename}: ${nextInjuryCount >= 2 ? "Down" : "Injured"}`);
    }

    return injuryLines.join("\n");
  }


  private closeResultPanel(restoreActiveState = true): void {
    this.resultPanel?.hide();

    if (restoreActiveState) {
      enterActiveMode(this.runtime);
      this.statusText?.setText("ACTIVE");
    }
  }

  private dismissMissionResult(eventId: string, result: MissionResolutionResult, payload: MissionResultPayload): void {
    const dismissResult = dismissRuntimeMissionResult(this.runtime, eventId, payload);

    if (!dismissResult.ok) {
      return;
    }

    if (result.outcome === "success") {
      for (const heroId of dismissResult.xpAwardHeroIds) {
        this.applyRosterLevelXpUpdate(heroId);
      }
    }

    if (result.outcome === "failure") {
      for (const application of dismissResult.injuryApplications) {
        // Re-emit a state update so the portrait variant tracks the new injury count.
        this.applyRosterStateUpdate(
          application.heroId,
          this.getHeroState(application.heroId),
          this.getHeroStateColor(this.getHeroState(application.heroId))
        );

        if (application.nextState === "Down") {
          this.applyHeroStateTransition(application.heroId, "Down");
        }
      }
    }

    this.updateShiftMetricsText();

    if (dismissResult.returnUpdate.phaseChange) {
      this.applyMissionPhaseHeroStates(dismissResult.returnUpdate.mission, dismissResult.returnUpdate.phaseChange);
    }
    this.closeResultPanel();
    this.renderCurrentEventMarkers();
  }


  private openEventInspection(event: ActiveEvent): void {
    if (this.inspectionPanel?.isShowingEvent(event.id)) {
      return;
    }

    this.closeHeroDetail();
    enterInspectionMode(this.runtime);
    this.statusText?.setText("INSPECTION");

    // T41.5 — panel module owns build/populate/close. Lazy creation on first open.
    if (!this.inspectionPanel) {
      this.inspectionPanel = createEventInspectionPanel(
        this,
        {
          isHeroAssignable: (heroId) => this.isHeroAssignable(heroId),
          getEffectiveHeroSkills: (heroId) =>
            getEffectiveSkillSet(this.getHeroSkillSet(heroId), getHeroInjuryCount(this.runtime.heroInjuries, heroId)),
          resolveHeroDescriptor: (heroId) => {
            const hero = getHeroById(heroId);

            return {
              codename: hero?.codename ?? heroId,
              accentColor: V2Color.heroAccent[getHeroAssetKey(heroId)],
              portraitTextureKey: this.resolveHeroPortraitTextureKey(heroId)
            };
          },
          onAssign: (heroId) => {
            this.refreshRosterCardAlpha(heroId);
            this.applyRosterStateUpdate(heroId, "Pending", V2Color.status.pending.hex);
          },
          onUnassign: (heroId) => {
            this.refreshRosterCardAlpha(heroId);
            const heroState = this.getHeroState(heroId);

            this.applyRosterStateUpdate(heroId, heroState, this.getHeroStateColor(heroState));
          },
          onDispatch: (eventId, assignedHeroIds) => this.dispatchInspectedEvent(eventId, assignedHeroIds),
          onCancel: () => this.closeEventInspection()
        },
        {
          placeholderPortraitTextureKey: getHeroPortraitTextureKey(getRuntimeHeroes()[0].id, "ready")
        }
      );
    }

    this.clearPendingAssignments();
    this.inspectionPanel.show({
      eventId: event.id,
      clueText: event.clueText,
      distanceLabel: formatLabel(event.distanceBand).toUpperCase(),
      slotCount: event.slotCount,
      shiftTimerLabel: formatShiftTimer(this.runtime.shiftTimerRemaining)
    });
  }


  private closeEventInspection(clearPendingAssignments = true): void {
    if (clearPendingAssignments) {
      this.clearPendingAssignments();
    }

    this.inspectionPanel?.hide();
    enterActiveMode(this.runtime);
    this.statusText?.setText("ACTIVE");
  }

  private dispatchInspectedEvent(eventId: string, assignedHeroIds: readonly string[]): void {
    const dispatchResult = dispatchRuntimeEvent(this.runtime, eventId, assignedHeroIds);

    if (!dispatchResult.ok) {
      return;
    }

    for (const heroId of dispatchResult.dispatchedHeroIds) {
      this.applyHeroStateTransition(heroId, "Traveling");
    }

    this.closeEventInspection(false);
    this.renderCurrentEventMarkers();
  }

  private openHeroDetail(hero: RuntimeHero): void {
    // T41.3 — panel module owns build/populate/close. Lazy creation on first open.
    if (!this.detailPanel) {
      this.detailPanel = createHeroDetailPanel(
        this,
        {
          onClose: () => this.closeHeroDetail()
        },
        {
          placeholderBioTextureKey: getHeroBioTextureKey(getRuntimeHeroes()[0].id)
        }
      );
    }

    this.detailPanel.show(this.assembleHeroDetailPanelData(hero));
  }

  private assembleHeroDetailPanelData(hero: RuntimeHero): HeroDetailPanelData {
    const heroState = this.getHeroState(hero.id);
    const injuryCount = getHeroInjuryCount(this.runtime.heroInjuries, hero.id);
    const currentSkills = this.getHeroSkillSet(hero.id);
    const effectiveSkills = getEffectiveSkillSet(currentSkills, injuryCount);
    const displayState = getRosterDisplayStateLabel(heroState, injuryCount);
    const heroAccent = V2Color.heroAccent[getHeroAssetKey(hero.id)];

    return {
      codename: hero.codename,
      accentColor: heroAccent,
      level: getHeroLevel(this.runtime.heroLevels, hero.id),
      xpLabel: this.getHeroXpLabel(hero.id),
      displayState,
      statusColor: getRosterStatusColor(displayState),
      statusTextColor: getRosterStatusTextColor(displayState, V2Color.text.primary.hex),
      bioTextureKey: getHeroBioTextureKey(hero.id),
      effectiveSkills,
      baseSkills: currentSkills,
      showBaseOverlay: injuryCount > 0,
      passiveTags: hero.passive.tags,
      injuryCountLabel: formatInjuryCount(injuryCount),
      bondSummary: this.getHeroBondSummary(hero.id)
    };
  }

  private closeHeroDetail(): void {
    this.detailPanel?.hide();
  }

  private openEndOfShiftSummary(): void {
    markRuntimeShiftEnded(this.runtime);

    // Tear down any open in-shift panels before showing the end-of-shift
    // modal. Order matters: clear pending assignments BEFORE hiding the
    // inspection panel so the roster cards revert from "Pending" → real
    // hero state texts first.
    //
    // Pre-T41-followup this path called `closeEventInspection(false)` and
    // claimed (incorrectly) that the close had already cleared the
    // assignments. It hadn't — `false` means "don't clear" — so the
    // panel's internal `assignedHeroIds` Set + roster Pending labels both
    // lingered stale until the next `scene.restart()`. It also forced a
    // wasted `enterActiveMode → enterInspectionMode` round-trip for the
    // mode switch right below.
    this.closeHeroDetail();
    this.closeResultPanel(false);
    this.clearPendingAssignments();
    this.inspectionPanel?.hide();

    // EOS modal renders in Inspection mode (timer paused, no spawning).
    enterInspectionMode(this.runtime);
    this.statusText?.setText("SHIFT COMPLETE");
    this.saveProgressionProfile();
    this.openEndOfShiftSummaryPanel();
  }

  private openEndOfShiftSummaryPanel(): void {
    // T41.2 — panel module owns build/populate/close. Scene assembles the
    // data and delegates. Lazy creation on first open.
    if (!this.endOfShiftPanel) {
      this.endOfShiftPanel = createEndOfShiftPanel(
        this,
        {
          onContinueToLevelUp: () => this.openLevelUpFlow(),
          onStartNextShift: () => this.startNextShift()
        },
        {
          placeholderGradeBadgeTextureKey: getGradeBadgeTextureKey(GRADE_KEYS[0])
        }
      );
    }

    this.endOfShiftPanel.show(this.assembleEndOfShiftPanelData());
  }

  private assembleEndOfShiftPanelData(): EndOfShiftPanelData {
    const heroes = getRuntimeHeroes();
    const pendingLevelUps = getEligibleLevelUps(
      heroes.map((hero) => hero.id),
      this.runtime.heroXp,
      this.runtime.heroLevels
    ).reduce((total, eligibility) => total + eligibility.pendingLevelUps, 0);
    const shiftGrade = calculateShiftGrade(this.runtime.shiftMetrics);
    const gradeKey = shiftGrade.grade.toLowerCase() as GradeKey;

    return {
      shiftScore: shiftGrade.score,
      gradeBadgeTextureKey: getGradeBadgeTextureKey(gradeKey),
      shiftMetrics: this.runtime.shiftMetrics,
      pendingLevelUps
    };
  }

  private closeEndOfShiftPanel(): void {
    this.endOfShiftPanel?.hide();
  }


  private openLevelUpFlow(): void {
    markRuntimeShiftEnded(this.runtime);
    enterInspectionMode(this.runtime);
    this.statusText?.setText("LEVEL UP");
    // T12 — end-of-shift panel is pooled; hide instead of destroy.
    this.closeEndOfShiftPanel();
    this.openLevelUpPanel();
  }

  private openLevelUpPanel(): void {
    // T41.1 — panel module owns build/populate/close. Scene assembles the
    // data and delegates. Lazy creation on first open.
    if (!this.levelUpPanel) {
      this.levelUpPanel = createLevelUpPanel(
        this,
        {
          onSelectSkill: (heroId, skill) => this.applySelectedLevelUp(heroId, skill),
          onStartNextShift: () => this.startNextShift()
        },
        {
          placeholderTextureKey: getHeroLevelUpTextureKey(getRuntimeHeroes()[0].id)
        }
      );
    }

    this.levelUpPanel.show(this.assembleLevelUpPanelData());
  }

  private assembleLevelUpPanelData(): LevelUpPanelData {
    const heroes = getRuntimeHeroes();
    const eligibleLevelUps = getEligibleLevelUps(
      heroes.map((hero) => hero.id),
      this.runtime.heroXp,
      this.runtime.heroLevels
    );
    const activeLevelUp = eligibleLevelUps[0];
    const activeHero = activeLevelUp ? getHeroById(activeLevelUp.heroId) : undefined;

    if (!activeLevelUp || !activeHero) {
      return { kind: "empty" };
    }

    return {
      kind: "active",
      heroId: activeHero.id,
      codename: activeHero.codename,
      accentColor: V2Color.heroAccent[getHeroAssetKey(activeHero.id)],
      textureKey: getHeroLevelUpTextureKey(activeHero.id),
      currentLevel: activeLevelUp.currentLevel,
      pendingLevelUps: activeLevelUp.pendingLevelUps,
      currentSkills: this.getHeroSkillSet(activeHero.id)
    };
  }

  private closeLevelUpPanel(): void {
    this.levelUpPanel?.hide();
  }

  private applySelectedLevelUp(heroId: string, skill: Skill): void {
    const result = applyRuntimeHeroLevelUp(this.runtime, heroId, skill);

    if (!result.ok) {
      console.warn(result.reason);
      return;
    }

    this.applyRosterLevelXpUpdate(heroId);
    this.saveProgressionProfile();
    this.openLevelUpPanel();
  }

  private loadProgressionProfile(heroes: readonly RuntimeHero[]): void {
    loadRuntimeProgressionFromStorage(this.runtime, getBrowserProfileStorage(), heroes);
  }

  private saveProgressionProfile(): void {
    saveRuntimeProgressionToStorage(this.runtime, getBrowserProfileStorage(), getRuntimeHeroes());
  }

  private startNextShift(): void {
    // T12 — both panels are pooled; hide rather than destroy. Scene restart
    // will tear down all GameObjects including the pooled roots.
    this.closeLevelUpPanel();
    this.closeEndOfShiftPanel();
    this.scene.restart();
  }

  private clearPendingAssignments(): void {
    // T41.5 — panel owns the assigned-id set. Read it before clearing so we
    // can reset roster state texts for the heroes that were pending.
    const assignedHeroIds = this.inspectionPanel?.getAssignedHeroIds() ?? [];

    for (const heroId of assignedHeroIds) {
      const heroState = this.getHeroState(heroId);

      this.applyRosterStateUpdate(heroId, heroState, this.getHeroStateColor(heroState));
    }

    this.inspectionPanel?.clearAssignments();
    this.rosterView?.resetAllCardAlphas();
  }

  private getHeroXpLabel(heroId: string): string {
    return `XP ${getHeroXp(this.runtime.heroXp, heroId)}`;
  }

  private getHeroBondSummary(heroId: string): string {
    const bondLines = bondStoreToArray(this.runtime.bondStates)
      .filter((bond) => bond.heroAId === heroId || bond.heroBId === heroId)
      .map((bond) => {
        const otherHeroId = bond.heroAId === heroId ? bond.heroBId : bond.heroAId;
        const otherHeroName = getHeroById(otherHeroId)?.codename ?? otherHeroId;

        return `${otherHeroName}: L${bond.level} (${bond.points})`;
      });

    return `Bonds:\n${bondLines.join("\n")}`;
  }

  private applyMissionPhaseHeroStates(mission: TravelMission, phaseChange: TravelMissionPhaseChange): void {
    const nextHeroState = HERO_STATE_BY_MISSION_PHASE[phaseChange.to];

    if (!nextHeroState) {
      return;
    }

    for (const heroId of mission.heroIds) {
      const currentState = this.getHeroState(heroId);

      if (currentState === "Down") {
        continue;
      }

      if (!(HERO_STATE_TRANSITIONS[currentState] as readonly HeroState[]).includes(nextHeroState)) {
        console.warn(`Invalid mission phase hero state transition: ${currentState} -> ${nextHeroState}`);
        continue;
      }

      this.applyHeroStateTransition(heroId, nextHeroState);
    }
  }

  private updateShiftMetricsText(): void {
    if (!this.shiftMetricsText || this.renderedShiftMetrics === this.runtime.shiftMetrics) {
      return;
    }

    this.renderedShiftMetrics = this.runtime.shiftMetrics;
    this.shiftMetricsText.setText(this.getShiftMetricsLabel());
  }

  private getShiftMetricsLabel(): string {
    return `Shift  Success ${this.runtime.shiftMetrics.successes}   Fail ${this.runtime.shiftMetrics.failures}   Miss ${this.runtime.shiftMetrics.misses}   XP ${this.runtime.shiftMetrics.xpGained}   Bond ${this.runtime.shiftMetrics.bondProgressGained}   Inj ${this.runtime.shiftMetrics.totalInjuries}`;
  }

  private updateActiveEventCountText(activeEventCount: number): void {
    if (!this.activeEventCountText || this.renderedActiveEventCount === activeEventCount) {
      return;
    }

    this.renderedActiveEventCount = activeEventCount;
    this.activeEventCountText.setText(`${activeEventCount} / ${MAX_ACTIVE_EVENTS}`);
  }

  private updateMissedEventCountText(missedEventCount: number): void {
    if (!this.missedEventCountText || this.renderedMissedEventCount === missedEventCount) {
      return;
    }

    this.renderedMissedEventCount = missedEventCount;
    this.missedEventCountText.setText(`${missedEventCount}`);
  }

  private isHeroAssignable(heroId: string): boolean {
    const state = this.getHeroState(heroId);

    return isHeroStateAssignable(state);
  }

  private getHeroStateColor(state: HeroState): string {
    if (state === "Down") {
      return "#d85d5d";
    }

    return state === "Ready" || state === "Injured" ? "#8fd6a3" : "#f4c95d";
  }

  private getHeroState(heroId: string): HeroState {
    return this.runtime.heroStates.get(heroId) ?? "Ready";
  }

  private getHeroSkillSet(heroId: string): SkillSet {
    const currentSkills = this.runtime.heroSkillSets.get(heroId);

    if (currentSkills) {
      return currentSkills;
    }

    return getHeroById(heroId)?.skills ?? {
      combat: 1,
      intellect: 1,
      vigor: 1,
      charm: 1,
      mobility: 1
    };
  }

  private applyHeroStateTransition(heroId: string, nextState: HeroState): boolean {
    const result = transitionRuntimeHeroState(this.runtime, heroId, nextState);

    if (!result.ok) {
      console.warn(result.reason);
      return false;
    }

    this.applyRosterStateUpdate(heroId, result.state, this.getHeroStateColor(result.state));
    return true;
  }

  private updateEventMarkerTimers(): void {
    // T11 — slot-aware update. The slot at event.visualSlot owns the gauge
    // for this event. Guard on occupant kind so we don't redraw a gauge that
    // was reassigned to a mission since last render-signature change.
    for (const event of this.runtime.eventSpawnState?.activeEvents ?? []) {
      const slot = this.markerSlots[event.visualSlot];

      if (slot && slot.occupant.kind === "event" && slot.occupant.eventId === event.id) {
        this.drawEventCountdownGauge(slot.gauge, event.expirationTimerRemaining);
      }
    }
  }

  private drawEventCountdownGauge(gauge: Phaser.GameObjects.Graphics, remainingSeconds: number): void {
    const progress = Phaser.Math.Clamp(remainingSeconds / EVENT_EXPIRATION_SECONDS, 0, 1);
    this.drawCountdownGauge(gauge, progress, this.getEventGaugeColor(progress));
  }

  private drawMissionCountdownGauge(
    gauge: Phaser.GameObjects.Graphics,
    mission: TravelMission,
    markerColor: number
  ): void {
    this.drawCountdownGauge(gauge, this.getMissionTimerProgress(mission), markerColor);
  }

  private drawCountdownGauge(gauge: Phaser.GameObjects.Graphics, progress: number, color: number): void {
    const clampedProgress = Phaser.Math.Clamp(progress, 0, 1);
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + Math.PI * 2 * clampedProgress;

    gauge.clear();
    gauge.lineStyle(6, V2Color.background.scrim.value, 0.88);
    gauge.beginPath();
    gauge.arc(0, 0, 33, 0, Math.PI * 2);
    gauge.strokePath();

    gauge.lineStyle(5, color, 1);
    gauge.beginPath();
    gauge.arc(0, 0, 33, startAngle, endAngle);
    gauge.strokePath();
  }

  private getEventGaugeColor(progress: number): number {
    if (progress <= 0.25) {
      return V2Color.status.danger.value;
    }

    if (progress <= 0.5) {
      return V2Color.status.warning.value;
    }

    return V2Color.heroAccent.daystar.value;
  }

  private updateMissionMarkerTimers(): void {
    for (const mission of this.runtime.travelMissionsByEventId.values()) {
      const slot = this.markerSlots[mission.visualSlot];

      if (slot && slot.occupant.kind === "mission" && slot.occupant.eventId === mission.eventId) {
        this.drawMissionCountdownGauge(slot.gauge, mission, this.getMissionMarkerColor(mission.phase));
      }
    }
  }

  private getMissionTimerProgress(mission: TravelMission): number {
    if (mission.phase === "Traveling") {
      return mission.travelTimerRemaining / getTravelDurationSeconds(mission.distanceBand);
    }

    if (mission.phase === "Resolving") {
      return (mission.resolutionTimerRemaining ?? 0) / RESOLUTION_SECONDS_BY_DURATION[mission.durationBand].max;
    }

    if (mission.phase === "Returning") {
      return (mission.returnTimerRemaining ?? 0) / getTravelDurationSeconds(mission.distanceBand);
    }

    if (mission.phase === "Resting") {
      return mission.outcomeForReturn
        ? (mission.restTimerRemaining ?? 0) / getRestDurationSeconds(mission.outcomeForReturn)
        : 0;
    }

    if (mission.phase === "OutcomeReady") {
      return 1;
    }

    return 0;
  }

  private renderCurrentEventMarkers(): void {
    // T11 — slot positions are baked at buildMarkerPool time (one shot in
    // create), so this is now just a phase/occupancy reapply. No layout fetch.
    this.renderEventMarkers();
  }

  private drawPanel(
    x: number,
    y: number,
    width: number,
    height: number,
    variant: Parameters<typeof drawV2Panel>[5]
  ): Phaser.GameObjects.Rectangle {
    return drawV2Panel(this, x, y, width, height, variant);
  }
}
