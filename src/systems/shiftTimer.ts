export type GameMode = "Active" | "Inspection";

export const DEFAULT_SHIFT_DURATION_SECONDS = 10 * 60;

export function updateShiftTimerRemaining(
  remainingSeconds: number,
  deltaSeconds: number,
  gameMode: GameMode
): number {
  if (gameMode !== "Active") {
    return remainingSeconds;
  }

  return Math.max(0, remainingSeconds - deltaSeconds);
}

export function formatShiftTimer(remainingSeconds: number): string {
  const clampedSeconds = Math.max(0, Math.ceil(remainingSeconds));
  const minutes = Math.floor(clampedSeconds / 60);
  const seconds = clampedSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
