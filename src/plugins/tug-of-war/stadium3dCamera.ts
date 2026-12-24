import type {ArenaAnimationState} from './animationState';
import type {SessionWinnerSide} from '../../core/storage/schema';
import type {TeamSide, TeamSize} from './engine';

export type StadiumAtmosphereId = 'siang' | 'sore' | 'malam';

export interface StadiumAtmospherePreset {
  id: StadiumAtmosphereId;
  label: string;
  shortLabel: string;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  rimHex: number;
  rimIntensity: number;
  lampEmissiveHex: number;
  lampEmissiveIntensity: number;
  beamOpacity: number;
  exposure: number;
}

export const STADIUM_ATMOSPHERE_PRESETS: Record<
  StadiumAtmosphereId,
  StadiumAtmospherePreset
> = {
  siang: {
    id: 'siang',
    label: 'Siang Cerah',
    shortLabel: 'Siang',
    skyHex: 0xc5e1ff,
    fogHex: 0xc5e1ff,
    fogDensity: 0.0085,
    hemiSkyHex: 0x93c5fd,
    hemiGroundHex: 0x14532d,
    hemiIntensity: 0.88,
    sunHex: 0xfff0d1,
    sunIntensity: 2.25,
    sunPos: [7.5, 13.5, 10.5],
    rimHex: 0xfef08a,
    rimIntensity: 0.62,
    lampEmissiveHex: 0xfff7ed,
    lampEmissiveIntensity: 0.9,
    beamOpacity: 0.0,
    exposure: 1.04,
  },
  sore: {
    id: 'sore',
    label: 'Sore Emas',
    shortLabel: 'Sore',
    skyHex: 0xf7b97e,
    fogHex: 0xf9c892,
    fogDensity: 0.011,
    hemiSkyHex: 0xfdba74,
    hemiGroundHex: 0x3b2f1e,
    hemiIntensity: 0.82,
    sunHex: 0xff9e44,
    sunIntensity: 2.45,
    sunPos: [-12.0, 6.2, 9.0],
    rimHex: 0xa78bfa,
    rimIntensity: 0.78,
    lampEmissiveHex: 0xfef08a,
    lampEmissiveIntensity: 1.65,
    beamOpacity: 0.06,
    exposure: 1.06,
  },
  malam: {
    id: 'malam',
    label: 'Stadion Malam',
    shortLabel: 'Malam',
    skyHex: 0x0f1b33,
    fogHex: 0x162442,
    fogDensity: 0.013,
    hemiSkyHex: 0x60a5fa,
    hemiGroundHex: 0x064e3b,
    hemiIntensity: 0.78,
    sunHex: 0xe0f2fe,
    sunIntensity: 2.55,
    sunPos: [2.0, 15.0, 8.5],
    rimHex: 0x38bdf8,
    rimIntensity: 0.95,
    lampEmissiveHex: 0xffffff,
    lampEmissiveIntensity: 2.8,
    beamOpacity: 0.14,
    exposure: 1.12,
  },
};

export function nextStadiumAtmosphere(
  current: StadiumAtmosphereId,
): StadiumAtmosphereId {
  if (current === 'siang') return 'sore';
  if (current === 'sore') return 'malam';
  return 'siang';
}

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
 * Guarantees full 3v3..7v7 formation visibility across HP Portrait, HP Landscape 2-column,
 * Tablet, Laptop, and IFP 4K viewports without clipping outer anchor athletes.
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

  const safeAspect = Math.max(0.75, aspect);
  const sizeFactor = (teamSize - 4) * 0.55;

  // Outer anchor athlete span + generous breathing margin per team size (matches stadium3dMath.ts)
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
    // Center-column split (Mode Rebutan desktop/landscape center arena)
    baseFov = 48;
    baseY = 3.1;
    baseZ = 11.4 + sizeFactor;
  } else if (safeAspect < 1.35) {
    // Near-square container
    baseFov = 44;
    baseY = 2.9;
    baseZ = 10.4 + sizeFactor;
  } else {
    // 16:9 / 16:10 broadcast frame (HP Portrait & HP Landscape 2-column split)
    baseFov = 38;
    baseY = 2.55;
    baseZ = 9.0 + sizeFactor;
  }

  // Fit horizontal frustum cleanly to full team span on narrower aspects (HP Portrait / HP Landscape split / Rebutan center)
  const halfFovRad = (baseFov * Math.PI) / 360;
  const minFitZ = desiredHalfSpanX / (Math.tan(halfFovRad) * safeAspect);
  baseZ = Math.min(19.5, Math.max(baseZ, minFitZ));
  if (baseZ > 10.2) {
    baseY = Math.min(3.75, baseY + (baseZ - 10.2) * 0.14);
  }

  // Smooth hero tracking along rope movement (never pushes opposite anchor out of frame)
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
  const fovDelta = (isPulling ? 1.1 : 0) + (isNearWin ? 1.4 : 0);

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
