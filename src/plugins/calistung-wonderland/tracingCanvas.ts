import type {CalistungGlyph, GlyphStroke} from './calistungGlyphs';
import type {NormalizedPoint, TracingStrokeProgress} from './engine';

export interface TracingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const RAINBOW_COLORS = [
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#0EA5E9',
  '#6366F1',
  '#EC4899',
] as const;

export function spawnTracingSparkles(
  particles: TracingParticle[],
  normX: number,
  normY: number,
  count: number,
  speedScale = 1,
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = (0.12 + Math.random() * 0.24) * speedScale;
    particles.push({
      x: normX,
      y: normY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.06,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.35,
      size: 4 + Math.random() * 5,
      color: RAINBOW_COLORS[Math.floor(Math.random() * RAINBOW_COLORS.length)],
    });
  }
}

export function stepTracingParticles(
  particles: TracingParticle[],
  dtSec: number,
): void {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life += dtSec;
    if (pt.life >= pt.maxLife) {
      particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dtSec;
    pt.y += pt.vy * dtSec;
    pt.vy += 0.25 * dtSec;
  }
}

function drawSmoothPolyline(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<NormalizedPoint>,
  size: number,
): void {
  if (pts.length === 0) return;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x * size, pts[0].y * size, 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x * size, pts[0].y * size);
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = ((pts[i].x + pts[i + 1].x) * 0.5) * size;
    const midY = ((pts[i].y + pts[i + 1].y) * 0.5) * size;
    ctx.quadraticCurveTo(pts[i].x * size, pts[i].y * size, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x * size, last.y * size);
  ctx.stroke();
}

function strokeToNormPoints(stroke: GlyphStroke): NormalizedPoint[] {
  return stroke.points.map(([x, y]) => ({x, y}));
}

function samplePointAlongStroke(
  stroke: GlyphStroke,
  tNorm: number,
): {x: number; y: number; angleRad: number} {
  const pts = stroke.points;
  if (pts.length === 0) return {x: 0.5, y: 0.5, angleRad: 0};
  if (pts.length === 1) return {x: pts[0][0], y: pts[0][1], angleRad: 0};

  const lengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lengths.push(total);
  }
  if (total <= 0.0001) return {x: pts[0][0], y: pts[0][1], angleRad: 0};

  const target = Math.max(0, Math.min(1, tNorm)) * total;
  for (let i = 1; i < lengths.length; i++) {
    if (target <= lengths[i] || i === lengths.length - 1) {
      const segLen = Math.max(0.0001, lengths[i] - lengths[i - 1]);
      const localT = (target - lengths[i - 1]) / segLen;
      const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * localT;
      const y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * localT;
      const angleRad = Math.atan2(
        pts[i][1] - pts[i - 1][1],
        pts[i][0] - pts[i - 1][0],
      );
      return {x, y, angleRad};
    }
  }
  return {x: pts[0][0], y: pts[0][1], angleRad: 0};
}

function drawMascotBee(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scale: number,
  timeSec: number,
  reducedMotion: boolean,
): void {
  ctx.save();
  ctx.translate(px, py);
  const bob = reducedMotion ? 0 : Math.sin(timeSec * 6) * 2.5;
  ctx.translate(0, bob);

  // Drop shadow on canvas
  ctx.fillStyle = 'rgba(15, 27, 45, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 15 * scale, 10 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering translucent wings
  const wingFlap = reducedMotion ? 0.25 : Math.sin(timeSec * 24) * 0.35;
  ctx.save();
  ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 1.5 * scale;

  ctx.save();
  ctx.translate(-5 * scale, -8 * scale);
  ctx.rotate(-0.4 + wingFlap);
  ctx.beginPath();
  ctx.ellipse(0, -6 * scale, 5.5 * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(5 * scale, -8 * scale);
  ctx.rotate(0.4 - wingFlap);
  ctx.beginPath();
  ctx.ellipse(0, -6 * scale, 5.5 * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // 3D-shaded plump honeybee body
  const bodyGrad = ctx.createRadialGradient(
    -3 * scale,
    -3 * scale,
    2 * scale,
    0,
    0,
    13 * scale,
  );
  bodyGrad.addColorStop(0, '#FEF08A');
  bodyGrad.addColorStop(0.55, '#FACC15');
  bodyGrad.addColorStop(1, '#CA8A04');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#422006';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stripes
  ctx.fillStyle = '#422006';
  ctx.fillRect(-5 * scale, -8 * scale, 3 * scale, 16 * scale);
  ctx.fillRect(0.5 * scale, -8 * scale, 3 * scale, 16 * scale);

  // Cute face on right side
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(7 * scale, -2 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(7.6 * scale, -2.6 * scale, 0.7 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheek
  ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
  ctx.beginPath();
  ctx.arc(6 * scale, 2.5 * scale, 2.2 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export interface RenderTracingCanvasParams {
  ctx: CanvasRenderingContext2D;
  size: number;
  glyph: CalistungGlyph;
  progress: TracingStrokeProgress;
  particles: readonly TracingParticle[];
  timeSec: number;
  demoActive: boolean;
  demoProgressNorm: number; // 0..1 across active stroke
  reducedMotion: boolean;
  gentleOffPath: boolean;
}

export function renderTracingCanvas(params: RenderTracingCanvasParams): void {
  const {
    ctx,
    size,
    glyph,
    progress,
    particles,
    timeSec,
    demoActive,
    demoProgressNorm,
    reducedMotion,
    gentleOffPath,
  } = params;

  ctx.clearRect(0, 0, size, size);

  // 1. Warm lined notebook paper backdrop (Indonesian Buku Garis Tiga feel)
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, size, size);

  const lineYs = [0.18, 0.5, 0.82];
  ctx.save();
  ctx.lineWidth = 1.5;
  lineYs.forEach((ny, idx) => {
    ctx.strokeStyle = idx === 1 ? 'rgba(59, 130, 246, 0.25)' : 'rgba(203, 213, 225, 0.65)';
    ctx.setLineDash(idx === 1 ? [8, 6] : []);
    ctx.beginPath();
    ctx.moveTo(size * 0.06, size * ny);
    ctx.lineTo(size * 0.94, size * ny);
    ctx.stroke();
  });
  ctx.restore();

  const trackWidth = Math.max(36, Math.min(54, size * 0.135));
  const rainbowGrad = ctx.createLinearGradient(0, 0, size, size);
  rainbowGrad.addColorStop(0, '#F43F5E');
  rainbowGrad.addColorStop(0.22, '#F59E0B');
  rainbowGrad.addColorStop(0.45, '#10B981');
  rainbowGrad.addColorStop(0.68, '#0EA5E9');
  rainbowGrad.addColorStop(1, '#8B5CF6');

  // 2. Draw all base glyph track roads (soft shadow + asphalt road + dashed center)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  glyph.strokes.forEach((stroke, sIdx) => {
    const pts = strokeToNormPoints(stroke);
    const isActive = sIdx === progress.activeStrokeIndex && !progress.isGlyphComplete;
    const isDone = progress.completedStrokes[sIdx];

    if (stroke.isDot) {
      const dp = pts[0];
      const dotR = trackWidth * 0.42;
      ctx.fillStyle = isDone ? rainbowGrad : isActive ? '#E2E8F0' : '#F1F5F9';
      ctx.beginPath();
      ctx.arc(dp.x * size, dp.y * size, dotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = isDone ? '#FFFFFF' : isActive ? '#0F766E' : '#CBD5E1';
      ctx.stroke();
      return;
    }

    // Track outer border for 2.5D recessed groove
    ctx.strokeStyle = isActive
      ? gentleOffPath
        ? 'rgba(245, 158, 11, 0.35)'
        : 'rgba(27, 79, 216, 0.22)'
      : 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = trackWidth + 8;
    drawSmoothPolyline(ctx, pts, size);

    // Track cushioned inner road
    ctx.strokeStyle = isDone ? '#F8FAFC' : isActive ? '#EEF2FF' : '#F1F5F9';
    ctx.lineWidth = trackWidth;
    drawSmoothPolyline(ctx, pts, size);

    // Center dashed guide line for uncompleted strokes
    if (!isDone) {
      ctx.save();
      ctx.strokeStyle = isActive ? '#64748B' : '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 10]);
      if (isActive && !reducedMotion) {
        ctx.lineDashOffset = -timeSec * 22;
      }
      drawSmoothPolyline(ctx, pts, size);
      ctx.restore();
    }
  });
  ctx.restore();

  // 3. Draw Completed Strokes in Glowing Rainbow Ribbon!
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  glyph.strokes.forEach((stroke, sIdx) => {
    if (!progress.completedStrokes[sIdx]) return;
    if (stroke.isDot) {
      const dp = stroke.points[0];
      ctx.fillStyle = rainbowGrad;
      ctx.beginPath();
      ctx.arc(dp[0] * size, dp[1] * size, trackWidth * 0.42, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const pts = strokeToNormPoints(stroke);
    ctx.strokeStyle = rainbowGrad;
    ctx.lineWidth = trackWidth * 0.78;
    drawSmoothPolyline(ctx, pts, size);

    // Glossy inner highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = trackWidth * 0.22;
    drawSmoothPolyline(ctx, pts, size);
  });
  ctx.restore();

  // 4. Draw Active Stroke Checkpoint Progress + Child's Live Rainbow Brush Trail
  if (!progress.isGlyphComplete) {
    const activeDrawn = progress.drawnPaths[progress.activeStrokeIndex] ?? [];
    if (activeDrawn.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = rainbowGrad;
      ctx.lineWidth = trackWidth * 0.66;
      drawSmoothPolyline(ctx, activeDrawn, size);

      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = trackWidth * 0.18;
      drawSmoothPolyline(ctx, activeDrawn, size);
      ctx.restore();
    }

    // Highlight reached checkpoints softly along the active stroke
    if (progress.nextCheckpointIndex > 0 && !progress.isCurrentStrokeDot) {
      const reachedPts = progress.checkpoints.slice(0, progress.nextCheckpointIndex);
      if (reachedPts.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = rainbowGrad;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = trackWidth * 0.76;
        drawSmoothPolyline(ctx, reachedPts, size);
        ctx.restore();
      }
    }

    // Pulsing Emerald Start Beacon on Active Stroke
    const activeStroke = glyph.strokes[progress.activeStrokeIndex];
    if (activeStroke && activeStroke.points.length > 0) {
      const startPt = activeStroke.points[0];
      const pulse = reducedMotion ? 1 : 1 + Math.sin(timeSec * 5) * 0.14;
      const sx = startPt[0] * size;
      const sy = startPt[1] * size;

      // Outer pulse ring
      ctx.save();
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 18 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Solid emerald badge with stroke number
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(sx, sy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        activeStroke.isDot ? '•' : String(progress.activeStrokeIndex + 1),
        sx,
        sy + 0.5,
      );
      ctx.restore();

      // Mascot Bee Guide: flies along path during Demo, or hovers cheerfully at next target checkpoint
      let beeX = sx;
      let beeY = sy - 18;
      if (demoActive) {
        const sample = samplePointAlongStroke(activeStroke, demoProgressNorm);
        beeX = sample.x * size;
        beeY = sample.y * size;
      } else if (
        progress.nextCheckpointIndex > 0 &&
        progress.nextCheckpointIndex < progress.checkpoints.length
      ) {
        const nextCp = progress.checkpoints[progress.nextCheckpointIndex];
        beeX = nextCp.x * size;
        beeY = nextCp.y * size - 16;
      }

      drawMascotBee(
        ctx,
        beeX,
        beeY,
        Math.max(0.85, size / 340),
        timeSec,
        reducedMotion,
      );
    }
  }

  // 5. Render Sparkle Star Particles (if motion enabled)
  if (!reducedMotion && particles.length > 0) {
    ctx.save();
    for (const pt of particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x * size, pt.y * size, pt.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
