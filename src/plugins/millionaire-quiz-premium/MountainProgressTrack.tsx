import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Crown, Flag, Maximize2, Mountain, ShieldCheck, TrendingUp} from 'lucide-react';
import {
  SUMMIT_ALTITUDE_MDPL,
  formatAltitudeMdpl,
  type MillionaireProPlayMode,
  type MountainLadderNode,
  type TeamId,
} from './engine';

import {
  MILLIONAIRE_PRO_ASSETS,
  getAssetSrcWithFallback,
} from './assets';

const SCENIC_TRAIL_BG_SRC = getAssetSrcWithFallback('trailMahameru');
const SCENIC_TRAIL_FALLBACK_SRC = MILLIONAIRE_PRO_ASSETS.trailMahameru.fallbackDataUri;
const IMG_W = 1000;
const IMG_H = 562.5;

/**
 * Framed scenic viewBox covering the complete Mahameru ascent from foreground Basecamp
 * & wooden bridge up through the green tent camp, fence switchbacks, and Summit Flag.
 */
const MAP_VB_X = 376;
const MAP_VB_Y = 0;
const MAP_VB_W = 436;
const MAP_VB_H = 562.5;
const COMPACT_VB_X = 392;
const COMPACT_VB_W = 408;

export interface MountainProgressTrackProps {
  ladder: readonly MountainLadderNode[];
  playMode: MillionaireProPlayMode;
  isFastRace?: boolean;
  redLevel: number;
  blueLevel: number;
  redName: string;
  blueName: string;
  activeTeam: TeamId;
  reducedMotion?: boolean;
  variant?: 'full' | 'compact';
  /** Sleek live mobile-landscape framing with floating altitude badge and zero vertical waste */
  compactLandscape?: boolean;
  /** Uses meet framing so Summit Flag & Basecamp never crop on short landscape viewports */
  preventCrop?: boolean;
  onOpenFullTrack?: () => void;
}

interface TrailWaypoint {
  readonly x: number;
  readonly y: number;
  /** Preferred roadside shoulder side (-1 = left of uphill travel, +1 = right of uphill travel) */
  readonly edgeSide: -1 | 1;
}

/**
 * Pixel-calibrated centerline waypoints tracing the winding dirt trail in
 * `/assets/aistudio/Gemini_Generated_Image__22__2da4feb5.webp` (16:9 -> 1000x562.5).
 * Order: Foreground dirt clearing (Pos 0 / Basecamp) -> wooden bridge -> grassy bend
 * -> green tent camp -> wooden fence switchbacks -> upper ridge -> Mahameru summit crater.
 */
const SCENIC_TRAIL_WAYPOINTS: readonly TrailWaypoint[] = [
  {x: 615, y: 515, edgeSide: -1}, // Basecamp foreground clearing (Pos 0 / START)
  {x: 556, y: 508, edgeSide: -1}, // Approaching wooden bridge
  {x: 486, y: 492, edgeSide: -1}, // Crossing wooden bridge
  {x: 424, y: 462, edgeSide: 1}, // Lower-left bend past bridge
  {x: 464, y: 434, edgeSide: -1}, // Grassy slope climb
  {x: 534, y: 410, edgeSide: 1}, // Mid-lower ridge path
  {x: 602, y: 386, edgeSide: -1}, // Approaching green tent camp
  {x: 628, y: 360, edgeSide: 1}, // Beside green tent camp
  {x: 574, y: 332, edgeSide: -1}, // Left bend above camp
  {x: 618, y: 308, edgeSide: 1}, // Wooden fence lower climb
  {x: 678, y: 285, edgeSide: -1}, // Wooden fence straightaway
  {x: 734, y: 260, edgeSide: -1}, // Right rocky hairpin
  {x: 692, y: 232, edgeSide: 1}, // Upper wooden rail bridge
  {x: 642, y: 204, edgeSide: -1}, // Volcano cone shoulder
  {x: 698, y: 184, edgeSide: 1}, // Upper volcanic slope
  {x: 728, y: 168, edgeSide: -1}, // Final switchback
  {x: 702, y: 148, edgeSide: -1}, // Summit volcanic crater rim (PUNCAK 3.676 MDPL)
];

interface SampledTrailPoint {
  readonly x: number;
  readonly y: number;
  /** Unit tangent along uphill direction */
  readonly tx: number;
  readonly ty: number;
  /** Unit left-of-travel normal */
  readonly nx: number;
  readonly ny: number;
  /** Outward roadside edge anchor */
  readonly edgeX: number;
  readonly edgeY: number;
  readonly labelSide: 'left' | 'right';
}

interface TrailSplineLookup {
  readonly totalLength: number;
  readonly cumLengths: readonly number[];
}

function buildTrailLookup(): TrailSplineLookup {
  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < SCENIC_TRAIL_WAYPOINTS.length; i++) {
    const prev = SCENIC_TRAIL_WAYPOINTS[i - 1];
    const curr = SCENIC_TRAIL_WAYPOINTS[i];
    total += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    cumLengths.push(total);
  }
  return {totalLength: total, cumLengths};
}

const TRAIL_LOOKUP = buildTrailLookup();

function sampleScenicTrail(
  rawT: number,
  edgeDistance: number = 22,
  overrideSide?: -1 | 1,
): SampledTrailPoint {
  const t = Math.max(0, Math.min(1, rawT));
  const targetDist = t * TRAIL_LOOKUP.totalLength;
  const pts = SCENIC_TRAIL_WAYPOINTS;
  const cum = TRAIL_LOOKUP.cumLengths;

  let segIdx = 0;
  for (let i = 1; i < cum.length; i++) {
    if (cum[i] >= targetDist || i === cum.length - 1) {
      segIdx = i - 1;
      break;
    }
  }

  const a = pts[segIdx];
  const b = pts[Math.min(pts.length - 1, segIdx + 1)];
  const segLen = Math.max(0.0001, cum[segIdx + 1] - cum[segIdx]);
  const localT = Math.max(0, Math.min(1, (targetDist - cum[segIdx]) / segLen));

  const x = a.x + (b.x - a.x) * localT;
  const y = a.y + (b.y - a.y) * localT;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(0.0001, Math.hypot(dx, dy));
  const tx = dx / len;
  const ty = dy / len;

  const rawLeftNx = -ty;
  const rawLeftNy = tx;

  const side = overrideSide ?? (localT < 0.5 ? a.edgeSide : b.edgeSide);
  let edgeNx = side === -1 ? rawLeftNx : -rawLeftNx;
  let edgeNy = side === -1 ? rawLeftNy : -rawLeftNy;
  if (Math.abs(edgeNx) < 0.45) {
    edgeNx = side * 0.85;
    edgeNy = edgeNy * 0.45;
  }
  const nLen = Math.max(0.0001, Math.hypot(edgeNx, edgeNy));
  edgeNx /= nLen;
  edgeNy /= nLen;

  const rawEdgeX = x + edgeNx * edgeDistance;
  const rawEdgeY = y + edgeNy * edgeDistance;
  const edgeX = Math.max(MAP_VB_X + 26, Math.min(MAP_VB_X + MAP_VB_W - 26, rawEdgeX));
  const edgeY = Math.max(MAP_VB_Y + 42, Math.min(IMG_H - 36, rawEdgeY));
  const labelSide: 'left' | 'right' = edgeX >= x ? 'right' : 'left';

  return {
    x,
    y,
    tx,
    ty,
    nx: rawLeftNx,
    ny: rawLeftNy,
    edgeX,
    edgeY,
    labelSide,
  };
}

function getLevelTrailProgress(level: number, totalPos: number): number {
  if (totalPos <= 0 || level <= 0) return 0;
  if (totalPos === 1) return 1;
  const clamped = Math.max(1, Math.min(totalPos, level));
  // Pos 1 starts past the bridge (t = 0.18); Pos N reaches Summit crater (t = 1.0)
  return 0.18 + ((clamped - 1) / (totalPos - 1)) * 0.82;
}

/**
 * Smoothly animates a hiker's trail progress `t` along the winding dirt road
 * whenever their level changes, returning live `(t, isWalking)` state.
 */
function useAnimatedTrailProgress(
  targetT: number,
  reducedMotion: boolean,
): {currentT: number; isWalking: boolean} {
  const [currentT, setCurrentT] = useState(targetT);
  const [isWalking, setIsWalking] = useState(false);
  const currentTRef = useRef(targetT);

  useEffect(() => {
    if (reducedMotion || Math.abs(targetT - currentTRef.current) < 0.002) {
      currentTRef.current = targetT;
      setCurrentT(targetT);
      setIsWalking(false);
      return;
    }

    const startT = currentTRef.current;
    const deltaT = targetT - startT;
    const durationMs = Math.max(650, Math.min(1350, Math.abs(deltaT) * 2800 + 550));
    const startTime = performance.now();
    let rafId = 0;
    setIsWalking(true);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / durationMs);
      const eased =
        ratio < 0.5
          ? 2 * ratio * ratio
          : 1 - Math.pow(-2 * ratio + 2, 2) / 2;
      const nextT = startT + deltaT * eased;
      currentTRef.current = nextT;
      setCurrentT(nextT);
      if (ratio < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setIsWalking(false);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [targetT, reducedMotion]);

  return {currentT, isWalking};
}

interface ExpeditionHikerProps {
  teamId: TeamId;
  badgeLetter: string;
  x: number;
  y: number;
  facing: 1 | -1;
  isActive: boolean;
  isWalking: boolean;
  reducedMotion: boolean;
  scale?: number;
}

/**
 * Illustrated SVG mini-climber character with backpack, explorer cap, trekking pole,
 * ground shadow, and real striding walk animation along the mountain trail.
 */
const ExpeditionHiker: React.FC<ExpeditionHikerProps> = ({
  teamId,
  badgeLetter,
  x,
  y,
  facing,
  isActive,
  isWalking,
  reducedMotion,
  scale = 1,
}) => {
  const isRed = teamId === 'red';
  const jacketMain = isRed ? '#DC2626' : '#2563EB';
  const jacketDark = isRed ? '#991B1B' : '#1E40AF';
  const packColor = isRed ? '#7F1D1D' : '#1E3A8A';
  const accentGold = '#FDE047';
  const haloColor = isRed ? '#FCA5A5' : '#93C5FD';
  const walkActive = !reducedMotion && isWalking;
  const marchIdle = !reducedMotion && !isWalking && isActive;

  return (
    <g
      data-testid={`mp-marker-${teamId}`}
      data-walking={isWalking || isActive ? 'true' : 'false'}
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(2)})`}
    >
      {/* Active ground beacon ring under boots */}
      {isActive && (
        <ellipse
          cx="0"
          cy="1"
          rx="17"
          ry="6.5"
          fill="none"
          stroke={haloColor}
          strokeWidth="2.5"
          className={!reducedMotion ? 'mp-hiker-ring' : undefined}
        />
      )}

      {/* Ground contact shadow right on the dirt path */}
      <ellipse cx="0" cy="1.8" rx="12.5" ry="4.6" fill="#0F172A" opacity="0.52" />

      {/* Walking dust puffs behind boots while striding */}
      {walkActive && (
        <g opacity="0.75">
          <circle
            cx={facing === 1 ? -11 : 11}
            cy="-1"
            r="3.2"
            fill="#FDE68A"
            className="mp-dust-puff"
          />
          <circle
            cx={facing === 1 ? -16 : 16}
            cy="-3"
            r="2.2"
            fill="#FEF3C7"
            className="mp-dust-puff-2"
          />
        </g>
      )}

      {/* Character body group */}
      <g transform={`scale(${facing}, 1)`}>
        <g
          className={
            walkActive
              ? 'mp-hiker-bob'
              : marchIdle
                ? 'mp-hiker-march-bob'
                : undefined
          }
        >
          {/* Back Leg */}
          <g
            className={
              walkActive
                ? 'mp-leg-back'
                : marchIdle
                  ? 'mp-leg-back-gentle'
                  : undefined
            }
          >
            <line
              x1="-1"
              y1="-11"
              x2="-4.5"
              y2="-1.5"
              stroke="#334155"
              strokeWidth="4.4"
              strokeLinecap="round"
            />
            <ellipse cx="-3.5" cy="-0.8" rx="3.5" ry="2.1" fill="#78350F" />
          </g>

          {/* Back Arm */}
          <line
            x1="1"
            y1="-20"
            x2="-4.5"
            y2="-12.5"
            stroke={jacketDark}
            strokeWidth="3.3"
            strokeLinecap="round"
          />

          {/* Expedition Backpack + Sleeping Roll */}
          <rect
            x="-12.5"
            y="-24"
            width="8.5"
            height="13"
            rx="3.2"
            fill={packColor}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
          <rect
            x="-12"
            y="-26.8"
            width="7.5"
            height="3.4"
            rx="1.6"
            fill={accentGold}
            stroke="#78350F"
            strokeWidth="0.8"
          />

          {/* Front Leg */}
          <g
            className={
              walkActive
                ? 'mp-leg-front'
                : marchIdle
                  ? 'mp-leg-front-gentle'
                  : undefined
            }
          >
            <line
              x1="1.5"
              y1="-11"
              x2="4.5"
              y2="-1.5"
              stroke="#1E293B"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <ellipse cx="5.8" cy="-0.8" rx="3.7" ry="2.1" fill="#92400E" />
          </g>

          {/* Torso Jacket */}
          <rect
            x="-5.5"
            y="-24.5"
            width="11.5"
            height="14.5"
            rx="4.5"
            fill={jacketMain}
            stroke="#FFFFFF"
            strokeWidth="1.6"
          />
          <line
            x1="-4"
            y1="-17.5"
            x2="4.8"
            y2="-17.5"
            stroke={accentGold}
            strokeWidth="2.3"
            strokeLinecap="round"
          />

          {/* Front Arm + Trekking Pole */}
          <g
            className={
              walkActive
                ? 'mp-arm-pole'
                : marchIdle
                  ? 'mp-arm-pole-gentle'
                  : undefined
            }
          >
            <line
              x1="2.5"
              y1="-20.5"
              x2="8.2"
              y2="-14"
              stroke={jacketMain}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <circle cx="8.5" cy="-13.6" r="2.2" fill="#FDBA74" />
            <line
              x1="8.2"
              y1="-17"
              x2="12.5"
              y2="0.5"
              stroke="#F8FAFC"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <line
              x1="10.4"
              y1="-2.2"
              x2="13.6"
              y2="-2.8"
              stroke="#334155"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>

          {/* Head + Explorer Cap */}
          <circle
            cx="0.8"
            cy="-30.5"
            r="6.2"
            fill="#FED7AA"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          <path
            d="M -5.4 -31.5 C -5.4 -37.2, 6.8 -37.2, 6.8 -31.5 Z"
            fill={jacketMain}
            stroke="#FFFFFF"
            strokeWidth="1.1"
          />
          <path d="M 1.5 -32 L 10.2 -30.8 L 6.2 -29.6 Z" fill={jacketDark} />
          <circle cx="3.6" cy="-30.2" r="1.1" fill="#0F172A" />
        </g>
      </g>

      {/* High-Contrast Team Pin Above Head */}
      <g transform="translate(0, -45)">
        <circle
          r="8.2"
          fill={jacketMain}
          stroke="#FFFFFF"
          strokeWidth="1.9"
        />
        <text
          y="3.3"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="9.5"
          fontWeight="900"
          fontFamily="sans-serif"
        >
          {badgeLetter}
        </text>
      </g>
    </g>
  );
};

/**
 * Dynamic Mahameru 3.676 MDPL Expedition Track (`1..N`).
 * Renders the vertical-ascent mountain trail artwork with guaranteed 100% Start-to-Summit
 * framing across Mobile, Tablet, Laptop, and IFP, roadside-edge Pos signposts,
 * and animated walking hikers traveling down the center of the dirt trail.
 */
export const MountainProgressTrack: React.FC<MountainProgressTrackProps> = ({
  ladder,
  playMode,
  isFastRace = false,
  redLevel,
  blueLevel,
  redName,
  blueName,
  activeTeam,
  reducedMotion = false,
  variant = 'full',
  compactLandscape = false,
  preventCrop = false,
  onOpenFullTrack,
}) => {
  const [bgLoadError, setBgLoadError] = useState(false);
  const [climbCallout, setClimbCallout] = useState<{
    teamId: TeamId;
    label: string;
  } | null>(null);
  const prevLevelsRef = useRef<{red: number; blue: number}>({
    red: redLevel,
    blue: blueLevel,
  });
  const calloutTimerRef = useRef<number | null>(null);
  const totalPos = ladder.length;

  useEffect(() => {
    const prev = prevLevelsRef.current;
    let nextCallout: {teamId: TeamId; label: string} | null = null;
    if (redLevel > prev.red) {
      const node = ladder[redLevel - 1];
      const tag = playMode === 'solo' ? 'Naik' : redName;
      nextCallout = {
        teamId: 'red',
        label: node
          ? `${tag} · Pos ${node.level} (${formatAltitudeMdpl(node.altitude)})`
          : `${tag} · Pos ${redLevel}`,
      };
    } else if (playMode === 'local_teams' && blueLevel > prev.blue) {
      const node = ladder[blueLevel - 1];
      nextCallout = {
        teamId: 'blue',
        label: node
          ? `${blueName} · Pos ${node.level} (${formatAltitudeMdpl(node.altitude)})`
          : `${blueName} · Pos ${blueLevel}`,
      };
    }
    prevLevelsRef.current = {red: redLevel, blue: blueLevel};

    if (!nextCallout) return;
    setClimbCallout(nextCallout);
    if (calloutTimerRef.current !== null) {
      window.clearTimeout(calloutTimerRef.current);
    }
    calloutTimerRef.current = window.setTimeout(() => {
      calloutTimerRef.current = null;
      setClimbCallout(null);
    }, reducedMotion ? 1100 : 1900);
  }, [redLevel, blueLevel, playMode, redName, blueName, ladder, reducedMotion]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) {
        window.clearTimeout(calloutTimerRef.current);
      }
    };
  }, []);

  const redTargetT = getLevelTrailProgress(redLevel, totalPos);
  const blueTargetT = getLevelTrailProgress(blueLevel, totalPos);
  const redAnim = useAnimatedTrailProgress(redTargetT, reducedMotion);
  const blueAnim = useAnimatedTrailProgress(blueTargetT, reducedMotion);

  const posNodes = useMemo(() => {
    const denseMode = totalPos >= 12;
    const baseEdgeOffset = denseMode ? 18 : 22;
    return ladder.map((node, idx) => {
      const t = getLevelTrailProgress(node.level, totalPos);
      const taper = 1 - t * 0.18;
      const overrideSide: -1 | 1 | undefined =
        node.isSummit
          ? -1
          : t > 0.72
            ? idx % 2 === 0
              ? -1
              : 1
            : undefined;
      const sample = sampleScenicTrail(t, baseEdgeOffset * taper, overrideSide);
      return {node, t, sample};
    });
  }, [ladder, totalPos]);

  if (variant === 'compact') {
    const hasRedAtStart = redLevel === 0;
    const hasBlueAtStart = playMode === 'local_teams' && blueLevel === 0;

    return (
      <div
        data-testid="mp-track-compact"
        className="w-full rounded-2xl border border-amber-200/80 bg-white/92 px-3 py-2 text-slate-900 shadow-sm backdrop-blur-sm"
      >
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-1.5 text-slate-800">
            <Mountain className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>Mahameru {formatAltitudeMdpl(SUMMIT_ALTITUDE_MDPL)}</span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-600">{totalPos} Pos</span>
          </div>

          {onOpenFullTrack && (
            <button
              type="button"
              data-testid="mp-open-track-drawer-btn"
              onClick={onOpenFullTrack}
              className="min-h-[36px] shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-extrabold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
            >
              Lihat Peta
            </button>
          )}
        </div>

        {/* Dynamic Horizontal Pos Strip (START + 1..N) */}
        <div className="mt-2 flex items-center gap-1 overflow-x-auto pb-0.5 pt-1">
          {/* START / Basecamp Node */}
          <div
            data-testid="mp-compact-node-start"
            title="Start · Basecamp (Pos 0)"
            className="relative flex h-8 min-w-[34px] shrink-0 items-center justify-center rounded-lg border border-emerald-400 bg-emerald-100 px-1 text-[10px] font-black text-emerald-950"
          >
            <span>START</span>
            {hasRedAtStart && (
              <span
                aria-label={`${redName} di Basecamp`}
                className="absolute -top-1.5 -left-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-red-600 text-[9px] font-black text-white shadow"
              >
                {playMode === 'solo' ? 'P' : 'M'}
              </span>
            )}
            {hasBlueAtStart && (
              <span
                aria-label={`${blueName} di Basecamp`}
                className="absolute -top-1.5 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-blue-600 text-[9px] font-black text-white shadow"
              >
                B
              </span>
            )}
          </div>

          {ladder.map((node) => {
            const hasRed = redLevel === node.level;
            const hasBlue = playMode === 'local_teams' && blueLevel === node.level;
            const passed =
              playMode === 'solo'
                ? redLevel >= node.level
                : redLevel >= node.level || blueLevel >= node.level;

            return (
              <div
                key={node.id}
                data-testid={`mp-compact-node-${node.id}`}
                title={`${node.campName} (${formatAltitudeMdpl(node.altitude)})`}
                className={`relative flex h-8 min-w-[26px] flex-1 items-center justify-center rounded-lg border text-[11px] font-extrabold tabular-nums ${
                  node.isSummit
                    ? 'border-amber-500 bg-amber-100 text-amber-950'
                    : node.isSafeHaven
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                      : passed
                        ? 'border-sky-300 bg-sky-50 text-sky-900'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {node.isSummit ? (
                  <Crown className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                ) : node.isSafeHaven ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <span>{node.level}</span>
                )}

                {hasRed && (
                  <span
                    aria-label={`${redName} di Pos ${node.level}`}
                    className="absolute -top-1.5 -left-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-red-600 text-[9px] font-black text-white shadow"
                  >
                    {playMode === 'solo' ? 'P' : 'M'}
                  </span>
                )}
                {hasBlue && (
                  <span
                    aria-label={`${blueName} di Pos ${node.level}`}
                    className="absolute -top-1.5 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-blue-600 text-[9px] font-black text-white shadow"
                  >
                    B
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const denseMode = totalPos >= 12;
  const nodeRadius = denseMode ? 9 : totalPos >= 8 ? 10 : 11.5;

  const samePos = playMode === 'local_teams' && redLevel === blueLevel;
  const atBasecamp =
    samePos && redLevel === 0 && !redAnim.isWalking && !blueAnim.isWalking;

  const redPoint = sampleScenicTrail(redAnim.currentT, 0);
  const bluePoint = sampleScenicTrail(blueAnim.currentT, 0);

  // Perspective scale tuned for 436x562.5 scenic viewBox
  const redScale = 0.94 - redAnim.currentT * 0.24;
  const blueScale = 0.94 - blueAnim.currentT * 0.24;

  const samePosLaneSpread = Math.max(7, 13 - redAnim.currentT * 5);
  const redX = atBasecamp
    ? 592
    : samePos && !redAnim.isWalking && !blueAnim.isWalking
      ? redPoint.x - samePosLaneSpread
      : redPoint.x;
  const redY = atBasecamp
    ? 512
    : samePos && !redAnim.isWalking && !blueAnim.isWalking
      ? redPoint.y + 2
      : redPoint.y;

  const blueX = atBasecamp
    ? 644
    : samePos && !redAnim.isWalking && !blueAnim.isWalking
      ? bluePoint.x + samePosLaneSpread
      : bluePoint.x;
  const blueY = atBasecamp
    ? 514
    : samePos && !redAnim.isWalking && !blueAnim.isWalking
      ? bluePoint.y - 2
      : bluePoint.y;

  const redFacing: 1 | -1 = atBasecamp ? 1 : redPoint.tx >= 0 ? 1 : -1;
  const blueFacing: 1 | -1 = atBasecamp ? -1 : bluePoint.tx >= 0 ? 1 : -1;

  const safeHavenSummary = ladder
    .filter((n) => n.isSafeHaven)
    .map((n) => `Pos ${n.level}`)
    .join(', ');

  // Depth sort hikers so the one lower on screen (closer to camera) renders in front
  const hikersInOrder: Array<{
    teamId: TeamId;
    badgeLetter: string;
    x: number;
    y: number;
    facing: 1 | -1;
    isActive: boolean;
    isWalking: boolean;
    scale: number;
  }> = [
    {
      teamId: 'red',
      badgeLetter: playMode === 'solo' ? 'P' : 'M',
      x: redX,
      y: redY,
      facing: redFacing,
      isActive: isFastRace || activeTeam === 'red',
      isWalking: redAnim.isWalking,
      scale: redScale,
    },
  ];
  if (playMode === 'local_teams') {
    hikersInOrder.push({
      teamId: 'blue',
      badgeLetter: 'B',
      x: blueX,
      y: blueY,
      facing: blueFacing,
      isActive: isFastRace || activeTeam === 'blue',
      isWalking: blueAnim.isWalking,
      scale: blueScale,
    });
  }
  hikersInOrder.sort((a, b) => a.y - b.y);

  const useMeetFraming = compactLandscape || preventCrop;
  const activeVbX = compactLandscape ? COMPACT_VB_X : MAP_VB_X;
  const activeVbW = compactLandscape ? COMPACT_VB_W : MAP_VB_W;

  return (
    <section
      aria-label="Tangga Ekspedisi Gunung Mahameru 3.676 MDPL"
      data-testid="mp-track-full"
      data-compact-landscape={compactLandscape ? 'true' : 'false'}
      className={
        compactLandscape
          ? 'flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-amber-300/80 bg-[#0D2136]/95 p-1 text-white shadow-lg backdrop-blur-md'
          : 'flex h-full min-h-0 flex-col overflow-hidden rounded-3xl border-2 border-amber-300/85 bg-[#0D2136]/95 p-2 text-white shadow-xl backdrop-blur-md'
      }
    >
      {/* Inline SVG Keyframe Styles for Realistic Walking Hiker Stride */}
      <style>{`
        @keyframes mpHikerBob {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-2.6px); }
        }
        @keyframes mpHikerMarchBob {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-1.5px); }
        }
        @keyframes mpLegFront {
          0%, 100% { transform: rotate(-24deg); }
          50% { transform: rotate(24deg); }
        }
        @keyframes mpLegBack {
          0%, 100% { transform: rotate(24deg); }
          50% { transform: rotate(-24deg); }
        }
        @keyframes mpLegFrontGentle {
          0%, 100% { transform: rotate(-11deg); }
          50% { transform: rotate(12deg); }
        }
        @keyframes mpLegBackGentle {
          0%, 100% { transform: rotate(12deg); }
          50% { transform: rotate(-11deg); }
        }
        @keyframes mpArmPole {
          0%, 100% { transform: rotate(16deg); }
          50% { transform: rotate(-16deg); }
        }
        @keyframes mpArmPoleGentle {
          0%, 100% { transform: rotate(8deg); }
          50% { transform: rotate(-8deg); }
        }
        @keyframes mpRingPulse {
          0%, 100% { opacity: 0.9; transform: scale(1); }
          50% { opacity: 0.35; transform: scale(1.12); }
        }
        @keyframes mpDustPuff {
          0% { opacity: 0.85; transform: translate(0px, 0px) scale(0.7); }
          100% { opacity: 0; transform: translate(-7px, -4px) scale(1.35); }
        }
        @keyframes mpFlagWave {
          0%, 100% { transform: skewY(0deg); }
          50% { transform: skewY(-4deg); }
        }
        .mp-hiker-bob { animation: mpHikerBob 0.34s ease-in-out infinite; }
        .mp-hiker-march-bob { animation: mpHikerMarchBob 0.72s ease-in-out infinite; }
        .mp-leg-front { transform-origin: 1.5px -11px; animation: mpLegFront 0.34s ease-in-out infinite; }
        .mp-leg-back { transform-origin: -1px -11px; animation: mpLegBack 0.34s ease-in-out infinite; }
        .mp-leg-front-gentle { transform-origin: 1.5px -11px; animation: mpLegFrontGentle 0.72s ease-in-out infinite; }
        .mp-leg-back-gentle { transform-origin: -1px -11px; animation: mpLegBackGentle 0.72s ease-in-out infinite; }
        .mp-arm-pole { transform-origin: 2.5px -20.5px; animation: mpArmPole 0.34s ease-in-out infinite; }
        .mp-arm-pole-gentle { transform-origin: 2.5px -20.5px; animation: mpArmPoleGentle 0.72s ease-in-out infinite; }
        .mp-hiker-ring { transform-origin: 0px 1px; animation: mpRingPulse 1.5s ease-in-out infinite; }
        .mp-dust-puff { animation: mpDustPuff 0.45s ease-out infinite; }
        .mp-dust-puff-2 { animation: mpDustPuff 0.45s ease-out 0.2s infinite; }
        .mp-flag-wave { transform-origin: 500px 238px; animation: mpFlagWave 2.2s ease-in-out infinite; }
      `}</style>

      {/* Track Header (Desktop/Tablet full header vs Mobile Landscape floating HUD pill) */}
      {!compactLandscape && (
        <div className="shrink-0 text-center">
          <p className="font-display text-sm font-extrabold tracking-tight text-amber-200 lg:text-base">
            Progres Ekspedisi Mahameru
          </p>
          <p className="font-mono text-[11px] font-bold text-sky-100 tabular-nums">
            {formatAltitudeMdpl(SUMMIT_ALTITUDE_MDPL)} · {totalPos} Pos
            {safeHavenSummary ? ` · Aman: ${safeHavenSummary}` : ''}
          </p>
        </div>
      )}

      {/* Full-bleed Scenic Mahameru Trail Map */}
      <div
        className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden border border-amber-200/45 bg-gradient-to-b from-sky-900 via-sky-700 to-emerald-950 ${
          compactLandscape ? 'rounded-xl' : 'mt-1.5 rounded-2xl'
        }`}
      >
        {/* Mobile Landscape Compact Floating Header & Expand Button */}
        {compactLandscape && (
          <div className="pointer-events-none absolute top-1 right-1 left-1 z-10 flex items-center justify-between gap-1">
            <span className="truncate rounded-lg bg-slate-950/75 px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-amber-200 backdrop-blur-xs tabular-nums">
              {formatAltitudeMdpl(SUMMIT_ALTITUDE_MDPL)} · {totalPos}P
            </span>
            {onOpenFullTrack && (
              <button
                type="button"
                aria-label="Perbesar peta Mahameru"
                data-testid="mp-track-expand-btn"
                onClick={onOpenFullTrack}
                className="pointer-events-auto inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-950/75 text-amber-200 hover:bg-slate-900"
                style={{touchAction: 'manipulation'}}
              >
                <Maximize2 className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Live Climb Micro-Celebration Toast */}
        {climbCallout && (
          <div
            role="status"
            data-testid="mp-climb-callout"
            className={`pointer-events-none absolute inset-x-1.5 z-20 flex items-center justify-center gap-1 rounded-xl border px-2 py-1 text-center text-[10px] font-black shadow-lg backdrop-blur-xs ${
              compactLandscape ? 'top-8' : 'top-2'
            } ${
              climbCallout.teamId === 'red'
                ? 'border-amber-300 bg-red-600/95 text-white'
                : 'border-amber-300 bg-blue-600/95 text-white'
            }`}
          >
            <TrendingUp className="h-3 w-3 shrink-0 text-amber-200" aria-hidden="true" />
            <span className="truncate">{climbCallout.label}</span>
          </div>
        )}

        <svg
          data-testid="mp-track-svg"
          viewBox={`${activeVbX} ${MAP_VB_Y} ${activeVbW} ${MAP_VB_H}`}
          preserveAspectRatio={useMeetFraming ? 'xMidYMid meet' : 'xMidYMid slice'}
          className="h-full w-full select-none"
          role="img"
          aria-label={`Peta jalur pendakian ${totalPos} pos dari Basecamp menuju Puncak Mahameru 3.676 MDPL`}
        >
          <defs>
            <filter id="mpNodeShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="2.2"
                floodColor="#0F172A"
                floodOpacity="0.68"
              />
            </filter>
          </defs>

          {/* Scenic Mountain Trail Artwork (Offline PWA cached with SVG fallback) */}
          <image
            href={bgLoadError ? SCENIC_TRAIL_FALLBACK_SRC : SCENIC_TRAIL_BG_SRC}
            x="0"
            y="0"
            width={IMG_W}
            height={IMG_H}
            preserveAspectRatio="none"
            onError={() => {
              if (!bgLoadError) setBgLoadError(true);
            }}
          />

          {/* Summit Altitude Callout Pill Beside the Artwork's Red-White Summit Flag */}
          <g
            data-testid="mp-summit-flag"
            transform="translate(746, 102)"
            filter="url(#mpNodeShadow)"
          >
            <rect
              x="-38"
              y="-12"
              width="76"
              height="24"
              rx="7"
              fill="#0F172A"
              fillOpacity="0.86"
              stroke="#FCD34D"
              strokeWidth="1.4"
            />
            <text
              x="0"
              y="-1.2"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="7.6"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              PUNCAK
            </text>
            <text
              x="0"
              y="8.4"
              textAnchor="middle"
              fill="#E0F2FE"
              fontSize="7"
              fontWeight="800"
              fontFamily="monospace"
            >
              3.676 MDPL
            </text>
          </g>

          {/* Dynamic Roadside-Edge Pos Markers (1..N) Hugging the Trail Shoulders */}
          {posNodes.map(({node, sample}) => {
            const redReached = redLevel >= node.level;
            const blueReached = playMode === 'local_teams' && blueLevel >= node.level;
            const isOccupied =
              redLevel === node.level ||
              (playMode === 'local_teams' && blueLevel === node.level);

            const fillColor = node.isSummit
              ? '#F59E0B'
              : node.isSafeHaven
                ? '#10B981'
                : redReached || blueReached
                  ? '#0EA5E9'
                  : '#FFFBEB';

            const strokeColor = node.isSummit
              ? '#FEF3C7'
              : node.isSafeHaven
                ? '#D1FAE5'
                : isOccupied
                  ? '#FFFFFF'
                  : '#92400E';

            const badgeText = node.isSummit
              ? `P${node.level} PUNCAK`
              : node.isSafeHaven
                ? `AMAN P${node.level}`
                : `POS ${node.level}`;

            const showTextTag =
              node.isSummit ||
              node.isSafeHaven ||
              !denseMode ||
              isOccupied ||
              node.level === 1;

            const tagW = node.isSummit ? 58 : node.isSafeHaven ? 52 : 38;
            const tagH = 15;
            const preferredSide: 'left' | 'right' = node.isSummit
              ? 'left'
              : sample.edgeX > MAP_VB_X + MAP_VB_W - 88
                ? 'left'
                : sample.edgeX < MAP_VB_X + 88
                  ? 'right'
                  : sample.labelSide;
            const tagX =
              preferredSide === 'right'
                ? Math.min(MAP_VB_X + MAP_VB_W - 10 - tagW, sample.edgeX + nodeRadius + 4)
                : Math.max(MAP_VB_X + 10, sample.edgeX - nodeRadius - 4 - tagW);

            return (
              <g key={node.id} data-testid={`mp-ladder-node-${node.id}`}>
                {/* Roadside tether from dirt-path centerline point to shoulder signpost */}
                <line
                  x1={sample.x.toFixed(1)}
                  y1={sample.y.toFixed(1)}
                  x2={sample.edgeX.toFixed(1)}
                  y2={sample.edgeY.toFixed(1)}
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                  strokeDasharray="2.5 2.5"
                  opacity="0.78"
                />
                <circle
                  cx={sample.x.toFixed(1)}
                  cy={sample.y.toFixed(1)}
                  r="2.6"
                  fill={
                    node.isSummit
                      ? '#FDE047'
                      : node.isSafeHaven
                        ? '#34D399'
                        : '#FFFFFF'
                  }
                  opacity="0.92"
                />

                {/* Safe Haven outer dashed emerald halo */}
                {node.isSafeHaven && (
                  <circle
                    cx={sample.edgeX.toFixed(1)}
                    cy={sample.edgeY.toFixed(1)}
                    r={nodeRadius + 3.8}
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="2.1"
                    strokeDasharray="3.2 2.2"
                  />
                )}

                {/* Wooden Roadside Signpost Stake & Pos Disc */}
                <g filter="url(#mpNodeShadow)">
                  <line
                    x1={sample.edgeX.toFixed(1)}
                    y1={(sample.edgeY + nodeRadius - 0.5).toFixed(1)}
                    x2={sample.edgeX.toFixed(1)}
                    y2={(sample.edgeY + nodeRadius + 6).toFixed(1)}
                    stroke="#78350F"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={sample.edgeX.toFixed(1)}
                    cy={sample.edgeY.toFixed(1)}
                    r={nodeRadius}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth="2.2"
                  />
                  <text
                    x={sample.edgeX.toFixed(1)}
                    y={(sample.edgeY + 3.5).toFixed(1)}
                    textAnchor="middle"
                    fill={
                      node.isSafeHaven || node.isSummit
                        ? '#052E16'
                        : redReached || blueReached
                          ? '#FFFFFF'
                          : '#451A03'
                    }
                    fontSize={denseMode ? '8.5' : '10'}
                    fontWeight="900"
                    fontFamily="monospace"
                  >
                    {node.level}
                  </text>
                </g>

                {/* Crisp Roadside Label Pill */}
                {showTextTag && (
                  <g>
                    <rect
                      x={tagX.toFixed(1)}
                      y={(sample.edgeY - tagH / 2).toFixed(1)}
                      width={tagW}
                      height={tagH}
                      rx="5"
                      fill={
                        node.isSummit
                          ? '#78350F'
                          : node.isSafeHaven
                            ? '#064E3B'
                            : '#0F172A'
                      }
                      fillOpacity="0.88"
                      stroke={
                        node.isSummit
                          ? '#FCD34D'
                          : node.isSafeHaven
                            ? '#6EE7B7'
                            : '#FFFFFF'
                      }
                      strokeOpacity="0.6"
                      strokeWidth="1"
                    />
                    <text
                      x={(tagX + tagW / 2).toFixed(1)}
                      y={(sample.edgeY + 2.8).toFixed(1)}
                      textAnchor="middle"
                      fill={
                        node.isSummit
                          ? '#FEF08A'
                          : node.isSafeHaven
                            ? '#A7F3D0'
                            : '#F8FAFC'
                      }
                      fontSize="7.6"
                      fontWeight="800"
                      fontFamily="sans-serif"
                    >
                      {badgeText}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Basecamp START Pill */}
          <g
            data-testid="mp-basecamp-start"
            transform="translate(618, 538)"
            filter="url(#mpNodeShadow)"
          >
            <rect
              x="-58"
              y="-9.5"
              width="116"
              height="18"
              rx="6"
              fill="#064E3B"
              fillOpacity="0.9"
              stroke="#86EFAC"
              strokeWidth="1.2"
            />
            <text
              y="2.6"
              textAnchor="middle"
              fill="#ECFDF5"
              fontSize="8"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              START · BASECAMP (POS 0)
            </text>
          </g>

          {/* Animated Walking Expedition Hikers (Centered on the Dirt Path, Depth-Sorted) */}
          {hikersInOrder.map((hiker) => (
            <ExpeditionHiker
              key={hiker.teamId}
              teamId={hiker.teamId}
              badgeLetter={hiker.badgeLetter}
              x={hiker.x}
              y={hiker.y}
              facing={hiker.facing}
              isActive={hiker.isActive}
              isWalking={hiker.isWalking}
              reducedMotion={reducedMotion}
              scale={hiker.scale}
            />
          ))}
        </svg>
      </div>

      {/* Bottom Legend (Ultra-compact in Mobile Landscape, Full Metadata on Desktop/IFP) */}
      <div
        className={
          compactLandscape
            ? 'mt-1 flex shrink-0 items-center justify-center gap-x-2 border-t border-white/15 pt-1 text-[10px] font-bold text-slate-200'
            : 'mt-1.5 flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-white/15 pt-1.5 text-[11px] font-bold text-slate-200'
        }
      >
        <span className="inline-flex min-w-0 items-center gap-1">
          <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-red-500 ring-1 ring-white" />
          {!compactLandscape && (
            <span className="max-w-[90px] truncate">{redName}</span>
          )}
          <span className="font-mono text-amber-200 tabular-nums">
            {compactLandscape ? `M P${redLevel}` : `P${redLevel}`}
          </span>
        </span>
        {playMode === 'local_teams' && (
          <>
            <span className="text-white/35" aria-hidden="true">·</span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-blue-500 ring-1 ring-white" />
              {!compactLandscape && (
                <span className="max-w-[90px] truncate">{blueName}</span>
              )}
              <span className="font-mono text-sky-200 tabular-nums">
                {compactLandscape ? `B P${blueLevel}` : `P${blueLevel}`}
              </span>
            </span>
          </>
        )}
        {!compactLandscape && (
          <>
            <span className="text-white/35" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Titik Aman</span>
            </span>
          </>
        )}
      </div>
    </section>
  );
};
