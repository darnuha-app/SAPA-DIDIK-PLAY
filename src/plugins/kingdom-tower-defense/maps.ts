import type {
  BuildPadDefinition,
  CastleAnchor,
  MapId,
  MapThemeDefinition,
  Point2D,
} from './types';

/**
 * Calibrated S-Curve dirt road centerline in 1280x720 virtual coordinates.
 * Shared identically across Lembah Zamrud, Gurun Piramida, and Puncak Salju.
 * Can be visually fine-tuned at runtime using `?debugMap=1`.
 */
export const SHARED_S_CURVE_WAYPOINTS: readonly Point2D[] = [
  {x: -24, y: 192},
  {x: 68, y: 194},
  {x: 188, y: 212},
  {x: 306, y: 196},
  {x: 416, y: 198},
  {x: 492, y: 232},
  {x: 518, y: 286},
  {x: 490, y: 344},
  {x: 400, y: 384},
  {x: 334, y: 428},
  {x: 318, y: 488},
  {x: 348, y: 548},
  {x: 442, y: 584},
  {x: 546, y: 580},
  {x: 640, y: 548},
  {x: 738, y: 544},
  {x: 838, y: 526},
  {x: 884, y: 470},
  {x: 856, y: 408},
  {x: 766, y: 360},
  {x: 714, y: 304},
  {x: 726, y: 238},
  {x: 792, y: 196},
  {x: 884, y: 192},
  {x: 968, y: 224},
  {x: 1048, y: 252},
  {x: 1122, y: 250},
] as const;

/**
 * 9 Stone Circular Build Pads calibrated from map-emerald.webp (1280x720).
 * Notice pad-4 (y=613) and pad-5 (y=631) sit low at ~85-88% height, so bottom-center UI stays completely clear.
 */
export const SHARED_BUILD_PADS: readonly BuildPadDefinition[] = [
  {id: 'pad-1', index: 1, x: 292, y: 114, radius: 44},
  {id: 'pad-2', index: 2, x: 382, y: 282, radius: 44},
  {id: 'pad-3', index: 3, x: 453, y: 475, radius: 44},
  {id: 'pad-4', index: 4, x: 271, y: 613, radius: 44},
  {id: 'pad-5', index: 5, x: 735, y: 631, radius: 44},
  {id: 'pad-6', index: 6, x: 748, y: 451, radius: 44},
  {id: 'pad-7', index: 7, x: 851, y: 279, radius: 44},
  {id: 'pad-8', index: 8, x: 866, y: 111, radius: 44},
  {id: 'pad-9', index: 9, x: 1055, y: 164, radius: 44},
] as const;

/**
 * Castle stone circular platform anchor on the right side (x≈1188, y≈245).
 */
export const SHARED_CASTLE_ANCHOR: CastleAnchor = {
  x: 1188,
  y: 252,
  shieldCenterX: 1184,
  shieldCenterY: 184,
  shieldRadius: 108,
  renderWidth: 214,
  renderHeight: 214,
} as const;

export const MAP_ORDER: readonly MapId[] = ['emerald', 'desert', 'snow'] as const;

export const MAP_THEMES: Readonly<Record<MapId, MapThemeDefinition>> = {
  emerald: {
    id: 'emerald',
    name: 'Lembah Zamrud',
    subtitle: 'Padang hijau rimbun dengan kolam kristal',
    assetKey: 'mapEmerald',
    accentHex: '#10B981',
    fallbackGradient: ['#1E5631', '#4C9A2A'],
    pathColorHex: '#D8B376',
    shieldTintHex: '#38BDF8',
    waypoints: SHARED_S_CURVE_WAYPOINTS,
    pads: SHARED_BUILD_PADS,
    castle: SHARED_CASTLE_ANCHOR,
  },
  desert: {
    id: 'desert',
    name: 'Gurun Piramida',
    subtitle: 'Pasir keemasan dengan oase kuno',
    assetKey: 'mapDesert',
    accentHex: '#F59E0B',
    fallbackGradient: ['#B45309', '#F59E0B'],
    pathColorHex: '#C28E4C',
    shieldTintHex: '#FCD34D',
    waypoints: SHARED_S_CURVE_WAYPOINTS,
    pads: SHARED_BUILD_PADS,
    castle: SHARED_CASTLE_ANCHOR,
  },
  snow: {
    id: 'snow',
    name: 'Puncak Salju',
    subtitle: 'Lembah es berkilau di lereng utara',
    assetKey: 'mapSnow',
    accentHex: '#38BDF8',
    fallbackGradient: ['#1E3A5F', '#93C5FD'],
    pathColorHex: '#CBD5E1',
    shieldTintHex: '#67E8F9',
    waypoints: SHARED_S_CURVE_WAYPOINTS,
    pads: SHARED_BUILD_PADS,
    castle: SHARED_CASTLE_ANCHOR,
  },
} as const;

export const DEFAULT_MAP_ID: MapId = 'emerald';

export interface PathGeometryLookup {
  readonly waypoints: readonly Point2D[];
  readonly cumulativeLengths: readonly number[];
  readonly totalLength: number;
}

export function buildPathGeometryLookup(
  waypoints: readonly Point2D[],
): PathGeometryLookup {
  const cumulativeLengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const a = waypoints[i - 1];
    const b = waypoints[i];
    total += Math.hypot(b.x - a.x, b.y - a.y);
    cumulativeLengths.push(total);
  }
  return {
    waypoints,
    cumulativeLengths,
    totalLength: total,
  };
}

export const SHARED_PATH_LOOKUP: PathGeometryLookup = buildPathGeometryLookup(
  SHARED_S_CURVE_WAYPOINTS,
);

export interface SampledPathPose {
  readonly x: number;
  readonly y: number;
  readonly dirX: number;
  readonly dirY: number;
  readonly reachedEnd: boolean;
}

/**
 * Samples an exact `(x, y)` position and unit direction `(dirX, dirY)` along the S-curve road
 * for a given traveled distance in virtual pixels.
 */
export function samplePathAtDistance(
  distance: number,
  lookup: PathGeometryLookup = SHARED_PATH_LOOKUP,
): SampledPathPose {
  const pts = lookup.waypoints;
  if (pts.length === 0) {
    return {x: 0, y: 0, dirX: 1, dirY: 0, reachedEnd: true};
  }
  if (pts.length === 1) {
    return {x: pts[0].x, y: pts[0].y, dirX: 1, dirY: 0, reachedEnd: true};
  }

  if (distance <= 0) {
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    const len = Math.max(0.0001, Math.hypot(dx, dy));
    return {x: pts[0].x, y: pts[0].y, dirX: dx / len, dirY: dy / len, reachedEnd: false};
  }

  if (distance >= lookup.totalLength) {
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const dx = last.x - prev.x;
    const dy = last.y - prev.y;
    const len = Math.max(0.0001, Math.hypot(dx, dy));
    return {x: last.x, y: last.y, dirX: dx / len, dirY: dy / len, reachedEnd: true};
  }

  const cum = lookup.cumulativeLengths;
  let segIdx = 0;
  for (let i = 1; i < cum.length; i++) {
    if (cum[i] >= distance || i === cum.length - 1) {
      segIdx = i - 1;
      break;
    }
  }

  const a = pts[segIdx];
  const b = pts[segIdx + 1];
  const segLen = Math.max(0.0001, cum[segIdx + 1] - cum[segIdx]);
  const localT = Math.max(0, Math.min(1, (distance - cum[segIdx]) / segLen));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(0.0001, Math.hypot(dx, dy));

  return {
    x: a.x + dx * localT,
    y: a.y + dy * localT,
    dirX: dx / len,
    dirY: dy / len,
    reachedEnd: false,
  };
}

/**
 * Computes adaptive virtual-pixel hit padding around the 9 stone pads so compact mobile
 * screens (`scale < 0.72`, e.g. 640x360) remain easy to tap accurately (~68px CSS diameter),
 * while Desktop & IFP screens keep tight precision (`14` virtual px).
 */
export function computeAdaptivePadHitPadding(
  scale: number,
  isTouchDevice: boolean = false,
): number {
  if (!Number.isFinite(scale) || scale <= 0) {
    return 14;
  }
  if (scale < 0.72) {
    return 24;
  }
  if (isTouchDevice && scale < 0.88) {
    return 20;
  }
  return 14;
}

/**
 * Finds the build pad under a virtual `(x, y)` pointer tap with generous touch padding for IFP & mobile.
 */
export function findPadAtPoint(
  x: number,
  y: number,
  pads: readonly BuildPadDefinition[] = SHARED_BUILD_PADS,
  hitPadding: number = 12,
): BuildPadDefinition | null {
  let closest: BuildPadDefinition | null = null;
  let closestDist = Number.POSITIVE_INFINITY;

  for (const pad of pads) {
    const dist = Math.hypot(x - pad.x, y - pad.y);
    if (dist <= pad.radius + hitPadding && dist < closestDist) {
      closest = pad;
      closestDist = dist;
    }
  }

  return closest;
}

export function getMapTheme(mapId: MapId): MapThemeDefinition {
  return MAP_THEMES[mapId] ?? MAP_THEMES.emerald;
}

/**
 * Formats calibrated coordinates from `?debugMap=1` into ready-to-paste JSON.
 */
export function formatCalibrationJson(params: {
  waypoints: readonly Point2D[];
  pads: readonly Point2D[];
  castle: Point2D;
}): string {
  return JSON.stringify(
    {
      waypoints: params.waypoints.map((p) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
      })),
      pads: params.pads.map((p, idx) => ({
        id: `pad-${idx + 1}`,
        index: idx + 1,
        x: Math.round(p.x),
        y: Math.round(p.y),
        radius: 44,
      })),
      castle: {
        x: Math.round(params.castle.x),
        y: Math.round(params.castle.y),
      },
    },
    null,
    2,
  );
}
