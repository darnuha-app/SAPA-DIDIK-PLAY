import {useEffect, useRef} from 'react';
import {MAX_FRAME_DT_SEC} from './constants';

/**
 * Deterministic `requestAnimationFrame` loop hook with strict delta-time clamping
 * (`dt <= 0.05s`) so karts never teleport after tab switches or frame hiccups.
 * Always cleans up via `cancelAnimationFrame` on unmount.
 */
export function useGameLoop(
  active: boolean,
  onFrame: (dtSec: number, nowMs: number) => void,
): void {
  const callbackRef = useRef(onFrame);
  callbackRef.current = onFrame;

  useEffect(() => {
    if (!active) return;

    let frameId = 0;
    let lastTimeMs: number | null = null;
    let disposed = false;

    const tick = (nowMs: number) => {
      if (disposed) return;
      if (lastTimeMs === null) {
        lastTimeMs = nowMs;
      }
      const rawDtSec = Math.max(0, (nowMs - lastTimeMs) / 1000);
      lastTimeMs = nowMs;
      const clampedDtSec = Math.min(rawDtSec, MAX_FRAME_DT_SEC);

      callbackRef.current(clampedDtSec, nowMs);
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
    };
  }, [active]);
}
