import React, {useEffect, useRef} from 'react';
import {
  createLccStage3DController,
  type LccStage3DController,
  type LccStagePropsSnapshot,
} from './lccStageScene';

export interface LccStage3DCanvasProps extends LccStagePropsSnapshot {
  onWebglFallback: () => void;
}

/**
 * Isolated React wrapper for the Three.js Broadcast TV Studio WebGLRenderer.
 * Mounts WebGL once (`useEffect(..., [])`) and pushes live match/stage updates
 * via `useRef` so React HUD state changes never reset camera or tear down GPU buffers.
 */
export const LccStage3DCanvas: React.FC<LccStage3DCanvasProps> = ({
  themeId,
  roundId,
  phase,
  membersPerTeam,
  teams,
  activeTeamIndex,
  winnerTeamIndex,
  buzzerOpen,
  reducedMotion,
  celebrationNonce,
  wallHeadline,
  wallSubtitle,
  availableEnvelopeLetters,
  onWebglFallback,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LccStage3DController | null>(null);
  const fallbackCbRef = useRef(onWebglFallback);
  fallbackCbRef.current = onWebglFallback;

  const snapshotRef = useRef<LccStagePropsSnapshot>({
    themeId,
    roundId,
    phase,
    membersPerTeam,
    teams,
    activeTeamIndex,
    winnerTeamIndex,
    buzzerOpen,
    reducedMotion,
    celebrationNonce,
    wallHeadline,
    wallSubtitle,
    availableEnvelopeLetters,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let ctrl: LccStage3DController | null = null;
    try {
      ctrl = createLccStage3DController(
        container,
        snapshotRef.current,
        () => fallbackCbRef.current(),
      );
      controllerRef.current = ctrl;
    } catch {
      fallbackCbRef.current();
      return;
    }

    const canvas = container.querySelector('canvas');
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      fallbackCbRef.current();
    };
    canvas?.addEventListener('webglcontextlost', handleContextLost);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const entry = entries[0];
            if (!entry || !ctrl) return;
            ctrl.resize(
              Math.round(entry.contentRect.width),
              Math.round(entry.contentRect.height),
            );
          })
        : null;
    resizeObserver?.observe(container);

    const handleWindowResize = () => {
      if (!ctrl || !mountRef.current) return;
      ctrl.resize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      window.removeEventListener('resize', handleWindowResize);
      resizeObserver?.disconnect();
      canvas?.removeEventListener('webglcontextlost', handleContextLost);
      ctrl?.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const next: LccStagePropsSnapshot = {
      themeId,
      roundId,
      phase,
      membersPerTeam,
      teams,
      activeTeamIndex,
      winnerTeamIndex,
      buzzerOpen,
      reducedMotion,
      celebrationNonce,
      wallHeadline,
      wallSubtitle,
      availableEnvelopeLetters,
    };
    snapshotRef.current = next;
    controllerRef.current?.syncProps(next);
  }, [
    themeId,
    roundId,
    phase,
    membersPerTeam,
    teams,
    activeTeamIndex,
    winnerTeamIndex,
    buzzerOpen,
    reducedMotion,
    celebrationNonce,
    wallHeadline,
    wallSubtitle,
    availableEnvelopeLetters,
  ]);

  return (
    <div
      ref={mountRef}
      data-testid="lcc-3d-viewport"
      className="h-full w-full"
    />
  );
};

export default LccStage3DCanvas;
