import {
  CENTRAL_ROUNDABOUT,
  CITY_OBJECT_CATALOG,
  CITY_PARKS,
  CITY_ROADS,
  HOUSE_ROOF_PALETTES,
  MINI_CAR_PALETTES,
  WORLD_SIZE,
  type CityObjectKind,
  type HoleMapTheme,
  type HoleRingSkin,
  type HoleTierLevel,
  type MudPuddleHazard,
  type WorldCityObject,
} from './cityObjects';
import {
  canHoleSwallowObject,
  type HoleBotRivalState,
  type HoleGameState,
  type HolePlayerBody,
  type SwallowingObjectAnim,
} from './engine';

export const MAX_HOLE_PARTICLES = 96;
const FRUSTUM_MARGIN_PX = 120;

export interface FloatingJoystickVisual {
  active: boolean;
  originX: number;
  originY: number;
  currentX: number;
  currentY: number;
  maxRadius: number;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  ageMs: number;
  lifeMs: number;
  color: string;
}

interface ShockwaveRing {
  active: boolean;
  x: number;
  y: number;
  startRadius: number;
  maxRadius: number;
  ageMs: number;
  lifeMs: number;
  rainbow: boolean;
  color: string;
}

export class HoleEffectsController {
  private readonly particles: PooledParticle[];
  private particleCursor = 0;
  private readonly shockwaves: ShockwaveRing[] = [];
  private groundCache: HTMLCanvasElement | null = null;
  private cachedTheme: HoleMapTheme | null = null;

  constructor() {
    this.particles = Array.from({length: MAX_HOLE_PARTICLES}, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      ageMs: 0,
      lifeMs: 420,
      color: '#38BDF8',
    }));
  }

  spawnSwallowBurst(
    x: number,
    y: number,
    tier: HoleTierLevel,
    reducedMotion: boolean,
    particleScale = 1,
  ): void {
    if (reducedMotion) return;
    const baseCount = tier >= 3 ? 10 : tier === 2 ? 7 : 4;
    const count = Math.max(2, Math.round(baseCount * particleScale));
    const palette =
      tier === 4
        ? ['#FDE047', '#F472B6', '#38BDF8', '#A78BFA']
        : tier === 3
          ? ['#FB923C', '#FDE047', '#38BDF8']
          : tier === 2
            ? ['#34D399', '#38BDF8', '#FBBF24']
            : ['#FBBF24', '#38BDF8', '#FFFFFF'];

    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_HOLE_PARTICLES;
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
      const speed = 45 + Math.random() * (65 + tier * 25);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = 3 + Math.random() * (2 + tier * 0.9);
      p.ageMs = 0;
      p.lifeMs = 340 + Math.random() * 190;
      p.color = palette[i % palette.length];
    }

    this.shockwaves.push({
      active: true,
      x,
      y,
      startRadius: 18 + tier * 8,
      maxRadius: 48 + tier * 20,
      ageMs: 0,
      lifeMs: 320,
      rainbow: false,
      color: tier >= 3 ? '#FBBF24' : '#38BDF8',
    });
    if (this.shockwaves.length > 10) {
      this.shockwaves.shift();
    }
  }

  spawnTierUpShockwave(
    x: number,
    y: number,
    holeRadius: number,
    reducedMotion: boolean,
    particleScale = 1,
  ): void {
    this.shockwaves.push({
      active: true,
      x,
      y,
      startRadius: holeRadius * 0.9,
      maxRadius: holeRadius * 3.4,
      ageMs: 0,
      lifeMs: reducedMotion ? 360 : 720,
      rainbow: true,
      color: '#FACC15',
    });

    if (reducedMotion) return;
    const rainbow = ['#EF4444', '#F59E0B', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'];
    const burstCount = Math.max(8, Math.round(24 * particleScale));
    for (let i = 0; i < burstCount; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_HOLE_PARTICLES;
      const angle = (Math.PI * 2 * i) / burstCount;
      const speed = 130 + Math.random() * 140;
      p.active = true;
      p.x = x + Math.cos(angle) * holeRadius * 0.6;
      p.y = y + Math.sin(angle) * holeRadius * 0.6;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = 5 + Math.random() * 4;
      p.ageMs = 0;
      p.lifeMs = 580 + Math.random() * 240;
      p.color = rainbow[i % rainbow.length];
    }
  }

  stepEffects(dtSec: number): void {
    const dtMs = dtSec * 1000;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.ageMs += dtMs;
      if (p.ageMs >= p.lifeMs) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vx *= Math.exp(-3.8 * dtSec);
      p.vy *= Math.exp(-3.8 * dtSec);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.ageMs += dtMs;
      if (s.ageMs >= s.lifeMs) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const p of this.particles) p.active = false;
    this.shockwaves.length = 0;
  }

  getParticles(): readonly PooledParticle[] {
    return this.particles;
  }

  getShockwaves(): readonly ShockwaveRing[] {
    return this.shockwaves;
  }

  getOrBuildGroundCanvas(theme: HoleMapTheme): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (this.groundCache && this.cachedTheme === theme) {
      return this.groundCache;
    }

    const canvas = document.createElement('canvas');
    canvas.width = WORLD_SIZE;
    canvas.height = WORLD_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (theme === 'safari_beach') {
      paintSafariBeachGround(ctx);
    } else if (theme === 'cyber_neon') {
      paintCyberNeonGround(ctx);
    } else {
      paintSunnyCityGround(ctx);
    }
    this.groundCache = canvas;
    this.cachedTheme = theme;
    return canvas;
  }
}

/**
 * Offscreen 2000x2000 Sunny City Ground Cache:
 * Warm sunlit concrete city blocks, landscaped parks, crosswalks, dashed avenues,
 * and the central roundabout plaza.
 */
function paintSunnyCityGround(ctx: CanvasRenderingContext2D): void {
  // 1. Sunlit city block base
  ctx.fillStyle = '#E7EDF3';
  ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

  // Subtle architectural tile grid on concrete blocks
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_SIZE; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_SIZE);
  }
  for (let y = 0; y <= WORLD_SIZE; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_SIZE, y);
  }
  ctx.stroke();

  // 2. Warm residential/commercial block pads inside each quadrant
  const blockBounds = [
    [40, 40, 385, 385],
    [575, 40, 345, 385],
    [1080, 40, 345, 385],
    [1575, 40, 385, 385],
    [40, 575, 385, 345],
    [1575, 575, 385, 345],
    [40, 1080, 385, 345],
    [1575, 1080, 385, 345],
    [40, 1575, 385, 385],
    [575, 1575, 345, 385],
    [1080, 1575, 345, 385],
    [1575, 1575, 385, 385],
  ];
  for (const [bx, by, bw, bh] of blockBounds) {
    drawRoundedRect(ctx, bx, by, bw, bh, 24);
    ctx.fillStyle = '#F3F6FA';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner courtyard lawn accent
    drawRoundedRect(ctx, bx + 26, by + 26, bw - 52, bh - 52, 16);
    ctx.fillStyle = '#DCFCE7';
    ctx.fill();
  }

  // 3. Central 4 Lush City Parks around the Roundabout
  for (const park of CITY_PARKS) {
    drawRoundedRect(ctx, park.x - 12, park.y - 12, park.w + 24, park.h + 24, 28);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.stroke();

    drawRoundedRect(ctx, park.x, park.y, park.w, park.h, 20);
    ctx.fillStyle = '#86EFAC';
    ctx.fill();

    // Diagonal sunny grass stripes
    ctx.save();
    drawRoundedRect(ctx, park.x, park.y, park.w, park.h, 20);
    ctx.clip();
    ctx.fillStyle = 'rgba(74, 222, 128, 0.45)';
    for (let s = -park.h; s < park.w + park.h; s += 44) {
      ctx.beginPath();
      ctx.moveTo(park.x + s, park.y);
      ctx.lineTo(park.x + s + 22, park.y);
      ctx.lineTo(park.x + s + 22 - park.h, park.y + park.h);
      ctx.lineTo(park.x + s - park.h, park.y + park.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Warm sandy park walking cross-path
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(park.x + park.w / 2 - 14, park.y + 12, 28, park.h - 24);
    ctx.fillRect(park.x + 12, park.y + park.h / 2 - 14, park.w - 24, 28);

    // Park center flowerbed circle
    ctx.beginPath();
    ctx.arc(park.x + park.w / 2, park.y + park.h / 2, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE68A';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(park.x + park.w / 2, park.y + park.h / 2, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#4ADE80';
    ctx.fill();
  }

  // 4. Sidewalk curb borders along roads
  ctx.fillStyle = '#D5DEE8';
  for (const road of CITY_ROADS) {
    const curbW = road.width + 22;
    if (road.orientation === 'v') {
      ctx.fillRect(road.center - curbW / 2, 0, curbW, WORLD_SIZE);
    } else {
      ctx.fillRect(0, road.center - curbW / 2, WORLD_SIZE, curbW);
    }
  }

  // 5. Asphalt Avenues
  ctx.fillStyle = '#3B4758';
  for (const road of CITY_ROADS) {
    if (road.orientation === 'v') {
      ctx.fillRect(road.center - road.width / 2, 0, road.width, WORLD_SIZE);
    } else {
      ctx.fillRect(0, road.center - road.width / 2, WORLD_SIZE, road.width);
    }
  }

  // 6. Dashed Yellow Center Lane Markings
  ctx.save();
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 4;
  ctx.setLineDash([24, 20]);
  for (const road of CITY_ROADS) {
    ctx.beginPath();
    if (road.orientation === 'v') {
      ctx.moveTo(road.center, 0);
      ctx.lineTo(road.center, WORLD_SIZE);
    } else {
      ctx.moveTo(0, road.center);
      ctx.lineTo(WORLD_SIZE, road.center);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 7. Crisp White Zebra Crosswalks near Intersections
  const intersections = [500, 1000, 1500];
  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  for (const ix of intersections) {
    for (const iy of intersections) {
      if (ix === 1000 && iy === 1000) continue; // Center has roundabout!
      // North & South crosswalks
      for (const dy of [-74, 62]) {
        for (let sx = -40; sx <= 32; sx += 16) {
          ctx.fillRect(ix + sx, iy + dy, 9, 14);
        }
      }
      // West & East crosswalks
      for (const dx of [-74, 62]) {
        for (let sy = -40; sy <= 32; sy += 16) {
          ctx.fillRect(ix + dx, iy + sy, 14, 9);
        }
      }
    }
  }

  // 8. Scenic Central Roundabout Plaza (Starting Spawn Area)
  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.outerRadius + 14,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#D5DEE8';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.outerRadius,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#3B4758';
  ctx.fill();

  // Roundabout dashed lane ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    (CENTRAL_ROUNDABOUT.outerRadius + CENTRAL_ROUNDABOUT.innerRadius) / 2,
    0,
    Math.PI * 2,
  );
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 16]);
  ctx.stroke();
  ctx.restore();

  // Center sunny plaza stone + lush grass circle
  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.innerRadius,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.innerRadius - 18,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#86EFAC';
  ctx.fill();

  // 9. City Perimeter Border Curb
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 20;
  ctx.strokeRect(10, 10, WORLD_SIZE - 20, WORLD_SIZE - 20);
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, WORLD_SIZE - 44, WORLD_SIZE - 44);
}

/**
 * Offscreen 2000x2000 Safari & Beach Ground Cache:
 * Warm sunlit beach sand, turquoise shallow cove edges, lush savanna oasis parks,
 * wooden boardwalk lanes, and a sunny tropical central plaza.
 */
function paintSafariBeachGround(ctx: CanvasRenderingContext2D): void {
  // 1. Warm tropical beach sand base
  ctx.fillStyle = '#FEF3C7';
  ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

  // Gentle sand ripple contours
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.10)';
  ctx.lineWidth = 3;
  for (let y = 36; y < WORLD_SIZE; y += 72) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= WORLD_SIZE; x += 200) {
      ctx.quadraticCurveTo(x + 100, y + 12, x + 200, y);
    }
    ctx.stroke();
  }

  // 2. Savanna grass & resort courtyard pads
  const blockBounds = [
    [40, 40, 385, 385],
    [575, 40, 345, 385],
    [1080, 40, 345, 385],
    [1575, 40, 385, 385],
    [40, 575, 385, 345],
    [1575, 575, 385, 345],
    [40, 1080, 385, 345],
    [1575, 1080, 385, 345],
    [40, 1575, 385, 385],
    [575, 1575, 345, 385],
    [1080, 1575, 345, 385],
    [1575, 1575, 385, 385],
  ];
  for (let i = 0; i < blockBounds.length; i++) {
    const [bx, by, bw, bh] = blockBounds[i];
    const isLagoonPad = i === 0 || i === 3 || i === 8 || i === 11;
    drawRoundedRect(ctx, bx, by, bw, bh, 32);
    ctx.fillStyle = isLagoonPad ? '#BAE6FD' : '#FDE68A';
    ctx.fill();
    ctx.strokeStyle = isLagoonPad ? '#38BDF8' : '#F59E0B';
    ctx.lineWidth = 4;
    ctx.stroke();

    drawRoundedRect(ctx, bx + 28, by + 28, bw - 56, bh - 56, 24);
    ctx.fillStyle = isLagoonPad ? '#38BDF8' : '#BEF264';
    ctx.fill();

    if (isLagoonPad) {
      // Sparkling turquoise cove waves
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3;
      for (let wy = by + 64; wy < by + bh - 56; wy += 48) {
        ctx.beginPath();
        ctx.moveTo(bx + 54, wy);
        ctx.quadraticCurveTo(bx + bw / 2, wy - 12, bx + bw - 54, wy);
        ctx.stroke();
      }
    }
  }

  // 3. Central 4 Lush Tropical Oasis Parks
  for (const park of CITY_PARKS) {
    drawRoundedRect(ctx, park.x - 10, park.y - 10, park.w + 20, park.h + 20, 30);
    ctx.fillStyle = '#FEF08A';
    ctx.fill();

    drawRoundedRect(ctx, park.x, park.y, park.w, park.h, 24);
    ctx.fillStyle = '#4ADE80';
    ctx.fill();

    // Oasis lagoon pool in center of each safari park
    ctx.beginPath();
    ctx.arc(park.x + park.w / 2, park.y + park.h / 2, 52, 0, Math.PI * 2);
    ctx.fillStyle = '#67E8F9';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(park.x + park.w / 2, park.y + park.h / 2, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#06B6D4';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(park.x + park.w / 2 - 10, park.y + park.h / 2 - 10, 14, 0.4, 2.2);
    ctx.stroke();
  }

  // 4. Sandy Safari Trail Curbs + Wooden Boardwalk Avenues
  ctx.fillStyle = '#FCD34D';
  for (const road of CITY_ROADS) {
    const curbW = road.width + 20;
    if (road.orientation === 'v') {
      ctx.fillRect(road.center - curbW / 2, 0, curbW, WORLD_SIZE);
    } else {
      ctx.fillRect(0, road.center - curbW / 2, WORLD_SIZE, curbW);
    }
  }

  ctx.fillStyle = '#D97706';
  for (const road of CITY_ROADS) {
    if (road.orientation === 'v') {
      ctx.fillRect(road.center - road.width / 2, 0, road.width, WORLD_SIZE);
    } else {
      ctx.fillRect(0, road.center - road.width / 2, WORLD_SIZE, road.width);
    }
  }

  // Boardwalk plank grain lines
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.25)';
  ctx.lineWidth = 2;
  for (const road of CITY_ROADS) {
    ctx.beginPath();
    if (road.orientation === 'v') {
      for (let y = 0; y <= WORLD_SIZE; y += 26) {
        ctx.moveTo(road.center - road.width / 2, y);
        ctx.lineTo(road.center + road.width / 2, y);
      }
    } else {
      for (let x = 0; x <= WORLD_SIZE; x += 26) {
        ctx.moveTo(x, road.center - road.width / 2);
        ctx.lineTo(x, road.center + road.width / 2);
      }
    }
    ctx.stroke();
  }

  // Bright cream safari trail center dashes
  ctx.save();
  ctx.strokeStyle = '#FEF3C7';
  ctx.lineWidth = 4;
  ctx.setLineDash([22, 20]);
  for (const road of CITY_ROADS) {
    ctx.beginPath();
    if (road.orientation === 'v') {
      ctx.moveTo(road.center, 0);
      ctx.lineTo(road.center, WORLD_SIZE);
    } else {
      ctx.moveTo(0, road.center);
      ctx.lineTo(WORLD_SIZE, road.center);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 5. Central Sun-Compass Roundabout Oasis
  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.outerRadius + 14,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#FCD34D';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.outerRadius,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#B45309';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.innerRadius,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.strokeStyle = '#14B8A6';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.innerRadius - 18,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#2DD4BF';
  ctx.fill();

  // 6. Coastal Shoreline Frame
  ctx.strokeStyle = '#06B6D4';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, WORLD_SIZE - 22, WORLD_SIZE - 22);
  ctx.strokeStyle = '#F0FDFA';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, WORLD_SIZE - 48, WORLD_SIZE - 48);
}

/**
 * Offscreen 2000x2000 Cyber Neon Ground Cache:
 * Crisp midnight tech deck, luminous cyan/magenta grid lines, futuristic holo plazas,
 * and electric energy avenues with high contrast for all 2.5D city props.
 */
function paintCyberNeonGround(ctx: CanvasRenderingContext2D): void {
  // 1. Deep midnight slate base
  ctx.fillStyle = '#0B1221';
  ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

  // Crisp cyan synth-grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_SIZE; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_SIZE);
  }
  for (let y = 0; y <= WORLD_SIZE; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_SIZE, y);
  }
  ctx.stroke();

  // 2. Tech Deck City Blocks
  const blockBounds = [
    [40, 40, 385, 385],
    [575, 40, 345, 385],
    [1080, 40, 345, 385],
    [1575, 40, 385, 385],
    [40, 575, 385, 345],
    [1575, 575, 385, 345],
    [40, 1080, 385, 345],
    [1575, 1080, 385, 345],
    [40, 1575, 385, 385],
    [575, 1575, 345, 385],
    [1080, 1575, 345, 385],
    [1575, 1575, 385, 385],
  ];
  for (let i = 0; i < blockBounds.length; i++) {
    const [bx, by, bw, bh] = blockBounds[i];
    drawRoundedRect(ctx, bx, by, bw, bh, 22);
    ctx.fillStyle = '#111C33';
    ctx.fill();
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner glowing circuit pad
    drawRoundedRect(ctx, bx + 28, by + 28, bw - 56, bh - 56, 14);
    ctx.fillStyle = '#162442';
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 3. Central 4 Cyber Holo-Parks
  for (const park of CITY_PARKS) {
    drawRoundedRect(ctx, park.x - 10, park.y - 10, park.w + 20, park.h + 20, 26);
    ctx.fillStyle = '#13203B';
    ctx.fill();
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 3;
    ctx.stroke();

    drawRoundedRect(ctx, park.x, park.y, park.w, park.h, 18);
    ctx.fillStyle = '#0F293A';
    ctx.fill();

    // Glowing holo circuit cross-lines
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(park.x + park.w / 2, park.y + 18);
    ctx.lineTo(park.x + park.w / 2, park.y + park.h - 18);
    ctx.moveTo(park.x + 18, park.y + park.h / 2);
    ctx.lineTo(park.x + park.w - 18, park.y + park.h / 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(park.x + park.w / 2, park.y + park.h / 2, 32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
    ctx.fill();
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 4. Neon Curbs + Dark Carbon Highways
  ctx.fillStyle = '#1E293B';
  for (const road of CITY_ROADS) {
    const curbW = road.width + 20;
    if (road.orientation === 'v') {
      ctx.fillRect(road.center - curbW / 2, 0, curbW, WORLD_SIZE);
    } else {
      ctx.fillRect(0, road.center - curbW / 2, WORLD_SIZE, curbW);
    }
  }

  ctx.fillStyle = '#090F1C';
  for (const road of CITY_ROADS) {
    if (road.orientation === 'v') {
      ctx.fillRect(road.center - road.width / 2, 0, road.width, WORLD_SIZE);
    } else {
      ctx.fillRect(0, road.center - road.width / 2, WORLD_SIZE, road.width);
    }
  }

  // Neon cyan highway edge rails
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
  ctx.lineWidth = 2.5;
  for (const road of CITY_ROADS) {
    ctx.beginPath();
    if (road.orientation === 'v') {
      ctx.moveTo(road.center - road.width / 2, 0);
      ctx.lineTo(road.center - road.width / 2, WORLD_SIZE);
      ctx.moveTo(road.center + road.width / 2, 0);
      ctx.lineTo(road.center + road.width / 2, WORLD_SIZE);
    } else {
      ctx.moveTo(0, road.center - road.width / 2);
      ctx.lineTo(WORLD_SIZE, road.center - road.width / 2);
      ctx.moveTo(0, road.center + road.width / 2);
      ctx.lineTo(WORLD_SIZE, road.center + road.width / 2);
    }
    ctx.stroke();
  }

  // Magenta dashed energy center lines
  ctx.save();
  ctx.strokeStyle = '#F472B6';
  ctx.lineWidth = 4;
  ctx.setLineDash([24, 18]);
  for (const road of CITY_ROADS) {
    ctx.beginPath();
    if (road.orientation === 'v') {
      ctx.moveTo(road.center, 0);
      ctx.lineTo(road.center, WORLD_SIZE);
    } else {
      ctx.moveTo(0, road.center);
      ctx.lineTo(WORLD_SIZE, road.center);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 5. Central Cyber Energy Roundabout
  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.outerRadius + 12,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#1E293B';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.outerRadius,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#090F1C';
  ctx.fill();
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.innerRadius,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#1E1B4B';
  ctx.fill();
  ctx.strokeStyle = '#E879F9';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    CENTRAL_ROUNDABOUT.x,
    CENTRAL_ROUNDABOUT.y,
    CENTRAL_ROUNDABOUT.innerRadius - 20,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#312E81';
  ctx.fill();

  // 6. Cyber Energy Perimeter Frame
  ctx.strokeStyle = '#4C1D95';
  ctx.lineWidth = 20;
  ctx.strokeRect(10, 10, WORLD_SIZE - 20, WORLD_SIZE - 20);
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, WORLD_SIZE - 44, WORLD_SIZE - 44);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Draws any of the 14 City Objects in crisp 2.5D top-down vector craft
 * (directional drop shadow + side extrusion + sunlit roof/highlights).
 */
function drawCityObject25D(
  ctx: CanvasRenderingContext2D,
  kind: CityObjectKind,
  radiusPx: number,
  rotation: number,
  variant: number,
  nowMs: number,
  swallowableGlow: boolean,
  reducedMotion: boolean,
): void {
  const spec = CITY_OBJECT_CATALOG[kind];

  // Subtle glow affordance beneath objects that can currently be swallowed!
  if (swallowableGlow) {
    const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.008);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radiusPx + 4 + pulse * 3, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 + pulse * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // Directional soft 2.5D ground shadow (sun from top-left -> shadow bottom-right)
  const shadowDx = Math.max(3, spec.heightPx * 0.24);
  const shadowDy = Math.max(4, spec.heightPx * 0.32);

  switch (kind) {
    case 'coin': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(2, 4, radiusPx * 0.9, radiusPx * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = spec.secondaryHex;
      ctx.beginPath();
      ctx.arc(0, 2, radiusPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = spec.primaryHex;
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = spec.accentHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'apple': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.arc(2.5, 4, radiusPx * 0.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = spec.secondaryHex;
      ctx.beginPath();
      ctx.arc(0, 2, radiusPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = spec.primaryHex;
      ctx.beginPath();
      ctx.arc(0, -1, radiusPx * 0.96, 0, Math.PI * 2);
      ctx.fill();

      // Gloss + green leaf
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(-radiusPx * 0.32, -radiusPx * 0.36, radiusPx * 0.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = spec.accentHex;
      ctx.beginPath();
      ctx.ellipse(4, -radiusPx * 0.78, 5.5, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cone': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(-radiusPx + 2, -radiusPx + 4, radiusPx * 2, radiusPx * 2);

      // Orange square base
      drawRoundedRect(ctx, -radiusPx * 0.9, -radiusPx * 0.9, radiusPx * 1.8, radiusPx * 1.8, 4);
      ctx.fillStyle = spec.secondaryHex;
      ctx.fill();

      // Cone rings (top-down 2.5D pyramid look)
      ctx.fillStyle = spec.primaryHex;
      ctx.beginPath();
      ctx.arc(0, -2, radiusPx * 0.76, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -3.5, radiusPx * 0.48, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = spec.primaryHex;
      ctx.beginPath();
      ctx.arc(0, -5, radiusPx * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bicycle': {
      ctx.save();
      ctx.rotate(rotation);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.fillRect(-13, -3, 28, 10);

      // Wheels
      ctx.fillStyle = '#1E293B';
      drawRoundedRect(ctx, -14, -4, 9, 5, 2);
      ctx.fill();
      drawRoundedRect(ctx, 5, -4, 9, 5, 2);
      ctx.fill();

      // Frame + handlebars
      ctx.strokeStyle = spec.primaryHex;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-10, -1.5);
      ctx.lineTo(9, -1.5);
      ctx.stroke();

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(8, 5);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'bench': {
      ctx.save();
      ctx.rotate(rotation);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      drawRoundedRect(ctx, -20 + 3, -10 + 5, 40, 20, 4);
      ctx.fill();

      // Iron armrests
      ctx.fillStyle = spec.accentHex;
      ctx.fillRect(-19, -10, 4, 20);
      ctx.fillRect(15, -10, 4, 20);

      // Wooden slats
      ctx.fillStyle = spec.secondaryHex;
      drawRoundedRect(ctx, -20, -9, 40, 18, 4);
      ctx.fill();
      ctx.fillStyle = spec.roofHex;
      ctx.fillRect(-18, -7, 36, 5);
      ctx.fillRect(-18, 1, 36, 5);
      ctx.restore();
      break;
    }

    case 'juice_kiosk': {
      const w = radiusPx * 1.75;
      const h = radiusPx * 1.45;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      drawRoundedRect(ctx, -w / 2 + shadowDx, -h / 2 + shadowDy, w, h, 8);
      ctx.fill();

      // Side extruded body
      drawRoundedRect(ctx, -w / 2, -h / 2 + 6, w, h, 8);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Striped awning roof
      drawRoundedRect(ctx, -w / 2 - 2, -h / 2 - 4, w + 4, h * 0.9, 8);
      ctx.fillStyle = spec.primaryHex;
      ctx.fill();

      // White canopy stripes
      ctx.fillStyle = '#FFF1F2';
      for (let sx = -w / 2 + 5; sx < w / 2 - 4; sx += 12) {
        ctx.fillRect(sx, -h / 2 - 3, 5, h * 0.86);
      }

      // Sunny citrus emblem on roof
      ctx.fillStyle = spec.accentHex;
      ctx.beginPath();
      ctx.arc(0, -4, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mini_car': {
      const [body, dark, roof] = MINI_CAR_PALETTES[variant % MINI_CAR_PALETTES.length];
      ctx.save();
      ctx.rotate(rotation);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      drawRoundedRect(ctx, -24 + 4, -14 + 6, 48, 28, 9);
      ctx.fill();

      // Tires
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-18, -16, 10, 4);
      ctx.fillRect(8, -16, 10, 4);
      ctx.fillRect(-18, 12, 10, 4);
      ctx.fillRect(8, 12, 10, 4);

      // Chassis
      drawRoundedRect(ctx, -24, -14, 48, 28, 9);
      ctx.fillStyle = dark;
      ctx.fill();
      drawRoundedRect(ctx, -23, -13, 46, 24, 8);
      ctx.fillStyle = body;
      ctx.fill();

      // Windshield + rear glass
      ctx.fillStyle = '#BAE6FD';
      drawRoundedRect(ctx, -12, -10, 24, 20, 5);
      ctx.fill();

      // Car roof
      ctx.fillStyle = roof;
      drawRoundedRect(ctx, -8, -8.5, 16, 17, 4);
      ctx.fill();

      // Headlights
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(21, -10, 3, 5);
      ctx.fillRect(21, 5, 3, 5);
      ctx.restore();
      break;
    }

    case 'palm_tree': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.arc(shadowDx, shadowDy, radiusPx * 0.92, 0, Math.PI * 2);
      ctx.fill();

      // Lower lush foliage layer
      ctx.fillStyle = spec.secondaryHex;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rotation;
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(a) * radiusPx * 0.48,
          Math.sin(a) * radiusPx * 0.48 + 2,
          radiusPx * 0.56,
          radiusPx * 0.34,
          a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      // Upper bright crown fronds
      ctx.fillStyle = spec.roofHex;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rotation + 0.32;
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(a) * radiusPx * 0.38,
          Math.sin(a) * radiusPx * 0.38 - 3,
          radiusPx * 0.46,
          radiusPx * 0.26,
          a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      // Coconut / trunk center
      ctx.fillStyle = spec.accentHex;
      ctx.beginPath();
      ctx.arc(0, -3, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'school_bus': {
      ctx.save();
      ctx.rotate(rotation);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      drawRoundedRect(ctx, -40 + 6, -18 + 8, 80, 36, 9);
      ctx.fill();

      // Bus lower extruded edge
      drawRoundedRect(ctx, -40, -17, 80, 36, 9);
      ctx.fillStyle = spec.secondaryHex;
      ctx.fill();

      // Bus top body
      drawRoundedRect(ctx, -40, -19, 80, 34, 9);
      ctx.fillStyle = spec.primaryHex;
      ctx.fill();

      // Windshield
      ctx.fillStyle = '#0F172A';
      drawRoundedRect(ctx, 26, -14, 10, 24, 3);
      ctx.fill();

      // Roof hatches & bright stripe
      ctx.fillStyle = '#FEF9C3';
      drawRoundedRect(ctx, -32, -13, 54, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#CA8A04';
      ctx.fillRect(-20, -8, 12, 12);
      ctx.fillRect(2, -8, 12, 12);
      ctx.restore();
      break;
    }

    case 'fire_truck': {
      ctx.save();
      ctx.rotate(rotation);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      drawRoundedRect(ctx, -42 + 6, -18 + 8, 84, 36, 8);
      ctx.fill();

      drawRoundedRect(ctx, -42, -17, 84, 36, 8);
      ctx.fillStyle = spec.secondaryHex;
      ctx.fill();

      drawRoundedRect(ctx, -42, -19, 84, 34, 8);
      ctx.fillStyle = spec.primaryHex;
      ctx.fill();

      // Cab windshield
      ctx.fillStyle = '#BAE6FD';
      drawRoundedRect(ctx, 27, -14, 11, 24, 3);
      ctx.fill();

      // White extendable ladder on roof
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(-36, -7, 56, 4);
      ctx.fillRect(-36, 1, 56, 4);
      for (let lx = -32; lx <= 16; lx += 8) {
        ctx.fillRect(lx, -7, 2.5, 12);
      }

      // Flashing siren lights
      const flash = Math.sin(nowMs * 0.015) > 0;
      ctx.fillStyle = flash ? '#38BDF8' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(21, -8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#FEF08A' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(21, 5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'house_two_story': {
      const [roofLight, roofDark] =
        HOUSE_ROOF_PALETTES[variant % HOUSE_ROOF_PALETTES.length];
      const w = radiusPx * 1.75;
      const h = radiusPx * 1.55;

      // Ground drop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      drawRoundedRect(ctx, -w / 2 + shadowDx, -h / 2 + shadowDy, w, h, 8);
      ctx.fill();

      // Extruded wall base (2.5D depth)
      drawRoundedRect(ctx, -w / 2, -h / 2 + 10, w, h, 8);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Upper story facade rim
      drawRoundedRect(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 7);
      ctx.fillStyle = spec.primaryHex;
      ctx.fill();

      // Pitched 2.5D gabled roof (two sunlit slopes)
      drawRoundedRect(ctx, -w / 2 - 3, -h / 2 - 12, w + 6, h * 0.92, 8);
      ctx.fillStyle = roofDark;
      ctx.fill();

      drawRoundedRect(ctx, -w / 2 - 3, -h / 2 - 12, w + 6, h * 0.46, 8);
      ctx.fillStyle = roofLight;
      ctx.fill();

      // Roof ridge line & chimney
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 2, -h / 2 - 12 + h * 0.46);
      ctx.lineTo(w / 2 - 2, -h / 2 - 12 + h * 0.46);
      ctx.stroke();

      ctx.fillStyle = '#78350F';
      ctx.fillRect(w * 0.18, -h / 2 - 20, 12, 12);
      break;
    }

    case 'skyscraper': {
      const w = radiusPx * 1.62;
      const h = radiusPx * 1.62;
      const lift = 22;

      // Dramatic skyscraper shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      drawRoundedRect(ctx, -w / 2 + shadowDx * 1.3, -h / 2 + shadowDy * 1.3, w, h, 10);
      ctx.fill();

      // Extruded tower walls (visible south & east facade)
      drawRoundedRect(ctx, -w / 2, -h / 2 + 6, w, h, 10);
      ctx.fillStyle = '#334155';
      ctx.fill();

      // Glass window stripes on south wall
      ctx.fillStyle = '#38BDF8';
      for (let wx = -w / 2 + 10; wx < w / 2 - 12; wx += 14) {
        ctx.fillRect(wx, h / 2 - 12, 8, 12);
      }

      // Elevated rooftop deck (shifted upward for bold 2.5D height!)
      drawRoundedRect(ctx, -w / 2, -h / 2 - lift, w, h, 10);
      ctx.fillStyle = '#64748B';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Inner rooftop courtyard & helipad "H"
      drawRoundedRect(ctx, -w / 2 + 12, -h / 2 - lift + 12, w - 24, h - 24, 6);
      ctx.fillStyle = '#475569';
      ctx.fill();

      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -lift, w * 0.24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', 0, -lift + 1);
      break;
    }

    case 'ferris_wheel': {
      const r = radiusPx * 0.92;
      const spin = reducedMotion ? 0 : nowMs * 0.00055;

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.beginPath();
      ctx.arc(shadowDx, shadowDy, r * 0.96, 0, Math.PI * 2);
      ctx.fill();

      // Support A-frame legs
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.55);
      ctx.lineTo(0, -14);
      ctx.lineTo(r * 0.45, r * 0.55);
      ctx.stroke();

      // Rotating outer wheel & cabins
      ctx.save();
      ctx.translate(0, -14);
      ctx.rotate(spin);

      ctx.strokeStyle = spec.primaryHex;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();

      const cabinColors = ['#38BDF8', '#FACC15', '#34D399', '#FB7185', '#A78BFA', '#FB923C'];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const cx = Math.cos(a) * r * 0.85;
        const cy = Math.sin(a) * r * 0.85;
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(cx, cy);
        ctx.stroke();

        ctx.fillStyle = cabinColors[i % cabinColors.length];
        ctx.beginPath();
        ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Hub
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'ufo_craft': {
      const r = radiusPx * 0.94;
      const hover = reducedMotion ? 0 : Math.sin(nowMs * 0.004) * 4;

      // Hover ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.arc(shadowDx * 1.1, shadowDy * 1.2, r * 0.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, -14 + hover);

      // Metallic saucer rim
      ctx.fillStyle = spec.secondaryHex;
      ctx.beginPath();
      ctx.arc(0, 5, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = spec.primaryHex;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting neon lights around saucer edge
      const lightSpin = reducedMotion ? 0 : nowMs * 0.002;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + lightSpin;
        ctx.fillStyle = i % 2 === 0 ? '#34D399' : '#FDE047';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Translucent glass cockpit dome
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -2, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(-r * 0.14, -r * 0.16, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
  }
}

function getSkinColors(skin: HoleRingSkin): {
  outerGlow: string;
  ringPrimary: string;
  ringAccent: string;
  vortexTint: string;
} {
  switch (skin) {
    case 'galaxy_rainbow':
      return {
        outerGlow: 'rgba(168, 85, 247, 0.48)',
        ringPrimary: '#A855F7',
        ringAccent: '#F472B6',
        vortexTint: 'rgba(232, 121, 249, 0.25)',
      };
    case 'dragon_gold':
      return {
        outerGlow: 'rgba(245, 158, 11, 0.52)',
        ringPrimary: '#EA580C',
        ringAccent: '#FEF08A',
        vortexTint: 'rgba(251, 191, 36, 0.24)',
      };
    case 'plasma_blue':
    default:
      return {
        outerGlow: 'rgba(56, 189, 248, 0.46)',
        ringPrimary: '#0EA5E9',
        ringAccent: '#67E8F9',
        vortexTint: 'rgba(56, 189, 248, 0.20)',
      };
  }
}

function drawMudPuddles(
  ctx: CanvasRenderingContext2D,
  puddles: readonly MudPuddleHazard[],
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  nowMs: number,
  reducedMotion: boolean,
): void {
  for (let i = 0; i < puddles.length; i++) {
    const p = puddles[i];
    if (
      p.x + p.radiusPx < minX ||
      p.x - p.radiusPx > maxX ||
      p.y + p.radiusPx < minY ||
      p.y - p.radiusPx > maxY
    ) {
      continue;
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    // Outer damp mud rim
    ctx.fillStyle = 'rgba(120, 53, 15, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radiusPx * 1.12, p.radiusPx * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main glossy chocolate-mud puddle
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radiusPx * 0.96, p.radiusPx * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();

    // Organic side splash blobs
    ctx.beginPath();
    ctx.arc(p.radiusPx * 0.72, -p.radiusPx * 0.34, p.radiusPx * 0.34, 0, Math.PI * 2);
    ctx.arc(-p.radiusPx * 0.68, p.radiusPx * 0.28, p.radiusPx * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // Inner lighter mud sheen & bubble
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.ellipse(-p.radiusPx * 0.14, -p.radiusPx * 0.1, p.radiusPx * 0.56, p.radiusPx * 0.36, -0.2, 0, Math.PI * 2);
    ctx.fill();

    const bubblePulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.005 + i);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.45)';
    ctx.beginPath();
    ctx.arc(-p.radiusPx * 0.28, -p.radiusPx * 0.18, 3.2 + bubblePulse * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawHoleBody(params: {
  ctx: CanvasRenderingContext2D;
  hole: HolePlayerBody;
  swallowing: readonly SwallowingObjectAnim[];
  skin: HoleRingSkin;
  nowMs: number;
  reducedMotion: boolean;
  isBot?: boolean;
  botBadgeEmoji?: string;
  botName?: string;
}): void {
  const {
    ctx,
    hole,
    swallowing,
    skin,
    nowMs,
    reducedMotion,
    isBot = false,
    botBadgeEmoji,
    botName,
  } = params;
  const pulseRadiusScale = 1 + hole.swallowPulse * 0.045;
  const visualHoleRadius = hole.radiusPx * pulseRadiusScale;

  const skinColors = isBot
    ? {
        outerGlow: 'rgba(244, 63, 94, 0.44)',
        ringPrimary: '#E11D48',
        ringAccent: '#FDA4AF',
        vortexTint: 'rgba(251, 113, 133, 0.22)',
      }
    : getSkinColors(skin);

  ctx.save();
  ctx.translate(hole.x, hole.y);

  // Mud slow splash ring around hole when slowed by a mud puddle
  if (hole.mudSlowRemainingSec > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.85)';
    ctx.lineWidth = 6;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, visualHoleRadius + 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Outer soft glowing aura
  const auraGrad = ctx.createRadialGradient(
    0,
    0,
    visualHoleRadius * 0.82,
    0,
    0,
    visualHoleRadius * 1.32,
  );
  auraGrad.addColorStop(0, skinColors.outerGlow);
  auraGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(0, 0, visualHoleRadius * 1.32, 0, Math.PI * 2);
  ctx.fill();

  // Thick Neon Rim Ring (customized per skin!)
  if (!isBot && skin === 'galaxy_rainbow') {
    const rainbowPalette = ['#EF4444', '#F59E0B', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'];
    const spin = reducedMotion ? 0 : nowMs * 0.0022;
    for (let i = 0; i < rainbowPalette.length; i++) {
      const a0 = spin + (i / rainbowPalette.length) * Math.PI * 2;
      const a1 = spin + ((i + 1.08) / rainbowPalette.length) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, visualHoleRadius + 2.5, a0, a1);
      ctx.strokeStyle = rainbowPalette[i];
      ctx.lineWidth = 7.5;
      ctx.stroke();
    }
  } else if (!isBot && skin === 'dragon_gold') {
    // Double fiery dragon gold ring + orbiting ember sparks
    ctx.beginPath();
    ctx.arc(0, 0, visualHoleRadius + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#B45309';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, visualHoleRadius + 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();

    const spin = reducedMotion ? 0 : nowMs * 0.0026;
    for (let i = 0; i < 6; i++) {
      const a = spin + (i / 6) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FB923C';
      ctx.beginPath();
      ctx.arc(
        Math.cos(a) * (visualHoleRadius + 6),
        Math.sin(a) * (visualHoleRadius + 6),
        3.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, visualHoleRadius + 4.5, 0, Math.PI * 2);
    ctx.fillStyle = skinColors.ringPrimary;
    ctx.fill();

    ctx.save();
    ctx.rotate(reducedMotion ? 0 : nowMs * 0.0018);
    ctx.beginPath();
    ctx.arc(0, 0, visualHoleRadius + 2, 0, Math.PI * 2);
    ctx.strokeStyle = skinColors.ringAccent;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([18, 14]);
    ctx.stroke();
    ctx.restore();
  }

  // Deep Pit Gradient Core
  const pitGrad = ctx.createRadialGradient(
    0,
    visualHoleRadius * 0.1,
    visualHoleRadius * 0.12,
    0,
    0,
    visualHoleRadius,
  );
  pitGrad.addColorStop(0, '#020617');
  pitGrad.addColorStop(0.72, !isBot && skin === 'galaxy_rainbow' ? '#1E1B4B' : '#0B1120');
  pitGrad.addColorStop(1, '#1E293B');
  ctx.beginPath();
  ctx.arc(0, 0, visualHoleRadius - 1, 0, Math.PI * 2);
  ctx.fillStyle = pitGrad;
  ctx.fill();

  // Inner vortex rings (plus cosmic star speckles for galaxy_rainbow!)
  ctx.strokeStyle = skinColors.vortexTint;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, visualHoleRadius * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, visualHoleRadius * 0.38, 0, Math.PI * 2);
  ctx.stroke();

  if (!isBot && skin === 'galaxy_rainbow') {
    const starSpin = reducedMotion ? 0 : nowMs * 0.0008;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    for (let i = 0; i < 6; i++) {
      const a = starSpin + i * 1.05;
      const dist = visualHoleRadius * (0.3 + (i % 3) * 0.18);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // CLIPPED SPIRAL-SINK QUEUE (`ctx.clip()`): Objects tilt, spin 45 deg, shrink to 0.15x, and vanish below the rim!
  if (swallowing.length > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, visualHoleRadius - 1.5, 0, Math.PI * 2);
    ctx.clip();

    for (let i = 0; i < swallowing.length; i++) {
      const sw = swallowing[i];
      const progress = Math.min(1, sw.elapsedMs / sw.durationMs);
      const easeIn = progress * progress;
      const relX = (sw.startX - hole.x) * (1 - easeIn);
      const relY = (sw.startY - hole.y) * (1 - easeIn) + easeIn * visualHoleRadius * 0.16;
      const scale = 1 - 0.85 * easeIn;
      const spinAngle = reducedMotion ? 0 : easeIn * (Math.PI / 4);

      ctx.save();
      ctx.translate(relX, relY);
      ctx.rotate(spinAngle);
      ctx.scale(scale, scale * (1 - easeIn * 0.25));
      ctx.globalAlpha = Math.max(0.12, 1 - easeIn * 0.82);
      drawCityObject25D(
        ctx,
        sw.kind,
        sw.radiusPx,
        sw.rotation,
        sw.variant,
        nowMs,
        false,
        reducedMotion,
      );
      ctx.restore();
    }
    ctx.restore();
  }

  // Subtle bottom inner rim bevel shadow
  ctx.beginPath();
  ctx.arc(0, 0, visualHoleRadius - 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Size badge centered inside the hole
  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.font = `800 ${Math.max(11, Math.min(20, Math.round(visualHoleRadius * 0.34)))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isBot && botBadgeEmoji ? `${botBadgeEmoji} ${Math.round(hole.sizeMeters)}m` : `${Math.round(hole.sizeMeters)}m`,
    0,
    1,
  );

  // Floating Bot Name Pill above Rival Hole for instant readability
  if (isBot && botName) {
    const labelY = -(visualHoleRadius + 18);
    ctx.font = '800 12px system-ui, sans-serif';
    const textW = ctx.measureText(botName).width + 16;
    drawRoundedRect(ctx, -textW / 2, labelY - 10, textW, 20, 10);
    ctx.fillStyle = 'rgba(190, 18, 60, 0.92)';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(botName, 0, labelY + 0.5);
  }

  ctx.restore();
}

export function getResponsiveZoomScale(
  viewportWidth: number,
  viewportHeight: number,
): number {
  const minDim = Math.min(viewportWidth, viewportHeight);
  return minDim < 440 ? Math.max(0.66, minDim / 520) : 1;
}

/**
 * Main 60fps Canvas Render Pass for Game 19 (Lubang Penyerap Raksasa!).
 */
export function renderHoleArenaFrame(params: {
  ctx: CanvasRenderingContext2D;
  viewportWidth: number;
  viewportHeight: number;
  state: HoleGameState;
  effects: HoleEffectsController;
  joystick: FloatingJoystickVisual;
  nowMs: number;
  reducedMotion: boolean;
}): void {
  const {
    ctx,
    viewportWidth,
    viewportHeight,
    state,
    effects,
    joystick,
    nowMs,
    reducedMotion,
  } = params;

  const {camera, hole} = state;
  const zoom = Math.max(
    0.42,
    camera.zoom * getResponsiveZoomScale(viewportWidth, viewportHeight),
  );

  // Subtle bump micro-shake offset (zero when reducedMotion is active)
  const shakeAmt = reducedMotion ? 0 : hole.bumpShake * 4.5;
  const shakeX = shakeAmt > 0.05 ? Math.sin(nowMs * 0.09) * shakeAmt : 0;
  const shakeY = shakeAmt > 0.05 ? Math.cos(nowMs * 0.11) * shakeAmt : 0;

  // 1. Theme-matched sky/ocean/space background outside city boundaries
  ctx.fillStyle =
    state.config.mapTheme === 'cyber_neon'
      ? '#020617'
      : state.config.mapTheme === 'safari_beach'
        ? '#0EA5E9'
        : '#93C5FD';
  ctx.fillRect(0, 0, viewportWidth, viewportHeight);

  // 2. Enter Camera World Transform
  ctx.save();
  ctx.translate(viewportWidth / 2 + shakeX, viewportHeight / 2 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);

  // 2.5 Compute Visible World Frustum Bounds (+120px margin) for both Ground Blit & Object Culling
  const halfViewW = viewportWidth / (2 * zoom) + FRUSTUM_MARGIN_PX;
  const halfViewH = viewportHeight / (2 * zoom) + FRUSTUM_MARGIN_PX;
  const minX = camera.x - halfViewW;
  const maxX = camera.x + halfViewW;
  const minY = camera.y - halfViewH;
  const maxY = camera.y + halfViewH;

  // 3. Blit ONLY the Visible Slice of the Offscreen Cached Ground Map (massive GPU/CPU bandwidth savings!)
  const groundCanvas = effects.getOrBuildGroundCanvas(state.config.mapTheme);
  if (groundCanvas) {
    const sx = Math.max(0, Math.floor(minX));
    const sy = Math.max(0, Math.floor(minY));
    const sw = Math.min(WORLD_SIZE - sx, Math.ceil(maxX - sx));
    const sh = Math.min(WORLD_SIZE - sy, Math.ceil(maxY - sy));
    if (sw > 0 && sh > 0) {
      ctx.drawImage(groundCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
    }
  } else {
    ctx.fillStyle = '#E7EDF3';
    ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
  }

  // 3.5 Optional Playful Mud Puddle Hazards (on ground surface)
  if (state.mudPuddles.length > 0) {
    drawMudPuddles(
      ctx,
      state.mudPuddles,
      minX,
      maxX,
      minY,
      maxY,
      nowMs,
      reducedMotion,
    );
  }

  // 4. Tap-to-Glide Waypoint Marker & Dotted Path
  if (hole.waypoint) {
    const wp = hole.waypoint;
    ctx.save();
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(hole.x, hole.y);
    ctx.lineTo(wp.x, wp.y);
    ctx.stroke();
    ctx.restore();

    const pulse = reducedMotion ? 0.5 : (nowMs % 900) / 900;
    ctx.save();
    ctx.strokeStyle = `rgba(14, 165, 233, ${1 - pulse * 0.65})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(wp.x, wp.y, 14 + pulse * 18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.arc(wp.x, wp.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Golden Magnet Orbit Aura + Attraction Rays (when earned from accurate answers!)
  const pulseRadiusScale = 1 + hole.swallowPulse * 0.045;
  const visualHoleRadius = hole.radiusPx * pulseRadiusScale;

  if (hole.magnetRemainingSec > 0) {
    const magnetR = hole.radiusPx * 2.4;
    const magnetRSq = magnetR * magnetR;
    ctx.save();
    ctx.translate(hole.x, hole.y);
    ctx.rotate(reducedMotion ? 0 : nowMs * 0.0024);
    ctx.beginPath();
    ctx.arc(0, 0, magnetR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.09)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([16, 12]);
    ctx.stroke();

    // 4 Orbiting Golden Spark Nodes
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * magnetR, Math.sin(a) * magnetR, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtle Golden Attraction Rays pulling eligible objects within 2.4x radius
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 7]);
    let raysDrawn = 0;
    for (let i = 0; i < state.worldObjects.length && raysDrawn < 8; i++) {
      const obj = state.worldObjects[i];
      if (!canHoleSwallowObject(hole, obj)) continue;
      const dx = obj.x - hole.x;
      const dy = obj.y - hole.y;
      const dSq = dx * dx + dy * dy;
      if (dSq > 16 && dSq < magnetRSq) {
        ctx.beginPath();
        ctx.moveTo(hole.x, hole.y);
        ctx.lineTo(obj.x, obj.y);
        ctx.stroke();
        raysDrawn++;
      }
    }
    ctx.restore();
  }

  // 6. Shockwave Rings (Swallow ripple + Tier-Up rainbow blast)
  for (const sw of effects.getShockwaves()) {
    const t = Math.min(1, sw.ageMs / sw.lifeMs);
    const r = sw.startRadius + (sw.maxRadius - sw.startRadius) * (1 - Math.pow(1 - t, 2));
    const alpha = Math.max(0, 1 - t);
    ctx.save();
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = sw.rainbow
      ? `hsla(${(t * 320 + 35) % 360}, 95%, 58%, ${alpha})`
      : sw.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = sw.rainbow ? 8 * (1 - t * 0.5) : 4 * (1 - t * 0.4);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Render Bot Rival Hole (in vs_bot mode) & Player Hole with ctx.clip() Spiral-Sink!
  const bot: HoleBotRivalState | null = state.bot;
  if (bot) {
    drawHoleBody({
      ctx,
      hole: bot.hole,
      swallowing: bot.swallowing,
      skin: 'plasma_blue',
      nowMs,
      reducedMotion,
      isBot: true,
      botBadgeEmoji: bot.profile.avatarEmoji,
      botName: bot.profile.displayName,
    });
  }

  drawHoleBody({
    ctx,
    hole,
    swallowing: state.swallowing,
    skin: state.config.holeSkin,
    nowMs,
    reducedMotion,
    isBot: false,
  });

  // 8. Viewport Frustum Culling (+120px margin) & Painter's Y-Sort for World Objects
  const visibleObjects: WorldCityObject[] = [];
  for (let i = 0; i < state.worldObjects.length; i++) {
    const obj = state.worldObjects[i];
    if (
      obj.x + obj.radiusPx >= minX &&
      obj.x - obj.radiusPx <= maxX &&
      obj.y + obj.radiusPx >= minY &&
      obj.y - obj.radiusPx <= maxY
    ) {
      visibleObjects.push(obj);
    }
  }
  visibleObjects.sort((a, b) => a.y - b.y);

  const glowRangeSq = Math.pow(Math.max(150, hole.radiusPx * 3.8), 2);
  for (let i = 0; i < visibleObjects.length; i++) {
    const obj = visibleObjects[i];
    const swallowable = canHoleSwallowObject(hole, obj);
    const dx = obj.x - hole.x;
    const dy = obj.y - hole.y;
    const nearHole = dx * dx + dy * dy <= glowRangeSq;

    ctx.save();
    ctx.translate(obj.x, obj.y);
    drawCityObject25D(
      ctx,
      obj.kind,
      obj.radiusPx,
      obj.rotation,
      obj.variant,
      nowMs,
      swallowable && nearHole,
      reducedMotion,
    );
    ctx.restore();
  }

  // 9. Pooled Sparkle Particles
  const particles = effects.getParticles();
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;
    const alpha = Math.max(0, 1 - p.ageMs / p.lifeMs);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. Nearest-Swallowable Cluster Compass Arrow around Hole (when local area is cleared)
  if (state.compassHint.visible) {
    const orbitR = visualHoleRadius + 24;
    const angle = state.compassHint.angleRad;
    ctx.save();
    ctx.translate(
      hole.x + Math.cos(angle) * orbitR,
      hole.y + Math.sin(angle) * orbitR,
    );
    ctx.rotate(angle);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 11. Floating Score Popups (+10 / +30 / +80 / +200)
  for (let i = 0; i < state.scorePopups.length; i++) {
    const pop = state.scorePopups[i];
    const alpha = Math.max(0, 1 - pop.ageMs / pop.durationMs);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${pop.tier >= 3 ? 20 : 15}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.isBot
      ? '#FDA4AF'
      : pop.tier === 4
        ? '#F472B6'
        : pop.tier === 3
          ? '#FACC15'
          : pop.tier === 2
            ? '#34D399'
            : '#FFFFFF';
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  ctx.restore(); // Exit Camera World Transform

  // 12. Screen-space Floating Virtual Joystick Overlay (touch drag anywhere without covering hole!)
  if (joystick.active) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(joystick.originX, joystick.originY, joystick.maxRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(joystick.currentX, joystick.currentY, 22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.82)';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Converts a screen-space pointer coordinate (CSS px inside canvas) into 2000x2000 world coords.
 */
export function screenToWorldPoint(params: {
  screenX: number;
  screenY: number;
  viewportWidth: number;
  viewportHeight: number;
  cameraX: number;
  cameraY: number;
  cameraZoom: number;
}): {x: number; y: number} {
  const safeZoom = Math.max(
    0.42,
    params.cameraZoom *
      getResponsiveZoomScale(params.viewportWidth, params.viewportHeight),
  );
  return {
    x: (params.screenX - params.viewportWidth / 2) / safeZoom + params.cameraX,
    y: (params.screenY - params.viewportHeight / 2) / safeZoom + params.cameraY,
  };
}
