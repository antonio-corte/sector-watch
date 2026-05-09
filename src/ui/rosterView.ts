import Phaser from "phaser";

import {
  HERO_PORTRAIT_VARIANTS,
  getHeroAssetKey,
  getHeroPortraitAsset,
  getHeroPortraitTextureKey
} from "../assets/asset-manifest";
import type { RuntimeHero } from "../types/content";
import { getRosterStatusColor, getRosterStatusTextColor } from "./rosterStatus";
import { drawV2Panel, V2Color, V2PanelStyle, V2TextStyle } from "./visualTheme";

/**
 * Roster view — extracted from GameplayScene per T20.4.
 *
 * Owns: hero card chrome, portraits, level/XP/state badges, drag ghost,
 *   and drag/click pointer wiring.
 *
 * Does not own: runtime state. The scene resolves every hero query (state,
 *   level, xp, injury count, assignability) and pushes data via mutators.
 *
 * Drag-and-drop split: the drag SOURCE (this module) emits `onHeroDragEnd`
 *   with the world coords. The DROP target (eventInspectionPanel) is owned
 *   by the scene; the scene routes the drop attempt to the panel.
 *
 * Click vs. drag disambiguation is handled internally — `dragstart` sets a
 * suppress flag so the trailing `pointerup` doesn't open the detail panel.
 */

const labelStyle = V2TextStyle.label;
const mutedLabelStyle = V2TextStyle.muted;

/**
 * After an external panel dismisses on a click, the next `pointerup` on a
 * roster card should be eaten so the click doesn't open the hero detail.
 * The suppress flag auto-clears after this many ms in case no click lands.
 */
const SUPPRESS_NEXT_CLICK_MS = 80;

/** Per-hero data the roster needs at initial render. The scene pre-resolves everything. */
export type RosterHeroRenderData = {
  hero: RuntimeHero;
  level: number;
  xpLabel: string;
  /** 0..1 progress toward next level. */
  xpProgress: number;
  /** Resolved roster state label, e.g. "Ready" / "Injured" / "Pending". */
  displayState: string;
  /** Initial portrait texture key. The scene resolves the variant from state+injury. */
  portraitTextureKey: string;
};

/** Slim per-hero state-update payload. */
export type RosterStateUpdate = {
  displayState: string;
  portraitTextureKey: string;
};

/** Slim per-hero XP-update payload. */
export type RosterXpUpdate = {
  level: number;
  xpLabel: string;
  /** 0..1. */
  xpProgress: number;
};

export type RosterCallbacks = {
  /** Resolves the asset-manifest texture key for the given hero's current portrait variant. */
  resolveHeroPortraitTextureKey: (heroId: string) => string;
  /** Notification: hero card was clicked (and not as part of a drag). */
  onHeroClicked: (hero: RuntimeHero) => void;
  /** Drag-start gate. Roster only kicks off a drag when this returns true. */
  canStartDrag: (hero: RuntimeHero) => boolean;
  /** Notification: drag started. Scene flags the inspection panel/card alpha. */
  onHeroDragStart: (hero: RuntimeHero) => void;
  /** Notification: drag ended at the given world coords. Scene attempts the drop. */
  onHeroDragEnd: (hero: RuntimeHero, worldX: number, worldY: number) => void;
  /** Resolves the alpha value for one card. Roster calls this after every state/drag change. */
  resolveCardAlpha: (heroId: string) => number;
};

export type RosterBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type RosterViewHandle = {
  /** Initial render — call once after `create()`. */
  render: (data: readonly RosterHeroRenderData[], bounds: RosterBounds) => void;
  /** Update one hero's state badge + portrait. */
  setHeroState: (heroId: string, update: RosterStateUpdate, statusTextColor: string) => void;
  /** Update one hero's level/XP/bar. */
  setHeroLevelXp: (heroId: string, update: RosterXpUpdate) => void;
  /** Re-resolve a single card's alpha via the callback. */
  refreshCardAlpha: (heroId: string) => void;
  /** Reset every card alpha to 1 (post inspection close / shift end). */
  resetAllCardAlphas: () => void;
  /** Eat the next `pointerup` so an external panel can dismiss without firing a card click. */
  suppressNextClick: () => void;
  /** Programmatic destroy. */
  destroy: () => void;
};

// Re-exported for scene preload convenience.
export { HERO_PORTRAIT_VARIANTS, getHeroPortraitAsset, getHeroPortraitTextureKey };

// =============================================================================
// Factory
// =============================================================================

type RosterCardSlot = {
  hero: RuntimeHero;
  card: Phaser.GameObjects.Rectangle;
  portrait: Phaser.GameObjects.Image;
  statusBadge: Phaser.GameObjects.Rectangle;
  stateText: Phaser.GameObjects.Text;
  levelText: Phaser.GameObjects.Text;
  xpText: Phaser.GameObjects.Text;
  xpBarFill: Phaser.GameObjects.Rectangle;
  xpBarWidth: number;
};

export function createRosterView(
  scene: Phaser.Scene,
  callbacks: RosterCallbacks
): RosterViewHandle {
  const slotsByHeroId = new Map<string, RosterCardSlot>();
  let dragGhost: Phaser.GameObjects.Container | undefined;
  let dragSuppressClick = false;

  const destroyDragGhost = (): void => {
    dragGhost?.destroy();
    dragGhost = undefined;
  };

  const buildDragGhost = (hero: RuntimeHero, x: number, y: number): Phaser.GameObjects.Container => {
    const heroAccent = V2Color.heroAccent[getHeroAssetKey(hero.id)];
    const ghost = scene.add.container(x, y).setDepth(1300).setAlpha(0.96);

    ghost.add(
      scene.add
        .rectangle(0, 0, 136, 58, V2Color.surface.control.value, 1)
        .setOrigin(0.5)
        .setStrokeStyle(2, heroAccent.value, 0.95)
    );
    ghost.add(
      scene.add
        .image(-42, 0, callbacks.resolveHeroPortraitTextureKey(hero.id))
        .setDisplaySize(46, 46)
    );
    ghost.add(
      scene.add.text(-12, -12, hero.codename, {
        ...labelStyle,
        fixedWidth: 76,
        fontSize: "13px",
        fontStyle: "bold",
        maxLines: 1
      })
    );
    ghost.add(
      scene.add.text(-12, 8, "ASSIGN", {
        ...mutedLabelStyle,
        color: V2Color.status.pending.hex,
        fontSize: "10px",
        fontStyle: "bold"
      })
    );

    return ghost;
  };

  const wireCard = (slot: RosterCardSlot): void => {
    const { card, hero } = slot;

    card.on("pointerover", () => {
      card.setFillStyle(V2Color.surface.cardHover.value);
    });

    card.on("pointerout", () => {
      card.setFillStyle(V2PanelStyle.card.fill);
    });

    card.on("pointerup", () => {
      if (dragSuppressClick) {
        dragSuppressClick = false;
        return;
      }

      callbacks.onHeroClicked(hero);
    });

    card.on("dragstart", (pointer: Phaser.Input.Pointer) => {
      if (!callbacks.canStartDrag(hero)) {
        return;
      }

      dragSuppressClick = true;
      destroyDragGhost();
      dragGhost = buildDragGhost(hero, pointer.worldX, pointer.worldY);
      callbacks.onHeroDragStart(hero);
    });

    card.on("drag", (pointer: Phaser.Input.Pointer) => {
      dragGhost?.setPosition(pointer.worldX, pointer.worldY);
    });

    card.on("dragend", (pointer: Phaser.Input.Pointer) => {
      if (!dragGhost) {
        return;
      }

      callbacks.onHeroDragEnd(hero, pointer.worldX, pointer.worldY);

      destroyDragGhost();
      // Refresh alpha after drop so the card reflects the new assignment state.
      slotsByHeroId.get(hero.id)?.card.setAlpha(callbacks.resolveCardAlpha(hero.id));
    });
  };

  const render = (data: readonly RosterHeroRenderData[], bounds: RosterBounds): void => {
    // Clear any prior render (covers scene.restart re-entry).
    for (const slot of slotsByHeroId.values()) {
      slot.card.destroy();
      slot.portrait.destroy();
      slot.statusBadge.destroy();
      slot.stateText.destroy();
      slot.levelText.destroy();
      slot.xpText.destroy();
      slot.xpBarFill.destroy();
    }
    slotsByHeroId.clear();
    destroyDragGhost();
    dragSuppressClick = false;

    if (data.length === 0) {
      return;
    }

    // Roster panel chrome (the wide card behind the hero cards).
    drawV2Panel(scene, bounds.x, bounds.y, bounds.width, bounds.height, "roster");

    // Inner inset matches the legacy `renderHeroRoster(x + 14, y + 14, w - 28, h - 28)` margin.
    const innerInset = 14;
    const innerX = bounds.x + innerInset;
    const innerY = bounds.y + innerInset;
    const innerWidth = bounds.width - innerInset * 2;
    const innerHeight = bounds.height - innerInset * 2;

    const cardGap = 10;
    const cardWidth = (innerWidth - cardGap * (data.length - 1)) / data.length;
    const cardHeight = innerHeight;
    const statusBarHeight = 28;
    const xpBandHeight = 24;
    const nameStripHeight = 34;
    const portraitGap = 6;
    const portraitSize = Math.min(
      cardWidth - 12,
      cardHeight - statusBarHeight - xpBandHeight - portraitGap * 2
    );

    data.forEach((entry, index) => {
      const { hero } = entry;
      const cardX = innerX + index * (cardWidth + cardGap);
      const cardY = innerY;
      const portraitX = cardX + cardWidth / 2;
      const portraitTop = cardY + statusBarHeight + portraitGap;
      const portraitY = portraitTop + portraitSize / 2;
      const portraitBottom = portraitTop + portraitSize;
      const xpBandY = cardY + cardHeight - xpBandHeight / 2 - 1;
      const nameY = portraitBottom - nameStripHeight - 2;

      const card = drawV2Panel(scene, cardX, cardY, cardWidth, cardHeight, "card").setInteractive({
        draggable: true,
        useHandCursor: true
      });
      const heroAccent = V2Color.heroAccent[getHeroAssetKey(hero.id)];

      scene.add
        .rectangle(portraitX, portraitY, portraitSize + 8, portraitSize + 8, V2Color.background.scrim.value, 0.72)
        .setStrokeStyle(2, heroAccent.value, 0.95);
      const portrait = scene.add
        .image(portraitX, portraitY, entry.portraitTextureKey)
        .setDisplaySize(portraitSize, portraitSize);

      const initialStatusColor = getRosterStatusColor(entry.displayState);
      const initialStatusTextColor = getRosterStatusTextColor(entry.displayState, V2Color.status.ready.hex);
      const statusBadge = scene.add
        .rectangle(cardX + cardWidth / 2, cardY + statusBarHeight / 2, cardWidth - 10, statusBarHeight, initialStatusColor, 1)
        .setStrokeStyle(1, V2Color.text.primary.value, 0.28);
      const stateText = scene.add.text(cardX + 10, cardY + 8, entry.displayState.toUpperCase(), {
        ...mutedLabelStyle,
        align: "center",
        color: initialStatusTextColor,
        fixedWidth: cardWidth - 20,
        fontSize: "13px",
        fontStyle: "bold"
      });

      const xpBarX = cardX + 12;
      const xpBarWidth = cardWidth - 24;

      scene.add
        .rectangle(cardX + cardWidth / 2, xpBandY, cardWidth - 10, xpBandHeight, V2Color.background.scrim.value, 1)
        .setStrokeStyle(1, V2Color.border.subtle.value, 1);
      scene.add
        .rectangle(xpBarX, xpBandY, xpBarWidth, 8, V2Color.surface.xpTrack.value, 1)
        .setOrigin(0, 0.5)
        .setStrokeStyle(1, V2Color.border.subtle.value, 1);
      const xpBarFill = scene.add
        .rectangle(xpBarX, xpBandY, Math.max(2, xpBarWidth * entry.xpProgress), 8, heroAccent.value)
        .setOrigin(0, 0.5);

      const levelText = scene.add.text(xpBarX + 6, xpBandY - 8, `LV ${entry.level}`, {
        ...mutedLabelStyle,
        color: V2Color.text.primary.hex,
        fontSize: "11px",
        fontStyle: "bold"
      });

      const xpText = scene.add.text(xpBarX, xpBandY - 8, entry.xpLabel, {
        ...mutedLabelStyle,
        align: "center",
        color: V2Color.text.primary.hex,
        fixedWidth: xpBarWidth,
        fontSize: "11px",
        fontStyle: "bold"
      });

      scene.add
        .rectangle(cardX + cardWidth / 2, nameY + nameStripHeight / 2, portraitSize + 8, nameStripHeight, V2Color.background.scrim.value, 0.58)
        .setStrokeStyle(1, heroAccent.value, 0.24);
      scene.add.text(cardX + 8, nameY + 5, hero.codename, {
        ...labelStyle,
        align: "center",
        fixedWidth: cardWidth - 16,
        fontSize: "20px",
        fontStyle: "bold"
      });

      const slot: RosterCardSlot = {
        hero,
        card,
        portrait,
        statusBadge,
        stateText,
        levelText,
        xpText,
        xpBarFill,
        xpBarWidth
      };

      slotsByHeroId.set(hero.id, slot);
      wireCard(slot);
    });
  };

  return {
    render,
    setHeroState: (heroId, update, statusTextColor) => {
      const slot = slotsByHeroId.get(heroId);
      if (!slot) {
        return;
      }

      const displayLabel = update.displayState;
      const statusColor = getRosterStatusColor(displayLabel);
      const resolvedTextColor = getRosterStatusTextColor(displayLabel, statusTextColor);

      slot.stateText.setText(displayLabel.toUpperCase()).setColor(resolvedTextColor);
      slot.statusBadge.setFillStyle(statusColor, 1).setStrokeStyle(1, V2Color.text.primary.value, 0.28);
      slot.portrait.setTexture(update.portraitTextureKey);
    },
    setHeroLevelXp: (heroId, update) => {
      const slot = slotsByHeroId.get(heroId);
      if (!slot) {
        return;
      }

      slot.levelText.setText(`LV ${update.level}`);
      slot.xpText.setText(update.xpLabel);
      slot.xpBarFill.setSize(Math.max(2, slot.xpBarWidth * update.xpProgress), 8);
    },
    refreshCardAlpha: (heroId) => {
      const slot = slotsByHeroId.get(heroId);
      slot?.card.setAlpha(callbacks.resolveCardAlpha(heroId));
    },
    resetAllCardAlphas: () => {
      for (const slot of slotsByHeroId.values()) {
        slot.card.setAlpha(1);
      }
    },
    suppressNextClick: () => {
      dragSuppressClick = true;
      scene.time.delayedCall(SUPPRESS_NEXT_CLICK_MS, () => {
        dragSuppressClick = false;
      });
    },
    destroy: () => {
      for (const slot of slotsByHeroId.values()) {
        slot.card.destroy();
        slot.portrait.destroy();
        slot.statusBadge.destroy();
        slot.stateText.destroy();
        slot.levelText.destroy();
        slot.xpText.destroy();
        slot.xpBarFill.destroy();
      }
      slotsByHeroId.clear();
      destroyDragGhost();
    }
  };
}
