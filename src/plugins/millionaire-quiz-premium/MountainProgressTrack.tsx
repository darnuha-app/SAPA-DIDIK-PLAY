import React from 'react';
import {Crown, Flag, Mountain, ShieldCheck} from 'lucide-react';
import {
  SUMMIT_ALTITUDE_MDPL,
  formatAltitudeMdpl,
  type MillionaireProPlayMode,
  type MountainLadderNode,
  type TeamId,
} from './engine';

export interface MountainProgressTrackProps {
  ladder: readonly MountainLadderNode[];
  playMode: MillionaireProPlayMode;
  redLevel: number;
  blueLevel: number;
  redName: string;
  blueName: string;
  activeTeam: TeamId;
  reducedMotion?: boolean;
  variant?: 'full' | 'compact';
  onOpenFullTrack?: () => void;
}

interface NodeCoordinate {
  x: number;
  y: number;
  labelSide: 'left' | 'right';
}

/**
 * Computes responsive S-curve coordinates on the Mahameru mountain silhouette
 * for any dynamic ladder length `N` (`1..N`).
 */
function computeTrailCoordinates(count: number): NodeCoordinate[] {
  if (count <= 0) return [];
  if (count === 1) {
    return [{x: 160, y: 120, labelSide: 'right'}];
  }

  const topY = 112;
  const bottomY = 508;
  const spanY = bottomY - topY;
  const coords: NodeCoordinate[] = [];

  for (let i = 0; i < count; i++) {
    const progress = i / (count - 1); // 0 at Pos 1 (bottom), 1 at Summit (top)
    const y = bottomY - progress * spanY;
    // Narrow wave amplitude as climbers approach the sharp Mahameru cone peak
    const waveAmp = (1 - progress * 0.72) * 44;
    const waveCycles = Math.max(1.2, Math.min(2.8, count / 4.5));
    const offset = Math.sin(progress * Math.PI * waveCycles + Math.PI * 0.15) * waveAmp;
    const x = 160 + offset;
    const labelSide: 'left' | 'right' =
      i === count - 1 ? 'right' : offset >= 0 ? 'left' : 'right';

    coords.push({x, y, labelSide});
  }

  return coords;
}

function buildSmoothTrailPath(coords: readonly NodeCoordinate[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) {
    return `M ${coords[0].x} ${coords[0].y + 40} L ${coords[0].x} ${coords[0].y}`;
  }

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midY = (prev.y + curr.y) / 2;
    d += ` C ${prev.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Dynamic Mahameru 3.676 MDPL Expedition Track (`1..N`).
 * Never hardcodes rung counts or Safe Haven indices — strictly renders from `buildMountainLadder(N)`.
 */
export const MountainProgressTrack: React.FC<MountainProgressTrackProps> = ({
  ladder,
  playMode,
  redLevel,
  blueLevel,
  redName,
  blueName,
  activeTeam,
  reducedMotion = false,
  variant = 'full',
  onOpenFullTrack,
}) => {
  const totalPos = ladder.length;

  if (variant === 'compact') {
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
              Lihat Tangga
            </button>
          )}
        </div>

        {/* Dynamic Horizontal Pos Strip (1..N) */}
        <div className="mt-2 flex items-center gap-1 overflow-x-auto pb-0.5">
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
                    M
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

  const coords = computeTrailCoordinates(totalPos);
  const trailPath = buildSmoothTrailPath(coords);
  const denseMode = totalPos >= 12;
  const nodeRadius = denseMode ? 9 : totalPos >= 8 ? 11 : 13;

  const getMarkerCoord = (level: number, side: TeamId): {x: number; y: number} => {
    if (level <= 0 || coords.length === 0) {
      return {
        x: side === 'red' ? 116 : 204,
        y: 544,
      };
    }
    const idx = Math.min(coords.length - 1, Math.max(0, level - 1));
    const base = coords[idx];
    const samePos = playMode === 'local_teams' && redLevel === blueLevel;
    const offsetX = samePos ? (side === 'red' ? -22 : 22) : side === 'red' ? -18 : 18;
    return {x: base.x + offsetX, y: base.y};
  };

  const redCoord = getMarkerCoord(redLevel, 'red');
  const blueCoord = getMarkerCoord(blueLevel, 'blue');

  const safeHavenSummary = ladder
    .filter((n) => n.isSafeHaven)
    .map((n) => `Pos ${n.level}`)
    .join(', ');

  return (
    <section
      aria-label="Tangga Ekspedisi Gunung Mahameru 3.676 MDPL"
      data-testid="mp-track-full"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-3xl border-2 border-amber-300/80 bg-gradient-to-b from-sky-950/88 via-slate-900/84 to-emerald-950/90 p-3 text-white shadow-xl backdrop-blur-md"
    >
      {/* Track Header */}
      <div className="shrink-0 text-center">
        <p className="font-display text-sm font-extrabold tracking-tight text-amber-200 lg:text-base">
          Progres Ekspedisi Mahameru
        </p>
        <p className="mt-0.5 font-mono text-xs font-bold text-sky-100 tabular-nums">
          {formatAltitudeMdpl(SUMMIT_ALTITUDE_MDPL)} · {totalPos} Pos
          {safeHavenSummary ? ` · Aman: ${safeHavenSummary}` : ''}
        </p>
      </div>

      {/* Scalable 2.5D Mahameru Mountain & Winding Trail SVG */}
      <div className="relative mt-2 flex min-h-0 flex-1 items-center justify-center">
        <svg
          viewBox="0 0 320 572"
          className="h-full max-h-[560px] w-full max-w-[330px] select-none"
          role="img"
          aria-label={`Peta jalur pendakian ${totalPos} pos menuju Puncak Mahameru 3.676 MDPL`}
        >
          <defs>
            <linearGradient id="mpMountainBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9A6E4E" />
              <stop offset="52%" stopColor="#7A5236" />
              <stop offset="100%" stopColor="#4A3222" />
            </linearGradient>
            <linearGradient id="mpMountainShade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B88762" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#2B1C12" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="mpSnowCap" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
            <linearGradient id="mpTrailRoad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#D6A972" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>
          </defs>

          {/* Subtle Clouds Behind Peak */}
          <ellipse cx="64" cy="146" rx="34" ry="12" fill="#FFFFFF" opacity="0.22" />
          <ellipse cx="256" cy="188" rx="38" ry="13" fill="#FFFFFF" opacity="0.18" />

          {/* Main Mahameru Peak Silhouette */}
          <path
            d="M 16 558 L 96 244 L 146 96 Q 160 76 174 96 L 228 240 L 304 558 Z"
            fill="url(#mpMountainBody)"
            stroke="#573923"
            strokeWidth="2.5"
          />
          {/* Right Slope Relief Shading */}
          <path
            d="M 160 88 L 174 96 L 228 240 L 304 558 L 164 558 Z"
            fill="url(#mpMountainShade)"
            opacity="0.48"
          />

          {/* Summit Snow / Volcanic Crater Rim */}
          <path
            d="M 134 134 L 148 94 Q 160 78 172 94 L 188 136 L 174 126 L 160 140 L 147 125 Z"
            fill="url(#mpSnowCap)"
          />

          {/* Base Foothill Meadow */}
          <path
            d="M 0 532 Q 80 510 160 526 T 320 522 L 320 572 L 0 572 Z"
            fill="#166534"
            opacity="0.92"
          />

          {/* Summit Flag & Crown at Top */}
          <g transform="translate(160, 42)">
            <line x1="0" y1="0" x2="0" y2="48" stroke="#F8FAFC" strokeWidth="3.2" strokeLinecap="round" />
            <rect x="2" y="2" width="32" height="11" rx="1.5" fill="#DC2626" />
            <rect x="2" y="13" width="32" height="11" rx="1.5" fill="#FFFFFF" />
            <text
              x="44"
              y="14"
              fill="#FDE68A"
              fontSize="11"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              PUNCAK
            </text>
            <text
              x="44"
              y="28"
              fill="#E0F2FE"
              fontSize="10"
              fontWeight="700"
              fontFamily="monospace"
            >
              3.676 MDPL
            </text>
          </g>

          {/* Winding Trail Path */}
          {trailPath && (
            <>
              <path
                d={trailPath}
                fill="none"
                stroke="#451A03"
                strokeWidth={denseMode ? 12 : 16}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.5"
              />
              <path
                d={trailPath}
                fill="none"
                stroke="url(#mpTrailRoad)"
                strokeWidth={denseMode ? 7 : 10}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="6 6"
              />
            </>
          )}

          {/* Dynamic Pos Nodes (1..N) */}
          {ladder.map((node, index) => {
            const coord = coords[index];
            if (!coord) return null;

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
                  ? '#38BDF8'
                  : '#FEF3C7';

            const strokeColor = node.isSummit
              ? '#FFFBEB'
              : node.isSafeHaven
                ? '#D1FAE5'
                : isOccupied
                  ? '#FFFFFF'
                  : '#92400E';

            const labelX =
              coord.labelSide === 'left'
                ? Math.max(12, coord.x - nodeRadius - 10)
                : Math.min(308, coord.x + nodeRadius + 10);
            const anchor = coord.labelSide === 'left' ? 'end' : 'start';

            return (
              <g key={node.id} data-testid={`mp-ladder-node-${node.id}`}>
                {/* Safe Haven Outer Ring */}
                {node.isSafeHaven && (
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={nodeRadius + 4.5}
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="2.5"
                    strokeDasharray="3 2"
                  />
                )}

                <circle
                  cx={coord.x}
                  cy={coord.y}
                  r={nodeRadius}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth="2.5"
                />

                <text
                  x={coord.x}
                  y={coord.y + 3.5}
                  textAnchor="middle"
                  fill={node.isSafeHaven || node.isSummit ? '#052E16' : '#451A03'}
                  fontSize={denseMode ? '9' : '10'}
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {node.level}
                </text>

                {/* Crisp Text Label (Always Rendered via SVG Text, Never Static Image Overlay) */}
                <text
                  x={labelX}
                  y={coord.y + 3}
                  textAnchor={anchor}
                  fill={
                    node.isSummit
                      ? '#FDE68A'
                      : node.isSafeHaven
                        ? '#6EE7B7'
                        : '#F8FAFC'
                  }
                  fontSize={denseMode ? '9.5' : '10.5'}
                  fontWeight={node.isSafeHaven || node.isSummit ? '800' : '700'}
                  fontFamily="sans-serif"
                >
                  {node.isSummit
                    ? `POS ${node.level} · PUNCAK`
                    : node.isSafeHaven
                      ? `TITIK AMAN (POS ${node.level})`
                      : `POS ${node.level}`}
                </text>
              </g>
            );
          })}

          {/* Basecamp Start Label */}
          <text
            x="160"
            y="564"
            textAnchor="middle"
            fill="#BBF7D0"
            fontSize="10"
            fontWeight="700"
            fontFamily="sans-serif"
          >
            POS AWAL · BASECAMP
          </text>

          {/* Tim Merah Live Climber Marker */}
          <g
            data-testid="mp-marker-red"
            transform={`translate(${redCoord.x.toFixed(1)}, ${redCoord.y.toFixed(1)})`}
            style={
              reducedMotion
                ? undefined
                : {transition: 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)'}
            }
          >
            {activeTeam === 'red' && (
              <circle
                r="17"
                fill="none"
                stroke="#FCA5A5"
                strokeWidth="2.5"
                opacity="0.9"
              />
            )}
            <circle r="13" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2.5" />
            <text
              y="4"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {playMode === 'solo' ? 'P' : 'M'}
            </text>
          </g>

          {/* Tim Biru Live Climber Marker (local_teams only) */}
          {playMode === 'local_teams' && (
            <g
              data-testid="mp-marker-blue"
              transform={`translate(${blueCoord.x.toFixed(1)}, ${blueCoord.y.toFixed(1)})`}
              style={
                reducedMotion
                  ? undefined
                  : {transition: 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)'}
              }
            >
              {activeTeam === 'blue' && (
                <circle
                  r="17"
                  fill="none"
                  stroke="#93C5FD"
                  strokeWidth="2.5"
                  opacity="0.9"
                />
              )}
              <circle r="13" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2.5" />
              <text
                y="4"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="10"
                fontWeight="900"
                fontFamily="sans-serif"
              >
                B
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Bottom Legend (Unboxed Clean Typographic Metadata) */}
      <div className="mt-2 flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-white/15 pt-2 text-[11px] font-bold text-slate-200">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500 ring-1 ring-white" />
          <span className="truncate max-w-[90px]">{redName}</span>
          <span className="font-mono tabular-nums text-amber-200">
            P{redLevel}
          </span>
        </span>
        {playMode === 'local_teams' && (
          <>
            <span className="text-white/35" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-500 ring-1 ring-white" />
              <span className="truncate max-w-[90px]">{blueName}</span>
              <span className="font-mono tabular-nums text-sky-200">
                P{blueLevel}
              </span>
            </span>
          </>
        )}
        <span className="text-white/35" aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 text-emerald-300">
          <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Titik Aman</span>
        </span>
      </div>
    </section>
  );
};
