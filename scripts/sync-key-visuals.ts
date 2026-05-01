// Sync large V2 visual masters from docs/art/approved-assets/ into runtime
// public/assets/ at HiDPI-friendly sizes. These runtime copies are tuned to
// the current 1280x720 logical layout at a 2x backing store.
//
// Run: npm run sync:visuals
// Dry run: npm run sync:visuals -- --dry-run

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";

type SyncTarget = {
  label: string;
  src: string;
  dst: string;
  width: number;
  height: number;
};

const TARGETS: SyncTarget[] = [
  {
    label: "main menu background",
    src: "docs/art/approved-assets/main.png",
    dst: "public/assets/branding/dispatch-main-background.png",
    width: 2560,
    height: 1097
  },
  {
    label: "main menu logo",
    src: "docs/art/approved-assets/logo_black.png",
    dst: "public/assets/branding/logo/sector-watch-logo-black.png",
    width: 720,
    height: 402
  },
  {
    label: "downtown map",
    src: "docs/art/approved-assets/map_downtown.png",
    dst: "public/assets/map/backgrounds/map-downtown.png",
    width: 2448,
    height: 1378
  }
] as const;

const isDryRun = process.argv.includes("--dry-run");

type ResizeTool = {
  name: string;
  resize: (target: SyncTarget) => void;
};

function commandExists(command: string): boolean {
  return spawnSync("sh", ["-c", `command -v ${command}`], { stdio: "ignore" }).status === 0;
}

function getResizeTool(): ResizeTool {
  if (commandExists("magick")) {
    return {
      name: "ImageMagick magick",
      resize: (target) => {
        execFileSync("magick", [
          target.src,
          "-filter",
          "Lanczos",
          "-resize",
          `${target.width}x${target.height}!`,
          "-strip",
          target.dst
        ]);
      }
    };
  }

  if (commandExists("convert")) {
    return {
      name: "ImageMagick convert",
      resize: (target) => {
        execFileSync("convert", [
          target.src,
          "-filter",
          "Lanczos",
          "-resize",
          `${target.width}x${target.height}!`,
          "-strip",
          target.dst
        ]);
      }
    };
  }

  if (commandExists("sips")) {
    return {
      name: "macOS sips",
      resize: (target) => {
        execFileSync("sips", [
          "-z",
          String(target.height),
          String(target.width),
          target.src,
          "--out",
          target.dst
        ]);
      }
    };
  }

  console.error("No supported image resize tool found.");
  console.error("Install ImageMagick (`magick` or `convert`) or run on macOS with `sips` available.");
  process.exit(1);
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) {
    return `${(bytes / 1_000_000).toFixed(2)} MB`;
  }

  return `${(bytes / 1_000).toFixed(0)} KB`;
}

function syncOne(target: SyncTarget, resizeTool: ResizeTool): { srcBytes: number; dstBytes: number } {
  const src = resolve(target.src);
  const dst = resolve(target.dst);

  if (!existsSync(src)) {
    console.error(`Missing master: ${src}`);
    process.exit(1);
  }

  const srcBytes = statSync(src).size;
  const existingDstBytes = existsSync(dst) ? statSync(dst).size : 0;

  if (isDryRun) {
    const dstSizeLabel = existingDstBytes ? formatBytes(existingDstBytes).padStart(10) : "   missing";
    console.log(
      `  ${target.label.padEnd(22)} ${target.width}x${target.height} ${formatBytes(srcBytes).padStart(10)} -> ${dstSizeLabel}  dry-run`
    );
    return { srcBytes, dstBytes: existingDstBytes };
  }

  mkdirSync(dirname(dst), { recursive: true });
  resizeTool.resize({ ...target, src, dst });

  const dstBytes = statSync(dst).size;
  console.log(
    `  ${target.label.padEnd(22)} ${target.width}x${target.height} ${formatBytes(srcBytes).padStart(10)} -> ${formatBytes(dstBytes).padStart(10)}`
  );

  return { srcBytes, dstBytes };
}

const resizeTool = getResizeTool();

console.log(
  `${isDryRun ? "Checking" : "Syncing"} ${TARGETS.length} key visuals with ${resizeTool.name}...\n`
);

let totalSrc = 0;
let totalDst = 0;
for (const target of TARGETS) {
  const { srcBytes, dstBytes } = syncOne(target, resizeTool);
  totalSrc += srcBytes;
  totalDst += dstBytes;
}

if (isDryRun) {
  console.log(`\nDry run complete. Total current runtime size: ${formatBytes(totalDst)}. No files written.`);
} else {
  console.log(`\nDone. Total: ${formatBytes(totalSrc)} masters -> ${formatBytes(totalDst)} runtime.`);
}
