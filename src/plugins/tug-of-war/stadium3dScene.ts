import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {deriveTeamPose, type ArenaAnimationState} from './animationState';
import type {SessionWinnerSide} from '../../core/storage/schema';
import type {TeamSide, TeamSize, TurnMode} from './engine';
import {
  createSharedCharacterAssets,
  createStudentRig3D,
  updateStudentRigPose,
  type SharedCharacterAssets,
  type StudentRig3D,
} from './stadium3dCharacters';
import {
  STADIUM_ROPE_HEIGHT_M,
  computeCatenaryRopePoints,
  computeStadiumRopeTransform,
  computeStudentWorldPositions,
  evaluateQualityStep,
  type QualityTier,
} from './stadium3dMath';
import {
  STADIUM_ATMOSPHERE_PRESETS,
  computeCinematicCameraTarget,
  type StadiumAtmosphereId,
} from './stadium3dCamera';
import {
  createBraidedRopeTextures,
  createContactShadowTexture,
  createRunningTrackTexture,
  createStadiumBannerTexture,
  createTurfTextures,
} from './stadium3dTextures';

export interface StadiumScenePropsSnapshot {
  position: number;
  targetSteps: number;
  teamSize: TeamSize;
  activeTeam: TeamSide;
  actingTeam: TeamSide;
  arenaState: ArenaAnimationState;
  winnerSide: SessionWinnerSide | null;
  leftHighlightedPlayer: number;
  rightHighlightedPlayer: number;
  turnMode: TurnMode;
  awaitingTeacherPick: boolean;
  reducedMotion: boolean;
  atmosphere: StadiumAtmosphereId;
}

export interface Stadium3DController {
  syncProps: (next: StadiumScenePropsSnapshot) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
  isSoftwareRenderer: boolean;
}

const ROPE_SEGMENTS = 24;
const ROPE_RADIAL = 8;
const ROPE_RADIUS = 0.044;
const PARTICLE_COUNT = 44;

interface DustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  rotY: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Builds a pre-allocated indexed tubular BufferGeometry updated in-place along catenary points.
 * Zero allocations during the render loop.
 */
function createDynamicRopeGeometry(
  lengthSegs: number,
  radialSegs: number,
): THREE.BufferGeometry {
  const ringVerts = radialSegs + 1;
  const totalVerts = (lengthSegs + 1) * ringVerts;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  for (let i = 0; i <= lengthSegs; i++) {
    const u = i / lengthSegs;
    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const idx = (i * ringVerts + j) * 2;
      uvs[idx] = u;
      uvs[idx + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = (i + 1) * ringVerts + (j + 1);
      const d = i * ringVerts + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function updateDynamicRopeGeometry(
  geo: THREE.BufferGeometry,
  points: Array<{x: number; y: number; z: number}>,
  radialSegs: number,
  radius: number,
): void {
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  const posArr = posAttr.array as Float32Array;
  const normArr = normAttr.array as Float32Array;
  const ringVerts = radialSegs + 1;

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tLen = Math.hypot(tx, ty) || 1;
    // Perpendicular vector in XY plane (since rope runs primarily along X)
    const nxXY = -ty / tLen;
    const nyXY = tx / tLen;

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const nx = nxXY * cosT;
      const ny = nyXY * cosT;
      const nz = sinT;

      const vIdx = (i * ringVerts + j) * 3;
      posArr[vIdx] = pt.x + nx * radius;
      posArr[vIdx + 1] = pt.y + ny * radius;
      posArr[vIdx + 2] = pt.z + nz * radius;

      normArr[vIdx] = nx;
      normArr[vIdx + 1] = ny;
      normArr[vIdx + 2] = nz;
    }
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  geo.computeBoundingSphere();
}

export function createStadium3DController(
  container: HTMLElement,
  initialProps: StadiumScenePropsSnapshot,
  onFatalError?: () => void,
): Stadium3DController {
  const isSoftwareGl = detectSoftwareWebGL();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    onFatalError?.();
    throw new Error('WebGL unavailable');
  }

  const initPreset =
    STADIUM_ATMOSPHERE_PRESETS[initialProps.atmosphere] ??
    STADIUM_ATMOSPHERE_PRESETS.siang;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = initPreset.exposure;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
  );
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const domCanvas = renderer.domElement;
  domCanvas.dataset.testid = 'tug-3d-canvas';
  domCanvas.style.width = '100%';
  domCanvas.style.height = '100%';
  domCanvas.style.display = 'block';
  container.appendChild(domCanvas);

  const scene = new THREE.Scene();
  const bgColor = new THREE.Color(initPreset.skyHex);
  const stadiumFog = new THREE.FogExp2(initPreset.fogHex, initPreset.fogDensity);
  scene.background = bgColor;
  scene.fog = stadiumFog;

  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  let currentAspect = width / height;
  const camera = new THREE.PerspectiveCamera(34, currentAspect, 0.4, 140);
  camera.position.set(0, 2.3, 8.3);
  camera.lookAt(0, 0.78, 0);

  // Studio IBL reflections on all devices (Rule 2)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRenderTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Warm/cool 3-point stadium lighting (<= 1 shadow caster)
  const hemiLight = new THREE.HemisphereLight(
    initPreset.hemiSkyHex,
    initPreset.hemiGroundHex,
    initPreset.hemiIntensity,
  );
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(
    initPreset.sunHex,
    initPreset.sunIntensity,
  );
  sunLight.position.set(...initPreset.sunPos);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 38;
  sunLight.shadow.camera.left = -11;
  sunLight.shadow.camera.right = 11;
  sunLight.shadow.camera.top = 6;
  sunLight.shadow.camera.bottom = -6;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(
    initPreset.rimHex,
    initPreset.rimIntensity,
  );
  rimLight.position.set(-8, 6, -9);
  scene.add(rimLight);

  // Disposable resource collector
  const disposables: Array<{dispose: () => void}> = [];
  const trackRes = <T extends {dispose: () => void}>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // --- 1. OUTDOOR GROUND & STADIUM SURFACES (Offset by >= 0.02m in Y to prevent Z-fighting) ---
  const parkGeo = trackRes(new THREE.PlaneGeometry(110, 80));
  const parkMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const parkMesh = new THREE.Mesh(parkGeo, parkMat);
  parkMesh.rotation.x = -Math.PI / 2;
  parkMesh.position.y = -0.06;
  parkMesh.receiveShadow = true;
  scene.add(parkMesh);

  const trackTex = trackRes(createRunningTrackTexture(maxAniso));
  const trackGeo = trackRes(new THREE.PlaneGeometry(34, 20));
  const trackMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: trackTex,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const trackMesh = new THREE.Mesh(trackGeo, trackMat);
  trackMesh.rotation.x = -Math.PI / 2;
  trackMesh.position.y = -0.03;
  trackMesh.receiveShadow = true;
  scene.add(trackMesh);

  const turfTextures = trackRes(createTurfTextures(maxAniso));
  const turfGeo = trackRes(new THREE.PlaneGeometry(26, 13.5));
  const turfMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: turfTextures.map,
      bumpMap: turfTextures.bumpMap,
      bumpScale: 0.035,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );
  const turfMesh = new THREE.Mesh(turfGeo, turfMat);
  turfMesh.rotation.x = -Math.PI / 2;
  turfMesh.position.y = 0;
  turfMesh.receiveShadow = true;
  scene.add(turfMesh);

  // --- 2. WIN ZONE LOW TOUCHLINE CONES & GLOW BEACONS (-3.6m RED, +3.6m BLUE) ---
  const pylonBaseGeo = trackRes(new THREE.CylinderGeometry(0.11, 0.14, 0.06, 14));
  const pylonPoleGeo = trackRes(new THREE.CylinderGeometry(0.026, 0.026, 0.54, 10));
  const pylonFlagGeo = trackRes(new THREE.BoxGeometry(0.28, 0.17, 0.022));
  const winGlowGeo = trackRes(new THREE.PlaneGeometry(0.16, 11.8));
  const pylonBaseMat = trackRes(
    new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.45}),
  );
  const leftZoneMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    }),
  );
  const rightZoneMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    }),
  );

  for (const zPos of [-1.75, 1.85]) {
    const buildPylon = (xPos: number, mat: THREE.MeshStandardMaterial, dir: number) => {
      const grp = new THREE.Group();
      grp.position.set(xPos, 0, zPos);
      const base = new THREE.Mesh(pylonBaseGeo, pylonBaseMat);
      base.position.y = 0.03;
      const pole = new THREE.Mesh(pylonPoleGeo, pylonBaseMat);
      pole.position.y = 0.3;
      pole.castShadow = !isSoftwareGl;
      const flag = new THREE.Mesh(pylonFlagGeo, mat);
      flag.position.set(dir * 0.14, 0.48, 0);
      grp.add(base, pole, flag);
      scene.add(grp);
    };
    buildPylon(-3.6, leftZoneMat, -1);
    buildPylon(3.6, rightZoneMat, 1);
  }

  const leftWinStrip = new THREE.Mesh(winGlowGeo, leftZoneMat);
  leftWinStrip.rotation.x = -Math.PI / 2;
  leftWinStrip.position.set(-3.6, 0.02, 0);
  const rightWinStrip = new THREE.Mesh(winGlowGeo, rightZoneMat);
  rightWinStrip.rotation.x = -Math.PI / 2;
  rightWinStrip.position.set(3.6, 0.02, 0);
  scene.add(leftWinStrip, rightWinStrip);

  // --- 3. STADIUM BLEACHERS, LED BANNERS & FLOODLIGHT TOWERS ---
  const bleacherMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      metalness: 0.08,
    }),
  );
  const stairTrimMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.55,
      metalness: 0.08,
    }),
  );
  const standGroup = new THREE.Group();
  const bleacherStepGeo = trackRes(new THREE.BoxGeometry(30, 0.5, 1.05));
  const bleacherTrimGeo = trackRes(new THREE.BoxGeometry(30, 0.06, 0.12));
  for (let tier = 0; tier < 4; tier++) {
    const stepMesh = new THREE.Mesh(bleacherStepGeo, bleacherMat);
    stepMesh.position.set(0, 0.65 + tier * 0.46, -6.5 - tier * 0.92);
    stepMesh.receiveShadow = true;
    standGroup.add(stepMesh);

    const trim = new THREE.Mesh(bleacherTrimGeo, stairTrimMat);
    trim.position.set(0, 0.89 + tier * 0.46, -6.02 - tier * 0.92);
    standGroup.add(trim);
  }
  scene.add(standGroup);

  // Perimeter LED / Sponsor Boards (sits neatly below elevated spectator tiers)
  const bannerSpecs = [
    {x: -7.6, title: 'HARIMAU MERAH', sub: 'SEMANGAT JUARA', bg: '#991B1B', acc: '#FBBF24'},
    {x: -2.55, title: 'SAPADIDIK ARENA', sub: 'TARIK TAMBANG EDUKASI', bg: '#0F172A', acc: '#38BDF8'},
    {x: 2.55, title: 'SPORTIF & CERDAS', sub: 'KOLABORASI KELAS', bg: '#0F766E', acc: '#FDE047'},
    {x: 7.6, title: 'ELANG BIRU', sub: 'PANTANG MENYERAH', bg: '#1E3A8A', acc: '#7DD3FC'},
  ];
  const boardGeo = trackRes(new THREE.BoxGeometry(4.8, 0.88, 0.18));
  const boardBackMat = trackRes(
    new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.65}),
  );
  for (const spec of bannerSpecs) {
    const tex = trackRes(
      createStadiumBannerTexture(spec.title, spec.sub, spec.bg, spec.acc, maxAniso),
    );
    const faceMat = trackRes(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.42,
        metalness: 0.08,
      }),
    );
    const board = new THREE.Mesh(boardGeo, [
      boardBackMat,
      boardBackMat,
      boardBackMat,
      boardBackMat,
      faceMat,
      boardBackMat,
    ]);
    board.position.set(spec.x, 0.44, -5.65);
    board.castShadow = !isSoftwareGl;
    scene.add(board);
  }

  // 4 Tall Stadium Floodlight Towers (landmarks framing the stadium horizon)
  const mastGeo = trackRes(new THREE.CylinderGeometry(0.14, 0.24, 7.6, 8));
  const headFrameGeo = trackRes(new THREE.BoxGeometry(2.1, 0.95, 0.24));
  const lampPanelGeo = trackRes(new THREE.PlaneGeometry(1.85, 0.72));
  const steelMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.35,
      metalness: 0.78,
    }),
  );
  const lampGlowMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: initPreset.lampEmissiveHex,
      emissiveIntensity: initPreset.lampEmissiveIntensity,
      roughness: 0.2,
    }),
  );

  // Additive Floodlight Volumetric Cones (visible during Sore & Stadion Malam)
  const beamGeo = trackRes(new THREE.ConeGeometry(2.65, 12.2, 20, 1, true));
  const beamMat = trackRes(
    new THREE.MeshBasicMaterial({
      color: initialProps.atmosphere === 'sore' ? 0xfef08a : 0xe0f2fe,
      transparent: true,
      opacity: initPreset.beamOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const floodlightBeams: THREE.Mesh[] = [];

  for (const towerPos of [
    {x: -10.5, z: -10.2, rotY: 0.28},
    {x: 10.5, z: -10.2, rotY: -0.28},
    {x: -14.8, z: -5.4, rotY: 0.55},
    {x: 14.8, z: -5.4, rotY: -0.55},
  ]) {
    const tower = new THREE.Group();
    tower.position.set(towerPos.x, 0, towerPos.z);
    tower.rotation.y = towerPos.rotY;
    const mast = new THREE.Mesh(mastGeo, steelMat);
    mast.position.y = 3.8;
    const frame = new THREE.Mesh(headFrameGeo, steelMat);
    frame.position.set(0, 7.6, 0.08);
    frame.rotation.x = 0.28;
    const panel = new THREE.Mesh(lampPanelGeo, lampGlowMat);
    panel.position.set(0, 7.6, 0.21);
    panel.rotation.x = 0.28;

    const beamPivot = new THREE.Group();
    beamPivot.position.set(0, 7.55, 0.24);
    beamPivot.rotation.x = -0.68;
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(0, -6.1, 0);
    beamMesh.visible = initPreset.beamOpacity > 0.005;
    beamPivot.add(beamMesh);
    floodlightBeams.push(beamMesh);

    tower.add(mast, frame, panel, beamPivot);
    scene.add(tower);
  }

  // Festive Pennant Flags (InstancedMesh along upper stadium rim)
  const pennantCount = 42;
  const pennantGeo = trackRes(new THREE.ConeGeometry(0.22, 0.38, 3));
  const pennantMat = trackRes(
    new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.55}),
  );
  const pennantsMesh = new THREE.InstancedMesh(pennantGeo, pennantMat, pennantCount);
  const pennantDummy = new THREE.Object3D();
  const pennantPalette = [0xef4444, 0xfbbf24, 0x2563eb, 0x10b981, 0xffffff];
  const tmpColor = new THREE.Color();
  for (let i = 0; i < pennantCount; i++) {
    const px = -12.6 + (i / (pennantCount - 1)) * 25.2;
    const archY = 3.35 + Math.abs(Math.sin(i * 0.45)) * 0.14;
    pennantDummy.position.set(px, archY, -10.1);
    pennantDummy.rotation.set(Math.PI, 0, 0);
    pennantDummy.updateMatrix();
    pennantsMesh.setMatrixAt(i, pennantDummy.matrix);
    tmpColor.setHex(pennantPalette[i % pennantPalette.length]);
    pennantsMesh.setColorAt(i, tmpColor);
  }
  pennantsMesh.instanceMatrix.needsUpdate = true;
  if (pennantsMesh.instanceColor) pennantsMesh.instanceColor.needsUpdate = true;
  pennantsMesh.computeBoundingSphere();
  scene.add(pennantsMesh);

  // --- 4. INSTANCED STADIUM CROWD (112 cheering supporters on bleachers) ---
  const crowdCount = 112;
  const crowdGeo = trackRes(new THREE.CapsuleGeometry(0.16, 0.34, 4, 8));
  const crowdMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  const crowdMeta: Array<{
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
    sideBias: 'left' | 'right' | 'neutral';
  }> = [];
  const crowdPaletteLeft = [0xef4444, 0xf87171, 0xfbbf24, 0xfef3c7];
  const crowdPaletteRight = [0x3b82f6, 0x60a5fa, 0x38bdf8, 0xffffff];
  const crowdPaletteMid = [0x10b981, 0xf59e0b, 0x6366f1, 0xec4899];

  let crowdIdx = 0;
  for (let tier = 0; tier < 4; tier++) {
    for (let col = 0; col < 28; col++) {
      if (crowdIdx >= crowdCount) break;
      const cx = -11.8 + col * 0.88 + (tier % 2) * 0.35;
      const cy = 1.15 + tier * 0.46;
      const cz = -6.45 - tier * 0.92;
      const sideBias: 'left' | 'right' | 'neutral' =
        cx < -3 ? 'left' : cx > 3 ? 'right' : 'neutral';
      const pal =
        sideBias === 'left'
          ? crowdPaletteLeft
          : sideBias === 'right'
            ? crowdPaletteRight
            : crowdPaletteMid;

      crowdMeta.push({
        baseX: cx,
        baseY: cy,
        baseZ: cz,
        phase: crowdIdx * 0.63,
        sideBias,
      });

      pennantDummy.position.set(cx, cy, cz);
      pennantDummy.rotation.set(0, 0, 0);
      const scaleVar = 0.9 + ((crowdIdx * 17) % 5) * 0.04;
      pennantDummy.scale.setScalar(scaleVar);
      pennantDummy.updateMatrix();
      crowdMesh.setMatrixAt(crowdIdx, pennantDummy.matrix);
      tmpColor.setHex(pal[crowdIdx % pal.length]);
      crowdMesh.setColorAt(crowdIdx, tmpColor);
      crowdIdx++;
    }
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  crowdMesh.frustumCulled = false;
  scene.add(crowdMesh);

  // --- 5. MOVING ROPE GROUP (3D Catenary Braided Rope + Gold/Red Medallion Ribbon) ---
  const ropeTextures = trackRes(createBraidedRopeTextures(maxAniso));
  const ropeGeo = trackRes(createDynamicRopeGeometry(ROPE_SEGMENTS, ROPE_RADIAL));
  const ropeMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ropeTextures.map,
      bumpMap: ropeTextures.bumpMap,
      bumpScale: 0.06,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );
  const ropeMesh = new THREE.Mesh(ropeGeo, ropeMat);
  ropeMesh.castShadow = !isSoftwareGl;
  ropeMesh.frustumCulled = false;
  scene.add(ropeMesh);

  // Center Ribbon & Gold Medallion attached at rope center
  const centerRibbonGroup = new THREE.Group();
  const medallionGeo = trackRes(new THREE.TorusGeometry(0.11, 0.036, 10, 22));
  const medallionCoreGeo = trackRes(new THREE.CylinderGeometry(0.085, 0.085, 0.045, 18));
  const tailGeo = trackRes(new THREE.BoxGeometry(0.09, 0.36, 0.02));
  const goldMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.18,
      metalness: 0.88,
    }),
  );
  const redRibbonMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.55,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.2,
    }),
  );
  const amberRibbonMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.52,
    }),
  );

  const ringMesh = new THREE.Mesh(medallionGeo, goldMat);
  const coreMesh = new THREE.Mesh(medallionCoreGeo, redRibbonMat);
  coreMesh.rotation.x = Math.PI / 2;
  const tailLeft = new THREE.Mesh(tailGeo, redRibbonMat);
  tailLeft.position.set(-0.045, -0.22, 0.01);
  tailLeft.rotation.z = -0.18;
  const tailRight = new THREE.Mesh(tailGeo, amberRibbonMat);
  tailRight.position.set(0.045, -0.22, -0.01);
  tailRight.rotation.z = 0.18;
  centerRibbonGroup.add(ringMesh, coreMesh, tailLeft, tailRight);
  scene.add(centerRibbonGroup);

  // --- 6. ZERO-GC POOLED DUST & VICTORY SPARK PARTICLES ---
  const particleGeo = trackRes(new THREE.DodecahedronGeometry(0.065, 0));
  const particleMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.1,
    }),
  );
  const particleMesh = new THREE.InstancedMesh(
    particleGeo,
    particleMat,
    PARTICLE_COUNT,
  );
  particleMesh.frustumCulled = false;
  const particles: DustParticle[] = Array.from({length: PARTICLE_COUNT}, () => ({
    active: false,
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    scale: 0,
    rotY: 0,
  }));
  const particleColors = [0xd6d3d1, 0xfbbf24, 0xef4444, 0x3b82f6, 0x22c55e];
  const zeroDummy = new THREE.Object3D();
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    zeroDummy.position.set(0, -10, 0);
    zeroDummy.scale.setScalar(0.0001);
    zeroDummy.updateMatrix();
    particleMesh.setMatrixAt(i, zeroDummy.matrix);
    tmpColor.setHex(particleColors[i % particleColors.length]);
    particleMesh.setColorAt(i, tmpColor);
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
  scene.add(particleMesh);

  let nextParticleIdx = 0;
  function spawnBurst(
    originX: number,
    originY: number,
    count: number,
    mode: 'dust' | 'victory',
  ): void {
    for (let i = 0; i < count; i++) {
      const slotIdx = nextParticleIdx;
      const p = particles[slotIdx];
      nextParticleIdx = (nextParticleIdx + 1) % PARTICLE_COUNT;
      p.active = true;
      p.x = originX + (Math.random() - 0.5) * (mode === 'victory' ? 5.2 : 2.6);
      p.y = originY + Math.random() * 0.25;
      p.z = (Math.random() - 0.5) * (mode === 'victory' ? 2.4 : 0.7);
      p.vx = (Math.random() - 0.5) * (mode === 'victory' ? 3.2 : 1.4);
      p.vy =
        mode === 'victory'
          ? 2.4 + Math.random() * 3.0
          : 0.7 + Math.random() * 1.1;
      p.vz = (Math.random() - 0.5) * 1.2;
      p.life = 0;
      p.maxLife =
        mode === 'victory'
          ? 1.4 + Math.random() * 0.6
          : 0.55 + Math.random() * 0.25;
      p.scale =
        mode === 'victory'
          ? 1.1 + Math.random() * 0.6
          : 0.8 + Math.random() * 0.5;
      p.rotY = Math.random() * Math.PI * 2;
      const colHex =
        mode === 'victory' ? particleColors[1 + (i % 4)] : 0xd6c7a9;
      tmpColor.setHex(colHex);
      particleMesh.setColorAt(slotIdx, tmpColor);
    }
    if (particleMesh.instanceColor) {
      particleMesh.instanceColor.needsUpdate = true;
    }
  }

  // --- 7. ARTICULATED STUDENT TEAM RIGS (3v3..7v7) ---
  const contactShadowTex = trackRes(createContactShadowTexture());
  const sharedCharAssets: SharedCharacterAssets = trackRes(
    createSharedCharacterAssets(contactShadowTex),
  );
  const teamGroup = new THREE.Group();
  scene.add(teamGroup);

  let builtTeamSize: TeamSize | null = null;
  let leftRigs: StudentRig3D[] = [];
  let rightRigs: StudentRig3D[] = [];
  let currentRopeStartOffset = -4.2;
  let currentRopeEndOffset = 4.2;

  function rebuildTeams(teamSize: TeamSize): void {
    if (builtTeamSize === teamSize) return;
    leftRigs.forEach((r) => {
      teamGroup.remove(r.root);
      r.dispose();
    });
    rightRigs.forEach((r) => {
      teamGroup.remove(r.root);
      r.dispose();
    });
    leftRigs = [];
    rightRigs = [];

    const leftLayout = computeStudentWorldPositions('left', teamSize);
    const rightLayout = computeStudentWorldPositions('right', teamSize);
    currentRopeStartOffset = leftLayout.ropeStartOffsetX;
    currentRopeEndOffset = rightLayout.ropeEndOffsetX;

    leftLayout.slots.forEach((slot) => {
      const rig = createStudentRig3D({
        assets: sharedCharAssets,
        side: 'left',
        playerNumber: slot.playerNumber,
        isAnchor: slot.isAnchor,
        scale: slot.scale,
        maxAnisotropy: maxAniso,
        castShadow: !isSoftwareGl,
      });
      rig.root.position.set(slot.localX, 0, slot.worldZ);
      teamGroup.add(rig.root);
      leftRigs.push(rig);
    });

    rightLayout.slots.forEach((slot) => {
      const rig = createStudentRig3D({
        assets: sharedCharAssets,
        side: 'right',
        playerNumber: slot.playerNumber,
        isAnchor: slot.isAnchor,
        scale: slot.scale,
        maxAnisotropy: maxAniso,
        castShadow: !isSoftwareGl,
      });
      rig.root.position.set(slot.localX, 0, slot.worldZ);
      teamGroup.add(rig.root);
      rightRigs.push(rig);
    });

    builtTeamSize = teamSize;
  }

  let latestProps: StadiumScenePropsSnapshot = {...initialProps};
  rebuildTeams(initialProps.teamSize);

  const initialTransform = computeStadiumRopeTransform(
    initialProps.position,
    initialProps.targetSteps,
  );
  let smoothedRopeX = initialTransform.worldOffsetX;
  let smoothedSag = initialProps.arenaState === 'victory' ? 0.7 : 0.03;
  let prevArenaState: ArenaAnimationState = initialProps.arenaState;
  let elapsedSimTime = 0;
  let cameraTrauma = 0;

  // Initialize damped broadcast camera immediately at target pose
  const initialCam = computeCinematicCameraTarget({
    aspect: currentAspect,
    teamSize: initialProps.teamSize,
    ropeWorldX: smoothedRopeX,
    arenaState: initialProps.arenaState,
    nearWinSide: initialTransform.nearWinSide,
    winnerSide: initialProps.winnerSide,
    elapsedTime: 0,
    reducedMotion: initialProps.reducedMotion,
  });
  let camPosX = initialCam.posX;
  let camPosY = initialCam.posY;
  let camPosZ = initialCam.posZ;
  let camLookX = initialCam.lookX;
  let camLookY = initialCam.lookY;
  let camFov = initialCam.fov;
  camera.fov = camFov;
  camera.position.set(camPosX, camPosY, camPosZ);
  camera.lookAt(camLookX, camLookY, 0);
  camera.updateProjectionMatrix();

  function applyCameraProjection(w: number, h: number): void {
    currentAspect = w / Math.max(1, h);
    camera.aspect = currentAspect;
    camera.updateProjectionMatrix();
  }

  // Reusable scratch colors for zero-GC smooth atmosphere transitions
  const scratchSkyColor = new THREE.Color();
  const scratchFogColor = new THREE.Color();
  const scratchHemiSky = new THREE.Color();
  const scratchHemiGround = new THREE.Color();
  const scratchSunColor = new THREE.Color();
  const scratchRimColor = new THREE.Color();
  const scratchLampColor = new THREE.Color();
  const scratchBeamColor = new THREE.Color();

  // Adaptive FPS monitoring (GPU only; software WebGL uses afterDraw pacing)
  let qualityTier: QualityTier = 'high';
  let frameSampleSum = 0;
  let frameSampleCount = 0;

  // Pre-warm shaders once on GPU
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let disposed = false;
  let frameId = 0;
  let lastNowMs = performance.now();

  function stepSimulation(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    const props = latestProps;
    const isPaused = props.arenaState === 'paused';
    const isVictory = props.arenaState === 'victory';

    if (!isPaused) {
      elapsedSimTime += dt;
    }

    // Smoothly transition stadium atmosphere (Siang Cerah <-> Sore Emas <-> Stadion Malam)
    const targetPreset =
      STADIUM_ATMOSPHERE_PRESETS[props.atmosphere] ??
      STADIUM_ATMOSPHERE_PRESETS.siang;
    const atmoLerp = 1 - Math.exp(-3.8 * dt);
    scratchSkyColor.setHex(targetPreset.skyHex);
    scratchFogColor.setHex(targetPreset.fogHex);
    scratchHemiSky.setHex(targetPreset.hemiSkyHex);
    scratchHemiGround.setHex(targetPreset.hemiGroundHex);
    scratchSunColor.setHex(targetPreset.sunHex);
    scratchRimColor.setHex(targetPreset.rimHex);
    scratchLampColor.setHex(targetPreset.lampEmissiveHex);
    scratchBeamColor.setHex(props.atmosphere === 'sore' ? 0xfef08a : 0xe0f2fe);

    bgColor.lerp(scratchSkyColor, atmoLerp);
    stadiumFog.color.lerp(scratchFogColor, atmoLerp);
    stadiumFog.density = THREE.MathUtils.damp(
      stadiumFog.density,
      targetPreset.fogDensity,
      3.8,
      dt,
    );
    hemiLight.color.lerp(scratchHemiSky, atmoLerp);
    hemiLight.groundColor.lerp(scratchHemiGround, atmoLerp);
    hemiLight.intensity = THREE.MathUtils.damp(
      hemiLight.intensity,
      targetPreset.hemiIntensity,
      3.8,
      dt,
    );
    sunLight.color.lerp(scratchSunColor, atmoLerp);
    sunLight.intensity = THREE.MathUtils.damp(
      sunLight.intensity,
      targetPreset.sunIntensity,
      3.8,
      dt,
    );
    sunLight.position.x = THREE.MathUtils.damp(
      sunLight.position.x,
      targetPreset.sunPos[0],
      3.2,
      dt,
    );
    sunLight.position.y = THREE.MathUtils.damp(
      sunLight.position.y,
      targetPreset.sunPos[1],
      3.2,
      dt,
    );
    sunLight.position.z = THREE.MathUtils.damp(
      sunLight.position.z,
      targetPreset.sunPos[2],
      3.2,
      dt,
    );
    rimLight.color.lerp(scratchRimColor, atmoLerp);
    rimLight.intensity = THREE.MathUtils.damp(
      rimLight.intensity,
      targetPreset.rimIntensity,
      3.8,
      dt,
    );
    lampGlowMat.emissive.lerp(scratchLampColor, atmoLerp);
    lampGlowMat.emissiveIntensity = THREE.MathUtils.damp(
      lampGlowMat.emissiveIntensity,
      targetPreset.lampEmissiveIntensity,
      4.2,
      dt,
    );
    renderer.toneMappingExposure = THREE.MathUtils.damp(
      renderer.toneMappingExposure,
      targetPreset.exposure,
      3.8,
      dt,
    );
    beamMat.color.lerp(scratchBeamColor, atmoLerp);
    beamMat.opacity = THREE.MathUtils.damp(
      beamMat.opacity,
      targetPreset.beamOpacity,
      4.0,
      dt,
    );
    const beamVisible = beamMat.opacity > 0.005;
    for (let i = 0; i < floodlightBeams.length; i++) {
      floodlightBeams[i].visible = beamVisible;
    }

    const ropeTransform = computeStadiumRopeTransform(
      props.position,
      props.targetSteps,
    );
    const targetRopeX = ropeTransform.worldOffsetX;
    const targetSag = isVictory ? 0.68 : props.arenaState === 'pulling' ? 0.015 : 0.035;

    const dampSpeed = isPaused ? 0 : props.reducedMotion ? 16 : 6.5;
    if (!isPaused) {
      smoothedRopeX = THREE.MathUtils.damp(smoothedRopeX, targetRopeX, dampSpeed, dt);
      smoothedSag = THREE.MathUtils.damp(smoothedSag, targetSag, 6.0, dt);
    }

    // Move entire rope + student line together along X
    teamGroup.position.x = smoothedRopeX;

    // Trigger burst particles & subtle camera impulse on state transitions
    if (props.arenaState !== prevArenaState) {
      if (props.arenaState === 'pulling' && !props.reducedMotion) {
        const dustCenterX =
          smoothedRopeX + (props.actingTeam === 'left' ? -2.8 : 2.8);
        spawnBurst(dustCenterX, 0.08, 12, 'dust');
        cameraTrauma = Math.min(1, cameraTrauma + 0.42);
      } else if (props.arenaState === 'stumble' && !props.reducedMotion) {
        const dustCenterX =
          smoothedRopeX + (props.actingTeam === 'left' ? -2.5 : 2.5);
        spawnBurst(dustCenterX, 0.06, 7, 'dust');
      } else if (props.arenaState === 'victory' && !props.reducedMotion) {
        spawnBurst(smoothedRopeX, 1.1, 24, 'victory');
        cameraTrauma = Math.min(1, cameraTrauma + 0.35);
      }
      prevArenaState = props.arenaState;
    }

    // Update damped broadcast camera + decaying pull trauma shake
    const camTarget = computeCinematicCameraTarget({
      aspect: currentAspect,
      teamSize: props.teamSize,
      ropeWorldX: smoothedRopeX,
      arenaState: props.arenaState,
      nearWinSide: ropeTransform.nearWinSide,
      winnerSide: props.winnerSide,
      elapsedTime: elapsedSimTime,
      reducedMotion: props.reducedMotion,
    });
    if (!isPaused) {
      const camLambda = props.reducedMotion ? 14 : 4.6;
      camPosX = THREE.MathUtils.damp(camPosX, camTarget.posX, camLambda, dt);
      camPosY = THREE.MathUtils.damp(camPosY, camTarget.posY, camLambda, dt);
      camPosZ = THREE.MathUtils.damp(camPosZ, camTarget.posZ, camLambda, dt);
      camLookX = THREE.MathUtils.damp(camLookX, camTarget.lookX, camLambda, dt);
      camLookY = THREE.MathUtils.damp(camLookY, camTarget.lookY, camLambda, dt);
      camFov = THREE.MathUtils.damp(camFov, camTarget.fov, camLambda, dt);
      cameraTrauma = props.reducedMotion
        ? 0
        : Math.max(0, cameraTrauma - dt * 1.45);
    } else {
      cameraTrauma = 0;
    }

    const shakeMag =
      !isPaused && !props.reducedMotion
        ? cameraTrauma * cameraTrauma * 0.055
        : 0;
    const shakeX = shakeMag > 0 ? Math.sin(elapsedSimTime * 42) * shakeMag : 0;
    const shakeY =
      shakeMag > 0 ? Math.cos(elapsedSimTime * 51) * shakeMag * 0.6 : 0;

    camera.position.set(camPosX + shakeX, camPosY + shakeY, camPosZ);
    if (Math.abs(camera.fov - camFov) > 0.01) {
      camera.fov = camFov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(camLookX, camLookY, 0);

    // Update 3D Catenary Rope vertices
    const vibAmp =
      !isPaused && !props.reducedMotion && props.arenaState === 'pulling'
        ? 0.035
        : 0;
    const ropePts = computeCatenaryRopePoints({
      startX: smoothedRopeX + currentRopeStartOffset,
      endX: smoothedRopeX + currentRopeEndOffset,
      baseY: STADIUM_ROPE_HEIGHT_M,
      sagMeters: smoothedSag,
      vibrationAmp: vibAmp,
      phaseTime: elapsedSimTime,
      segmentCount: ROPE_SEGMENTS,
    });
    updateDynamicRopeGeometry(ropeGeo, ropePts, ROPE_RADIAL, ROPE_RADIUS);

    const midPt = ropePts[Math.floor(ropePts.length / 2)];
    centerRibbonGroup.position.set(midPt.x, midPt.y, midPt.z);
    if (!isPaused && !props.reducedMotion) {
      centerRibbonGroup.rotation.z =
        Math.sin(elapsedSimTime * 4.2) * 0.08 +
        (targetRopeX - smoothedRopeX) * 0.12;
    }

    // Update Win Zone strip urgency glow
    const nearLeft = ropeTransform.nearWinSide === 'left';
    const nearRight = ropeTransform.nearWinSide === 'right';
    const pulse = props.reducedMotion ? 0.5 : 0.45 + Math.sin(elapsedSimTime * 6) * 0.35;
    leftZoneMat.emissiveIntensity = nearLeft ? 0.55 + pulse : 0.25;
    rightZoneMat.emissiveIntensity = nearRight ? 0.55 + pulse : 0.25;

    // Update Articulated Students (Left & Right)
    const isBuzz = props.turnMode === 'buzz';
    const leftActive =
      !isVictory &&
      !props.awaitingTeacherPick &&
      (isBuzz || props.activeTeam === 'left');
    const rightActive =
      !isVictory &&
      !props.awaitingTeacherPick &&
      (isBuzz || props.activeTeam === 'right');

    const leftPose = deriveTeamPose(
      props.arenaState,
      'left',
      props.actingTeam,
      props.winnerSide,
    );
    const rightPose = deriveTeamPose(
      props.arenaState,
      'right',
      props.actingTeam,
      props.winnerSide,
    );

    for (const rig of leftRigs) {
      updateStudentRigPose(rig, {
        pose: leftPose,
        phaseTime: elapsedSimTime,
        dt: isPaused ? 0 : dt,
        isHighlighted: leftActive && rig.playerNumber === props.leftHighlightedPlayer,
        reducedMotion: props.reducedMotion,
      });
    }
    for (const rig of rightRigs) {
      updateStudentRigPose(rig, {
        pose: rightPose,
        phaseTime: elapsedSimTime,
        dt: isPaused ? 0 : dt,
        isHighlighted:
          rightActive && rig.playerNumber === props.rightHighlightedPlayer,
        reducedMotion: props.reducedMotion,
      });
    }

    // Animate stadium crowd & particle pool (skip heavy churn in paused or lite reducedMotion)
    if (!isPaused && !props.reducedMotion) {
      const crowdEnergy =
        props.arenaState === 'victory'
          ? 0.26
          : props.arenaState === 'pulling'
            ? 0.16
            : 0.055;
      const crowdFreq = props.arenaState === 'victory' ? 8.0 : 4.2;

      for (let i = 0; i < crowdMeta.length; i++) {
        const m = crowdMeta[i];
        const hop = Math.abs(Math.sin(elapsedSimTime * crowdFreq + m.phase)) * crowdEnergy;
        zeroDummy.position.set(m.baseX, m.baseY + hop, m.baseZ);
        zeroDummy.rotation.set(0, 0, Math.sin(elapsedSimTime * 2 + m.phase) * 0.05);
        zeroDummy.scale.setScalar(0.95);
        zeroDummy.updateMatrix();
        crowdMesh.setMatrixAt(i, zeroDummy.matrix);
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
    }

    // Update pooled particles
    let particlesDirty = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i];
      if (!p.active) continue;
      particlesDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        zeroDummy.position.set(0, -10, 0);
        zeroDummy.scale.setScalar(0.0001);
        zeroDummy.updateMatrix();
        particleMesh.setMatrixAt(i, zeroDummy.matrix);
        continue;
      }
      p.vy -= 5.8 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.03, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const fade = 1 - p.life / p.maxLife;
      zeroDummy.position.set(p.x, p.y, p.z);
      zeroDummy.rotation.set(p.life * 3, p.rotY + p.life * 4, 0);
      zeroDummy.scale.setScalar(Math.max(0.01, p.scale * fade));
      zeroDummy.updateMatrix();
      particleMesh.setMatrixAt(i, zeroDummy.matrix);
    }
    if (particlesDirty) {
      particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  function afterDraw(cb: () => void): void {
    if (disposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  let tabHidden = typeof document !== 'undefined' && document.hidden;

  function scheduleNextFrame(): void {
    if (disposed || tabHidden) return;
    if (!isSoftwareGl) {
      frameId = window.requestAnimationFrame(tick);
    } else {
      afterDraw(tick);
    }
  }

  function tick(): void {
    if (disposed || tabHidden) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - lastNowMs) / 1000);
    lastNowMs = now;

    const renderStart = performance.now();
    stepSimulation(rawDt);
    renderer.render(scene, camera);
    const frameCostMs = performance.now() - renderStart;

    if (!isSoftwareGl) {
      frameSampleSum += frameCostMs;
      frameSampleCount++;
      if (frameSampleCount >= 45) {
        const avg = frameSampleSum / frameSampleCount;
        const nextTier = evaluateQualityStep(avg, qualityTier);
        if (nextTier !== qualityTier) {
          qualityTier = nextTier;
          if (nextTier === 'medium') {
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
          } else if (nextTier === 'lite') {
            renderer.setPixelRatio(1);
            renderer.shadowMap.enabled = false;
            sunLight.castShadow = false;
          }
        }
        frameSampleSum = 0;
        frameSampleCount = 0;
      }
    }
    scheduleNextFrame();
  }

  const handleVisibilityChange = (): void => {
    if (disposed) return;
    tabHidden = document.hidden;
    if (tabHidden) {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
    } else {
      lastNowMs = performance.now();
      tick();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  renderer.setSize(width, height, false);
  // Start render loop (or render 1 clean frame if hidden at mount)
  if (tabHidden) {
    stepSimulation(0.016);
    renderer.render(scene, camera);
  } else {
    tick();
  }

  return {
    isSoftwareRenderer: isSoftwareGl,
    syncProps: (next: StadiumScenePropsSnapshot) => {
      latestProps = next;
      if (next.teamSize !== builtTeamSize) {
        rebuildTeams(next.teamSize);
      }
    },
    resize: (nextW: number, nextH: number) => {
      if (disposed || nextW <= 0 || nextH <= 0) return;
      renderer.setSize(nextW, nextH, false);
      applyCameraProjection(nextW, nextH);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      leftRigs.forEach((r) => {
        teamGroup.remove(r.root);
        r.dispose();
      });
      rightRigs.forEach((r) => {
        teamGroup.remove(r.root);
        r.dispose();
      });
      leftRigs = [];
      rightRigs = [];
      pennantsMesh.dispose();
      crowdMesh.dispose();
      particleMesh.dispose();
      sunLight.shadow.map?.dispose();
      disposables.forEach((d) => d.dispose());
      envRenderTarget.dispose();
      scene.environment = null;
      scene.clear();
      renderer.renderLists.dispose();
      renderer.dispose();
      if (domCanvas.parentElement === container) {
        container.removeChild(domCanvas);
      }
    },
  };
}
