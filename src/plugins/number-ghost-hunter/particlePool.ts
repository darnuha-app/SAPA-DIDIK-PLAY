/**
 * Zero-GC Pre-Allocated Particle Ring Buffer & Floating Score Popups (Spec TEMUAN-05).
 * Strictly enforces <= 120 active particles at all times so 4-lane IFP/Chromebook
 * sessions maintain steady 60fps with zero per-frame allocations.
 */

export const MAX_ACTIVE_PARTICLES = 120;
export const MAX_FLOATING_POPUPS = 16;

export type ParticleKind =
  | 'firefly'
  | 'seal_spark'
  | 'armor_shard'
  | 'mist_wisp'
  | 'beacon_mote';

export interface PooledParticle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  maxAge: number;
  alpha: number;
  color: string;
  phase: number;
}

export interface FloatingScorePopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext: string;
  color: string;
  age: number;
  maxAge: number;
}

export class GhostHunterParticlePool {
  public readonly particles: PooledParticle[];
  public readonly popups: FloatingScorePopup[];
  private writeCursor = 0;
  private popupCursor = 0;
  private _activeCount = 0;

  constructor(capacity = MAX_ACTIVE_PARTICLES) {
    const safeCap = Math.min(Math.max(1, capacity), MAX_ACTIVE_PARTICLES);
    this.particles = Array.from({length: safeCap}, () => ({
      active: false,
      kind: 'firefly',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      age: 0,
      maxAge: 1,
      alpha: 0,
      color: '#FEF08A',
      phase: 0,
    }));

    this.popups = Array.from({length: MAX_FLOATING_POPUPS}, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -36,
      text: '',
      subtext: '',
      color: '#FEF08A',
      age: 0,
      maxAge: 0.9,
    }));
  }

  public get capacity(): number {
    return this.particles.length;
  }

  public get activeCount(): number {
    return this._activeCount;
  }

  public clear(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < this.popups.length; i++) {
      this.popups[i].active = false;
    }
    this._activeCount = 0;
    this.writeCursor = 0;
    this.popupCursor = 0;
  }

  public spawn(opts: {
    kind: ParticleKind;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    maxAge: number;
    color: string;
    phase?: number;
  }): void {
    const slot = this.particles[this.writeCursor];
    this.writeCursor = (this.writeCursor + 1) % this.particles.length;
    if (!slot.active) {
      this._activeCount += 1;
    }
    slot.active = true;
    slot.kind = opts.kind;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.size = opts.size;
    slot.age = 0;
    slot.maxAge = Math.max(0.05, opts.maxAge);
    slot.alpha = 1;
    slot.color = opts.color;
    slot.phase = opts.phase ?? 0;
  }

  public spawnSealBurst(
    x: number,
    y: number,
    accentHex = '#FEF08A',
    count = 20,
  ): void {
    const clampedCount = Math.min(28, Math.max(4, count));
    for (let i = 0; i < clampedCount; i++) {
      const angle = (Math.PI * 2 * i) / clampedCount + (i % 3) * 0.12;
      const speed = 65 + (i % 5) * 32;
      this.spawn({
        kind: 'seal_spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 24,
        size: 2.5 + (i % 3) * 1.4,
        maxAge: 0.48 + (i % 4) * 0.11,
        color: i % 2 === 0 ? accentHex : '#38BDF8',
        phase: i * 0.7,
      });
    }
  }

  public spawnArmorCrackBurst(x: number, y: number): void {
    for (let i = 0; i < 14; i++) {
      const angle = (Math.PI * 2 * i) / 14;
      const speed = 55 + (i % 4) * 28;
      this.spawn({
        kind: 'armor_shard',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 3 + (i % 3) * 1.3,
        maxAge: 0.42 + (i % 3) * 0.08,
        color: i % 2 === 0 ? '#A3E635' : '#FBBF24',
        phase: i,
      });
    }
  }

  public spawnBeaconWave(width: number, height: number): void {
    for (let i = 0; i < 18; i++) {
      this.spawn({
        kind: 'beacon_mote',
        x: ((i + 0.5) / 18) * width,
        y: height * (0.65 + (i % 3) * 0.1),
        vx: (i % 2 === 0 ? 1 : -1) * 14,
        vy: -(52 + (i % 4) * 18),
        size: 3 + (i % 3) * 1.2,
        maxAge: 1.2 + (i % 3) * 0.25,
        color: i % 3 === 0 ? '#FFFBEB' : '#FDE047',
        phase: i * 0.6,
      });
    }
  }

  public spawnPopup(opts: {
    x: number;
    y: number;
    text: string;
    subtext?: string;
    color?: string;
  }): void {
    const slot = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % this.popups.length;
    slot.active = true;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vy = -44;
    slot.text = opts.text;
    slot.subtext = opts.subtext ?? '';
    slot.color = opts.color ?? '#FEF08A';
    slot.age = 0;
    slot.maxAge = 0.92;
  }

  public ensureAmbientFireflies(
    width: number,
    height: number,
    targetFireflies: number,
    seedTick: number,
  ): void {
    let fireflyCount = 0;
    for (let i = 0; i < this.particles.length; i++) {
      if (this.particles[i].active && this.particles[i].kind === 'firefly') {
        fireflyCount += 1;
      }
    }
    const maxHeadroom = Math.max(0, this.particles.length - this._activeCount);
    const toSpawn = Math.min(targetFireflies - fireflyCount, maxHeadroom, 3);
    for (let i = 0; i < toSpawn; i++) {
      const h = Math.sin((seedTick + i + 1) * 12.9898) * 43758.5453;
      const frac = h - Math.floor(h);
      const h2 = Math.sin((seedTick + i + 7) * 78.233) * 23421.631;
      const frac2 = h2 - Math.floor(h2);
      this.spawn({
        kind: 'firefly',
        x: frac * width,
        y: height * (0.18 + frac2 * 0.68),
        vx: (frac - 0.5) * 16,
        vy: -(6 + frac2 * 10),
        size: 1.8 + frac * 1.8,
        maxAge: 2.8 + frac2 * 2.4,
        color: frac > 0.35 ? '#FEF08A' : '#5EEAD4',
        phase: frac * Math.PI * 2,
      });
    }
  }

  public update(dtSec: number): void {
    const dt = Math.min(Math.max(dtSec, 0), 0.05);
    let active = 0;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }

      const lifeRatio = p.age / p.maxAge;
      if (p.kind === 'firefly') {
        p.x += (p.vx + Math.sin(p.age * 2.6 + p.phase) * 12) * dt;
        p.y += p.vy * dt;
        // Gentle pulse fade-in and fade-out
        p.alpha =
          Math.sin(lifeRatio * Math.PI) *
          (0.55 + 0.45 * Math.sin(p.age * 5.2 + p.phase));
      } else if (p.kind === 'seal_spark' || p.kind === 'armor_shard') {
        p.vx *= 0.94;
        p.vy += (p.kind === 'armor_shard' ? 160 : 48) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha = Math.max(0, 1 - lifeRatio * lifeRatio);
      } else if (p.kind === 'beacon_mote') {
        p.x += Math.sin(p.age * 3.1 + p.phase) * 18 * dt;
        p.y += p.vy * dt;
        p.alpha = Math.sin(lifeRatio * Math.PI) * 0.9;
      } else {
        // mist_wisp
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha = Math.sin(lifeRatio * Math.PI) * 0.32;
      }
      active += 1;
    }

    this._activeCount = active;

    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.age += dt;
      if (pop.age >= pop.maxAge) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
    }
  }
}
