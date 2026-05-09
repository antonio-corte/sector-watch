import type { GameObjects, Scene, Types } from "phaser";

import type { HeroAssetKey } from "../assets/asset-manifest.ts";
import { TEXT_RENDER_RESOLUTION } from "./renderResolution.ts";

export type ColorToken = {
  hex: `#${string}`;
  value: number;
};

const color = (hex: ColorToken["hex"], value: number): ColorToken => ({ hex, value });

export const V2Color = {
  background: {
    app: color("#07111b", 0x07111b),
    gameplay: color("#08131d", 0x08131d),
    scrim: color("#05080c", 0x05080c),
    solid: color("#000000", 0x000000)
  },
  surface: {
    hud: color("#102334", 0x102334),
    map: color("#0b1c2a", 0x0b1c2a),
    panel: color("#12283a", 0x12283a),
    panelInset: color("#0c1925", 0x0c1925),
    roster: color("#102232", 0x102232),
    card: color("#182f42", 0x182f42),
    cardHover: color("#203f58", 0x203f58),
    control: color("#28445a", 0x28445a),
    controlDisabled: color("#172736", 0x172736),
    slot: color("#0b1722", 0x0b1722),
    xpTrack: color("#020609", 0x020609)
  },
  border: {
    subtle: color("#35546a", 0x35546a),
    standard: color("#4f7690", 0x4f7690),
    active: color("#7fb0c8", 0x7fb0c8),
    accent: color("#6bb8c7", 0x6bb8c7)
  },
  text: {
    primary: color("#f3f7fb", 0xf3f7fb),
    muted: color("#a9bbcb", 0xa9bbcb),
    dim: color("#71899d", 0x71899d),
    inverse: color("#07111b", 0x07111b)
  },
  status: {
    ready: color("#8fd6a3", 0x8fd6a3),
    pending: color("#f4c95d", 0xf4c95d),
    warning: color("#f28a4b", 0xf28a4b),
    danger: color("#d85d5d", 0xd85d5d),
    success: color("#8fd6a3", 0x8fd6a3),
    // Retained for back-compat with V1 status callers; new code should
    // prefer the `mission.*` cluster below.
    mission: color("#3b78d8", 0x3b78d8),
    resting: color("#8a74d6", 0x8a74d6)
  },
  // Per-phase colors for travel-mission map markers (T37). Returning
  // intentionally shares `traveling`'s blue — both are "in transit" states.
  mission: {
    traveling: color("#3b78d8", 0x3b78d8),
    resolving: color("#f4c95d", 0xf4c95d),
    outcomeReady: color("#3f9f64", 0x3f9f64),
    returning: color("#3b78d8", 0x3b78d8),
    resting: color("#8a74d6", 0x8a74d6),
    complete: color("#6f8ba1", 0x6f8ba1)
  },
  // Bright outline / glyph color for map markers — sits on top of the
  // phase fill color and reads as foreground regardless of the underlying
  // marker color.
  marker: {
    outline: color("#f2f4f8", 0xf2f4f8)
  },
  // Utility colors for non-design effect surfaces. These exist as named
  // tokens so the acceptance criterion "no raw hex literals in src/scenes/"
  // can be enforced without exception.
  utility: {
    // Pure white. Two uses: (1) opaque fill for Graphics objects that
    // serve as GeometryMask sources (only the alpha channel matters);
    // (2) highlight stroke when a literal pure-white visible edge is
    // wanted, distinct from `text.primary` which is slightly off-white.
    opaqueWhite: color("#ffffff", 0xffffff),
    // Near-transparent fill (used at alpha 0.001) for invisible
    // interactive hit areas — they need to capture pointer events without
    // contributing to the visual layer.
    hitArea: color("#000000", 0x000000)
  },
  heroAccent: {
    daystar: color("#f4c95d", 0xf4c95d),
    breakline: color("#56bfff", 0x56bfff),
    slipstream: color("#36d5df", 0x36d5df),
    circuit: color("#50c878", 0x50c878),
    harbor: color("#a9bbcb", 0xa9bbcb),
    relay: color("#f28a4b", 0xf28a4b)
  } satisfies Record<HeroAssetKey, ColorToken>
} as const;

export const V2Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32
} as const;

export const V2TextStyle = {
  label: {
    color: V2Color.text.primary.hex,
    fontFamily: "Arial, sans-serif",
    resolution: TEXT_RENDER_RESOLUTION
  },
  muted: {
    color: V2Color.text.muted.hex,
    fontFamily: "Arial, sans-serif",
    resolution: TEXT_RENDER_RESOLUTION
  },
  dim: {
    color: V2Color.text.dim.hex,
    fontFamily: "Arial, sans-serif",
    resolution: TEXT_RENDER_RESOLUTION
  },
  button: {
    align: "center",
    color: V2Color.text.primary.hex,
    fontFamily: "Arial, sans-serif",
    resolution: TEXT_RENDER_RESOLUTION
  }
} satisfies Record<string, Types.GameObjects.Text.TextStyle>;

export type V2PanelVariant = "hud" | "map" | "roster" | "panel" | "card";

export const V2PanelStyle = {
  hud: {
    fill: V2Color.surface.hud.value,
    stroke: V2Color.border.subtle.value,
    strokeAlpha: 1,
    strokeWidth: 2
  },
  map: {
    fill: V2Color.surface.map.value,
    stroke: V2Color.border.standard.value,
    strokeAlpha: 1,
    strokeWidth: 2
  },
  roster: {
    fill: V2Color.surface.roster.value,
    stroke: V2Color.border.standard.value,
    strokeAlpha: 1,
    strokeWidth: 2
  },
  panel: {
    fill: V2Color.surface.panel.value,
    stroke: V2Color.border.accent.value,
    strokeAlpha: 1,
    strokeWidth: 2
  },
  card: {
    fill: V2Color.surface.card.value,
    stroke: V2Color.border.standard.value,
    strokeAlpha: 1,
    strokeWidth: 2
  }
} satisfies Record<
  V2PanelVariant,
  {
    fill: number;
    stroke: number;
    strokeAlpha: number;
    strokeWidth: number;
  }
>;

export function setV2SceneBackground(
  scene: Scene,
  token: ColorToken = V2Color.background.gameplay
): void {
  scene.cameras.main.setBackgroundColor(token.hex);
}

export function drawV2Panel(
  scene: Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  variant: V2PanelVariant = "panel"
): GameObjects.Rectangle {
  const style = V2PanelStyle[variant];

  return scene.add
    .rectangle(x, y, width, height, style.fill)
    .setOrigin(0)
    .setStrokeStyle(style.strokeWidth, style.stroke, style.strokeAlpha);
}

export function createV2TextButton(
  scene: Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  options: Partial<Types.GameObjects.Text.TextStyle> = {}
): GameObjects.Text {
  const button = scene.add
    .text(x, y, label, {
      ...V2TextStyle.button,
      backgroundColor: V2Color.surface.control.hex,
      padding: {
        x: V2Spacing.lg,
        y: V2Spacing.md
      },
      ...options
    })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });

  button.on("pointerover", () => {
    button.setStyle({ backgroundColor: V2Color.border.accent.hex });
  });

  button.on("pointerout", () => {
    button.setStyle({ backgroundColor: V2Color.surface.control.hex });
  });

  button.on("pointerdown", onClick);

  return button;
}
