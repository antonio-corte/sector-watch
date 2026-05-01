import Phaser from "phaser";

import { AssetManifest } from "../assets/asset-manifest";
import { getBrowserProfileStorage, resetPlayerProfile } from "../systems/playerProfile";
import { configureSceneForSharpLogicalViewport, getLogicalGameSize } from "../ui/renderResolution";
import { setV2SceneBackground, V2Color, V2TextStyle } from "../ui/visualTheme";

const MAIN_MENU_BACKGROUND_KEY = "main-menu-background";
const MAIN_MENU_LOGO_KEY = "main-menu-logo";

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super("MainMenuScene");
  }

  preload(): void {
    this.load.image(MAIN_MENU_BACKGROUND_KEY, AssetManifest.branding.mainMenuBackground);
    this.load.image(MAIN_MENU_LOGO_KEY, AssetManifest.branding.logo);
  }

  create(): void {
    configureSceneForSharpLogicalViewport(this);

    const { width, height } = getLogicalGameSize();
    const artBandHeight = 520;

    setV2SceneBackground(this, V2Color.background.app);
    this.addBackground(width, artBandHeight);
    this.addBottomCommandStrip(width, height, artBandHeight);
    this.addLogo(width / 2, artBandHeight + 102);

    this.createMenuButton(width / 2 - 320, artBandHeight + 112, "Start Shift", () => {
      this.scene.start("GameplayScene");
    });

    this.createMenuButton(width / 2 + 320, artBandHeight + 112, "New Game", () => {
      resetPlayerProfile(getBrowserProfileStorage());
      this.scene.restart();
    });
  }

  private addBackground(width: number, artBandHeight: number): void {
    const background = this.add.image(width / 2, 0, MAIN_MENU_BACKGROUND_KEY).setOrigin(0.5, 0);
    const scale = width / background.width;

    background.setScale(scale);

    const cropHeight = Math.min(background.height, artBandHeight / scale);

    background.setCrop(0, 0, background.width, cropHeight);
  }

  private addBottomCommandStrip(width: number, height: number, y: number): void {
    this.add
      .rectangle(0, y, width, height - y, 0x000000)
      .setOrigin(0)
      .setStrokeStyle(2, V2Color.border.subtle.value, 0.7);

    this.add
      .rectangle(width / 2, y + 2, width, 2, V2Color.heroAccent.daystar.value, 0.72)
      .setOrigin(0.5);

    this.add
      .rectangle(width / 2, y + 6, width, 8, V2Color.heroAccent.daystar.value, 0.12)
      .setOrigin(0.5);
  }

  private addLogo(x: number, y: number): void {
    const logo = this.add.image(x, y, MAIN_MENU_LOGO_KEY);

    logo.setDisplaySize(360, 201);
  }

  private createMenuButton(x: number, y: number, label: string, onClick: () => void): void {
    const buttonWidth = 260;
    const buttonHeight = 60;
    const button = this.add.container(x, y).setSize(buttonWidth, buttonHeight);
    const glow = this.add.graphics();
    const frame = this.add.graphics();
    const leftRail = this.add
      .rectangle(-buttonWidth / 2 + 21, 0, 4, buttonHeight - 18, V2Color.border.active.value, 0.75)
      .setAngle(12);
    const rightRail = this.add
      .rectangle(buttonWidth / 2 - 21, 0, 4, buttonHeight - 18, V2Color.border.active.value, 0.75)
      .setAngle(12);
    const accentLine = this.add
      .rectangle(0, -buttonHeight / 2 + 9, buttonWidth - 48, 2, V2Color.heroAccent.daystar.value, 0.9)
      .setOrigin(0.5);
    const labelText = this.add
      .text(0, 0, label.toUpperCase(), {
        ...V2TextStyle.button,
        fontSize: "17px",
        fontStyle: "bold"
      })
      .setOrigin(0.5);
    const subline = this.add
      .rectangle(0, buttonHeight / 2 - 10, buttonWidth - 78, 1, V2Color.border.active.value, 0.45)
      .setOrigin(0.5);
    const hitZone = this.add.zone(0, 0, buttonWidth, buttonHeight);

    this.drawMenuButtonFrame(glow, frame, buttonWidth, buttonHeight, false);

    button.add([glow, frame, leftRail, rightRail, accentLine, labelText, subline, hitZone]);
    hitZone.setInteractive({ useHandCursor: true });

    hitZone.on("pointerover", () => {
      this.drawMenuButtonFrame(glow, frame, buttonWidth, buttonHeight, true);
      leftRail.setFillStyle(V2Color.heroAccent.daystar.value, 0.95);
      rightRail.setFillStyle(V2Color.heroAccent.daystar.value, 0.95);
      accentLine.setFillStyle(V2Color.heroAccent.daystar.value, 1);
      subline.setFillStyle(V2Color.heroAccent.daystar.value, 0.72);
      labelText.setColor(V2Color.heroAccent.daystar.hex);
      button.setScale(1.02);
    });

    hitZone.on("pointerout", () => {
      this.drawMenuButtonFrame(glow, frame, buttonWidth, buttonHeight, false);
      leftRail.setFillStyle(V2Color.border.active.value, 0.75);
      rightRail.setFillStyle(V2Color.border.active.value, 0.75);
      accentLine.setFillStyle(V2Color.heroAccent.daystar.value, 0.9);
      subline.setFillStyle(V2Color.border.active.value, 0.45);
      labelText.setColor(V2Color.text.primary.hex);
      button.setScale(1);
    });

    hitZone.on("pointerdown", onClick);
  }

  private drawMenuButtonFrame(
    glow: Phaser.GameObjects.Graphics,
    frame: Phaser.GameObjects.Graphics,
    width: number,
    height: number,
    isHovered: boolean
  ): void {
    const notch = 14;
    const left = -width / 2;
    const right = width / 2;
    const top = -height / 2;
    const bottom = height / 2;

    glow.clear();
    glow.fillStyle(V2Color.heroAccent.daystar.value, isHovered ? 0.16 : 0.08);
    glow.beginPath();
    glow.moveTo(left + notch - 10, top - 6);
    glow.lineTo(right + 9, top - 6);
    glow.lineTo(right - notch + 10, bottom + 6);
    glow.lineTo(left - 9, bottom + 6);
    glow.closePath();
    glow.fillPath();

    frame.clear();
    frame.fillStyle(isHovered ? V2Color.surface.cardHover.value : V2Color.background.app.value, 0.94);
    frame.lineStyle(2, isHovered ? V2Color.heroAccent.daystar.value : V2Color.border.active.value, 0.95);
    frame.beginPath();
    frame.moveTo(left + notch, top);
    frame.lineTo(right, top);
    frame.lineTo(right - notch, bottom);
    frame.lineTo(left, bottom);
    frame.closePath();
    frame.fillPath();
    frame.strokePath();

    frame.lineStyle(1, V2Color.heroAccent.daystar.value, isHovered ? 0.38 : 0.22);
    frame.strokePoints(
      [
        new Phaser.Geom.Point(left + notch + 8, top + 8),
        new Phaser.Geom.Point(right - 18, top + 8),
        new Phaser.Geom.Point(right - notch - 8, bottom - 8),
        new Phaser.Geom.Point(left + 18, bottom - 8)
      ],
      true
    );
  }
}
