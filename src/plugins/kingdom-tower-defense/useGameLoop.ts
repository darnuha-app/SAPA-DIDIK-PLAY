import {useEffect, useRef, type MutableRefObject} from 'react';
import {MAX_DELTA_TIME_SEC} from './constants';
import {
  renderKingdomDefenseFrame,
  syncCanvasResolution,
  type CanvasViewportTransform,
} from './canvasRenderer';
import {stepGameSimulation, type EngineAudioCue} from './engine';
import type {
  DebugCalibrationState,
  KingdomDefenseGameState,
  KtdLoadedAssets,
  TowerTypeId,
} from './types';

export interface UseGameLoopParams {
  readonly canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  readonly stateRef: MutableRefObject<KingdomDefenseGameState>;
  readonly assetsRef: MutableRefObject<KtdLoadedAssets | null>;
  readonly viewportRef: MutableRefObject<CanvasViewportTransform>;
  readonly hoveredPadIdRef: MutableRefObject<string | null>;
  readonly previewTowerTypeRef?: MutableRefObject<TowerTypeId | null>;
  readonly debugStateRef: MutableRefObject<DebugCalibrationState | null>;
  readonly onUiSnapshot: (nextState: KingdomDefenseGameState) => void;
  readonly onAudioCues: (cues: readonly EngineAudioCue[]) => void;
  readonly onTabHiddenChange: (hidden: boolean) => void;
  readonly active: boolean;
}

/**
 * Checks whether the hidden `?debugMap=1` calibration overlay is requested via URL query string.
 * Safe to invoke during SSR or Node unit tests.
 */
export function isDebugMapModeEnabled(searchOverride?: string): boolean {
  const search =
    typeof searchOverride === 'string'
      ? searchOverride
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (!search) return false;
  try {
    const params = new URLSearchParams(search);
    return params.get('debugMap') === '1';
  } catch {
    return false;
  }
}

/**
 * Determines whether a HUD/React snapshot should synchronize immediately based on
 * discrete state transitions (preventing unnecessary 60fps React re-renders).
 */
export function shouldSyncUiSnapshot(
  prev: KingdomDefenseGameState,
  next: KingdomDefenseGameState,
): boolean {
  if (prev === next) return false;
  if (
    prev.phase !== next.phase ||
    prev.currentWave !== next.currentWave ||
    prev.mana !== next.mana ||
    prev.hp !== next.hp ||
    prev.meteorCharge !== next.meteorCharge ||
    prev.speed !== next.speed ||
    prev.selectedPadId !== next.selectedPadId ||
    prev.towers.length !== next.towers.length ||
    prev.enemiesDefeated !== next.enemiesDefeated ||
    prev.pauseReasons.length !== next.pauseReasons.length
  ) {
    return true;
  }

  // Sync cooldown countdown once per whole second
  if (Math.ceil(prev.quizCooldownSec) !== Math.ceil(next.quizCooldownSec)) {
    return true;
  }

  // Sync enemy presence transition so Meteor button enables/disables immediately
  const prevHasEnemies = prev.enemies.length > 0;
  const nextHasEnemies = next.enemies.length > 0;
  if (prevHasEnemies !== nextHasEnemies) {
    return true;
  }

  return false;
}

/**
 * Drives the 60fps simulation + Canvas 2D renderer with:
 * - Strictly clamped delta time (`<= 0.05s`)
 * - Automatic pause on `document.visibilitychange` (tab switch / minimize)
 * - Smart HUD snapshot throttling (zero 60fps React re-render pressure)
 * - Guaranteed `cancelAnimationFrame` & listener cleanup on unmount
 */
export function useGameLoop(params: UseGameLoopParams): void {
  const {
    canvasRef,
    stateRef,
    assetsRef,
    viewportRef,
    hoveredPadIdRef,
    previewTowerTypeRef,
    debugStateRef,
    onUiSnapshot,
    onAudioCues,
    onTabHiddenChange,
    active,
  } = params;

  const callbacksRef = useRef({
    onUiSnapshot,
    onAudioCues,
    onTabHiddenChange,
  });
  callbacksRef.current = {
    onUiSnapshot,
    onAudioCues,
    onTabHiddenChange,
  };

  // Auto-pause listener when tab is hidden / switched
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      callbacksRef.current.onTabHiddenChange(document.hidden);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // 60fps requestAnimationFrame loop with full cleanup
  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    let rafId: number | null = null;
    let lastTimestampMs: number | null = null;
    let lastUiSyncMs = 0;

    const frame = (timestampMs: number) => {
      if (lastTimestampMs === null) {
        lastTimestampMs = timestampMs;
      }

      const rawDtSec = Math.min(
        MAX_DELTA_TIME_SEC,
        Math.max(0, (timestampMs - lastTimestampMs) / 1000),
      );
      lastTimestampMs = timestampMs;

      const prevState = stateRef.current;
      const step = stepGameSimulation(prevState, rawDtSec, Date.now());
      stateRef.current = step.state;

      if (step.cues.length > 0) {
        callbacksRef.current.onAudioCues(step.cues);
      }

      if (
        shouldSyncUiSnapshot(prevState, step.state) &&
        (timestampMs - lastUiSyncMs >= 50 || prevState.phase !== step.state.phase)
      ) {
        lastUiSyncMs = timestampMs;
        callbacksRef.current.onUiSnapshot(step.state);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const viewport = viewportRef.current;
        syncCanvasResolution(canvas, viewport);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderKingdomDefenseFrame(ctx, stateRef.current, assetsRef.current, viewport, {
            hoveredPadId: hoveredPadIdRef.current,
            previewTowerType: previewTowerTypeRef?.current ?? null,
            debugState: debugStateRef.current,
          });
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
  }, [
    active,
    assetsRef,
    canvasRef,
    debugStateRef,
    hoveredPadIdRef,
    previewTowerTypeRef,
    stateRef,
    viewportRef,
  ]);
}
