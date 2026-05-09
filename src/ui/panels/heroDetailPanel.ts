import Phaser from "phaser";

import { SKILLS, type SkillSet } from "../../types/content";
import { drawRadarPolygon, getRadarPoint } from "../radar";
import { getLogicalGameSize } from "../renderResolution";
import {
  drawV2Panel,
  V2Color,
  V2TextStyle,
  type ColorToken
} from "../visualTheme";

/**
 * Hero detail (HR dossier) panel — extracted from GameplayScene per T41.
 *
 * Single view state: a personnel dossier showing the hero's bio art,
 * skill profile (radar with optional injury overlay), level/XP, status
 * badge, passive tags, medical status, and bond records.
 *
 * Pooling: chrome + skill-radar geometry + all info-section text slots
 * are constructed once on first `show()`. Subsequent shows mutate the
 * captured Text/Image/Rectangle refs and redraw the radar. `hide()` calls
 * `setVisible(false)`.
 *
 * Callbacks invert control: the close button calls `callbacks.onClose`.
 * The panel itself does not touch runtime state.
 */

const labelStyle = V2TextStyle.label;
const mutedLabelStyle = V2TextStyle.muted;

/** The hero-detail radar always normalizes against the locked 1-10 skill range. */
const HERO_DETAIL_RADAR_MAX = 10;

export type HeroDetailPanelData = {
  codename: string;
  accentColor: ColorToken;
  level: number;
  xpLabel: string;
  displayState: string;
  statusColor: number;
  statusTextColor: string;
  bioTextureKey: string;
  effectiveSkills: SkillSet;
  baseSkills: SkillSet;
  /** Show the desaturated base-skill polygon under the effective polygon (true when injured). */
  showBaseOverlay: boolean;
  passiveTags: readonly string[];
  injuryCountLabel: string;
  bondSummary: string;
};

export type HeroDetailPanelCallbacks = {
  onClose: () => void;
};

export type HeroDetailPanelOptions = {
  /**
   * A texture key guaranteed to be loaded at panel-build time. The actual
   * hero bio texture replaces this on every `show()`. Used only so the
   * Image GameObject can be constructed; never displayed.
   */
  placeholderBioTextureKey: string;
};

export type HeroDetailPanelHandle = {
  show: (data: HeroDetailPanelData) => void;
  hide: () => void;
  destroy: () => void;
};

type HeroDetailRadarView = {
  centerX: number;
  centerY: number;
  graphics: Phaser.GameObjects.Graphics;
  radius: number;
  valueTexts: Phaser.GameObjects.Text[];
};

type HeroDetailPanelView = {
  root: Phaser.GameObjects.Container;
  codenameText: Phaser.GameObjects.Text;
  levelXpText: Phaser.GameObjects.Text;
  statusBadge: Phaser.GameObjects.Rectangle;
  statusText: Phaser.GameObjects.Text;
  bioBorder: Phaser.GameObjects.Rectangle;
  bioImage: Phaser.GameObjects.Image;
  radar: HeroDetailRadarView;
  passiveHeadingText: Phaser.GameObjects.Text;
  passiveTagsText: Phaser.GameObjects.Text;
  medicalHeadingText: Phaser.GameObjects.Text;
  medicalStatusText: Phaser.GameObjects.Text;
  bondHeadingText: Phaser.GameObjects.Text;
  bondRecordsText: Phaser.GameObjects.Text;
};

function formatSkill(skill: string): string {
  return skill.charAt(0).toUpperCase() + skill.slice(1);
}

export function createHeroDetailPanel(
  scene: Phaser.Scene,
  callbacks: HeroDetailPanelCallbacks,
  options: HeroDetailPanelOptions
): HeroDetailPanelHandle {
  const view = buildHeroDetailPanel(scene, options.placeholderBioTextureKey, callbacks.onClose);

  const populate = (data: HeroDetailPanelData): void => {
    view.codenameText.setText(data.codename.toUpperCase()).setColor(data.accentColor.hex);
    view.levelXpText.setText(`LV ${data.level}  /  ${data.xpLabel}`);
    view.statusBadge.setFillStyle(data.statusColor, 1);
    view.statusText.setText(data.displayState.toUpperCase()).setColor(data.statusTextColor);
    view.bioBorder.setStrokeStyle(2, data.accentColor.value, 0.92);
    view.bioImage.setTexture(data.bioTextureKey).setDisplaySize(390, 520);
    drawHeroDetailRadar(
      view.radar,
      data.effectiveSkills,
      data.baseSkills,
      data.accentColor.value,
      data.showBaseOverlay
    );
    view.passiveHeadingText.setColor(data.accentColor.hex);
    view.passiveTagsText.setText(data.passiveTags.join(", "));
    view.medicalHeadingText.setColor(data.accentColor.hex);
    view.medicalStatusText.setText(data.injuryCountLabel);
    view.bondHeadingText.setColor(data.accentColor.hex);
    view.bondRecordsText.setText(data.bondSummary);
  };

  return {
    show: (data) => {
      populate(data);
      view.root.setVisible(true).setDepth(1000);
    },
    hide: () => {
      view.root.setVisible(false);
    },
    destroy: () => {
      view.root.destroy();
    }
  };
}

function buildHeroDetailPanel(
  scene: Phaser.Scene,
  placeholderBioTextureKey: string,
  onClose: () => void
): HeroDetailPanelView {
  const { width, height } = getLogicalGameSize();
  const panelWidth = 1040;
  const panelHeight = 610;
  const panelX = (width - panelWidth) / 2;
  const panelY = (height - panelHeight) / 2;
  const panel = scene.add.container(0, 0).setVisible(false).setDepth(1000);

  panel.add(
    scene.add
      .rectangle(0, 0, width, height, V2Color.background.scrim.value, 0.66)
      .setOrigin(0)
      .setInteractive()
  );

  panel.add(drawV2Panel(scene, panelX, panelY, panelWidth, panelHeight, "panel"));
  panel.add(
    scene.add
      .rectangle(panelX + 14, panelY + 14, panelWidth - 28, 48, V2Color.surface.panelInset.value, 0.96)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.subtle.value, 0.9)
  );

  panel.add(
    scene.add.text(panelX + 34, panelY + 24, "PERSONNEL DOSSIER", {
      ...mutedLabelStyle,
      fontSize: "13px",
      fontStyle: "bold"
    })
  );

  const codenameText = scene.add.text(panelX + 34, panelY + 42, "", {
    ...labelStyle,
    fontSize: "30px",
    fontStyle: "bold"
  });

  panel.add(codenameText);

  const levelXpText = scene.add.text(panelX + 330, panelY + 47, "", {
    ...mutedLabelStyle,
    fontSize: "15px",
    fontStyle: "bold"
  });

  panel.add(levelXpText);

  const statusBadgeX = panelX + panelWidth - 320;
  const statusBadgeY = panelY + 26;
  const statusBadge = scene.add
    .rectangle(statusBadgeX, statusBadgeY, 150, 26, V2Color.status.ready.value, 1)
    .setOrigin(0)
    .setStrokeStyle(1, V2Color.utility.opaqueWhite.value, 0.32);
  const statusText = scene.add
    .text(statusBadgeX + 75, statusBadgeY + 13, "", {
      ...labelStyle,
      align: "center",
      color: V2Color.text.primary.hex,
      fontSize: "14px",
      fontStyle: "bold"
    })
    .setOrigin(0.5);

  panel.add(statusBadge);
  panel.add(statusText);

  const closeButton = scene.add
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

  closeButton.on("pointerdown", onClose);
  panel.add(closeButton);

  const bioX = panelX + 34;
  const bioY = panelY + 86;
  const bioWidth = 340;
  const bioHeight = 524;
  const bioBorder = scene.add
    .rectangle(bioX, bioY, bioWidth, bioHeight, V2Color.surface.card.value, 1)
    .setOrigin(0)
    .setStrokeStyle(2, V2Color.border.standard.value, 0.92);

  panel.add(bioBorder);

  const bioMask = scene.add
    .graphics()
    .fillStyle(V2Color.utility.opaqueWhite.value, 1)
    .fillRect(bioX + 8, bioY + 8, bioWidth - 16, bioHeight - 16)
    .setVisible(false);
  const bioImage = scene.add
    .image(bioX + bioWidth / 2, bioY + bioHeight / 2, placeholderBioTextureKey)
    .setDisplaySize(390, 520)
    .setMask(bioMask.createGeometryMask());

  panel.add(bioMask);
  panel.add(bioImage);

  const skillsX = panelX + 398;
  const infoX = panelX + 728;
  const sectionY = panelY + 86;
  const sectionHeight = 524;

  panel.add(
    scene.add
      .rectangle(skillsX, sectionY, 300, sectionHeight, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
  );
  panel.add(
    scene.add.text(skillsX + 18, sectionY + 18, "SKILL PROFILE", {
      ...labelStyle,
      fontSize: "20px",
      fontStyle: "bold"
    })
  );
  const radar = buildHeroDetailRadar(scene, panel, skillsX + 150, sectionY + 268, 116);

  panel.add(
    scene.add
      .rectangle(infoX, sectionY, 302, sectionHeight, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
  );
  panel.add(
    scene.add.text(infoX + 18, sectionY + 18, "HR SUMMARY", {
      ...labelStyle,
      fontSize: "20px",
      fontStyle: "bold"
    })
  );

  const passiveHeadingText = scene.add.text(infoX + 18, sectionY + 62, "PASSIVE TAG BONUS", {
    ...labelStyle,
    fontSize: "14px",
    fontStyle: "bold"
  });
  const passiveTagsText = scene.add.text(infoX + 18, sectionY + 86, "", {
    ...mutedLabelStyle,
    fontSize: "17px",
    lineSpacing: 4,
    wordWrap: {
      width: 260
    }
  });
  const medicalHeadingText = scene.add.text(infoX + 18, sectionY + 164, "MEDICAL STATUS", {
    ...labelStyle,
    fontSize: "14px",
    fontStyle: "bold"
  });
  const medicalStatusText = scene.add.text(infoX + 18, sectionY + 188, "", {
    ...mutedLabelStyle,
    fontSize: "17px",
    wordWrap: {
      width: 260
    }
  });
  const bondHeadingText = scene.add.text(infoX + 18, sectionY + 252, "BOND RECORDS", {
    ...labelStyle,
    fontSize: "14px",
    fontStyle: "bold"
  });
  const bondRecordsText = scene.add.text(infoX + 18, sectionY + 276, "", {
    ...mutedLabelStyle,
    fontSize: "16px",
    lineSpacing: 5,
    wordWrap: {
      width: 260
    }
  });

  panel.add(passiveHeadingText);
  panel.add(passiveTagsText);
  panel.add(medicalHeadingText);
  panel.add(medicalStatusText);
  panel.add(bondHeadingText);
  panel.add(bondRecordsText);

  return {
    root: panel,
    codenameText,
    levelXpText,
    statusBadge,
    statusText,
    bioBorder,
    bioImage,
    radar,
    passiveHeadingText,
    passiveTagsText,
    medicalHeadingText,
    medicalStatusText,
    bondHeadingText,
    bondRecordsText
  };
}

function buildHeroDetailRadar(
  scene: Phaser.Scene,
  panel: Phaser.GameObjects.Container,
  centerX: number,
  centerY: number,
  radius: number
): HeroDetailRadarView {
  const graphics = scene.add.graphics();
  const valueTexts: Phaser.GameObjects.Text[] = [];

  panel.add(graphics);

  SKILLS.forEach((skill, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / SKILLS.length;
    const labelX = centerX + Math.cos(angle) * (radius + 30);
    const labelY = centerY + Math.sin(angle) * (radius + 28);
    const labelOriginX = Math.cos(angle) > 0.35 ? 1 : Math.cos(angle) < -0.35 ? 0 : 0.5;
    const valueText = scene.add
      .text(centerX, centerY, "", {
        ...labelStyle,
        align: "center",
        fontSize: "12px",
        fontStyle: "bold"
      })
      .setOrigin(0.5)
      .setVisible(false);

    panel.add(
      scene.add
        .text(labelX, labelY, formatSkill(skill).toUpperCase(), {
          ...mutedLabelStyle,
          align: "center",
          fontSize: "11px",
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

function drawHeroDetailRadar(
  radar: HeroDetailRadarView,
  effectiveSkills: SkillSet,
  baseSkills: SkillSet,
  accent: number,
  showBaseOverlay: boolean
): void {
  const graphics = radar.graphics;

  graphics.clear();
  radar.valueTexts.forEach((text) => text.setVisible(false));
  graphics.lineStyle(1, V2Color.border.subtle.value, 0.72);
  [0.25, 0.5, 0.75, 1].forEach((ring) => {
    const points = SKILLS.map((_skill, index) =>
      getRadarPoint(radar.centerX, radar.centerY, radar.radius, index, ring * HERO_DETAIL_RADAR_MAX, HERO_DETAIL_RADAR_MAX)
    );

    drawRadarPolygon(graphics, points);
    graphics.strokePath();
  });

  SKILLS.forEach((_skill, index) => {
    const outerPoint = getRadarPoint(
      radar.centerX,
      radar.centerY,
      radar.radius,
      index,
      HERO_DETAIL_RADAR_MAX,
      HERO_DETAIL_RADAR_MAX
    );

    graphics.lineStyle(1, V2Color.border.subtle.value, 0.48);
    graphics.beginPath();
    graphics.moveTo(radar.centerX, radar.centerY);
    graphics.lineTo(outerPoint.x, outerPoint.y);
    graphics.strokePath();
  });

  if (showBaseOverlay) {
    const basePoints = SKILLS.map((skill, index) =>
      getRadarPoint(radar.centerX, radar.centerY, radar.radius, index, baseSkills[skill], HERO_DETAIL_RADAR_MAX)
    );

    graphics.lineStyle(1, V2Color.text.muted.value, 0.42);
    drawRadarPolygon(graphics, basePoints);
    graphics.strokePath();
  }

  const effectivePoints = SKILLS.map((skill, index) =>
    getRadarPoint(radar.centerX, radar.centerY, radar.radius, index, effectiveSkills[skill], HERO_DETAIL_RADAR_MAX)
  );

  graphics.fillStyle(accent, 0.2);
  graphics.lineStyle(3, accent, 0.98);
  drawRadarPolygon(graphics, effectivePoints);
  graphics.fillPath();
  graphics.strokePath();

  SKILLS.forEach((skill, index) => {
    const point = effectivePoints[index];
    const skillValue = effectiveSkills[skill];

    graphics.fillStyle(V2Color.background.scrim.value, 0.92);
    graphics.fillCircle(point.x, point.y, 10);
    graphics.lineStyle(1, skillValue < baseSkills[skill] ? V2Color.status.warning.value : accent, 0.95);
    graphics.strokeCircle(point.x, point.y, 10);
    radar.valueTexts[index].setPosition(point.x, point.y).setText(String(skillValue)).setVisible(true);
  });
}
