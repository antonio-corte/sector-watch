// Sync hero portrait masters from docs/art/approved-assets/ into runtime
// public/assets/heroes/portraits/ with the correct naming convention and
// resized to 1024x1024 (POT, gentle downscale ratio for roster + detail
// display sizes; resampled offline rather than aliased at runtime by WebGL
// bilinear). Uses ImageMagick when available, otherwise macOS sips.
//
// Master naming:    profile_<hero>[_<variant>].png
// Runtime naming:   hero-<hero>-portrait[-<variant>].png
//
// Run: npm run sync:art
// Dry run: npm run sync:art -- --dry-run

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

const MASTER_DIR = resolve("docs/art/approved-assets");
const RUNTIME_DIR = resolve("public/assets/heroes/portraits");
const TARGET_SIZE = 1024;

const HERO_IDS = ["daystar", "breakline", "slipstream", "circuit", "harbor", "relay"] as const;
const VARIANTS = ["", "_injured", "_down"] as const;
const isDryRun = process.argv.includes("--dry-run");

type HeroId = (typeof HERO_IDS)[number];
type Variant = (typeof VARIANTS)[number];
type ResizeTool = {
  name: string;
  resize: (src: string, dst: string) => void;
};

function masterPath(hero: HeroId, variant: Variant): string {
  return `${MASTER_DIR}/profile_${hero}${variant}.png`;
}

function runtimePath(hero: HeroId, variant: Variant): string {
  const suffix = variant === "" ? "" : `-${variant.slice(1)}`;
  return `${RUNTIME_DIR}/hero-${hero}-portrait${suffix}.png`;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) {
    return `${(bytes / 1_000_000).toFixed(2)} MB`;
  }
  return `${(bytes / 1_000).toFixed(0)} KB`;
}

function commandExists(command: string): boolean {
  return spawnSync("sh", ["-c", `command -v ${command}`], { stdio: "ignore" }).status === 0;
}

function getResizeTool(): ResizeTool {
  if (commandExists("magick")) {
    return {
      name: "ImageMagick magick",
      resize: (src, dst) => {
        execFileSync("magick", [
          src,
          "-filter",
          "Lanczos",
          "-resize",
          `${TARGET_SIZE}x${TARGET_SIZE}`,
          "-strip",
          dst
        ]);
      }
    };
  }

  if (commandExists("convert")) {
    return {
      name: "ImageMagick convert",
      resize: (src, dst) => {
        execFileSync("convert", [
          src,
          "-filter",
          "Lanczos",
          "-resize",
          `${TARGET_SIZE}x${TARGET_SIZE}`,
          "-strip",
          dst
        ]);
      }
    };
  }

  if (commandExists("sips")) {
    return {
      name: "macOS sips",
      resize: (src, dst) => {
        execFileSync("sips", ["-z", String(TARGET_SIZE), String(TARGET_SIZE), src, "--out", dst]);
      }
    };
  }

  console.error("No supported image resize tool found.");
  console.error("Install ImageMagick (`magick` or `convert`) or run on macOS with `sips` available.");
  process.exit(1);
}

const resizeTool = getResizeTool();

function syncOne(hero: HeroId, variant: Variant): { srcBytes: number; dstBytes: number } {
  const src = masterPath(hero, variant);
  const dst = runtimePath(hero, variant);

  if (!existsSync(src)) {
    console.error(`  MISSING MASTER: ${src}`);
    process.exit(1);
  }

  const srcBytes = statSync(src).size;
  const dstName = dst.slice(RUNTIME_DIR.length + 1);

  if (isDryRun) {
    const existingDstBytes = existsSync(dst) ? statSync(dst).size : 0;
    const dstSizeLabel = existingDstBytes ? formatBytes(existingDstBytes).padStart(10) : "   missing";

    console.log(
      `  ${dstName.padEnd(40)} ${formatBytes(srcBytes).padStart(10)} -> ${dstSizeLabel}  dry-run`
    );
    return { srcBytes, dstBytes: existingDstBytes };
  }

  resizeTool.resize(src, dst);

  const dstBytes = statSync(dst).size;
  console.log(
    `  ${dstName.padEnd(40)} ${formatBytes(srcBytes).padStart(10)} -> ${formatBytes(dstBytes).padStart(10)}`
  );
  return { srcBytes, dstBytes };
}

if (!existsSync(RUNTIME_DIR)) {
  mkdirSync(RUNTIME_DIR, { recursive: true });
}

console.log(
  `${isDryRun ? "Checking" : "Syncing"} ${HERO_IDS.length * VARIANTS.length} portraits to ${TARGET_SIZE}x${TARGET_SIZE} with ${resizeTool.name}...\n`
);

let totalSrc = 0;
let totalDst = 0;
for (const hero of HERO_IDS) {
  for (const variant of VARIANTS) {
    const { srcBytes, dstBytes } = syncOne(hero, variant);
    totalSrc += srcBytes;
    totalDst += dstBytes;
  }
}

if (isDryRun) {
  console.log(`\nDry run complete. Total current runtime size: ${formatBytes(totalDst)}. No files written.`);
} else {
  console.log(
    `\nDone. Total: ${formatBytes(totalSrc)} masters -> ${formatBytes(totalDst)} runtime (${Math.round(
      (1 - totalDst / totalSrc) * 100
    )}% smaller).`
  );
}
