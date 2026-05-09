import Phaser from "phaser";

import type { MissionResolutionResult } from "../../systems/missionResolution";
import { SKILLS } from "../../types/content";
import { drawRadarPolygon, getRadarPoint } from "../radar";
import { getLogicalGameSize } from "../renderResolution";
import { drawV2Panel, V2Color, V2TextStyle } from "../visualTheme";

/**
 * Mission result (after-action report) panel — extracted from GameplayScene per T41.
 *
 * Single view state showing the mission outcome (success / failure), the
 * three rolled metrics (final chance, RNG roll, base score), the skill
 * comparison radar (required vs team vs overlap), and the mission
 * accounting summary (team, contributions, rewards, injuries).
 *
 * Pooling: chrome + 3 metric cards + radar geometry + 4 summary text slots
 * are constructed once on first `show()`. Subsequent shows mutate the
 * captured Text refs, redraw the radar, and update header colors.
 * `hide()` calls `setVisible(false)`.
 *
 * Callbacks invert control: the dismiss button calls
 * `callbacks.onDismiss(eventId)` so the scene can apply the dismissal
 * (XP grants, injury propagation, return phase). The panel itself does
 * not touch runtime state.
 */

const labelStyle = V2TextStyle.label;
const mutedLabelStyle = V2TextStyle.muted;

export type MissionResultPanelData = {
  /** Persists across show() calls so the dismiss callback can pass it back to the scene. */
  eventId: string;
  /** Pre-uppercased scenario id for the header (e.g., "OFFICE-RAID-A"). */
  scenarioLabel: string;
  result: MissionResolutionResult;
  totalXpGained: number;
  totalBondPointsGained: number;
  /**
   * Pre-computed injury summary text. Scene resolves this against
   * `runtime.heroInjuries` since the panel can't see runtime state.
   * Empty string or "None" for success outcomes.
   */
  injurySummary: string;
};

export type MissionResultPanelCallbacks = {
  /** Invoked when the dismiss button is pressed. Receives the eventId from the most recent show(). */
  onDismiss: (eventId: string) => void;
  /**
   * Invoked just before `onDismiss` so the scene can suppress the next
   * roster click — the dismiss button position overlaps the roster click
   * surface and would otherwise trigger a hero-detail open immediately.
   */
  onSuppressNextRosterClick: () => void;
};

export type MissionResultPanelHandle = {
  show: (data: MissionResultPanelData) => void;
  hide: () => void;
  destroy: () => void;
};

type ResultMetricCardView = {
  valueText: Phaser.GameObjects.Text;
};

type ResultSkillComparisonView = {
  centerX: number;
  centerY: number;
  graphics: Phaser.GameObjects.Graphics;
  labelTexts: Phaser.GameObjects.Text[];
  radius: number;
};

type MissionResultPanelView = {
  root: Phaser.GameObjects.Container;
  headerFrame: Phaser.GameObjects.Rectangle;
  outcomeText: Phaser.GameObjects.Text;
  scenarioText: Phaser.GameObjects.Text;
  finalMetric: ResultMetricCardView;
  rollMetric: ResultMetricCardView;
  baseMetric: ResultMetricCardView;
  skillComparison: ResultSkillComparisonView;
  teamText: Phaser.GameObjects.Text;
  contributionsText: Phaser.GameObjects.Text;
  rewardsText: Phaser.GameObjects.Text;
  injuriesText: Phaser.GameObjects.Text;
};

function formatSkill(skill: string): string {
  return skill.charAt(0).toUpperCase() + skill.slice(1);
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatSignedPercent(value: number): string {
  return value === 0 ? "0%" : `+${formatPercent(value)}`;
}

function getParticipantName(result: MissionResolutionResult, heroId: string): string {
  return result.participants.find((participant) => participant.id === heroId)?.codename ?? heroId;
}

function getPassiveSummary(result: MissionResolutionResult): string {
  if (result.passiveContribution.bonus === 0 || result.passiveContribution.triggeredHeroIds.length === 0) {
    return "No matching tags";
  }

  const names = result.passiveContribution.triggeredHeroIds.map((heroId) => getParticipantName(result, heroId));

  return names.join(", ");
}

function getBondSummary(result: MissionResolutionResult): string {
  const pair = result.bondContribution.contributingPair;

  if (!pair || result.bondContribution.bonus === 0) {
    return "No active bond bonus";
  }

  return `${getParticipantName(result, pair[0])} + ${getParticipantName(result, pair[1])} L${result.bondContribution.highestBondLevel}`;
}

export function createMissionResultPanel(
  scene: Phaser.Scene,
  callbacks: MissionResultPanelCallbacks
): MissionResultPanelHandle {
  // Captured at populate time so the pooled dismiss-button click handler
  // can dispatch with the right eventId without binding via closure.
  let currentEventId: string | undefined;

  const view = buildMissionResultPanel(scene, () => {
    if (!currentEventId) {
      return;
    }

    callbacks.onSuppressNextRosterClick();
    callbacks.onDismiss(currentEventId);
  });

  const populate = (data: MissionResultPanelData): void => {
    currentEventId = data.eventId;

    const { result } = data;
    const outcomeToken = result.outcome === "success" ? V2Color.status.success : V2Color.status.danger;
    const outcomeLabel = result.outcome === "success" ? "SUCCESS" : "FAILURE";

    view.headerFrame.setStrokeStyle(1, outcomeToken.value, 0.95);
    view.outcomeText.setText(outcomeLabel).setColor(outcomeToken.hex);
    view.scenarioText.setText(data.scenarioLabel);
    view.finalMetric.valueText.setText(formatPercent(result.finalChance)).setColor(outcomeToken.hex);
    view.rollMetric.valueText.setText(formatPercent(result.outcomeRoll)).setColor(V2Color.text.primary.hex);
    view.baseMetric.valueText.setText(formatPercent(result.baseScore)).setColor(V2Color.text.primary.hex);
    drawSkillComparison(view.skillComparison, result);
    view.teamText.setText(result.participants.map((participant) => participant.codename).join(", "));
    view.contributionsText.setText(
      `Passive ${formatSignedPercent(result.passiveContribution.bonus)}  ${getPassiveSummary(result)}\nBond ${formatSignedPercent(result.bondContribution.bonus)}  ${getBondSummary(result)}`
    );
    view.rewardsText.setText(`XP +${data.totalXpGained}   Bond Points +${data.totalBondPointsGained}`);
    view.injuriesText.setText(data.injurySummary);
  };

  return {
    show: (data) => {
      populate(data);
      view.root.setVisible(true).setDepth(1200);
    },
    hide: () => {
      view.root.setVisible(false);
      currentEventId = undefined;
    },
    destroy: () => {
      view.root.destroy();
    }
  };
}

function buildMissionResultPanel(
  scene: Phaser.Scene,
  onDismissClicked: () => void
): MissionResultPanelView {
  const { width, height } = getLogicalGameSize();
  const panelWidth = 1000;
  const panelHeight = 610;
  const panelX = (width - panelWidth) / 2;
  const panelY = (height - panelHeight) / 2;
  const panel = scene.add.container(0, 0).setVisible(false).setDepth(1200);

  panel.add(
    scene.add
      .rectangle(0, 0, width, height, V2Color.background.scrim.value, 0.64)
      .setOrigin(0)
      .setInteractive()
  );
  panel.add(drawV2Panel(scene, panelX, panelY, panelWidth, panelHeight, "panel"));

  const headerFrame = scene.add
    .rectangle(panelX + 18, panelY + 18, panelWidth - 36, 86, V2Color.surface.card.value, 1)
    .setOrigin(0)
    .setStrokeStyle(1, V2Color.status.success.value, 0.95);
  panel.add(headerFrame);
  panel.add(
    scene.add.text(panelX + 36, panelY + 32, "AFTER ACTION REPORT", {
      ...mutedLabelStyle,
      color: V2Color.text.dim.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  const outcomeText = scene.add.text(panelX + 36, panelY + 51, "", {
    ...labelStyle,
    color: V2Color.status.success.hex,
    fontSize: "34px",
    fontStyle: "bold"
  });
  const scenarioText = scene.add.text(panelX + 260, panelY + 60, "", {
    ...mutedLabelStyle,
    fontSize: "17px",
    fontStyle: "bold"
  });

  panel.add(outcomeText);
  panel.add(scenarioText);

  const finalMetric = createMetricCard(scene, panel, panelX + 600, panelY + 34, 116, "FINAL");
  const rollMetric = createMetricCard(scene, panel, panelX + 730, panelY + 34, 96, "ROLL");
  const baseMetric = createMetricCard(scene, panel, panelX + 840, panelY + 34, 104, "BASE");

  const comparisonX = panelX + 28;
  const comparisonY = panelY + 126;
  const comparisonWidth = 586;
  const comparisonHeight = 400;

  panel.add(
    scene.add
      .rectangle(comparisonX, comparisonY, comparisonWidth, comparisonHeight, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
  );
  panel.add(
    scene.add.text(comparisonX + 18, comparisonY + 18, "SKILL COMPARISON", {
      ...labelStyle,
      fontSize: "20px",
      fontStyle: "bold"
    })
  );
  const skillComparison = buildSkillComparison(scene, panel, comparisonX, comparisonY, comparisonWidth, comparisonHeight);

  const summaryX = panelX + 640;
  const summaryY = panelY + 126;
  const summaryWidth = 332;
  const summaryHeight = 400;

  panel.add(
    scene.add
      .rectangle(summaryX, summaryY, summaryWidth, summaryHeight, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
  );
  panel.add(
    scene.add.text(summaryX + 18, summaryY + 18, "MISSION ACCOUNTING", {
      ...labelStyle,
      fontSize: "20px",
      fontStyle: "bold"
    })
  );
  panel.add(
    scene.add.text(summaryX + 18, summaryY + 58, "TEAM", {
      ...labelStyle,
      color: V2Color.border.active.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  const teamText = scene.add.text(summaryX + 18, summaryY + 78, "", {
    ...mutedLabelStyle,
    fontSize: "16px",
    wordWrap: {
      width: summaryWidth - 36
    }
  });

  panel.add(teamText);
  panel.add(
    scene.add.text(summaryX + 18, summaryY + 126, "CONTRIBUTIONS", {
      ...labelStyle,
      color: V2Color.border.active.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  const contributionsText = scene.add.text(summaryX + 18, summaryY + 146, "", {
    ...mutedLabelStyle,
    fontSize: "15px",
    lineSpacing: 6,
    wordWrap: {
      width: summaryWidth - 36
    }
  });

  panel.add(contributionsText);
  panel.add(
    scene.add.text(summaryX + 18, summaryY + 222, "REWARDS", {
      ...labelStyle,
      color: V2Color.border.active.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  const rewardsText = scene.add.text(summaryX + 18, summaryY + 242, "", {
    ...mutedLabelStyle,
    fontSize: "16px"
  });

  panel.add(rewardsText);
  panel.add(
    scene.add.text(summaryX + 18, summaryY + 278, "INJURIES", {
      ...labelStyle,
      color: V2Color.border.active.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  const injuriesText = scene.add.text(summaryX + 18, summaryY + 298, "", {
    ...mutedLabelStyle,
    fontSize: "15px",
    wordWrap: {
      width: summaryWidth - 36
    }
  });

  panel.add(injuriesText);

  const dismissButton = scene.add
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

  dismissButton.on("pointerup", onDismissClicked);
  panel.add(dismissButton);

  return {
    root: panel,
    headerFrame,
    outcomeText,
    scenarioText,
    finalMetric,
    rollMetric,
    baseMetric,
    skillComparison,
    teamText,
    contributionsText,
    rewardsText,
    injuriesText
  };
}

function createMetricCard(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  x: number,
  y: number,
  width: number,
  label: string
): ResultMetricCardView {
  parent.add(
    scene.add
      .rectangle(x, y, width, 50, V2Color.surface.slot.value, 0.98)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.72)
  );
  parent.add(
    scene.add.text(x + 12, y + 8, label, {
      ...mutedLabelStyle,
      color: V2Color.text.dim.hex,
      fontSize: "10px",
      fontStyle: "bold"
    })
  );
  const valueText = scene.add.text(x + 12, y + 24, "", {
    ...labelStyle,
    color: V2Color.text.primary.hex,
    fontSize: "20px",
    fontStyle: "bold"
  });

  parent.add(valueText);
  return { valueText };
}

function buildSkillComparison(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  x: number,
  y: number,
  width: number,
  height: number
): ResultSkillComparisonView {
  const centerX = x + width / 2;
  const centerY = y + height / 2 + 28;
  const radius = 118;
  const graphics = scene.add.graphics();
  const labelTexts: Phaser.GameObjects.Text[] = [];

  parent.add(graphics);
  parent.add(
    scene.add.rectangle(x + 20, y + 54, 12, 12, V2Color.status.pending.value, 0.55).setOrigin(0)
  );
  parent.add(
    scene.add.text(x + 38, y + 51, "REQUIRED", {
      ...mutedLabelStyle,
      color: V2Color.status.pending.hex,
      fontSize: "11px",
      fontStyle: "bold"
    })
  );
  parent.add(
    scene.add.rectangle(x + 124, y + 54, 12, 12, V2Color.status.success.value, 0.55).setOrigin(0)
  );
  parent.add(
    scene.add.text(x + 142, y + 51, "TEAM", {
      ...mutedLabelStyle,
      color: V2Color.status.success.hex,
      fontSize: "11px",
      fontStyle: "bold"
    })
  );
  parent.add(
    scene.add.rectangle(x + 198, y + 54, 12, 12, V2Color.border.accent.value, 1).setOrigin(0)
  );
  parent.add(
    scene.add.text(x + 216, y + 51, "OVERLAP", {
      ...mutedLabelStyle,
      color: V2Color.border.accent.hex,
      fontSize: "11px",
      fontStyle: "bold"
    })
  );

  SKILLS.forEach((_skill, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / SKILLS.length;
    const labelX = centerX + Math.cos(angle) * (radius + 58);
    const labelY = centerY + Math.sin(angle) * (radius + 42);
    const labelOriginX = Math.cos(angle) > 0.35 ? 1 : Math.cos(angle) < -0.35 ? 0 : 0.5;
    const labelText = scene.add
      .text(labelX, labelY, "", {
        ...mutedLabelStyle,
        align: "center",
        color: V2Color.text.muted.hex,
        fixedWidth: 98,
        fontSize: "11px",
        fontStyle: "bold",
        lineSpacing: 2
      })
      .setOrigin(labelOriginX, 0.5);

    parent.add(labelText);
    labelTexts.push(labelText);
  });

  return {
    centerX,
    centerY,
    graphics,
    labelTexts,
    radius
  };
}

function drawSkillComparison(view: ResultSkillComparisonView, result: MissionResolutionResult): void {
  const graphics = view.graphics;
  const maxValue = Math.max(
    10,
    ...SKILLS.flatMap((skill) => [
      result.skillComparison.required[skill],
      result.skillComparison.team[skill]
    ])
  );
  const requiredPoints = SKILLS.map((skill, index) =>
    getRadarPoint(view.centerX, view.centerY, view.radius, index, result.skillComparison.required[skill], maxValue)
  );
  const teamPoints = SKILLS.map((skill, index) =>
    getRadarPoint(view.centerX, view.centerY, view.radius, index, result.skillComparison.team[skill], maxValue)
  );
  const overlapPoints = SKILLS.map((skill, index) =>
    getRadarPoint(
      view.centerX,
      view.centerY,
      view.radius,
      index,
      Math.min(result.skillComparison.required[skill], result.skillComparison.team[skill]),
      maxValue
    )
  );

  graphics.clear();
  graphics.lineStyle(1, V2Color.border.subtle.value, 0.72);
  [0.25, 0.5, 0.75, 1].forEach((ring) => {
    const points = SKILLS.map((_skill, index) =>
      getRadarPoint(view.centerX, view.centerY, view.radius, index, ring * maxValue, maxValue)
    );

    drawRadarPolygon(graphics, points);
    graphics.strokePath();
  });
  SKILLS.forEach((_skill, index) => {
    const outerPoint = getRadarPoint(view.centerX, view.centerY, view.radius, index, maxValue, maxValue);

    graphics.lineStyle(1, V2Color.border.subtle.value, 0.44);
    graphics.beginPath();
    graphics.moveTo(view.centerX, view.centerY);
    graphics.lineTo(outerPoint.x, outerPoint.y);
    graphics.strokePath();
  });

  graphics.fillStyle(V2Color.status.pending.value, 0.24);
  graphics.lineStyle(3, V2Color.status.pending.value, 0.9);
  drawRadarPolygon(graphics, requiredPoints);
  graphics.fillPath();
  graphics.strokePath();

  graphics.fillStyle(V2Color.status.success.value, 0.22);
  graphics.lineStyle(3, V2Color.status.success.value, 0.9);
  drawRadarPolygon(graphics, teamPoints);
  graphics.fillPath();
  graphics.strokePath();

  graphics.fillStyle(V2Color.border.accent.value, 0.92);
  graphics.lineStyle(2, V2Color.text.primary.value, 0.32);
  drawRadarPolygon(graphics, overlapPoints);
  graphics.fillPath();
  graphics.strokePath();

  SKILLS.forEach((skill, index) => {
    view.labelTexts[index]?.setText(
      `${formatSkill(skill).toUpperCase()}\nR ${result.skillComparison.required[skill]}  T ${result.skillComparison.team[skill]}`
    );
  });
}
