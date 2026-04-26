import Phaser from "phaser";

import { GameplayScene } from "./scenes/GameplayScene";
import { MainMenuScene } from "./scenes/MainMenuScene";

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 1280,
  height: 720,
  backgroundColor: "#101820",
  scene: [MainMenuScene, GameplayScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  }
});
