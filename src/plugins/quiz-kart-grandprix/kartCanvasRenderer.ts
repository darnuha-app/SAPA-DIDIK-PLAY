import {
  BIOMES,
  KARTS,
  MAX_RENDER_DPR,
  NITRO_REWARDS,
  TEAM_COLORS,
  VIRTUAL_CANVAS_HEIGHT,
  VIRTUAL_CANVAS_WIDTH,
} from './constants';
import type {GrandPrixAssetStore} from './assetLoader';
import {getActingRacer} from './engine';
import type {
  GrandPrixAssetKey,
  GrandPrixRaceState,
  NitroTier,
  RacerState,
} from './types';

export interface ProjectedPoint {
  readonly screenX: number;
  readonly screenY: number;
  readonly scale: number;
  readonly roadHalfWidth: number;
}

export interface CanvasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
}

export interface FloatingCanvasCallout {
  text: string;
  color: string;
  bgColor: string;
  yOffset: number;
  life: number;
  maxLife: number;
}

export interface KartRendererVisualState {
  elapsedSec: number;
  roadScrollZ: number;
  skyParallaxX: number;
  visualLane: number;
  currentCurve: number;
  cameraShake: number;
  fovBoost: number;
  squashX: number;
  squashY: number;
  particles: CanvasParticle[];
  callout: FloatingCanvasCallout | null;
  lastOutcomeSector: number;
  finishFireworkTimer: number;
}

export function createKartRendererVisualState(): KartRendererVisualState {
  return {
    elapsedSec: 0,
    roadScrollZ: 0,
    skyParallaxX: 0,
    visualLane: 0,
    currentCurve: 0,
    cameraShake: 0,
    fovBoost: 0,
    squashX: 1,
    squashY: 1,
    particles: [],
    callout: null,
    lastOutcomeSector: -1,
    finishFireworkTimer: 0,
  };
}

/**
 * Standard Pseudo-3D perspective projection matching the asset integration catalog.
 * `depth01` ranges from 0.02 (horizon far) to 1.0 (player camera plane).
 */
export function projectPseudo3DPoint(params: {
  readonly depth01: number;
  readonly laneOffset: number;
  readonly curveOffset: number;
  readonly width?: number;
  readonly height?: number;
  readonly horizonRatio?: number;
}): ProjectedPoint {
  const width = params.width ?? VIRTUAL_CANVAS_WIDTH;
  const height = params.height ?? VIRTUAL_CANVAS_HEIGHT;
  const horizonY = height * (params.horizonRatio ?? 0.43);
  const clampedDepth = Math.max(0.02, Math.min(1.15, params.depth01));
  const persp = Math.pow(clampedDepth, 1.55);

  const screenY = horizonY + (height - horizonY) * persp;
  const roadHalfWidth = width * (0.045 + 0.44 * persp);
  const curveShift = params.curveOffset * (1 - persp) * (1 - persp) * width * 0.28;
  const centerX = width * 0.5 + curveShift;
  const screenX = centerX + params.laneOffset * (roadHalfWidth * 0.62);

  return {
    screenX,
    screenY,
    scale: Math.max(0.08, persp),
    roadHalfWidth,
  };
}

export function spawnCanvasBurst(
  visual: KartRendererVisualState,
  x: number,
  y: number,
  colors: readonly string[],
  count: number,
  reducedMotion: boolean,
): void {
  if (reducedMotion) return;
  const capped = Math.min(count, 24);
  for (let i = 0; i < capped; i += 1) {
    const angle = (Math.PI * 2 * i) / capped + Math.random() * 0.35;
    const speed = 110 + Math.random() * 240;
    visual.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.55 + Math.random() * 0.4,
      maxLife: 0.95,
      radius: 4 + Math.random() * 5,
      color: colors[i % colors.length],
    });
  }
  if (visual.particles.length > 90) {
    visual.particles.splice(0, visual.particles.length - 90);
  }
}

export function triggerRendererCallout(
  visual: KartRendererVisualState,
  text: string,
  color: string,
  bgColor: string,
): void {
  visual.callout = {
    text,
    color,
    bgColor,
    yOffset: 0,
    life: 1.55,
    maxLife: 1.55,
  };
}

function resolveVisualSpeed(
  state: GrandPrixRaceState,
  actingRacer: RacerState,
): number {
  if (state.phase === 'paused' || state.phase === 'countdown') return 0;
  if (state.phase === 'question' || state.phase === 'waiting_opponent') {
    // Calm 15% cruising so kids read questions without motion sickness
    return 0.32;
  }
  if (state.phase === 'finished') {
    return 0.45;
  }
  // Sprint Nitro speed scales with Nitro tier
  const tier: NitroTier = actingRacer.lastNitroTier ?? 'cruise';
  const base =
    tier === 'super_nitro'
      ? 3.1
      : tier === 'turbo'
        ? 2.45
        : tier === 'cruise'
          ? 1.95
          : 1.05;
  return actingRacer.slipTimerSec > 0 ? base * 0.58 : base;
}

export function stepKartRendererVisuals(
  visual: KartRendererVisualState,
  state: GrandPrixRaceState,
  dtSec: number,
  reducedMotion: boolean,
): void {
  if (state.phase === 'paused') return;

  const acting = getActingRacer(state);
  const biome = BIOMES[state.config.biomeId] ?? BIOMES.beach;
  const speed = resolveVisualSpeed(state, acting);

  visual.elapsedSec += dtSec;
  visual.roadScrollZ += speed * dtSec * 3.8;

  // Smooth S-curve generator (flattened cleanly when reducedMotion is active)
  const targetCurve = reducedMotion
    ? 0
    : Math.sin(visual.roadScrollZ * 0.14) * 0.72 * biome.curveIntensity +
      Math.cos(visual.roadScrollZ * 0.07) * 0.28 * biome.curveIntensity;
  visual.currentCurve += (targetCurve - visual.currentCurve) * Math.min(1, dtSec * 3.5);

  // Seamless horizontal sky parallax opposite road curve
  visual.skyParallaxX -= visual.currentCurve * speed * dtSec * 48;

  // Smooth 3-lane steering interpolation
  visual.visualLane += (acting.lane - visual.visualLane) * Math.min(1, dtSec * 12);

  // Trigger outcome juice once per sector transition into sprint
  if (
    state.phase === 'sprint' &&
    state.lastOutcome &&
    state.lastOutcome.sectorIndex !== visual.lastOutcomeSector
  ) {
    visual.lastOutcomeSector = state.lastOutcome.sectorIndex;
    const tier = state.lastOutcome.nitroTier;
    const reward = NITRO_REWARDS[tier];

    if (tier === 'super_nitro') {
      visual.squashX = 0.88;
      visual.squashY = 1.14;
      visual.fovBoost = reducedMotion ? 0 : 1;
      visual.cameraShake = reducedMotion ? 0 : 7;
      const banner = state.lastOutcome.didOvertake
        ? 'SUPER NITRO! MENYALIP!'
        : 'SUPER NITRO! +200m';
      triggerRendererCallout(visual, banner, '#FEF08A', '#0E7490');
      spawnCanvasBurst(
        visual,
        VIRTUAL_CANVAS_WIDTH * 0.5,
        VIRTUAL_CANVAS_HEIGHT * 0.78,
        ['#38BDF8', '#FEF08A', '#FFFFFF'],
        16,
        reducedMotion,
      );
    } else if (tier === 'turbo') {
      visual.squashX = 0.92;
      visual.squashY = 1.09;
      visual.fovBoost = reducedMotion ? 0 : 0.6;
      const banner = state.lastOutcome.didOvertake
        ? 'TURBO! MENYALIP!'
        : reward.label;
      triggerRendererCallout(visual, banner, '#FFFFFF', '#EA580C');
    } else if (tier === 'slip') {
      visual.squashX = 1.12;
      visual.squashY = 0.9;
      visual.cameraShake = reducedMotion ? 0 : 5;
      triggerRendererCallout(visual, reward.label, '#FEF3C7', '#B45309');
    } else {
      triggerRendererCallout(visual, reward.label, '#FFFFFF', '#15803D');
    }
  }

  // Spring back squash & stretch + FOV + camera shake
  visual.squashX += (1 - visual.squashX) * Math.min(1, dtSec * 8);
  visual.squashY += (1 - visual.squashY) * Math.min(1, dtSec * 8);
  visual.fovBoost = Math.max(0, visual.fovBoost - dtSec * 0.55);
  visual.cameraShake = Math.max(0, visual.cameraShake - dtSec * 18);

  // Exhaust smoke / flame particles
  if (!reducedMotion && speed > 0.2 && Math.random() < (speed > 1.8 ? 0.85 : 0.25)) {
    const kartScreenX =
      VIRTUAL_CANVAS_WIDTH * 0.5 + visual.visualLane * (VIRTUAL_CANVAS_WIDTH * 0.24);
    const isSuper = acting.lastNitroTier === 'super_nitro' && state.phase === 'sprint';
    const isTurbo = acting.lastNitroTier === 'turbo' && state.phase === 'sprint';
    const particleColor = isSuper
      ? '#38BDF8'
      : isTurbo
        ? '#FB923C'
        : 'rgba(241, 245, 249, 0.78)';
    visual.particles.push({
      x: kartScreenX + (Math.random() - 0.5) * 34,
      y: VIRTUAL_CANVAS_HEIGHT * 0.87,
      vx: (Math.random() - 0.5) * 45 - visual.currentCurve * 40,
      vy: 60 + Math.random() * 80,
      life: 0.35 + Math.random() * 0.22,
      maxLife: 0.55,
      radius: isSuper || isTurbo ? 7 + Math.random() * 5 : 5 + Math.random() * 4,
      color: particleColor,
    });
  }

  // Celebratory finish fireworks
  if (state.phase === 'finished' && !reducedMotion) {
    visual.finishFireworkTimer -= dtSec;
    if (visual.finishFireworkTimer <= 0) {
      visual.finishFireworkTimer = 0.65;
      spawnCanvasBurst(
        visual,
        VIRTUAL_CANVAS_WIDTH * (0.2 + Math.random() * 0.6),
        VIRTUAL_CANVAS_HEIGHT * (0.14 + Math.random() * 0.2),
        ['#FACC15', '#38BDF8', '#F472B6', '#4ADE80', '#FFFFFF'],
        18,
        false,
      );
    }
  }

  // Advance particles
  for (let i = visual.particles.length - 1; i >= 0; i -= 1) {
    const p = visual.particles[i];
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    p.life -= dtSec;
    if (p.life <= 0) {
      visual.particles.splice(i, 1);
    }
  }

  // Advance floating callout
  if (visual.callout) {
    visual.callout.life -= dtSec;
    visual.callout.yOffset -= dtSec * 28;
    if (visual.callout.life <= 0) {
      visual.callout = null;
    }
  }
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
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSpriteOrFallback(params: {
  ctx: CanvasRenderingContext2D;
  assets: GrandPrixAssetStore;
  key: GrandPrixAssetKey;
  x: number;
  y: number;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  flipX?: boolean;
  scaleX?: number;
  rotationRad?: number;
  fallbackColor?: string;
}): void {
  const {
    ctx,
    assets,
    key,
    x,
    y,
    width,
    height,
    anchorX,
    anchorY,
    flipX = false,
    scaleX = 1,
    rotationRad = 0,
    fallbackColor = '#38BDF8',
  } = params;
  const img = assets.getImage(key);

  ctx.save();
  ctx.translate(x, y);
  if (rotationRad !== 0) {
    ctx.rotate(rotationRad);
  }
  const finalScaleX = (flipX ? -1 : 1) * scaleX;
  if (finalScaleX !== 1) {
    ctx.scale(finalScaleX, 1);
  }

  const drawX = -width * anchorX;
  const drawY = -height * anchorY;

  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, drawX, drawY, width, height);
  } else {
    // Clean geometric fallback only while image loads or if missing
    ctx.fillStyle = fallbackColor;
    drawRoundedRect(ctx, drawX, drawY, width, height, Math.min(14, width * 0.2));
    ctx.fill();
  }
  ctx.restore();
}

function drawGroundEllipseShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.28,
): void {
  ctx.save();
  ctx.fillStyle = `rgba(15, 23, 42, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(4, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Renders one full 60fps Pseudo-3D Grand Prix frame into the given canvas.
 * Enforces zero `shadowBlur`, DPR <= 2, Painter's Algorithm Z-order, and all 42 `.webp` assets.
 */
export function renderGrandPrixCanvasFrame(params: {
  readonly canvas: HTMLCanvasElement;
  readonly state: GrandPrixRaceState;
  readonly visual: KartRendererVisualState;
  readonly assets: GrandPrixAssetStore;
  readonly reducedMotion: boolean;
}): void {
  const {canvas, state, visual, assets, reducedMotion} = params;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(320, Math.round(rect.width || VIRTUAL_CANVAS_WIDTH));
  const cssH = Math.max(180, Math.round(rect.height || VIRTUAL_CANVAS_HEIGHT));
  const dpr = Math.min(
    MAX_RENDER_DPR,
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  );

  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  ctx.save();
  ctx.scale(targetW / VIRTUAL_CANVAS_WIDTH, targetH / VIRTUAL_CANVAS_HEIGHT);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const W = VIRTUAL_CANVAS_WIDTH;
  const H = VIRTUAL_CANVAS_HEIGHT;
  const horizonY = H * (0.43 - visual.fovBoost * 0.018);

  if (visual.cameraShake > 0.2 && !reducedMotion) {
    const sx = (Math.random() - 0.5) * visual.cameraShake;
    const sy = (Math.random() - 0.5) * visual.cameraShake * 0.6;
    ctx.translate(sx, sy);
  }

  const biome = BIOMES[state.config.biomeId] ?? BIOMES.beach;
  const actingRacer = getActingRacer(state);

  // =========================================================================
  // LAYER 1: SEAMLESS HORIZONTAL PARALLAX SKY (`bg-*-sky.webp`)
  // =========================================================================
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
  skyGrad.addColorStop(0, biome.skyFallbackTop);
  skyGrad.addColorStop(1, biome.skyFallbackBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, horizonY + 12);

  const skyImg = assets.getImage(biome.skyAsset);
  if (skyImg && skyImg.complete && skyImg.naturalWidth > 0) {
    const skyH = horizonY + 26;
    const aspect = skyImg.naturalWidth / Math.max(1, skyImg.naturalHeight);
    const tileW = Math.max(W, Math.round(skyH * aspect));
    const offset = ((visual.skyParallaxX % tileW) + tileW) % tileW;
    // Draw seamlessly mirrored/tiled across horizontal parallax wrap
    ctx.drawImage(skyImg, offset - tileW, -8, tileW + 2, skyH);
    ctx.drawImage(skyImg, offset, -8, tileW + 2, skyH);
    if (offset + tileW < W) {
      ctx.drawImage(skyImg, offset + tileW, -8, tileW + 2, skyH);
    }
  }

  // =========================================================================
  // LAYER 2: PSEUDO-3D PROCEDURAL ROAD (GROUND, RUMBLE, ASPHALT, 3 LANES)
  // =========================================================================
  const stripCount = 46;
  for (let i = 0; i < stripCount; i += 1) {
    const d0 = i / stripCount;
    const d1 = (i + 1) / stripCount;
    const p0 = projectPseudo3DPoint({
      depth01: 0.02 + d0 * 0.98,
      laneOffset: 0,
      curveOffset: visual.currentCurve,
      horizonRatio: horizonY / H,
    });
    const p1 = projectPseudo3DPoint({
      depth01: 0.02 + d1 * 0.98,
      laneOffset: 0,
      curveOffset: visual.currentCurve,
      horizonRatio: horizonY / H,
    });

    const bandIndex = Math.floor(visual.roadScrollZ * 2.2 - i * 0.55);
    const isAlt = ((bandIndex % 2) + 2) % 2 === 0;

    // Ground strip
    ctx.fillStyle = isAlt ? biome.groundLightHex : biome.groundDarkHex;
    ctx.fillRect(0, p0.screenY, W, p1.screenY - p0.screenY + 1.5);

    // Rumble strips (outer edge)
    const rumbleW0 = p0.roadHalfWidth * 1.13;
    const rumbleW1 = p1.roadHalfWidth * 1.13;
    ctx.fillStyle = isAlt ? biome.rumblePrimaryHex : biome.rumbleSecondaryHex;
    ctx.beginPath();
    ctx.moveTo(p0.screenX - rumbleW0, p0.screenY);
    ctx.lineTo(p0.screenX + rumbleW0, p0.screenY);
    ctx.lineTo(p1.screenX + rumbleW1, p1.screenY + 1);
    ctx.lineTo(p1.screenX - rumbleW1, p1.screenY + 1);
    ctx.closePath();
    ctx.fill();

    // Main road asphalt
    ctx.fillStyle = isAlt ? biome.roadLightHex : biome.roadDarkHex;
    ctx.beginPath();
    ctx.moveTo(p0.screenX - p0.roadHalfWidth, p0.screenY);
    ctx.lineTo(p0.screenX + p0.roadHalfWidth, p0.screenY);
    ctx.lineTo(p1.screenX + p1.roadHalfWidth, p1.screenY + 1);
    ctx.lineTo(p1.screenX - p1.roadHalfWidth, p1.screenY + 1);
    ctx.closePath();
    ctx.fill();

    // Dashed 3-lane dividers (at -1/3 and +1/3 road width)
    if (isAlt) {
      ctx.fillStyle = biome.laneStripeHex;
      for (const laneEdge of [-0.33, 0.33]) {
        const lx0 = p0.screenX + p0.roadHalfWidth * laneEdge;
        const lx1 = p1.screenX + p1.roadHalfWidth * laneEdge;
        const sw0 = Math.max(1.5, p0.roadHalfWidth * 0.018);
        const sw1 = Math.max(2, p1.roadHalfWidth * 0.022);
        ctx.beginPath();
        ctx.moveTo(lx0 - sw0, p0.screenY);
        ctx.lineTo(lx0 + sw0, p0.screenY);
        ctx.lineTo(lx1 + sw1, p1.screenY + 1);
        ctx.lineTo(lx1 - sw1, p1.screenY + 1);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Layer 2B: Oil Slicks on road surface (BELOW kart tires, NO ellipse shadow)
  const sprintProgress =
    state.phase === 'sprint'
      ? 1 - state.sprintRemainingMs / Math.max(1, state.sprintDurationMs)
      : -1;

  if (state.phase === 'sprint') {
    for (const entity of state.sprintEntities) {
      if (entity.kind !== 'oil_slick' || entity.collectedOrHit) continue;
      const relZ = entity.progressZ - sprintProgress;
      if (relZ < -0.06 || relZ > 0.85) continue;
      const depth01 = Math.max(0.05, Math.min(1.02, 1 - relZ * 1.15));
      const pt = projectPseudo3DPoint({
        depth01,
        laneOffset: entity.lane,
        curveOffset: visual.currentCurve,
        horizonRatio: horizonY / H,
      });
      const size = 148 * pt.scale;
      drawSpriteOrFallback({
        ctx,
        assets,
        key: 'obsOilSlick',
        x: pt.screenX,
        y: pt.screenY,
        width: size,
        height: size * 0.62,
        anchorX: 0.5,
        anchorY: 0.68,
        fallbackColor: '#4C1D95',
      });
    }
  }

  // =========================================================================
  // LAYER 3: PAINTER'S ALGORITHM DRAW QUEUE (PROPS, GATES, ITEMS, OBSTACLES, RIVALS)
  // =========================================================================
  interface DrawableItem {
    depth01: number;
    render: () => void;
  }
  const drawQueue: DrawableItem[] = [];

  // 3A. Roadside Biome Props (Tall + Low) & Curve Chevron Signs
  const propSlotCount = 12;
  for (let i = 0; i < propSlotCount; i += 1) {
    const rawPhase = ((i / propSlotCount) + (visual.roadScrollZ * 0.085)) % 1;
    const depth01 = 0.06 + rawPhase * 0.94;
    const isTall = i % 2 === 0;
    const propKey = isTall ? biome.tallPropAsset : biome.lowPropAsset;
    const baseSize = isTall ? 260 : 185;

    for (const side of [-1, 1] as const) {
      const sideLaneOffset = side * (1.88 + (isTall ? 0.25 : 0.08));
      drawQueue.push({
        depth01,
        render: () => {
          const pt = projectPseudo3DPoint({
            depth01,
            laneOffset: sideLaneOffset,
            curveOffset: visual.currentCurve,
            horizonRatio: horizonY / H,
          });
          const size = baseSize * pt.scale;
          drawGroundEllipseShadow(ctx, pt.screenX, pt.screenY, size * 0.28, size * 0.08, 0.25);
          drawSpriteOrFallback({
            ctx,
            assets,
            key: propKey,
            x: pt.screenX,
            y: pt.screenY,
            width: size,
            height: size,
            anchorX: 0.5,
            anchorY: 0.9,
            flipX: side < 0,
            fallbackColor: biome.accentHex,
          });
        },
      });
    }

    // Add Chevron Curve Warning Sign on outer bend when curve is pronounced
    if (Math.abs(visual.currentCurve) > 0.32 && i % 3 === 0) {
      const outerSide = visual.currentCurve > 0 ? -1 : 1;
      drawQueue.push({
        depth01: Math.min(0.98, depth01 + 0.01),
        render: () => {
          const pt = projectPseudo3DPoint({
            depth01,
            laneOffset: outerSide * 1.48,
            curveOffset: visual.currentCurve,
            horizonRatio: horizonY / H,
          });
          const size = 125 * pt.scale;
          drawGroundEllipseShadow(ctx, pt.screenX, pt.screenY, size * 0.24, size * 0.07, 0.25);
          drawSpriteOrFallback({
            ctx,
            assets,
            key: 'propChevronSign',
            x: pt.screenX,
            y: pt.screenY,
            width: size,
            height: size,
            anchorX: 0.5,
            anchorY: 0.9,
            flipX: visual.currentCurve < 0,
            fallbackColor: '#FACC15',
          });
        },
      });
    }
  }

  // 3B. Start / Finish Gate (`prop-start-gate.webp`) & Quiz Portal Gate (`prop-quiz-gate.webp`)
  if (state.phase === 'countdown') {
    drawQueue.push({
      depth01: 0.72,
      render: () => {
        const pt = projectPseudo3DPoint({
          depth01: 0.72,
          laneOffset: 0,
          curveOffset: visual.currentCurve,
          horizonRatio: horizonY / H,
        });
        const gateW = pt.roadHalfWidth * 2.55;
        const gateH = gateW * 0.62;
        drawSpriteOrFallback({
          ctx,
          assets,
          key: 'propStartGate',
          x: pt.screenX,
          y: pt.screenY + 12,
          width: gateW,
          height: gateH,
          anchorX: 0.5,
          anchorY: 0.88,
          fallbackColor: '#EF4444',
        });
      },
    });
  } else if (state.phase === 'question' || state.phase === 'waiting_opponent') {
    const isFinalSector = state.currentSectorIndex >= state.totalSectors - 1;
    const gateKey: GrandPrixAssetKey = isFinalSector
      ? 'propStartGate'
      : 'propQuizGate';
    const pulseDepth = 0.52 + Math.sin(visual.elapsedSec * 1.8) * 0.02;
    drawQueue.push({
      depth01: pulseDepth,
      render: () => {
        const pt = projectPseudo3DPoint({
          depth01: pulseDepth,
          laneOffset: 0,
          curveOffset: visual.currentCurve,
          horizonRatio: horizonY / H,
        });
        const gateW = pt.roadHalfWidth * 2.45;
        const gateH = gateW * 0.62;
        drawSpriteOrFallback({
          ctx,
          assets,
          key: gateKey,
          x: pt.screenX,
          y: pt.screenY + 8,
          width: gateW,
          height: gateH,
          anchorX: 0.5,
          anchorY: 0.88,
          fallbackColor: '#2563EB',
        });
      },
    });
  } else if (state.phase === 'sprint' && state.currentSectorIndex >= state.totalSectors - 1) {
    // Finish gantry rushes toward player on the final sector sprint!
    const finishDepth = Math.min(1.06, 0.22 + sprintProgress * 0.88);
    drawQueue.push({
      depth01: finishDepth,
      render: () => {
        const pt = projectPseudo3DPoint({
          depth01: finishDepth,
          laneOffset: 0,
          curveOffset: visual.currentCurve,
          horizonRatio: horizonY / H,
        });
        const gateW = pt.roadHalfWidth * 2.6;
        const gateH = gateW * 0.62;
        drawSpriteOrFallback({
          ctx,
          assets,
          key: 'propStartGate',
          x: pt.screenX,
          y: pt.screenY + 12,
          width: gateW,
          height: gateH,
          anchorX: 0.5,
          anchorY: 0.88,
          fallbackColor: '#F59E0B',
        });
      },
    });
  }

  // 3C. Sprint 3-Lane Items & Standing Obstacles (Traffic Cone, Barrier, Coins, Nitro, Shield, Magnet)
  if (state.phase === 'sprint') {
    for (const entity of state.sprintEntities) {
      if (entity.collectedOrHit || entity.kind === 'oil_slick') continue;
      const relZ = entity.progressZ - sprintProgress;
      if (relZ < -0.05 || relZ > 0.88) continue;
      const depth01 = Math.max(0.06, Math.min(1.02, 1 - relZ * 1.15));

      drawQueue.push({
        depth01,
        render: () => {
          const pt = projectPseudo3DPoint({
            depth01,
            laneOffset: entity.lane,
            curveOffset: visual.currentCurve,
            horizonRatio: horizonY / H,
          });
          if (entity.category === 'item') {
            const size = 112 * pt.scale;
            const bobY = reducedMotion
              ? 0
              : Math.sin(visual.elapsedSec * 4 + entity.progressZ * 10) * 6 * pt.scale;
            const spinScale =
              entity.kind === 'star_coin' && !reducedMotion
                ? Math.max(0.22, Math.abs(Math.cos(visual.elapsedSec * 5 + entity.progressZ * 7)))
                : 1;

            drawGroundEllipseShadow(ctx, pt.screenX, pt.screenY + 4, size * 0.28, size * 0.09, 0.22);
            drawSpriteOrFallback({
              ctx,
              assets,
              key: entity.assetKey,
              x: pt.screenX,
              y: pt.screenY - size * 0.48 + bobY,
              width: size,
              height: size,
              anchorX: 0.5,
              anchorY: 0.5,
              scaleX: spinScale,
              fallbackColor: '#FACC15',
            });
          } else {
            const size = (entity.kind === 'barrier' ? 156 : 118) * pt.scale;
            drawGroundEllipseShadow(ctx, pt.screenX, pt.screenY, size * 0.34, size * 0.1, 0.28);
            drawSpriteOrFallback({
              ctx,
              assets,
              key: entity.assetKey,
              x: pt.screenX,
              y: pt.screenY,
              width: size,
              height: size,
              anchorX: 0.5,
              anchorY: 0.9,
              fallbackColor: '#EF4444',
            });
          }
        },
      });
    }
  }

  // 3D. Rival / Bot / Team Karts (depth projected from relative distance)
  const rivals = state.racers.filter((r) => r.id !== actingRacer.id);
  rivals.forEach((rival, idx) => {
    const deltaMeters = rival.distanceMeters - actingRacer.distanceMeters;
    // Map -220m..+420m into visible road depth 0.18..0.86
    const clampedDelta = Math.max(-180, Math.min(420, deltaMeters));
    const depth01 = Math.max(0.18, Math.min(0.84, 0.64 - clampedDelta / 920));
    const rivalLane =
      rival.lane === actingRacer.lane
        ? ((idx % 2 === 0 ? -0.78 : 0.78) as number)
        : rival.lane * 0.85;

    drawQueue.push({
      depth01,
      render: () => {
        const pt = projectPseudo3DPoint({
          depth01,
          laneOffset: rivalLane,
          curveOffset: visual.currentCurve,
          horizonRatio: horizonY / H,
        });
        drawKartEntity({
          ctx,
          assets,
          racer: rival,
          x: pt.screenX,
          y: pt.screenY,
          size: 215 * pt.scale,
          tiltRad: visual.currentCurve * 0.08,
          bounceY: reducedMotion ? 0 : Math.sin(visual.elapsedSec * 9 + idx) * 2 * pt.scale,
          squashX: 1,
          squashY: 1,
          showFlame: state.phase === 'sprint' && rival.lastNitroTier !== 'slip',
          flameTier: rival.lastNitroTier ?? 'cruise',
          isActingPlayer: false,
          reducedMotion,
        });
      },
    });
  });

  // Sort strictly far -> near (Painter's Algorithm)
  drawQueue.sort((a, b) => a.depth01 - b.depth01);
  for (const entry of drawQueue) {
    entry.render();
  }

  // =========================================================================
  // LAYER 4: ACTING PLAYER KART (`kart-*-rear.webp`, anchor 0.5 / 0.92)
  // =========================================================================
  const playerPt = projectPseudo3DPoint({
    depth01: 0.92,
    laneOffset: visual.visualLane * 0.92,
    curveOffset: visual.currentCurve,
    horizonRatio: horizonY / H,
  });
  const steerDiff = actingRacer.lane - visual.visualLane;
  const slipWobble =
    actingRacer.slipTimerSec > 0 && !reducedMotion
      ? Math.sin(visual.elapsedSec * 36) * 0.16
      : 0;
  const playerTilt = visual.currentCurve * 0.09 + steerDiff * 0.16 + slipWobble;
  const playerBounce = reducedMotion
    ? 0
    : Math.sin(visual.elapsedSec * (state.phase === 'sprint' ? 18 : 7)) * 2.2;

  drawKartEntity({
    ctx,
    assets,
    racer: actingRacer,
    x: playerPt.screenX,
    y: H * 0.935,
    size: 248,
    tiltRad: playerTilt,
    bounceY: playerBounce,
    squashX: visual.squashX,
    squashY: visual.squashY,
    showFlame:
      state.phase === 'sprint' &&
      actingRacer.lastNitroTier !== null &&
      actingRacer.lastNitroTier !== 'slip',
    flameTier: actingRacer.lastNitroTier ?? 'cruise',
    isActingPlayer: true,
    reducedMotion,
  });

  // =========================================================================
  // LAYER 5: PROCEDURAL VFX (PARTICLES, ANIME SPEED-LINES, CALLOUT, CALM DIM)
  // =========================================================================
  for (const p of visual.particles) {
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Anime speed-lines on viewport edges during Super Nitro / Turbo Sprint
  if (
    !reducedMotion &&
    state.phase === 'sprint' &&
    (actingRacer.lastNitroTier === 'super_nitro' ||
      actingRacer.lastNitroTier === 'turbo')
  ) {
    const isSuper = actingRacer.lastNitroTier === 'super_nitro';
    const lineCount = isSuper ? 12 : 8;
    ctx.save();
    ctx.strokeStyle = isSuper
      ? 'rgba(56, 189, 248, 0.58)'
      : 'rgba(251, 146, 60, 0.45)';
    ctx.lineWidth = isSuper ? 4 : 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < lineCount; i += 1) {
      const angle = (Math.PI * 2 * i) / lineCount + (visual.elapsedSec * 0.8) % 0.4;
      const rInner = 420 + ((i * 53 + visual.elapsedSec * 360) % 160);
      const rOuter = rInner + (isSuper ? 185 : 130);
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + Math.cos(angle) * rInner, H * 0.48 + Math.sin(angle) * rInner * 0.6);
      ctx.lineTo(W * 0.5 + Math.cos(angle) * rOuter, H * 0.48 + Math.sin(angle) * rOuter * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Floating Nitro / Overtake / Ban Slip Banner
  if (visual.callout && state.phase === 'sprint') {
    const alpha = Math.min(1, visual.callout.life * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
    const textW = ctx.measureText(visual.callout.text).width;
    const pillW = textW + 48;
    const pillH = 52;
    const px = W * 0.5 - pillW * 0.5;
    const py = H * 0.2 + visual.callout.yOffset;
    ctx.fillStyle = visual.callout.bgColor;
    drawRoundedRect(ctx, px, py, pillW, pillH, 26);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.fillStyle = visual.callout.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(visual.callout.text, W * 0.5, py + pillH * 0.5 + 1);
    ctx.restore();
  }

  // Gentle dim scrim during Question phase so kids read comfortably
  if (state.phase === 'question' || state.phase === 'waiting_opponent') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}

function drawKartEntity(params: {
  ctx: CanvasRenderingContext2D;
  assets: GrandPrixAssetStore;
  racer: RacerState;
  x: number;
  y: number;
  size: number;
  tiltRad: number;
  bounceY: number;
  squashX: number;
  squashY: number;
  showFlame: boolean;
  flameTier: NitroTier;
  isActingPlayer: boolean;
  reducedMotion: boolean;
}): void {
  const {
    ctx,
    assets,
    racer,
    x,
    y,
    size,
    tiltRad,
    bounceY,
    squashX,
    squashY,
    showFlame,
    flameTier,
    isActingPlayer,
    reducedMotion,
  } = params;

  const kartDef = KARTS[racer.kartId] ?? KARTS.formula;
  const teamColor = TEAM_COLORS[racer.colorId] ?? TEAM_COLORS.crimson;
  const drawW = size * squashX;
  const drawH = size * squashY;

  // Ground ellipse shadow (ZERO shadowBlur)
  drawGroundEllipseShadow(ctx, x, y - size * 0.04, size * 0.34, size * 0.1, 0.32);

  // Team Identity Neon Chassis Ring (zero hue-rotate!)
  ctx.save();
  ctx.strokeStyle = teamColor.ringHex;
  ctx.lineWidth = Math.max(2.5, size * 0.022);
  ctx.fillStyle = teamColor.glowRgba;
  ctx.beginPath();
  ctx.ellipse(x, y - size * 0.05, size * 0.38, size * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Twin Exhaust Nitro Flame Cones (100% Procedural)
  if (showFlame && !reducedMotion) {
    const isSuper = flameTier === 'super_nitro';
    const flameLen = size * (isSuper ? 0.34 : 0.22);
    const outerCol = isSuper ? '#06B6D4' : '#F97316';
    const innerCol = '#FEF08A';
    for (const side of [-1, 1]) {
      const fx = x + side * size * 0.11;
      const fy = y - size * 0.15 + bounceY;
      ctx.save();
      ctx.fillStyle = outerCol;
      ctx.beginPath();
      ctx.moveTo(fx - size * 0.04, fy);
      ctx.lineTo(fx + size * 0.04, fy);
      ctx.lineTo(fx, fy + flameLen);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = innerCol;
      ctx.beginPath();
      ctx.moveTo(fx - size * 0.02, fy);
      ctx.lineTo(fx + size * 0.02, fy);
      ctx.lineTo(fx, fy + flameLen * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Main Kart Rear Sprite (anchor 0.5 / 0.92)
  drawSpriteOrFallback({
    ctx,
    assets,
    key: kartDef.rearAsset,
    x,
    y: y + bounceY,
    width: drawW,
    height: drawH,
    anchorX: 0.5,
    anchorY: 0.92,
    rotationRad: tiltRad,
    fallbackColor: kartDef.accentHex,
  });

  // Active Shield Emerald Bubble
  if (racer.shieldActive) {
    ctx.save();
    ctx.strokeStyle = '#10B981';
    ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
    ctx.lineWidth = Math.max(3, size * 0.02);
    ctx.beginPath();
    ctx.ellipse(x, y - size * 0.42 + bounceY, size * 0.44, size * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Active Magnet Coin Ring
  if (racer.magnetActive && isActingPlayer) {
    ctx.save();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(x, y - size * 0.42 + bounceY, size * 0.54, size * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Roof Team Nameplate & Honest Bot Badge
  const labelText =
    racer.opponentKind === 'bot' ? `🤖 ${racer.name}` : racer.name;
  const fontSize = Math.max(11, Math.min(16, Math.round(size * 0.07)));
  ctx.save();
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const textW = ctx.measureText(labelText).width;
  const badgeW = textW + 18;
  const badgeH = fontSize + 10;
  const bx = x - badgeW * 0.5;
  const by = y - size * 0.92 + bounceY - badgeH;

  ctx.fillStyle = teamColor.badgeBgHex;
  drawRoundedRect(ctx, bx, by, badgeW, badgeH, badgeH * 0.5);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  ctx.fillStyle = teamColor.badgeTextHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, x, by + badgeH * 0.5 + 0.5);
  ctx.restore();

  // Child-Safe Reaction Speech Bubble above roof (2.2s)
  if (racer.activeReaction) {
    const rxText = `${racer.activeReaction.emoji} ${racer.activeReaction.label}`;
    ctx.save();
    ctx.font = `800 ${Math.max(12, fontSize)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const rw = ctx.measureText(rxText).width + 22;
    const rh = fontSize + 14;
    const rxX = x - rw * 0.5;
    const rxY = by - rh - 8;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, rxX, rxY, rw, rh, 12);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#2563EB';
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rxText, x, rxY + rh * 0.5 + 0.5);
    ctx.restore();
  }
}
