import {
  BOARD_THEMES,
  BOARD_TILE_COUNT,
  getBoardTilesForTheme,
  getPawnById,
  getTileByIndex,
  type MonopolyBoardThemeId,
  type MonopolyLandmarkVisualId,
  type MonopolyPawnId,
  type MonopolyTileDefinition,
} from './boardCities';
import type {MonopolyCityOwnership, MonopolyPlayerState} from './engine';

/**
 * ============================================================================
 * GAME 18: MONOPOLI KELILING NUSANTARA! — 2.5D BOARD CANVAS RENDERER (60fps)
 * ============================================================================
 * Performance & Craft Discipline:
 * - DPR clamped <= 2, ZERO ctx.shadowBlur (uses crisp layered offset fills)
 * - Fixed 96-slot pre-allocated particle ring buffer (Zero GC inside rAF)
 * - 5x5 warm teak/marble board with 16 tactile 2.5D tiles + living Central Plaza
 * - Custom procedural 2.5D Nusantara landmarks growing Lv 1 -> Lv 2 -> Lv 3 Gold
 * - 3D Tumbling Dice (single ivory or twin golden w/ blue combo aura)
 * - Parabolic squash-and-stretch step-by-step pawn hops & 2x2 anti-stack sub-grid
 */

export interface BoardPawnVisualState {
  playerId: string;
  pawnId: MonopolyPawnId;
  name: string;
  accentHex: string;
  tileIndex: number;
  isActive: boolean;
}

export interface DiceRollAnimationState {
  active: boolean;
  elapsedMs: number;
  durationMs: number;
  values: number[];
  isDoubleDice: boolean;
  isSmallStep: boolean;
  settled: boolean;
}

export interface PawnHopAnimationState {
  active: boolean;
  playerId: string;
  pathTiles: number[]; // includes starting tile at index 0
  stepIndex: number;
  stepElapsedMs: number;
  stepDurationMs: number;
}

export interface FlightAnimationState {
  active: boolean;
  playerId: string;
  fromTileIndex: number;
  toTileIndex: number;
  elapsedMs: number;
  durationMs: number;
}

export interface BuildPopAnimationState {
  tileIndex: number;
  elapsedMs: number;
  durationMs: number;
  level: 1 | 2 | 3;
}

export interface SurpriseFlipAnimationState {
  active: boolean;
  elapsedMs: number;
  durationMs: number;
  emoji: string;
  title: string;
  badgeText: string;
  accentHex: string;
}

export interface FloatingReactionBubble {
  id: string;
  playerId: string;
  emoji: string;
  label: string;
  elapsedMs: number;
  durationMs: number;
}

export interface FloatingScorePopup {
  id: string;
  tileIndex: number;
  text: string;
  accentHex: string;
  elapsedMs: number;
  durationMs: number;
}

export interface MonopolyRenderSnapshot {
  themeId: MonopolyBoardThemeId;
  players: MonopolyPlayerState[];
  activePlayerIndex: number;
  cities: Record<number, MonopolyCityOwnership>;
  spotlightTileIndex: number;
  spotlightBadgeText?: string;
  reducedMotion: boolean;
  diceAnim: DiceRollAnimationState;
  hopAnim: PawnHopAnimationState;
  flightAnim: FlightAnimationState;
  buildPop: BuildPopAnimationState | null;
  surpriseFlip: SurpriseFlipAnimationState | null;
  reactions: FloatingReactionBubble[];
  scorePopups?: FloatingScorePopup[];
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'coin' | 'star' | 'dust' | 'cloud' | 'coin_fly' | 'star_fly' | 'spark_blue';
}

const MAX_PARTICLES = 128;

export class MonopolyParticlePool {
  private readonly items: PooledParticle[] = Array.from(
    {length: MAX_PARTICLES},
    () => ({
      active: false,
      x: 0,
      y: 0,
      sx: 0,
      sy: 0,
      cx: 0,
      cy: 0,
      tx: 0,
      ty: 0,
      vx: 0,
      vy: 0,
      size: 4,
      life: 0,
      maxLife: 1,
      color: '#F59E0B',
      kind: 'coin' as const,
    }),
  );
  private cursor = 0;

  public clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.items[i].active = false;
    }
  }

  public spawnBurst(
    cx: number,
    cy: number,
    count: number,
    kind: 'coin' | 'star' | 'dust' | 'cloud' | 'spark_blue',
  ): void {
    const palette =
      kind === 'coin'
        ? ['#F59E0B', '#FBBF24', '#FDE68A']
        : kind === 'star'
          ? ['#F59E0B', '#FEF08A', '#38BDF8', '#FB7185']
          : kind === 'spark_blue'
            ? ['#38BDF8', '#0EA5E9', '#E0F2FE', '#7DD3FC']
            : kind === 'cloud'
              ? ['#FFFFFF', '#E0F2FE']
              : ['#E6D5B8', '#F59E0B'];

    for (let i = 0; i < count; i += 1) {
      const p = this.items[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const angle = (Math.PI * 2 * i) / Math.max(1, count) + (i % 3) * 0.25;
      const speed =
        kind === 'dust'
          ? 24 + (i % 4) * 10
          : kind === 'cloud'
            ? 12 + (i % 3) * 6
            : kind === 'spark_blue'
              ? 75 + (i % 4) * 26
              : 65 + (i % 5) * 28;
      p.active = true;
      p.x = cx;
      p.y = cy;
      p.sx = cx;
      p.sy = cy;
      p.cx = cx;
      p.cy = cy;
      p.tx = cx;
      p.ty = cy;
      p.vx = Math.cos(angle) * speed;
      p.vy =
        kind === 'coin' || kind === 'star'
          ? Math.sin(angle) * speed - 70
          : kind === 'spark_blue'
            ? Math.sin(angle) * speed - 25
            : Math.sin(angle) * speed;
      p.size =
        kind === 'coin'
          ? 5.5
          : kind === 'star'
            ? 5
            : kind === 'spark_blue'
              ? 4.2
              : kind === 'cloud'
                ? 7
                : 3.5;
      p.life = 0;
      p.maxLife =
        kind === 'dust'
          ? 0.38
          : kind === 'cloud'
            ? 0.55
            : kind === 'spark_blue'
              ? 0.52
              : 0.85;
      p.color = palette[i % palette.length];
      p.kind = kind;
    }
  }

  /**
   * Spawns zero-GC homing coins or golden stars arcing smoothly from a tile
   * toward the top-right HUD corner (tx, ty) along a quadratic Bézier curve!
   */
  public spawnHomingToHud(
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    count: number,
    kind: 'coin_fly' | 'star_fly',
  ): void {
    const palette =
      kind === 'coin_fly'
        ? ['#F59E0B', '#FBBF24', '#FDE047']
        : ['#FEF08A', '#F59E0B', '#38BDF8'];

    for (let i = 0; i < count; i += 1) {
      const p = this.items[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const spreadX = (i - (count - 1) * 0.5) * 18;
      const spreadY = (i % 3) * 10 - 10;
      p.active = true;
      p.sx = sx + spreadX * 0.45;
      p.sy = sy + spreadY * 0.45;
      p.x = p.sx;
      p.y = p.sy;
      p.tx = tx + ((i % 3) - 1) * 8;
      p.ty = ty;
      // High scenic arc midpoint curving gracefully toward HUD
      p.cx = (p.sx + p.tx) * 0.5 + spreadX * 1.4;
      p.cy = Math.min(p.sy, p.ty) - 46 - (i % 4) * 16;
      p.vx = 0;
      p.vy = 0;
      p.size = kind === 'coin_fly' ? 6 : 5.6;
      p.life = -i * 0.045; // staggered launch wave!
      p.maxLife = 0.68 + (i % 3) * 0.07;
      p.color = palette[i % palette.length];
      p.kind = kind;
    }
  }

  public update(dtSec: number): void {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life += dtSec;
      if (p.life < 0) continue; // staggered launch delay
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      if (p.kind === 'coin_fly' || p.kind === 'star_fly') {
        const rawT = p.life / p.maxLife;
        // Smooth ease-in-out cubic homing progress
        const t =
          rawT < 0.5
            ? 4 * rawT * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        const inv = 1 - t;
        p.x = inv * inv * p.sx + 2 * inv * t * p.cx + t * t * p.tx;
        p.y = inv * inv * p.sy + 2 * inv * t * p.cy + t * t * p.ty;
      } else {
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        if (p.kind === 'coin' || p.kind === 'star') {
          p.vy += 210 * dtSec;
        } else {
          p.vx *= 0.94;
          p.vy *= 0.94;
        }
      }
    }
  }

  public hasActive(): boolean {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      if (this.items[i].active) return true;
    }
    return false;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = this.items[i];
      if (!p.active || p.life < 0) continue;
      const ratio = p.life / p.maxLife;
      const alpha =
        p.kind === 'coin_fly' || p.kind === 'star_fly'
          ? ratio > 0.8
            ? Math.max(0, (1 - ratio) / 0.2)
            : 1
          : Math.max(0, 1 - ratio);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'coin' || p.kind === 'coin_fly') {
        const scale =
          p.kind === 'coin_fly' ? 1 + Math.sin(ratio * Math.PI) * 0.25 : 1;
        const r = p.size * scale;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        // Crisp inner glint highlight
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(p.x - r * 0.25, p.y - r * 0.25, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else if (
        p.kind === 'star' ||
        p.kind === 'star_fly' ||
        p.kind === 'spark_blue'
      ) {
        drawFourPointStar(ctx, p.x, p.y, p.size, p.color);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.6 + alpha * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

export interface BoardGeometry {
  size: number;
  framePad: number;
  gridOrigin: number;
  gridSize: number;
  cellSize: number;
  tileGap: number;
  plazaX: number;
  plazaY: number;
  plazaSize: number;
}

export function computeBoardGeometry(size: number): BoardGeometry {
  const framePad = Math.max(8, Math.round(size * 0.032));
  const gridOrigin = framePad;
  const gridSize = size - framePad * 2;
  const cellSize = gridSize / 5;
  const tileGap = Math.max(2.5, Math.round(size * 0.008));
  const plazaX = gridOrigin + cellSize + tileGap;
  const plazaY = gridOrigin + cellSize + tileGap;
  const plazaSize = cellSize * 3 - tileGap * 2;
  return {
    size,
    framePad,
    gridOrigin,
    gridSize,
    cellSize,
    tileGap,
    plazaX,
    plazaY,
    plazaSize,
  };
}

export function getTileCenter(
  tileIndex: number,
  geo: BoardGeometry,
): {x: number; y: number} {
  const tile = getTileByIndex(tileIndex);
  return {
    x: geo.gridOrigin + tile.col * geo.cellSize + geo.cellSize * 0.5,
    y: geo.gridOrigin + tile.row * geo.cellSize + geo.cellSize * 0.5,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius);
  ctx.quadraticCurveTo(cx, cy, cx + radius, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + radius);
  ctx.quadraticCurveTo(cx, cy, cx - radius, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - radius);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws the theme-specific 3x3 Central Plaza backdrop:
 * - Nusantara: sunlit emerald archipelago & ocean waves
 * - Planet: deep cosmic starfield, glowing orbital rings & ringed planet
 * - Wildlife: lush rainforest canopy, winding river & leaf silhouettes
 */
function renderCentralPlazaBackdrop(
  ctx: CanvasRenderingContext2D,
  geo: BoardGeometry,
  themeId: MonopolyBoardThemeId,
  timeSec: number,
  reducedMotion: boolean,
): void {
  const theme =
    BOARD_THEMES.find((t) => t.id === themeId) ?? BOARD_THEMES[0];
  const {plazaX, plazaY, plazaSize} = geo;
  const r = Math.max(10, plazaSize * 0.06);
  const px = plazaX;
  const py = plazaY;
  const s = plazaSize;

  ctx.save();
  drawRoundedRect(ctx, plazaX, plazaY, plazaSize, plazaSize, r);
  const grad = ctx.createLinearGradient(
    plazaX,
    plazaY,
    plazaX + plazaSize,
    plazaY + plazaSize,
  );
  grad.addColorStop(0, theme.plazaWaterStartHex);
  grad.addColorStop(1, theme.plazaWaterEndHex);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  if (themeId === 'planet') {
    // Deep-space nebula glow
    const nebGrad = ctx.createRadialGradient(
      px + s * 0.78,
      py + s * 0.24,
      s * 0.04,
      px + s * 0.78,
      py + s * 0.24,
      s * 0.45,
    );
    nebGrad.addColorStop(0, 'rgba(124, 58, 237, 0.34)');
    nebGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = nebGrad;
    ctx.fillRect(px, py, s, s);

    // Subtle concentric orbital guide rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.20)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(px + s * 0.5, py + s * 0.5, s * 0.44, s * 0.26, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(px + s * 0.5, py + s * 0.5, s * 0.34, s * 0.19, 0.35, 0, Math.PI * 2);
    ctx.stroke();

    // Deterministic crisp starfield
    const starCoords: Array<[number, number, number]> = [
      [0.12, 0.16, 1.8],
      [0.26, 0.10, 1.3],
      [0.44, 0.13, 1.6],
      [0.64, 0.12, 1.4],
      [0.88, 0.15, 1.9],
      [0.14, 0.38, 1.4],
      [0.86, 0.36, 1.5],
      [0.10, 0.68, 1.7],
      [0.24, 0.86, 1.5],
      [0.74, 0.85, 1.6],
      [0.89, 0.72, 1.9],
      [0.52, 0.90, 1.4],
    ];
    for (let i = 0; i < starCoords.length; i += 1) {
      const [sx, sy, sr] = starCoords[i];
      const twinkle = reducedMotion
        ? 0.85
        : 0.45 + 0.55 * Math.abs(Math.sin(timeSec * 2.2 + i * 1.7));
      ctx.fillStyle = `rgba(224, 242, 254, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px + s * sx, py + s * sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stylized Ringed Planet emblem in top-left sky
    const pCx = px + s * 0.17;
    const pCy = py + s * 0.17;
    const pR = s * 0.068;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pCx, pCy, pR * 1.85, pR * 0.55, -0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0284C7';
    ctx.beginPath();
    ctx.arc(pCx + pR * 0.22, pCy + pR * 0.15, pR * 0.72, 0, Math.PI * 2);
    ctx.fill();
  } else if (themeId === 'wildlife') {
    // Winding emerald-turquoise jungle river cutting diagonally across plaza
    const riverWave = reducedMotion ? 0 : Math.sin(timeSec * 1.2) * 3;
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.25)';
    ctx.lineWidth = s * 0.11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - s * 0.05, py + s * 0.78);
    ctx.bezierCurveTo(
      px + s * 0.30,
      py + s * 0.56 + riverWave,
      px + s * 0.66,
      py + s * 0.82 - riverWave,
      px + s * 1.05,
      py + s * 0.26,
    );
    ctx.stroke();

    // Lush rainforest foliage canopy silhouettes in corners
    const leafClusters: Array<[number, number, number, string]> = [
      [0.10, 0.14, 0.14, 'rgba(22, 163, 74, 0.22)'],
      [0.24, 0.09, 0.11, 'rgba(21, 128, 61, 0.18)'],
      [0.88, 0.15, 0.13, 'rgba(22, 163, 74, 0.20)'],
      [0.12, 0.88, 0.14, 'rgba(21, 128, 61, 0.20)'],
      [0.86, 0.86, 0.15, 'rgba(22, 163, 74, 0.22)'],
      [0.74, 0.92, 0.10, 'rgba(5, 150, 105, 0.18)'],
    ];
    for (const [lx, ly, lr, color] of leafClusters) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px + s * lx, py + s * ly, s * lr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle sunlit paw/leaf crest in upper-left plaza
    const crestX = px + s * 0.15;
    const crestY = py + s * 0.15;
    ctx.fillStyle = 'rgba(21, 128, 61, 0.24)';
    ctx.beginPath();
    ctx.ellipse(crestX, crestY, s * 0.05, s * 0.08, 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Nusantara: Soft sunlit ocean wave arcs
    const waveShift = reducedMotion ? 0 : Math.sin(timeSec * 1.1) * 5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = Math.max(1.2, plazaSize * 0.008);
    for (let row = 0; row < 5; row += 1) {
      const wy = plazaY + plazaSize * (0.14 + row * 0.19);
      ctx.beginPath();
      ctx.moveTo(plazaX + 8 + waveShift, wy);
      ctx.quadraticCurveTo(
        plazaX + plazaSize * 0.32 + waveShift,
        wy - 5,
        plazaX + plazaSize * 0.55 + waveShift,
        wy,
      );
      ctx.quadraticCurveTo(
        plazaX + plazaSize * 0.78 + waveShift,
        wy + 5,
        plazaX + plazaSize - 8 + waveShift,
        wy,
      );
      ctx.stroke();
    }

    // Stylized warm emerald Nusantara islands silhouette
    ctx.fillStyle = 'rgba(20, 148, 120, 0.19)';
    ctx.beginPath();
    ctx.ellipse(px + s * 0.19, py + s * 0.46, s * 0.12, s * 0.055, 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px + s * 0.39, py + s * 0.72, s * 0.14, s * 0.04, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px + s * 0.44, py + s * 0.42, s * 0.11, s * 0.095, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px + s * 0.62, py + s * 0.48, s * 0.065, s * 0.085, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px + s * 0.82, py + s * 0.56, s * 0.13, s * 0.075, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Decorative compass rose
    const compX = px + s * 0.15;
    const compY = py + s * 0.15;
    const compR = s * 0.075;
    ctx.strokeStyle = 'rgba(15, 118, 110, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(compX, compY, compR, 0, Math.PI * 2);
    ctx.stroke();
    drawFourPointStar(ctx, compX, compY, compR * 0.85, 'rgba(180, 83, 9, 0.28)');
  }

  ctx.restore();

  // Crisp themed inner plaza frame
  drawRoundedRect(ctx, plazaX, plazaY, plazaSize, plazaSize, r);
  ctx.strokeStyle = theme.plazaStrokeHex;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/**
 * Draws custom 2.5D growing monument directly inside a city tile (Lv 1 -> Lv 2 -> Lv 3 Gold).
 */
function renderCityLandmark25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  tileW: number,
  level: 0 | 1 | 2 | 3,
  visual: MonopolyLandmarkVisualId | undefined,
  regionColor: string,
  timeSec: number,
  reducedMotion: boolean,
  popScale: number,
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(popScale, popScale);

  const u = tileW * 0.24; // normalized visual unit

  if (level === 0) {
    // Inviting blueprint land plot pad
    ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, u * 1.15, u * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2.5, 2.5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // Contact shadow on tile floor
  ctx.fillStyle = 'rgba(30, 41, 59, 0.20)';
  ctx.beginPath();
  ctx.ellipse(0, u * 0.12, u * (1.1 + level * 0.14), u * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Theme-specific 2.5D Growing Landmarks for Koloni Planet!
  if (
    visual === 'planet_dome' ||
    visual === 'planet_ring' ||
    visual === 'planet_spire'
  ) {
    if (level === 1) {
      // Lv 1: Lunar Habitat Pod
      ctx.fillStyle = '#475569';
      drawRoundedRect(ctx, -u * 1.0, -u * 0.2, u * 2.0, u * 0.32, 3);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -u * 0.2, u * 0.82, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-u * 0.26, -u * 0.62, u * 0.24, u * 0.11, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = regionColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-u * 0.9, -u * 0.2);
      ctx.lineTo(u * 0.9, -u * 0.2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (level === 2) {
      // Lv 2: Orbital Research Lab + Twin Solar Wings
      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, -u * 1.1, -u * 0.22, u * 2.2, u * 0.34, 3);
      ctx.fill();
      // Solar wings
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(-u * 1.25, -u * 1.15, u * 0.65, u * 0.42);
      ctx.fillRect(u * 0.6, -u * 1.15, u * 0.65, u * 0.42);
      // Central metallic module
      ctx.fillStyle = '#E2E8F0';
      drawRoundedRect(ctx, -u * 0.58, -u * 1.55, u * 1.16, u * 1.38, 4);
      ctx.fill();
      ctx.fillStyle = regionColor;
      ctx.fillRect(-u * 0.58, -u * 1.15, u * 1.16, u * 0.26);
      // Glowing glass visor
      ctx.fillStyle = '#38BDF8';
      drawRoundedRect(ctx, -u * 0.35, -u * 1.44, u * 0.7, u * 0.22, 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Lv 3: Golden Star Citadel with orbital halo & starlight beacon
    ctx.fillStyle = '#D97706';
    drawRoundedRect(ctx, -u * 1.18, -u * 0.24, u * 2.36, u * 0.36, 3);
    ctx.fill();
    ctx.fillStyle = '#FCD34D';
    ctx.beginPath();
    ctx.moveTo(-u * 0.62, -u * 0.24);
    ctx.lineTo(-u * 0.28, -u * 2.15);
    ctx.lineTo(u * 0.28, -u * 2.15);
    ctx.lineTo(u * 0.62, -u * 0.24);
    ctx.closePath();
    ctx.fill();
    // Cyan energy core
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, -u * 1.22, u * 0.28, 0, Math.PI * 2);
    ctx.fill();
    // Orbital golden ring
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -u * 1.22, u * 1.05, u * 0.3, -0.22, 0, Math.PI * 2);
    ctx.stroke();
    // Beacon star on apex
    const starPulse = reducedMotion ? 1 : 0.78 + 0.25 * Math.sin(timeSec * 5.2);
    drawFourPointStar(ctx, 0, -u * 2.42, u * 0.38 * starPulse, '#FEF08A');
    ctx.restore();
    return;
  }

  // Theme-specific 2.5D Growing Landmarks for Kerajaan Satwa!
  if (
    visual === 'wildlife_canopy' ||
    visual === 'wildlife_sanctuary' ||
    visual === 'wildlife_waterfall'
  ) {
    if (level === 1) {
      // Lv 1: Cozy Rainforest Treehouse
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-u * 0.26, -u * 0.92, u * 0.52, u * 0.96);
      ctx.fillStyle = '#FEF3C7';
      drawRoundedRect(ctx, -u * 0.72, -u * 1.38, u * 1.44, u * 0.58, 3);
      ctx.fill();
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.arc(-u * 0.45, -u * 1.46, u * 0.52, 0, Math.PI * 2);
      ctx.arc(u * 0.45, -u * 1.46, u * 0.52, 0, Math.PI * 2);
      ctx.arc(0, -u * 1.72, u * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (level === 2) {
      // Lv 2: Two-Tier Canopy Watchtower
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-u * 0.72, -u * 1.4, u * 0.22, u * 1.45);
      ctx.fillRect(u * 0.5, -u * 1.4, u * 0.22, u * 1.45);
      ctx.fillStyle = '#D97706';
      drawRoundedRect(ctx, -u * 0.98, -u * 0.92, u * 1.96, u * 0.24, 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-u * 0.72, -u * 1.56, u * 1.44, u * 0.64);
      ctx.fillStyle = regionColor;
      ctx.beginPath();
      ctx.moveTo(-u * 1.08, -u * 1.52);
      ctx.lineTo(0, -u * 2.12);
      ctx.lineTo(u * 1.08, -u * 1.52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // Lv 3: Golden Sanctuary Conservatory + Emerald Canopy Crown
    ctx.fillStyle = '#D97706';
    drawRoundedRect(ctx, -u * 1.15, -u * 0.24, u * 2.3, u * 0.36, 3);
    ctx.fill();
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(-u * 0.88, -u * 1.28, u * 1.76, u * 1.04);
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.arc(0, -u * 0.68, u * 0.34, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-u * 0.34, -u * 0.68, u * 0.68, u * 0.44);
    // Golden layered roof + leaf crown
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-u * 1.12, -u * 1.24);
    ctx.lineTo(0, -u * 2.08);
    ctx.lineTo(u * 1.12, -u * 1.24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.arc(-u * 0.85, -u * 0.82, u * 0.32, 0, Math.PI * 2);
    ctx.arc(u * 0.85, -u * 0.82, u * 0.32, 0, Math.PI * 2);
    ctx.fill();
    if (!reducedMotion) {
      const sparklePulse = 0.72 + 0.28 * Math.sin(timeSec * 4.6 + cx);
      drawFourPointStar(ctx, 0, -u * 2.32, u * 0.34 * sparklePulse, '#FDE047');
    }
    ctx.restore();
    return;
  }

  if (level === 1) {
    // Lv 1: Cozy Nusantara Traditional Timber House (Pondasi Rumah)
    // Base stone plinth
    ctx.fillStyle = '#D6C7B2';
    drawRoundedRect(ctx, -u * 0.95, -u * 0.18, u * 1.9, u * 0.3, 2);
    ctx.fill();

    // Warm cream/wood walls
    ctx.fillStyle = '#FFF5E1';
    ctx.fillRect(-u * 0.78, -u * 0.85, u * 1.56, u * 0.72);
    ctx.fillStyle = '#EBD7B7';
    ctx.fillRect(0, -u * 0.85, u * 0.78, u * 0.72); // 2.5D shaded side

    // Door
    ctx.fillStyle = '#7C4A27';
    drawRoundedRect(ctx, -u * 0.22, -u * 0.56, u * 0.44, u * 0.44, 2);
    ctx.fill();

    // Pitched Nusantara terracotta roof
    ctx.fillStyle = regionColor;
    ctx.beginPath();
    ctx.moveTo(-u * 1.12, -u * 0.78);
    ctx.lineTo(0, -u * 1.58);
    ctx.lineTo(u * 1.12, -u * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (level === 2) {
    // Lv 2: Two-Tier Cultural Pavilion / Gedung Bertingkat
    // Stepped stone foundation
    ctx.fillStyle = '#CBD5E1';
    drawRoundedRect(ctx, -u * 1.12, -u * 0.18, u * 2.24, u * 0.32, 2.5);
    ctx.fill();

    // Lower pavilion body
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(-u * 0.95, -u * 0.96, u * 1.9, u * 0.82);
    ctx.fillStyle = '#F3E8D0';
    ctx.fillRect(0, -u * 0.96, u * 0.95, u * 0.82);

    // Upper tier body
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-u * 0.68, -u * 1.62, u * 1.36, u * 0.68);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, -u * 1.62, u * 0.68, u * 0.68);

    // Warm lit windows
    ctx.fillStyle = '#F59E0B';
    const winW = u * 0.24;
    const winH = u * 0.28;
    ctx.fillRect(-u * 0.65, -u * 0.72, winW, winH);
    ctx.fillRect(-u * 0.12, -u * 0.72, winW, winH);
    ctx.fillRect(u * 0.41, -u * 0.72, winW, winH);
    ctx.fillRect(-u * 0.36, -u * 1.36, winW, winH);
    ctx.fillRect(u * 0.12, -u * 1.36, winW, winH);

    // Double tiered roof in regional accent
    ctx.fillStyle = regionColor;
    ctx.beginPath();
    ctx.moveTo(-u * 1.15, -u * 0.92);
    ctx.lineTo(-u * 0.78, -u * 1.16);
    ctx.lineTo(u * 0.78, -u * 1.16);
    ctx.lineTo(u * 1.15, -u * 0.92);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-u * 0.92, -u * 1.56);
    ctx.lineTo(0, -u * 2.15);
    ctx.lineTo(u * 0.92, -u * 1.56);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  // Lv 3: ICONIC GOLDEN MONUMENT + FLUTTERING BANNER + SPARKLE!
  // Golden podium base
  ctx.fillStyle = '#D97706';
  drawRoundedRect(ctx, -u * 1.2, -u * 0.24, u * 2.4, u * 0.38, 3);
  ctx.fill();
  ctx.fillStyle = '#FCD34D';
  drawRoundedRect(ctx, -u * 1.05, -u * 0.42, u * 2.1, u * 0.24, 2);
  ctx.fill();

  if (visual === 'monas' || visual === 'tugu_jogja') {
    // Sleek ivory-gold obelisk with glowing golden flame atop
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.moveTo(-u * 0.42, -u * 0.4);
    ctx.lineTo(-u * 0.2, -u * 2.1);
    ctx.lineTo(u * 0.2, -u * 2.1);
    ctx.lineTo(u * 0.42, -u * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(0, -u * 0.4);
    ctx.lineTo(0, -u * 2.1);
    ctx.lineTo(u * 0.2, -u * 2.1);
    ctx.lineTo(u * 0.42, -u * 0.4);
    ctx.closePath();
    ctx.fill();
    // Golden flame crown
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, -u * 2.68);
    ctx.quadraticCurveTo(u * 0.36, -u * 2.25, 0, -u * 2.02);
    ctx.quadraticCurveTo(-u * 0.36, -u * 2.25, 0, -u * 2.68);
    ctx.fill();
  } else if (visual === 'jam_gadang') {
    // Clock tower with iconic Minang horn roof
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(-u * 0.48, -u * 1.85, u * 0.96, u * 1.45);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(0, -u * 1.85, u * 0.48, u * 1.45);
    // Clock face
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, -u * 1.38, u * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -u * 1.38, u * 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Minang Bagonjong Horn Roof
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.moveTo(-u * 0.95, -u * 2.38);
    ctx.quadraticCurveTo(0, -u * 1.72, u * 0.95, -u * 2.38);
    ctx.lineTo(u * 0.6, -u * 1.78);
    ctx.lineTo(-u * 0.6, -u * 1.78);
    ctx.closePath();
    ctx.fill();
  } else if (visual === 'pura_bali') {
    // 3-tier golden Balinese Meru Pagoda
    const tiers = [
      {y: -u * 0.82, w: u * 1.05, h: u * 0.44},
      {y: -u * 1.42, w: u * 0.82, h: u * 0.42},
      {y: -u * 1.98, w: u * 0.58, h: u * 0.42},
    ];
    for (const tier of tiers) {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-tier.w, tier.y);
      ctx.lineTo(0, tier.y - tier.h);
      ctx.lineTo(tier.w, tier.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-tier.w * 0.52, tier.y, tier.w * 1.04, u * 0.18);
    }
  } else if (visual === 'kapal_pinisi') {
    // Golden Hull + Twin Billowing Sails
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.moveTo(-u * 1.05, -u * 0.72);
    ctx.lineTo(u * 1.05, -u * 0.72);
    ctx.lineTo(u * 0.72, -u * 0.36);
    ctx.lineTo(-u * 0.72, -u * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.moveTo(-u * 0.25, -u * 0.74);
    ctx.lineTo(-u * 0.25, -u * 2.2);
    ctx.quadraticCurveTo(-u * 0.95, -u * 1.45, -u * 0.25, -u * 0.74);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.moveTo(u * 0.22, -u * 0.74);
    ctx.lineTo(u * 0.22, -u * 2.38);
    ctx.quadraticCurveTo(u * 0.98, -u * 1.5, u * 0.22, -u * 0.74);
    ctx.fill();
  } else if (visual === 'jembatan_ampera') {
    // Twin Crimson-Gold Suspension Towers + Bridge Deck
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-u * 0.82, -u * 1.95, u * 0.34, u * 1.55);
    ctx.fillRect(u * 0.48, -u * 1.95, u * 0.34, u * 1.55);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-u * 1.05, -u * 0.92, u * 2.1, u * 0.24);
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-u * 0.65, -u * 1.85);
    ctx.quadraticCurveTo(0, -u * 1.15, u * 0.65, -u * 1.85);
    ctx.stroke();
  } else {
    // Grand Golden Nusantara Monument Pavilion (Danau Toba / Gedung Sate / Komodo / Raja Ampat)
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-u * 0.82, -u * 1.42, u * 1.64, u * 1.02);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-u * 1.08, -u * 1.38);
    ctx.lineTo(0, -u * 2.35);
    ctx.lineTo(u * 1.08, -u * 1.38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#B45309';
    ctx.fillRect(-u * 0.22, -u * 1.02, u * 0.44, u * 0.62);
  }

  // Animated Fluttering Victory Flag at top-right of Lv 3 Monument!
  const wave = reducedMotion ? 0 : Math.sin(timeSec * 6.5) * u * 0.12;
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(u * 0.72, -u * 0.42);
  ctx.lineTo(u * 0.72, -u * 2.35);
  ctx.stroke();

  // Merah-Putih mini flag
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(u * 0.72, -u * 2.34);
  ctx.lineTo(u * 1.38, -u * 2.22 + wave);
  ctx.lineTo(u * 1.38, -u * 2.02 + wave);
  ctx.lineTo(u * 0.72, -u * 2.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(u * 0.72, -u * 2.12);
  ctx.lineTo(u * 1.38, -u * 2.02 + wave);
  ctx.lineTo(u * 1.38, -u * 1.84 + wave);
  ctx.lineTo(u * 0.72, -u * 1.92);
  ctx.closePath();
  ctx.fill();

  // Subtle golden festival shimmer & orbiting sparkle on Lv 3 Monument!
  if (!reducedMotion) {
    const haloAlpha = 0.14 + 0.08 * Math.sin(timeSec * 3.4 + cx);
    ctx.fillStyle = `rgba(251, 191, 36, ${haloAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -u * 1.25, u * 1.15, 0, Math.PI * 2);
    ctx.fill();

    const sparklePulse = 0.65 + 0.35 * Math.sin(timeSec * 4.5 + cx);
    drawFourPointStar(
      ctx,
      -u * 0.85,
      -u * 2.05,
      u * 0.36 * sparklePulse,
      '#FDE047',
    );
    drawFourPointStar(
      ctx,
      u * 0.95,
      -u * 1.05,
      u * 0.24 * (1.2 - sparklePulse * 0.4),
      '#FEF9C3',
    );
  }

  ctx.restore();
}

/**
 * Renders one tile on the 5x5 perimeter with 2.5D bevel depth, regional ribbon,
 * growing landmark, level stars, and active highlight ring.
 */
function renderBoardTile(
  ctx: CanvasRenderingContext2D,
  tile: MonopolyTileDefinition,
  geo: BoardGeometry,
  themeId: MonopolyBoardThemeId,
  ownership: MonopolyCityOwnership | undefined,
  ownerAccentHex: string | null,
  isSpotlight: boolean,
  timeSec: number,
  reducedMotion: boolean,
  buildPop: BuildPopAnimationState | null,
): void {
  const theme =
    BOARD_THEMES.find((t) => t.id === themeId) ?? BOARD_THEMES[0];
  const {gridOrigin, cellSize, tileGap} = geo;
  const x = gridOrigin + tile.col * cellSize + tileGap;
  const y = gridOrigin + tile.row * cellSize + tileGap;
  const w = cellSize - tileGap * 2;
  const h = cellSize - tileGap * 2;
  const r = Math.max(6, w * 0.13);
  const depth = Math.max(2.5, w * 0.055);

  // 2.5D Extruded tile base bevel
  drawRoundedRect(ctx, x, y + depth, w, h, r);
  ctx.fillStyle =
    tile.kind === 'city' && ownership && ownership.level > 0 && ownerAccentHex
      ? ownerAccentHex
      : theme.tileBevelHex;
  ctx.fill();

  // Main tile card surface
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle =
    tile.kind === 'city' ? theme.tileSurfaceHex : tile.regionLightHex;
  ctx.fill();

  // Subtle tile border
  ctx.strokeStyle = isSpotlight
    ? '#F59E0B'
    : tile.kind === 'city' && ownership && ownership.level > 0 && ownerAccentHex
      ? ownerAccentHex
      : theme.tileBorderHex;
  ctx.lineWidth = isSpotlight ? Math.max(2.5, w * 0.045) : 1.2;
  ctx.stroke();

  if (tile.kind === 'city') {
    // Top colorful regional ribbon clipped inside tile top
    const ribbonH = Math.max(11, h * 0.22);
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.clip();
    ctx.fillStyle = tile.regionColorHex;
    ctx.fillRect(x, y, w, ribbonH);
    ctx.restore();

    // Level Stars inside the top ribbon when built!
    const level = ownership?.level ?? 0;
    if (level > 0) {
      const starText = level === 3 ? '★★★' : level === 2 ? '★★' : '★';
      ctx.fillStyle = '#FEF08A';
      ctx.font = `800 ${Math.max(8, Math.round(w * 0.135))}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(starText, x + w * 0.5, y + ribbonH * 0.52);
    } else {
      // Subtle small white region dot accent
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + ribbonH * 0.5, Math.max(2, w * 0.03), 0, Math.PI * 2);
      ctx.fill();
    }

    // Pop-in elastic scale if freshly built
    let popScale = 1;
    if (buildPop && buildPop.tileIndex === tile.index && !reducedMotion) {
      const t = Math.min(1, buildPop.elapsedMs / buildPop.durationMs);
      popScale = 0.5 + 0.5 * t + Math.sin(t * Math.PI) * 0.34;
    }

    // 2.5D Growing Landmark centered on tile (plus inviting blueprint emblem when Lv 0)
    renderCityLandmark25D(
      ctx,
      x + w * 0.5,
      y + h * 0.72,
      w,
      level,
      tile.landmarkVisual,
      tile.regionColorHex,
      timeSec,
      reducedMotion,
      popScale,
    );

    if (level === 0) {
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.font = `${Math.max(14, Math.round(w * 0.25))}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tile.emoji, x + w * 0.5, y + h * 0.50);
      ctx.restore();
    }

    // City short name along bottom edge (high contrast, crisp at 64px!)
    const fontSize = Math.max(8.5, Math.min(13, Math.round(w * 0.145)));
    ctx.fillStyle = '#1E293B';
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(tile.shortName, x + w * 0.5, y + h - Math.max(3, h * 0.05), w - 6);
  } else {
    // 4 Corner Special Tiles (START, KEJUTAN, ISTIRAHAT, BANDARA)
    const iconSize = Math.max(18, Math.round(w * 0.34));
    ctx.font = `${iconSize}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.emoji, x + w * 0.5, y + h * 0.43);

    // Crisp corner label badge
    const labelSize = Math.max(8.5, Math.min(13, Math.round(w * 0.145)));
    ctx.fillStyle = tile.regionColorHex;
    ctx.font = `800 ${labelSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(tile.shortName, x + w * 0.5, y + h - Math.max(4, h * 0.07), w - 6);
  }

  // Animated warm golden ring on active spotlight tile
  if (isSpotlight) {
    const pulse = reducedMotion ? 0 : Math.sin(timeSec * 5) * 1.2;
    drawRoundedRect(
      ctx,
      x - 1.5 - pulse * 0.5,
      y - 1.5 - pulse * 0.5,
      w + 3 + pulse,
      h + 3 + pulse,
      r + 2,
    );
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
}

/**
 * Renders 1 crisp 3D-perspective die face (pips 1..6) with bevel edge & bounce shadow.
 */
function renderSingle3DDie(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  faceValue: number,
  angleRad: number,
  hopHeight: number,
  isGolden: boolean,
  isDoubleFlame: boolean,
  timeSec: number,
): void {
  // Ground shadow scales inversely with hop height
  const shadowScale = Math.max(0.55, 1 - hopHeight / (size * 1.4));
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + size * 0.56,
    size * 0.52 * shadowScale,
    size * 0.16 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy - hopHeight);

  // Electric-blue Combo Flame Aura & Dynamic Tongues behind Golden Double Dice!
  if (isDoubleFlame) {
    const auraPulse = 1 + Math.sin(timeSec * 12) * 0.09;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.30)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.84 * auraPulse, 0, Math.PI * 2);
    ctx.fill();

    // 6 stylized electric-blue flame tongues flickering radially around the golden die
    for (let f = 0; f < 6; f += 1) {
      const a = (Math.PI * 2 * f) / 6 + timeSec * 4.2;
      const tipR = size * (0.76 + 0.16 * Math.abs(Math.sin(timeSec * 11 + f * 1.7)));
      const baseR = size * 0.46;
      const spread = 0.26;
      ctx.fillStyle = f % 2 === 0 ? 'rgba(14, 165, 233, 0.62)' : 'rgba(125, 211, 252, 0.55)';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - spread) * baseR, Math.sin(a - spread) * baseR);
      ctx.lineTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
      ctx.lineTo(Math.cos(a + spread) * baseR, Math.sin(a + spread) * baseR);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.62 * auraPulse, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(angleRad);

  const half = size * 0.5;
  const radius = size * 0.22;
  const bevelDepth = size * 0.11;

  // 3D Bottom/Side extruded edge
  drawRoundedRect(ctx, -half, -half + bevelDepth, size, size, radius);
  ctx.fillStyle = isGolden ? '#B45309' : '#CBD5E1';
  ctx.fill();

  // Front ivory/gold die face
  drawRoundedRect(ctx, -half, -half, size, size, radius);
  const faceGrad = ctx.createLinearGradient(-half, -half, half, half);
  if (isGolden) {
    faceGrad.addColorStop(0, '#FEF08A');
    faceGrad.addColorStop(1, '#F59E0B');
  } else {
    faceGrad.addColorStop(0, '#FFFFFF');
    faceGrad.addColorStop(1, '#F1F5F9');
  }
  ctx.fillStyle = faceGrad;
  ctx.fill();

  ctx.strokeStyle = isGolden ? '#92400E' : '#94A3B8';
  ctx.lineWidth = Math.max(1.5, size * 0.038);
  ctx.stroke();

  // Pips (1..6)
  const clamped = Math.max(1, Math.min(6, Math.round(faceValue)));
  const off = size * 0.24;
  const pipR = size * 0.092;
  const pipCoords: Record<number, Array<[number, number]>> = {
    1: [[0, 0]],
    2: [
      [-off, -off],
      [off, off],
    ],
    3: [
      [-off, -off],
      [0, 0],
      [off, off],
    ],
    4: [
      [-off, -off],
      [off, -off],
      [-off, off],
      [off, off],
    ],
    5: [
      [-off, -off],
      [off, -off],
      [0, 0],
      [-off, off],
      [off, off],
    ],
    6: [
      [-off, -off],
      [off, -off],
      [-off, 0],
      [off, 0],
      [-off, off],
      [off, off],
    ],
  };

  for (const [px, py] of pipCoords[clamped]) {
    ctx.fillStyle = clamped === 1 ? '#DC2626' : isGolden ? '#78350F' : '#1E293B';
    ctx.beginPath();
    ctx.arc(px, py, pipR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders the living Central Plaza focal content:
 * Either the 3D Tumbling Dice (during roll/settle) OR the Active City Spotlight Medallion!
 */
function renderPlazaCenterpiece(
  ctx: CanvasRenderingContext2D,
  geo: BoardGeometry,
  snapshot: MonopolyRenderSnapshot,
  timeSec: number,
): void {
  const cx = geo.plazaX + geo.plazaSize * 0.5;
  const cy = geo.plazaY + geo.plazaSize * 0.5;
  const s = geo.plazaSize;

  const dice = snapshot.diceAnim;
  if (dice.active) {
    const progress = snapshot.reducedMotion
      ? 1
      : Math.min(1, dice.elapsedMs / Math.max(1, dice.durationMs));
    const isTumbling = progress < 0.85;
    const bounce = isTumbling
      ? Math.abs(Math.sin(progress * Math.PI * 3.5)) * (1 - progress * 0.65) * s * 0.16
      : 0;
    const angle = isTumbling ? progress * Math.PI * 4.5 : 0;
    const dieSize = dice.isDoubleDice ? s * 0.28 : s * 0.34;

    if (dice.isDoubleDice) {
      const v1 = isTumbling
        ? 1 + (Math.floor(dice.elapsedMs / 85) % 6)
        : dice.values[0] ?? 1;
      const v2 = isTumbling
        ? 1 + (Math.floor(dice.elapsedMs / 70 + 2) % 6)
        : dice.values[1] ?? 1;
      renderSingle3DDie(
        ctx,
        cx - dieSize * 0.68,
        cy - s * 0.03,
        dieSize,
        v1,
        angle,
        bounce,
        true,
        true,
        timeSec,
      );
      renderSingle3DDie(
        ctx,
        cx + dieSize * 0.68,
        cy - s * 0.03,
        dieSize,
        v2,
        -angle * 1.1,
        bounce * 0.9,
        true,
        true,
        timeSec,
      );
    } else {
      const displayFace = isTumbling
        ? 1 + (Math.floor(dice.elapsedMs / 80) % (dice.isSmallStep ? 3 : 6))
        : dice.values[0] ?? 1;
      renderSingle3DDie(
        ctx,
        cx,
        cy - s * 0.04,
        dieSize,
        displayFace,
        angle,
        bounce,
        false,
        false,
        timeSec,
      );
    }

    // Crisp result banner below dice
    const total = dice.values.reduce((acc, v) => acc + v, 0);
    const caption = isTumbling
      ? dice.isDoubleDice
        ? '⚡ DADU GANDA!'
        : 'Mengocok Dadu...'
      : dice.isDoubleDice
        ? `⚡ Melesat +${total} Langkah!`
        : dice.isSmallStep
          ? `Langkah Kecil +${total}`
          : `Maju +${total} Langkah!`;

    const pillW = Math.min(s * 0.86, Math.max(120, s * 0.72));
    const pillH = Math.max(24, s * 0.13);
    const pillY = cy + s * 0.24;
    drawRoundedRect(ctx, cx - pillW * 0.5, pillY, pillW, pillH, pillH * 0.5);
    ctx.fillStyle = dice.isDoubleDice ? '#0369A1' : '#1E293B';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.max(10, Math.round(s * 0.062))}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, cx, pillY + pillH * 0.52, pillW - 14);
    return;
  }

  // Gold Surprise Card Flip Animation inside Central Plaza!
  const flip = snapshot.surpriseFlip;
  if (flip && flip.active) {
    const t = snapshot.reducedMotion
      ? 1
      : Math.min(1, flip.elapsedMs / Math.max(1, flip.durationMs));
    const flipPhase = Math.min(1, t / 0.55); // First 55% does crisp 3D card flip
    const scaleX = Math.max(0.06, Math.abs(Math.cos(flipPhase * Math.PI)));
    const showFront = flipPhase >= 0.5;
    const cardW = s * 0.74;
    const cardH = s * 0.66;
    const cardR = Math.max(10, s * 0.06);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scaleX, 1);

    // 2.5D shadow
    drawRoundedRect(ctx, -cardW * 0.5, -cardH * 0.5 + 4, cardW, cardH, cardR);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.fill();

    drawRoundedRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, cardR);
    if (!showFront) {
      // Back of Mystery Gold Card
      const backGrad = ctx.createLinearGradient(-cardW * 0.5, -cardH * 0.5, cardW * 0.5, cardH * 0.5);
      backGrad.addColorStop(0, '#7C3AED');
      backGrad.addColorStop(1, '#4C1D95');
      ctx.fillStyle = backGrad;
      ctx.fill();
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.max(26, Math.round(s * 0.22))}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎁', 0, -cardH * 0.06);
      ctx.font = `800 ${Math.max(10, Math.round(s * 0.06))}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText('KARTU KEJUTAN', 0, cardH * 0.28);
    } else {
      // Front Revealed Gold Card
      const frontGrad = ctx.createLinearGradient(-cardW * 0.5, -cardH * 0.5, cardW * 0.5, cardH * 0.5);
      frontGrad.addColorStop(0, '#FFFBEB');
      frontGrad.addColorStop(1, '#FEF3C7');
      ctx.fillStyle = frontGrad;
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = `${Math.max(24, Math.round(s * 0.18))}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(flip.emoji, 0, -cardH * 0.18);

      ctx.fillStyle = '#0F172A';
      ctx.font = `800 ${Math.max(10.5, Math.round(s * 0.064))}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(flip.title, 0, cardH * 0.09, cardW - 14);

      const badgeW = cardW * 0.8;
      const badgeH = Math.max(20, cardH * 0.2);
      drawRoundedRect(ctx, -badgeW * 0.5, cardH * 0.22, badgeW, badgeH, badgeH * 0.5);
      ctx.fillStyle = flip.accentHex;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.max(9.5, Math.round(s * 0.052))}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(flip.badgeText, 0, cardH * 0.22 + badgeH * 0.52, badgeW - 10);
    }
    ctx.restore();
    return;
  }

  // Idle / Spotlight City Card inside Central Plaza
  const spotlightTile = getTileByIndex(
    snapshot.spotlightTileIndex,
    snapshot.themeId,
  );
  const ownership = snapshot.cities[spotlightTile.index];
  const cardW = s * 0.76;
  const cardH = s * 0.62;
  const cardX = cx - cardW * 0.5;
  const cardY = cy - cardH * 0.5;
  const cardR = Math.max(10, s * 0.06);

  // Card 2.5D depth shadow
  drawRoundedRect(ctx, cardX, cardY + 4, cardW, cardH, cardR);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.fill();

  // Card warm surface
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.fillStyle = 'rgba(255, 253, 248, 0.96)';
  ctx.fill();
  ctx.strokeStyle = spotlightTile.regionColorHex;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top color header bar
  const headerH = cardH * 0.26;
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.clip();
  ctx.fillStyle = spotlightTile.regionColorHex;
  ctx.fillRect(cardX, cardY, cardW, headerH);
  ctx.restore();

  // Region / Corner Kicker (Theme-aware!)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.max(8.5, Math.round(s * 0.05))}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startLabel =
    snapshot.themeId === 'planet'
      ? 'STASIUN ANTARIKSA'
      : snapshot.themeId === 'wildlife'
        ? 'GERBANG RIMBA'
        : 'GERBANG NUSANTARA';
  const airportLabel =
    snapshot.themeId === 'planet'
      ? 'LOMPATAN WARP'
      : snapshot.themeId === 'wildlife'
        ? 'TERBANG KANOPI'
        : 'PENERBANGAN CEPAT';
  const topLabel =
    spotlightTile.regionName?.toUpperCase() ??
    (spotlightTile.kind === 'start'
      ? startLabel
      : spotlightTile.kind === 'surprise'
        ? 'KARTU KEJUTAN'
        : spotlightTile.kind === 'airport'
          ? airportLabel
          : 'REHAT NYAMAN');
  ctx.fillText(topLabel, cx, cardY + headerH * 0.52, cardW - 12);

  // Center Emoji / Landmark Crest
  ctx.font = `${Math.max(20, Math.round(s * 0.16))}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spotlightTile.emoji, cx, cardY + cardH * 0.50);

  // Destination Title
  ctx.fillStyle = '#0F172A';
  ctx.font = `800 ${Math.max(11, Math.round(s * 0.07))}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spotlightTile.name, cx, cardY + cardH * 0.74, cardW - 14);

  // Level / Status line (Theme-aware!)
  const themeSubtitle =
    snapshot.themeId === 'planet'
      ? 'Koloni Planet 5×5'
      : snapshot.themeId === 'wildlife'
        ? 'Kerajaan Satwa 5×5'
        : 'Tur Nusantara 5×5';
  const statusLine =
    snapshot.spotlightBadgeText ??
    (spotlightTile.kind === 'city'
      ? ownership && ownership.level > 0
        ? `Monumen Lv ${ownership.level} · ${'★'.repeat(ownership.level)}`
        : 'Siap Dibangun · 100 🪙'
      : themeSubtitle);
  ctx.fillStyle = '#475569';
  ctx.font = `700 ${Math.max(8.5, Math.round(s * 0.048))}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(statusLine, cx, cardY + cardH * 0.89, cardW - 12);
}

/**
 * Renders 1-4 Mascot Pawns on the board:
 * - Groups pawns sharing a tile neatly into a 2x2 sub-grid
 * - Active hopping pawn animates smoothly along a parabolic arc with squash & stretch
 * - Active turn pawn displays a crisp golden halo ring
 */
function renderPawns25D(
  ctx: CanvasRenderingContext2D,
  geo: BoardGeometry,
  snapshot: MonopolyRenderSnapshot,
  timeSec: number,
): void {
  const {players, activePlayerIndex, hopAnim, flightAnim, reducedMotion} =
    snapshot;

  // Group non-moving pawns by tileIndex so 2..4 pawns never overlap!
  const tileGroups = new Map<number, MonopolyPlayerState[]>();
  for (const player of players) {
    if (hopAnim.active && hopAnim.playerId === player.id) continue;
    if (flightAnim.active && flightAnim.playerId === player.id) continue;
    const list = tileGroups.get(player.tileIndex) ?? [];
    list.push(player);
    tileGroups.set(player.tileIndex, list);
  }

  const baseTokenRadius = Math.max(10, Math.min(20, geo.cellSize * 0.22));

  const drawSingleToken = (params: {
    x: number;
    y: number;
    radius: number;
    pawnId: MonopolyPawnId;
    accentHex: string;
    isActive: boolean;
    scaleX: number;
    scaleY: number;
    liftY: number;
  }) => {
    const pawnMeta = getPawnById(params.pawnId);

    // Contact shadow on board
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.ellipse(
      params.x,
      params.y + params.radius * 0.72,
      params.radius * 0.82 * Math.max(0.6, 1 - params.liftY / 50),
      params.radius * 0.34 * Math.max(0.6, 1 - params.liftY / 50),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Active turn golden ring
    if (params.isActive) {
      const pulse = reducedMotion ? 0 : Math.sin(timeSec * 6) * 2.2;
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(
        params.x,
        params.y - params.liftY,
        params.radius + 3.5 + pulse * 0.5,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(params.x, params.y - params.liftY);
    ctx.scale(params.scaleX, params.scaleY);

    // 2.5D Token extruded rim
    ctx.fillStyle = params.accentHex;
    ctx.beginPath();
    ctx.arc(0, 2.5, params.radius, 0, Math.PI * 2);
    ctx.fill();

    // Glossy enamel face
    ctx.fillStyle = pawnMeta.bgSoftHex;
    ctx.beginPath();
    ctx.arc(0, 0, params.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = params.accentHex;
    ctx.lineWidth = Math.max(2, params.radius * 0.16);
    ctx.stroke();

    // Crisp white inner rim highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, params.radius * 0.8, 0, Math.PI * 2);
    ctx.stroke();

    // Mascot emoji centered cleanly
    ctx.font = `${Math.round(params.radius * 1.18)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pawnMeta.emoji, 0, 1);

    ctx.restore();
  };

  // 1. Render stationary pawns in clean 2x2 sub-grid per shared tile
  for (const [tileIdx, group] of tileGroups.entries()) {
    const center = getTileCenter(tileIdx, geo);
    const multi = group.length > 1;
    const subOffset = geo.cellSize * 0.185;
    const offsets: Array<[number, number]> =
      group.length === 1
        ? [[0, -geo.cellSize * 0.03]]
        : group.length === 2
          ? [
              [-subOffset, -geo.cellSize * 0.05],
              [subOffset, -geo.cellSize * 0.05],
            ]
          : [
              [-subOffset, -subOffset * 0.92],
              [subOffset, -subOffset * 0.92],
              [-subOffset, subOffset * 0.25],
              [subOffset, subOffset * 0.25],
            ];

    group.forEach((player, slotIdx) => {
      const isActive = players[activePlayerIndex]?.id === player.id;
      const [ox, oy] = offsets[slotIdx] ?? [0, 0];
      const idleBob =
        isActive && !reducedMotion ? Math.abs(Math.sin(timeSec * 4.2)) * 3.5 : 0;
      drawSingleToken({
        x: center.x + ox,
        y: center.y + oy,
        radius: multi ? baseTokenRadius * 0.68 : baseTokenRadius,
        pawnId: player.pawnId,
        accentHex: player.accentHex,
        isActive,
        scaleX: 1,
        scaleY: 1,
        liftY: idleBob,
      });
    });
  }

  // 2. Render actively hopping pawn with parabolic arc + squash-and-stretch
  if (hopAnim.active && hopAnim.pathTiles.length >= 2) {
    const player = players.find((p) => p.id === hopAnim.playerId);
    if (player) {
      const curIdx = Math.min(hopAnim.stepIndex, hopAnim.pathTiles.length - 2);
      const fromCenter = getTileCenter(hopAnim.pathTiles[curIdx], geo);
      const toCenter = getTileCenter(hopAnim.pathTiles[curIdx + 1], geo);
      const t = Math.min(
        1,
        hopAnim.stepElapsedMs / Math.max(1, hopAnim.stepDurationMs),
      );
      const x = fromCenter.x + (toCenter.x - fromCenter.x) * t;
      const y = fromCenter.y + (toCenter.y - fromCenter.y) * t;
      const arc = reducedMotion ? 0 : Math.sin(t * Math.PI);
      const liftY = arc * geo.cellSize * 0.42;

      // Squash & stretch: stretch vertically mid-air, squash gently on landing
      let scaleX = 1;
      let scaleY = 1;
      if (!reducedMotion) {
        if (t < 0.18) {
          scaleX = 1.16;
          scaleY = 0.84;
        } else if (t > 0.84) {
          scaleX = 1.18;
          scaleY = 0.82;
        } else {
          scaleX = 0.9;
          scaleY = 1.14;
        }
      }

      drawSingleToken({
        x,
        y,
        radius: baseTokenRadius * 1.06,
        pawnId: player.pawnId,
        accentHex: player.accentHex,
        isActive: true,
        scaleX,
        scaleY,
        liftY,
      });
    }
  }

  // 3. Render Airport Flight across the board with dotted cloud path & airplane!
  if (flightAnim.active) {
    const player = players.find((p) => p.id === flightAnim.playerId);
    if (player) {
      const fromC = getTileCenter(flightAnim.fromTileIndex, geo);
      const toC = getTileCenter(flightAnim.toTileIndex, geo);
      const t = Math.min(
        1,
        flightAnim.elapsedMs / Math.max(1, flightAnim.durationMs),
      );
      const x = fromC.x + (toC.x - fromC.x) * t;
      const y = fromC.y + (toC.y - fromC.y) * t;
      const liftY = reducedMotion ? 0 : Math.sin(t * Math.PI) * geo.size * 0.16;

      // Dashed sky trajectory arc
      ctx.save();
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(fromC.x, fromC.y);
      ctx.quadraticCurveTo(
        (fromC.x + toC.x) * 0.5,
        (fromC.y + toC.y) * 0.5 - geo.size * 0.18,
        toC.x,
        toC.y,
      );
      ctx.stroke();
      ctx.restore();

      drawSingleToken({
        x,
        y,
        radius: baseTokenRadius * 1.08,
        pawnId: player.pawnId,
        accentHex: player.accentHex,
        isActive: true,
        scaleX: 1,
        scaleY: 1,
        liftY,
      });

      // Theme-matched flight craft hovering next to flying pawn
      const craftEmoji =
        snapshot.themeId === 'planet'
          ? '🚀'
          : snapshot.themeId === 'wildlife'
            ? '🦅'
            : '✈️';
      ctx.font = `${Math.max(16, Math.round(baseTokenRadius * 1.1))}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(craftEmoji, x + baseTokenRadius * 0.85, y - liftY - baseTokenRadius * 0.8);
    }
  }
}

/**
 * Renders diegetic floating coin/score/festival callouts rising above tiles.
 */
function renderFloatingScorePopups(
  ctx: CanvasRenderingContext2D,
  geo: BoardGeometry,
  snapshot: MonopolyRenderSnapshot,
): void {
  const popups = snapshot.scorePopups;
  if (!popups || popups.length === 0) return;

  for (const pop of popups) {
    const progress = Math.min(1, pop.elapsedMs / Math.max(1, pop.durationMs));
    const alpha =
      progress < 0.15
        ? progress / 0.15
        : progress > 0.72
          ? Math.max(0, (1 - progress) / 0.28)
          : 1;
    const center = getTileCenter(pop.tileIndex, geo);
    const driftY = snapshot.reducedMotion ? 8 : 8 + progress * 26;

    const fontSize = Math.max(10, Math.min(13.5, Math.round(geo.cellSize * 0.165)));
    ctx.save();
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const textW = ctx.measureText(pop.text).width;
    const badgeW = Math.min(geo.size * 0.42, textW + 16);
    const badgeH = Math.max(20, fontSize + 9);
    const bx = Math.max(
      geo.framePad + 4,
      Math.min(geo.size - geo.framePad - badgeW - 4, center.x - badgeW * 0.5),
    );
    const by = Math.max(
      geo.framePad + 4,
      center.y - geo.cellSize * 0.24 - badgeH - driftY,
    );

    ctx.globalAlpha = alpha;
    drawRoundedRect(ctx, bx, by + 2, badgeW, badgeH, badgeH * 0.5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fill();

    drawRoundedRect(ctx, bx, by, badgeW, badgeH, badgeH * 0.5);
    ctx.fillStyle = pop.accentHex;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pop.text, bx + badgeW * 0.5, by + badgeH * 0.53, badgeW - 10);
    ctx.restore();
  }
}

/**
 * Renders floating child-safe reaction bubbles (emoji + short positive label)
 * neatly above each reacting player's pawn on the 2.5D board.
 */
function renderFloatingReactions(
  ctx: CanvasRenderingContext2D,
  geo: BoardGeometry,
  snapshot: MonopolyRenderSnapshot,
): void {
  if (!snapshot.reactions || snapshot.reactions.length === 0) return;

  for (const bubble of snapshot.reactions) {
    const player = snapshot.players.find((p) => p.id === bubble.playerId);
    if (!player) continue;
    const progress = Math.min(1, bubble.elapsedMs / Math.max(1, bubble.durationMs));
    const alpha =
      progress < 0.14
        ? progress / 0.14
        : progress > 0.75
          ? Math.max(0, (1 - progress) / 0.25)
          : 1;
    const center = getTileCenter(player.tileIndex, geo);
    const driftY = snapshot.reducedMotion ? 0 : progress * 22;

    const text = `${bubble.emoji} ${bubble.label}`;
    const fontSize = Math.max(10, Math.min(13, Math.round(geo.cellSize * 0.15)));
    ctx.save();
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const textW = ctx.measureText(text).width;
    const pillW = Math.min(geo.size * 0.44, textW + 18);
    const pillH = Math.max(22, fontSize + 11);

    const bx = Math.max(
      geo.framePad + 4,
      Math.min(geo.size - geo.framePad - pillW - 4, center.x - pillW * 0.5),
    );
    const by = Math.max(
      geo.framePad + 4,
      center.y - geo.cellSize * 0.45 - pillH - driftY,
    );

    ctx.globalAlpha = alpha;
    // Crisp drop offset
    drawRoundedRect(ctx, bx, by + 2.5, pillW, pillH, pillH * 0.5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fill();

    // Warm ivory speech bubble
    drawRoundedRect(ctx, bx, by, pillW, pillH, pillH * 0.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = player.accentHex;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + pillW * 0.5, by + pillH * 0.52, pillW - 10);
    ctx.restore();
  }
}

/**
 * Main single-frame draw call for the 2.5D Monopoly Board (all 3 worlds).
 */
export function renderMonopolyBoardFrame(
  ctx: CanvasRenderingContext2D,
  cssSize: number,
  snapshot: MonopolyRenderSnapshot,
  particles: MonopolyParticlePool,
  timeSec: number,
): void {
  const geo = computeBoardGeometry(cssSize);
  const theme =
    BOARD_THEMES.find((t) => t.id === snapshot.themeId) ?? BOARD_THEMES[0];
  const tiles = getBoardTilesForTheme(snapshot.themeId);

  ctx.clearRect(0, 0, cssSize, cssSize);

  // 1. Theme-Crafted 2.5D Outer Board Bezel (Teak Wood / Cosmic Titanium / Mossy Timber)
  const outerR = Math.max(14, cssSize * 0.045);
  drawRoundedRect(ctx, 0, 4, cssSize, cssSize - 4, outerR);
  ctx.fillStyle = theme.boardFrameBottomHex;
  ctx.fill();

  drawRoundedRect(ctx, 0, 0, cssSize, cssSize - 4, outerR);
  const woodGrad = ctx.createLinearGradient(0, 0, cssSize, cssSize);
  woodGrad.addColorStop(0, theme.boardFrameInnerHex);
  woodGrad.addColorStop(0.5, theme.boardFrameOuterHex);
  woodGrad.addColorStop(1, theme.boardFrameBottomHex);
  ctx.fillStyle = woodGrad;
  ctx.fill();

  // Inner hairline trim on board frame
  drawRoundedRect(
    ctx,
    geo.framePad * 0.55,
    geo.framePad * 0.55,
    cssSize - geo.framePad * 1.1,
    cssSize - 4 - geo.framePad * 1.1,
    outerR * 0.72,
  );
  ctx.strokeStyle =
    snapshot.themeId === 'planet'
      ? 'rgba(56, 189, 248, 0.45)'
      : snapshot.themeId === 'wildlife'
        ? 'rgba(134, 239, 172, 0.4)'
        : 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Recessed board tray behind tiles
  drawRoundedRect(
    ctx,
    geo.gridOrigin - 1,
    geo.gridOrigin - 1,
    geo.gridSize + 2,
    geo.gridSize + 2,
    outerR * 0.55,
  );
  ctx.fillStyle = theme.boardTrayHex;
  ctx.fill();

  // 2. Central Plaza Backdrop (Archipelago / Cosmic Orbit / Tropical Rainforest)
  renderCentralPlazaBackdrop(
    ctx,
    geo,
    snapshot.themeId,
    timeSec,
    snapshot.reducedMotion,
  );

  // 3. Build owner accent lookup for O(1) tile border coloring
  const playerAccentById = new Map<string, string>();
  for (const p of snapshot.players) {
    playerAccentById.set(p.id, p.accentHex);
  }

  // 4. All 16 Perimeter Tiles (5x5)
  for (let i = 0; i < BOARD_TILE_COUNT; i += 1) {
    const tile = tiles[i];
    const ownership = snapshot.cities[tile.index];
    const ownerAccent =
      ownership?.ownerId ? (playerAccentById.get(ownership.ownerId) ?? null) : null;
    renderBoardTile(
      ctx,
      tile,
      geo,
      snapshot.themeId,
      ownership,
      ownerAccent,
      snapshot.spotlightTileIndex === tile.index,
      timeSec,
      snapshot.reducedMotion,
      snapshot.buildPop,
    );
  }

  // 5. Central Plaza Focal Centerpiece (3D Tumbling Dice / Gold Surprise Flip / Destination Card)
  renderPlazaCenterpiece(ctx, geo, snapshot, timeSec);

  // 6. 1-4 Mascot Pawns (2x2 sub-grid + parabolic hops + airport flight)
  renderPawns25D(ctx, geo, snapshot, timeSec);

  // 7. Pooled Celebration Particles (Homing Coins, Stars, Blue Sparks, Dust, Clouds)
  particles.render(ctx);

  // 8. Diegetic Floating Coin / Score / Festival Popups above Tiles
  renderFloatingScorePopups(ctx, geo, snapshot);

  // 9. Floating Child-Safe Reaction Bubbles above pawns (Online Match)
  renderFloatingReactions(ctx, geo, snapshot);
}
