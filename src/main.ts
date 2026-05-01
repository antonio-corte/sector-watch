import Phaser from "phaser";

import { GameplayScene } from "./scenes/GameplayScene";
import { MainMenuScene } from "./scenes/MainMenuScene";
import { GAME_CANVAS_HEIGHT, GAME_CANVAS_WIDTH } from "./ui/renderResolution";
import { V2Color } from "./ui/visualTheme";

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: GAME_CANVAS_WIDTH,
  height: GAME_CANVAS_HEIGHT,
  backgroundColor: V2Color.background.app.hex,
  render: {
    antialias: true,
    antialiasGL: true,
    pixelArt: false,
    roundPixels: false
  },
  scene: [MainMenuScene, GameplayScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  }
});
