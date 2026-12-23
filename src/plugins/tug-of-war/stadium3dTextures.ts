import * as THREE from 'three';
import type {TeamSide} from './engine';

function configureTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb: boolean;
    maxAnisotropy: number;
    repeatX?: number;
    repeatY?: number;
  },
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options.repeatX !== undefined && options.repeatY !== undefined) {
    tex.repeat.set(options.repeatX, options.repeatY);
  }
  tex.anisotropy = Math.max(1, Math.min(8, options.maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export interface StadiumTurfTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates lush sunlit mowed Indonesian school sports field turf (26m x 13.5m mapping)
 * with crisp white perimeter chalk lines, center circle, -T / +T win lines, and grass micro-relief.
 */
export function createTurfTextures(maxAnisotropy: number): StadiumTurfTextureSet {
  const width = 1024;
  const height = 512;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Base gradient + alternating mowed turf stripes (12 vertical bands across 26m pitch)
  const bandCount = 12;
  const bandW = width / bandCount;
  for (let i = 0; i < bandCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1F8E44' : '#25A04E';
    ctx.fillRect(i * bandW, 0, bandW + 1, height);
  }

  // Subtle organic turf grain
  for (let i = 0; i < 4200; i++) {
    const gx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const gy = (Math.sin(i * 78.233) * 19341.123) % 1;
    const px = Math.abs(gx) * width;
    const py = Math.abs(gy) * height;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(10,45,20,0.05)';
    ctx.fillRect(px, py, 2, 4);
  }

  // Sunlit central sheen
  const radial = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    40,
    width * 0.5,
    height * 0.5,
    width * 0.48,
  );
  radial.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
  radial.addColorStop(1, 'rgba(0, 0, 0, 0.10)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  // Subtle worn chalk dirt patch at center rope zone
  const centerDirt = ctx.createRadialGradient(
    width * 0.5,
    height * 0.52,
    12,
    width * 0.5,
    height * 0.52,
    width * 0.18,
  );
  centerDirt.addColorStop(0, 'rgba(161, 118, 66, 0.22)');
  centerDirt.addColorStop(1, 'rgba(161, 118, 66, 0)');
  ctx.fillStyle = centerDirt;
  ctx.fillRect(width * 0.25, height * 0.2, width * 0.5, height * 0.65);

  // Field perimeter chalk border
  const padX = 28;
  const padY = 26;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 6;
  ctx.strokeRect(padX, padY, width - padX * 2, height - padY * 2);

  // Left & Right Win Zone Wash (-3.6m / +3.6m out of [-13m..+13m] => u = 0.5 +/- 3.6/26)
  const leftWinX = width * (0.5 - 3.6 / 26);
  const rightWinX = width * (0.5 + 3.6 / 26);

  ctx.fillStyle = 'rgba(220, 38, 38, 0.15)';
  ctx.fillRect(padX + 3, padY + 3, leftWinX - padX - 3, height - padY * 2 - 6);

  ctx.fillStyle = 'rgba(29, 78, 216, 0.16)';
  ctx.fillRect(
    rightWinX,
    padY + 3,
    width - padX - rightWinX - 3,
    height - padY * 2 - 6,
  );

  // Dashed Win Zone boundary lines
  ctx.save();
  ctx.setLineDash([16, 10]);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#FCA5A5';
  ctx.beginPath();
  ctx.moveTo(leftWinX, padY);
  ctx.lineTo(leftWinX, height - padY);
  ctx.stroke();

  ctx.strokeStyle = '#93C5FD';
  ctx.beginPath();
  ctx.moveTo(rightWinX, padY);
  ctx.lineTo(rightWinX, height - padY);
  ctx.stroke();
  ctx.restore();

  // Center Pitch Circle & Midline (0)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, padY);
  ctx.lineTo(width * 0.5, height - padY);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.5, 68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.5, 9, 0, Math.PI * 2);
  ctx.fill();

  const map = configureTexture(canvas, {
    srgb: true,
    maxAnisotropy,
    repeatX: 1,
    repeatY: 1,
  });
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  // Linear micro-bump map for grass fibers
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.abs((Math.sin(i * 41.2) * 19283.1) % 1) * 256;
    const y = Math.abs((Math.cos(i * 93.7) * 41239.4) % 1) * 256;
    const v = i % 2 === 0 ? 175 : 95;
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 1.5, 3.5);
  }
  const bumpMap = configureTexture(bumpCanvas, {
    srgb: false,
    maxAnisotropy,
    repeatX: 16,
    repeatY: 8,
  });

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates terracotta athletic running track texture with crisp white lanes.
 */
export function createRunningTrackTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#B84A39';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle rubber-track speckles
  for (let i = 0; i < 2400; i++) {
    const x = Math.abs((Math.sin(i * 19.3) * 12456.7) % 1) * 512;
    const y = Math.abs((Math.sin(i * 71.1) * 32918.2) % 1) * 256;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,220,210,0.09)' : 'rgba(60,15,10,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  // White athletic lane stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  for (let lane = 1; lane <= 3; lane++) {
    const y = Math.round((lane / 4) * 256);
    ctx.fillRect(0, y, 512, 4);
  }

  return configureTexture(canvas, {
    srgb: true,
    maxAnisotropy,
    repeatX: 8,
    repeatY: 1,
  });
}

/**
 * Generates braided hemp rope albedo + bump map so the 3D tug rope looks tactile and fibrous.
 */
export function createBraidedRopeTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const w = 256;
  const h = 128;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#C9893B';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Diagonal braided strands
  for (let i = -8; i < 16; i++) {
    const x0 = i * 32;
    ctx.strokeStyle = i % 2 === 0 ? '#E8B86D' : '#8A5319';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + 128, h);
    ctx.stroke();

    bctx.strokeStyle = i % 2 === 0 ? '#DFDFDF' : '#404040';
    bctx.lineWidth = 10;
    bctx.beginPath();
    bctx.moveTo(x0, 0);
    bctx.lineTo(x0 + 128, h);
    bctx.stroke();
  }

  const map = configureTexture(colorCanvas, {
    srgb: true,
    maxAnisotropy,
    repeatX: 16,
    repeatY: 1,
  });
  const bumpMap = configureTexture(bumpCanvas, {
    srgb: false,
    maxAnisotropy,
    repeatX: 16,
    repeatY: 1,
  });

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates crisp stadium perimeter LED / sponsor banner canvas texture.
 */
export function createStadiumBannerTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);

  // Diagonal accent bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 20, 128);
  ctx.fillRect(492, 0, 20, 128);
  ctx.fillRect(20, 108, 472, 10);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '800 38px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 256, 58);

  ctx.fillStyle = accentHex;
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 256, 92);

  const tex = configureTexture(canvas, {
    srgb: true,
    maxAnisotropy,
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Soft radial ground contact shadow texture (prevents floating characters/props).
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 24, 15, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 24, 15, 0.32)');
  grad.addColorStop(1, 'rgba(10, 24, 15, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp sports jersey front/back badge texture with participant number (#1..#7).
 */
export function createJerseyNumberTexture(
  side: TeamSide,
  playerNumber: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const baseColor = side === 'left' ? '#DC2626' : '#1D4ED8';
  const stripeColor = side === 'left' ? '#991B1B' : '#1E3A8A';

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  // Sporty side stripe & collar trim
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 0, 16, 128);
  ctx.fillRect(112, 0, 16, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(16, 0, 5, 128);
  ctx.fillRect(107, 0, 5, 128);

  // Circular chest/back number badge
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(64, 64, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = side === 'left' ? '#991B1B' : '#1E3A8A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(playerNumber), 64, 66);

  const tex = configureTexture(canvas, {
    srgb: true,
    maxAnisotropy,
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
