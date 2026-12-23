import React, {useEffect, useRef} from 'react';
import type {ArenaAnimationState} from './animationState';
import type {SessionWinnerSide} from '../../core/storage/schema';
import type {TeamSide, TeamSize, TurnMode} from './engine';
import {
  createStadium3DController,
  type Stadium3DController,
  type StadiumScenePropsSnapshot,
} from './stadium3dScene';

export interface TugOfWarStadiumCanvasProps extends StadiumScenePropsSnapshot {
  onWebglFallback: () => void;
}

/**
 * Isolated React wrapper for the Three.js Stadium WebGLRenderer.
 * Mounts renderer & scene once (`useEffect(..., [])`) and passes prop updates via `useRef`
 * so React HUD updates never tear down the 3D scene or reset positions.
 */
export const TugOfWarStadiumCanvas: React.FC<TugOfWarStadiumCanvasProps> = ({
  position,
  targetSteps,
  teamSize,
  activeTeam,
  actingTeam,
  arenaState,
  winnerSide,
  leftHighlightedPlayer,
  rightHighlightedPlayer,
  turnMode,
  awaitingTeacherPick,
  reducedMotion,
  atmosphere,
  onWebglFallback,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<Stadium3DController | null>(null);
  const fallbackCbRef = useRef(onWebglFallback);
  fallbackCbRef.current = onWebglFallback;

  const initialPropsRef = useRef<StadiumScenePropsSnapshot>({
    position,
    targetSteps,
    teamSize,
    activeTeam,
    actingTeam,
    arenaState,
    winnerSide,
    leftHighlightedPlayer,
    rightHighlightedPlayer,
    turnMode,
    awaitingTeacherPick,
    reducedMotion,
    atmosphere,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let ctrl: Stadium3DController | null = null;
    try {
      ctrl = createStadium3DController(
        container,
        initialPropsRef.current,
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

  // Push prop changes straight to the live 3D simulation without re-mounting WebGL
  useEffect(() => {
    const snapshot: StadiumScenePropsSnapshot = {
      position,
      targetSteps,
      teamSize,
      activeTeam,
      actingTeam,
      arenaState,
      winnerSide,
      leftHighlightedPlayer,
      rightHighlightedPlayer,
      turnMode,
      awaitingTeacherPick,
      reducedMotion,
      atmosphere,
    };
    initialPropsRef.current = snapshot;
    controllerRef.current?.syncProps(snapshot);
  }, [
    position,
    targetSteps,
    teamSize,
    activeTeam,
    actingTeam,
    arenaState,
    winnerSide,
    leftHighlightedPlayer,
    rightHighlightedPlayer,
    turnMode,
    awaitingTeacherPick,
    reducedMotion,
    atmosphere,
  ]);

  return (
    <div
      ref={mountRef}
      data-testid="tug-3d-viewport"
      className="h-full w-full"
    />
  );
};
