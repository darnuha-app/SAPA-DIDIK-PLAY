import type {LoadedGhostHunterAssets} from './assetManifest';
import {getGhostProfile} from './ghostRoster';
import {GhostHunterParticlePool} from './particlePool';
import {getHunterAvatar} from './playersRoster';
import type {
  ActiveGhostEntity,
  GhostHunterEngineEvent,
  GhostHunterEngineState,
  HunterPlayerState,
} from './types';

export interface LaneViewportRect {
  readonly laneIndex: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly centerX: number;
  readonly horizonY: number;
  readonly dangerY: number;
}

export interface GhostScreenPose {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly rotationRad: number;
  readonly hopHeightPx: number;
  readonly alpha: number;
}

/**
 * Pure layout math: divides the canvas cleanly into 1 (Solo/Co-op) or 2–4 (Duet/Versus)
 * parallel night-forest corridors with proportional perspective horizon & danger line.
 */
export function computeLaneViewports(
  canvasWidth: number,
  canvasHeight: number,
  laneCount: number,
): LaneViewportRect[] {
  const safeCount = Math.max(1, Math.min(4, Math.floor(laneCount)));
  const laneWidth = canvasWidth / safeCount;
  const horizonY = canvasHeight * 0.34;
  const dangerY = canvasHeight * 0.8;

  return Array.from({length: safeCount}, (_, idx) => ({
    laneIndex: idx,
    x: idx * laneWidth,
    y: 0,
    width: laneWidth,
    height: canvasHeight,
    centerX: idx * laneWidth + laneWidth * 0.5,
    horizonY,
    dangerY,
  }));
}

/**
 * Pure procedural animation solver for all 7 Indonesian folklore ghost archetypes
 * (Spec §5 & §6.2: parabolic hop squash-stretch, sine float, heavy stomp, zig-zag,
 * smooth drift head-tilt, mist emerge, and micro-jitter).
 */
export function computeGhostScreenPose(
  ghost: ActiveGhostEntity,
  lane: LaneViewportRect,
  sdFriendlyMode: boolean,
  reducedMotion: boolean,
): GhostScreenPose {
  const profile = getGhostProfile(ghost.ghostId);
  const effectiveProgress = Math.max(0.02, ghost.progress - ghost.knockbackOffset);

  // Perspective ease-in curve: ghosts accelerate visually as they approach foreground
  const depthCurve = Math.pow(effectiveProgress, 1.18);
  const baseY = lane.horizonY + (lane.dangerY - lane.horizonY) * depthCurve;
  const corridorSpread = lane.width * (0.14 + depthCurve * 0.24);
  const baseX = lane.centerX + ghost.lateralOffset * corridorSpread;

  // Base scale proportional to lane size & depth (Genderuwo/Wewe slightly larger!)
  const sizeWeight = ghost.isBoss
    ? 1.24
    : profile.sprite.width >= 640
      ? 1.14
      : 1.0;
  const laneScale = Math.min(lane.width / 320, lane.height / 360);
  let scale = (0.4 + depthCurve * 0.68) * Math.max(0.55, Math.min(1.25, laneScale)) * sizeWeight;
  let scaleX = 1;
  let scaleY = 1;
  let rotationRad = 0;
  let hopHeightPx = 0;
  let alpha = Math.min(1, 0.3 + ghost.animTimeSec * 2.4);

  const t = ghost.animTimeSec;

  if (!reducedMotion) {
    switch (profile.motionPattern) {
      case 'hop_parabola': {
        const cycle = (t * 2.2) % 1;
        const arc = Math.sin(cycle * Math.PI);
        hopHeightPx = arc * (26 + depthCurve * 24);
        // Takeoff stretch / landing squash
        if (cycle < 0.14 || cycle > 0.88) {
          scaleX = 1.14;
          scaleY = 0.86;
        } else if (arc > 0.65) {
          scaleX = 0.92;
          scaleY = 1.09;
        }
        rotationRad = Math.sin(t * 2.1) * 0.05;
        break;
      }
      case 'float_sine': {
        hopHeightPx = 18 + Math.sin(t * 3.1) * 12;
        rotationRad = Math.cos(t * 2.7) * 0.06;
        if (ghost.visibilityFlickerActive && !sdFriendlyMode) {
          // Gentle fade pulse in final 2s (never harsh strobe)
          alpha *= 0.45 + 0.45 * Math.abs(Math.sin(t * 6.5));
        }
        break;
      }
      case 'heavy_stomp': {
        const stomp = Math.abs(Math.sin(t * 2.5));
        hopHeightPx = stomp * 10;
        if (stomp < 0.16) {
          scaleX = 1.08;
          scaleY = 0.93;
        }
        rotationRad = Math.sin(t * 2.5) * 0.045;
        break;
      }
      case 'zigzag_peek': {
        hopHeightPx = Math.abs(Math.sin(t * 6.2)) * 9;
        rotationRad = Math.cos(t * 4.4) * 0.14;
        break;
      }
      case 'smooth_drift': {
        hopHeightPx = 14 + Math.sin(t * 2.2) * 8;
        rotationRad = Math.sin(t * 1.9) * 0.1;
        break;
      }
      case 'mist_emerge': {
        hopHeightPx = 8 + Math.sin(t * 2.0) * 6;
        if (ghost.mistVeilRemainingMs > 0) {
          alpha *= 0.55 + 0.45 * (1 - Math.min(1, ghost.mistVeilRemainingMs / 1500));
        }
        break;
      }
      case 'micro_jitter': {
        const amp = sdFriendlyMode ? 2.5 : 5.5;
        hopHeightPx = 14 + Math.sin(t * 7.5) * amp;
        rotationRad = Math.sin(t * 9.0) * (sdFriendlyMode ? 0.04 : 0.09);
        break;
      }
    }
  }

  // Sealed KO transition: lifts up & dissolves inside spinning Segel Cahaya
  if (ghost.animState === 'sealed') {
    const dissolve = 1 - Math.min(1, ghost.resolveRemainingMs / 420);
    hopHeightPx += dissolve * 38;
    scale *= 1 + dissolve * 0.16;
    alpha *= Math.max(0, 1 - dissolve * 1.15);
  } else if (ghost.animState === 'hit_player') {
    const recoil = 1 - Math.min(1, ghost.resolveRemainingMs / 480);
    scale *= 1 + recoil * 0.22;
    alpha *= Math.max(0, 1 - recoil);
  }

  return {
    x: baseX,
    y: baseY - hopHeightPx,
    scale,
    scaleX,
    scaleY,
    rotationRad,
    hopHeightPx,
    alpha,
  };
}

/**
 * AAA 60fps 2.5D Night Forest Canvas Renderer (Tahap 3).
 * Renders 4 parallax layers, swinging brass lanterns, volumetric additive flashlight cones,
 * colored hunter pedestals, 7 procedural folklore ghosts, rotating Segel Cahaya,
 * Lampu Suar golden slow-mo aura, and Zero-GC pooled fireflies/sparks.
 */
export class GhostHunterCanvasRenderer {
  public readonly pool = new GhostHunterParticlePool();
  private ambientSeedTick = 0;
  private cachedLanternCanvas: HTMLCanvasElement | null = null;
  private cachedSealCanvas: HTMLCanvasElement | null = null;

  private getRasterizedProp(
    kind: 'lantern' | 'seal',
    img: HTMLImageElement | undefined,
  ): CanvasImageSource | null {
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    if (typeof document === 'undefined') return img;
    if (kind === 'lantern') {
      if (!this.cachedLanternCanvas) {
        const off = document.createElement('canvas');
        off.width = 128;
        off.height = 192;
        const octx = off.getContext('2d');
        if (octx) {
          octx.drawImage(img, 0, 0, off.width, off.height);
          this.cachedLanternCanvas = off;
        }
      }
      return this.cachedLanternCanvas ?? img;
    }
    if (!this.cachedSealCanvas) {
      const off = document.createElement('canvas');
      off.width = 256;
      off.height = 256;
      const octx = off.getContext('2d');
      if (octx) {
        octx.drawImage(img, 0, 0, off.width, off.height);
        this.cachedSealCanvas = off;
      }
    }
    return this.cachedSealCanvas ?? img;
  }

  public consumeEngineEvents(
    events: readonly GhostHunterEngineEvent[],
    width: number,
    height: number,
    laneCount: number,
  ): void {
    if (events.length === 0) return;
    const lanes = computeLaneViewports(width, height, laneCount);

    for (const ev of events) {
      const lane = lanes[ev.laneIndex] ?? lanes[0];
      if (!lane) continue;
      const gx =
        ev.xNorm !== undefined
          ? lane.x + ev.xNorm * lane.width
          : lane.centerX;
      const gy =
        ev.yNorm !== undefined
          ? ev.yNorm * lane.height
          : lane.height * 0.52;

      if (ev.type === 'sfx_seal') {
        const ghostColor = ev.ghostId
          ? getGhostProfile(ev.ghostId).auraHex
          : '#FEF08A';
        this.pool.spawnSealBurst(gx, gy, ghostColor, 22);
        this.pool.spawnPopup({
          x: gx,
          y: gy - 18,
          text: `+${ev.points ?? 100}`,
          subtext:
            (ev.combo ?? 0) >= 5
              ? 'SEGEL GANDA!'
              : (ev.combo ?? 0) >= 3
                ? `COMBO ${ev.combo}x`
                : 'TERSEGEL!',
          color: '#FEF08A',
        });
      } else if (ev.type === 'sfx_armor_crack') {
        this.pool.spawnArmorCrackBurst(gx, gy);
        this.pool.spawnPopup({
          x: gx,
          y: gy - 16,
          text: `RETAK +${ev.points ?? 100}`,
          subtext: '1 HIT LAGI',
          color: '#A3E635',
        });
      } else if (ev.type === 'sfx_beacon') {
        this.pool.spawnBeaconWave(width, height);
        this.pool.spawnPopup({
          x: width * 0.5,
          y: height * 0.28,
          text: 'LAMPU SUAR AKTIF!',
          subtext: 'Semua hantu melambat 4 detik',
          color: '#FDE047',
        });
      } else if (ev.type === 'sfx_miss') {
        this.pool.spawnPopup({
          x: lane.centerX,
          y: lane.dangerY - 24,
          text: 'MELESET',
          subtext: '',
          color: '#FCA5A5',
        });
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    assets: LoadedGhostHunterAssets | null,
    state: GhostHunterEngineState,
    timeSec: number,
    dtSec: number,
    reducedMotion: boolean,
  ): void {
    if (width <= 0 || height <= 0) return;

    this.ambientSeedTick += 1;
    const laneCount =
      state.config.matchMode === 'solo' || state.config.matchMode === 'coop'
        ? 1
        : state.config.playerCount;
    const lanes = computeLaneViewports(width, height, laneCount);

    // Maintain lush forest fireflies (capped cleanly inside 120-slot pool)
    if (!reducedMotion && this.ambientSeedTick % 4 === 0) {
      this.pool.ensureAmbientFireflies(
        width,
        height,
        laneCount > 2 ? 22 : 16,
        this.ambientSeedTick,
      );
    }
    this.pool.update(dtSec);

    ctx.save();

    // Subtle decaying trauma camera shake (disabled in Mode Ramah SD or reducedMotion)
    if (
      !state.config.sdFriendlyMode &&
      !reducedMotion &&
      state.cameraTrauma > 0.01
    ) {
      const shakeMag = state.cameraTrauma * state.cameraTrauma * 9;
      const sx = Math.sin(timeSec * 52) * shakeMag;
      const sy = Math.cos(timeSec * 47) * shakeMag * 0.7;
      ctx.translate(sx, sy);
    }

    // Render each corridor lane cleanly clipped to its viewport
    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[i];
      const ghost = state.ghosts.find((g) => g.laneIndex === i) ?? null;
      const lanePlayers =
        state.config.matchMode === 'coop'
          ? state.players
          : state.players.filter((p) => p.slotIndex === i);

      ctx.save();
      ctx.beginPath();
      ctx.rect(lane.x, lane.y, lane.width, lane.height);
      ctx.clip();

      this.drawForestParallaxLayers(
        ctx,
        lane,
        assets,
        state,
        timeSec,
        reducedMotion,
      );
      this.drawCorridorFloorAndDangerLine(
        ctx,
        lane,
        ghost,
        state,
        timeSec,
        reducedMotion,
      );
      this.drawSwingingLanterns(ctx, lane, assets, timeSec, reducedMotion);

      // Draw dynamic flashlight cones from hunters toward the active ghost
      const ghostPose = ghost
        ? computeGhostScreenPose(
            ghost,
            lane,
            state.config.sdFriendlyMode,
            reducedMotion,
          )
        : null;

      this.drawHunterFlashlightCones(
        ctx,
        lane,
        lanePlayers,
        ghostPose,
        state.beaconActiveRemainingMs > 0,
        timeSec,
      );

      // Draw Ghost Entity + Armor/Telegraph + Spinning Segel Cahaya
      if (ghost && ghostPose) {
        this.drawGhostEntity(
          ctx,
          lane,
          ghost,
          ghostPose,
          assets,
          state,
          timeSec,
          reducedMotion,
        );
      }

      // Draw Foreground Hunter Avatar(s) on Glowing Isometric Pedestals
      this.drawForegroundHunters(ctx, lane, lanePlayers, assets, timeSec);

      // Rival Micro-Slow frost/indigo indicator in Duet/Versus
      const primaryOwner = lanePlayers[0];
      if (primaryOwner && primaryOwner.opponentSlowRemainingMs > 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(lane.x, lane.y, lane.width, lane.height);
      }

      ctx.restore();

      // Golden Nusantara divider pillar between multi-lane corridors
      if (i > 0) {
        this.drawLaneDividerPillar(ctx, lane.x, height);
      }
    }

    // Global Lampu Suar Golden Dawn Aura Overlay (Streak 3x / Co-op Beacon)
    if (state.beaconActiveRemainingMs > 0) {
      const pulse = 0.14 + 0.06 * Math.sin(timeSec * 6);
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.15,
        20,
        width * 0.5,
        height * 0.45,
        Math.max(width, height) * 0.78,
      );
      grad.addColorStop(0, `rgba(254, 240, 138, ${pulse + 0.12})`);
      grad.addColorStop(0.5, `rgba(245, 158, 11, ${pulse * 0.55})`);
      grad.addColorStop(1, 'rgba(14, 165, 233, 0.04)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Render Pooled Particles (Fireflies, Seal Sparks, Armor Shards, Beacon Motes)
    this.drawParticles(ctx);

    // Render Floating Score Popups
    this.drawPopups(ctx);

    // Render Cinematic Phase Overlays (Countdown 3-2-1-MULAI & Wave Clear Banner)
    if (state.phase === 'COUNTDOWN') {
      this.drawCountdownOverlay(ctx, width, height, state.countdownRemainingMs);
    } else if (state.phase === 'WAVE_CLEAR') {
      this.drawWaveClearOverlay(ctx, width, height, state.wave);
    }

    ctx.restore();
  }

  private drawCoverImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    rect: LaneViewportRect,
    offsetX: number,
    offsetY: number,
    zoom = 1.06,
  ): void {
    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const rectRatio = rect.width / Math.max(1, rect.height);
    let drawW = rect.width * zoom;
    let drawH = rect.height * zoom;
    if (rectRatio > imgRatio) {
      drawH = drawW / imgRatio;
    } else {
      drawW = drawH * imgRatio;
    }
    const dx = rect.x + (rect.width - drawW) * 0.5 + offsetX;
    const dy = rect.y + (rect.height - drawH) * 0.5 + offsetY;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }

  private drawForestParallaxLayers(
    ctx: CanvasRenderingContext2D,
    lane: LaneViewportRect,
    assets: LoadedGhostHunterAssets | null,
    state: GhostHunterEngineState,
    timeSec: number,
    reducedMotion: boolean,
  ): void {
    const sway = reducedMotion ? 0 : Math.sin(timeSec * 0.45 + lane.laneIndex);
    const skyImg = assets?.backdrops.forest_sky_canopy;
    const corridorImg = assets?.backdrops.forest_corridor;

    // Primary Hand-Painted Night Forest Corridor (single-pass opaque blit, 2x faster than double-JPEG overdraw)
    if (corridorImg && corridorImg.complete && corridorImg.naturalWidth > 0) {
      this.drawCoverImage(ctx, corridorImg, lane, sway * 9, 0, 1.07);
    } else if (skyImg && skyImg.complete && skyImg.naturalWidth > 0) {
      this.drawCoverImage(ctx, skyImg, lane, sway * 4, 0, 1.06);
    } else {
      const skyGrad = ctx.createLinearGradient(0, lane.y, 0, lane.height);
      skyGrad.addColorStop(0, '#040B1A');
      skyGrad.addColorStop(0.55, '#0B1E38');
      skyGrad.addColorStop(1, '#122B3E');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(lane.x, lane.y, lane.width, lane.height);
    }

    // Layer 1 (0.25x): Drifting Nocturnal Mist Ribbons across Mid-Horizon
    const mistDrift = reducedMotion
      ? 0
      : Math.sin(timeSec * 0.7 + lane.laneIndex * 1.4) * 26;
    const mistGrad = ctx.createLinearGradient(
      0,
      lane.horizonY - 24,
      0,
      lane.horizonY + 88,
    );
    mistGrad.addColorStop(0, 'rgba(125, 211, 252, 0)');
    mistGrad.addColorStop(0.5, 'rgba(103, 232, 249, 0.14)');
    mistGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(
      lane.x - 30 + mistDrift,
      lane.horizonY - 24,
      lane.width + 60,
      112,
    );

    // Subtle atmospheric contrast vignette so ghosts & seals pop vividly
    const vig = ctx.createLinearGradient(0, 0, 0, lane.height);
    vig.addColorStop(0, 'rgba(3, 8, 18, 0.45)');
    vig.addColorStop(0.35, 'rgba(3, 8, 18, 0.08)');
    vig.addColorStop(0.82, 'rgba(3, 8, 18, 0.25)');
    vig.addColorStop(1, 'rgba(3, 8, 18, 0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(lane.x, lane.y, lane.width, lane.height);

    // Boss wave crimson-amber moon tint
    if (state.ghosts.some((g) => g.laneIndex === lane.laneIndex && g.isBoss)) {
      ctx.fillStyle = 'rgba(180, 83, 9, 0.1)';
      ctx.fillRect(lane.x, lane.y, lane.width, lane.height);
    }
  }

  private drawCorridorFloorAndDangerLine(
    ctx: CanvasRenderingContext2D,
    lane: LaneViewportRect,
    ghost: ActiveGhostEntity | null,
    state: GhostHunterEngineState,
    timeSec: number,
    reducedMotion: boolean,
  ): void {
    // Subtle perspective path guide rails leading down the dirt corridor
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lane.centerX - lane.width * 0.11, lane.horizonY);
    ctx.lineTo(lane.centerX - lane.width * 0.36, lane.dangerY + 12);
    ctx.moveTo(lane.centerX + lane.width * 0.11, lane.horizonY);
    ctx.lineTo(lane.centerX + lane.width * 0.36, lane.dangerY + 12);
    ctx.stroke();

    // Garis Batas Zona Bahaya (Spec §6.3 Layer 3)
    const isWarning = ghost?.animState === 'telegraph';
    const pulse =
      isWarning && !state.config.sdFriendlyMode && !reducedMotion
        ? 0.55 + 0.4 * Math.sin(timeSec * 9)
        : isWarning
          ? 0.75
          : 0.38;

    const lineGrad = ctx.createLinearGradient(
      lane.x + 16,
      0,
      lane.x + lane.width - 16,
      0,
    );
    const edgeColor = isWarning
      ? `rgba(251, 146, 60, 0)`
      : `rgba(251, 191, 36, 0)`;
    const midColor = isWarning
      ? `rgba(251, 113, 133, ${pulse})`
      : `rgba(251, 191, 36, ${pulse})`;
    lineGrad.addColorStop(0, edgeColor);
    lineGrad.addColorStop(0.5, midColor);
    lineGrad.addColorStop(1, edgeColor);

    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = isWarning ? 3.5 : 2.2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(lane.x + 14, lane.dangerY);
    ctx.lineTo(lane.x + lane.width - 14, lane.dangerY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawSwingingLanterns(
    ctx: CanvasRenderingContext2D,
    lane: LaneViewportRect,
    assets: LoadedGhostHunterAssets | null,
    timeSec: number,
    reducedMotion: boolean,
  ): void {
    const lanternSource = this.getRasterizedProp('lantern', assets?.props.lentera);
    if (!lanternSource) {
      return;
    }

    const lanternH = Math.min(72, Math.max(42, lane.height * 0.15));
    const lanternW = lanternH * (256 / 384);
    const positions =
      lane.width >= 260
        ? [
            {x: lane.x + lane.width * 0.11, y: lane.height * 0.14, phase: 0},
            {x: lane.x + lane.width * 0.89, y: lane.height * 0.16, phase: 1.8},
          ]
        : [{x: lane.x + lane.width * 0.86, y: lane.height * 0.14, phase: 0.6}];

    for (const pos of positions) {
      const swingAngle = reducedMotion
        ? 0
        : Math.sin(timeSec * 1.65 + pos.phase) * 0.08;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(swingAngle);

      // Additive warm radial bloom behind brass lantern
      const glowPulse = 0.34 + 0.08 * Math.sin(timeSec * 4.5 + pos.phase);
      const glow = ctx.createRadialGradient(
        0,
        lanternH * 0.5,
        2,
        0,
        lanternH * 0.5,
        lanternH * 0.95,
      );
      glow.addColorStop(0, `rgba(254, 240, 138, ${glowPulse})`);
      glow.addColorStop(0.55, `rgba(245, 158, 11, ${glowPulse * 0.45})`);
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, lanternH * 0.5, lanternH * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Anchor at exact Spec §6.2 pivot (0.50, 0.12)
      ctx.drawImage(
        lanternSource,
        -lanternW * 0.5,
        -lanternH * 0.12,
        lanternW,
        lanternH,
      );
      ctx.restore();
    }
  }

  private drawHunterFlashlightCones(
    ctx: CanvasRenderingContext2D,
    lane: LaneViewportRect,
    players: readonly HunterPlayerState[],
    ghostPose: GhostScreenPose | null,
    beaconActive: boolean,
    timeSec: number,
  ): void {
    const targetX = ghostPose ? ghostPose.x : lane.centerX;
    const targetY = ghostPose ? ghostPose.y - 26 : lane.height * 0.48;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    players.forEach((player, idx) => {
      const avatar = getHunterAvatar(player.avatarId);
      const originX =
        players.length === 1
          ? lane.x + lane.width * 0.24
          : lane.x + ((idx + 0.5) / players.length) * lane.width;
      const originY = lane.height * 0.88;

      const dx = targetX - originX;
      const dy = targetY - originY;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const coneHalfWidth = Math.min(lane.width * 0.28, 44 + player.beamIntensity * 34);

      const baseAlpha = beaconActive ? 0.32 : 0.16;
      const intensity = Math.min(0.68, baseAlpha + player.beamIntensity * 0.46);

      const grad = ctx.createLinearGradient(originX, originY, targetX, targetY);
      grad.addColorStop(0, `${avatar.beamHex}${Math.round(intensity * 255).toString(16).padStart(2, '0')}`);
      grad.addColorStop(0.75, `${avatar.glowHex}26`);
      grad.addColorStop(1, `${avatar.glowHex}00`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(targetX + nx * coneHalfWidth, targetY + ny * coneHalfWidth);
      ctx.lineTo(targetX - nx * coneHalfWidth, targetY - ny * coneHalfWidth);
      ctx.closePath();
      ctx.fill();

      // Soft illuminated spotlight pool around ghost
      if (ghostPose && idx === 0) {
        const poolR = 52 + player.beamIntensity * 34 + Math.sin(timeSec * 3) * 4;
        const spot = ctx.createRadialGradient(
          targetX,
          targetY,
          6,
          targetX,
          targetY,
          poolR,
        );
        spot.addColorStop(0, `rgba(254, 249, 195, ${0.22 + player.beamIntensity * 0.25})`);
        spot.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx.fillStyle = spot;
        ctx.beginPath();
        ctx.arc(targetX, targetY, poolR, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.restore();
  }

  private drawGhostEntity(
    ctx: CanvasRenderingContext2D,
    lane: LaneViewportRect,
    ghost: ActiveGhostEntity,
    pose: GhostScreenPose,
    assets: LoadedGhostHunterAssets | null,
    state: GhostHunterEngineState,
    timeSec: number,
    reducedMotion: boolean,
  ): void {
    const profile = getGhostProfile(ghost.ghostId);
    const spriteImg = assets?.ghosts[ghost.ghostId];
    const sealImg = assets?.props.segel_cahaya;
    const drawSize = Math.round(176 * pose.scale);
    const pivotPxX = drawSize * profile.sprite.pivotX;
    const pivotPxY = drawSize * profile.sprite.pivotY;

    // 1. Soft elliptical ground contact shadow
    const shadowY = pose.y + pose.hopHeightPx + (1 - profile.sprite.pivotY) * drawSize * 0.45;
    const shadowScale = Math.max(0.45, 1 - pose.hopHeightPx / 120);
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    ctx.beginPath();
    ctx.ellipse(
      pose.x,
      shadowY,
      drawSize * 0.26 * shadowScale,
      drawSize * 0.08 * shadowScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();

    // 2. Nenek Mistik (KABUT_JALUR) swirling mist veil behind sprite
    if (ghost.mistVeilRemainingMs > 0) {
      const mistRatio = Math.min(1, ghost.mistVeilRemainingMs / 1500);
      const mistGrad = ctx.createRadialGradient(
        pose.x,
        pose.y - drawSize * 0.2,
        8,
        pose.x,
        pose.y - drawSize * 0.2,
        drawSize * 0.72,
      );
      mistGrad.addColorStop(0, `rgba(45, 212, 191, ${0.42 * mistRatio})`);
      mistGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = mistGrad;
      ctx.beginPath();
      ctx.arc(pose.x, pose.y - drawSize * 0.2, drawSize * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Telegraph warning ring around ghost
    if (ghost.animState === 'telegraph') {
      const progress = Math.min(
        1,
        ghost.telegraphElapsedMs / Math.max(1, ghost.telegraphTotalMs),
      );
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.82)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        pose.x,
        pose.y - drawSize * 0.28,
        drawSize * 0.42,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * (1 - progress),
      );
      ctx.stroke();
      ctx.restore();
    }

    // 4. Transparent Hand-Painted Folklore Ghost Sprite anchored at exact Spec §6.2 Pivot
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.rotationRad);
    ctx.scale(pose.scaleX, pose.scaleY);
    ctx.globalAlpha = Math.max(0, Math.min(1, pose.alpha));

    if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
      ctx.drawImage(spriteImg, -pivotPxX, -pivotPxY, drawSize, drawSize);
    } else {
      // Resilient fallback silhouette while image warms up
      ctx.fillStyle = profile.auraHex;
      ctx.beginPath();
      ctx.arc(0, -drawSize * 0.4, drawSize * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brief 60ms white/emissive hit flash on armor crack or seal impact
    if (ghost.hitFlashSec > 0 && !state.config.sdFriendlyMode) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(254, 249, 195, 0.45)';
      ctx.beginPath();
      ctx.arc(0, -drawSize * 0.35, drawSize * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Spinning 360° Segel Cahaya Mandala on Seal Resolve!
    const sealSource =
      ghost.animState === 'sealed'
        ? this.getRasterizedProp('seal', sealImg)
        : null;
    if (sealSource) {
      const dissolve = 1 - Math.min(1, ghost.resolveRemainingMs / 420);
      const sealSize = drawSize * (0.95 + dissolve * 0.55);
      ctx.save();
      ctx.translate(pose.x, pose.y - drawSize * 0.34);
      ctx.rotate(reducedMotion ? 0 : dissolve * Math.PI * 2.2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, 1 - dissolve * 0.85);
      ctx.drawImage(sealSource, -sealSize * 0.5, -sealSize * 0.5, sealSize, sealSize);
      ctx.restore();
    }

    // 6. Floating Ghost Nameplate + Armor HP Pips (for 2-HP Genderuwo / Boss)
    if (ghost.animState === 'idle_patrol' || ghost.animState === 'telegraph') {
      const labelY = Math.max(24, pose.y - pivotPxY - 10);
      ctx.save();
      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelText = ghost.isBoss
        ? `BOS · ${profile.displayLabel}`
        : profile.displayLabel;
      const tw = ctx.measureText(labelText).width;
      const pillW = Math.min(lane.width - 16, tw + 16);
      ctx.fillStyle = ghost.isBoss
        ? 'rgba(120, 53, 15, 0.88)'
        : 'rgba(6, 17, 33, 0.82)';
      ctx.strokeStyle = ghost.isBoss ? '#FBBF24' : `${profile.auraHex}99`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(pose.x - pillW * 0.5, labelY - 10, pillW, 20, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ghost.isBoss ? '#FEF08A' : '#F8FAFC';
      ctx.fillText(labelText, pose.x, labelY + 0.5);

      // Armor HP pips for multi-HP ghosts (Genderuwo / Boss)
      if (ghost.maxHp > 1) {
        const pipGap = 14;
        const startX = pose.x - ((ghost.maxHp - 1) * pipGap) * 0.5;
        for (let p = 0; p < ghost.maxHp; p++) {
          const px = startX + p * pipGap;
          const py = labelY - 18;
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fillStyle = p < ghost.hp ? '#A3E635' : 'rgba(15, 23, 42, 0.7)';
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    void timeSec;
  }

  private drawForegroundHunters(
    ctx: CanvasRenderingContext2D,
    lane: LaneViewportRect,
    players: readonly HunterPlayerState[],
    assets: LoadedGhostHunterAssets | null,
    timeSec: number,
  ): void {
    const avatarSize = Math.min(
      116,
      Math.max(66, Math.min(lane.width * 0.34, lane.height * 0.27)),
    );

    players.forEach((player, idx) => {
      const profile = getHunterAvatar(player.avatarId);
      const img = assets?.avatars[player.avatarId];
      const cx =
        players.length === 1
          ? lane.x + lane.width * 0.19
          : lane.x + ((idx + 0.5) / players.length) * lane.width;
      const baseY = lane.height * 0.96;

      // Glowing 2.5D Isometric Pedestal Ring
      ctx.save();
      const glow = ctx.createRadialGradient(
        cx,
        baseY - 6,
        4,
        cx,
        baseY - 6,
        avatarSize * 0.55,
      );
      glow.addColorStop(0, `${profile.glowHex}99`);
      glow.addColorStop(1, `${profile.glowHex}00`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 6, avatarSize * 0.45, avatarSize * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Isometric diamond base
      const hw = avatarSize * 0.34;
      const hh = avatarSize * 0.1;
      ctx.fillStyle = profile.pedestalMidHex;
      ctx.strokeStyle = profile.pedestalTopHex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, baseY - hh * 2);
      ctx.lineTo(cx + hw, baseY - hh);
      ctx.lineTo(cx, baseY);
      ctx.lineTo(cx - hw, baseY - hh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hunter Sprite anchored at pivot (0.50, 0.94) with gentle breathing bob
      const bob = Math.sin(timeSec * 2.4 + idx) * 2;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(
          img,
          cx - avatarSize * 0.5,
          baseY - hh - avatarSize * 0.92 + bob,
          avatarSize,
          avatarSize,
        );
      }

      // Streak halo ring around pedestal when Segel Ganda active (Streak >= 2)
      if (player.streak >= 2) {
        ctx.strokeStyle = player.streak >= 5 ? '#FDE047' : '#38BDF8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          baseY - hh,
          hw * 1.15,
          hh * 1.35,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  private drawLaneDividerPillar(
    ctx: CanvasRenderingContext2D,
    x: number,
    height: number,
  ): void {
    const grad = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.85)');
    grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.65)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - 2, 0, 4, height);
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.pool.particles.length; i++) {
      const p = this.pool.particles[i];
      if (!p.active || p.alpha <= 0.01) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPopups(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this.pool.popups.length; i++) {
      const pop = this.pool.popups[i];
      if (!pop.active) continue;
      const ratio = pop.age / pop.maxAge;
      const alpha = ratio < 0.15 ? ratio / 0.15 : Math.max(0, 1 - (ratio - 0.15) / 0.85);
      ctx.globalAlpha = alpha;
      ctx.font = '900 18px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(4, 12, 24, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);

      if (pop.subtext) {
        ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.strokeText(pop.subtext, pop.x, pop.y + 17);
        ctx.fillStyle = '#E0F2FE';
        ctx.fillText(pop.subtext, pop.x, pop.y + 17);
      }
    }
    ctx.restore();
  }

  private drawCountdownOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    remainingMs: number,
  ): void {
    const label =
      remainingMs > 1600
        ? '3'
        : remainingMs > 800
          ? '2'
          : remainingMs > 220
            ? '1'
            : 'MULAI!';
    ctx.save();
    ctx.fillStyle = 'rgba(4, 11, 24, 0.42)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font =
      label === 'MULAI!'
        ? '900 54px "Plus Jakarta Sans", system-ui, sans-serif'
        : '900 76px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.95)';
    ctx.strokeText(label, width * 0.5, height * 0.46);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(label, width * 0.5, height * 0.46);
    ctx.restore();
  }

  private drawWaveClearOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    wave: number,
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 14, 28, 0.46)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(6, 78, 59, 0.95)';
    ctx.strokeText(`GELOMBANG ${wave} SELESAI!`, width * 0.5, height * 0.44);
    ctx.fillStyle = '#A7F3D0';
    ctx.fillText(`GELOMBANG ${wave} SELESAI!`, width * 0.5, height * 0.44);

    ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#FEF3C7';
    ctx.fillText(
      'Energi lentera terisi ulang · Bersiap gelombang berikutnya...',
      width * 0.5,
      height * 0.54,
    );
    ctx.restore();
  }
}
