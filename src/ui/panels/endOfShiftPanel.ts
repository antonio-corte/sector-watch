import Phaser from "phaser";

import type { ShiftMetrics } from "../../systems/shiftMetrics";
import { getLogicalGameSize } from "../renderResolution";
import { drawV2Panel, V2Color, V2TextStyle } from "../visualTheme";

/**
 * End-of-shift summary panel — extracted from GameplayScene per T41.
 *
 * Single view state. Displays the shift grade badge, score, 7 metric cards
 * (successes / failures / misses / XP / bond / injuries / pending level-ups),
 * and a continue button whose label and dispatch flip based on whether the
 * shift has pending level-ups.
 *
 * Pooling: chrome + 7 metric-card frames + grade-badge frame + continue
 * button are all built exactly once on first `show()`. Subsequent shows
 * mutate the score text, swap the grade-badge texture, set the 7 value
 * texts (with conditional colors on the injuries / pending-level-ups
 * cards), and update the continue-button label. `hide()` calls
 * `setVisible(false)`.
 *
 * Callbacks invert control: when the continue button is pressed, the
 * panel calls `callbacks.onContinueToLevelUp` (when `data.pendingLevelUps`
 * was > 0 on the most recent `show()`) or `callbacks.onStartNextShift`.
 * The panel itself does not touch runtime state.
 */

const labelStyle = V2TextStyle.label;
const mutedLabelStyle = V2TextStyle.muted;

export type EndOfShiftPanelData = {
  shiftScore: number;
  gradeBadgeTextureKey: string;
  shiftMetrics: ShiftMetrics;
  pendingLevelUps: number;
};

export type EndOfShiftPanelCallbacks = {
  /** Invoked on continue-button press when the most recent show() had `pendingLevelUps > 0`. */
  onContinueToLevelUp: () => void;
  /** Invoked on continue-button press when the most recent show() had `pendingLevelUps === 0`. */
  onStartNextShift: () => void;
};

export type EndOfShiftPanelOptions = {
  /**
   * A texture key guaranteed to be loaded at panel-build time. The actual
   * grade badge texture replaces this on every `show()`. Used only so the
   * Image GameObject can be constructed; never displayed.
   */
  placeholderGradeBadgeTextureKey: string;
};

export type EndOfShiftPanelHandle = {
  show: (data: EndOfShiftPanelData) => void;
  hide: () => void;
  destroy: () => void;
};

type EndOfShiftPanelView = {
  root: Phaser.GameObjects.Container;
  scoreText: Phaser.GameObjects.Text;
  gradeBadge: Phaser.GameObjects.Image;
  successesValue: Phaser.GameObjects.Text;
  failuresValue: Phaser.GameObjects.Text;
  missesValue: Phaser.GameObjects.Text;
  xpGainedValue: Phaser.GameObjects.Text;
  bondProgressValue: Phaser.GameObjects.Text;
  injuriesValue: Phaser.GameObjects.Text;
  pendingLevelUpsValue: Phaser.GameObjects.Text;
  continueButton: Phaser.GameObjects.Text;
};

export function createEndOfShiftPanel(
  scene: Phaser.Scene,
  callbacks: EndOfShiftPanelCallbacks,
  options: EndOfShiftPanelOptions
): EndOfShiftPanelHandle {
  // Captured at populate time so the pooled continue-button click handler
  // can dispatch to the right flow without binding via closure to a stale
  // snapshot.
  let pendingLevelUpsAtLastShow = 0;

  const view = buildEndOfShiftPanel(scene, options.placeholderGradeBadgeTextureKey, () => {
    if (pendingLevelUpsAtLastShow > 0) {
      callbacks.onContinueToLevelUp();
    } else {
      callbacks.onStartNextShift();
    }
  });

  const populate = (data: EndOfShiftPanelData): void => {
    pendingLevelUpsAtLastShow = data.pendingLevelUps;

    view.scoreText.setText(`SCORE ${data.shiftScore}`);
    view.gradeBadge.setTexture(data.gradeBadgeTextureKey).setDisplaySize(68, 68);

    view.successesValue.setText(String(data.shiftMetrics.successes)).setColor(V2Color.status.success.hex);
    view.failuresValue.setText(String(data.shiftMetrics.failures)).setColor(V2Color.status.danger.hex);
    view.missesValue.setText(String(data.shiftMetrics.misses)).setColor(V2Color.status.warning.hex);
    view.xpGainedValue.setText(String(data.shiftMetrics.xpGained)).setColor(V2Color.text.primary.hex);
    view.bondProgressValue.setText(String(data.shiftMetrics.bondProgressGained)).setColor(V2Color.border.accent.hex);
    view.injuriesValue
      .setText(String(data.shiftMetrics.totalInjuries))
      .setColor(data.shiftMetrics.totalInjuries > 0 ? V2Color.status.warning.hex : V2Color.text.primary.hex);
    view.pendingLevelUpsValue
      .setText(String(data.pendingLevelUps))
      .setColor(data.pendingLevelUps > 0 ? V2Color.heroAccent.daystar.hex : V2Color.text.primary.hex);

    view.continueButton.setText(data.pendingLevelUps > 0 ? "CONTINUE TO LEVEL UP" : "START NEXT SHIFT");
  };

  return {
    show: (data) => {
      populate(data);
      view.root.setVisible(true);
    },
    hide: () => {
      view.root.setVisible(false);
    },
    destroy: () => {
      view.root.destroy();
    }
  };
}

function buildEndOfShiftPanel(
  scene: Phaser.Scene,
  placeholderGradeBadgeTextureKey: string,
  onContinueClicked: () => void
): EndOfShiftPanelView {
  const { width, height } = getLogicalGameSize();
  const panelWidth = 900;
  const panelHeight = 540;
  const panelX = (width - panelWidth) / 2;
  const panelY = (height - panelHeight) / 2;
  const root = scene.add.container(0, 0).setDepth(1300);

  root.add(
    scene.add
      .rectangle(0, 0, width, height, V2Color.background.scrim.value, 0.72)
      .setOrigin(0)
      .setInteractive()
  );
  root.add(drawV2Panel(scene, panelX, panelY, panelWidth, panelHeight, "panel"));
  root.add(
    scene.add
      .rectangle(panelX + 18, panelY + 18, panelWidth - 36, 92, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.accent.value, 0.92)
  );
  root.add(
    scene.add.text(panelX + 40, panelY + 36, "SHIFT REPORT", {
      ...mutedLabelStyle,
      color: V2Color.text.dim.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  root.add(
    scene.add.text(panelX + 40, panelY + 56, "END OF WATCH SUMMARY", {
      ...labelStyle,
      fontSize: "28px",
      fontStyle: "bold"
    })
  );
  root.add(
    scene.add
      .rectangle(panelX + panelWidth - 274, panelY + 28, 234, 72, V2Color.background.scrim.value, 0.86)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.heroAccent.daystar.value, 0.86)
  );
  root.add(
    scene.add.text(panelX + panelWidth - 256, panelY + 42, "SHIFT GRADE", {
      ...mutedLabelStyle,
      color: V2Color.text.dim.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  const scoreText = scene.add.text(panelX + panelWidth - 256, panelY + 64, "", {
    ...labelStyle,
    color: V2Color.heroAccent.daystar.hex,
    fontSize: "18px",
    fontStyle: "bold"
  });

  root.add(scoreText);

  const gradeBadge = scene.add
    .image(panelX + panelWidth - 82, panelY + 64, placeholderGradeBadgeTextureKey)
    .setDisplaySize(68, 68);

  root.add(gradeBadge);

  const missionCardsRowY = panelY + 140;
  const missionCardWidth = 242;
  const missionCardHeight = 108;
  const successesValue = createMetricCardSlot(
    scene,
    root,
    panelX + 40,
    missionCardsRowY,
    missionCardWidth,
    missionCardHeight,
    "SUCCESSES"
  );
  const failuresValue = createMetricCardSlot(
    scene,
    root,
    panelX + 40 + 274,
    missionCardsRowY,
    missionCardWidth,
    missionCardHeight,
    "FAILURES"
  );
  const missesValue = createMetricCardSlot(
    scene,
    root,
    panelX + 40 + 274 * 2,
    missionCardsRowY,
    missionCardWidth,
    missionCardHeight,
    "MISSES"
  );

  const secondaryRowY = panelY + 278;
  const secondaryCardWidth = 242;
  const secondaryCardHeight = 96;
  const xpGainedValue = createMetricCardSlot(
    scene,
    root,
    panelX + 40,
    secondaryRowY,
    secondaryCardWidth,
    secondaryCardHeight,
    "XP GAINED"
  );
  const bondProgressValue = createMetricCardSlot(
    scene,
    root,
    panelX + 314,
    secondaryRowY,
    secondaryCardWidth,
    secondaryCardHeight,
    "BOND PROGRESS"
  );
  const injuriesValue = createMetricCardSlot(
    scene,
    root,
    panelX + 588,
    secondaryRowY,
    secondaryCardWidth,
    secondaryCardHeight,
    "TOTAL INJURIES"
  );

  const pendingLevelUpsValue = createMetricCardSlot(
    scene,
    root,
    panelX + 40,
    panelY + 402,
    516,
    74,
    "PENDING LEVEL-UPS"
  );

  const continueButton = scene.add
    .text(panelX + panelWidth - 164, panelY + panelHeight - 70, "", {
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

  continueButton.on("pointerdown", () => {
    // Hide first; the callback path drives the next flow.
    root.setVisible(false);
    onContinueClicked();
  });

  root.add(continueButton);
  root.setVisible(false);

  return {
    root,
    scoreText,
    gradeBadge,
    successesValue,
    failuresValue,
    missesValue,
    xpGainedValue,
    bondProgressValue,
    injuriesValue,
    pendingLevelUpsValue,
    continueButton
  };
}

function createMetricCardSlot(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string
): Phaser.GameObjects.Text {
  parent.add(
    scene.add
      .rectangle(x, y, width, height, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.78)
  );
  parent.add(
    scene.add.rectangle(x, y, 4, height, V2Color.border.accent.value, 0.84).setOrigin(0)
  );
  parent.add(
    scene.add.text(x + 18, y + 16, label, {
      ...mutedLabelStyle,
      color: V2Color.text.dim.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  const valueText = scene.add.text(x + 18, y + 40, "", {
    ...labelStyle,
    color: V2Color.text.primary.hex,
    fontSize: height > 80 ? "34px" : "26px",
    fontStyle: "bold"
  });

  parent.add(valueText);
  return valueText;
}
