import * as THREE from 'three';
import type {LccPhase, LccRoundId, TeamVisualStatus} from './engine';
import type {StudioThemePalette} from './lccStageMath';

export interface FloorTextureBundle {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates procedural brushed studio floor albedo & bump textures (0 external files).
 */
export function createStudioFloorTextures(
  theme: StudioThemePalette,
  maxAnisotropy: number,
): FloorTextureBundle {
  const size = 512;

  // 1. Albedo Canvas (sRGB)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    const radial = ctx.createRadialGradient(cx, cy, 24, cx, cy, size * 0.5);
    radial.addColorStop(0, theme.floorAccentHex);
    radial.addColorStop(0.55, theme.floorBaseHex);
    radial.addColorStop(1, theme.backgroundHex);
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, size, size);

    // Subtle radial broadcast floor panel lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 44, cy + Math.sin(ang) * 44);
      ctx.lineTo(cx + Math.cos(ang) * (size * 0.49), cy + Math.sin(ang) * (size * 0.49));
      ctx.stroke();
    }

    // Concentric stage inlay rings
    const rings = [64, 128, 184, 228];
    rings.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx === 1
          ? `${theme.primaryNeonHex}55`
          : idx === 2
            ? `${theme.secondaryGoldHex}44`
            : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = idx === 1 || idx === 2 ? 3 : 1.5;
      ctx.stroke();
    });

    // Center broadcast star/emblem motif
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.strokeStyle = `${theme.secondaryGoldHex}66`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAnisotropy;
  albedoMap.needsUpdate = true;

  // 2. Micro-grain brushed metal/terrazzo bump map (Linear)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const lum = 122 + ((y * 19) % 14);
      bCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
      bCtx.fillRect(0, y, 256, 1);
    }
    bCtx.strokeStyle = '#9a9a9a';
    bCtx.lineWidth = 1;
    bCtx.beginPath();
    bCtx.arc(128, 128, 64, 0, Math.PI * 2);
    bCtx.arc(128, 128, 96, 0, Math.PI * 2);
    bCtx.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return {albedoMap, bumpMap};
}

/**
 * Soft radial contact shadow disc texture for grounding podiums and risers.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Vertical soft volumetric fade gradient for overhead spotlight cones.
 */
export function createSpotlightBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface DynamicLedTexture {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
  lastKey: string;
}

export function createPodiumLedCanvas(maxAnisotropy: number): DynamicLedTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return {canvas, ctx, texture, lastKey: ''};
}

function getStatusBadgeInfo(status: TeamVisualStatus): {
  label: string;
  bg: string;
  fg: string;
} {
  switch (status) {
    case 'buzzed':
      return {label: 'BEL AKTIF!', bg: '#F59E0B', fg: '#090D16'};
    case 'answering':
      return {label: 'MENJAWAB', bg: '#22D3EE', fg: '#06101F'};
    case 'correct':
      return {label: 'BENAR!', bg: '#10B981', fg: '#041B12'};
    case 'wrong':
      return {label: 'KURANG TEPAT', bg: '#F43F5E', fg: '#FFF1F2'};
    case 'locked_out':
      return {label: 'TERKUNCI', bg: '#475569', fg: '#E2E8F0'};
    case 'winner':
      return {label: 'JUARA PANGGUNG!', bg: '#FBBF24', fg: '#1C1102'};
    case 'ready':
      return {label: 'SIAP REBUTAN', bg: '#0EA5E9', fg: '#F0F9FF'};
    case 'idle':
    default:
      return {label: 'STANDBY', bg: '#1E293B', fg: '#CBD5E1'};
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
  const radius = Math.min(r, w / 2, h / 2);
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

/**
 * Redraws a podium's front LED scoreboard only when its display values change.
 */
export function drawPodiumLedDisplay(
  target: DynamicLedTexture,
  params: {
    slotNumber: number;
    name: string;
    score: number;
    colorHex: string;
    status: TeamVisualStatus;
    isHighlighted: boolean;
    theme: StudioThemePalette;
  },
): void {
  const key = `${params.slotNumber}|${params.name}|${params.score}|${params.colorHex}|${params.status}|${params.isHighlighted ? 1 : 0}|${params.theme.id}`;
  if (target.lastKey === key) return;
  target.lastKey = key;

  const ctx = target.ctx;
  if (!ctx) return;

  const w = target.canvas.width;
  const h = target.canvas.height;

  // Deep obsidian LED panel background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#091326');
  bgGrad.addColorStop(1, '#040812');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle LED horizontal scanline pattern
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  // Outer glowing border
  const borderColor =
    params.status === 'winner' || params.status === 'buzzed'
      ? '#FBBF24'
      : params.status === 'correct'
        ? '#10B981'
        : params.isHighlighted
          ? params.theme.primaryNeonHex
          : params.colorHex;

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = params.isHighlighted ? 14 : 9;
  drawRoundedRect(ctx, 10, 10, w - 20, h - 20, 22);
  ctx.stroke();

  // Top Header Strip with team color
  ctx.fillStyle = params.colorHex;
  drawRoundedRect(ctx, 24, 24, w - 48, 72, 14);
  ctx.fill();

  // Non-color geometric badge `[1]..[7]`
  ctx.fillStyle = '#090F1E';
  drawRoundedRect(ctx, 36, 34, 54, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(params.slotNumber), 63, 61);

  // Team Name (cleanly truncated to fit)
  const cleanName =
    params.name.length > 14 ? `${params.name.slice(0, 13)}…` : params.name;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(cleanName, 104, 61);

  // Giant Tabular LED Score Centerpiece
  const formattedScore = String(Math.round(params.score));
  const scoreColor =
    params.status === 'winner'
      ? '#FDE047'
      : params.status === 'correct'
        ? '#6EE7B7'
        : params.score < 0
          ? '#FDA4AF'
          : '#FFFFFF';

  ctx.save();
  ctx.fillStyle = scoreColor;
  ctx.font = '900 132px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(formattedScore, w / 2, 204);
  ctx.restore();

  // Bottom Status Strip
  const statusMeta = getStatusBadgeInfo(params.status);
  ctx.fillStyle = statusMeta.bg;
  drawRoundedRect(ctx, 36, 294, w - 72, 58, 12);
  ctx.fill();

  ctx.fillStyle = statusMeta.fg;
  ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(statusMeta.label, w / 2, 324);

  target.texture.needsUpdate = true;
}

export function createMainLedWallCanvas(
  maxAnisotropy: number,
): DynamicLedTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return {canvas, ctx, texture, lastKey: ''};
}

const ROUND_WALL_HEADLINES: Record<LccRoundId, {title: string; badge: string}> =
  {
    wajib: {title: 'BABAK 1 · SOAL WAJIB', badge: 'KUOTA SERAGAM · +100 BENAR'},
    lemparan: {
      title: 'BABAK 2 · SOAL LEMPARAN',
      badge: 'MELESET = REBUTAN TIM BERIKUTNYA',
    },
    rebutan: {
      title: 'BABAK 3 · SOAL REBUTAN',
      badge: 'TEKAN BEL TERCEPAT DI PANGGUNG',
    },
    tiebreaker: {
      title: 'SUDDEN DEATH · PENENTUAN',
      badge: 'JAWABAN BENAR PERTAMA MENANG',
    },
  };

/**
 * Redraws the giant panoramic LED studio wall behind the podiums when state changes.
 */
export function drawMainLedWall(
  target: DynamicLedTexture,
  params: {
    theme: StudioThemePalette;
    roundId: LccRoundId;
    phase: LccPhase;
    headlineOverride?: string;
    subtitleOverride?: string;
    activeTeamName?: string | null;
  },
): void {
  const key = `${params.theme.id}|${params.roundId}|${params.phase}|${params.headlineOverride ?? ''}|${params.subtitleOverride ?? ''}|${params.activeTeamName ?? ''}`;
  if (target.lastKey === key) return;
  target.lastKey = key;

  const ctx = target.ctx;
  if (!ctx) return;

  const w = target.canvas.width;
  const h = target.canvas.height;

  // Panoramic LED gradient background
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, params.theme.ledBgTopHex);
  grad.addColorStop(1, params.theme.ledBgBottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Architectural broadcast light-wing stripes on left & right flanks
  for (let i = 0; i < 6; i++) {
    const alpha = 0.08 + i * 0.025;
    ctx.fillStyle =
      i % 2 === 0
        ? `${params.theme.primaryNeonHex}${Math.round(alpha * 255)
            .toString(16)
            .padStart(2, '0')}`
        : `${params.theme.secondaryGoldHex}${Math.round(alpha * 255)
            .toString(16)
            .padStart(2, '0')}`;
    // Left angled chevron bars
    ctx.beginPath();
    ctx.moveTo(28 + i * 26, 48);
    ctx.lineTo(44 + i * 26, 48);
    ctx.lineTo(14 + i * 26, h - 48);
    ctx.lineTo(-2 + i * 26, h - 48);
    ctx.closePath();
    ctx.fill();

    // Right mirrored chevron bars
    ctx.beginPath();
    ctx.moveTo(w - (28 + i * 26), 48);
    ctx.lineTo(w - (44 + i * 26), 48);
    ctx.lineTo(w - (14 + i * 26), h - 48);
    ctx.lineTo(w - (-2 + i * 26), h - 48);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle LED matrix grid
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < h; y += 8) {
    ctx.fillRect(0, y, w, 2);
  }

  // Top & Bottom luminous trim rails
  ctx.fillStyle = params.theme.ledBorderHex;
  ctx.fillRect(0, 0, w, 10);
  ctx.fillStyle = params.theme.secondaryGoldHex;
  ctx.fillRect(0, h - 10, w, 10);

  // Kicker
  ctx.fillStyle = params.theme.secondaryGoldHex;
  ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PANGGUNG JUARA CERDAS CERMAT 3D', w / 2, 68);

  // Main Headline
  const roundMeta = ROUND_WALL_HEADLINES[params.roundId];
  let headline = params.headlineOverride ?? roundMeta.title;
  let subtitle = params.subtitleOverride ?? roundMeta.badge;

  if (!params.headlineOverride) {
    if (params.phase === 'envelope_select') {
      headline = 'PILIH AMPLOP SOAL 3D';
      subtitle = 'PERWAKILAN TIM MEMILIH AMPLOP A – G DI PANGGUNG';
    } else if (params.phase === 'finished') {
      headline = 'JUARA PANGGUNG LCC!';
      subtitle = params.activeTeamName
        ? `SELAMAT KEPADA ${params.activeTeamName.toUpperCase()}!`
        : 'APRESIASI TERBAIK UNTUK SELURUH TIM FINALIS';
    } else if (params.phase === 'fast_bot_wajib') {
      headline = 'SAPUAN CEPAT WAJIB TIM BOT';
      subtitle = 'SELESAI DALAM HITUNGAN DETIK — BERSIAP KE BABAK BERIKUTNYA';
    }
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 58px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(headline, w / 2, 168);

  // Subtitle bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  drawRoundedRect(ctx, 180, 238, w - 360, 62, 14);
  ctx.fill();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    params.activeTeamName && params.phase !== 'finished'
      ? `GILIRAN AKTIF: ${params.activeTeamName.toUpperCase()}`
      : subtitle,
    w / 2,
    270,
  );

  target.texture.needsUpdate = true;
}

/**
 * Stylized warm Indonesian student face texture (distinct eyebrow/smile accents).
 */
export function createAvatarFaceTexture(
  skinHex: string,
  smileOpen: boolean,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle rosy cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.beginPath();
    ctx.ellipse(84, 154, 18, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(172, 154, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes (dark expressive oval + bright catchlight)
    const eyeY = 122;
    [94, 162].forEach((ex) => {
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 3, eyeY - 4, 3.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Friendly eyebrows
    ctx.strokeStyle = '#292018';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(78, 98);
    ctx.quadraticCurveTo(94, 92, 110, 98);
    ctx.moveTo(146, 98);
    ctx.quadraticCurveTo(162, 92, 178, 98);
    ctx.stroke();

    // Warm cheerful smile
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (smileOpen) {
      ctx.fillStyle = '#FFFFFF';
      ctx.arc(128, 162, 18, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.arc(128, 158, 18, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Gold-sealed floating 3D Envelope face texture (`A..G`).
 */
export function createEnvelopeFaceTexture(
  letter: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich ivory-champagne metallic card
    const grad = ctx.createLinearGradient(0, 0, 256, 192);
    grad.addColorStop(0, '#FEFCE8');
    grad.addColorStop(1, '#FDE68A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 192);

    // Envelope flap crease
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.lineTo(128, 96);
    ctx.lineTo(248, 12);
    ctx.stroke();

    // Outer gold border
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 182);

    // Wax-gold center emblem seal
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(128, 102, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 46px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 128, 105);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
