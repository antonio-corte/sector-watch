import Phaser from "phaser";

import { getRuntimeHeroes } from "../content/heroRepository";
import { getRuntimeScenarios } from "../content/scenarioRepository";
import {
  awardSharedMissionBondProgress
} from "../systems/bondProgression";
import {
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
  createTravelMission,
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

const labelStyle: Phaser.Types.GameObjects.Text.TextStyle = {
  color: "#f2f4f8",
  fontFamily: "Arial, sans-serif"
};

const mutedLabelStyle: Phaser.Types.GameObjects.Text.TextStyle = {
  ...labelStyle,
  color: "#9fb3c8"
};

type AssignmentSlotView = {
  assignedHeroId?: string;
  bounds: Phaser.Geom.Rectangle;
  emptyText: Phaser.GameObjects.Text;
  removeButton: Phaser.GameObjects.Text;
};

export class GameplayScene extends Phaser.Scene {
  private assignedHeroIds = new Set<string>();
  private bondStates: BondState[] = [];
  private detailPanel?: Phaser.GameObjects.Container;
  private eventMarkers?: Phaser.GameObjects.Container;
  private eventTimerTexts = new Map<string, Phaser.GameObjects.Text>();
  private eventSpawnState?: EventSpawnState;
  private endShiftSummaryPanel?: Phaser.GameObjects.Container;
  private inspectedEventId?: string;
  private inspectionDispatchButton?: Phaser.GameObjects.Text;
  private inspectionHeroCards = new Map<string, Phaser.GameObjects.Container>();
  private inspectionPanel?: Phaser.GameObjects.Container;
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
  private missionTimerTexts = new Map<string, Phaser.GameObjects.Text>();
  private missionStatusText?: Phaser.GameObjects.Text;
  private outcomeReadyEventIds = new Set<string>();
  private resultPanel?: Phaser.GameObjects.Container;
  private rosterXpBarFills = new Map<string, Phaser.GameObjects.Rectangle>();
  private rosterXpTexts = new Map<string, Phaser.GameObjects.Text>();
  private rosterStateTexts = new Map<string, Phaser.GameObjects.Text>();
  private shiftMetrics: ShiftMetrics = createShiftMetrics();
  private shiftMetricsText?: Phaser.GameObjects.Text;
  private shiftTimerText?: Phaser.GameObjects.Text;
  private shiftEnded = false;
  private statusText?: Phaser.GameObjects.Text;
  private travelMissions: TravelMission[] = [];

  constructor() {
    super("GameplayScene");
  }

  create(): void {
    this.resetShiftRuntimeState();

    const { width, height } = this.scale;
    const hudHeight = 86;
    const gutter = 24;
    const rosterWidth = 360;
    const contentTop = hudHeight + gutter;
    const contentHeight = height - contentTop - gutter;
    const mapWidth = width - rosterWidth - gutter * 3;
    const rosterX = gutter * 2 + mapWidth;

    this.cameras.main.setBackgroundColor("#0d141c");

    this.drawRegion(0, 0, width, hudHeight, 0x12202c, 0x2b4558);
    this.drawRegion(gutter, contentTop, mapWidth, contentHeight, 0x101b25, 0x39576c);
    this.drawRegion(rosterX, contentTop, rosterWidth, contentHeight, 0x111d27, 0x39576c);

    this.add.text(gutter, 22, "Top HUD", {
      ...labelStyle,
      fontSize: "22px",
      fontStyle: "bold"
    });

    this.shiftTimerText = this.add.text(220, 26, `Shift Timer  ${formatShiftTimer(this.shiftTimerRemaining)}`, {
      ...mutedLabelStyle,
      fontSize: "18px"
    });

    this.activeEventCountText = this.add.text(450, 26, `Active Events  0 / ${MAX_ACTIVE_EVENTS}`, {
      ...mutedLabelStyle,
      fontSize: "18px"
    });

    this.statusText = this.add.text(700, 26, "Status  Active", {
      ...mutedLabelStyle,
      fontSize: "18px"
    });

    this.missedEventCountText = this.add.text(880, 26, "Missed  0", {
      ...mutedLabelStyle,
      fontSize: "18px"
    });

    this.missionStatusText = this.add.text(450, 56, "Missions  T:0  R:0  Pending:0  Back:0  Rest:0", {
      ...mutedLabelStyle,
      fontSize: "18px"
    });

    this.shiftMetrics = createShiftMetrics();
    this.shiftMetricsText = this.add.text(820, 56, this.getShiftMetricsLabel(), {
      ...mutedLabelStyle,
      fontSize: "16px"
    });

    this.add.text(gutter + 24, contentTop + 24, "City Map Area", {
      ...labelStyle,
      fontSize: "28px",
      fontStyle: "bold"
    });

    this.add.text(gutter + 24, contentTop + 70, "Event markers will appear here.", {
      ...mutedLabelStyle,
      fontSize: "18px"
    });

    this.add.text(gutter + 24, contentTop + 108, `Scenario Repository: ${getRuntimeScenarios().length} loaded`, {
      ...mutedLabelStyle,
      fontSize: "16px"
    });

    this.add.text(rosterX + 24, contentTop + 24, "Hero Roster Panel", {
      ...labelStyle,
      fontSize: "26px",
      fontStyle: "bold"
    });

    this.eventSpawnState = createEventSpawnState(getRuntimeScenarios());
    this.renderEventMarkers(gutter, contentTop, mapWidth, contentHeight);
    this.renderHeroRoster(rosterX + 24, contentTop + 76, rosterWidth - 48);
  }

  private resetShiftRuntimeState(): void {
    this.assignedHeroIds.clear();
    this.detailPanel = undefined;
    this.eventMarkers = undefined;
    this.eventTimerTexts.clear();
    this.eventSpawnState = undefined;
    this.endShiftSummaryPanel = undefined;
    this.inspectedEventId = undefined;
    this.inspectionDispatchButton = undefined;
    this.inspectionHeroCards.clear();
    this.inspectionPanel = undefined;
    this.levelUpPanel = undefined;
    this.gameMode = "Active";
    this.shiftTimerRemaining = DEFAULT_SHIFT_DURATION_SECONDS;
    this.activeEventCountText = undefined;
    this.missedEventCountText = undefined;
    this.missionTimerTexts.clear();
    this.missionStatusText = undefined;
    this.outcomeReadyEventIds.clear();
    this.resultPanel = undefined;
    this.rosterStateTexts.clear();
    this.rosterXpBarFills.clear();
    this.rosterXpTexts.clear();
    this.shiftMetrics = createShiftMetrics();
    this.shiftMetricsText = undefined;
    this.shiftTimerText = undefined;
    this.shiftEnded = false;
    this.statusText = undefined;
    this.travelMissions = [];
  }

  update(_time: number, delta: number): void {
    this.shiftTimerRemaining = updateShiftTimerRemaining(this.shiftTimerRemaining, delta / 1000, this.gameMode);
    this.shiftTimerText?.setText(`Shift Timer  ${formatShiftTimer(this.shiftTimerRemaining)}`);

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

    this.activeEventCountText?.setText(`Active Events  ${this.eventSpawnState.activeEvents.length} / ${MAX_ACTIVE_EVENTS}`);
    this.missedEventCountText?.setText(`Missed  ${this.eventSpawnState.missedEventCount}`);
    this.updateMissionStatusText();
    this.updateEventMarkerTimers();
    this.updateMissionMarkerTimers();

    if (this.eventSpawnState.missedEventCount !== previousMissedCount) {
      this.inspectionPanel?.setDepth(1100);
      this.detailPanel?.setDepth(1000);
    }
  }

  private renderEventMarkers(mapX: number, mapY: number, mapWidth: number, mapHeight: number): void {
    this.eventMarkers?.destroy();
    this.eventTimerTexts.clear();
    this.missionTimerTexts.clear();
    this.eventMarkers = this.add.container(0, 0).setDepth(10);

    const activeEvents = this.eventSpawnState?.activeEvents ?? [];
    const markerPositions = [
      { x: 0.24, y: 0.32 },
      { x: 0.64, y: 0.44 },
      { x: 0.42, y: 0.72 }
    ];

    this.activeEventCountText?.setText(`Active Events  ${activeEvents.length} / ${MAX_ACTIVE_EVENTS}`);
    this.missedEventCountText?.setText(`Missed  ${this.eventSpawnState?.missedEventCount ?? 0}`);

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
    const distance = this.formatLabel(event.distanceBand);
    const hitArea = new Phaser.Geom.Rectangle(-77, -28, 154, 116);

    marker.setSize(154, 116);
    marker.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains);
    marker.input!.cursor = "pointer";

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
    marker.add(
      this.add
        .rectangle(0, 54, 154, 64, 0x142232)
        .setOrigin(0.5)
        .setStrokeStyle(2, 0x6f8ba1)
    );
    marker.add(
      this.add
        .text(0, 32, event.scenarioId, {
          ...labelStyle,
          align: "center",
          fontSize: "15px",
          fontStyle: "bold"
        })
        .setOrigin(0.5)
    );
    marker.add(
      this.add
        .text(0, 54, `Slots ${event.slotCount}   ${distance}`, {
          ...mutedLabelStyle,
          align: "center",
          fontSize: "14px"
        })
        .setOrigin(0.5)
    );
    const timerText = this.add
      .text(0, 74, `${Math.ceil(event.expirationTimerRemaining)}s`, {
        ...mutedLabelStyle,
        align: "center",
        fontSize: "14px"
      })
      .setOrigin(0.5);

    this.eventTimerTexts.set(event.id, timerText);
    marker.add(timerText);

    marker.on("pointerover", () => {
      marker.setScale(1.04);
    });

    marker.on("pointerout", () => {
      marker.setScale(1);
    });

    marker.on("pointerdown", () => {
      this.openEventInspection(event);
    });

    return marker;
  }

  private createMissionMarker(x: number, y: number, mission: TravelMission): Phaser.GameObjects.Container {
    const marker = this.add.container(x, y);
    const markerColor = this.getMissionMarkerColor(mission.phase);
    const hitArea = new Phaser.Geom.Rectangle(-98, -42, 196, 146);

    marker.setSize(196, 146);
    marker.add(this.add.circle(0, 0, 24, markerColor).setStrokeStyle(3, 0xf2f4f8));
    marker.add(
      this.add
        .text(0, -1, "M", {
          ...labelStyle,
          align: "center",
          fontSize: "22px",
          fontStyle: "bold"
        })
        .setOrigin(0.5)
    );
    marker.add(
      this.add
        .rectangle(0, 54, 154, 64, 0x142232)
        .setOrigin(0.5)
        .setStrokeStyle(2, markerColor)
    );
    marker.add(
      this.add
        .text(0, 32, mission.scenarioId, {
          ...labelStyle,
          align: "center",
          fontSize: "15px",
          fontStyle: "bold"
        })
        .setOrigin(0.5)
    );
    marker.add(
      this.add
        .text(0, 54, this.formatMissionPhase(mission.phase), {
          ...mutedLabelStyle,
          align: "center",
          color: mission.phase === "OutcomeReady" ? "#8fd6a3" : "#f4c95d",
          fontSize: "14px"
        })
        .setOrigin(0.5)
    );
    const timerText = this.add
      .text(0, 74, this.getMissionTimerLabel(mission), {
        ...mutedLabelStyle,
        align: "center",
        fontSize: "14px"
      })
      .setOrigin(0.5);

    this.missionTimerTexts.set(mission.eventId, timerText);
    marker.add(timerText);

    if (mission.phase === "OutcomeReady") {
      marker.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains);
      marker.input!.cursor = "pointer";

      marker.on("pointerover", () => {
        marker.setScale(1.04);
      });

      marker.on("pointerout", () => {
        marker.setScale(1);
      });

      marker.on("pointerdown", () => {
        this.openMissionResultPanel(mission.eventId);
      });
    }

    return marker;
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

  private formatMissionPhase(phase: TravelMission["phase"]): string {
    if (phase === "OutcomeReady") {
      return "Pending...";
    }

    return phase;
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
    this.statusText?.setText("Status  Result");

    const result = resolveMissionOutcome({
      scenario,
      heroes,
      bonds: this.bondStates
    });
    const xpPreview = awardMissionXp(this.heroXp, mission.heroIds, result.outcome, scenario.slotCount, this.heroLevels);
    const bondPreview = awardSharedMissionBondProgress(this.bondStates, mission.heroIds, result.outcome);

    const { width, height } = this.scale;
    const panelWidth = 820;
    const panelHeight = 560;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);
    const outcomeColor = result.outcome === "success" ? "#8fd6a3" : "#d85d5d";

    panel.add(
      this.add
        .rectangle(0, 0, width, height, 0x05080c, 0.64)
        .setOrigin(0)
        .setInteractive()
    );
    panel.add(
      this.add
        .rectangle(panelX, panelY, panelWidth, panelHeight, 0x142232)
        .setOrigin(0)
        .setStrokeStyle(2, 0x6f8ba1)
    );
    panel.add(
      this.add.text(panelX + 28, panelY + 24, result.outcome === "success" ? "Success" : "Failure", {
        ...labelStyle,
        color: outcomeColor,
        fontSize: "22px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 28, panelY + 58, mission.scenarioId, {
        ...mutedLabelStyle,
        fontSize: "16px"
      })
    );

    panel.add(
      this.add.text(panelX + 28, panelY + 96, `Final Chance  ${this.formatPercent(result.finalChance)}`, {
        ...labelStyle,
        fontSize: "18px"
      })
    );
    panel.add(
      this.add.text(panelX + 260, panelY + 96, `Roll  ${this.formatPercent(result.outcomeRoll)}`, {
        ...mutedLabelStyle,
        fontSize: "18px"
      })
    );
    panel.add(
      this.add.text(panelX + 28, panelY + 132, `Passive  ${this.formatSignedPercent(result.passiveContribution.bonus)}`, {
        ...mutedLabelStyle,
        fontSize: "16px"
      })
    );
    panel.add(
      this.add.text(panelX + 260, panelY + 132, `Bond  ${this.formatSignedPercent(result.bondContribution.bonus)}`, {
        ...mutedLabelStyle,
        fontSize: "16px"
      })
    );

    panel.add(
      this.add.text(panelX + 28, panelY + 180, "Skill Comparison", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    this.addSkillComparisonRows(panel, result, panelX + 28, panelY + 220);

    const participantText = result.participants.map((participant) => participant.codename).join(", ");
    panel.add(
      this.add.text(panelX + 470, panelY + 180, "Team", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 470, panelY + 214, participantText, {
        ...mutedLabelStyle,
        fontSize: "16px",
        wordWrap: {
          width: 300
        }
      })
    );
    panel.add(
      this.add.text(panelX + 470, panelY + 282, "Rewards", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 470, panelY + 316, `XP  +${xpPreview.totalXpGained}   Bonds  +${bondPreview.totalBondPointsGained}`, {
        ...mutedLabelStyle,
        fontSize: "16px"
      })
    );
    panel.add(
      this.add.text(panelX + 470, panelY + 362, "Injuries", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + 470, panelY + 396, this.getResultInjurySummary(result, mission), {
        ...mutedLabelStyle,
        fontSize: "16px",
        wordWrap: {
          width: 300
        }
      })
    );

    const dismissButton = this.add
      .text(panelX + panelWidth - 82, panelY + panelHeight - 44, "Dismiss", {
        ...labelStyle,
        backgroundColor: "#263d50",
        fontSize: "16px",
        padding: {
          x: 14,
          y: 8
        }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    dismissButton.on("pointerdown", () => {
      this.dismissMissionResult(mission.eventId, result);
    });
    panel.add(dismissButton);

    this.resultPanel = panel.setDepth(1200);
  }

  private closeResultPanel(): void {
    this.resultPanel?.destroy();
    this.resultPanel = undefined;
    this.gameMode = "Active";
    this.statusText?.setText("Status  Active");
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

  private addSkillComparisonRows(
    panel: Phaser.GameObjects.Container,
    result: MissionResolutionResult,
    x: number,
    y: number
  ): void {
    const barWidth = 150;

    SKILLS.forEach((skill, index) => {
      const rowY = y + index * 48;
      const required = result.skillComparison.required[skill];
      const team = result.skillComparison.team[skill];
      const ratio = result.skillComparison.ratios[skill];

      panel.add(
        this.add.text(x, rowY, this.formatSkill(skill), {
          ...mutedLabelStyle,
          fontSize: "15px"
        })
      );
      panel.add(this.add.rectangle(x + 146, rowY + 9, barWidth, 12, 0x263d50).setOrigin(0, 0.5));
      panel.add(this.add.rectangle(x + 146, rowY + 9, barWidth * ratio, 12, 0x8fd6a3).setOrigin(0, 0.5));
      panel.add(
        this.add.text(x + 316, rowY - 2, `Team ${team} / Req ${required}`, {
          ...mutedLabelStyle,
          fontSize: "14px"
        })
      );
    });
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
    this.inspectionHeroCards.clear();
    this.gameMode = "Inspection";
    this.inspectedEventId = event.id;
    this.statusText?.setText("Status  Inspection");

    const { width, height } = this.scale;
    const panelWidth = 720;
    const panelHeight = 470;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);
    const heroes = getRuntimeHeroes();
    const assignmentSlots: AssignmentSlotView[] = [];

    panel.add(
      this.add
        .rectangle(0, 0, width, height, 0x05080c, 0.66)
        .setOrigin(0)
        .setInteractive()
    );

    panel.add(
      this.add
        .rectangle(panelX, panelY, panelWidth, panelHeight, 0x142232)
        .setOrigin(0)
        .setStrokeStyle(2, 0x6f8ba1)
    );

    panel.add(
      this.add.text(panelX + 36, panelY + 32, event.scenarioId, {
        ...labelStyle,
        fontSize: "30px",
        fontStyle: "bold"
      })
    );

    panel.add(
      this.add.text(panelX + 36, panelY + 84, event.clueText, {
        ...mutedLabelStyle,
        fontSize: "19px",
        lineSpacing: 6,
        wordWrap: {
          width: panelWidth - 72
        }
      })
    );

    panel.add(
      this.add.text(panelX + 36, panelY + 214, `Timer: ${Math.ceil(event.expirationTimerRemaining)}s`, {
        ...labelStyle,
        fontSize: "20px"
      })
    );

    panel.add(
      this.add.text(panelX + 36, panelY + 252, `Distance: ${this.formatLabel(event.distanceBand)}`, {
        ...labelStyle,
        fontSize: "20px"
      })
    );

    panel.add(
      this.add.text(panelX + 36, panelY + 290, `Slots: ${event.slotCount}`, {
        ...labelStyle,
        fontSize: "20px"
      })
    );

    panel.add(
      this.add.text(panelX + 36, panelY + 336, "Assignment Slots", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );
    assignmentSlots.push(...this.addAssignmentSlots(panel, panelX + 36, panelY + 376, event.slotCount));

    panel.add(
      this.add.text(panelX + 330, panelY + 214, "Available Heroes", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );

    this.addInspectionHeroCards(panel, panelX + 330, panelY + 252, heroes, assignmentSlots);

    this.inspectionDispatchButton = this.add
      .text(panelX + panelWidth - 180, panelY + panelHeight - 44, "Dispatch", {
        ...labelStyle,
        backgroundColor: "#1b3344",
        color: "#6f8ba1",
        fontSize: "18px",
        padding: {
          x: 14,
          y: 8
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
      .text(panelX + panelWidth - 68, panelY + panelHeight - 44, "Cancel", {
        ...mutedLabelStyle,
        backgroundColor: "#263d50",
        fontSize: "18px",
        padding: {
          x: 14,
          y: 8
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

  private addAssignmentSlots(
    panel: Phaser.GameObjects.Container,
    x: number,
    y: number,
    slotCount: ActiveEvent["slotCount"]
  ): AssignmentSlotView[] {
    const slotWidth = 84;
    const slotHeight = 58;
    const slotGap = 12;
    const slots: AssignmentSlotView[] = [];

    for (let index = 0; index < slotCount; index += 1) {
      const slotX = x + index * (slotWidth + slotGap);

      panel.add(
        this.add
          .rectangle(slotX, y, slotWidth, slotHeight, 0x0d141c)
          .setOrigin(0)
          .setStrokeStyle(2, 0x6f8ba1, 0.85)
      );
      panel.add(
        this.add
          .text(slotX + slotWidth / 2, y + 16, `Slot ${index + 1}`, {
            ...mutedLabelStyle,
            align: "center",
            fontSize: "14px"
          })
          .setOrigin(0.5)
      );
      const emptyText = this.add
        .text(slotX + slotWidth / 2, y + 38, "Empty", {
          ...mutedLabelStyle,
          align: "center",
          color: "#6f8ba1",
          fontSize: "13px"
        })
        .setOrigin(0.5);
      const removeButton = this.add
        .text(slotX + slotWidth / 2, y + slotHeight + 14, "Remove", {
          ...mutedLabelStyle,
          align: "center",
          backgroundColor: "#263d50",
          color: "#f4c95d",
          fontSize: "12px",
          padding: {
            x: 6,
            y: 3
          }
        })
        .setOrigin(0.5)
        .setVisible(false)
        .setInteractive({ useHandCursor: true });

      panel.add(emptyText);
      panel.add(removeButton);

      const slot: AssignmentSlotView = {
        bounds: new Phaser.Geom.Rectangle(slotX - 22, y - 18, slotWidth + 44, slotHeight + 44),
        emptyText,
        removeButton
      };

      removeButton.on("pointerdown", () => {
        this.removeHeroFromSlot(slot);
      });
      slots.push(slot);
    }

    return slots;
  }

  private addInspectionHeroCards(
    panel: Phaser.GameObjects.Container,
    x: number,
    y: number,
    heroes: RuntimeHero[],
    assignmentSlots: AssignmentSlotView[]
  ): void {
    const cardWidth = 150;
    const cardHeight = 42;
    const cardGap = 10;

    heroes.forEach((hero, index) => {
      const cardX = x + (index % 2) * (cardWidth + cardGap);
      const cardY = y + Math.floor(index / 2) * (cardHeight + cardGap);
      const heroState = this.getHeroState(hero.id);
      const isAssignable = this.isHeroAssignable(hero.id);
      const card = this.add.container(cardX, cardY);
      const hitZone = this.add.zone(cardX, cardY, cardWidth, cardHeight).setOrigin(0);

      hitZone.setData("homeX", cardX);
      hitZone.setData("homeY", cardY);
      hitZone.setData("heroId", hero.id);
      hitZone.setData("card", card);
      this.inspectionHeroCards.set(hero.id, card);

      card.add(
        this.add
          .rectangle(0, 0, cardWidth, cardHeight, isAssignable ? 0x182938 : 0x101820)
          .setOrigin(0)
          .setStrokeStyle(2, isAssignable ? 0x6f8ba1 : 0x344858)
      );
      card.add(
        this.add.text(12, 6, hero.codename, {
          ...labelStyle,
          fontSize: "15px",
          fontStyle: "bold"
        })
      );
      card.add(
        this.add.text(12, 24, heroState, {
          ...mutedLabelStyle,
          color: this.getHeroStateColor(heroState),
          fontSize: "12px"
        })
      );

      this.updateInspectionHeroCardAlpha(hero.id);

      if (!isAssignable) {
        panel.add(card);
        panel.add(hitZone);
        return;
      }

      hitZone.setInteractive({
        draggable: true,
        useHandCursor: true
      });

      hitZone.on("dragstart", () => {
        card.setDepth(1200);
        hitZone.setDepth(1201);
        card.setAlpha(this.assignedHeroIds.has(hero.id) ? 0.6 : 1);
      });

      hitZone.on("drag", (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
        hitZone.setPosition(dragX, dragY);
        card.setPosition(dragX, dragY);
      });

      hitZone.on("dragend", () => {
        const draggedBounds = new Phaser.Geom.Rectangle(hitZone.x, hitZone.y, cardWidth, cardHeight);
        const targetSlot = assignmentSlots.find(
          (slot) =>
            !slot.assignedHeroId &&
            Phaser.Geom.Intersects.RectangleToRectangle(slot.bounds, draggedBounds)
        );

        if (targetSlot && !this.assignedHeroIds.has(hero.id) && this.isHeroAssignable(hero.id)) {
          this.assignHeroToSlot(hero, targetSlot);
        }

        this.resetInspectionHeroCard(hitZone);
      });

      panel.add(card);
      panel.add(hitZone);
    });
  }

  private assignHeroToSlot(hero: RuntimeHero, slot: AssignmentSlotView): void {
    this.assignedHeroIds.add(hero.id);
    slot.assignedHeroId = hero.id;
    slot.emptyText.setText(hero.codename);
    slot.emptyText.setColor("#8fd6a3");
    slot.removeButton.setVisible(true);
    this.updateInspectionHeroCardAlpha(hero.id);
    this.updateRosterStateText(hero.id, "Pending", "#f4c95d");
    this.updateDispatchButtonState();
  }

  private removeHeroFromSlot(slot: AssignmentSlotView): void {
    if (!slot.assignedHeroId) {
      return;
    }

    const heroId = slot.assignedHeroId;

    this.assignedHeroIds.delete(heroId);
    slot.assignedHeroId = undefined;
    slot.emptyText.setText("Empty");
    slot.emptyText.setColor("#6f8ba1");
    slot.removeButton.setVisible(false);
    this.updateInspectionHeroCardAlpha(heroId);
    this.updateRosterStateText(heroId, this.getHeroState(heroId), this.getHeroStateColor(this.getHeroState(heroId)));
    this.updateDispatchButtonState();
  }

  private resetInspectionHeroCard(hitZone: Phaser.GameObjects.Zone): void {
    const card = hitZone.getData("card") as Phaser.GameObjects.Container;
    const homeX = hitZone.getData("homeX") as number;
    const homeY = hitZone.getData("homeY") as number;

    hitZone.setPosition(homeX, homeY);
    hitZone.setDepth(0);
    card.setPosition(homeX, homeY);
    card.setDepth(0);
    card.setAlpha(this.assignedHeroIds.has(hitZone.getData("heroId") as string) ? 0.55 : 1);
  }

  private closeEventInspection(clearPendingAssignments = true): void {
    if (clearPendingAssignments) {
      this.clearPendingAssignments();
    }

    this.inspectionPanel?.destroy();
    this.inspectionPanel = undefined;
    this.inspectionDispatchButton = undefined;
    this.inspectionHeroCards.clear();
    this.inspectedEventId = undefined;
    this.gameMode = "Active";
    this.statusText?.setText("Status  Active");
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

  private renderHeroRoster(x: number, y: number, width: number): void {
    const cardHeight = 70;
    const cardGap = 12;
    const heroes = getRuntimeHeroes();

    this.rosterStateTexts.clear();
    this.rosterXpBarFills.clear();
    this.rosterXpTexts.clear();
    const heroIds = heroes.map((hero) => hero.id);

    this.heroStates = createReadyHeroStateMap(heroIds);
    this.heroInjuries = createClearInjuryStateMap(heroIds);
    this.loadProgressionProfile(heroes);

    heroes.forEach((hero, index) => {
      const cardY = y + index * (cardHeight + cardGap);

      const card = this.drawRegion(x, cardY, width, cardHeight, 0x182938, 0x46647a).setInteractive({
        useHandCursor: true
      });

      this.add.rectangle(x + 36, cardY + 35, 42, 42, 0x263d50).setStrokeStyle(2, 0x6f8ba1);
      this.add.text(x + 36, cardY + 35, hero.codename.slice(0, 1), {
        ...labelStyle,
        align: "center",
        fontSize: "20px",
        fontStyle: "bold"
      }).setOrigin(0.5);

      this.add.text(x + 70, cardY + 12, hero.codename, {
        ...labelStyle,
        fontSize: "18px",
        fontStyle: "bold"
      });

      const stateText = this.add.text(x + 70, cardY + 38, "Ready", {
        ...mutedLabelStyle,
        color: "#8fd6a3",
        fontSize: "15px"
      });
      this.rosterStateTexts.set(hero.id, stateText);

      const xpText = this.add.text(x + width - 88, cardY + 14, this.getHeroXpLabel(hero.id), {
        ...mutedLabelStyle,
        fontSize: "13px"
      });
      this.rosterXpTexts.set(hero.id, xpText);

      this.add.rectangle(x + width - 38, cardY + 46, 58, 8, 0x0d141c).setStrokeStyle(1, 0x6f8ba1);
      const xpBarFill = this.add.rectangle(x + width - 66, cardY + 46, 2, 8, 0x9fb3c8).setOrigin(0, 0.5);
      this.rosterXpBarFills.set(hero.id, xpBarFill);
      this.updateRosterXpText(hero.id);

      card.on("pointerover", () => {
        card.setFillStyle(0x20364a);
      });

      card.on("pointerout", () => {
        card.setFillStyle(0x182938);
      });

      card.on("pointerdown", () => {
        this.openHeroDetail(hero);
      });
    });
  }

  private openHeroDetail(hero: RuntimeHero): void {
    this.detailPanel?.destroy();
    const heroState = this.getHeroState(hero.id);
    const injuryCount = getHeroInjuryCount(this.heroInjuries, hero.id);
    const currentSkills = this.getHeroSkillSet(hero.id);
    const effectiveSkills = getEffectiveSkillSet(currentSkills, injuryCount);

    const { width, height } = this.scale;
    const panelWidth = 620;
    const panelHeight = 500;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);

    panel.add(
      this.add
        .rectangle(0, 0, width, height, 0x05080c, 0.66)
        .setOrigin(0)
        .setInteractive()
    );

    panel.add(
      this.add
        .rectangle(panelX, panelY, panelWidth, panelHeight, 0x142232)
        .setOrigin(0)
        .setStrokeStyle(2, 0x6f8ba1)
    );

    panel.add(this.add.rectangle(panelX + 74, panelY + 86, 76, 76, 0x263d50).setStrokeStyle(2, 0x6f8ba1));
    panel.add(
      this.add
        .text(panelX + 74, panelY + 86, hero.codename.slice(0, 1), {
          ...labelStyle,
          align: "center",
          fontSize: "32px",
          fontStyle: "bold"
        })
        .setOrigin(0.5)
    );

    panel.add(
      this.add.text(panelX + 136, panelY + 48, hero.codename, {
        ...labelStyle,
        fontSize: "32px",
        fontStyle: "bold"
      })
    );

    panel.add(
      this.add.text(panelX + 136, panelY + 92, `Level ${getHeroLevel(this.heroLevels, hero.id)}   XP ${getHeroXp(this.heroXp, hero.id)}`, {
        ...mutedLabelStyle,
        fontSize: "18px"
      })
    );

    panel.add(
      this.add.text(panelX + 136, panelY + 124, `State: ${heroState}`, {
        ...mutedLabelStyle,
        color: heroState === "Ready" ? "#8fd6a3" : "#f4c95d",
        fontSize: "18px"
      })
    );

    const closeButton = this.add
      .text(panelX + panelWidth - 54, panelY + 34, "Close", {
        ...mutedLabelStyle,
        backgroundColor: "#263d50",
        fontSize: "16px",
        padding: {
          x: 10,
          y: 6
        }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    closeButton.on("pointerdown", () => {
      this.closeHeroDetail();
    });
    panel.add(closeButton);

    panel.add(
      this.add.text(panelX + 42, panelY + 174, "Skills", {
        ...labelStyle,
        fontSize: "22px",
        fontStyle: "bold"
      })
    );

    SKILLS.forEach((skill, index) => {
      const skillY = panelY + 214 + index * 34;
      const skillLabel =
        injuryCount > 0
          ? `${this.formatSkill(skill)} ${effectiveSkills[skill]} (${currentSkills[skill]} base)`
          : `${this.formatSkill(skill)} ${currentSkills[skill]}`;

      panel.add(
        this.add.text(panelX + 42, skillY, skillLabel, {
          ...mutedLabelStyle,
          fontSize: "18px"
        })
      );
    });

    panel.add(
      this.add.text(panelX + 320, panelY + 174, "Passive", {
        ...labelStyle,
        fontSize: "22px",
        fontStyle: "bold"
      })
    );

    panel.add(
      this.add.text(panelX + 320, panelY + 214, `Tag bonus: ${hero.passive.tags.join(", ")}`, {
        ...mutedLabelStyle,
        fontSize: "18px",
        wordWrap: {
          width: 250
        }
      })
    );

    panel.add(
      this.add.text(panelX + 320, panelY + 296, `Injuries: ${this.formatInjuryCount(injuryCount)}`, {
        ...mutedLabelStyle,
        fontSize: "18px"
      })
    );

    panel.add(
      this.add.text(panelX + 320, panelY + 336, this.getHeroBondSummary(hero.id), {
        ...mutedLabelStyle,
        fontSize: "16px",
        lineSpacing: 3,
        wordWrap: {
          width: 250
        }
      })
    );

    this.detailPanel = panel.setDepth(1000);
  }

  private closeHeroDetail(): void {
    this.detailPanel?.destroy();
    this.detailPanel = undefined;
  }

  private openEndOfShiftSummary(): void {
    this.shiftEnded = true;
    this.gameMode = "Inspection";
    this.statusText?.setText("Status  Shift Complete");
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
    const { width, height } = this.scale;
    const panelWidth = 680;
    const panelHeight = 500;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);

    panel.add(
      this.add
        .rectangle(0, 0, width, height, 0x05080c, 0.72)
        .setOrigin(0)
        .setInteractive()
    );
    panel.add(
      this.add
        .rectangle(panelX, panelY, panelWidth, panelHeight, 0x142232)
        .setOrigin(0)
        .setStrokeStyle(2, 0x6f8ba1)
    );
    panel.add(
      this.add.text(panelX + 34, panelY + 30, "Shift Summary", {
        ...labelStyle,
        fontSize: "30px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + panelWidth - 34, panelY + 34, this.getShiftGradeLabel(), {
        ...labelStyle,
        align: "right",
        color: "#f4c95d",
        fontSize: "24px",
        fontStyle: "bold"
      }).setOrigin(1, 0)
    );

    const summaryRows = [
      ["Successes", this.shiftMetrics.successes],
      ["Failures", this.shiftMetrics.failures],
      ["Misses", this.shiftMetrics.misses],
      ["Total Injuries", this.shiftMetrics.totalInjuries],
      ["XP Gained", this.shiftMetrics.xpGained],
      ["Bond Progress", this.shiftMetrics.bondProgressGained],
      ["Pending Level-Ups", pendingLevelUps]
    ] as const;

    summaryRows.forEach(([label, value], index) => {
      const rowY = panelY + 106 + index * 42;

      panel.add(
        this.add.text(panelX + 54, rowY, label, {
          ...mutedLabelStyle,
          fontSize: "20px"
        })
      );
      panel.add(
        this.add.text(panelX + panelWidth - 70, rowY, String(value), {
          ...labelStyle,
          align: "right",
          fontSize: "20px",
          fontStyle: "bold"
        }).setOrigin(1, 0)
      );
    });

    const buttonLabel = pendingLevelUps > 0 ? "Continue to Level Up" : "Start Next Shift";
    const button = this.add
      .text(panelX + panelWidth - 136, panelY + panelHeight - 54, buttonLabel, {
        ...labelStyle,
        align: "center",
        backgroundColor: "#263d50",
        fixedWidth: 220,
        fontSize: "16px",
        padding: {
          x: 14,
          y: 10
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

  private openLevelUpFlow(): void {
    this.shiftEnded = true;
    this.gameMode = "Inspection";
    this.statusText?.setText("Status  Level Up");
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

    const { width, height } = this.scale;
    const panelWidth = 620;
    const panelHeight = 430;
    const panelX = (width - panelWidth) / 2;
    const panelY = (height - panelHeight) / 2;
    const panel = this.add.container(0, 0);

    panel.add(
      this.add
        .rectangle(0, 0, width, height, 0x05080c, 0.72)
        .setOrigin(0)
        .setInteractive()
    );
    panel.add(
      this.add
        .rectangle(panelX, panelY, panelWidth, panelHeight, 0x142232)
        .setOrigin(0)
        .setStrokeStyle(2, 0x6f8ba1)
    );
    panel.add(
      this.add.text(panelX + 34, panelY + 30, "Level Up", {
        ...labelStyle,
        fontSize: "28px",
        fontStyle: "bold"
      })
    );
    panel.add(
      this.add.text(panelX + panelWidth - 34, panelY + 36, this.getShiftGradeLabel(), {
        ...labelStyle,
        align: "right",
        color: "#f4c95d",
        fontSize: "22px",
        fontStyle: "bold"
      }).setOrigin(1, 0)
    );

    if (!activeLevelUp || !activeHero) {
      panel.add(
        this.add.text(panelX + 34, panelY + 92, "No level-ups available.", {
          ...mutedLabelStyle,
          fontSize: "20px"
        })
      );
      panel.add(this.createLevelUpDoneButton(panelX + panelWidth - 116, panelY + panelHeight - 48));
      this.levelUpPanel = panel.setDepth(1300);
      return;
    }

    const currentSkills = this.getHeroSkillSet(activeHero.id);

    panel.add(
      this.add.text(
        panelX + 34,
        panelY + 84,
        `${activeHero.codename}   Level ${activeLevelUp.currentLevel} -> ${activeLevelUp.currentLevel + 1}`,
        {
          ...labelStyle,
          fontSize: "21px",
          fontStyle: "bold"
        }
      )
    );
    panel.add(
      this.add.text(panelX + 34, panelY + 116, `Pending choices: ${activeLevelUp.pendingLevelUps}`, {
        ...mutedLabelStyle,
        fontSize: "16px"
      })
    );
    panel.add(
      this.add.text(panelX + 34, panelY + 162, "Choose one skill", {
        ...labelStyle,
        fontSize: "20px",
        fontStyle: "bold"
      })
    );

    SKILLS.forEach((skill, index) => {
      const canIncrease = canIncreaseSkill(currentSkills, skill);
      const buttonY = panelY + 208 + index * 38;
      const button = this.add
        .text(panelX + 34, buttonY, `${this.formatSkill(skill)} ${currentSkills[skill]} -> ${canIncrease ? currentSkills[skill] + 1 : "Cap"}`, {
          ...mutedLabelStyle,
          backgroundColor: canIncrease ? "#263d50" : "#17232f",
          color: canIncrease ? "#f2f4f8" : "#6f8ba1",
          fixedWidth: 240,
          fontSize: "17px",
          padding: {
            x: 12,
            y: 7
          }
        })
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
      .text(x, y, "Start Next Shift", {
        ...labelStyle,
        align: "center",
        backgroundColor: "#263d50",
        fixedWidth: 180,
        fontSize: "16px",
        padding: {
          x: 14,
          y: 8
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
    for (const card of this.inspectionHeroCards.values()) {
      card.setAlpha(1);
    }
  }

  private updateRosterStateText(heroId: string, label: string, color: string): void {
    this.rosterStateTexts.get(heroId)?.setText(label).setColor(color);
  }

  private updateRosterXpText(heroId: string): void {
    this.rosterXpTexts.get(heroId)?.setText(this.getHeroXpLabel(heroId));

    const progress = calculateXpProgressToNextLevel(
      getHeroXp(this.heroXp, heroId),
      getHeroLevel(this.heroLevels, heroId)
    );
    this.rosterXpBarFills.get(heroId)?.setSize(Math.max(2, 58 * progress), 8);
  }

  private getHeroXpLabel(heroId: string): string {
    return `XP ${getHeroXp(this.heroXp, heroId)}`;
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

    this.inspectionHeroCards.get(heroId)?.setAlpha(isAssigned ? 0.55 : isAssignable ? 1 : 0.45);
  }

  private updateDispatchButtonState(): void {
    const isEnabled = this.assignedHeroIds.size > 0;
    const dispatchButton = this.inspectionDispatchButton;

    dispatchButton
      ?.setColor(isEnabled ? "#f2f4f8" : "#6f8ba1")
      .setAlpha(isEnabled ? 1 : 0.55)
      .setBackgroundColor(isEnabled ? "#2f5d46" : "#1b3344");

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
      `Missions  T:${travelingCount}  R:${resolvingCount}  Pending:${pendingCount}  Back:${returningCount}  Rest:${restingCount}`
    );
  }

  private updateShiftMetricsText(): void {
    this.shiftMetricsText?.setText(this.getShiftMetricsLabel());
  }

  private getShiftMetricsLabel(): string {
    return `Shift S:${this.shiftMetrics.successes} F:${this.shiftMetrics.failures} M:${this.shiftMetrics.misses} XP:${this.shiftMetrics.xpGained} B:${this.shiftMetrics.bondProgressGained} Inj:${this.shiftMetrics.totalInjuries}`;
  }

  private getShiftGradeLabel(): string {
    const result = calculateShiftGrade(this.shiftMetrics);

    return `Grade ${result.grade} (${result.score})`;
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
      this.eventTimerTexts.get(event.id)?.setText(`${Math.ceil(event.expirationTimerRemaining)}s`);
    }
  }

  private updateMissionMarkerTimers(): void {
    for (const mission of this.travelMissions) {
      this.missionTimerTexts.get(mission.eventId)?.setText(this.getMissionTimerLabel(mission));
    }
  }

  private getReservedMissionVisualSlots(): number[] {
    return this.travelMissions.map((mission) => mission.visualSlot);
  }

  private getMissionTimerLabel(mission: TravelMission): string {
    if (mission.phase === "Traveling") {
      return `${Math.ceil(mission.travelTimerRemaining)}s travel`;
    }

    if (mission.phase === "Resolving") {
      return `${Math.ceil(mission.resolutionTimerRemaining ?? 0)}s resolve`;
    }

    if (mission.phase === "Returning") {
      return `${Math.ceil(mission.returnTimerRemaining ?? 0)}s return`;
    }

    if (mission.phase === "Resting") {
      return `${Math.ceil(mission.restTimerRemaining ?? 0)}s rest`;
    }

    if (mission.phase === "Complete") {
      return "Complete";
    }

    return "Pending...";
  }

  private renderCurrentEventMarkers(): void {
    const { width, height } = this.scale;
    const gutter = 24;
    const hudHeight = 86;
    const rosterWidth = 360;
    const contentTop = hudHeight + gutter;
    const contentHeight = height - contentTop - gutter;
    const mapWidth = width - rosterWidth - gutter * 3;

    this.renderEventMarkers(gutter, contentTop, mapWidth, contentHeight);
  }

  private drawRegion(
    x: number,
    y: number,
    width: number,
    height: number,
    fillColor: number,
    strokeColor: number
  ): Phaser.GameObjects.Rectangle {
    return this.add
      .rectangle(x, y, width, height, fillColor)
      .setOrigin(0)
      .setStrokeStyle(2, strokeColor);
  }
}
