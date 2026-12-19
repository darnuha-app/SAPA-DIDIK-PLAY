export const EXIT_LONG_PRESS_MS = 2000;
export const SWIPE_CANCEL_THRESHOLD_PX = 18;

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Computes normalized progress [0..1] for a continuous hold gesture.
 */
export function computeHoldProgress(
  elapsedMs: number,
  durationMs: number = EXIT_LONG_PRESS_MS,
): number {
  if (durationMs <= 0) {
    return 1;
  }
  if (elapsedMs <= 0) {
    return 0;
  }
  return Math.min(1, elapsedMs / durationMs);
}

/**
 * Returns true if the hold gesture has satisfied the full safety duration.
 */
export function isHoldCompleted(
  elapsedMs: number,
  durationMs: number = EXIT_LONG_PRESS_MS,
): boolean {
  return elapsedMs >= durationMs;
}

/**
 * Detects accidental child swipe/drag away from the hold button.
 */
export function exceededSwipeTolerance(
  start: Point2D,
  current: Point2D,
  thresholdPx: number = SWIPE_CANCEL_THRESHOLD_PX,
): boolean {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  return Math.hypot(dx, dy) > thresholdPx;
}
