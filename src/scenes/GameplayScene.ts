import Phaser from "phaser";

import { getRuntimeHeroes } from "../content/heroRepository";
import { getRuntimeScenarios } from "../content/scenarioRepository";
import {
  createEventSpawnState,
  MAX_ACTIVE_EVENTS,
  updateEventSpawnState,
  type ActiveEvent,
  type EventSpawnState
} from "../systems/eventSpawnManager";
import {
  DEFAULT_SHIFT_DURATION_SECONDS,
  formatShiftTimer,
  updateShiftTimerRemaining,
  type GameMode
} from "../systems/shiftTimer";
import { SKILLS, type HeroState, type RuntimeHero } from "../types/content";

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
  private detailPanel?: Phaser.GameObjects.Container;
  private eventMarkers?: Phaser.GameObjects.Container;
  private eventTimerTexts = new Map<string, Phaser.GameObjects.Text>();
  private eventSpawnState?: EventSpawnState;
  private inspectedEventId?: string;
  private inspectionHeroCards = new Map<string, Phaser.GameObjects.Container>();
  private inspectionPanel?: Phaser.GameObjects.Container;
  private gameMode: GameMode = "Active";
  private shiftTimerRemaining = DEFAULT_SHIFT_DURATION_SECONDS;
  private activeEventCountText?: Phaser.GameObjects.Text;
  private missedEventCountText?: Phaser.GameObjects.Text;
  private heroStates = new Map<string, HeroState>();
  private rosterStateTexts = new Map<string, Phaser.GameObjects.Text>();
  private shiftTimerText?: Phaser.GameObjects.Text;
  private statusText?: Phaser.GameObjects.Text;

  constructor() {
    super("GameplayScene");
  }

  create(): void {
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

  update(_time: number, delta: number): void {
    this.shiftTimerRemaining = updateShiftTimerRemaining(this.shiftTimerRemaining, delta / 1000, this.gameMode);
    this.shiftTimerText?.setText(`Shift Timer  ${formatShiftTimer(this.shiftTimerRemaining)}`);

    if (!this.eventSpawnState) {
      return;
    }

    const previousEventSignature = this.getEventRenderSignature();
    const previousMissedCount = this.eventSpawnState.missedEventCount;

    this.eventSpawnState = updateEventSpawnState(
      this.eventSpawnState,
      getRuntimeScenarios(),
      delta / 1000,
      this.gameMode,
      this.shiftTimerRemaining
    );

    const shouldRenderEvents = this.getEventRenderSignature() !== previousEventSignature;

    if (shouldRenderEvents) {
      const { width, height } = this.scale;
      const gutter = 24;
      const hudHeight = 86;
      const rosterWidth = 360;
      const contentTop = hudHeight + gutter;
      const contentHeight = height - contentTop - gutter;
      const mapWidth = width - rosterWidth - gutter * 3;

      this.renderEventMarkers(gutter, contentTop, mapWidth, contentHeight);
      return;
    }

    this.activeEventCountText?.setText(`Active Events  ${this.eventSpawnState.activeEvents.length} / ${MAX_ACTIVE_EVENTS}`);
    this.missedEventCountText?.setText(`Missed  ${this.eventSpawnState.missedEventCount}`);
    this.updateEventMarkerTimers();

    if (this.eventSpawnState.missedEventCount !== previousMissedCount) {
      this.inspectionPanel?.setDepth(1100);
      this.detailPanel?.setDepth(1000);
    }
  }

  private renderEventMarkers(mapX: number, mapY: number, mapWidth: number, mapHeight: number): void {
    this.eventMarkers?.destroy();
    this.eventTimerTexts.clear();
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
        bounds: new Phaser.Geom.Rectangle(slotX, y, slotWidth, slotHeight),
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
    const cardHeight = 38;
    const cardGap = 10;

    heroes.forEach((hero, index) => {
      const cardX = x + (index % 2) * (cardWidth + cardGap);
      const cardY = y + Math.floor(index / 2) * (cardHeight + cardGap);
      const card = this.add.container(cardX, cardY);
      const hitZone = this.add.zone(cardX, cardY, cardWidth, cardHeight).setOrigin(0).setInteractive({
        draggable: true,
        useHandCursor: true
      });

      hitZone.setData("homeX", cardX);
      hitZone.setData("homeY", cardY);
      hitZone.setData("heroId", hero.id);
      hitZone.setData("card", card);
      this.inspectionHeroCards.set(hero.id, card);

      card.add(
        this.add
          .rectangle(0, 0, cardWidth, cardHeight, 0x182938)
          .setOrigin(0)
          .setStrokeStyle(2, 0x6f8ba1)
      );
      card.add(
        this.add.text(12, 9, hero.codename, {
          ...labelStyle,
          fontSize: "15px",
          fontStyle: "bold"
        })
      );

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
        const targetSlot = assignmentSlots.find(
          (slot) =>
            !slot.assignedHeroId &&
            Phaser.Geom.Rectangle.Contains(slot.bounds, hitZone.x + cardWidth / 2, hitZone.y + cardHeight / 2)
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
    this.updateRosterStateText(heroId, "Ready", "#8fd6a3");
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

  private closeEventInspection(): void {
    this.clearPendingAssignments();
    this.inspectionPanel?.destroy();
    this.inspectionPanel = undefined;
    this.inspectedEventId = undefined;
    this.gameMode = "Active";
    this.statusText?.setText("Status  Active");
  }

  private renderHeroRoster(x: number, y: number, width: number): void {
    const cardHeight = 70;
    const cardGap = 12;
    const heroes = getRuntimeHeroes();

    this.rosterStateTexts.clear();
    this.heroStates.clear();

    heroes.forEach((hero, index) => {
      this.heroStates.set(hero.id, "Ready");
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

      this.add.text(x + width - 72, cardY + 14, "XP", {
        ...mutedLabelStyle,
        fontSize: "13px"
      });

      this.add.rectangle(x + width - 38, cardY + 46, 58, 8, 0x0d141c).setStrokeStyle(1, 0x6f8ba1);
      this.add.rectangle(x + width - 66, cardY + 46, 2, 8, 0x9fb3c8).setOrigin(0, 0.5);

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
      this.add.text(panelX + 136, panelY + 92, "Level 1   XP 0", {
        ...mutedLabelStyle,
        fontSize: "18px"
      })
    );

    panel.add(
      this.add.text(panelX + 136, panelY + 124, "State: Ready", {
        ...mutedLabelStyle,
        color: "#8fd6a3",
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
      const skillLabel = `${this.formatSkill(skill)} ${hero.skills[skill]}`;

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
      this.add.text(panelX + 320, panelY + 296, "Injuries: None", {
        ...mutedLabelStyle,
        fontSize: "18px"
      })
    );

    panel.add(
      this.add.text(panelX + 320, panelY + 336, "Bonds: Level 0 with roster", {
        ...mutedLabelStyle,
        fontSize: "18px",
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

  private formatSkill(skill: string): string {
    return skill.charAt(0).toUpperCase() + skill.slice(1);
  }

  private formatLabel(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  private clearPendingAssignments(): void {
    for (const heroId of this.assignedHeroIds) {
      this.updateRosterStateText(heroId, "Ready", "#8fd6a3");
    }

    this.assignedHeroIds.clear();
    for (const card of this.inspectionHeroCards.values()) {
      card.setAlpha(1);
    }
  }

  private updateRosterStateText(heroId: string, label: string, color: string): void {
    this.rosterStateTexts.get(heroId)?.setText(label).setColor(color);
  }

  private updateInspectionHeroCardAlpha(heroId: string): void {
    this.inspectionHeroCards.get(heroId)?.setAlpha(this.assignedHeroIds.has(heroId) ? 0.55 : 1);
  }

  private isHeroAssignable(heroId: string): boolean {
    const state = this.heroStates.get(heroId);

    return state === "Ready" || state === "Injured";
  }

  private getEventRenderSignature(): string {
    return (this.eventSpawnState?.activeEvents ?? [])
      .map((event) => `${event.id}:${event.visualSlot}`)
      .join("|");
  }

  private updateEventMarkerTimers(): void {
    for (const event of this.eventSpawnState?.activeEvents ?? []) {
      this.eventTimerTexts.get(event.id)?.setText(`${Math.ceil(event.expirationTimerRemaining)}s`);
    }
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
