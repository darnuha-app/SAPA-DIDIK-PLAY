import React, {useEffect, useRef} from 'react';
import {gameMotion} from '../../sdk';
import type {LoadedGhostHunterAssets} from './assetManifest';
import {ghostHunterAudio} from './audio';
import {drainEngineEvents, stepGame} from './engine';
import {GhostHunterCanvasRenderer} from './renderer';
import type {GhostHunterEngineState} from './types';

export interface ArenaCanvasProps {
  /** Mutable simulation engine ref owned by game controller (never recreated at 60Hz) */
  engineRef: React.MutableRefObject<GhostHunterEngineState>;
  /** Preloaded studio assets ref */
  assetsRef: React.MutableRefObject<LoadedGhostHunterAssets | null>;
  /** Throttled discrete HUD state sync callback (only fires when UI-relevant state changes) */
  onHudSync: () => void;
  /** Optional accessible label for the live 2.5D arena */
  ariaLabel?: string;
  className?: string;
}

/**
 * Decoupled 60fps Canvas 2D host for Pemburu Hantu Angka (Tahap 3).
 * - Mounts `<canvas>` once; tracks live dimensions via ResizeObserver (DPR capped at 2).
 * - Never triggers 60Hz React state updates; pushes HUD syncs only on discrete state
 *   changes or ~10Hz cooldown/timer ticks.
 */
export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  engineRef,
  assetsRef,
  onHudSync,
  ariaLabel = 'Arena 2.5D Pemburu Pengetahuan',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onHudSyncRef = useRef(onHudSync);
  onHudSyncRef.current = onHudSync;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) return;

    const renderer = new GhostHunterCanvasRenderer();
    let reducedMotion = gameMotion.isReduced();
    const unsubMotion = gameMotion.subscribe((val) => {
      reducedMotion = val;
    });

    let logicalWidth = Math.max(320, container.clientWidth || 800);
    let logicalHeight = Math.max(220, container.clientHeight || 380);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let needsStaticRedraw = true;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      logicalWidth = Math.max(280, Math.round(rect.width || 800));
      logicalHeight = Math.max(190, Math.round(rect.height || 360));
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(logicalWidth * dpr);
      canvas.height = Math.round(logicalHeight * dpr);
      canvas.style.width = `${logicalWidth}px`;
      canvas.style.height = `${logicalHeight}px`;
      needsStaticRedraw = true;
    };

    resizeCanvas();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => resizeCanvas())
        : null;
    resizeObserver?.observe(container);

    let rafId = 0;
    let pauseTimerId = 0;
    let disposed = false;
    let lastTimestamp = performance.now();
    let elapsedTimeSec = 0;
    let lastHudSyncAt = 0;
    let lastHudFingerprint = '';

    const computeHudFingerprint = (st: GhostHunterEngineState): string => {
      const playerBits = st.players
        .map(
          (p) =>
            `${p.hp}:${p.score}:${p.streak}:${p.activeQuestion?.id ?? '-'}:${p.lockoutRemainingMs > 0 ? 1 : 0}:${p.feedback?.kind ?? '-'}`,
        )
        .join('|');
      const ghostBits = st.ghosts
        .map(
          (g) =>
            `${g.instanceId}:${g.hp}:${g.animState}:${g.mistOptionIndex ?? '-'}:${g.visibilityFlickerActive ? 1 : 0}`,
        )
        .join('|');
      return `${st.phase}#${st.wave}#${st.waveCurrentSeals}#${st.sharedHp}#${Math.round(st.beaconCharge)}#${st.beaconActiveRemainingMs > 0 ? 1 : 0}#${playerBits}#${ghostBits}`;
    };

    const scheduleNextFrame = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(frameLoop);
    };

    const frameLoop = (now: number) => {
      if (disposed) return;
      const rawDtSec = Math.max(0, (now - lastTimestamp) / 1000);
      lastTimestamp = now;
      const clampedDt = Math.min(rawDtSec, 0.05);
      const state = engineRef.current;

      const isFrozenPhase =
        state.phase === 'PAUSED' ||
        state.phase === 'SUMMARY' ||
        state.phase === 'LOBBY';

      if (isFrozenPhase) {
        if (needsStaticRedraw) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderer.render(
            ctx,
            logicalWidth,
            logicalHeight,
            assetsRef.current,
            state,
            elapsedTimeSec,
            0,
            reducedMotion,
          );
          needsStaticRedraw = false;
        }
        const fingerprint = computeHudFingerprint(state);
        if (fingerprint !== lastHudFingerprint) {
          lastHudFingerprint = fingerprint;
          lastHudSyncAt = now;
          onHudSyncRef.current();
        }
        pauseTimerId = window.setTimeout(() => {
          lastTimestamp = performance.now();
          scheduleNextFrame();
        }, 120);
        return;
      }

      needsStaticRedraw = true;
      elapsedTimeSec += clampedDt;

      // 1. Advance deterministic simulation
      stepGame(state, clampedDt);

      // 2. Drain engine audio + VFX events
      const events = drainEngineEvents(state);
      if (events.length > 0) {
        const laneCount =
          state.config.matchMode === 'solo' || state.config.matchMode === 'coop'
            ? 1
            : state.config.playerCount;
        renderer.consumeEngineEvents(
          events,
          logicalWidth,
          logicalHeight,
          laneCount,
        );
        for (const ev of events) {
          ghostHunterAudio.dispatchEvent(ev.type, {
            combo: ev.combo,
            sdFriendly: state.config.sdFriendlyMode,
          });
        }
      }

      // 3. Render 2.5D Night Forest Scene at 60fps
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderer.render(
        ctx,
        logicalWidth,
        logicalHeight,
        assetsRef.current,
        state,
        elapsedTimeSec,
        clampedDt,
        reducedMotion,
      );

      // 4. Discrete / throttled HUD sync (never 60Hz React reconciliation!)
      const fingerprint = computeHudFingerprint(state);
      const needsCountdownOrTimerTick =
        (state.phase === 'COUNTDOWN' ||
          state.beaconActiveRemainingMs > 0 ||
          state.players.some((p) => p.lockoutRemainingMs > 0)) &&
        now - lastHudSyncAt >= 120;

      if (fingerprint !== lastHudFingerprint || needsCountdownOrTimerTick) {
        lastHudFingerprint = fingerprint;
        lastHudSyncAt = now;
        onHudSyncRef.current();
      }

      scheduleNextFrame();
    };

    scheduleNextFrame();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(pauseTimerId);
      resizeObserver?.disconnect();
      unsubMotion();
      renderer.pool.clear();
    };
  }, [engineRef, assetsRef]);

  return (
    <div
      ref={containerRef}
      data-testid="ghost-hunter-arena-canvas-wrap"
      className={`relative w-full overflow-hidden bg-[#040B1A] ${className}`}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        data-testid="ghost-hunter-arena-canvas"
        className="block h-full w-full touch-none select-none"
      />
    </div>
  );
};
