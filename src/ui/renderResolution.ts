import Phaser from "phaser";

// Logical authoring resolution. All scene coordinates are in this space.
export const LOGICAL_GAME_WIDTH = 1280;
export const LOGICAL_GAME_HEIGHT = 720;

// Resolved at module load. Capped at 2 because dpr=3 doubles bandwidth/GPU
// load for negligible perceptible gain on a desktop game.
export const HIGH_DPI_RENDER_SCALE = resolveDevicePixelRatio();

// Used by Phaser.GameObjects.Text.setResolution() in V2 text styles. Text
// textures are rasterised at this multiple to stay sharp at canvas scale.
export const TEXT_RENDER_RESOLUTION = HIGH_DPI_RENDER_SCALE;

// Canvas backing store size. With LOGICAL * dpr, the framebuffer holds enough
// pixels that no CSS upscale step blurs the result. Scenes still author at
// LOGICAL_GAME_WIDTH/HEIGHT and the main camera (configured below) maps the
// logical space onto the larger canvas.
export const GAME_CANVAS_WIDTH = LOGICAL_GAME_WIDTH * HIGH_DPI_RENDER_SCALE;
export const GAME_CANVAS_HEIGHT = LOGICAL_GAME_HEIGHT * HIGH_DPI_RENDER_SCALE;

export type LogicalGameSize = {
  width: number;
  height: number;
};

export function getLogicalGameSize(): LogicalGameSize {
  return {
    width: LOGICAL_GAME_WIDTH,
    height: LOGICAL_GAME_HEIGHT
  };
}

// Configures the scene's main camera so logical (0, 0) maps to canvas (0, 0)
// and logical (LOGICAL_W, LOGICAL_H) maps to canvas (CANVAS_W, CANVAS_H).
//
// Phaser's setZoom(z) keeps the camera's WORLD view width = canvas / zoom and
// centers that view on (scrollX + canvasW/2, scrollY + canvasH/2). With
// scroll=(0,0) and zoom=2 on a 2560-wide canvas, the camera ends up looking
// at world [640, 1920] -- the wrong window. centerOn(LOGICAL_W/2, LOGICAL_H/2)
// snaps the world view to [0, LOGICAL_W] which is what scenes actually draw.
export function configureSceneForSharpLogicalViewport(scene: Phaser.Scene): void {
  const camera = scene.cameras.main;

  if (HIGH_DPI_RENDER_SCALE === 1) {
    return;
  }

  camera.setZoom(HIGH_DPI_RENDER_SCALE);
  camera.centerOn(LOGICAL_GAME_WIDTH / 2, LOGICAL_GAME_HEIGHT / 2);
}

function resolveDevicePixelRatio(): number {
  if (typeof window === "undefined") {
    return 1;
  }

  const raw = window.devicePixelRatio;

  if (!Number.isFinite(raw) || raw <= 0) {
    return 1;
  }

  return Math.min(2, Math.max(1, Math.round(raw)));
}
