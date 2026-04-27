import Phaser from "phaser";

import { getBrowserProfileStorage, resetPlayerProfile } from "../systems/playerProfile";

const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
  color: "#f2f4f8",
  fontFamily: "Arial, sans-serif"
};

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super("MainMenuScene");
  }

  create(): void {
    const { width, height } = this.scale;

    this.cameras.main.setBackgroundColor("#101820");

    this.add
      .text(width / 2, height * 0.28, "Dispatch", {
        ...textStyle,
        fontSize: "64px",
        fontStyle: "bold"
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.38, "Tactical Response Console", {
        ...textStyle,
        color: "#9fb3c8",
        fontSize: "24px"
      })
      .setOrigin(0.5);

    this.createMenuButton(width / 2, height * 0.55, "Start Shift", () => {
      this.scene.start("GameplayScene");
    });

    this.createMenuButton(width / 2, height * 0.67, "New Game", () => {
      resetPlayerProfile(getBrowserProfileStorage());
      this.scene.restart();
    });
  }

  private createMenuButton(x: number, y: number, label: string, onClick: () => void): void {
    const button = this.add
      .text(x, y, label, {
        ...textStyle,
        align: "center",
        backgroundColor: "#1f3a4a",
        fixedWidth: 260,
        fontSize: "28px",
        padding: {
          x: 20,
          y: 14
        }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    button.on("pointerover", () => {
      button.setStyle({ backgroundColor: "#2d7dd2" });
    });

    button.on("pointerout", () => {
      button.setStyle({ backgroundColor: "#1f3a4a" });
    });

    button.on("pointerdown", onClick);
  }
}
