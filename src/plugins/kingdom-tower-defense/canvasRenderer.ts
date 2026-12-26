import {drawKtdAssetFallback} from './assetLoader';
import {
  ENEMY_DEFINITIONS,
  getTowerLevelStats,
  LETTERBOX_BG_HEX,
  ROYAL_GOLD_HEX,
  TOWER_DEFINITIONS,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
} from './constants';
import {getMapTheme, samplePathAtDistance, SHARED_PATH_LOOKUP} from './maps';
import type {
  BuildPadDefinition,
  DebugCalibrationState,
  EnemyInstance,
  FloatingTextEffect,
  KingdomDefenseGameState,
  KtdLoadedAssets,
  LightningArcEffect,
  MapThemeDefinition,
  MeteorStrikeEffect,
  ParticleEffect,
  Point2D,
  ProjectileInstance,
  TowerInstance,
  TowerTypeId,
} from './types';

export interface CanvasViewportTransform {
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly dpr: number;
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly stageWidth: number;
  readonly stageHeight: number;
}

export interface RenderFrameOptions {
  readonly hoveredPadId?: string | null;
  readonly previewTowerType?: TowerTypeId | null;
  readonly debugState?: DebugCalibrationState | null;
}

/**
 * Computes aspect-fit 1280x720 virtual coordinate transform with clamped DPR (<= 2)
 * to preserve razor-sharp visuals and locked 60fps across mobile, tablets, and 4K IFPs.
 */
export function computeCanvasViewport(
  cssWidth: number,
  cssHeight: number,
  rawDpr: number = 1,
): CanvasViewportTransform {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  const dpr = Math.min(2, Math.max(1, rawDpr || 1));
  const scale = Math.min(safeW / VIRTUAL_WIDTH, safeH / VIRTUAL_HEIGHT);
  const stageWidth = VIRTUAL_WIDTH * scale;
  const stageHeight = VIRTUAL_HEIGHT * scale;
  const offsetX = (safeW - stageWidth) * 0.5;
  const offsetY = (safeH - stageHeight) * 0.5;

  return {
    cssWidth: safeW,
    cssHeight: safeH,
    dpr,
    scale,
    offsetX,
    offsetY,
    stageWidth,
    stageHeight,
  };
}

/**
 * Converts pointer client coordinates into virtual 1280x720 canvas coordinates.
 * Returns `null` if the pointer is inside the dark obsidian letterbox margin.
 */
export function clientToVirtualPoint(
  clientX: number,
  clientY: number,
  canvasRect: Pick<DOMRect, 'left' | 'top'>,
  viewport: CanvasViewportTransform,
  clampToStage: boolean = false,
): Point2D | null {
  const localX = clientX - canvasRect.left;
  const localY = clientY - canvasRect.top;
  const vx = (localX - viewport.offsetX) / Math.max(0.0001, viewport.scale);
  const vy = (localY - viewport.offsetY) / Math.max(0.0001, viewport.scale);

  if (clampToStage) {
    return {
      x: Math.max(0, Math.min(VIRTUAL_WIDTH, vx)),
      y: Math.max(0, Math.min(VIRTUAL_HEIGHT, vy)),
    };
  }

  if (vx < 0 || vx > VIRTUAL_WIDTH || vy < 0 || vy > VIRTUAL_HEIGHT) {
    return null;
  }

  return {x: vx, y: vy};
}

/**
 * Maps a virtual 1280x720 coordinate into CSS pixel coordinates inside the canvas wrapper.
 * Used by contextual React overlays (like `BuildActionMenu`) to anchor precisely over pads.
 */
export function virtualToCssPoint(
  vx: number,
  vy: number,
  viewport: CanvasViewportTransform,
): Point2D {
  return {
    x: viewport.offsetX + vx * viewport.scale,
    y: viewport.offsetY + vy * viewport.scale,
  };
}

/**
 * Synchronizes backing canvas resolution to CSS box × DPR only when dimensions change.
 */
export function syncCanvasResolution(
  canvas: HTMLCanvasElement,
  viewport: CanvasViewportTransform,
): void {
  const targetW = Math.round(viewport.cssWidth * viewport.dpr);
  const targetH = Math.round(viewport.cssHeight * viewport.dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

function drawMapBackdrop(
  ctx: CanvasRenderingContext2D,
  theme: MapThemeDefinition,
  assets: KtdLoadedAssets | null,
): void {
  const mapImg = assets?.images[theme.assetKey];
  if (mapImg && mapImg.naturalWidth > 0) {
    ctx.drawImage(mapImg, 0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    return;
  }

  // Graceful offline fallback vector map if .webp failed to load
  const grad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_HEIGHT);
  grad.addColorStop(0, theme.fallbackGradient[0]);
  grad.addColorStop(1, theme.fallbackGradient[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

  // Stylized fallback dirt road along S-curve waypoints
  if (theme.waypoints.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = 'rgba(15, 27, 45, 0.35)';
    ctx.lineWidth = 68;
    ctx.beginPath();
    ctx.moveTo(theme.waypoints[0].x, theme.waypoints[0].y);
    for (let i = 1; i < theme.waypoints.length; i++) {
      ctx.lineTo(theme.waypoints[i].x, theme.waypoints[i].y);
    }
    ctx.stroke();

    ctx.strokeStyle = theme.pathColorHex;
    ctx.lineWidth = 54;
    ctx.stroke();
    ctx.restore();
  }

  // Fallback stone pad discs
  for (const pad of theme.pads) {
    ctx.save();
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y, pad.radius, pad.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPrepEntryChevrons(
  ctx: CanvasRenderingContext2D,
  pulseTime: number,
): void {
  ctx.save();
  const baseOffset = (pulseTime * 54) % 96;
  for (let i = 0; i < 4; i++) {
    const dist = 36 + baseOffset + i * 96;
    const pose = samplePathAtDistance(dist, SHARED_PATH_LOOKUP);
    const angle = Math.atan2(pose.dirY, pose.dirX);
    const alpha = 0.25 + 0.45 * Math.sin((pulseTime * 3 + i * 0.8) % Math.PI);

    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(angle);
    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(6, 0);
    ctx.lineTo(-10, 10);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawBuildPadsOverlay(
  ctx: CanvasRenderingContext2D,
  state: KingdomDefenseGameState,
  pads: readonly BuildPadDefinition[],
  hoveredPadId: string | null,
  previewTowerType: TowerTypeId | null = null,
): void {
  const occupiedMap = new Map<string, TowerInstance>();
  for (const tower of state.towers) {
    occupiedMap.set(tower.padId, tower);
  }

  const pulse = 0.5 + 0.5 * Math.sin(state.castleShieldPulseTime * 3.4);

  for (const pad of pads) {
    const tower = occupiedMap.get(pad.id);
    const isSelected = state.selectedPadId === pad.id;
    const isHovered = hoveredPadId === pad.id;

    // Range preview circle when an existing tower pad is selected (+ faint next-level upgrade reach)
    if (tower && isSelected) {
      const def = TOWER_DEFINITIONS[tower.type];
      const stats = getTowerLevelStats(tower.type, tower.level);
      ctx.save();
      ctx.fillStyle = `${def.accentHex}1F`;
      ctx.strokeStyle = `${def.accentHex}CC`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, stats.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (tower.level < 3) {
        const nextStats = getTowerLevelStats(
          tower.type,
          (tower.level + 1) as 2 | 3,
        );
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.58)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(tower.x, tower.y, nextStats.range, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Live build range preview when player previews a tower on an empty pad
    if (!tower && isSelected && previewTowerType) {
      const previewDef = TOWER_DEFINITIONS[previewTowerType];
      const lv1 = previewDef.levels[0];
      ctx.save();
      ctx.fillStyle = `${previewDef.accentHex}22`;
      ctx.strokeStyle = `${previewDef.accentHex}E0`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, lv1.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (!tower) {
      // Subtle empty build slot invitation ring
      ctx.save();
      const ringAlpha = isSelected
        ? 0.96
        : isHovered
          ? 0.82
          : state.phase === 'prep'
            ? 0.45 + pulse * 0.28
            : 0.28 + pulse * 0.14;
      ctx.strokeStyle = isSelected
        ? '#FDE047'
        : `rgba(245, 158, 11, ${ringAlpha.toFixed(3)})`;
      ctx.lineWidth = isSelected ? 4 : isHovered ? 3 : 2.2;
      ctx.beginPath();
      ctx.ellipse(
        pad.x,
        pad.y,
        pad.radius * (isSelected ? 1.06 : 0.96),
        pad.radius * 0.68 * (isSelected ? 1.06 : 0.96),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();

      if (isSelected || isHovered || state.phase === 'prep') {
        ctx.fillStyle = isSelected
          ? 'rgba(245, 158, 11, 0.28)'
          : 'rgba(15, 27, 45, 0.34)';
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isSelected ? '#FEF08A' : '#FDE68A';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pad.x - 6, pad.y);
        ctx.lineTo(pad.x + 6, pad.y);
        ctx.moveTo(pad.x, pad.y - 6);
        ctx.lineTo(pad.x, pad.y + 6);
        ctx.stroke();
      }
      ctx.restore();
    } else if (isSelected || isHovered) {
      // Selection highlight under existing tower
      ctx.save();
      ctx.strokeStyle = isSelected ? '#FDE047' : 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = isSelected ? 3.5 : 2.2;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 4, pad.radius * 1.04, pad.radius * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawCastleWithShield(
  ctx: CanvasRenderingContext2D,
  state: KingdomDefenseGameState,
  theme: MapThemeDefinition,
  assets: KtdLoadedAssets | null,
): void {
  const castle = theme.castle;
  const img = assets?.images.propCastle;

  // Ground contact shadow beneath castle
  ctx.save();
  ctx.fillStyle = 'rgba(10, 18, 32, 0.34)';
  ctx.beginPath();
  ctx.ellipse(castle.x, castle.y + 24, castle.renderWidth * 0.42, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Castle sprite anchored bottom-center on stone platform
  const drawX = castle.x - castle.renderWidth * 0.5;
  const drawY = castle.y - castle.renderHeight + 46;
  if (img && img.naturalWidth > 0) {
    ctx.drawImage(img, drawX, drawY, castle.renderWidth, castle.renderHeight);
  } else {
    drawKtdAssetFallback(
      ctx,
      'propCastle',
      castle.x,
      castle.y - 48,
      castle.renderWidth * 0.85,
      castle.renderHeight * 0.85,
    );
  }

  // Pulsing Crystal Shield Dome (rendered procedurally via Canvas per V2.2 spec)
  const hpRatio = state.hp / Math.max(1, state.maxHp);
  const pulse = Math.sin(state.castleShieldPulseTime * 2.7);
  const shieldRadius = castle.shieldRadius + pulse * 3.5;

  const isHit = state.castleHitFlashSec > 0;
  const shieldColor = isHit
    ? '#EF4444'
    : hpRatio <= 0.25
      ? '#EF4444'
      : hpRatio <= 0.5
        ? '#F59E0B'
        : theme.shieldTintHex;

  ctx.save();
  const domeGrad = ctx.createRadialGradient(
    castle.shieldCenterX - 18,
    castle.shieldCenterY - 22,
    shieldRadius * 0.15,
    castle.shieldCenterX,
    castle.shieldCenterY,
    shieldRadius,
  );
  domeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
  domeGrad.addColorStop(0.68, `${shieldColor}18`);
  domeGrad.addColorStop(0.92, `${shieldColor}48`);
  domeGrad.addColorStop(1, `${shieldColor}8C`);

  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(castle.shieldCenterX, castle.shieldCenterY, shieldRadius, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glowing rim arc
  ctx.strokeStyle = isHit ? '#FCA5A5' : shieldColor;
  ctx.lineWidth = isHit ? 4 : 2.6;
  ctx.globalAlpha = isHit ? 0.92 : 0.58 + 0.18 * (0.5 + 0.5 * pulse);
  ctx.beginPath();
  ctx.arc(castle.shieldCenterX, castle.shieldCenterY, shieldRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting rune highlight arc
  const arcStart = (state.castleShieldPulseTime * 0.9) % (Math.PI * 2);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.arc(
    castle.shieldCenterX,
    castle.shieldCenterY,
    shieldRadius - 4,
    arcStart,
    arcStart + 1.05,
  );
  ctx.stroke();
  ctx.restore();

  // Compact in-world HP bar if damaged
  if (state.hp < state.maxHp && state.phase === 'wave') {
    const barW = 92;
    const barH = 8;
    const bx = castle.shieldCenterX - barW * 0.5;
    const by = castle.shieldCenterY - shieldRadius - 16;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 27, 45, 0.85)';
    ctx.beginPath();
    ctx.roundRect(bx - 2, by - 2, barW + 4, barH + 4, 6);
    ctx.fill();

    ctx.fillStyle = hpRatio > 0.5 ? '#10B981' : hpRatio > 0.25 ? '#F59E0B' : '#EF4444';
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(0, barW * hpRatio), barH, 4);
    ctx.fill();
    ctx.restore();
  }
}

function drawTowerEntity(
  ctx: CanvasRenderingContext2D,
  tower: TowerInstance,
  assets: KtdLoadedAssets | null,
): void {
  const def = TOWER_DEFINITIONS[tower.type];
  const img = assets?.images[def.assetKey];
  const levelScale = tower.level === 3 ? 1.13 : tower.level === 2 ? 1.06 : 1.0;
  const spriteSize = 104 * levelScale;

  // Ground contact shadow
  ctx.save();
  ctx.fillStyle = 'rgba(10, 18, 32, 0.34)';
  ctx.beginPath();
  ctx.ellipse(tower.x, tower.y + 12, 34 * levelScale, 15 * levelScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Upgrade aura ring for Lv2 and Lv3
  if (tower.level >= 2) {
    const glowAlpha = 0.38 + 0.22 * Math.sin(tower.pulsePhase);
    ctx.strokeStyle =
      tower.level === 3
        ? `rgba(250, 204, 21, ${glowAlpha.toFixed(3)})`
        : `rgba(226, 232, 240, ${glowAlpha.toFixed(3)})`;
    ctx.lineWidth = tower.level === 3 ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.ellipse(tower.x, tower.y + 10, 38 * levelScale, 20 * levelScale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Procedural aura for symmetrical Ice / Lightning towers
  if (tower.type === 'ice' || tower.type === 'lightning') {
    const auraPulse = 0.5 + 0.5 * Math.sin(tower.pulsePhase * 1.15);
    const auraR = 26 + auraPulse * 8;
    const auraGrad = ctx.createRadialGradient(
      tower.x,
      tower.y - 42,
      4,
      tower.x,
      tower.y - 42,
      auraR,
    );
    auraGrad.addColorStop(0, `${def.accentHex}66`);
    auraGrad.addColorStop(1, `${def.accentHex}00`);
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(tower.x, tower.y - 42, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Recoil squash-and-stretch on shot
  const recoilT = Math.max(0, Math.min(1, tower.recoilTimerSec / 0.22));
  const recoilWave = Math.sin(recoilT * Math.PI);
  const squashX = 1 + recoilWave * 0.14;
  const squashY = 1 - recoilWave * 0.12;
  const flipX = def.flipTowardsTarget ? tower.facingSign : 1;

  // Anchor at bottom-center `(tower.x, tower.y + 16)`
  ctx.translate(tower.x, tower.y + 16);
  ctx.scale(flipX * squashX, squashY);

  if (img && img.naturalWidth > 0) {
    ctx.drawImage(img, -spriteSize * 0.5, -spriteSize, spriteSize, spriteSize);
  } else {
    drawKtdAssetFallback(ctx, def.assetKey, 0, -spriteSize * 0.5, spriteSize, spriteSize);
  }
  ctx.restore();

  // Crisp Level Stars badge below tower base
  ctx.save();
  const starSpacing = 12;
  const startX = tower.x - ((tower.level - 1) * starSpacing) * 0.5;
  const starY = tower.y + 23;
  for (let s = 0; s < tower.level; s++) {
    const sx = startX + s * starSpacing;
    ctx.fillStyle = '#0F1B2D';
    ctx.beginPath();
    ctx.arc(sx, starY, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tower.level === 3 ? '#FDE047' : ROYAL_GOLD_HEX;
    ctx.beginPath();
    ctx.arc(sx, starY, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemyEntity(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyInstance,
  assets: KtdLoadedAssets | null,
): void {
  const def = ENEMY_DEFINITIONS[enemy.type];
  const img = assets?.images[def.assetKey];
  const baseSize = 68 * def.renderScale;

  // Procedural motion offsets by enemy archetype
  let offsetY = def.flyOffsetY;
  let scaleX = 1;
  let scaleY = 1;
  let tiltRad = 0;

  if (def.animationStyle === 'bounce') {
    const hop = Math.abs(Math.sin(enemy.animTime * 6.8));
    offsetY -= hop * 9.5;
    scaleX = 1 + (0.5 - hop) * 0.16;
    scaleY = 1 - (0.5 - hop) * 0.16;
  } else if (def.animationStyle === 'vibrate') {
    offsetY += Math.sin(enemy.animTime * 28) * 2.2;
    tiltRad = Math.sin(enemy.animTime * 14) * 0.035;
  } else if (def.animationStyle === 'hover') {
    // Bat hovers along S-curve at y - 22px + smooth wing bob
    offsetY += Math.sin(enemy.animTime * 9.5) * 5.5;
  } else if (def.animationStyle === 'heavy') {
    const stomp = Math.abs(Math.sin(enemy.animTime * 4.2));
    offsetY -= stomp * 4.5;
    tiltRad = Math.sin(enemy.animTime * 4.2) * 0.045;
  }

  // Ground contact shadow (extra visible under flying Bat!)
  ctx.save();
  const isFlying = def.flyOffsetY < 0;
  const shadowRadiusX = (isFlying ? 20 : 24) * def.renderScale;
  const shadowRadiusY = (isFlying ? 8.5 : 10) * def.renderScale;
  ctx.fillStyle = isFlying ? 'rgba(10, 18, 32, 0.44)' : 'rgba(10, 18, 32, 0.3)';
  ctx.beginPath();
  ctx.ellipse(enemy.x, enemy.y + 8, shadowRadiusX, shadowRadiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Slow frost halo if chilled by Ice tower
  if (enemy.slowRemainingSec > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(
      enemy.x,
      enemy.y + 6,
      28 * def.renderScale,
      12 * def.renderScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Sprite draw with MANDATORY V2.2 Horizontal Flip Rule:
  // All enemy sprites face LEFT by default -> flip with scale(-1, 1) when moving RIGHT (dirX > 0)!
  const flipX = enemy.dirX > 0 ? -1 : 1;
  const anchorY = enemy.y + 10 + offsetY;

  ctx.save();
  ctx.translate(enemy.x, anchorY);
  if (tiltRad !== 0) {
    ctx.rotate(tiltRad * flipX);
  }
  ctx.scale(flipX * scaleX, scaleY);

  if (img && img.naturalWidth > 0) {
    ctx.drawImage(img, -baseSize * 0.5, -baseSize, baseSize, baseSize);
  } else {
    drawKtdAssetFallback(ctx, def.assetKey, 0, -baseSize * 0.5, baseSize, baseSize);
  }

  // Bright hit flash overlay
  if (enemy.hitFlashSec > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.arc(0, -baseSize * 0.5, baseSize * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Health Bar (shown when damaged or always on Boss Golem)
  if (enemy.hp < enemy.maxHp || enemy.type === 'golem') {
    const hpRatio = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));
    const barW = enemy.type === 'golem' ? 68 : 44;
    const barH = enemy.type === 'golem' ? 7 : 5;
    const bx = enemy.x - barW * 0.5;
    const by = anchorY - baseSize - 8;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 27, 45, 0.85)';
    ctx.beginPath();
    ctx.roundRect(bx - 1.5, by - 1.5, barW + 3, barH + 3, 4);
    ctx.fill();

    ctx.fillStyle =
      hpRatio > 0.55 ? '#22C55E' : hpRatio > 0.28 ? '#F59E0B' : '#EF4444';
    ctx.beginPath();
    ctx.roundRect(bx, by, barW * hpRatio, barH, 3);
    ctx.fill();
    ctx.restore();
  }
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: readonly ProjectileInstance[],
): void {
  for (const proj of projectiles) {
    const angle = Math.atan2(proj.targetY - proj.y, proj.targetX - proj.x);
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(angle);

    if (proj.kind === 'arrow') {
      // Glowing wind trail + crisp arrow shaft
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(4, -4.5);
      ctx.lineTo(4, 4.5);
      ctx.closePath();
      ctx.fill();
    } else if (proj.kind === 'ice') {
      // Crystalline ice shard diamond
      ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#CFFAFE';
      ctx.strokeStyle = '#06B6D4';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(0, -5.5);
      ctx.lineTo(-9, 0);
      ctx.lineTo(0, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Fiery cannonball with glowing tail
      const grad = ctx.createRadialGradient(-2, 0, 1, 0, 0, 11);
      grad.addColorStop(0, '#FEF08A');
      grad.addColorStop(0.5, '#F97316');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(1, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawLightningArcs(
  ctx: CanvasRenderingContext2D,
  arcs: readonly LightningArcEffect[],
): void {
  for (const arc of arcs) {
    if (arc.points.length < 2) continue;
    const alpha = Math.max(0, Math.min(1, arc.remainingSec / Math.max(0.01, arc.durationSec)));

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const buildZigZagPath = () => {
      ctx.beginPath();
      ctx.moveTo(arc.points[0].x, arc.points[0].y);
      for (let i = 1; i < arc.points.length; i++) {
        const a = arc.points[i - 1];
        const b = arc.points[i];
        const segments = 4;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;

        for (let s = 1; s < segments; s++) {
          const t = s / segments;
          const jitter = Math.sin((s * 7 + i * 13 + arc.remainingSec * 65)) * 11;
          ctx.lineTo(a.x + dx * t + nx * jitter, a.y + dy * t + ny * jitter);
        }
        ctx.lineTo(b.x, b.y);
      }
    };

    // Outer plasma glow
    ctx.strokeStyle = `rgba(192, 132, 252, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = 7;
    buildZigZagPath();
    ctx.stroke();

    // Inner bright electric core
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.6;
    buildZigZagPath();
    ctx.stroke();

    ctx.restore();
  }
}

function drawMeteorStrikes(
  ctx: CanvasRenderingContext2D,
  strikes: readonly MeteorStrikeEffect[],
): void {
  for (const strike of strikes) {
    ctx.save();
    if (strike.progress < 1) {
      const t = Math.max(0, Math.min(1, strike.progress));
      const curX = strike.startX + (strike.targetX - strike.startX) * t;
      const curY = strike.startY + (strike.targetY - strike.startY) * t;
      const tailX = strike.startX + (strike.targetX - strike.startX) * Math.max(0, t - 0.25);
      const tailY = strike.startY + (strike.targetY - strike.startY) * Math.max(0, t - 0.25);

      // Ground target ring
      ctx.strokeStyle = `rgba(251, 146, 60, ${(0.35 + t * 0.5).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(
        strike.targetX,
        strike.targetY,
        46 * (1 - t * 0.45),
        22 * (1 - t * 0.45),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();

      // Fiery meteor streak
      const trailGrad = ctx.createLinearGradient(tailX, tailY, curX, curY);
      trailGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
      trailGrad.addColorStop(0.6, 'rgba(251, 146, 60, 0.85)');
      trailGrad.addColorStop(1, '#FEF08A');
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(curX, curY);
      ctx.stroke();

      // Glowing meteor core
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(curX, curY, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Impact shockwave ring
      const afterT = Math.min(1, (strike.progress - 1) / 0.38);
      const alpha = Math.max(0, 1 - afterT);
      const shockR = 26 + afterT * 88;
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha.toFixed(3)})`;
      ctx.fillStyle = `rgba(249, 115, 22, ${(alpha * 0.28).toFixed(3)})`;
      ctx.lineWidth = 5 * alpha;
      ctx.beginPath();
      ctx.arc(strike.targetX, strike.targetY, shockR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: readonly ParticleEffect[],
): void {
  for (const pt of particles) {
    const alpha = Math.max(0, Math.min(1, pt.remainingSec / Math.max(0.01, pt.durationSec)));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.colorHex;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: readonly FloatingTextEffect[],
): void {
  for (const ft of texts) {
    const alpha = Math.max(0, Math.min(1, ft.remainingSec / Math.max(0.01, ft.durationSec * 0.65)));
    const fontSize = Math.round(20 * ft.scale);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(15, 27, 45, 0.92)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.colorHex;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

/**
 * Hidden Map Calibration Overlay rendered ONLY when `?debugMap=1` is active.
 */
function drawDebugCalibrationOverlay(
  ctx: CanvasRenderingContext2D,
  debugState: DebugCalibrationState,
): void {
  ctx.save();

  // Subtle 100px virtual coordinate grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.font = '600 11px monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let x = 100; x < VIRTUAL_WIDTH; x += 100) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIRTUAL_HEIGHT);
    ctx.stroke();
    ctx.fillText(`${x}`, x + 3, 14);
  }
  for (let y = 100; y < VIRTUAL_HEIGHT; y += 100) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIRTUAL_WIDTH, y);
    ctx.stroke();
    ctx.fillText(`${y}`, 4, y - 3);
  }

  // Calibrated Waypoints polyline
  if (debugState.waypoints.length > 0) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(debugState.waypoints[0].x, debugState.waypoints[0].y);
    for (let i = 1; i < debugState.waypoints.length; i++) {
      ctx.lineTo(debugState.waypoints[i].x, debugState.waypoints[i].y);
    }
    ctx.stroke();

    debugState.waypoints.forEach((pt, idx) => {
      ctx.fillStyle = '#0EA5E9';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 11px monospace';
      ctx.fillText(`W${idx}`, pt.x + 8, pt.y - 6);
    });
  }

  // Calibrated 9 Build Pads
  debugState.pads.forEach((pt, idx) => {
    ctx.strokeStyle = '#F59E0B';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 12px monospace';
    ctx.fillText(`P${idx + 1} (${Math.round(pt.x)},${Math.round(pt.y)})`, pt.x - 36, pt.y + 4);
  });

  // Calibrated Castle Anchor
  const c = debugState.castle;
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(c.x - 18, c.y);
  ctx.lineTo(c.x + 18, c.y);
  ctx.moveTo(c.x, c.y - 18);
  ctx.lineTo(c.x, c.y + 18);
  ctx.stroke();
  ctx.fillStyle = '#FCA5A5';
  ctx.font = '700 12px monospace';
  ctx.fillText(`CASTLE (${Math.round(c.x)},${Math.round(c.y)})`, c.x - 64, c.y - 22);

  // Live Pointer Crosshair
  if (debugState.hoverPoint) {
    const hp = debugState.hoverPoint;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hp.x, 0);
    ctx.lineTo(hp.x, VIRTUAL_HEIGHT);
    ctx.moveTo(0, hp.y);
    ctx.lineTo(VIRTUAL_WIDTH, hp.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const label = `(${Math.round(hp.x)}, ${Math.round(hp.y)})`;
    const lx = Math.min(VIRTUAL_WIDTH - 108, hp.x + 12);
    const ly = Math.max(24, hp.y - 14);
    ctx.fillStyle = 'rgba(15, 27, 45, 0.9)';
    ctx.fillRect(lx - 4, ly - 14, 96, 20);
    ctx.fillStyle = '#34D399';
    ctx.font = '700 12px monospace';
    ctx.fillText(label, lx, ly);
  }

  ctx.restore();
}

type WorldRenderable =
  | {kind: 'castle'; sortY: number}
  | {kind: 'tower'; sortY: number; tower: TowerInstance}
  | {kind: 'enemy'; sortY: number; enemy: EnemyInstance};

/**
 * Main 60fps Hybrid 2.5D Canvas Renderer for "Benteng Penjaga!".
 * Uses obsidian letterbox `#0F1B2D`, `1280x720` aspect-fit coordinate space,
 * DPR scaling, high-quality image smoothing, Y-depth sorting, and procedural VFX.
 */
export function renderKingdomDefenseFrame(
  ctx: CanvasRenderingContext2D,
  state: KingdomDefenseGameState,
  assets: KtdLoadedAssets | null,
  viewport: CanvasViewportTransform,
  options?: RenderFrameOptions,
): void {
  const theme = getMapTheme(state.mapId);

  ctx.save();
  ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Obsidian letterbox background
  ctx.fillStyle = LETTERBOX_BG_HEX;
  ctx.fillRect(0, 0, viewport.cssWidth, viewport.cssHeight);

  // 2. Enter clipped virtual 1280x720 stage with optional screen shake
  ctx.save();
  ctx.beginPath();
  ctx.rect(viewport.offsetX, viewport.offsetY, viewport.stageWidth, viewport.stageHeight);
  ctx.clip();

  let shakeX = 0;
  let shakeY = 0;
  if (state.screenShakeSec > 0 && state.screenShakeIntensity > 0) {
    const t = state.castleShieldPulseTime * 55;
    const damp = Math.min(1, state.screenShakeSec * 2.4);
    shakeX = Math.sin(t * 1.7) * state.screenShakeIntensity * damp;
    shakeY = Math.cos(t * 2.3) * state.screenShakeIntensity * 0.8 * damp;
  }

  ctx.translate(viewport.offsetX + shakeX * viewport.scale, viewport.offsetY + shakeY * viewport.scale);
  ctx.scale(viewport.scale, viewport.scale);

  // 3. Map Terrain Backdrop
  drawMapBackdrop(ctx, theme, assets);

  // 4. Entry direction guide chevrons during Prep phase
  if (state.phase === 'prep') {
    drawPrepEntryChevrons(ctx, state.castleShieldPulseTime);
  }

  // 5. Build Pads & Range Preview Layer
  if (state.phase === 'prep' || state.phase === 'wave') {
    drawBuildPadsOverlay(
      ctx,
      state,
      theme.pads,
      options?.hoveredPadId ?? null,
      options?.previewTowerType ?? null,
    );
  }

  // 6. Y-Sorted 2.5D Entities (Castle, Towers, Enemies)
  const renderables: WorldRenderable[] = [
    {kind: 'castle', sortY: theme.castle.y + 18},
  ];
  for (const tower of state.towers) {
    renderables.push({kind: 'tower', sortY: tower.y + 14, tower});
  }
  for (const enemy of state.enemies) {
    renderables.push({kind: 'enemy', sortY: enemy.y + 10, enemy});
  }
  renderables.sort((a, b) => a.sortY - b.sortY);

  for (const item of renderables) {
    if (item.kind === 'castle') {
      drawCastleWithShield(ctx, state, theme, assets);
    } else if (item.kind === 'tower') {
      drawTowerEntity(ctx, item.tower, assets);
    } else {
      drawEnemyEntity(ctx, item.enemy, assets);
    }
  }

  // 7. Combat Projectiles, Chain Lightning & Meteor Strikes
  drawProjectiles(ctx, state.projectiles);
  drawLightningArcs(ctx, state.lightningArcs);
  drawMeteorStrikes(ctx, state.meteorStrikes);

  // 8. Particles & Floating Combat Texts
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  // 9. Hidden Map Calibration Debug Overlay (`?debugMap=1` only)
  if (options?.debugState?.enabled) {
    drawDebugCalibrationOverlay(ctx, options.debugState);
  }

  ctx.restore();
  ctx.restore();
}
