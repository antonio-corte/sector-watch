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
  type GradeKey,
  type HeroPortraitVariant
} from "../assets/asset-manifest";
import { getRuntimeHeroes } from "../content/heroRepository";
import { getRuntimeScenarios } from "../content/scenarioRepository";
import {
  awardSharedMissionBondProgress
} from "../systems/bondProgression";
import {
  EVENT_EXPIRATION_SECONDS,
  createEventSpawnState,
  dispatchActiveEvent,
  MAX_ACTIVE_EVENTS,
  updateEventSpawnState,
  type ActiveEvent,
  type EventSpawnState
} from "../systems/eventSpawnManager";
import {
  createReadyHeroStateMap,
  isHeroStateAssignable,
  transitionHeroState
} from "../systems/heroStateMachine";
import {
  applyFailureInjuries,
  createClearInjuryStateMap,
  getEffectiveSkillSet,
  getHeroInjuryCount,
  type InjuryCount
} from "../systems/injurySystem";
import {
  applyHeroLevelUp,
  canIncreaseSkill,
  getEligibleLevelUps
} from "../systems/levelUpSystem";
import {
  resolveMissionOutcome,
  type MissionResolutionResult
} from "../systems/missionResolution";
import {
  getBrowserProfileStorage,
  loadPlayerProfile,
  profileToRuntimeProgression,
  runtimeProgressionToProfile,
  savePlayerProfile
} from "../systems/playerProfile";
import {
  DEFAULT_SHIFT_DURATION_SECONDS,
  formatShiftTimer,
  updateShiftTimerRemaining,
  type GameMode
} from "../systems/shiftTimer";
import {
  createShiftMetrics,
  recordMissedEvents,
  recordMissionMetric,
  type ShiftMetrics
} from "../systems/shiftMetrics";
import { calculateShiftGrade } from "../systems/shiftGrade";
import {
  RESOLUTION_SECONDS_BY_DURATION,
  createTravelMission,
  getRestDurationSeconds,
  getTravelDurationSeconds,
  startReturnAndRest,
  updateTravelMissions,
  type TravelMission
} from "../systems/travelTimer";
import {
  awardMissionXp,
  calculateXpProgressToNextLevel,
  getHeroLevel,
  getHeroXp
} from "../systems/xpSystem";
import { SKILLS, type BondState, type HeroState, type RuntimeHero, type Skill, type SkillSet } from "../types/content";
import { configureSceneForSharpLogicalViewport, getLogicalGameSize } from "../ui/renderResolution";
import {
  drawV2Panel,
  setV2SceneBackground,
  V2Color,
  V2PanelStyle,
  V2TextStyle
} from "../ui/visualTheme";

const labelStyle = V2TextStyle.label;
const mutedLabelStyle = V2TextStyle.muted;
const MAP_CITY_BOARD_KEY = "map-city-board";
const MAP_OVERLAY_KEY = "map-overlay";

type AssignmentSlotView = {
  assignedHeroId?: string;
  bounds: Phaser.Geom.Rectangle;
  emptyText: Phaser.GameObjects.Text;
  miniContainer?: Phaser.GameObjects.Container;
  removeButton: Phaser.GameObjects.Text;
  width: number;
  x: number;
  y: number;
};

type InspectionTeamRadarView = {
  centerX: number;
  centerY: number;
  graphics: Phaser.GameObjects.Graphics;
  radius: number;
  valueTexts: Phaser.GameObjects.Text[];
};

const INSPECTION_RADAR_MAX_SKILL_VALUE = 10;
const RESULT_DISMISS_CLICK_SUPPRESSION_MS = 80;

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
  private assignedHeroIds = new Set<string>();
  private bondStates: BondState[] = [];
  private detailPanel?: Phaser.GameObjects.Container;
  private eventMarkers?: Phaser.GameObjects.Container;
  private eventTimerGauges = new Map<string, Phaser.GameObjects.Graphics>();
  private eventSpawnState?: EventSpawnState;
  private endShiftSummaryPanel?: Phaser.GameObjects.Container;
  private inspectedEventId?: string;
  private inspectionAssignmentSlots: AssignmentSlotView[] = [];
  private inspectionDispatchButton?: Phaser.GameObjects.Text;
  private inspectionPanel?: Phaser.GameObjects.Container;
  private inspectionTeamRadar?: InspectionTeamRadarView;
  private levelUpPanel?: Phaser.GameObjects.Container;
  private gameMode: GameMode = "Active";
  private shiftTimerRemaining = DEFAULT_SHIFT_DURATION_SECONDS;
  private activeEventCountText?: Phaser.GameObjects.Text;
  private missedEventCountText?: Phaser.GameObjects.Text;
  private heroInjuries = new Map<string, InjuryCount>();
  private heroLevels = new Map<string, number>();
  private heroSkillSets = new Map<string, SkillSet>();
  private heroStates = new Map<string, HeroState>();
  private heroXp = new Map<string, number>();
  private missionTimerGauges = new Map<string, Phaser.GameObjects.Graphics>();
  private missionStatusText?: Phaser.GameObjects.Text;
  private outcomeReadyEventIds = new Set<string>();
  private resultPanel?: Phaser.GameObjects.Container;
  private rosterCards = new Map<string, Phaser.GameObjects.Rectangle>();
  private rosterDragGhost?: Phaser.GameObjects.Container;
  private rosterDragSuppressClick = false;
  private rosterLevelTexts = new Map<string, Phaser.GameObjects.Text>();
  private rosterPortraitImages = new Map<string, Phaser.GameObjects.Image>();
  private rosterStateBadgeFills = new Map<string, Phaser.GameObjects.Rectangle>();
  private rosterXpBarFills = new Map<string, Phaser.GameObjects.Rectangle>();
  private rosterXpBarWidths = new Map<string, number>();
  private rosterXpTexts = new Map<string, Phaser.GameObjects.Text>();
  private rosterStateTexts = new Map<string, Phaser.GameObjects.Text>();
  private shiftMetrics: ShiftMetrics = createShiftMetrics();
  private shiftMetricsText?: Phaser.GameObjects.Text;
  private shiftTimerModeText?: Phaser.GameObjects.Text;
  private shiftTimerText?: Phaser.GameObjects.Text;
  private shiftEnded = false;
  private statusText?: Phaser.GameObjects.Text;
  private travelMissions: TravelMission[] = [];

  constructor() {
    super("GameplayScene");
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
    configureSceneForSharpLogicalViewport(this);
    this.resetShiftRuntimeState();

    const layout = this.getGameplayLayout();

    setV2SceneBackground(this);

    this.drawPanel(layout.mapX, layout.mapY, layout.mapWidth, layout.mapHeight, "map");
    this.drawPanel(layout.rosterX, layout.rosterY, layout.rosterWidth, layout.rosterHeight, "roster");
    this.addSatelliteCityMap(layout.mapX, layout.mapY, layout.mapWidth, layout.mapHeight);
    this.createMapTimerChip(layout.mapX + 18, layout.mapY + 18);
    this.shiftMetrics = createShiftMetrics();

    this.eventSpawnState = createEventSpawnState(getRuntimeScenarios());
    this.renderEventMarkers(layout.mapX, layout.mapY, layout.mapWidth, layout.mapHeight);
    this.renderHeroRoster(
      layout.rosterX + 14,
      layout.rosterY + 14,
      layout.rosterWidth - 28,
      layout.rosterHeight - 28
    );
  }

  private resetShiftRuntimeState(): void {
    this.assignedHeroIds.clear();
    this.detailPanel = undefined;
    this.eventMarkers = undefined;
    this.eventTimerGauges.clear();
    this.eventSpawnState = undefined;
    this.endShiftSummaryPanel = undefined;
    this.inspectedEventId = undefined;
    this.inspectionAssignmentSlots = [];
    this.inspectionDispatchButton = undefined;
    this.inspectionPanel = undefined;
    this.inspectionTeamRadar = undefined;
    this.levelUpPanel = undefined;
    this.gameMode = "Active";
    this.shiftTimerRemaining = DEFAULT_SHIFT_DURATION_SECONDS;
    this.activeEventCountText = undefined;
    this.missedEventCountText = undefined;
    this.missionTimerGauges.clear();
    this.missionStatusText = undefined;
    this.outcomeReadyEventIds.clear();
    this.resultPanel = undefined;
    this.rosterCards.clear();
    this.rosterDragGhost = undefined;
    this.rosterDragSuppressClick = false;
    this.rosterLevelTexts.clear();
    this.rosterPortraitImages.clear();
    this.rosterStateBadgeFills.clear();
    this.rosterStateTexts.clear();
    this.rosterXpBarFills.clear();
    this.rosterXpBarWidths.clear();
    this.rosterXpTexts.clear();
    this.shiftMetrics = createShiftMetrics();
    this.shiftMetricsText = undefined;
    this.shiftTimerModeText = undefined;
    this.shiftTimerText = undefined;
    this.shiftEnded = false;
    this.statusText = undefined;
    this.travelMissions = [];
  }

  update(_time: number, delta: number): void {
    this.shiftTimerRemaining = updateShiftTimerRemaining(this.shiftTimerRemaining, delta / 1000, this.gameMode);
    this.updateMapTimerChip();

    if (this.shiftTimerRemaining <= 0 && !this.shiftEnded) {
      this.openEndOfShiftSummary();
      return;
    }

    if (!this.eventSpawnState) {
      return;
    }

    const previousEventSignature = this.getEventRenderSignature();
    const previousMissedCount = this.eventSpawnState.missedEventCount;

    this.updateTravelTimers(delta / 1000);

    this.eventSpawnState = updateEventSpawnState(
      this.eventSpawnState,
      getRuntimeScenarios(),
      delta / 1000,
      this.gameMode,
      this.shiftTimerRemaining,
      this.getReservedMissionVisualSlots()
    );

    const missedEventDelta = this.eventSpawnState.missedEventCount - previousMissedCount;

    if (missedEventDelta > 0) {
      this.shiftMetrics = recordMissedEvents(this.shiftMetrics, missedEventDelta);
      this.updateShiftMetricsText();
    }

    const shouldRenderEvents = this.getEventRenderSignature() !== previousEventSignature;

    if (shouldRenderEvents) {
      this.renderCurrentEventMarkers();
      return;
    }

    this.activeEventCountText?.setText(`${this.eventSpawnState.activeEvents.length} / ${MAX_ACTIVE_EVENTS}`);
    this.missedEventCountText?.setText(`${this.eventSpawnState.missedEventCount}`);
    this.updateMissionStatusText();
    this.updateEventMarkerTimers();
    this.updateMissionMarkerTimers();

    if (this.eventSpawnState.missedEventCount !== previousMissedCount) {
      this.inspectionPanel?.setDepth(1100);
      this.detailPanel?.setDepth(1000);
    }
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
    this.shiftTimerText = this.add.text(14, 24, formatShiftTimer(this.shiftTimerRemaining), {
      ...labelStyle,
      fontSize: "22px",
      fontStyle: "bold"
    });

    chip.add(this.shiftTimerModeText);
    chip.add(this.shiftTimerText);
    this.updateMapTimerChip();
  }

  private updateMapTimerChip(): void {
    const isPaused = this.gameMode === "Inspection";

    this.shiftTimerModeText?.setText(isPaused ? "PAUSED" : "TIME").setColor(
      isPaused ? V2Color.status.pending.hex : V2Color.text.dim.hex
    );
    this.shiftTimerText?.setText(formatShiftTimer(this.shiftTimerRemaining));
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
      .fillStyle(0xffffff, 1)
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

  private renderEventMarkers(mapX: number, mapY: number, mapWidth: number, mapHeight: number): void {
    this.eventMarkers?.destroy();
    this.eventTimerGauges.clear();
    this.missionTimerGauges.clear();
    this.eventMarkers = this.add.container(0, 0).setDepth(10);

    const activeEvents = this.eventSpawnState?.activeEvents ?? [];
    const markerPositions = [
      { x: 0.24, y: 0.32 },
      { x: 0.64, y: 0.44 },
      { x: 0.42, y: 0.72 }
    ];

    this.activeEventCountText?.setText(`${activeEvents.length} / ${MAX_ACTIVE_EVENTS}`);
    this.missedEventCountText?.setText(`${this.eventSpawnState?.missedEventCount ?? 0}`);

    activeEvents.forEach((event) => {
      const position = markerPositions[event.visualSlot] ?? markerPositions[0];
      const markerX = mapX + mapWidth * position.x;
      const markerY = mapY + mapHeight * position.y;

      this.eventMarkers?.add(this.createEventMarker(markerX, markerY, event));
    });

    this.travelMissions.forEach((mission) => {
      const position = markerPositions[mission.visualSlot] ?? markerPositions[0];
      const markerX = mapX + mapWidth * position.x;
      const markerY = mapY + mapHeight * position.y;

      this.eventMarkers?.add(this.createMissionMarker(markerX, markerY, mission));
    });

    this.updateMissionStatusText();
  }

  private createEventMarker(x: number, y: number, event: ActiveEvent): Phaser.GameObjects.Container {
    const marker = this.add.container(x, y);
    const gauge = this.add.graphics();
    const hitZone = this.add.zone(0, 0, 180, 180);

    marker.setSize(180, 180);

    this.drawEventCountdownGauge(gauge, event.expirationTimerRemaining);
    this.eventTimerGauges.set(event.id, gauge);
    marker.add(gauge);
    marker.add(this.add.circle(0, 0, 24, 0xd85d5d).setStrokeStyle(3, 0xf2f4f8));
    marker.add(
      this.add
        .text(0, -1, "!", {
          ...labelStyle,
          align: "center",
          fontSize: "28px",
          fontStyle: "bold"
        })
        .setOrigin(0.5)
    );
    marker.add(hitZone);
    hitZone.setInteractive({ useHandCursor: true });

    hitZone.on("pointerover", () => {
      marker.setScale(1.04);
    });

    hitZone.on("pointerout", () => {
      marker.setScale(1);
    });

    hitZone.on("pointerdown", () => {
      this.openEventInspection(event);
    });

    return marker;
  }

  private createMissionMarker(x: number, y: number, mission: TravelMission): Phaser.GameObjects.Container {
    const marker = this.add.container(x, y);
    const markerColor = this.getMissionMarkerColor(mission.phase);
    const gauge = this.add.graphics();
    const hitZone = this.add.zone(0, 0, 180, 180);

    marker.setSize(180, 180);
    this.drawMissionCountdownGauge(gauge, mission, markerColor);
    this.missionTimerGauges.set(mission.eventId, gauge);
    marker.add(gauge);
    marker.add(this.add.circle(0, 0, 24, markerColor).setStrokeStyle(3, 0xf2f4f8));
    marker.add(this.createMissionPhaseGlyph(mission.phase));
    marker.add(hitZone);
    hitZone.setInteractive({ useHandCursor: mission.phase === "OutcomeReady" });

    hitZone.on("pointerover", () => {
      marker.setScale(1.04);
    });

    hitZone.on("pointerout", () => {
      marker.setScale(1);
    });

    hitZone.on("pointerdown", () => {
      if (mission.phase === "OutcomeReady") {
        this.openMissionResultPanel(mission.eventId);
      }
    });

    return marker;
  }

  private createMissionPhaseGlyph(phase: TravelMission["phase"]): Phaser.GameObjects.Graphics {
    const glyph = this.add.graphics();

    glyph.lineStyle(3, 0xf2f4f8, 1);
    glyph.fillStyle(0xf2f4f8, 1);

    if (phase === "Resolving") {
      glyph.strokeCircle(0, 0, 8);
      glyph.fillCircle(0, 0, 3);
      return glyph;
    }

    if (phase === "OutcomeReady" || phase === "Complete") {
      glyph.beginPath();
      glyph.moveTo(-10, 0);
      glyph.lineTo(-3, 8);
      glyph.lineTo(11, -9);
      glyph.strokePath();
      return glyph;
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
      return glyph;
    }

    if (phase === "Resting") {
      glyph.fillRect(-8, -10, 5, 20);
      glyph.fillRect(3, -10, 5, 20);
      return glyph;
    }

    glyph.beginPath();
    glyph.moveTo(10, 0);
    glyph.lineTo(-8, -10);
    glyph.lineTo(-8, 10);
    glyph.closePath();
    glyph.strokePath();
    return glyph;
  }

  private getMissionMarkerColor(phase: TravelMission["phase"]): number {
    if (phase === "OutcomeReady") {
      return 0x3f9f64;
    }

    if (phase === "Resolving") {
      return 0xf4c95d;
    }

    if (phase === "Resting") {
      return 0x8a74d6;
    }

    if (phase === "Complete") {
      return 0x6f8ba1;
    }

    return 0x3b78d8;
  }

  private openMissionResultPanel(eventId: string): void {
    const mission = this.travelMissions.find(
      (candidateMission) => candidateMission.eventId === eventId && candidateMission.phase === "OutcomeReady"
    );
    const scenario = getRuntimeScenarios().find((candidateScenario) => candidateScenario.id === mission?.scenarioId);
    const heroes = getRuntimeHeroes()
      .filter((hero) => mission?.heroIds.includes(hero.id))
      .map((hero) => ({
        ...hero,
        skills: this.getHeroSkillSet(hero.id)
      }));

    if (!mission || !scenario || heroes.length === 0) {
      return;
    }

    this.closeHeroDetail();
    this.resultPanel?.destroy();
    this.gameMode = "Inspection";
    this.statusText?.setText("RESULT");

    const result = resolveMissionOutcome({
      scenario,
      heroes,
      bonds: this.bondStates
    });
    const xpPreview = awardMissionXp(this.heroXp, mission.heroIds, result.outcome, scenario.slotCount, this.heroLevels);
    const bondPreview = awardSharedMissionBondProgress(this.bondStates, mission.heroIds, result.outcome);

    const { width, height } = getLogicalGameSize();
    const panelWidth = 1000;
    const panelHeight = 610;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);
    const outcomeToken = result.outcome === "success" ? V2Color.status.success : V2Color.status.danger;
    const outcomeLabel = result.outcome === "success" ? "SUCCESS" : "FAILURE";

    panel.add(
      this.add
        .rectangle(0, 0, width, height, 0x05080c, 0.64)
        .setOrigin(0)
        .setInteractive()
    );
    panel.add(drawV2Panel(this, panelX, panelY, panelWidth, panelHeight, "panel"));
    panel.add(
      this.add
        .rectangle(panelX + 18, panelY + 18, panelWidth - 36, 86, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, outcomeToken.value, 0.95)
    );
    panel.add(
      this.add.text(panelX + 36, panelY + 32, "AFTER ACTION REPORT", {
        ...mutedLabelStyle,
        color: V2Color.text.dim.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 36, panelY + 51, outcomeLabel, {
        ...labelStyle,
        color: outcomeToken.hex,
        fontSize: "34px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 260, panelY + 60, mission.scenarioId.toUpperCase(), {
        ...mutedLabelStyle,
        fontSize: "17px",
        fontStyle: "bold"
      })
    );

    this.addResultMetricCard(panel, panelX + 600, panelY + 34, 116, "FINAL", this.formatPercent(result.finalChance), outcomeToken.hex);
    this.addResultMetricCard(panel, panelX + 730, panelY + 34, 96, "ROLL", this.formatPercent(result.outcomeRoll));
    this.addResultMetricCard(panel, panelX + 840, panelY + 34, 104, "BASE", this.formatPercent(result.baseScore));

    const comparisonX = panelX + 28;
    const comparisonY = panelY + 126;
    const comparisonWidth = 586;
    const comparisonHeight = 400;

    panel.add(
      this.add
        .rectangle(comparisonX, comparisonY, comparisonWidth, comparisonHeight, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
    );
    panel.add(
      this.add.text(comparisonX + 18, comparisonY + 18, "SKILL COMPARISON", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    this.addResultSkillRadarComparison(panel, result, comparisonX, comparisonY, comparisonWidth, comparisonHeight);

    const participantText = result.participants.map((participant) => participant.codename).join(", ");
    const summaryX = panelX + 640;
    const summaryY = panelY + 126;
    const summaryWidth = 332;
    const summaryHeight = 400;

    panel.add(
      this.add
        .rectangle(summaryX, summaryY, summaryWidth, summaryHeight, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
    );
    panel.add(
      this.add.text(summaryX + 18, summaryY + 18, "MISSION ACCOUNTING", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(summaryX + 18, summaryY + 58, "TEAM", {
        ...labelStyle,
        color: V2Color.border.active.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(summaryX + 18, summaryY + 78, participantText, {
        ...mutedLabelStyle,
        fontSize: "16px",
        wordWrap: {
          width: summaryWidth - 36
        }
      })
    );
    panel.add(
      this.add.text(summaryX + 18, summaryY + 126, "CONTRIBUTIONS", {
        ...labelStyle,
        color: V2Color.border.active.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(
        summaryX + 18,
        summaryY + 146,
        `Passive ${this.formatSignedPercent(result.passiveContribution.bonus)}  ${this.getResultPassiveSummary(result)}\nBond ${this.formatSignedPercent(result.bondContribution.bonus)}  ${this.getResultBondSummary(result)}`,
        {
          ...mutedLabelStyle,
          fontSize: "15px",
          lineSpacing: 6,
          wordWrap: {
            width: summaryWidth - 36
          }
        }
      )
    );
    panel.add(
      this.add.text(summaryX + 18, summaryY + 222, "REWARDS", {
        ...labelStyle,
        color: V2Color.border.active.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(summaryX + 18, summaryY + 242, `XP +${xpPreview.totalXpGained}   Bond Points +${bondPreview.totalBondPointsGained}`, {
        ...mutedLabelStyle,
        fontSize: "16px"
      })
    );
    panel.add(
      this.add.text(summaryX + 18, summaryY + 278, "INJURIES", {
        ...labelStyle,
        color: V2Color.border.active.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(summaryX + 18, summaryY + 298, this.getResultInjurySummary(result, mission), {
        ...mutedLabelStyle,
        fontSize: "15px",
        wordWrap: {
          width: summaryWidth - 36
        }
      })
    );

    const dismissButton = this.add
      .text(panelX + panelWidth - 86, panelY + panelHeight - 44, "DISMISS", {
        ...labelStyle,
        backgroundColor: V2Color.surface.control.hex,
        fontSize: "16px",
        fontStyle: "bold",
        padding: {
          x: 14,
          y: 8
        }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    dismissButton.on("pointerup", () => {
      this.suppressNextRosterClick();
      this.dismissMissionResult(mission.eventId, result);
    });
    panel.add(dismissButton);

    this.resultPanel = panel.setDepth(1200);
  }

  private closeResultPanel(): void {
    this.resultPanel?.destroy();
    this.resultPanel = undefined;
    this.gameMode = "Active";
    this.statusText?.setText("ACTIVE");
  }

  private suppressNextRosterClick(): void {
    this.rosterDragSuppressClick = true;
    this.time.delayedCall(RESULT_DISMISS_CLICK_SUPPRESSION_MS, () => {
      this.rosterDragSuppressClick = false;
    });
  }

  private dismissMissionResult(eventId: string, result: MissionResolutionResult): void {
    const mission = this.travelMissions.find(
      (candidateMission) => candidateMission.eventId === eventId && candidateMission.phase === "OutcomeReady"
    );
    const scenario = getRuntimeScenarios().find((candidateScenario) => candidateScenario.id === mission?.scenarioId);

    if (!mission || !scenario) {
      return;
    }

    let xpGained = 0;
    let bondProgressGained = 0;
    let injuriesApplied = 0;

    if (result.outcome === "success") {
      const xpAward = awardMissionXp(this.heroXp, mission.heroIds, result.outcome, scenario.slotCount, this.heroLevels);

      this.heroXp = xpAward.xpByHero;
      xpGained = xpAward.totalXpGained;
      for (const award of xpAward.awards) {
        this.updateRosterXpText(award.heroId);
      }

      const bondProgress = awardSharedMissionBondProgress(this.bondStates, mission.heroIds, result.outcome);

      this.bondStates = bondProgress.bonds;
      bondProgressGained = bondProgress.totalBondPointsGained;
    }

    if (result.outcome === "failure") {
      const injuryApplication = applyFailureInjuries(this.heroInjuries, mission.heroIds);

      this.heroInjuries = injuryApplication.injuryCounts;
      injuriesApplied = injuryApplication.applications.length;
      for (const application of injuryApplication.applications) {
        this.updateRosterPortrait(application.heroId);

        if (application.nextState === "Down") {
          this.applyHeroStateTransition(application.heroId, "Down");
        }
      }
    }

    this.shiftMetrics = recordMissionMetric(this.shiftMetrics, {
      outcome: result.outcome,
      xpGained,
      bondProgressGained,
      injuriesApplied
    });
    this.updateShiftMetricsText();

    for (const heroId of mission.heroIds) {
      if (this.getHeroState(heroId) !== "Down") {
        this.applyHeroStateTransition(heroId, "Returning");
      }
    }

    this.travelMissions = this.travelMissions.map((candidateMission) =>
      candidateMission.eventId === eventId ? startReturnAndRest(candidateMission, result.outcome) : candidateMission
    );
    this.outcomeReadyEventIds.delete(eventId);
    this.closeResultPanel();
    this.renderCurrentEventMarkers();
    this.updateMissionStatusText();
  }

  private addResultSkillRadarComparison(
    panel: Phaser.GameObjects.Container,
    result: MissionResolutionResult,
    x: number,
    y: number,
    width: number,
    height: number
  ): void {
    const centerX = x + width / 2;
    const centerY = y + height / 2 + 28;
    const radius = 118;
    const graphics = this.add.graphics();
    const maxValue = Math.max(
      10,
      ...SKILLS.flatMap((skill) => [
        result.skillComparison.required[skill],
        result.skillComparison.team[skill]
      ])
    );
    const requiredPoints = SKILLS.map((skill, index) =>
      this.getRadarPoint(centerX, centerY, radius, index, result.skillComparison.required[skill], maxValue)
    );
    const teamPoints = SKILLS.map((skill, index) =>
      this.getRadarPoint(centerX, centerY, radius, index, result.skillComparison.team[skill], maxValue)
    );
    const overlapPoints = SKILLS.map((skill, index) =>
      this.getRadarPoint(
        centerX,
        centerY,
        radius,
        index,
        Math.min(result.skillComparison.required[skill], result.skillComparison.team[skill]),
        maxValue
      )
    );

    panel.add(graphics);
    panel.add(
      this.add.rectangle(x + 20, y + 54, 12, 12, V2Color.status.pending.value, 0.55).setOrigin(0)
    );
    panel.add(
      this.add.text(x + 38, y + 51, "REQUIRED", {
        ...mutedLabelStyle,
        color: V2Color.status.pending.hex,
        fontSize: "11px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.rectangle(x + 124, y + 54, 12, 12, V2Color.status.success.value, 0.55).setOrigin(0)
    );
    panel.add(
      this.add.text(x + 142, y + 51, "TEAM", {
        ...mutedLabelStyle,
        color: V2Color.status.success.hex,
        fontSize: "11px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.rectangle(x + 198, y + 54, 12, 12, V2Color.border.accent.value, 1).setOrigin(0)
    );
    panel.add(
      this.add.text(x + 216, y + 51, "OVERLAP", {
        ...mutedLabelStyle,
        color: V2Color.border.accent.hex,
        fontSize: "11px",
        fontStyle: "bold"
      })
    );

    graphics.lineStyle(1, V2Color.border.subtle.value, 0.72);
    [0.25, 0.5, 0.75, 1].forEach((ring) => {
      const points = SKILLS.map((_skill, index) =>
        this.getRadarPoint(centerX, centerY, radius, index, ring * maxValue, maxValue)
      );

      this.drawRadarPolygon(graphics, points);
      graphics.strokePath();
    });
    SKILLS.forEach((_skill, index) => {
      const outerPoint = this.getRadarPoint(centerX, centerY, radius, index, maxValue, maxValue);

      graphics.lineStyle(1, V2Color.border.subtle.value, 0.44);
      graphics.beginPath();
      graphics.moveTo(centerX, centerY);
      graphics.lineTo(outerPoint.x, outerPoint.y);
      graphics.strokePath();
    });

    graphics.fillStyle(V2Color.status.pending.value, 0.24);
    graphics.lineStyle(3, V2Color.status.pending.value, 0.9);
    this.drawRadarPolygon(graphics, requiredPoints);
    graphics.fillPath();
    graphics.strokePath();

    graphics.fillStyle(V2Color.status.success.value, 0.22);
    graphics.lineStyle(3, V2Color.status.success.value, 0.9);
    this.drawRadarPolygon(graphics, teamPoints);
    graphics.fillPath();
    graphics.strokePath();

    graphics.fillStyle(V2Color.border.accent.value, 0.92);
    graphics.lineStyle(2, V2Color.text.primary.value, 0.32);
    this.drawRadarPolygon(graphics, overlapPoints);
    graphics.fillPath();
    graphics.strokePath();

    SKILLS.forEach((skill, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / SKILLS.length;
      const labelX = centerX + Math.cos(angle) * (radius + 58);
      const labelY = centerY + Math.sin(angle) * (radius + 42);
      const labelOriginX = Math.cos(angle) > 0.35 ? 1 : Math.cos(angle) < -0.35 ? 0 : 0.5;

      panel.add(
        this.add
          .text(labelX, labelY, `${this.formatSkill(skill).toUpperCase()}\nR ${result.skillComparison.required[skill]}  T ${result.skillComparison.team[skill]}`, {
            ...mutedLabelStyle,
            align: "center",
            color: V2Color.text.muted.hex,
            fixedWidth: 98,
            fontSize: "11px",
            fontStyle: "bold",
            lineSpacing: 2
          })
          .setOrigin(labelOriginX, 0.5)
      );
    });
  }

  private addResultMetricCard(
    panel: Phaser.GameObjects.Container,
    x: number,
    y: number,
    width: number,
    label: string,
    value: string,
    valueColor = V2Color.text.primary.hex
  ): void {
    panel.add(
      this.add
        .rectangle(x, y, width, 50, 0x0b1722, 0.98)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.72)
    );
    panel.add(
      this.add.text(x + 12, y + 8, label, {
        ...mutedLabelStyle,
        color: V2Color.text.dim.hex,
        fontSize: "10px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(x + 12, y + 24, value, {
        ...labelStyle,
        color: valueColor,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
  }

  private getResultPassiveSummary(result: MissionResolutionResult): string {
    if (result.passiveContribution.bonus === 0 || result.passiveContribution.triggeredHeroIds.length === 0) {
      return "No matching tags";
    }

    const names = result.passiveContribution.triggeredHeroIds.map((heroId) => this.getParticipantName(result, heroId));

    return names.join(", ");
  }

  private getResultBondSummary(result: MissionResolutionResult): string {
    const pair = result.bondContribution.contributingPair;

    if (!pair || result.bondContribution.bonus === 0) {
      return "No active bond bonus";
    }

    return `${this.getParticipantName(result, pair[0])} + ${this.getParticipantName(result, pair[1])} L${result.bondContribution.highestBondLevel}`;
  }

  private getParticipantName(result: MissionResolutionResult, heroId: string): string {
    return result.participants.find((participant) => participant.id === heroId)?.codename ?? heroId;
  }

  private getResultInjurySummary(result: MissionResolutionResult, mission: TravelMission): string {
    if (result.outcome === "success") {
      return "None";
    }

    return result.participants
      .filter((participant) => mission.heroIds.includes(participant.id))
      .map((participant) => {
        const nextInjuryCount = Math.min(2, getHeroInjuryCount(this.heroInjuries, participant.id) + 1);

        return `${participant.codename}: ${nextInjuryCount >= 2 ? "Down" : "Injured"}`;
      })
      .join("\n");
  }

  private formatPercent(value: number): string {
    return `${Math.round(value * 100)}%`;
  }

  private formatSignedPercent(value: number): string {
    return value === 0 ? "0%" : `+${this.formatPercent(value)}`;
  }

  private openEventInspection(event: ActiveEvent): void {
    if (this.inspectedEventId === event.id && this.inspectionPanel) {
      return;
    }

    this.closeHeroDetail();
    this.inspectionPanel?.destroy();
    this.inspectionAssignmentSlots = [];
    this.inspectionTeamRadar = undefined;
    this.gameMode = "Inspection";
    this.inspectedEventId = event.id;
    this.statusText?.setText("INSPECTION");

    const layout = this.getGameplayLayout();
    const panelWidth = layout.mapWidth;
    const panelHeight = layout.mapHeight;
    const panelX = layout.mapX;
    const panelY = layout.mapY;
    const panel = this.add.container(0, 0);
    const assignmentSlots: AssignmentSlotView[] = [];

    panel.add(
      this.add
        .rectangle(layout.mapX, layout.mapY, layout.mapWidth, layout.mapHeight, V2Color.background.scrim.value, 0.52)
        .setOrigin(0)
        .setInteractive()
    );

    panel.add(drawV2Panel(this, panelX, panelY, panelWidth, panelHeight, "panel"));
    this.addInspectionTimerChip(panel, panelX + 18, panelY + 18);

    const clueX = panelX + 172;
    const clueY = panelY + 34;
    const clueWidth = 620;
    const clueHeight = 154;

    panel.add(
      this.add
        .rectangle(clueX, clueY, clueWidth, clueHeight, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
    );
    panel.add(
      this.add.text(clueX + 24, clueY + 20, "Incoming Request", {
        ...labelStyle,
        color: V2Color.status.pending.hex,
        fontSize: "24px"
      })
    );
    this.addScrollableText(panel, clueX + 24, clueY + 68, clueWidth - 48, clueHeight - 86, event.clueText, {
      ...mutedLabelStyle,
      fontSize: "19px",
      lineSpacing: 5,
      wordWrap: {
        width: clueWidth - 72
      }
    });

    const addMissionMeta = (x: number, y: number, width: number, height: number, label: string, value: string): void => {
      panel.add(
        this.add
          .rectangle(x, y, width, height, 0x0b1722, 0.98)
          .setOrigin(0)
          .setStrokeStyle(1, V2Color.border.standard.value, 0.7)
      );
      panel.add(
        this.add.text(x + 14, y + 10, label, {
          ...mutedLabelStyle,
          color: V2Color.text.dim.hex,
          fontSize: "11px",
          fontStyle: "bold"
        })
      );
      panel.add(
        this.add.text(x + 14, y + 24, value, {
          ...labelStyle,
          fontSize: "17px",
          fontStyle: "bold"
        })
      );
    };

    const radarX = panelX + panelWidth - 424;
    const radarY = panelY + 34;
    const radarWidth = 390;
    const radarHeight = 308;

    this.inspectionTeamRadar = this.addInspectionTeamRadar(panel, radarX, radarY, radarWidth, radarHeight);
    this.updateInspectionTeamRadar();

    addMissionMeta(radarX, panelY + panelHeight - 72, 118, 44, "DISTANCE BAND", this.formatLabel(event.distanceBand).toUpperCase());

    panel.add(
      this.add.text(panelX + 18, panelY + 218, "ASSIGNMENT SLOTS", {
        ...labelStyle,
        fontSize: "22px",
        fontStyle: "bold"
      })
    );
    assignmentSlots.push(...this.addAssignmentSlots(panel, panelX + 18, panelY + 252, event.slotCount));
    this.inspectionAssignmentSlots = assignmentSlots;

    this.inspectionDispatchButton = this.add
      .text(panelX + panelWidth - 238, panelY + panelHeight - 38, "DISPATCH", {
        ...labelStyle,
        backgroundColor: V2Color.surface.controlDisabled.hex,
        color: V2Color.border.standard.hex,
        fontSize: "16px",
        fontStyle: "bold",
        padding: {
          x: 18,
          y: 9
        }
      })
      .setOrigin(0.5)
      .setAlpha(0.55);
    this.inspectionDispatchButton.on("pointerdown", () => {
      this.dispatchInspectedEvent(event.id);
    });
    panel.add(this.inspectionDispatchButton);
    this.updateDispatchButtonState();

    const cancelButton = this.add
      .text(panelX + panelWidth - 88, panelY + panelHeight - 38, "CANCEL", {
        ...mutedLabelStyle,
        backgroundColor: V2Color.surface.control.hex,
        fontSize: "16px",
        fontStyle: "bold",
        padding: {
          x: 16,
          y: 9
        }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    cancelButton.on("pointerdown", () => {
      this.closeEventInspection();
    });
    panel.add(cancelButton);

    this.inspectionPanel = panel.setDepth(1100);
  }

  private addScrollableText(
    panel: Phaser.GameObjects.Container,
    x: number,
    y: number,
    width: number,
    height: number,
    text: string,
    style: Phaser.Types.GameObjects.Text.TextStyle
  ): Phaser.GameObjects.Text {
    const mask = this.add
      .graphics()
      .fillStyle(0xffffff, 1)
      .fillRect(x, y, width, height)
      .setVisible(false);
    const textObject = this.add.text(x, y, text, style).setMask(mask.createGeometryMask());

    panel.add(mask);
    panel.add(textObject);

    const maxScroll = Math.max(0, textObject.height - height);
    if (maxScroll <= 0) {
      return textObject;
    }

    let scrollOffset = 0;
    const trackHeight = height;
    const trackX = x + width - 8;
    const thumbHeight = Math.max(18, (height / textObject.height) * trackHeight);
    const track = this.add.rectangle(trackX, y, 3, trackHeight, V2Color.border.subtle.value, 0.5).setOrigin(0.5, 0);
    const thumb = this.add
      .rectangle(trackX, y + thumbHeight / 2, 7, thumbHeight, V2Color.border.active.value, 0.9)
      .setOrigin(0.5);
    const hitArea = this.add.rectangle(x, y, width, height, 0x000000, 0.001).setOrigin(0).setInteractive();

    const updateScroll = (nextOffset: number): void => {
      scrollOffset = Phaser.Math.Clamp(nextOffset, 0, maxScroll);
      textObject.setY(y - scrollOffset);
      thumb.setY(y + thumbHeight / 2 + ((trackHeight - thumbHeight) * scrollOffset) / maxScroll);
    };

    hitArea.on("wheel", (_pointer: Phaser.Input.Pointer, _deltaX: number, deltaY: number) => {
      updateScroll(scrollOffset + deltaY * 0.35);
    });

    panel.add(track);
    panel.add(thumb);
    panel.add(hitArea);

    return textObject;
  }

  private addInspectionTimerChip(panel: Phaser.GameObjects.Container, x: number, y: number): void {
    panel.add(
      this.add
        .rectangle(x, y, 118, 78, V2Color.background.scrim.value, 0.86)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.accent.value, 0.95)
    );
    panel.add(this.add.rectangle(x, y, 4, 78, V2Color.heroAccent.daystar.value, 0.96).setOrigin(0));
    panel.add(
      this.add.text(x + 16, y + 14, "PAUSED", {
        ...mutedLabelStyle,
        color: V2Color.status.pending.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(x + 16, y + 34, formatShiftTimer(this.shiftTimerRemaining), {
        ...labelStyle,
        fontSize: "31px",
        fontStyle: "bold"
      })
    );
  }

  private addInspectionTeamRadar(
    panel: Phaser.GameObjects.Container,
    x: number,
    y: number,
    width: number,
    height: number
  ): InspectionTeamRadarView {
    const centerX = x + width / 2;
    const centerY = y + height / 2 + 18;
    const radius = 106;
    const graphics = this.add.graphics();
    const valueTexts: Phaser.GameObjects.Text[] = [];

    panel.add(
      this.add
        .rectangle(x, y, width, height, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
    );
    panel.add(
      this.add.text(x + 18, y + 16, "TEAM RADAR", {
        ...labelStyle,
        fontSize: "19px",
        fontStyle: "bold"
      })
    );
    panel.add(graphics);

    SKILLS.forEach((skill, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / SKILLS.length;
      const labelX = centerX + Math.cos(angle) * (radius + 42);
      const labelY = centerY + Math.sin(angle) * (radius + 28);
      const labelOriginX = Math.cos(angle) > 0.35 ? 1 : Math.cos(angle) < -0.35 ? 0 : 0.5;
      const valueText = this.add
        .text(centerX, centerY, "", {
          ...labelStyle,
          align: "center",
          fontSize: "12px",
          fontStyle: "bold"
        })
        .setOrigin(0.5)
        .setVisible(false);

      panel.add(
        this.add
          .text(labelX, labelY, this.formatSkill(skill).toUpperCase(), {
            ...mutedLabelStyle,
            align: "center",
            color: V2Color.text.dim.hex,
            fontSize: "10px",
            fontStyle: "bold"
          })
          .setOrigin(labelOriginX, 0.5)
      );
      panel.add(valueText);
      valueTexts.push(valueText);
    });

    return {
      centerX,
      centerY,
      graphics,
      radius,
      valueTexts
    };
  }

  private updateInspectionTeamRadar(): void {
    const radar = this.inspectionTeamRadar;

    if (!radar) {
      return;
    }

    const totals = this.getAssignedTeamSkillTotals();
    const graphics = radar.graphics;

    graphics.clear();
    radar.valueTexts.forEach((text) => text.setVisible(false));
    graphics.lineStyle(1, V2Color.border.subtle.value, 0.72);
    [0.25, 0.5, 0.75, 1].forEach((ring) => {
      const points = SKILLS.map((_skill, index) =>
        this.getRadarPoint(radar.centerX, radar.centerY, radar.radius, index, ring * INSPECTION_RADAR_MAX_SKILL_VALUE, INSPECTION_RADAR_MAX_SKILL_VALUE)
      );

      this.drawRadarPolygon(graphics, points);
      graphics.strokePath();
    });

    SKILLS.forEach((_skill, index) => {
      const outerPoint = this.getRadarPoint(
        radar.centerX,
        radar.centerY,
        radar.radius,
        index,
        INSPECTION_RADAR_MAX_SKILL_VALUE,
        INSPECTION_RADAR_MAX_SKILL_VALUE
      );

      graphics.lineStyle(1, V2Color.border.subtle.value, 0.46);
      graphics.beginPath();
      graphics.moveTo(radar.centerX, radar.centerY);
      graphics.lineTo(outerPoint.x, outerPoint.y);
      graphics.strokePath();
    });

    if (this.assignedHeroIds.size === 0) {
      return;
    }

    const teamPoints = SKILLS.map((skill, index) =>
      this.getRadarPoint(radar.centerX, radar.centerY, radar.radius, index, totals[skill], INSPECTION_RADAR_MAX_SKILL_VALUE)
    );

    graphics.fillStyle(V2Color.status.success.value, 0.2);
    graphics.lineStyle(3, V2Color.status.success.value, 0.98);
    this.drawRadarPolygon(graphics, teamPoints);
    graphics.fillPath();
    graphics.strokePath();

    teamPoints.forEach((point, index) => {
      const value = totals[SKILLS[index]];

      graphics.fillStyle(V2Color.background.scrim.value, 0.94);
      graphics.fillCircle(point.x, point.y, 10);
      graphics.lineStyle(1, V2Color.status.success.value, 0.95);
      graphics.strokeCircle(point.x, point.y, 10);
      radar.valueTexts[index].setPosition(point.x, point.y).setText(String(value)).setVisible(true);
    });
  }

  private getAssignedTeamSkillTotals(): SkillSet {
    const totals: SkillSet = {
      charm: 0,
      combat: 0,
      intellect: 0,
      mobility: 0,
      vigor: 0
    };

    for (const heroId of this.assignedHeroIds) {
      const effectiveSkills = getEffectiveSkillSet(this.getHeroSkillSet(heroId), getHeroInjuryCount(this.heroInjuries, heroId));

      SKILLS.forEach((skill) => {
        totals[skill] = Math.min(INSPECTION_RADAR_MAX_SKILL_VALUE, totals[skill] + effectiveSkills[skill]);
      });
    }

    return totals;
  }

  private getRadarPoint(
    centerX: number,
    centerY: number,
    radius: number,
    index: number,
    value: number,
    maxValue: number
  ): Phaser.Math.Vector2 {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / SKILLS.length;
    const clampedValue = Phaser.Math.Clamp(value / maxValue, 0, 1);

    return new Phaser.Math.Vector2(centerX + Math.cos(angle) * radius * clampedValue, centerY + Math.sin(angle) * radius * clampedValue);
  }

  private drawRadarPolygon(graphics: Phaser.GameObjects.Graphics, points: Phaser.Math.Vector2[]): void {
    if (points.length === 0) {
      return;
    }

    graphics.beginPath();
    graphics.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((point) => graphics.lineTo(point.x, point.y));
    graphics.closePath();
  }

  private addAssignmentSlots(
    panel: Phaser.GameObjects.Container,
    x: number,
    y: number,
    slotCount: ActiveEvent["slotCount"]
  ): AssignmentSlotView[] {
    const slotWidth = 132;
    const slotHeight = 132;
    const slotGap = 14;
    const slots: AssignmentSlotView[] = [];

    for (let index = 0; index < slotCount; index += 1) {
      const slotX = x + index * (slotWidth + slotGap);

      panel.add(
        this.add
          .rectangle(slotX, y, slotWidth, slotHeight, 0x0b1722, 0.98)
          .setOrigin(0)
          .setStrokeStyle(2, V2Color.border.standard.value, 0.85)
      );
      const emptyText = this.add
        .text(slotX + slotWidth / 2, y + slotHeight / 2, "EMPTY", {
          ...mutedLabelStyle,
          align: "center",
          color: V2Color.border.active.hex,
          fixedWidth: slotWidth - 10,
          fontSize: "22px",
          fontStyle: "bold"
        })
        .setOrigin(0.5);
      const removeButton = this.add
        .text(slotX + slotWidth - 14, y + 14, "X", {
          ...mutedLabelStyle,
          align: "center",
          backgroundColor: V2Color.surface.control.hex,
          color: V2Color.status.pending.hex,
          fontSize: "13px",
          fontStyle: "bold",
          padding: {
            x: 6,
            y: 2
          }
        })
        .setOrigin(0.5)
        .setVisible(false)
        .setInteractive({ useHandCursor: true });

      panel.add(emptyText);
      panel.add(removeButton);

      const slot: AssignmentSlotView = {
        bounds: new Phaser.Geom.Rectangle(slotX - 22, y - 18, slotWidth + 44, slotHeight + 40),
        emptyText,
        removeButton,
        width: slotWidth,
        x: slotX,
        y
      };

      removeButton.on("pointerdown", () => {
        this.removeHeroFromSlot(slot);
      });
      slots.push(slot);
    }

    return slots;
  }

  private assignHeroToSlot(hero: RuntimeHero, slot: AssignmentSlotView): void {
    this.assignedHeroIds.add(hero.id);
    slot.assignedHeroId = hero.id;
    slot.emptyText.setVisible(false);
    slot.miniContainer?.destroy();
    slot.miniContainer = this.createAssignedHeroMini(hero, slot);
    slot.removeButton.setVisible(true);
    this.updateInspectionHeroCardAlpha(hero.id);
    this.updateRosterStateText(hero.id, "Pending", "#f4c95d");
    this.updateInspectionTeamRadar();
    this.updateDispatchButtonState();
  }

  private removeHeroFromSlot(slot: AssignmentSlotView): void {
    if (!slot.assignedHeroId) {
      return;
    }

    const heroId = slot.assignedHeroId;

    this.assignedHeroIds.delete(heroId);
    slot.assignedHeroId = undefined;
    slot.miniContainer?.destroy();
    slot.miniContainer = undefined;
    slot.emptyText.setText("EMPTY");
    slot.emptyText.setColor(V2Color.border.active.hex);
    slot.emptyText.setVisible(true);
    slot.removeButton.setVisible(false);
    this.updateInspectionHeroCardAlpha(heroId);
    this.updateRosterStateText(heroId, this.getHeroState(heroId), this.getHeroStateColor(this.getHeroState(heroId)));
    this.updateInspectionTeamRadar();
    this.updateDispatchButtonState();
  }

  private createAssignedHeroMini(hero: RuntimeHero, slot: AssignmentSlotView): Phaser.GameObjects.Container {
    const heroAccent = V2Color.heroAccent[getHeroAssetKey(hero.id)];
    const mini = this.add.container(slot.x, slot.y);
    const portrait = this.add
      .image(slot.width / 2, 57, getHeroPortraitTextureKey(hero.id, this.getHeroPortraitVariant(hero.id)))
      .setDisplaySize(82, 82);

    mini.add(
      this.add
        .rectangle(slot.width / 2, 57, 88, 88, V2Color.background.scrim.value, 0.7)
        .setStrokeStyle(2, heroAccent.value, 0.9)
    );
    mini.add(portrait);
    mini.add(
      this.add.text(8, 106, hero.codename, {
        ...labelStyle,
        align: "center",
        color: V2Color.status.ready.hex,
        fixedWidth: slot.width - 16,
        fontSize: "15px",
        fontStyle: "bold",
        maxLines: 1
      })
    );
    this.inspectionPanel?.add(mini);

    return mini;
  }

  private closeEventInspection(clearPendingAssignments = true): void {
    if (clearPendingAssignments) {
      this.clearPendingAssignments();
    }

    this.inspectionPanel?.destroy();
    this.inspectionPanel = undefined;
    this.inspectionAssignmentSlots = [];
    this.inspectionDispatchButton = undefined;
    this.inspectionTeamRadar = undefined;
    this.rosterDragGhost?.destroy();
    this.rosterDragGhost = undefined;
    this.rosterDragSuppressClick = false;
    this.inspectedEventId = undefined;
    this.gameMode = "Active";
    this.statusText?.setText("ACTIVE");
  }

  private dispatchInspectedEvent(eventId: string): void {
    if (!this.eventSpawnState || this.assignedHeroIds.size === 0) {
      return;
    }

    const activeEvent = this.eventSpawnState.activeEvents.find((event) => event.id === eventId);

    if (!activeEvent) {
      return;
    }

    const dispatchedHeroIds = [...this.assignedHeroIds];

    for (const heroId of this.assignedHeroIds) {
      this.applyHeroStateTransition(heroId, "Traveling");
    }

    this.travelMissions.push(createTravelMission(activeEvent, dispatchedHeroIds));
    this.eventSpawnState = dispatchActiveEvent(this.eventSpawnState, eventId);
    this.assignedHeroIds.clear();
    this.closeEventInspection(false);
    this.renderCurrentEventMarkers();
    this.updateMissionStatusText();
  }

  private renderHeroRoster(x: number, y: number, width: number, height: number): void {
    const heroes = getRuntimeHeroes();
    const cardGap = 10;
    const cardWidth = (width - cardGap * (heroes.length - 1)) / heroes.length;
    const cardHeight = height;
    const statusBarHeight = 28;
    const xpBandHeight = 24;
    const nameStripHeight = 34;
    const portraitGap = 6;
    const portraitSize = Math.min(
      cardWidth - 12,
      cardHeight - statusBarHeight - xpBandHeight - portraitGap * 2
    );

    this.rosterPortraitImages.clear();
    this.rosterLevelTexts.clear();
    this.rosterStateBadgeFills.clear();
    this.rosterStateTexts.clear();
    this.rosterXpBarFills.clear();
    this.rosterXpBarWidths.clear();
    this.rosterXpTexts.clear();
    this.rosterCards.clear();
    const heroIds = heroes.map((hero) => hero.id);

    this.heroStates = createReadyHeroStateMap(heroIds);
    this.heroInjuries = createClearInjuryStateMap(heroIds);
    this.loadProgressionProfile(heroes);

    heroes.forEach((hero, index) => {
      const cardX = x + index * (cardWidth + cardGap);
      const cardY = y;
      const portraitX = cardX + cardWidth / 2;
      const portraitTop = cardY + statusBarHeight + portraitGap;
      const portraitY = portraitTop + portraitSize / 2;
      const portraitBottom = portraitTop + portraitSize;
      const xpBandY = cardY + cardHeight - xpBandHeight / 2 - 1;
      const nameY = portraitBottom - nameStripHeight - 2;

      const card = this.drawPanel(cardX, cardY, cardWidth, cardHeight, "card").setInteractive({
        draggable: true,
        useHandCursor: true
      });
      const heroAccent = V2Color.heroAccent[getHeroAssetKey(hero.id)];
      this.rosterCards.set(hero.id, card);

      this.add
        .rectangle(portraitX, portraitY, portraitSize + 8, portraitSize + 8, V2Color.background.scrim.value, 0.72)
        .setStrokeStyle(2, heroAccent.value, 0.95);
      const portrait = this.add
        .image(portraitX, portraitY, getHeroPortraitTextureKey(hero.id, this.getHeroPortraitVariant(hero.id)))
        .setDisplaySize(portraitSize, portraitSize);
      this.rosterPortraitImages.set(hero.id, portrait);

      const statusColor = this.getRosterStatusColor("Ready");
      const statusBadge = this.add
        .rectangle(cardX + cardWidth / 2, cardY + statusBarHeight / 2, cardWidth - 10, statusBarHeight, statusColor, 1)
        .setStrokeStyle(1, V2Color.text.primary.value, 0.28);
      const stateText = this.add.text(cardX + 10, cardY + 8, "READY", {
        ...mutedLabelStyle,
        align: "center",
        color: this.getRosterStatusTextColor("Ready", V2Color.status.ready.hex),
        fixedWidth: cardWidth - 20,
        fontSize: "13px",
        fontStyle: "bold"
      });
      this.rosterStateBadgeFills.set(hero.id, statusBadge);
      this.rosterStateTexts.set(hero.id, stateText);

      const xpBarX = cardX + 12;
      const xpBarWidth = cardWidth - 24;

      this.add
        .rectangle(cardX + cardWidth / 2, xpBandY, cardWidth - 10, xpBandHeight, V2Color.background.scrim.value, 1)
        .setStrokeStyle(1, V2Color.border.subtle.value, 1);
      this.add
        .rectangle(xpBarX, xpBandY, xpBarWidth, 8, 0x020609, 1)
        .setOrigin(0, 0.5)
        .setStrokeStyle(1, V2Color.border.subtle.value, 1);
      const xpBarFill = this.add.rectangle(xpBarX, xpBandY, 2, 8, heroAccent.value).setOrigin(0, 0.5);
      this.rosterXpBarFills.set(hero.id, xpBarFill);
      this.rosterXpBarWidths.set(hero.id, xpBarWidth);

      const levelText = this.add.text(xpBarX + 6, xpBandY - 8, `LV ${getHeroLevel(this.heroLevels, hero.id)}`, {
        ...mutedLabelStyle,
        color: V2Color.text.primary.hex,
        fontSize: "11px",
        fontStyle: "bold"
      });
      this.rosterLevelTexts.set(hero.id, levelText);

      const xpText = this.add.text(xpBarX, xpBandY - 8, this.getHeroXpLabel(hero.id), {
        ...mutedLabelStyle,
        align: "center",
        color: V2Color.text.primary.hex,
        fixedWidth: xpBarWidth,
        fontSize: "11px",
        fontStyle: "bold"
      });
      this.rosterXpTexts.set(hero.id, xpText);

      this.add
        .rectangle(cardX + cardWidth / 2, nameY + nameStripHeight / 2, portraitSize + 8, nameStripHeight, 0x05080c, 0.58)
        .setStrokeStyle(1, heroAccent.value, 0.24);
      this.add.text(cardX + 8, nameY + 5, hero.codename, {
        ...labelStyle,
        align: "center",
        fixedWidth: cardWidth - 16,
        fontSize: "20px",
        fontStyle: "bold"
      });
      this.updateRosterXpText(hero.id);

      card.on("pointerover", () => {
        card.setFillStyle(V2Color.surface.cardHover.value);
      });

      card.on("pointerout", () => {
        card.setFillStyle(V2PanelStyle.card.fill);
      });

      card.on("pointerup", () => {
        if (this.rosterDragSuppressClick) {
          this.rosterDragSuppressClick = false;
          return;
        }

        this.openHeroDetail(hero);
      });

      card.on("dragstart", (pointer: Phaser.Input.Pointer) => {
        if (
          this.gameMode !== "Inspection" ||
          !this.inspectionPanel ||
          !this.isHeroAssignable(hero.id) ||
          this.assignedHeroIds.has(hero.id)
        ) {
          return;
        }

        this.rosterDragSuppressClick = true;
        this.rosterDragGhost?.destroy();
        this.rosterDragGhost = this.createRosterDragGhost(hero, pointer.worldX, pointer.worldY);
        this.updateInspectionHeroCardAlpha(hero.id);
      });

      card.on("drag", (pointer: Phaser.Input.Pointer) => {
        this.rosterDragGhost?.setPosition(pointer.worldX, pointer.worldY);
      });

      card.on("dragend", (pointer: Phaser.Input.Pointer) => {
        if (!this.rosterDragGhost) {
          return;
        }

        const targetSlot = this.inspectionAssignmentSlots.find(
          (slot) => !slot.assignedHeroId && Phaser.Geom.Rectangle.Contains(slot.bounds, pointer.worldX, pointer.worldY)
        );

        if (targetSlot && this.isHeroAssignable(hero.id) && !this.assignedHeroIds.has(hero.id)) {
          this.assignHeroToSlot(hero, targetSlot);
        }

        this.rosterDragGhost.destroy();
        this.rosterDragGhost = undefined;
        this.updateInspectionHeroCardAlpha(hero.id);
      });
    });
  }

  private createRosterDragGhost(hero: RuntimeHero, x: number, y: number): Phaser.GameObjects.Container {
    const heroAccent = V2Color.heroAccent[getHeroAssetKey(hero.id)];
    const ghost = this.add.container(x, y).setDepth(1300).setAlpha(0.96);

    ghost.add(
      this.add
        .rectangle(0, 0, 136, 58, V2Color.surface.control.value, 1)
        .setOrigin(0.5)
        .setStrokeStyle(2, heroAccent.value, 0.95)
    );
    ghost.add(
      this.add
        .image(-42, 0, getHeroPortraitTextureKey(hero.id, this.getHeroPortraitVariant(hero.id)))
        .setDisplaySize(46, 46)
    );
    ghost.add(
      this.add.text(-12, -12, hero.codename, {
        ...labelStyle,
        fixedWidth: 76,
        fontSize: "13px",
        fontStyle: "bold",
        maxLines: 1
      })
    );
    ghost.add(
      this.add.text(-12, 8, "ASSIGN", {
        ...mutedLabelStyle,
        color: V2Color.status.pending.hex,
        fontSize: "10px",
        fontStyle: "bold"
      })
    );

    return ghost;
  }

  private openHeroDetail(hero: RuntimeHero): void {
    this.detailPanel?.destroy();
    const heroState = this.getHeroState(hero.id);
    const injuryCount = getHeroInjuryCount(this.heroInjuries, hero.id);
    const currentSkills = this.getHeroSkillSet(hero.id);
    const effectiveSkills = getEffectiveSkillSet(currentSkills, injuryCount);
    const displayState = this.getRosterDisplayStateLabel(hero.id, heroState);
    const statusColor = this.getRosterStatusColor(displayState);
    const heroAccent = V2Color.heroAccent[getHeroAssetKey(hero.id)];

    const { width, height } = getLogicalGameSize();
    const panelWidth = 1040;
    const panelHeight = 610;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);

    panel.add(
      this.add
        .rectangle(0, 0, width, height, 0x05080c, 0.66)
        .setOrigin(0)
        .setInteractive()
    );

    panel.add(drawV2Panel(this, panelX, panelY, panelWidth, panelHeight, "panel"));
    panel.add(
      this.add
        .rectangle(panelX + 14, panelY + 14, panelWidth - 28, 48, 0x0c1925, 0.96)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.subtle.value, 0.9)
    );

    panel.add(
      this.add.text(panelX + 34, panelY + 24, "PERSONNEL DOSSIER", {
        ...mutedLabelStyle,
        fontSize: "13px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 34, panelY + 42, hero.codename.toUpperCase(), {
        ...labelStyle,
        color: heroAccent.hex,
        fontSize: "30px",
        fontStyle: "bold"
      })
    );

    panel.add(
      this.add.text(panelX + 330, panelY + 47, `LV ${getHeroLevel(this.heroLevels, hero.id)}  /  ${this.getHeroXpLabel(hero.id)}`, {
        ...mutedLabelStyle,
        fontSize: "15px",
        fontStyle: "bold"
      })
    );

    const statusBadgeX = panelX + panelWidth - 320;
    const statusBadgeY = panelY + 26;

    panel.add(this.add.rectangle(statusBadgeX, statusBadgeY, 150, 26, statusColor, 1).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.32));
    panel.add(
      this.add.text(statusBadgeX + 75, statusBadgeY + 13, displayState.toUpperCase(), {
        ...labelStyle,
        align: "center",
        color: this.getRosterStatusTextColor(displayState, V2Color.text.primary.hex),
        fontSize: "14px",
        fontStyle: "bold"
      })
        .setOrigin(0.5)
    );

    const closeButton = this.add
      .text(panelX + panelWidth - 52, panelY + 39, "CLOSE", {
        ...mutedLabelStyle,
        backgroundColor: V2Color.surface.control.hex,
        fontSize: "13px",
        fontStyle: "bold",
        padding: {
          x: 10,
          y: 5
        }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    closeButton.on("pointerdown", () => {
      this.closeHeroDetail();
    });
    panel.add(closeButton);

    const bioX = panelX + 34;
    const bioY = panelY + 86;
    const bioWidth = 340;
    const bioHeight = 524;

    panel.add(
      this.add
        .rectangle(bioX, bioY, bioWidth, bioHeight, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(2, heroAccent.value, 0.92)
    );
    const bioMask = this.add
      .graphics()
      .fillStyle(0xffffff, 1)
      .fillRect(bioX + 8, bioY + 8, bioWidth - 16, bioHeight - 16)
      .setVisible(false);
    const bioImage = this.add
      .image(bioX + bioWidth / 2, bioY + bioHeight / 2, getHeroBioTextureKey(hero.id))
      .setDisplaySize(390, 520)
      .setMask(bioMask.createGeometryMask());

    panel.add(bioMask);
    panel.add(bioImage);

    const skillsX = panelX + 398;
    const infoX = panelX + 728;
    const sectionY = panelY + 86;
    const sectionHeight = 524;

    panel.add(
      this.add
        .rectangle(skillsX, sectionY, 300, sectionHeight, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
    );
    panel.add(
      this.add.text(skillsX + 18, sectionY + 18, "SKILL PROFILE", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    this.addHeroSkillRadar(panel, skillsX + 150, sectionY + 268, 116, effectiveSkills, currentSkills, heroAccent.value, injuryCount > 0);

    panel.add(
      this.add
        .rectangle(infoX, sectionY, 302, sectionHeight, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
    );
    panel.add(
      this.add.text(infoX + 18, sectionY + 18, "HR SUMMARY", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(infoX + 18, sectionY + 62, "PASSIVE TAG BONUS", {
        ...labelStyle,
        color: heroAccent.hex,
        fontSize: "14px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(infoX + 18, sectionY + 86, hero.passive.tags.join(", "), {
        ...mutedLabelStyle,
        fontSize: "17px",
        lineSpacing: 4,
        wordWrap: {
          width: 260
        }
      })
    );
    panel.add(
      this.add.text(infoX + 18, sectionY + 164, "MEDICAL STATUS", {
        ...labelStyle,
        color: heroAccent.hex,
        fontSize: "14px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(infoX + 18, sectionY + 188, this.formatInjuryCount(injuryCount), {
        ...mutedLabelStyle,
        fontSize: "17px",
        wordWrap: {
          width: 260
        }
      })
    );
    panel.add(
      this.add.text(infoX + 18, sectionY + 252, "BOND RECORDS", {
        ...labelStyle,
        color: heroAccent.hex,
        fontSize: "14px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(infoX + 18, sectionY + 276, this.getHeroBondSummary(hero.id), {
        ...mutedLabelStyle,
        fontSize: "16px",
        lineSpacing: 5,
        wordWrap: {
          width: 260
        }
      })
    );
    this.detailPanel = panel.setDepth(1000);
  }

  private addHeroSkillRadar(
    panel: Phaser.GameObjects.Container,
    centerX: number,
    centerY: number,
    radius: number,
    effectiveSkills: SkillSet,
    baseSkills: SkillSet,
    accent: number,
    showBaseOverlay: boolean
  ): void {
    const graphics = this.add.graphics();
    panel.add(graphics);

    const getPoint = (index: number, skillValue: number): Phaser.Math.Vector2 => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / SKILLS.length;
      const value = Math.max(0, Math.min(10, skillValue)) / 10;

      return new Phaser.Math.Vector2(centerX + Math.cos(angle) * radius * value, centerY + Math.sin(angle) * radius * value);
    };

    const drawPolygon = (points: Phaser.Math.Vector2[]): void => {
      if (points.length === 0) {
        return;
      }

      graphics.beginPath();
      graphics.moveTo(points[0].x, points[0].y);
      points.slice(1).forEach((point) => graphics.lineTo(point.x, point.y));
      graphics.closePath();
    };

    graphics.lineStyle(1, V2Color.border.subtle.value, 0.72);
    [0.25, 0.5, 0.75, 1].forEach((ring) => {
      const points = SKILLS.map((_skill, index) => getPoint(index, ring * 10));
      drawPolygon(points);
      graphics.strokePath();
    });

    SKILLS.forEach((_skill, index) => {
      const outerPoint = getPoint(index, 10);

      graphics.lineStyle(1, V2Color.border.subtle.value, 0.48);
      graphics.beginPath();
      graphics.moveTo(centerX, centerY);
      graphics.lineTo(outerPoint.x, outerPoint.y);
      graphics.strokePath();
    });

    if (showBaseOverlay) {
      const basePoints = SKILLS.map((skill, index) => getPoint(index, baseSkills[skill]));

      graphics.lineStyle(1, V2Color.text.muted.value, 0.42);
      drawPolygon(basePoints);
      graphics.strokePath();
    }

    const effectivePoints = SKILLS.map((skill, index) => getPoint(index, effectiveSkills[skill]));

    graphics.fillStyle(accent, 0.2);
    graphics.lineStyle(3, accent, 0.98);
    drawPolygon(effectivePoints);
    graphics.fillPath();
    graphics.strokePath();

    SKILLS.forEach((skill, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / SKILLS.length;
      const point = effectivePoints[index];
      const labelX = centerX + Math.cos(angle) * (radius + 30);
      const labelY = centerY + Math.sin(angle) * (radius + 28);
      const labelOriginX = Math.cos(angle) > 0.35 ? 1 : Math.cos(angle) < -0.35 ? 0 : 0.5;
      const skillValue = effectiveSkills[skill];

      graphics.fillStyle(V2Color.background.scrim.value, 0.92);
      graphics.fillCircle(point.x, point.y, 10);
      graphics.lineStyle(1, skillValue < baseSkills[skill] ? V2Color.status.warning.value : accent, 0.95);
      graphics.strokeCircle(point.x, point.y, 10);
      panel.add(
        this.add
          .text(labelX, labelY, this.formatSkill(skill).toUpperCase(), {
            ...mutedLabelStyle,
            align: "center",
            fontSize: "11px",
            fontStyle: "bold"
          })
          .setOrigin(labelOriginX, 0.5)
      );
      panel.add(
        this.add
          .text(point.x, point.y, String(skillValue), {
            ...labelStyle,
            align: "center",
            fontSize: "12px",
            fontStyle: "bold"
          })
          .setOrigin(0.5)
      );
    });
  }

  private closeHeroDetail(): void {
    this.detailPanel?.destroy();
    this.detailPanel = undefined;
  }

  private openEndOfShiftSummary(): void {
    this.shiftEnded = true;
    this.gameMode = "Inspection";
    this.statusText?.setText("SHIFT COMPLETE");
    this.closeHeroDetail();
    this.resultPanel?.destroy();
    this.resultPanel = undefined;
    this.inspectionPanel?.destroy();
    this.inspectionPanel = undefined;
    this.inspectedEventId = undefined;
    this.assignedHeroIds.clear();
    this.saveProgressionProfile();
    this.openEndOfShiftSummaryPanel();
  }

  private openEndOfShiftSummaryPanel(): void {
    this.endShiftSummaryPanel?.destroy();

    const heroes = getRuntimeHeroes();
    const pendingLevelUps = getEligibleLevelUps(
      heroes.map((hero) => hero.id),
      this.heroXp,
      this.heroLevels
    ).reduce((total, eligibility) => total + eligibility.pendingLevelUps, 0);
    const { width, height } = getLogicalGameSize();
    const panelWidth = 900;
    const panelHeight = 540;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);
    const shiftGrade = calculateShiftGrade(this.shiftMetrics);
    const gradeKey = shiftGrade.grade.toLowerCase() as GradeKey;

    panel.add(
      this.add
        .rectangle(0, 0, width, height, V2Color.background.scrim.value, 0.72)
        .setOrigin(0)
        .setInteractive()
    );
    panel.add(drawV2Panel(this, panelX, panelY, panelWidth, panelHeight, "panel"));
    panel.add(
      this.add
        .rectangle(panelX + 18, panelY + 18, panelWidth - 36, 92, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.accent.value, 0.92)
    );
    panel.add(
      this.add.text(panelX + 40, panelY + 36, "SHIFT REPORT", {
        ...mutedLabelStyle,
        color: V2Color.text.dim.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 40, panelY + 56, "END OF WATCH SUMMARY", {
        ...labelStyle,
        fontSize: "28px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add
        .rectangle(panelX + panelWidth - 274, panelY + 28, 234, 72, V2Color.background.scrim.value, 0.86)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.heroAccent.daystar.value, 0.86)
    );
    panel.add(
      this.add.text(panelX + panelWidth - 256, panelY + 42, "SHIFT GRADE", {
        ...mutedLabelStyle,
        color: V2Color.text.dim.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + panelWidth - 256, panelY + 64, `SCORE ${shiftGrade.score}`, {
        ...labelStyle,
        color: V2Color.heroAccent.daystar.hex,
        fontSize: "18px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add
        .image(panelX + panelWidth - 82, panelY + 64, getGradeBadgeTextureKey(gradeKey))
        .setDisplaySize(68, 68)
    );

    const missionCards = [
      ["SUCCESSES", this.shiftMetrics.successes, V2Color.status.success.hex],
      ["FAILURES", this.shiftMetrics.failures, V2Color.status.danger.hex],
      ["MISSES", this.shiftMetrics.misses, V2Color.status.warning.hex]
    ] as const;

    missionCards.forEach(([label, value, valueColor], index) => {
      this.addPostShiftMetricCard(
        panel,
        panelX + 40 + index * 274,
        panelY + 140,
        242,
        108,
        label,
        String(value),
        valueColor
      );
    });

    this.addPostShiftMetricCard(panel, panelX + 40, panelY + 278, 242, 96, "XP GAINED", String(this.shiftMetrics.xpGained));
    this.addPostShiftMetricCard(
      panel,
      panelX + 314,
      panelY + 278,
      242,
      96,
      "BOND PROGRESS",
      String(this.shiftMetrics.bondProgressGained),
      V2Color.border.accent.hex
    );
    this.addPostShiftMetricCard(
      panel,
      panelX + 588,
      panelY + 278,
      242,
      96,
      "TOTAL INJURIES",
      String(this.shiftMetrics.totalInjuries),
      this.shiftMetrics.totalInjuries > 0 ? V2Color.status.warning.hex : V2Color.text.primary.hex
    );
    this.addPostShiftMetricCard(
      panel,
      panelX + 40,
      panelY + 402,
      516,
      74,
      "PENDING LEVEL-UPS",
      String(pendingLevelUps),
      pendingLevelUps > 0 ? V2Color.heroAccent.daystar.hex : V2Color.text.primary.hex
    );

    const buttonLabel = pendingLevelUps > 0 ? "CONTINUE TO LEVEL UP" : "START NEXT SHIFT";
    const button = this.add
      .text(panelX + panelWidth - 164, panelY + panelHeight - 70, buttonLabel, {
        ...labelStyle,
        align: "center",
        backgroundColor: V2Color.surface.control.hex,
        fixedWidth: 250,
        fontSize: "16px",
        fontStyle: "bold",
        padding: {
          x: 16,
          y: 12
        }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    button.on("pointerdown", () => {
      this.endShiftSummaryPanel?.destroy();
      this.endShiftSummaryPanel = undefined;

      if (pendingLevelUps > 0) {
        this.openLevelUpFlow();
      } else {
        this.startNextShift();
      }
    });
    panel.add(button);

    this.endShiftSummaryPanel = panel.setDepth(1300);
  }

  private addPostShiftMetricCard(
    panel: Phaser.GameObjects.Container,
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    value: string,
    valueColor = V2Color.text.primary.hex
  ): void {
    panel.add(
      this.add
        .rectangle(x, y, width, height, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.78)
    );
    panel.add(
      this.add.rectangle(x, y, 4, height, V2Color.border.accent.value, 0.84).setOrigin(0)
    );
    panel.add(
      this.add.text(x + 18, y + 16, label, {
        ...mutedLabelStyle,
        color: V2Color.text.dim.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(x + 18, y + 40, value, {
        ...labelStyle,
        color: valueColor,
        fontSize: height > 80 ? "34px" : "26px",
        fontStyle: "bold"
      })
    );
  }

  private openLevelUpFlow(): void {
    this.shiftEnded = true;
    this.gameMode = "Inspection";
    this.statusText?.setText("LEVEL UP");
    this.endShiftSummaryPanel?.destroy();
    this.endShiftSummaryPanel = undefined;
    this.openLevelUpPanel();
  }

  private openLevelUpPanel(): void {
    this.levelUpPanel?.destroy();

    const heroes = getRuntimeHeroes();
    const eligibleLevelUps = getEligibleLevelUps(
      heroes.map((hero) => hero.id),
      this.heroXp,
      this.heroLevels
    );
    const activeLevelUp = eligibleLevelUps[0];
    const activeHero = heroes.find((hero) => hero.id === activeLevelUp?.heroId);

    const { width, height } = getLogicalGameSize();
    const panelWidth = 1000;
    const panelHeight = 620;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);

    panel.add(
      this.add
        .rectangle(0, 0, width, height, V2Color.background.scrim.value, 0.72)
        .setOrigin(0)
        .setInteractive()
    );
    panel.add(drawV2Panel(this, panelX, panelY, panelWidth, panelHeight, "panel"));
    panel.add(
      this.add
        .rectangle(panelX + 18, panelY + 18, panelWidth - 36, 86, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.accent.value, 0.92)
    );
    panel.add(
      this.add.text(panelX + 40, panelY + 34, "PROGRESSION DOSSIER", {
        ...mutedLabelStyle,
        color: V2Color.text.dim.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 40, panelY + 54, "LEVEL-UP REVIEW", {
        ...labelStyle,
        fontSize: "28px",
        fontStyle: "bold"
      })
    );
    if (!activeLevelUp || !activeHero) {
      panel.add(
        this.add
          .rectangle(panelX + 40, panelY + 136, panelWidth - 80, 220, V2Color.surface.card.value, 1)
          .setOrigin(0)
          .setStrokeStyle(1, V2Color.border.standard.value, 0.78)
      );
      panel.add(
        this.add.text(panelX + 72, panelY + 196, "NO LEVEL-UPS AVAILABLE", {
          ...labelStyle,
          color: V2Color.border.active.hex,
          fontSize: "24px",
          fontStyle: "bold"
        })
      );
      panel.add(
        this.add.text(panelX + 72, panelY + 238, "All eligible advancement choices have been resolved for this shift.", {
          ...mutedLabelStyle,
          fontSize: "18px",
          wordWrap: {
            width: panelWidth - 144
          }
        })
      );
      panel.add(this.createLevelUpDoneButton(panelX + panelWidth - 148, panelY + panelHeight - 62));
      this.levelUpPanel = panel.setDepth(1300);
      return;
    }

    const currentSkills = this.getHeroSkillSet(activeHero.id);
    const heroAccent = V2Color.heroAccent[getHeroAssetKey(activeHero.id)];
    const artX = panelX + 40;
    const artY = panelY + 134;
    const artWidth = 360;
    const artHeight = 468;
    const skillPanelX = panelX + 430;
    const skillPanelY = artY;
    const skillPanelWidth = 530;
    const skillPanelHeight = artHeight;

    panel.add(
      this.add
        .rectangle(artX, artY, artWidth, artHeight, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, heroAccent.value, 0.88)
    );
    const levelUpMask = this.add
      .graphics()
      .fillStyle(0xffffff, 1)
      .fillRect(artX + 8, artY + 8, artWidth - 16, artHeight - 16)
      .setVisible(false);
    const levelUpTextureKey = getHeroLevelUpTextureKey(activeHero.id);
    const levelUpSource = this.textures.get(levelUpTextureKey).getSourceImage() as { width: number; height: number };
    const levelUpScale = Math.min((artWidth - 16) / levelUpSource.width, (artHeight - 16) / levelUpSource.height);
    const levelUpImage = this.add
      .image(artX + artWidth / 2, artY + artHeight / 2, levelUpTextureKey)
      .setScale(levelUpScale)
      .setMask(levelUpMask.createGeometryMask());

    panel.add(levelUpMask);
    panel.add(levelUpImage);
    panel.add(this.add.rectangle(artX + 8, artY + 8, artWidth - 16, 42, V2Color.background.scrim.value, 0.7).setOrigin(0));
    panel.add(
      this.add.text(artX + 22, artY + 20, "ADVANCEMENT READY", {
        ...mutedLabelStyle,
        color: heroAccent.hex,
        fontSize: "12px",
        fontStyle: "bold"
      })
    );
    panel.add(this.add.rectangle(artX + 8, artY + artHeight - 72, artWidth - 16, 64, V2Color.background.scrim.value, 0.78).setOrigin(0));
    panel.add(
      this.add.text(artX + 22, artY + artHeight - 60, activeHero.codename.toUpperCase(), {
        ...labelStyle,
        color: heroAccent.hex,
        fontSize: "24px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(
        artX + 22,
        artY + artHeight - 30,
        `LEVEL ${activeLevelUp.currentLevel} -> ${activeLevelUp.currentLevel + 1}`,
        {
          ...labelStyle,
          fontSize: "17px",
          fontStyle: "bold"
        }
      )
    );
    panel.add(
      this.add.text(artX + artWidth - 140, artY + artHeight - 30, `CHOICES ${activeLevelUp.pendingLevelUps}`, {
        ...mutedLabelStyle,
        align: "right",
        color: heroAccent.hex,
        fontSize: "13px",
        fontStyle: "bold",
        fixedWidth: 118
      })
    );
    panel.add(
      this.add
        .rectangle(skillPanelX, skillPanelY, skillPanelWidth, skillPanelHeight, V2Color.surface.card.value, 1)
        .setOrigin(0)
        .setStrokeStyle(1, V2Color.border.standard.value, 0.78)
    );
    panel.add(
      this.add.text(skillPanelX + 24, skillPanelY + 24, "SKILL AUTHORIZATION", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(skillPanelX + 24, skillPanelY + 50, "Choose one skill increase. Skills at 10 are locked.", {
        ...mutedLabelStyle,
        fontSize: "14px",
        wordWrap: {
          width: skillPanelWidth - 48
        }
      })
    );

    SKILLS.forEach((skill, index) => {
      const canIncrease = canIncreaseSkill(currentSkills, skill);
      const buttonY = skillPanelY + 92 + index * 58;
      const button = this.add
        .text(
          skillPanelX + 24,
          buttonY,
          `${this.formatSkill(skill).toUpperCase()}   ${currentSkills[skill]} -> ${canIncrease ? currentSkills[skill] + 1 : "CAP"}`,
          {
            ...mutedLabelStyle,
            align: "left",
            backgroundColor: canIncrease ? V2Color.surface.control.hex : V2Color.surface.controlDisabled.hex,
            color: canIncrease ? V2Color.text.primary.hex : V2Color.text.dim.hex,
            fixedWidth: skillPanelWidth - 48,
            fontSize: "16px",
            fontStyle: "bold",
            padding: {
              x: 14,
              y: 8
            }
          }
        )
        .setOrigin(0);

      if (canIncrease) {
        button.setInteractive({ useHandCursor: true });
        button.on("pointerdown", () => {
          this.applySelectedLevelUp(activeHero.id, skill);
        });
      }

      panel.add(button);
    });

    this.levelUpPanel = panel.setDepth(1300);
  }

  private createLevelUpDoneButton(x: number, y: number): Phaser.GameObjects.Text {
    const doneButton = this.add
      .text(x, y, "START NEXT SHIFT", {
        ...labelStyle,
        align: "center",
        backgroundColor: V2Color.surface.control.hex,
        fixedWidth: 216,
        fontSize: "16px",
        fontStyle: "bold",
        padding: {
          x: 16,
          y: 12
        }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    doneButton.on("pointerdown", () => {
      this.startNextShift();
    });

    return doneButton;
  }

  private applySelectedLevelUp(heroId: string, skill: Skill): void {
    const result = applyHeroLevelUp(this.heroLevels, this.heroSkillSets, this.heroXp, heroId, skill);

    if (!result.ok) {
      console.warn(result.reason);
      return;
    }

    this.heroLevels = result.heroLevels;
    this.heroSkillSets = result.heroSkillSets;
    this.updateRosterXpText(heroId);
    this.saveProgressionProfile();
    this.openLevelUpPanel();
  }

  private loadProgressionProfile(heroes: readonly RuntimeHero[]): void {
    const profile = loadPlayerProfile(getBrowserProfileStorage(), heroes);
    const progression = profileToRuntimeProgression(profile, heroes);

    this.heroXp = progression.heroXp;
    this.heroLevels = progression.heroLevels;
    this.heroSkillSets = progression.heroSkillSets;
    this.bondStates = progression.bondStates;
  }

  private saveProgressionProfile(): void {
    const heroes = getRuntimeHeroes();
    const profile = runtimeProgressionToProfile(
      heroes,
      this.heroXp,
      this.heroLevels,
      this.heroSkillSets,
      this.bondStates
    );

    savePlayerProfile(getBrowserProfileStorage(), profile);
  }

  private startNextShift(): void {
    this.levelUpPanel?.destroy();
    this.levelUpPanel = undefined;
    this.endShiftSummaryPanel?.destroy();
    this.endShiftSummaryPanel = undefined;
    this.scene.restart();
  }

  private formatSkill(skill: string): string {
    return skill.charAt(0).toUpperCase() + skill.slice(1);
  }

  private formatLabel(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  private clearPendingAssignments(): void {
    for (const heroId of this.assignedHeroIds) {
      const heroState = this.getHeroState(heroId);

      this.updateRosterStateText(heroId, heroState, this.getHeroStateColor(heroState));
    }

    this.assignedHeroIds.clear();
    this.updateInspectionTeamRadar();
    for (const card of this.rosterCards.values()) {
      card.setAlpha(1);
    }
  }

  private updateRosterStateText(heroId: string, label: string, color: string): void {
    const displayLabel = this.getRosterDisplayStateLabel(heroId, label);
    const statusColor = this.getRosterStatusColor(displayLabel);

    this.rosterStateTexts.get(heroId)?.setText(displayLabel.toUpperCase()).setColor(this.getRosterStatusTextColor(displayLabel, color));
    this.rosterStateBadgeFills.get(heroId)?.setFillStyle(statusColor, 1).setStrokeStyle(1, V2Color.text.primary.value, 0.28);
    this.updateRosterPortrait(heroId);
  }

  private updateRosterXpText(heroId: string): void {
    this.rosterLevelTexts.get(heroId)?.setText(`LV ${getHeroLevel(this.heroLevels, heroId)}`);
    this.rosterXpTexts.get(heroId)?.setText(this.getHeroXpLabel(heroId));

    const progress = calculateXpProgressToNextLevel(
      getHeroXp(this.heroXp, heroId),
      getHeroLevel(this.heroLevels, heroId)
    );
    const xpBarWidth = this.rosterXpBarWidths.get(heroId) ?? 58;

    this.rosterXpBarFills.get(heroId)?.setSize(Math.max(2, xpBarWidth * progress), 8);
  }

  private getHeroXpLabel(heroId: string): string {
    return `XP ${getHeroXp(this.heroXp, heroId)}`;
  }

  private updateRosterPortrait(heroId: string): void {
    this.rosterPortraitImages.get(heroId)?.setTexture(getHeroPortraitTextureKey(heroId, this.getHeroPortraitVariant(heroId)));
  }

  private getHeroPortraitVariant(heroId: string): HeroPortraitVariant {
    const state = this.getHeroState(heroId);
    const injuryCount = getHeroInjuryCount(this.heroInjuries, heroId);

    if (state === "Down" || injuryCount >= 2) {
      return "down";
    }

    if (state === "Injured" || injuryCount === 1) {
      return "injured";
    }

    return "ready";
  }

  private getRosterDisplayStateLabel(heroId: string, label: string): string {
    const injuryCount = getHeroInjuryCount(this.heroInjuries, heroId);

    if (label === "Pending") {
      return label;
    }

    if (label === "Ready" && injuryCount === 1) {
      return "Injured";
    }

    if (injuryCount >= 2) {
      return "Down";
    }

    return label;
  }

  private getRosterStatusColor(label: string): number {
    if (label === "Down") {
      return V2Color.status.danger.value;
    }

    if (label === "Resting") {
      return V2Color.status.resting.value;
    }

    if (label === "Ready" || label === "Injured") {
      return V2Color.status.ready.value;
    }

    if (label === "Pending") {
      return V2Color.status.pending.value;
    }

    if (label === "Resolving") {
      return V2Color.status.pending.value;
    }

    return V2Color.status.mission.value;
  }

  private getRosterStatusTextColor(label: string, fallbackColor: string): string {
    if (label === "Down" || label === "Resting") {
      return V2Color.text.primary.hex;
    }

    if (label === "Ready" || label === "Injured" || label === "Pending" || label === "Resolving") {
      return V2Color.text.inverse.hex;
    }

    if (label === "Traveling" || label === "Returning") {
      return V2Color.text.primary.hex;
    }

    return fallbackColor;
  }

  private getHeroBondSummary(heroId: string): string {
    const heroNames = new Map(getRuntimeHeroes().map((hero) => [hero.id, hero.codename]));
    const bondLines = this.bondStates
      .filter((bond) => bond.heroAId === heroId || bond.heroBId === heroId)
      .map((bond) => {
        const otherHeroId = bond.heroAId === heroId ? bond.heroBId : bond.heroAId;
        const otherHeroName = heroNames.get(otherHeroId) ?? otherHeroId;

        return `${otherHeroName}: L${bond.level} (${bond.points})`;
      });

    return `Bonds:\n${bondLines.join("\n")}`;
  }

  private updateInspectionHeroCardAlpha(heroId: string): void {
    const isAssigned = this.assignedHeroIds.has(heroId);
    const isAssignable = this.isHeroAssignable(heroId);
    const card = this.rosterCards.get(heroId);

    card?.setAlpha(isAssigned ? 0.72 : isAssignable ? 1 : 0.5);
  }

  private updateDispatchButtonState(): void {
    const isEnabled = this.assignedHeroIds.size > 0;
    const dispatchButton = this.inspectionDispatchButton;

    dispatchButton
      ?.setColor(isEnabled ? V2Color.text.primary.hex : V2Color.border.standard.hex)
      .setAlpha(isEnabled ? 1 : 0.55)
      .setBackgroundColor(isEnabled ? V2Color.status.success.hex : V2Color.surface.controlDisabled.hex);

    if (isEnabled) {
      dispatchButton?.setInteractive({ useHandCursor: true });
    } else {
      dispatchButton?.disableInteractive();
    }
  }

  private updateTravelTimers(deltaSeconds: number): void {
    const previousPhaseByEventId = new Map(
      this.travelMissions.map((mission) => [mission.eventId, mission.phase])
    );

    this.travelMissions = updateTravelMissions(this.travelMissions, deltaSeconds, this.gameMode);

    for (const mission of this.travelMissions) {
      const previousPhase = previousPhaseByEventId.get(mission.eventId);

      if (mission.phase === "Resolving" && previousPhase === "Traveling") {
        for (const heroId of mission.heroIds) {
          this.applyHeroStateTransition(heroId, "Resolving");
        }
      }

      if (
        mission.phase === "OutcomeReady" &&
        previousPhase === "Resolving" &&
        !this.outcomeReadyEventIds.has(mission.eventId)
      ) {
        this.outcomeReadyEventIds.add(mission.eventId);
      }

      if (mission.phase === "Returning" && previousPhase === "OutcomeReady") {
        for (const heroId of mission.heroIds) {
          if (this.getHeroState(heroId) !== "Down") {
            this.applyHeroStateTransition(heroId, "Returning");
          }
        }
      }

      if (mission.phase === "Resting" && previousPhase === "Returning") {
        for (const heroId of mission.heroIds) {
          if (this.getHeroState(heroId) !== "Down") {
            this.applyHeroStateTransition(heroId, "Resting");
          }
        }
      }

      if (mission.phase === "Complete" && previousPhase === "Resting") {
        for (const heroId of mission.heroIds) {
          if (this.getHeroState(heroId) !== "Down") {
            this.applyHeroStateTransition(heroId, "Ready");
          }
        }
      }
    }

    this.travelMissions = this.travelMissions.filter((mission) => mission.phase !== "Complete");
    this.updateMissionStatusText();
  }

  private updateMissionStatusText(): void {
    const travelingCount = this.travelMissions.filter((mission) => mission.phase === "Traveling").length;
    const resolvingCount = this.travelMissions.filter((mission) => mission.phase === "Resolving").length;
    const pendingCount = this.travelMissions.filter((mission) => mission.phase === "OutcomeReady").length;
    const returningCount = this.travelMissions.filter((mission) => mission.phase === "Returning").length;
    const restingCount = this.travelMissions.filter((mission) => mission.phase === "Resting").length;

    this.missionStatusText?.setText(
      `Missions  Traveling ${travelingCount}   Resolving ${resolvingCount}   Pending ${pendingCount}   Returning ${returningCount}   Resting ${restingCount}`
    );
  }

  private updateShiftMetricsText(): void {
    this.shiftMetricsText?.setText(this.getShiftMetricsLabel());
  }

  private getShiftMetricsLabel(): string {
    return `Shift  Success ${this.shiftMetrics.successes}   Fail ${this.shiftMetrics.failures}   Miss ${this.shiftMetrics.misses}   XP ${this.shiftMetrics.xpGained}   Bond ${this.shiftMetrics.bondProgressGained}   Inj ${this.shiftMetrics.totalInjuries}`;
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
    return this.heroStates.get(heroId) ?? "Ready";
  }

  private getHeroSkillSet(heroId: string): SkillSet {
    const currentSkills = this.heroSkillSets.get(heroId);

    if (currentSkills) {
      return currentSkills;
    }

    return getRuntimeHeroes().find((hero) => hero.id === heroId)?.skills ?? {
      combat: 1,
      intellect: 1,
      vigor: 1,
      charm: 1,
      mobility: 1
    };
  }

  private formatInjuryCount(injuryCount: InjuryCount): string {
    if (injuryCount === 0) {
      return "None";
    }

    return injuryCount === 1 ? "Injured (-1 all skills)" : "Down";
  }

  private applyHeroStateTransition(heroId: string, nextState: HeroState): boolean {
    const result = transitionHeroState(this.getHeroState(heroId), nextState);

    if (!result.ok) {
      console.warn(result.reason);
      return false;
    }

    this.heroStates.set(heroId, result.state);
    this.updateRosterStateText(heroId, result.state, this.getHeroStateColor(result.state));
    return true;
  }

  private getEventRenderSignature(): string {
    const activeSignature = (this.eventSpawnState?.activeEvents ?? [])
      .map((event) => `${event.id}:${event.visualSlot}`)
      .join("|");
    const missionSignature = this.travelMissions
      .map((mission) => `${mission.eventId}:${mission.visualSlot}:${mission.phase}`)
      .join("|");

    return `${activeSignature}::${missionSignature}`;
  }

  private updateEventMarkerTimers(): void {
    for (const event of this.eventSpawnState?.activeEvents ?? []) {
      const gauge = this.eventTimerGauges.get(event.id);

      if (gauge) {
        this.drawEventCountdownGauge(gauge, event.expirationTimerRemaining);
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
    for (const mission of this.travelMissions) {
      const gauge = this.missionTimerGauges.get(mission.eventId);

      if (gauge) {
        this.drawMissionCountdownGauge(gauge, mission, this.getMissionMarkerColor(mission.phase));
      }
    }
  }

  private getReservedMissionVisualSlots(): number[] {
    return this.travelMissions.map((mission) => mission.visualSlot);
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
    const layout = this.getGameplayLayout();

    this.renderEventMarkers(layout.mapX, layout.mapY, layout.mapWidth, layout.mapHeight);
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
