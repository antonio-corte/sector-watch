import Phaser from "phaser";

import { canIncreaseSkill } from "../../systems/levelUpSystem";
import { SKILLS, type Skill, type SkillSet } from "../../types/content";
import { getLogicalGameSize } from "../renderResolution";
import {
  drawV2Panel,
  V2Color,
  V2TextStyle,
  type ColorToken
} from "../visualTheme";

/**
 * Level-up panel — extracted from GameplayScene per T41.
 *
 * Two mutually-exclusive view states share the chrome:
 *   - "empty"   — no eligible level-ups remain; "START NEXT SHIFT" CTA.
 *   - "active"  — one hero has pending level-ups; player picks a skill axis.
 *
 * Pooling: all child GameObjects are constructed exactly once on first
 * `show()`. Subsequent shows mutate text / colors / texture / interactivity
 * in place. `hide()` calls `setVisible(false)` on the root container; the
 * pool persists for the life of the panel handle.
 *
 * Callbacks invert control: when a skill button is clicked or the
 * "start next shift" button is pressed, the panel calls back into the scene
 * via `callbacks.onSelectSkill` / `callbacks.onStartNextShift`. The panel
 * itself does not touch runtime state.
 */

const labelStyle = V2TextStyle.label;
const mutedLabelStyle = V2TextStyle.muted;

export type LevelUpPanelDataEmpty = {
  kind: "empty";
};

export type LevelUpPanelDataActive = {
  kind: "active";
  heroId: string;
  codename: string;
  accentColor: ColorToken;
  textureKey: string;
  currentLevel: number;
  pendingLevelUps: number;
  currentSkills: SkillSet;
};

export type LevelUpPanelData = LevelUpPanelDataEmpty | LevelUpPanelDataActive;

export type LevelUpPanelCallbacks = {
  /** Invoked when the player picks a skill button on the active hero. */
  onSelectSkill: (heroId: string, skill: Skill) => void;
  /** Invoked when the player presses the "start next shift" button on the empty state. */
  onStartNextShift: () => void;
};

export type LevelUpPanelOptions = {
  /**
   * A texture key guaranteed to be loaded at panel-build time. The active
   * hero's level-up texture replaces this on every `show("active", …)`.
   * Used only so the Image GameObject can be constructed; never displayed.
   */
  placeholderTextureKey: string;
};

export type LevelUpPanelHandle = {
  show: (data: LevelUpPanelData) => void;
  hide: () => void;
  destroy: () => void;
};

type LevelUpPanelView = {
  root: Phaser.GameObjects.Container;
  emptyContainer: Phaser.GameObjects.Container;
  activeContainer: Phaser.GameObjects.Container;
  activeBorder: Phaser.GameObjects.Rectangle;
  activeImage: Phaser.GameObjects.Image;
  activeImageMask: Phaser.GameObjects.Graphics;
  advancementText: Phaser.GameObjects.Text;
  codenameText: Phaser.GameObjects.Text;
  levelText: Phaser.GameObjects.Text;
  choicesText: Phaser.GameObjects.Text;
  skillButtons: Phaser.GameObjects.Text[];
  artX: number;
  artY: number;
  artWidth: number;
  artHeight: number;
};

/** Local-scope title-case helper for skill axis labels (e.g., "Combat"). */
function formatSkill(skill: string): string {
  return skill.charAt(0).toUpperCase() + skill.slice(1);
}

export function createLevelUpPanel(
  scene: Phaser.Scene,
  callbacks: LevelUpPanelCallbacks,
  options: LevelUpPanelOptions
): LevelUpPanelHandle {
  // Skill button click handlers read this mutable cell at invoke time so
  // they dispatch against the hero shown by the most recent populate call,
  // not the one captured at build time.
  let activeHeroId: string | undefined;

  const view = buildLevelUpPanel(scene, options.placeholderTextureKey, (skill) => {
    if (activeHeroId) {
      callbacks.onSelectSkill(activeHeroId, skill);
    }
  }, callbacks.onStartNextShift);

  const populate = (data: LevelUpPanelData): void => {
    if (data.kind === "empty") {
      activeHeroId = undefined;
      view.emptyContainer.setVisible(true);
      view.activeContainer.setVisible(false);
      // Disable skill buttons so a stale enabled state can't be clicked.
      view.skillButtons.forEach((button) => button.disableInteractive());
      return;
    }

    activeHeroId = data.heroId;
    view.emptyContainer.setVisible(false);
    view.activeContainer.setVisible(true);

    const sourceImage = scene.textures.get(data.textureKey).getSourceImage() as {
      width: number;
      height: number;
    };
    const textureScale = Math.min(
      (view.artWidth - 16) / sourceImage.width,
      (view.artHeight - 16) / sourceImage.height
    );

    view.activeBorder.setStrokeStyle(1, data.accentColor.value, 0.88);
    view.activeImage.setTexture(data.textureKey).setScale(textureScale);
    view.advancementText.setColor(data.accentColor.hex);
    view.codenameText.setText(data.codename.toUpperCase()).setColor(data.accentColor.hex);
    view.levelText.setText(`LEVEL ${data.currentLevel} -> ${data.currentLevel + 1}`);
    view.choicesText.setText(`CHOICES ${data.pendingLevelUps}`).setColor(data.accentColor.hex);

    SKILLS.forEach((skill, index) => {
      const button = view.skillButtons[index];

      if (!button) {
        return;
      }

      const canIncrease = canIncreaseSkill(data.currentSkills, skill);
      const nextValue = canIncrease ? `${data.currentSkills[skill] + 1}` : "CAP";

      button
        .setText(`${formatSkill(skill).toUpperCase()}   ${data.currentSkills[skill]} -> ${nextValue}`)
        .setBackgroundColor(canIncrease ? V2Color.surface.control.hex : V2Color.surface.controlDisabled.hex)
        .setColor(canIncrease ? V2Color.text.primary.hex : V2Color.text.dim.hex);

      if (canIncrease) {
        button.setInteractive({ useHandCursor: true });
      } else {
        button.disableInteractive();
      }
    });
  };

  return {
    show: (data) => {
      populate(data);
      view.root.setVisible(true);
    },
    hide: () => {
      view.root.setVisible(false);
      activeHeroId = undefined;
    },
    destroy: () => {
      view.root.destroy();
    }
  };
}

function buildLevelUpPanel(
  scene: Phaser.Scene,
  placeholderTextureKey: string,
  onSkillSelected: (skill: Skill) => void,
  onStartNextShift: () => void
): LevelUpPanelView {
  const { width, height } = getLogicalGameSize();
  const panelWidth = 1000;
  const panelHeight = 620;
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
      .rectangle(panelX + 18, panelY + 18, panelWidth - 36, 86, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.accent.value, 0.92)
  );
  root.add(
    scene.add.text(panelX + 40, panelY + 34, "PROGRESSION DOSSIER", {
      ...mutedLabelStyle,
      color: V2Color.text.dim.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  root.add(
    scene.add.text(panelX + 40, panelY + 54, "LEVEL-UP REVIEW", {
      ...labelStyle,
      fontSize: "28px",
      fontStyle: "bold"
    })
  );

  // Empty state — shown when there are no eligible level-ups remaining.
  const emptyContainer = scene.add.container(0, 0);

  emptyContainer.add(
    scene.add
      .rectangle(panelX + 40, panelY + 136, panelWidth - 80, 220, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.78)
  );
  emptyContainer.add(
    scene.add.text(panelX + 72, panelY + 196, "NO LEVEL-UPS AVAILABLE", {
      ...labelStyle,
      color: V2Color.border.active.hex,
      fontSize: "24px",
      fontStyle: "bold"
    })
  );
  emptyContainer.add(
    scene.add.text(panelX + 72, panelY + 238, "All eligible advancement choices have been resolved for this shift.", {
      ...mutedLabelStyle,
      fontSize: "18px",
      wordWrap: {
        width: panelWidth - 144
      }
    })
  );
  emptyContainer.add(createDoneButton(scene, panelX + panelWidth - 148, panelY + panelHeight - 62, onStartNextShift));
  root.add(emptyContainer);

  // Active state — populated per-hero on each open via populateLevelUpPanel.
  // Build with placeholder texture/text; the populate phase mutates everything.
  const artX = panelX + 40;
  const artY = panelY + 134;
  const artWidth = 360;
  const artHeight = 468;
  const skillPanelX = panelX + 430;
  const skillPanelY = artY;
  const skillPanelWidth = 530;
  const skillPanelHeight = artHeight;
  const activeContainer = scene.add.container(0, 0);
  const activeBorder = scene.add
    .rectangle(artX, artY, artWidth, artHeight, V2Color.surface.card.value, 1)
    .setOrigin(0)
    .setStrokeStyle(1, V2Color.border.standard.value, 0.88);
  const activeImageMask = scene.add
    .graphics()
    .fillStyle(V2Color.utility.opaqueWhite.value, 1)
    .fillRect(artX + 8, artY + 8, artWidth - 16, artHeight - 16)
    .setVisible(false);
  const activeImage = scene.add
    .image(artX + artWidth / 2, artY + artHeight / 2, placeholderTextureKey)
    .setMask(activeImageMask.createGeometryMask());

  activeContainer.add(activeBorder);
  activeContainer.add(activeImageMask);
  activeContainer.add(activeImage);
  activeContainer.add(
    scene.add
      .rectangle(artX + 8, artY + 8, artWidth - 16, 42, V2Color.background.scrim.value, 0.7)
      .setOrigin(0)
  );
  const advancementText = scene.add.text(artX + 22, artY + 20, "ADVANCEMENT READY", {
    ...mutedLabelStyle,
    color: V2Color.text.dim.hex,
    fontSize: "12px",
    fontStyle: "bold"
  });

  activeContainer.add(advancementText);
  activeContainer.add(
    scene.add
      .rectangle(artX + 8, artY + artHeight - 72, artWidth - 16, 64, V2Color.background.scrim.value, 0.78)
      .setOrigin(0)
  );
  const codenameText = scene.add.text(artX + 22, artY + artHeight - 60, "", {
    ...labelStyle,
    fontSize: "24px",
    fontStyle: "bold"
  });

  activeContainer.add(codenameText);
  const levelText = scene.add.text(artX + 22, artY + artHeight - 30, "", {
    ...labelStyle,
    fontSize: "17px",
    fontStyle: "bold"
  });

  activeContainer.add(levelText);
  const choicesText = scene.add.text(artX + artWidth - 140, artY + artHeight - 30, "", {
    ...mutedLabelStyle,
    align: "right",
    fontSize: "13px",
    fontStyle: "bold",
    fixedWidth: 118
  });

  activeContainer.add(choicesText);
  activeContainer.add(
    scene.add
      .rectangle(skillPanelX, skillPanelY, skillPanelWidth, skillPanelHeight, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.78)
  );
  activeContainer.add(
    scene.add.text(skillPanelX + 24, skillPanelY + 24, "SKILL AUTHORIZATION", {
      ...labelStyle,
      fontSize: "20px",
      fontStyle: "bold"
    })
  );
  activeContainer.add(
    scene.add.text(skillPanelX + 24, skillPanelY + 50, "Choose one skill increase. Skills at 10 are locked.", {
      ...mutedLabelStyle,
      fontSize: "14px",
      wordWrap: {
        width: skillPanelWidth - 48
      }
    })
  );

  const skillButtons: Phaser.GameObjects.Text[] = SKILLS.map((skill, index) => {
    const buttonY = skillPanelY + 92 + index * 58;
    const button = scene.add
      .text(skillPanelX + 24, buttonY, "", {
        ...mutedLabelStyle,
        align: "left",
        fixedWidth: skillPanelWidth - 48,
        fontSize: "16px",
        fontStyle: "bold",
        padding: {
          x: 14,
          y: 8
        }
      })
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });

    button.on("pointerdown", () => {
      onSkillSelected(skill);
    });

    activeContainer.add(button);
    return button;
  });

  root.add(activeContainer);
  root.setVisible(false);

  return {
    root,
    emptyContainer,
    activeContainer,
    activeBorder,
    activeImage,
    activeImageMask,
    advancementText,
    codenameText,
    levelText,
    choicesText,
    skillButtons,
    artX,
    artY,
    artWidth,
    artHeight
  };
}

function createDoneButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  onClick: () => void
): Phaser.GameObjects.Text {
  const doneButton = scene.add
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

  doneButton.on("pointerdown", onClick);

  return doneButton;
}
