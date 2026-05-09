import Phaser from "phaser";

import { SKILLS, SKILL_VALUE_MAX, type RuntimeHero, type SkillSet } from "../../types/content";
import { drawRadarPolygon, getRadarPoint } from "../radar";
import { getLogicalGameSize } from "../renderResolution";
import { aggregateAssignedTeamSkills } from "../teamSkills";
import {
  drawV2Panel,
  V2Color,
  V2TextStyle,
  type ColorToken
} from "../visualTheme";

/**
 * Event inspection panel — extracted from GameplayScene per T41.5.
 *
 * The largest panel by surface area: shows the event's clue text, the team
 * radar (live-updates as heroes are dragged in), 1-3 assignment slots,
 * dispatch and cancel buttons, the paused-shift timer chip, and the
 * distance-band metadata card.
 *
 * Pooling: chrome + max-3 assignment slots + radar geometry + scrollable
 * clue text + buttons + timer chip are constructed once on first `show()`.
 * Subsequent shows mutate text/visibility and reset slot occupancy.
 *
 * Drag-and-drop split: the drag SOURCE (roster card) is owned by the
 * scene. The drop TARGET is owned by this panel. The scene's drag-end
 * handler calls `tryDropHeroAt(hero, x, y)` and the panel decides
 * whether the drop succeeds. Panel notifies the scene of state
 * transitions via callbacks.
 *
 * The panel owns the `assignedHeroIds` Set internally. Scene queries
 * via the callbacks it receives on assign/unassign/dispatch.
 */

const labelStyle = V2TextStyle.label;
const mutedLabelStyle = V2TextStyle.muted;

// The inspection radar caps each axis at the locked skill range — see
// `SKILL_VALUE_MAX` in `src/types/content.ts`. No local copy.

export type EventInspectionPanelData = {
  eventId: string;
  clueText: string;
  /** Pre-formatted distance label, e.g. "NEAR", "MID", "FAR". */
  distanceLabel: string;
  slotCount: 1 | 2 | 3;
  /** Pre-formatted shift-timer label for the paused timer chip, e.g. "08:32". */
  shiftTimerLabel: string;
};

export type InspectionHeroDescriptor = {
  codename: string;
  accentColor: ColorToken;
  /** Asset-manifest texture key resolved by scene; depends on current hero state/injury. */
  portraitTextureKey: string;
};

export type EventInspectionPanelCallbacks = {
  /** Returns true if this hero's current `HeroState` permits assignment (Ready/Injured but not Down/Traveling/etc.). */
  isHeroAssignable: (heroId: string) => boolean;
  /** Returns the hero's effective per-skill values (after injury penalty). Used per-axis for radar totals. */
  getEffectiveHeroSkills: (heroId: string) => SkillSet;
  /** Resolves codename + accent color + portrait texture for a slot's mini display. */
  resolveHeroDescriptor: (heroId: string) => InspectionHeroDescriptor;
  /** Notification: hero was just assigned to a slot. Scene updates roster card alpha + "Pending" state text. */
  onAssign: (heroId: string) => void;
  /** Notification: hero was just removed from a slot. Scene resets roster card alpha + state text. */
  onUnassign: (heroId: string) => void;
  /** Notification: dispatch button was pressed. Scene runs the dispatch flow. */
  onDispatch: (eventId: string, assignedHeroIds: readonly string[]) => void;
  /** Notification: cancel button was pressed. Scene closes inspection and returns to Active mode. */
  onCancel: () => void;
};

export type EventInspectionPanelOptions = {
  /**
   * A texture key guaranteed to be loaded at panel-build time. Used as the
   * placeholder for the assignment-slot mini portrait Image GameObject;
   * always replaced via `setTexture` on assignment.
   */
  placeholderPortraitTextureKey: string;
};

export type EventInspectionPanelHandle = {
  show: (data: EventInspectionPanelData) => void;
  hide: () => void;
  /** True if the panel is currently visible. Used by scene's drag-start guard. */
  isOpen: () => boolean;
  /** True if the panel is currently showing the given event id. Used to skip a redundant re-open. */
  isShowingEvent: (eventId: string) => boolean;
  /** Attempts to drop a hero into the slot under the given world coords. Returns true on success. */
  tryDropHeroAt: (hero: RuntimeHero, worldX: number, worldY: number) => boolean;
  /** Snapshot of currently-assigned hero ids. Used for roster updates before clearAssignments. */
  getAssignedHeroIds: () => readonly string[];
  /** Returns true if the given hero id is currently assigned to a slot. Used for roster card alpha. */
  isHeroAssigned: (heroId: string) => boolean;
  /** Programmatic-clear path: empties all slots and clears the internal assignedHeroIds. Does not fire callbacks. */
  clearAssignments: () => void;
  destroy: () => void;
};

type AssignmentSlotView = {
  assignedHeroId?: string;
  bounds: Phaser.Geom.Rectangle;
  emptyText: Phaser.GameObjects.Text;
  miniContainer: Phaser.GameObjects.Container;
  miniFrame: Phaser.GameObjects.Rectangle;
  miniNameText: Phaser.GameObjects.Text;
  miniPortrait: Phaser.GameObjects.Image;
  removeButton: Phaser.GameObjects.Text;
  root: Phaser.GameObjects.Container;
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

type ScrollTextView = {
  baseY: number;
  height: number;
  hitArea: Phaser.GameObjects.Rectangle;
  maxScroll: number;
  scrollOffset: number;
  textObject: Phaser.GameObjects.Text;
  thumb: Phaser.GameObjects.Rectangle;
  track: Phaser.GameObjects.Rectangle;
  trackHeight: number;
  trackY: number;
};

type EventInspectionPanelView = {
  root: Phaser.GameObjects.Container;
  timerText: Phaser.GameObjects.Text;
  clueText: ScrollTextView;
  distanceValueText: Phaser.GameObjects.Text;
  radar: InspectionTeamRadarView;
  assignmentSlots: AssignmentSlotView[];
  dispatchButton: Phaser.GameObjects.Text;
};

function formatSkill(skill: string): string {
  return skill.charAt(0).toUpperCase() + skill.slice(1);
}

export function createEventInspectionPanel(
  scene: Phaser.Scene,
  callbacks: EventInspectionPanelCallbacks,
  options: EventInspectionPanelOptions
): EventInspectionPanelHandle {
  // Panel-owned set: which heroes are currently assigned to a slot.
  // Lifecycle is bounded by the panel's open/close state.
  const assignedHeroIds = new Set<string>();
  let currentEventId: string | undefined;

  const view = buildEventInspectionPanel(scene, options.placeholderPortraitTextureKey, {
    onSlotRemoveClicked: (slotIndex) => {
      removeFromSlot(slotIndex);
    },
    onDispatchClicked: () => {
      if (currentEventId && assignedHeroIds.size > 0) {
        callbacks.onDispatch(currentEventId, [...assignedHeroIds]);
      }
    },
    onCancelClicked: () => {
      callbacks.onCancel();
    }
  });

  const populateMini = (slot: AssignmentSlotView, hero: RuntimeHero): void => {
    const descriptor = callbacks.resolveHeroDescriptor(hero.id);

    slot.miniFrame.setStrokeStyle(2, descriptor.accentColor.value, 0.9);
    slot.miniPortrait.setTexture(descriptor.portraitTextureKey).setDisplaySize(82, 82);
    slot.miniNameText.setText(descriptor.codename);
    slot.miniContainer.setVisible(true);
  };

  const clearSlot = (slot: AssignmentSlotView): void => {
    slot.assignedHeroId = undefined;
    slot.miniContainer.setVisible(false);
    slot.emptyText.setText("EMPTY");
    slot.emptyText.setColor(V2Color.border.active.hex);
    slot.emptyText.setVisible(true);
    slot.removeButton.setVisible(false);
  };

  const updateRadar = (): void => {
    const totals = aggregateAssignedTeamSkills(assignedHeroIds, callbacks.getEffectiveHeroSkills);

    drawInspectionRadar(view.radar, totals, assignedHeroIds.size);
  };

  const updateDispatchButton = (): void => {
    const isEnabled = assignedHeroIds.size > 0;
    const button = view.dispatchButton;

    button
      .setColor(isEnabled ? V2Color.text.primary.hex : V2Color.border.standard.hex)
      .setAlpha(isEnabled ? 1 : 0.55)
      .setBackgroundColor(isEnabled ? V2Color.status.success.hex : V2Color.surface.controlDisabled.hex);

    if (isEnabled) {
      button.setInteractive({ useHandCursor: true });
    } else {
      button.disableInteractive();
    }
  };

  const removeFromSlot = (slotIndex: number): void => {
    const slot = view.assignmentSlots[slotIndex];

    if (!slot || !slot.assignedHeroId) {
      return;
    }

    const heroId = slot.assignedHeroId;

    assignedHeroIds.delete(heroId);
    clearSlot(slot);
    updateRadar();
    updateDispatchButton();
    callbacks.onUnassign(heroId);
  };

  const tryDropHeroAt = (hero: RuntimeHero, worldX: number, worldY: number): boolean => {
    if (!view.root.visible) {
      return false;
    }

    if (!callbacks.isHeroAssignable(hero.id) || assignedHeroIds.has(hero.id)) {
      return false;
    }

    const targetSlot = view.assignmentSlots.find(
      (slot) =>
        slot.root.visible &&
        !slot.assignedHeroId &&
        Phaser.Geom.Rectangle.Contains(slot.bounds, worldX, worldY)
    );

    if (!targetSlot) {
      return false;
    }

    assignedHeroIds.add(hero.id);
    targetSlot.assignedHeroId = hero.id;
    targetSlot.emptyText.setVisible(false);
    populateMini(targetSlot, hero);
    targetSlot.removeButton.setVisible(true);
    updateRadar();
    updateDispatchButton();
    callbacks.onAssign(hero.id);

    return true;
  };

  const clearAllSlots = (): void => {
    assignedHeroIds.clear();
    view.assignmentSlots.forEach((slot) => clearSlot(slot));
    updateRadar();
    updateDispatchButton();
  };

  const populate = (data: EventInspectionPanelData): void => {
    currentEventId = data.eventId;
    view.timerText.setText(data.shiftTimerLabel);
    setScrollableText(view.clueText, data.clueText);
    view.distanceValueText.setText(data.distanceLabel);
    view.assignmentSlots.forEach((slot, index) => {
      slot.root.setVisible(index < data.slotCount);
      clearSlot(slot);
    });
    assignedHeroIds.clear();
    updateRadar();
    updateDispatchButton();
  };

  return {
    show: (data) => {
      populate(data);
      view.root.setVisible(true).setDepth(1100);
    },
    hide: () => {
      view.assignmentSlots.forEach((slot) => {
        clearSlot(slot);
        slot.root.setVisible(false);
      });
      view.root.setVisible(false);
      assignedHeroIds.clear();
      currentEventId = undefined;
    },
    isOpen: () => view.root.visible,
    isShowingEvent: (eventId) => currentEventId === eventId && view.root.visible,
    tryDropHeroAt,
    getAssignedHeroIds: () => [...assignedHeroIds],
    isHeroAssigned: (heroId) => assignedHeroIds.has(heroId),
    clearAssignments: clearAllSlots,
    destroy: () => {
      view.root.destroy();
    }
  };
}

type BuildCallbacks = {
  onSlotRemoveClicked: (slotIndex: number) => void;
  onDispatchClicked: () => void;
  onCancelClicked: () => void;
};

function buildEventInspectionPanel(
  scene: Phaser.Scene,
  placeholderPortraitTextureKey: string,
  callbacks: BuildCallbacks
): EventInspectionPanelView {
  // The inspection panel sits inside the map area, not the full screen.
  // Use the map portion of the layout for chrome dimensions.
  //
  // BUG FIX 2026-05-08: previously used `scene.scale.height` which is the
  // physical canvas size (LOGICAL_GAME_HEIGHT * HIGH_DPI_RENDER_SCALE — 1440
  // on Retina), not the logical authoring height (720). The panel was 2-3×
  // too tall on HiDPI displays, pushing dispatch/cancel buttons off-screen
  // and overlapping the roster panel below the map. Use logical size to
  // match the rest of the scene's coordinate space.
  const { width, height } = getLogicalGameSize();
  const panelX = 18;
  const panelY = 12;
  const panelWidth = width - 36;
  // Match GameplayLayout.mapHeight used by the scene at build time.
  // 270 = roster height; 12 = vertical gutter; 24 = 3 gutters.
  const panelHeight = height - 270 - 36;
  const panel = scene.add.container(0, 0).setVisible(false).setDepth(1100);

  panel.add(
    scene.add
      .rectangle(panelX, panelY, panelWidth, panelHeight, V2Color.background.scrim.value, 0.52)
      .setOrigin(0)
      .setInteractive()
  );

  panel.add(drawV2Panel(scene, panelX, panelY, panelWidth, panelHeight, "panel"));

  const timerText = buildInspectionTimerChip(scene, panel, panelX + 18, panelY + 18);

  const clueX = panelX + 172;
  const clueY = panelY + 34;
  const clueWidth = 620;
  const clueHeight = 154;

  panel.add(
    scene.add
      .rectangle(clueX, clueY, clueWidth, clueHeight, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
  );
  panel.add(
    scene.add.text(clueX + 24, clueY + 20, "Incoming Request", {
      ...labelStyle,
      color: V2Color.status.pending.hex,
      fontSize: "24px"
    })
  );
  const clueText = buildScrollableText(scene, panel, clueX + 24, clueY + 68, clueWidth - 48, clueHeight - 86, "", {
    ...mutedLabelStyle,
    fontSize: "19px",
    lineSpacing: 5,
    wordWrap: {
      width: clueWidth - 72
    }
  });

  const radarX = panelX + panelWidth - 424;
  const radarY = panelY + 34;
  const radarWidth = 390;
  const radarHeight = 308;

  const radar = buildInspectionTeamRadar(scene, panel, radarX, radarY, radarWidth, radarHeight);

  const distanceValueText = buildMissionMetaCard(
    scene,
    panel,
    radarX,
    panelY + panelHeight - 72,
    118,
    44,
    "DISTANCE BAND"
  );

  panel.add(
    scene.add.text(panelX + 18, panelY + 218, "ASSIGNMENT SLOTS", {
      ...labelStyle,
      fontSize: "22px",
      fontStyle: "bold"
    })
  );
  const assignmentSlots = buildAssignmentSlots(
    scene,
    panel,
    panelX + 18,
    panelY + 252,
    3,
    placeholderPortraitTextureKey,
    callbacks.onSlotRemoveClicked
  );

  const dispatchButton = scene.add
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

  dispatchButton.on("pointerdown", callbacks.onDispatchClicked);
  panel.add(dispatchButton);

  const cancelButton = scene.add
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

  cancelButton.on("pointerdown", callbacks.onCancelClicked);
  panel.add(cancelButton);

  return {
    root: panel,
    timerText,
    clueText,
    distanceValueText,
    radar,
    assignmentSlots,
    dispatchButton
  };
}

function buildInspectionTimerChip(
  scene: Phaser.Scene,
  panel: Phaser.GameObjects.Container,
  x: number,
  y: number
): Phaser.GameObjects.Text {
  panel.add(
    scene.add
      .rectangle(x, y, 118, 78, V2Color.background.scrim.value, 0.86)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.accent.value, 0.95)
  );
  panel.add(scene.add.rectangle(x, y, 4, 78, V2Color.heroAccent.daystar.value, 0.96).setOrigin(0));
  panel.add(
    scene.add.text(x + 16, y + 14, "PAUSED", {
      ...mutedLabelStyle,
      color: V2Color.status.pending.hex,
      fontSize: "12px",
      fontStyle: "bold"
    })
  );
  const timerText = scene.add.text(x + 16, y + 34, "", {
    ...labelStyle,
    fontSize: "31px",
    fontStyle: "bold"
  });

  panel.add(timerText);
  return timerText;
}

function buildMissionMetaCard(
  scene: Phaser.Scene,
  panel: Phaser.GameObjects.Container,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string
): Phaser.GameObjects.Text {
  panel.add(
    scene.add
      .rectangle(x, y, width, height, V2Color.surface.slot.value, 0.98)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.7)
  );
  panel.add(
    scene.add.text(x + 14, y + 10, label, {
      ...mutedLabelStyle,
      color: V2Color.text.dim.hex,
      fontSize: "11px",
      fontStyle: "bold"
    })
  );
  const valueText = scene.add.text(x + 14, y + 24, "", {
    ...labelStyle,
    fontSize: "17px",
    fontStyle: "bold"
  });

  panel.add(valueText);
  return valueText;
}

function buildScrollableText(
  scene: Phaser.Scene,
  panel: Phaser.GameObjects.Container,
  x: number,
  y: number,
  width: number,
  height: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle
): ScrollTextView {
  const mask = scene.add
    .graphics()
    .fillStyle(V2Color.utility.opaqueWhite.value, 1)
    .fillRect(x, y, width, height)
    .setVisible(false);
  const textObject = scene.add.text(x, y, text, style).setMask(mask.createGeometryMask());

  panel.add(mask);
  panel.add(textObject);

  const trackHeight = height;
  const trackX = x + width - 8;
  const track = scene.add.rectangle(trackX, y, 3, trackHeight, V2Color.border.subtle.value, 0.5).setOrigin(0.5, 0);
  const thumb = scene.add
    .rectangle(trackX, y + trackHeight / 2, 7, trackHeight, V2Color.border.active.value, 0.9)
    .setOrigin(0.5);
  const hitArea = scene.add
    .rectangle(x, y, width, height, V2Color.utility.hitArea.value, 0.001)
    .setOrigin(0)
    .setInteractive();
  const view: ScrollTextView = {
    baseY: y,
    height,
    hitArea,
    maxScroll: 0,
    scrollOffset: 0,
    textObject,
    thumb,
    track,
    trackHeight,
    trackY: y
  };

  hitArea.on("wheel", (_pointer: Phaser.Input.Pointer, _deltaX: number, deltaY: number) => {
    updateScrollableTextOffset(view, view.scrollOffset + deltaY * 0.35);
  });

  panel.add(track);
  panel.add(thumb);
  panel.add(hitArea);
  setScrollableText(view, text);

  return view;
}

function setScrollableText(view: ScrollTextView, text: string): void {
  view.textObject.setText(text).setY(view.baseY);
  view.maxScroll = Math.max(0, view.textObject.height - view.height);
  view.scrollOffset = 0;
  view.track.setVisible(view.maxScroll > 0);
  view.thumb.setVisible(view.maxScroll > 0);
  view.hitArea.setVisible(view.maxScroll > 0);

  const thumbHeight = view.maxScroll > 0
    ? Math.max(18, (view.height / view.textObject.height) * view.trackHeight)
    : view.trackHeight;

  view.thumb.setDisplaySize(7, thumbHeight);
  updateScrollableTextOffset(view, 0);
}

function updateScrollableTextOffset(view: ScrollTextView, nextOffset: number): void {
  view.scrollOffset = Phaser.Math.Clamp(nextOffset, 0, view.maxScroll);
  view.textObject.setY(view.baseY - view.scrollOffset);

  const thumbHeight = view.thumb.displayHeight;
  const thumbProgress = view.maxScroll > 0 ? view.scrollOffset / view.maxScroll : 0;
  view.thumb.setY(view.trackY + thumbHeight / 2 + (view.trackHeight - thumbHeight) * thumbProgress);
}

function buildInspectionTeamRadar(
  scene: Phaser.Scene,
  panel: Phaser.GameObjects.Container,
  x: number,
  y: number,
  width: number,
  height: number
): InspectionTeamRadarView {
  const centerX = x + width / 2;
  const centerY = y + height / 2 + 18;
  const radius = 106;
  const graphics = scene.add.graphics();
  const valueTexts: Phaser.GameObjects.Text[] = [];

  panel.add(
    scene.add
      .rectangle(x, y, width, height, V2Color.surface.card.value, 1)
      .setOrigin(0)
      .setStrokeStyle(1, V2Color.border.standard.value, 0.82)
  );
  panel.add(
    scene.add.text(x + 18, y + 16, "TEAM RADAR", {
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

function drawInspectionRadar(
  radar: InspectionTeamRadarView,
  totals: SkillSet,
  assignedCount: number
): void {
  const graphics = radar.graphics;

  graphics.clear();
  radar.valueTexts.forEach((text) => text.setVisible(false));
  graphics.lineStyle(1, V2Color.border.subtle.value, 0.72);
  [0.25, 0.5, 0.75, 1].forEach((ring) => {
    const points = SKILLS.map((_skill, index) =>
      getRadarPoint(radar.centerX, radar.centerY, radar.radius, index, ring * SKILL_VALUE_MAX, SKILL_VALUE_MAX)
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
      SKILL_VALUE_MAX,
      SKILL_VALUE_MAX
    );

    graphics.lineStyle(1, V2Color.border.subtle.value, 0.46);
    graphics.beginPath();
    graphics.moveTo(radar.centerX, radar.centerY);
    graphics.lineTo(outerPoint.x, outerPoint.y);
    graphics.strokePath();
  });

  if (assignedCount === 0) {
    return;
  }

  const teamPoints = SKILLS.map((skill, index) =>
    getRadarPoint(
      radar.centerX,
      radar.centerY,
      radar.radius,
      index,
      Math.min(totals[skill], SKILL_VALUE_MAX),
      SKILL_VALUE_MAX
    )
  );

  graphics.fillStyle(V2Color.status.success.value, 0.2);
  graphics.lineStyle(3, V2Color.status.success.value, 0.98);
  drawRadarPolygon(graphics, teamPoints);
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

function buildAssignmentSlots(
  scene: Phaser.Scene,
  panel: Phaser.GameObjects.Container,
  x: number,
  y: number,
  slotCount: number,
  placeholderPortraitTextureKey: string,
  onRemoveClicked: (slotIndex: number) => void
): AssignmentSlotView[] {
  const slotWidth = 132;
  const slotHeight = 132;
  const slotGap = 14;
  const slots: AssignmentSlotView[] = [];

  for (let index = 0; index < slotCount; index += 1) {
    const slotX = x + index * (slotWidth + slotGap);
    const root = scene.add.container(slotX, y);

    root.add(
      scene.add
        .rectangle(0, 0, slotWidth, slotHeight, V2Color.surface.slot.value, 0.98)
        .setOrigin(0)
        .setStrokeStyle(2, V2Color.border.standard.value, 0.85)
    );

    const emptyText = scene.add
      .text(slotWidth / 2, slotHeight / 2, "EMPTY", {
        ...mutedLabelStyle,
        align: "center",
        color: V2Color.border.active.hex,
        fixedWidth: slotWidth - 10,
        fontSize: "22px",
        fontStyle: "bold"
      })
      .setOrigin(0.5);
    const miniContainer = scene.add.container(0, 0).setVisible(false);
    const miniFrame = scene.add
      .rectangle(slotWidth / 2, 57, 88, 88, V2Color.background.scrim.value, 0.7)
      .setStrokeStyle(2, V2Color.border.standard.value, 0.9);
    const miniPortrait = scene.add
      .image(slotWidth / 2, 57, placeholderPortraitTextureKey)
      .setDisplaySize(82, 82);
    const miniNameText = scene.add.text(8, 106, "", {
      ...labelStyle,
      align: "center",
      color: V2Color.status.ready.hex,
      fixedWidth: slotWidth - 16,
      fontSize: "15px",
      fontStyle: "bold",
      maxLines: 1
    });

    miniContainer.add(miniFrame);
    miniContainer.add(miniPortrait);
    miniContainer.add(miniNameText);

    const removeButton = scene.add
      .text(slotWidth - 14, 14, "X", {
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

    root.add(emptyText);
    root.add(miniContainer);
    root.add(removeButton);
    panel.add(root);

    const slot: AssignmentSlotView = {
      bounds: new Phaser.Geom.Rectangle(slotX - 22, y - 18, slotWidth + 44, slotHeight + 40),
      emptyText,
      miniContainer,
      miniFrame,
      miniNameText,
      miniPortrait,
      removeButton,
      root,
      width: slotWidth,
      x: slotX,
      y
    };

    removeButton.on("pointerdown", () => {
      onRemoveClicked(index);
    });
    slots.push(slot);
  }

  return slots;
}
