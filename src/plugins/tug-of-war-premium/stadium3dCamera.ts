import type {SessionWinnerSide} from '../../sdk';
import type {ArenaAnimationState} from './animationState';
import type {TeamSide, TeamSize} from './engine';

export {
  STADIUM_ATMOSPHERE_IDS,
  STADIUM_ATMOSPHERE_PRESETS,
  isValidAtmosphereId,
  nextStadiumAtmosphere,
  readStoredAtmosphere,
  writeStoredAtmosphere,
  type StadiumAtmosphereId,
  type StadiumAtmospherePreset,
} from './atmosphere';

export interface CinematicCameraTarget {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

/**
 * Computes damped broadcast camera pose based on viewport aspect, team size,
 * live rope displacement, near-victory tension, and victory celebration.
 * - `aspect < 1.15` clamps Z up to `19.5m` so narrow HP Portrait & 3-column Buzz center arenas
 *   never clip outer anchor athletes (even in 7v7).
 */
export function computeCinematicCameraTarget(options: {
  aspect: number;
  teamSize: TeamSize;
  ropeWorldX: number;
  arenaState: ArenaAnimationState;
  nearWinSide: TeamSide | null;
  winnerSide: SessionWinnerSide | null;
  elapsedTime: number;
  reducedMotion: boolean;
}): CinematicCameraTarget {
  const {
    aspect,
    teamSize,
    ropeWorldX,
    arenaState,
    nearWinSide,
    winnerSide,
    elapsedTime,
    reducedMotion,
  } = options;

  const safeAspect = Math.max(0.65, aspect);
  const sizeFactor = (teamSize - 4) * 0.55;

  const requiredHalfSpanBySize: Record<TeamSize, number> = {
    3: 5.45,
    4: 6.1,
    5: 6.6,
    6: 6.95,
    7: 7.25,
  };
  const desiredHalfSpanX = requiredHalfSpanBySize[teamSize];

  let baseFov = 35;
  let baseY = 2.4;
  let baseZ = 8.4 + sizeFactor;
  let maxClampZ = 15.2;

  if (safeAspect >= 3.2) {
    // Ultra-wide desktop / IFP top banner strip
    baseFov = 26;
    baseY = 2.05;
    baseZ = 8.6 + sizeFactor;
  } else if (safeAspect >= 2.2) {
    // Wide laptop / tablet arena strip
    baseFov = 30;
    baseY = 2.2;
    baseZ = 8.2 + sizeFactor;
  } else if (safeAspect < 1.15) {
    // Narrow 3-column Buzz center viewport or tall HP Portrait frame
    baseFov = 46;
    baseY = 3.15;
    baseZ = 11.4 + sizeFactor;
    maxClampZ = 19.5;
  } else if (safeAspect < 1.35) {
    // Near-square / 4:3 compact frame
    baseFov = 44;
    baseY = 2.9;
    baseZ = 10.4 + sizeFactor;
    maxClampZ = 17.2;
  } else {
    // 16:9 / 16:10 broadcast frame
    baseFov = 38;
    baseY = 2.55;
    baseZ = 9.0 + sizeFactor;
  }

  const halfFovRad = (baseFov * Math.PI) / 360;
  const rawMinFitZ = desiredHalfSpanX / (Math.tan(halfFovRad) * safeAspect);
  baseZ = Math.min(maxClampZ, Math.max(baseZ, rawMinFitZ));
  if (rawMinFitZ > maxClampZ) {
    const neededTan = desiredHalfSpanX / (maxClampZ * safeAspect);
    const neededFov = (Math.atan(neededTan) * 360) / Math.PI;
    baseFov = Math.min(58, Math.max(baseFov, neededFov));
  }
  if (baseZ > 10.2) {
    baseY = Math.min(4.1, baseY + (baseZ - 10.2) * 0.16);
  }

  const trackX = ropeWorldX * 0.32;

  if (arenaState === 'victory') {
    const winSign =
      winnerSide === 'left' ? -1 : winnerSide === 'right' ? 1 : 0;
    const sweepX = reducedMotion
      ? winSign * 1.35
      : winSign * 1.25 + Math.sin(elapsedTime * 1.35) * 0.55;
    return {
      posX: trackX + sweepX,
      posY: Math.max(1.65, baseY - 0.32),
      posZ: Math.max(5.8, baseZ - 1.15),
      lookX: ropeWorldX * 0.55 + winSign * 1.1,
      lookY: 0.92,
      lookZ: 0,
      fov: Math.max(23, baseFov - 2.5),
    };
  }

  const isPulling = arenaState === 'pulling';
  const isNearWin = nearWinSide !== null;
  const zoomDeltaZ = (isPulling ? 0.42 : 0) + (isNearWin ? 0.5 : 0);
  const zoomDeltaY = (isPulling ? 0.1 : 0) + (isNearWin ? 0.12 : 0);
  const fovDelta = (isPulling ? 1.2 : 0) + (isNearWin ? 1.5 : 0);

  return {
    posX: trackX,
    posY: Math.max(1.6, baseY - zoomDeltaY),
    posZ: Math.max(5.6, baseZ - zoomDeltaZ),
    lookX: ropeWorldX * 0.38,
    lookY: 0.78,
    lookZ: 0,
    fov: Math.max(23, baseFov - fovDelta),
  };
}
