import {
  PLAYER_HEIGHT,
  PLAYER_HALF_WIDTH,
  UPDRAFT_COLUMN_HEIGHT,
  WORLD_WIDTH,
  altitudeFromWorldY,
  worldYFromAltitude,
  type SkyClimbState,
  type SkyPickup,
  type SkyPlatform,
} from './engine';
import {
  SKY_BIOMES,
  getBiomeForAltitude,
  getMascotSpec,
  type SkyBiomeSpec,
  type SkyMascotId,
} from './skyBiomes';

interface SkyParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'puff' | 'spark' | 'ring' | 'flame';
}

interface SkyReactionBalloon {
  emoji: string;
  label: string;
  xRatio: number;
  yRatio: number;
  life: number;
  maxLife: number;
}

const PARTICLE_POOL_SIZE = 180;

export class SkyEffectsController {
  private pool: SkyParticle[];
  private cursor = 0;
  private reactions: SkyReactionBalloon[] = [];

  constructor() {
    this.pool = Array.from({length: PARTICLE_POOL_SIZE}, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 4,
      color: '#FFFFFF',
      kind: 'puff',
    }));
  }

  public clear(): void {
    for (const p of this.pool) {
      p.active = false;
    }
    this.cursor = 0;
    this.reactions = [];
  }

  public spawnReactionBalloon(emoji: string, label: string, xRatio = 0.78): void {
    if (this.reactions.length >= 6) {
      this.reactions.shift();
    }
    this.reactions.push({
      emoji,
      label,
      xRatio: Math.max(0.18, Math.min(0.86, xRatio)),
      yRatio: 0.76,
      life: 2.6,
      maxLife: 2.6,
    });
  }

  private spawn(params: Omit<SkyParticle, 'active' | 'life'>): void {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = params.x;
    p.y = params.y;
    p.vx = params.vx;
    p.vy = params.vy;
    p.life = params.maxLife;
    p.maxLife = params.maxLife;
    p.size = params.size;
    p.color = params.color;
    p.kind = params.kind;
  }

  public spawnCloudPuff(x: number, y: number, count = 6, color = '#FFFFFF'): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * i) / Math.max(1, count - 1) - Math.PI;
      const speed = 35 + Math.random() * 55;
      this.spawn({
        x: x + (Math.random() - 0.5) * 18,
        y: y - 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.4 - 12,
        maxLife: 0.35 + Math.random() * 0.2,
        size: 5 + Math.random() * 5,
        color,
        kind: 'puff',
      });
    }
  }

  public spawnSpringShockwave(x: number, y: number): void {
    this.spawn({
      x,
      y: y - 6,
      vx: 0,
      vy: 0,
      maxLife: 0.45,
      size: 16,
      color: '#FDE047',
      kind: 'ring',
    });
    this.spawnSparkBurst(x, y - 6, 10, '#FACC15');
  }

  public spawnSparkBurst(
    x: number,
    y: number,
    count = 8,
    color = '#FACC15',
  ): void {
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 65 + Math.random() * 110;
      this.spawn({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        maxLife: 0.42 + Math.random() * 0.25,
        size: 3.5 + Math.random() * 3,
        color,
        kind: 'spark',
      });
    }
  }

  public spawnJetpackFlame(x: number, y: number): void {
    const colors = ['#F43F5E', '#F59E0B', '#10B981', '#38BDF8', '#A855F7'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    this.spawn({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 4,
      vx: (Math.random() - 0.5) * 35,
      vy: 120 + Math.random() * 90,
      maxLife: 0.32 + Math.random() * 0.16,
      size: 5 + Math.random() * 4,
      color,
      kind: 'flame',
    });
  }

  public step(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') {
        p.vy += 190 * dt;
      }
    }

    for (let i = this.reactions.length - 1; i >= 0; i -= 1) {
      const r = this.reactions[i];
      r.life -= dt;
      r.yRatio -= 0.16 * dt;
      if (r.life <= 0) {
        this.reactions.splice(i, 1);
      }
    }
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      const t = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = t;
      if (p.kind === 'ring') {
        const radius = p.size + (1 - t) * 58;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 4 * t);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, radius, radius * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * t), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  public drawScreenReactions(
    ctx: CanvasRenderingContext2D,
    widthPx: number,
    heightPx: number,
  ): void {
    for (const r of this.reactions) {
      const t = Math.max(0, Math.min(1, r.life / r.maxLife));
      const alpha = t < 0.2 ? t * 5 : 1;
      const bx = widthPx * r.xRatio;
      const by = heightPx * r.yRatio;
      ctx.save();
      ctx.globalAlpha = alpha;
      // Mini balloon canopy
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.emoji, bx, by + 1);
      // Label pill below basket
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      drawRoundedRectPath(ctx, bx - 44, by + 24, 88, 20, 7);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(r.label, bx, by + 34);
      ctx.restore();
    }
  }
}

export interface SkyRenderOptions {
  reducedMotion: boolean;
  isPhoneLandscape: boolean;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  widthPx: number,
  heightPx: number,
  biome: SkyBiomeSpec,
  cameraY: number,
  simTimeSec: number,
  ultraMode: boolean,
  reducedMotion: boolean,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, heightPx);
  grad.addColorStop(0, biome.skyTopHex);
  grad.addColorStop(0.55, biome.skyMidHex);
  grad.addColorStop(1, biome.skyBottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Volumetric God-Rays (diagonal sunbeams)
  if (ultraMode) {
    ctx.save();
    const drift = reducedMotion ? 0 : Math.sin(simTimeSec * 0.45) * 28;
    ctx.globalAlpha = biome.godRayAlpha;
    for (let i = 0; i < 4; i += 1) {
      const startX = widthPx * (0.12 + i * 0.24) + drift * (i % 2 === 0 ? 1 : -0.6);
      const beamW = widthPx * 0.11;
      const g = ctx.createLinearGradient(startX, 0, startX + beamW * 1.4, heightPx);
      g.addColorStop(0, biome.godRayHex);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.lineTo(startX + beamW, 0);
      ctx.lineTo(startX + beamW * 2.4, heightPx);
      ctx.lineTo(startX + beamW * 1.1, heightPx);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Biome-specific luxury parallax scenery (Biomes 2, 3, 4, 5)
  if (biome.summitIndex === 2) {
    // Biome 2: Glowing Sunset Rainbow Arc
    ctx.save();
    ctx.globalAlpha = 0.22;
    const arcX = widthPx * 0.5;
    const arcY = heightPx * 0.72 - ((cameraY * 0.04) % 90);
    const rainbowCols = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#A855F7'];
    rainbowCols.forEach((col, idx) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(arcX, arcY, Math.min(widthPx, heightPx) * 0.48 - idx * 9, Math.PI, 0);
      ctx.stroke();
    });
    ctx.restore();
  } else if (biome.summitIndex === 3) {
    // Biome 3: Floating Crystal Palace Pillars & Spinning 3D Octahedrons
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = '#E0F2FE';
    const pillarPositions = [0.14, 0.84];
    pillarPositions.forEach((xp, idx) => {
      const px = widthPx * xp;
      const py = heightPx * (0.28 + idx * 0.16);
      ctx.fillRect(px - 14, py, 28, 120);
      ctx.fillRect(px - 22, py - 10, 44, 12);
    });
    if (ultraMode) {
      for (let c = 0; c < 3; c += 1) {
        const cx = widthPx * (0.22 + c * 0.28);
        const cy =
          heightPx * (0.22 + (c % 2) * 0.18) +
          (reducedMotion ? 0 : Math.sin(simTimeSec * 1.4 + c) * 10);
        const spin = reducedMotion ? 0.4 : simTimeSec * 1.1 + c;
        const w = 12 + Math.abs(Math.cos(spin)) * 10;
        ctx.fillStyle = '#67E8F9';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 22);
        ctx.lineTo(cx + w, cy);
        ctx.lineTo(cx, cy + 22);
        ctx.lineTo(cx - w, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (biome.summitIndex === 4) {
    // Biome 4: Layered 3D Waving Aurora Ribbons
    ctx.save();
    const waveShift = reducedMotion ? 0 : simTimeSec * 1.4;
    const auroraCols = ['rgba(52,211,153,0.28)', 'rgba(34,211,238,0.22)', 'rgba(168,85,247,0.2)'];
    auroraCols.forEach((col, bandIdx) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = ultraMode ? 28 - bandIdx * 5 : 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const baseY = heightPx * (0.2 + bandIdx * 0.11);
      for (let sx = 0; sx <= widthPx + 40; sx += 36) {
        const wy =
          baseY +
          Math.sin(sx * 0.012 + waveShift + bandIdx * 1.3) * 24 +
          Math.cos(sx * 0.007 - waveShift * 0.7) * 14;
        if (sx === 0) ctx.moveTo(sx, wy);
        else ctx.lineTo(sx, wy);
      }
      ctx.stroke();
    });
    ctx.restore();
  } else if (biome.summitIndex >= 5) {
    // Biome 5: Twinkling Starfield + Ringed Planet
    ctx.save();
    for (let s = 0; s < 22; s += 1) {
      const sx = ((s * 173) % 997) / 997 * widthPx;
      const sy = ((s * 293) % 991) / 991 * (heightPx * 0.72);
      const twinkle = reducedMotion ? 0.7 : 0.35 + 0.65 * Math.abs(Math.sin(simTimeSec * 2 + s));
      ctx.globalAlpha = twinkle * 0.8;
      ctx.fillStyle = s % 3 === 0 ? '#FEF08A' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, (s % 2) + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ringed Planet in upper right quadrant
    const px = widthPx * 0.82;
    const py = heightPx * 0.24;
    ctx.globalAlpha = 0.75;
    const pGrad = ctx.createRadialGradient(px - 8, py - 8, 4, px, py, 28);
    pGrad.addColorStop(0, '#FDE047');
    pGrad.addColorStop(1, '#7C3AED');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(px, py, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(px, py + 2, 46, 11, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Parallax Distant Clouds & Hot-Air Balloons (Biome 1 & 2)
  ctx.save();
  const cloudDrift = reducedMotion ? 0 : simTimeSec * 12;
  for (let i = 0; i < 6; i += 1) {
    const cx =
      ((widthPx * (0.1 + i * 0.19) + cloudDrift * (0.5 + (i % 3) * 0.25)) %
        (widthPx + 180)) -
      90;
    const cy =
      ((heightPx * (0.15 + ((i * 37) % 70) / 100) - cameraY * (0.12 + (i % 2) * 0.06)) %
        (heightPx + 140) +
        heightPx +
        140) %
        (heightPx + 140) -
      70;

    ctx.globalAlpha = 0.35 + (i % 3) * 0.12;
    ctx.fillStyle = biome.cloudTintHex;
    const r0 = 26 + (i % 3) * 7;
    const r1 = 20 + (i % 2) * 6;
    const r2 = 18 + (i % 2) * 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 22, cy - 5, r1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 22, cy - 3, r2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hot air balloon silhouette for Biome 1/2
  if (biome.summitIndex <= 2) {
    const bx = widthPx * 0.82;
    const by =
      heightPx * 0.28 + (reducedMotion ? 0 : Math.sin(simTimeSec * 0.8) * 10);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(bx, by, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(bx, by, 9, 17.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx - 6, by + 17);
    ctx.lineTo(bx - 4, by + 27);
    ctx.moveTo(bx + 6, by + 17);
    ctx.lineTo(bx + 4, by + 27);
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    ctx.fillRect(bx - 6, by + 27, 12, 8);
  }
  ctx.restore();
}

function drawExtrudedIsland3D(
  ctx: CanvasRenderingContext2D,
  plat: SkyPlatform,
  biome: SkyBiomeSpec,
  summitCount: number,
  unlockedSummitIndex: number,
  simTimeSec: number,
  ultraMode: boolean,
  reducedMotion: boolean,
): void {
  const halfW = plat.width * 0.5;
  const x = plat.x - halfW;
  const y = plat.y + plat.dipOffset;
  const cliffDepth = plat.isCheckpoint ? 62 : 42;

  // 1. Animated 3D Waterfall on Checkpoint & Sanctuary Islands
  if (plat.hasWaterfall && ultraMode) {
    const wfX = plat.x + halfW * 0.22;
    const wfW = plat.isCheckpoint ? 30 : 20;
    const wfLen = plat.isCheckpoint ? 150 : 95;
    const flowGrad = ctx.createLinearGradient(wfX, y + 10, wfX, y + wfLen);
    flowGrad.addColorStop(0, biome.waterfallHex);
    flowGrad.addColorStop(0.65, 'rgba(224,242,254,0.65)');
    flowGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.fillStyle = flowGrad;
    ctx.fillRect(wfX, y + 8, wfW, wfLen);

    // Shimmer streaks falling down
    const phase = reducedMotion ? 0 : (simTimeSec * 90) % 28;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let s = 0; s < 4; s += 1) {
      const sy = y + 12 + ((phase + s * 28) % (wfLen - 20));
      ctx.fillRect(wfX + 3 + (s % 3) * (wfW * 0.28), sy, 3, 14);
    }

    // Splash cloud foam at base
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(wfX + wfW * 0.5, y + wfLen - 12, wfW * 0.85, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Hanging vines / roots under island
  ctx.save();
  ctx.strokeStyle = biome.islandCliffSideHex;
  ctx.lineWidth = 2.5;
  for (let v = 0; v < 3; v += 1) {
    const vx = x + plat.width * (0.2 + v * 0.3);
    const sway = reducedMotion ? 0 : Math.sin(simTimeSec * 2 + v) * 3;
    ctx.beginPath();
    ctx.moveTo(vx, y + cliffDepth * 0.72);
    ctx.quadraticCurveTo(vx + sway, y + cliffDepth + 12, vx + sway * 1.4, y + cliffDepth + 24);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Tapered 2.5D-3D Rock Extrusion Cliff
  ctx.save();
  ctx.fillStyle = biome.islandCliffFrontHex;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 12);
  ctx.lineTo(x + plat.width - 6, y + 12);
  ctx.lineTo(x + plat.width * 0.78, y + cliffDepth);
  ctx.lineTo(plat.x, y + cliffDepth + 14);
  ctx.lineTo(x + plat.width * 0.22, y + cliffDepth);
  ctx.closePath();
  ctx.fill();

  // Darker shaded right-side bevel for 3D depth
  ctx.fillStyle = biome.islandCliffSideHex;
  ctx.beginPath();
  ctx.moveTo(plat.x + 8, y + 12);
  ctx.lineTo(x + plat.width - 6, y + 12);
  ctx.lineTo(x + plat.width * 0.78, y + cliffDepth);
  ctx.lineTo(plat.x, y + cliffDepth + 14);
  ctx.closePath();
  ctx.fill();

  // Top Grass / Marble Surface Cap
  ctx.fillStyle = biome.islandTopHex;
  drawRoundedRectPath(ctx, x, y, plat.width, 18, 9);
  ctx.fill();

  // Crisp Top Rim Highlight
  ctx.fillStyle = biome.islandRimHex;
  drawRoundedRectPath(ctx, x + 4, y + 2, plat.width - 8, 5, 3);
  ctx.fill();

  // Checkpoint Arch / Final Golden Trophy Gate on Summit Islands
  if (plat.isCheckpoint) {
    const isFinalSummit = plat.checkpointSummitIndex >= summitCount;
    const isUnlocked = plat.checkpointSummitIndex <= unlockedSummitIndex;
    const gx = plat.x - 42;
    const gy = y - 54;
    ctx.strokeStyle = isUnlocked
      ? '#4ADE80'
      : isFinalSummit
        ? '#FEF08A'
        : '#FACC15';
    ctx.lineWidth = isFinalSummit ? 8 : 6;
    ctx.beginPath();
    ctx.arc(plat.x, gy + 54, isFinalSummit ? 52 : 42, Math.PI, 0);
    ctx.stroke();

    if (isFinalSummit) {
      // Grand Golden Trophy Emblem above Final Summit Gate
      ctx.fillStyle = isUnlocked ? '#22C55E' : '#FACC15';
      ctx.beginPath();
      ctx.arc(plat.x, gy - 8, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isUnlocked ? '👑' : '🔒', plat.x, gy - 2);
      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        isUnlocked
          ? `PUNCAK TERBUKA ${plat.checkpointSummitIndex * 250}m`
          : `GERBANG PUNCAK ${plat.checkpointSummitIndex * 250}m (2 SOAL)`,
        plat.x,
        gy - 30,
      );
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isUnlocked
          ? `✓ POS ${plat.checkpointSummitIndex} TERBUKA`
          : `🔒 POS ${plat.checkpointSummitIndex} • ${plat.checkpointSummitIndex * 250}m`,
        plat.x,
        gy + 4,
      );
      ctx.fillStyle = isUnlocked ? '#4ADE80' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(gx + 42, gy + 18, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPlatform(
  ctx: CanvasRenderingContext2D,
  plat: SkyPlatform,
  summitCount: number,
  unlockedSummitIndex: number,
  simTimeSec: number,
  ultraMode: boolean,
  reducedMotion: boolean,
): void {
  const biome = SKY_BIOMES[plat.biomeIndex] ?? SKY_BIOMES[0];

  if (plat.kind === 'island_3d') {
    drawExtrudedIsland3D(
      ctx,
      plat,
      biome,
      summitCount,
      unlockedSummitIndex,
      simTimeSec,
      ultraMode,
      reducedMotion,
    );
    return;
  }

  const x = plat.x - plat.width * 0.5;
  const y = plat.y + plat.dipOffset;

  if (plat.kind === 'cloud_dip') {
    ctx.save();
    // Puffy shaded bottom
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.ellipse(plat.x, y + 14, plat.width * 0.48, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft white cotton puffs
    ctx.fillStyle = '#FFFFFF';
    const puffs = [-0.32, -0.11, 0.11, 0.32];
    puffs.forEach((off, idx) => {
      const r = idx === 1 || idx === 2 ? 19 : 15;
      ctx.beginPath();
      ctx.arc(plat.x + plat.width * off, y + 7, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    return;
  }

  if (plat.kind === 'spring_gold') {
    drawExtrudedIsland3D(
      ctx,
      {...plat, kind: 'island_3d'},
      biome,
      summitCount,
      unlockedSummitIndex,
      simTimeSec,
      false,
      reducedMotion,
    );
    // Golden mushroom trampoline pad on top
    ctx.save();
    ctx.fillStyle = '#92400E';
    ctx.fillRect(plat.x - 10, y - 10, 20, 12);
    const springGrad = ctx.createLinearGradient(0, y - 22, 0, y - 6);
    springGrad.addColorStop(0, '#FEF08A');
    springGrad.addColorStop(1, '#F59E0B');
    ctx.fillStyle = springGrad;
    ctx.beginPath();
    ctx.ellipse(plat.x, y - 13, 28, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (plat.kind === 'updraft_geyser') {
    drawExtrudedIsland3D(
      ctx,
      {...plat, kind: 'island_3d'},
      biome,
      summitCount,
      unlockedSummitIndex,
      simTimeSec,
      false,
      reducedMotion,
    );
    // Geyser Angin: Swirling 3D Vertical Wind Updraft Column!
    ctx.save();
    const colW = 76;
    const colGrad = ctx.createLinearGradient(plat.x, y, plat.x, y - UPDRAFT_COLUMN_HEIGHT);
    colGrad.addColorStop(0, 'rgba(103, 232, 249, 0.42)');
    colGrad.addColorStop(0.55, 'rgba(186, 230, 253, 0.24)');
    colGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = colGrad;
    ctx.fillRect(plat.x - colW * 0.5, y - UPDRAFT_COLUMN_HEIGHT, colW, UPDRAFT_COLUMN_HEIGHT);

    // Spiraling upward ribbons & chevrons
    const windPhase = reducedMotion ? 0 : (simTimeSec * 140) % 44;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
    ctx.lineWidth = 2.5;
    for (let r = 0; r < 4; r += 1) {
      const ry = y - 18 - ((windPhase + r * 48) % (UPDRAFT_COLUMN_HEIGHT - 24));
      const rxOff = Math.sin(ry * 0.05 + simTimeSec * 3) * 18;
      ctx.beginPath();
      ctx.moveTo(plat.x + rxOff - 12, ry + 8);
      ctx.lineTo(plat.x + rxOff, ry);
      ctx.lineTo(plat.x + rxOff + 12, ry + 8);
      ctx.stroke();
    }

    // Glowing cyan emitter ring on stone top
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(plat.x, y + 1, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Rainbow Bridge (moving platform)
  ctx.save();
  const rbGrad = ctx.createLinearGradient(x, y, x + plat.width, y);
  rbGrad.addColorStop(0, '#F43F5E');
  rbGrad.addColorStop(0.25, '#F59E0B');
  rbGrad.addColorStop(0.5, '#10B981');
  rbGrad.addColorStop(0.75, '#0EA5E9');
  rbGrad.addColorStop(1, '#A855F7');
  ctx.fillStyle = rbGrad;
  drawRoundedRectPath(ctx, x, y, plat.width, 16, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  drawRoundedRectPath(ctx, x + 6, y + 2, plat.width - 12, 4, 2);
  ctx.fill();
  ctx.restore();
}

function drawPickups(
  ctx: CanvasRenderingContext2D,
  pickups: readonly SkyPickup[],
  camTopY: number,
  camBottomY: number,
  simTimeSec: number,
  reducedMotion: boolean,
): void {
  for (const pk of pickups) {
    if (pk.collected) continue;
    if (pk.y < camTopY - 80 || pk.y > camBottomY + 80) continue;

    const bob = reducedMotion ? 0 : Math.sin(simTimeSec * 4 + pk.bobPhase) * 5;
    const py = pk.y + bob;
    ctx.save();
    if (pk.kind === 'wind_crystal') {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pk.x, py - 14);
      ctx.lineTo(pk.x + 11, py);
      ctx.lineTo(pk.x, py + 14);
      ctx.lineTo(pk.x - 11, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Gold Star
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 13 : 6;
        const a = (Math.PI * i) / 5 - Math.PI / 2;
        const sx = pk.x + Math.cos(a) * r;
        const sy = py + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLandingShadowGuide(
  ctx: CanvasRenderingContext2D,
  state: SkyClimbState,
): void {
  const p = state.player;
  // Find nearest platform directly below player's X
  let closestSurfaceY: number | null = null;
  let minDiff = Infinity;

  for (const plat of state.platforms) {
    const surfaceY = plat.y + plat.dipOffset;
    if (surfaceY < p.y - 4) continue;
    const halfW = plat.width * 0.5 + 14;
    if (Math.abs(p.x - plat.x) <= halfW) {
      const diff = surfaceY - p.y;
      if (diff < minDiff) {
        minDiff = diff;
        closestSurfaceY = surfaceY;
      }
    }
  }

  // Fallback: project onto Safety Floor if no island underneath
  const safetyY = worldYFromAltitude(state.safetyFloorAltitudeM);
  if (closestSurfaceY === null && safetyY >= p.y) {
    closestSurfaceY = safetyY;
    minDiff = safetyY - p.y;
  }

  if (closestSurfaceY === null) return;

  const proximity = Math.max(0.25, 1 - Math.min(minDiff, 360) / 360);
  const rx = 12 + proximity * 14;
  const ry = 4 + proximity * 4;

  ctx.save();
  ctx.fillStyle = `rgba(15, 23, 42, ${0.18 + proximity * 0.34})`;
  ctx.beginPath();
  ctx.ellipse(p.x, closestSurfaceY + 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft target ring glow
  ctx.strokeStyle = `rgba(250, 204, 21, ${0.35 + proximity * 0.5})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p.x, closestSurfaceY + 2, rx + 3, ry + 1.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawRivalGhost(
  ctx: CanvasRenderingContext2D,
  state: SkyClimbState,
  camTopY: number,
  camBottomY: number,
): void {
  const r = state.rival;
  if (!r || !r.active) return;
  if (r.visualY < camTopY - 60 || r.visualY > camBottomY + 80) return;

  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = r.kind === 'bot' ? '#0EA5E9' : '#A855F7';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(r.visualX, r.visualY - 22, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(r.avatarEmoji, r.visualX, r.visualY - 21);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  drawRoundedRectPath(ctx, r.visualX - 38, r.visualY - 52, 76, 16, 6);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${r.displayName.slice(0, 9)} · ${Math.round(r.altitudeM)}m`,
    r.visualX,
    r.visualY - 44,
  );
  ctx.restore();
}

function drawMascotPlayer(
  ctx: CanvasRenderingContext2D,
  state: SkyClimbState,
  mascotId: SkyMascotId,
): void {
  const p = state.player;
  const spec = getMascotSpec(mascotId);
  const wingFlap = p.grounded
    ? 0
    : Math.sin(state.simTimeSec * 18) * 0.35;
  const activeScarfHex =
    state.config.playMode === 'local_teams' && state.relayTeams[state.activeTeamIndex]
      ? state.relayTeams[state.activeTeamIndex].colorHex
      : spec.accentHex;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.facing * p.squashX, p.squashY);

  // Evolving 5-Tier Relic Wings behind character!
  const relicCount = state.relicsUnlocked;
  if (relicCount >= 4 || p.jetpackRemainingSec > 0) {
    // Radiant Aurora / Garuda Crown halo behind mascot
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = p.jetpackRemainingSec > 0 ? '#FACC15' : '#34D399';
    ctx.beginPath();
    ctx.arc(0, -PLAYER_HEIGHT * 0.55, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const wingLen = 14 + relicCount * 4.2;
  ctx.save();
  ctx.translate(-8, -PLAYER_HEIGHT * 0.55);
  ctx.rotate(-0.35 + wingFlap);
  ctx.fillStyle =
    p.jetpackRemainingSec > 0
      ? '#FACC15'
      : relicCount >= 5
        ? '#FDE047'
        : relicCount === 4
          ? '#34D399'
          : relicCount === 3
            ? '#67E8F9'
            : relicCount === 2
              ? '#F472B6'
              : spec.wingBaseHex;
  ctx.beginPath();
  ctx.ellipse(-wingLen * 0.5, 0, wingLen, 7 + Math.min(4, relicCount), -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (relicCount >= 2) {
    // Secondary upper feather blade for higher relic evolutions
    ctx.fillStyle = relicCount >= 5 ? '#F59E0B' : '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-wingLen * 0.38, -6, wingLen * 0.72, 4.5, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Body capsule
  ctx.fillStyle = spec.bodyHex;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  drawRoundedRectPath(
    ctx,
    -PLAYER_HALF_WIDTH + 3,
    -PLAYER_HEIGHT + 12,
    (PLAYER_HALF_WIDTH - 3) * 2,
    PLAYER_HEIGHT - 12,
    11,
  );
  ctx.fill();
  ctx.stroke();

  // Accent Scarf / Team Relay Belt
  ctx.fillStyle = activeScarfHex;
  ctx.fillRect(-PLAYER_HALF_WIDTH + 5, -18, (PLAYER_HALF_WIDTH - 5) * 2, 6);

  // Head + Mascot Details
  ctx.fillStyle = spec.bodyHex;
  ctx.beginPath();
  ctx.arc(0, -PLAYER_HEIGHT + 10, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (mascotId === 'astronaut') {
    // Glass visor dome
    ctx.fillStyle = '#0284C7';
    ctx.beginPath();
    ctx.ellipse(4, -PLAYER_HEIGHT + 10, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(6, -PLAYER_HEIGHT + 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (mascotId === 'fox') {
    // Pointy ears + aviator goggles
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.moveTo(-9, -PLAYER_HEIGHT + 1);
    ctx.lineTo(-4, -PLAYER_HEIGHT - 10);
    ctx.lineTo(1, -PLAYER_HEIGHT);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, -PLAYER_HEIGHT);
    ctx.lineTo(7, -PLAYER_HEIGHT - 10);
    ctx.lineTo(11, -PLAYER_HEIGHT + 1);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(5, -PLAYER_HEIGHT + 9, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Pendekar Garuda golden crest + beak
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(-5, -PLAYER_HEIGHT - 3);
    ctx.lineTo(0, -PLAYER_HEIGHT - 12);
    ctx.lineTo(6, -PLAYER_HEIGHT - 3);
    ctx.fill();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(11, -PLAYER_HEIGHT + 8);
    ctx.lineTo(19, -PLAYER_HEIGHT + 11);
    ctx.lineTo(11, -PLAYER_HEIGHT + 14);
    ctx.fill();
  }

  // Expressive eye (for fox / garuda)
  if (mascotId !== 'astronaut') {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(6, -PLAYER_HEIGHT + 9, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function renderSkyClimbFrame(
  ctx: CanvasRenderingContext2D,
  canvasWidthPx: number,
  canvasHeightPx: number,
  state: SkyClimbState,
  effects: SkyEffectsController,
  options: SkyRenderOptions,
): void {
  const playerAltM = altitudeFromWorldY(state.player.y);
  const biome = getBiomeForAltitude(playerAltM);
  const ultraMode = state.config.graphicsQuality === 'ultra';

  // 1. Sky Gradient + Volumetric God-Rays + Parallax
  drawSkyBackdrop(
    ctx,
    canvasWidthPx,
    canvasHeightPx,
    biome,
    state.cameraY,
    state.simTimeSec,
    ultraMode,
    options.reducedMotion,
  );

  // 2. Viewport-Independent Virtual World Scaling + Look-Ahead Camera (65% Top Headroom)
  const scaleX = canvasWidthPx / WORLD_WIDTH;
  const scaleY = canvasHeightPx / 540;
  const baseScale = Math.min(scaleX * 1.12, Math.max(scaleX, scaleY));
  const worldScale = options.isPhoneLandscape ? baseScale * 0.85 : baseScale;
  const lookAheadScreenY = options.isPhoneLandscape
    ? canvasHeightPx * 0.68
    : canvasHeightPx * 0.65;

  ctx.save();
  ctx.translate(canvasWidthPx * 0.5, lookAheadScreenY);
  ctx.scale(worldScale, worldScale);
  ctx.translate(-WORLD_WIDTH * 0.5, -state.cameraY);

  const halfVisHeight = canvasHeightPx / Math.max(0.2, worldScale);
  const camTopY = state.cameraY - halfVisHeight * 0.85;
  const camBottomY = state.cameraY + halfVisHeight * 0.6;

  // 3. Lantai Awan Pelangi Pengaman (Safe Floor Mist Horizon)
  const safetyY = worldYFromAltitude(state.safetyFloorAltitudeM);
  if (safetyY >= camTopY - 80 && safetyY <= camBottomY + 120) {
    ctx.save();
    const mistGrad = ctx.createLinearGradient(0, safetyY, 0, safetyY + 60);
    mistGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
    mistGrad.addColorStop(0.5, 'rgba(186,230,253,0.45)');
    mistGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(-160, safetyY + 4, WORLD_WIDTH + 320, 64);

    // Subtle glowing rainbow ribbon at safety floor
    ctx.strokeStyle = 'rgba(56,189,248,0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-120, safetyY + 5);
    ctx.lineTo(WORLD_WIDTH + 120, safetyY + 5);
    ctx.stroke();
    ctx.restore();
  }

  // 3b. Next Locked Checkpoint Sky Gate Barrier Line
  if (state.unlockedSummitIndex < state.summitCount) {
    const gateY = worldYFromAltitude((state.unlockedSummitIndex + 1) * 250);
    if (gateY >= camTopY - 80 && gateY <= camBottomY + 80) {
      ctx.save();
      ctx.setLineDash([14, 10]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-120, gateY);
      ctx.lineTo(WORLD_WIDTH + 120, gateY);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Visible Platforms
  for (const plat of state.platforms) {
    if (plat.y < camTopY - 120 || plat.y > camBottomY + 240) continue;
    drawPlatform(
      ctx,
      plat,
      state.summitCount,
      state.unlockedSummitIndex,
      state.simTimeSec,
      ultraMode,
      options.reducedMotion,
    );
  }

  // 5. Pickups
  drawPickups(
    ctx,
    state.pickups,
    camTopY,
    camBottomY,
    state.simTimeSec,
    options.reducedMotion,
  );

  // 6. Rival Climber Ghost (vs_bot / online_match)
  drawRivalGhost(ctx, state, camTopY, camBottomY);

  // 7. Landing Shadow Guide
  drawLandingShadowGuide(ctx, state);

  // 8. Pooled Particles
  effects.draw(ctx);

  // 9. Mascot Climber
  drawMascotPlayer(ctx, state, state.config.mascotId);

  ctx.restore();

  // 10. Screen-Space Child-Safe Reaction Balloons
  effects.drawScreenReactions(ctx, canvasWidthPx, canvasHeightPx);
}
