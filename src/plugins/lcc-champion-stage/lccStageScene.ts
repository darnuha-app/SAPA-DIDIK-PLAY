import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import type {
  LccPhase,
  LccRoundId,
  MembersPerTeam,
  StudioThemeId,
  TeamVisualStatus,
} from './engine';
import {
  STUDIO_THEME_PALETTES,
  computeAvatarPoseAngles,
  computeAvatarSlotOffsets,
  computePodiumLayouts,
  computeStageCameraRig,
  type StudioThemePalette,
} from './lccStageMath';
import {
  createAvatarFaceTexture,
  createContactShadowTexture,
  createEnvelopeFaceTexture,
  createMainLedWallCanvas,
  createPodiumLedCanvas,
  createSpotlightBeamTexture,
  createStudioFloorTextures,
  drawMainLedWall,
  drawPodiumLedDisplay,
  type DynamicLedTexture,
} from './lccStageTextures';

export interface LccStageTeamSnapshot {
  id: string;
  slotNumber: number;
  name: string;
  score: number;
  colorHex: string;
  status: TeamVisualStatus;
}

export interface LccStagePropsSnapshot {
  themeId: StudioThemeId;
  roundId: LccRoundId;
  phase: LccPhase;
  membersPerTeam: MembersPerTeam;
  teams: LccStageTeamSnapshot[];
  activeTeamIndex: number | null;
  winnerTeamIndex: number | null;
  buzzerOpen: boolean;
  reducedMotion: boolean;
  /** Incrementing token whenever celebration burst (correct / victory) should trigger */
  celebrationNonce: number;
  /** Optional override text on giant studio LED wall */
  wallHeadline?: string;
  wallSubtitle?: string;
  /** Which envelope letters are still available during `envelope_select` */
  availableEnvelopeLetters?: string[];
}

export interface LccStage3DController {
  syncProps: (next: LccStagePropsSnapshot) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _scratchVecA = new THREE.Vector3();
const _scratchVecB = new THREE.Vector3();
const _scratchMat4 = new THREE.Matrix4();
const _scratchQuat = new THREE.Quaternion();
const _scratchEuler = new THREE.Euler();
const _scratchScale = new THREE.Vector3();
const _scratchColor = new THREE.Color();

const MAX_PODIUMS = 7;
const MAX_MEMBERS = 3;
const CONFETTI_COUNT = 96;
const ENVELOPE_LETTERS_POOL = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;

interface AvatarRig {
  root: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  sashMat: THREE.MeshStandardMaterial;
  baseY: number;
  phaseOffset: number;
}

interface PodiumRig {
  root: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  neonFinMat: THREE.MeshStandardMaterial;
  buzzerDome: THREE.Mesh;
  buzzerDomeMat: THREE.MeshStandardMaterial;
  ledDisplay: DynamicLedTexture;
  avatars: AvatarRig[];
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetScale: number;
}

interface ConfettiParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  life: number;
  maxLife: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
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
 * Builds a composite stylized 3D Indonesian student avatar (10 distinct parts, varied roughness,
 * bottom-center pivoted behind the podium).
 */
function buildCompositeStudentAvatar(params: {
  seatIndex: number;
  skinHex: string;
  faceTex: THREE.CanvasTexture;
  sharedGeos: {
    torso: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    sash: THREE.BufferGeometry;
    neck: THREE.BufferGeometry;
    head: THREE.BufferGeometry;
    arm: THREE.BufferGeometry;
    hand: THREE.BufferGeometry;
    hairCap: THREE.BufferGeometry;
    hijabDrape: THREE.BufferGeometry;
    hairBun: THREE.BufferGeometry;
  };
}): AvatarRig {
  const root = new THREE.Group();
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.72, 0);
  root.add(upperBody);

  // School competition navy/slate blazer fabric (matte roughness: 0.78)
  const blazerColors = [0x1e293b, 0x172554, 0x1e3a5f];
  const blazerMat = new THREE.MeshStandardMaterial({
    color: blazerColors[params.seatIndex % blazerColors.length],
    roughness: 0.78,
    metalness: 0.04,
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.7,
    metalness: 0.0,
  });

  const sashMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x082f49,
    emissiveIntensity: 0.28,
    roughness: 0.32,
    metalness: 0.35,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: params.skinHex,
    roughness: 0.56,
    metalness: 0.0,
  });

  const faceMat = new THREE.MeshStandardMaterial({
    map: params.faceTex,
    color: 0xffffff,
    roughness: 0.54,
    metalness: 0.0,
  });

  // 1. Torso Blazer
  const torsoMesh = new THREE.Mesh(params.sharedGeos.torso, blazerMat);
  torsoMesh.position.set(0, 0.28, 0);
  torsoMesh.castShadow = true;
  upperBody.add(torsoMesh);

  // 2. White Shirt Collar V
  const collarMesh = new THREE.Mesh(params.sharedGeos.collar, shirtMat);
  collarMesh.position.set(0, 0.5, 0.125);
  upperBody.add(collarMesh);

  // 3. Team-Colored Competition Lanyard / Sash Accent
  const sashMesh = new THREE.Mesh(params.sharedGeos.sash, sashMat);
  sashMesh.position.set(0, 0.36, 0.145);
  upperBody.add(sashMesh);

  // 4. Neck
  const neckMesh = new THREE.Mesh(params.sharedGeos.neck, skinMat);
  neckMesh.position.set(0, 0.57, 0);
  upperBody.add(neckMesh);

  // 5. Articulated Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.73, 0);
  upperBody.add(headGroup);

  // Rotate head sphere so face canvas points directly toward +Z camera
  const headMesh = new THREE.Mesh(params.sharedGeos.head, faceMat);
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // 6. Diverse Hair / Hijab Silhouettes across 3 team members
  const hasHijab = params.seatIndex === 1;
  if (hasHijab) {
    const hijabMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.62,
      metalness: 0.05,
    });
    const hijabTop = new THREE.Mesh(params.sharedGeos.hairCap, hijabMat);
    hijabTop.scale.set(1.12, 1.12, 1.12);
    hijabTop.position.set(0, 0.015, -0.02);
    headGroup.add(hijabTop);

    const hijabDrape = new THREE.Mesh(params.sharedGeos.hijabDrape, hijabMat);
    hijabDrape.position.set(0, -0.17, -0.02);
    headGroup.add(hijabDrape);
  } else {
    const hairMat = new THREE.MeshStandardMaterial({
      color: params.seatIndex === 0 ? 0x1c1917 : 0x292524,
      roughness: 0.42,
      metalness: 0.08,
    });
    const hairCap = new THREE.Mesh(params.sharedGeos.hairCap, hairMat);
    hairCap.position.set(0, 0.045, -0.025);
    headGroup.add(hairCap);

    if (params.seatIndex === 2) {
      const bun = new THREE.Mesh(params.sharedGeos.hairBun, hairMat);
      bun.position.set(0, 0.06, -0.17);
      headGroup.add(bun);
    }
  }

  // 7 & 8. Articulated Left & Right Arms + Hands
  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.22, 0.48, 0.02);

    const sleeve = new THREE.Mesh(params.sharedGeos.arm, blazerMat);
    sleeve.position.set(0, -0.16, 0);
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(params.sharedGeos.hand, skinMat);
    hand.position.set(0, -0.33, 0.01);
    pivot.add(hand);

    upperBody.add(pivot);
    return pivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  return {
    root,
    upperBody,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    sashMat,
    baseY: 0.72,
    phaseOffset: params.seatIndex * 1.37,
  };
}

/**
 * Builds a composite 9-part Broadcast TV Contestant Podium (`THREE.Group`),
 * bottom-center pivoted at `y = 0` with contact shadow, glowing neon fins,
 * crisp front LED scoreboard, illuminated dome buzzer, and curved gooseneck mic.
 */
function buildCompositePodium(params: {
  index: number;
  theme: StudioThemePalette;
  maxAnisotropy: number;
  contactShadowTex: THREE.CanvasTexture;
  faceTextures: THREE.CanvasTexture[];
  avatarGeos: Parameters<typeof buildCompositeStudentAvatar>[0]['sharedGeos'];
  micCurveGeo: THREE.TubeGeometry;
}): PodiumRig {
  const root = new THREE.Group();

  // 1. Soft Contact Shadow Grounding Disc
  const shadowGeo = new THREE.CircleGeometry(0.95, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: params.contactShadowTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.016;
  root.add(shadowMesh);

  // Shared materials per podium (varied roughness & metalness)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.28,
    metalness: 0.82,
  });

  const bodyMat = new THREE.MeshStandardMaterial({
    color: params.theme.podiumBodyHex,
    roughness: 0.64,
    metalness: 0.18,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: params.theme.podiumTrimHex,
    roughness: 0.2,
    metalness: 0.88,
  });

  const neonFinMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.1,
  });

  // 2. Grounded Metallic Base Plinth (y = 0..0.10)
  const basePlinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.1, 0.78),
    plinthMat,
  );
  basePlinth.position.set(0, 0.05, 0);
  basePlinth.receiveShadow = true;
  basePlinth.castShadow = true;
  root.add(basePlinth);

  // 3. Sculpted Podium Main Chassis (y = 0.10..1.04)
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.94, 0.62),
    bodyMat,
  );
  chassis.position.set(0, 0.57, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  root.add(chassis);

  // 4. Brushed Metallic Trim Bezel Frame around Front LED
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.82, 0.04),
    trimMat,
  );
  bezel.position.set(0, 0.58, 0.31);
  root.add(bezel);

  // 5. Recessed Front Crisp LED Scoreboard Screen
  const ledDisplay = createPodiumLedCanvas(params.maxAnisotropy);
  const ledMat = new THREE.MeshBasicMaterial({
    map: ledDisplay.texture,
  });
  const ledPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.74), ledMat);
  ledPlane.position.set(0, 0.58, 0.335);
  root.add(ledPlane);

  // 6. Left & Right Vertical Neon Edge Fins
  const finGeo = new THREE.BoxGeometry(0.06, 0.92, 0.12);
  [-0.63, 0.63].forEach((fx) => {
    const fin = new THREE.Mesh(finGeo, neonFinMat);
    fin.position.set(fx, 0.57, 0.27);
    root.add(fin);
  });

  // 7. Angled Top Desk Console
  const deskTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.08, 0.76),
    plinthMat,
  );
  deskTop.position.set(0, 1.07, 0.02);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  root.add(deskTop);

  // Metallic desk front lip
  const deskLip = new THREE.Mesh(
    new THREE.BoxGeometry(1.44, 0.035, 0.05),
    trimMat,
  );
  deskLip.position.set(0, 1.115, 0.39);
  root.add(deskLip);

  // 8. Tactile Illuminated Buzzer Dome Button + Chrome Collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.135, 0.035, 20),
    trimMat,
  );
  collar.position.set(0, 1.125, 0.14);
  root.add(collar);

  const buzzerDomeMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.12,
  });
  const buzzerDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.092, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    buzzerDomeMat,
  );
  buzzerDome.position.set(0, 1.135, 0.14);
  root.add(buzzerDome);

  // 9. Curved Gooseneck Broadcast Microphone (`TubeGeometry`) + Foam Capsule
  const micMetalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.85,
  });
  const micStem = new THREE.Mesh(params.micCurveGeo, micMetalMat);
  micStem.position.set(-0.28, 1.11, -0.02);
  root.add(micStem);

  const micFoam = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 12, 10),
    new THREE.MeshStandardMaterial({color: 0x1e293b, roughness: 0.9}),
  );
  micFoam.position.set(-0.22, 1.38, -0.18);
  root.add(micFoam);

  // 10. 3 Composite Student Avatars standing behind podium (1..3 toggled by `membersPerTeam`)
  const skinTones = ['#F1C29B', '#E5B089', '#D99F76'];
  const avatars: AvatarRig[] = [];
  for (let m = 0; m < MAX_MEMBERS; m++) {
    const faceTex =
      params.faceTextures[(params.index + m) % params.faceTextures.length];
    const avatar = buildCompositeStudentAvatar({
      seatIndex: m,
      skinHex: skinTones[(params.index + m) % skinTones.length],
      faceTex,
      sharedGeos: params.avatarGeos,
    });
    root.add(avatar.root);
    avatars.push(avatar);
  }

  return {
    root,
    bodyMat,
    trimMat,
    neonFinMat,
    buzzerDome,
    buzzerDomeMat,
    ledDisplay,
    avatars,
    targetPos: new THREE.Vector3(),
    targetYaw: 0,
    targetScale: 1,
  };
}

/**
 * Mounts and manages the full Three.js Luxury Broadcast TV Studio Stage.
 */
export function createLccStage3DController(
  container: HTMLElement,
  initialProps: LccStagePropsSnapshot,
  onFatalError: () => void,
): LccStage3DController {
  const isSoftwareGl = detectSoftwareWebGL();
  let props: LccStagePropsSnapshot = initialProps;
  let lastThemeId: StudioThemeId = initialProps.themeId;
  let lastCelebrationNonce = initialProps.celebrationNonce;
  let disposed = false;
  let tabHidden = typeof document !== 'undefined' && document.hidden;

  let viewportWidth = Math.max(240, container.clientWidth || 800);
  let viewportHeight = Math.max(120, container.clientHeight || 400);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    onFatalError();
    return {syncProps: () => {}, resize: () => {}, dispose: () => {}};
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
  );
  renderer.setSize(viewportWidth, viewportHeight, false);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Scene, Fog, Environment Map (`RoomEnvironment` on every device for crisp metallic reflections!)
  const theme0 = STUDIO_THEME_PALETTES[props.themeId];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme0.backgroundHex);
  scene.fog = new THREE.FogExp2(theme0.fogHex, theme0.fogDensity);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(
    40,
    viewportWidth / viewportHeight,
    0.15,
    120,
  );
  const initialCam = computeStageCameraRig({
    teamCount: props.teams.length || 3,
    viewportWidth,
    viewportHeight,
    phase: props.phase,
    roundId: props.roundId,
    activeTeamIndex: props.activeTeamIndex,
    winnerTeamIndex: props.winnerTeamIndex,
    elapsedSeconds: 0,
    reducedMotion: props.reducedMotion,
  });
  camera.fov = initialCam.fov;
  camera.position.set(initialCam.posX, initialCam.posY, initialCam.posZ);
  camera.lookAt(initialCam.lookX, initialCam.lookY, initialCam.lookZ);
  camera.updateProjectionMatrix();

  const currentLookTarget = new THREE.Vector3(
    initialCam.lookX,
    initialCam.lookY,
    initialCam.lookZ,
  );

  // =========================================================================
  // 1. BALANCED STUDIO LIGHTING RIG (Warm Key + Cool Hemi + 2 Rim + Hero)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(
    theme0.hemiSkyHex,
    theme0.hemiGroundHex,
    0.95,
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(theme0.keyLightHex, 2.15);
  keyLight.position.set(4.5, 11.5, 8.5);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -10.5;
    keyLight.shadow.camera.right = 10.5;
    keyLight.shadow.camera.top = 9.5;
    keyLight.shadow.camera.bottom = -8.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLeftLight = new THREE.PointLight(theme0.rimLightLeftHex, 18, 22, 1.5);
  rimLeftLight.position.set(-7.5, 4.8, -3.5);
  scene.add(rimLeftLight);

  const rimRightLight = new THREE.PointLight(
    theme0.rimLightRightHex,
    18,
    22,
    1.5,
  );
  rimRightLight.position.set(7.5, 4.8, -3.5);
  scene.add(rimRightLight);

  const heroFocusLight = new THREE.PointLight(theme0.spotlightHex, 14, 14, 1.4);
  heroFocusLight.position.set(0, 4.6, 1.2);
  scene.add(heroFocusLight);

  // =========================================================================
  // 2. COMPOSITE BROADCAST STUDIO ARCHITECTURE (Floor, Riser, LED Wall, Truss)
  // =========================================================================
  const floorTexBundle = createStudioFloorTextures(theme0, maxAnisotropy);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTexBundle.albedoMap,
    bumpMap: floorTexBundle.bumpMap,
    bumpScale: 0.015,
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.42,
  });

  // Main Circular Broadcast Stage Deck (top surface strictly at y = 0)
  const mainDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(10.8, 11.4, 0.44, 64),
    floorMat,
  );
  mainDeck.position.set(0, -0.22, -0.4);
  mainDeck.receiveShadow = true;
  scene.add(mainDeck);

  // Surrounding Dark Studio Hall Floor below the stage plinth
  const studioHallFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 72),
    new THREE.MeshStandardMaterial({
      color: theme0.backgroundHex,
      roughness: 0.85,
      metalness: 0.1,
    }),
  );
  studioHallFloor.rotation.x = -Math.PI / 2;
  studioHallFloor.position.y = -0.46;
  scene.add(studioHallFloor);

  // 3 Concentric Glowing Neon Floor Rings (offset Y >= +0.02 to prevent Z-fighting)
  const neonRingPrimaryMat = new THREE.MeshStandardMaterial({
    color: theme0.primaryNeonHex,
    emissive: theme0.primaryNeonHex,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.1,
  });
  const neonRingGoldMat = new THREE.MeshStandardMaterial({
    color: theme0.secondaryGoldHex,
    emissive: theme0.secondaryGoldHex,
    emissiveIntensity: 0.95,
    roughness: 0.22,
    metalness: 0.82,
  });

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(10.65, 0.055, 10, 84),
    neonRingPrimaryMat,
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.set(0, 0.025, -0.4);
  scene.add(outerRing);

  const midGoldRing = new THREE.Mesh(
    new THREE.TorusGeometry(7.2, 0.04, 10, 72),
    neonRingGoldMat,
  );
  midGoldRing.rotation.x = Math.PI / 2;
  midGoldRing.position.set(0, 0.024, -0.4);
  scene.add(midGoldRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.032, 10, 64),
    neonRingPrimaryMat,
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.set(0, 0.022, -0.4);
  scene.add(innerRing);

  // Curved Elevated Back Riser (auto-shown cleanly for narrow-viewport 4+3 mode)
  const backRiserGroup = new THREE.Group();
  const riserBodyMat = new THREE.MeshStandardMaterial({
    color: theme0.floorAccentHex,
    roughness: 0.36,
    metalness: 0.52,
  });
  const riserMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.0, 0.56, 48, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
    riserBodyMat,
  );
  riserMesh.position.set(0, 0.28, -2.55);
  riserMesh.receiveShadow = true;
  backRiserGroup.add(riserMesh);

  const riserFrontEdge = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.07, 0.08),
    neonRingPrimaryMat,
  );
  riserFrontEdge.position.set(0, 0.54, -0.95);
  backRiserGroup.add(riserFrontEdge);
  backRiserGroup.visible = false;
  scene.add(backRiserGroup);

  // Giant Panoramic Curved Studio LED Backdrop Wall + Architectural Frame Pillars
  const mainLedWall = createMainLedWallCanvas(maxAnisotropy);
  const ledWallMat = new THREE.MeshBasicMaterial({
    map: mainLedWall.texture,
    side: THREE.FrontSide,
  });
  // Curved inward arc facing +Z viewer (spans y = 0.80 .. 4.70 for full header headroom)
  const ledWallGeo = new THREE.CylinderGeometry(
    11.2,
    11.2,
    3.9,
    48,
    1,
    true,
    Math.PI * 0.76,
    Math.PI * 0.48,
  );
  // Invert UVs/normals so inner concave wall faces the camera cleanly
  ledWallGeo.scale(-1, 1, 1);
  const ledWallMesh = new THREE.Mesh(ledWallGeo, ledWallMat);
  ledWallMesh.position.set(0, 2.75, 5.2);
  scene.add(ledWallMesh);

  // Architectural Flank Pillars & Studio Lighting Ribs (6 composite brushed metal columns)
  const trussMat = new THREE.MeshStandardMaterial({
    color: theme0.trussMetalHex,
    roughness: 0.3,
    metalness: 0.84,
  });
  const pillarXPositions = [-8.6, -5.8, 5.8, 8.6];
  const pillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 7.6, 12);
  const pillarStripGeo = new THREE.BoxGeometry(0.07, 6.8, 0.07);
  pillarXPositions.forEach((px, idx) => {
    const pz = idx === 0 || idx === 3 ? -3.4 : -5.4;
    const pillar = new THREE.Mesh(pillarGeo, trussMat);
    pillar.position.set(px, 3.8, pz);
    scene.add(pillar);

    const strip = new THREE.Mesh(
      pillarStripGeo,
      idx % 2 === 0 ? neonRingPrimaryMat : neonRingGoldMat,
    );
    strip.position.set(px, 3.6, pz + 0.19);
    scene.add(strip);
  });

  // Overhead Circular Broadcast Lighting Truss Ring + 8 Spotlight Fixtures
  const trussRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.8, 0.13, 10, 56),
    trussMat,
  );
  trussRing.rotation.x = Math.PI / 2;
  trussRing.position.set(0, 6.4, -0.4);
  scene.add(trussRing);

  const lampHousingGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.36, 12);
  const lampLensGeo = new THREE.CircleGeometry(0.18, 12);
  const lampLensMat = new THREE.MeshBasicMaterial({color: 0xffffff});
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lx = Math.cos(a) * 6.8;
    const lz = Math.sin(a) * 6.8 - 0.4;
    const can = new THREE.Mesh(lampHousingGeo, trussMat);
    can.position.set(lx, 6.18, lz);
    can.lookAt(0, 1.0, 0);
    can.rotateX(Math.PI / 2);
    scene.add(can);

    const lens = new THREE.Mesh(lampLensGeo, lampLensMat);
    lens.position.set(lx, 6.02, lz);
    lens.lookAt(0, 1.0, 0);
    scene.add(lens);
  }

  // =========================================================================
  // 3. VOLUMETRIC OVERHEAD SPOTLIGHT CONES
  // =========================================================================
  const beamTex = createSpotlightBeamTexture();
  const makeSpotlightBeam = (
    originX: number,
    originY: number,
    originZ: number,
    radiusBottom: number,
    baseOpacity: number,
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(originX, originY, originZ);

    const coneHeight = 7.4;
    const coneGeo = new THREE.ConeGeometry(radiusBottom, coneHeight, 24, 1, true);
    // Shift geometry so apex sits at pivot origin (0,0,0) and beam extends down -Y
    coneGeo.translate(0, -coneHeight / 2, 0);

    const coneMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: theme0.spotlightHex,
      transparent: true,
      opacity: baseOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    pivot.add(coneMesh);
    scene.add(pivot);
    return {pivot, mat: coneMat, baseOpacity};
  };

  const heroBeamLeft = makeSpotlightBeam(-3.4, 6.3, 0.2, 1.55, 0.22);
  const heroBeamRight = makeSpotlightBeam(3.4, 6.3, 0.2, 1.55, 0.22);
  const washBeamLeft = makeSpotlightBeam(-6.2, 6.2, -2.6, 2.2, 0.11);
  const washBeamRight = makeSpotlightBeam(6.2, 6.2, -2.6, 2.2, 0.11);

  // =========================================================================
  // 4. PRE-BUILT 7 COMPOSITE PODIUMS + 3 ANIMATED AVATARS EACH
  // =========================================================================
  const contactShadowTex = createContactShadowTexture();
  const faceTextures = [
    createAvatarFaceTexture('#F1C29B', true),
    createAvatarFaceTexture('#E5B089', false),
    createAvatarFaceTexture('#D99F76', true),
  ];

  const sharedAvatarGeos = {
    torso: new THREE.CylinderGeometry(0.17, 0.2, 0.44, 12),
    collar: new THREE.ConeGeometry(0.085, 0.13, 4),
    sash: new THREE.BoxGeometry(0.085, 0.24, 0.025),
    neck: new THREE.CylinderGeometry(0.055, 0.06, 0.1, 10),
    head: new THREE.SphereGeometry(0.165, 16, 14),
    arm: new THREE.CapsuleGeometry(0.048, 0.22, 6, 8),
    hand: new THREE.SphereGeometry(0.048, 10, 8),
    hairCap: new THREE.SphereGeometry(
      0.174,
      14,
      10,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.62,
    ),
    hijabDrape: new THREE.CylinderGeometry(0.15, 0.21, 0.24, 12),
    hairBun: new THREE.SphereGeometry(0.075, 10, 8),
  };

  const micCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.02, 0.17, -0.02),
    new THREE.Vector3(0.06, 0.27, -0.15),
  ]);
  const sharedMicCurveGeo = new THREE.TubeGeometry(micCurve, 12, 0.011, 6, false);

  const podiumRigs: PodiumRig[] = [];
  for (let i = 0; i < MAX_PODIUMS; i++) {
    const rig = buildCompositePodium({
      index: i,
      theme: theme0,
      maxAnisotropy,
      contactShadowTex,
      faceTextures,
      avatarGeos: sharedAvatarGeos,
      micCurveGeo: sharedMicCurveGeo,
    });
    scene.add(rig.root);
    podiumRigs.push(rig);
  }

  // =========================================================================
  // 5. FLOATING 3D ENVELOPES (`A..G`) FOR `envelope_select` PHASE
  // =========================================================================
  const envelopesGroup = new THREE.Group();
  const envelopeGeo = new THREE.BoxGeometry(0.92, 0.68, 0.055);
  const envelopeSideMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.84,
  });
  const envelopeMeshes: {mesh: THREE.Mesh; letter: string; idx: number}[] = [];

  ENVELOPE_LETTERS_POOL.forEach((letter, idx) => {
    const faceTex = createEnvelopeFaceTexture(
      letter,
      theme0.primaryNeonHex,
      maxAnisotropy,
    );
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.22,
    });
    const mesh = new THREE.Mesh(envelopeGeo, [
      envelopeSideMat,
      envelopeSideMat,
      envelopeSideMat,
      envelopeSideMat,
      faceMat,
      faceMat,
    ]);
    envelopesGroup.add(mesh);
    envelopeMeshes.push({mesh, letter, idx});
  });
  envelopesGroup.visible = false;
  scene.add(envelopesGroup);

  // =========================================================================
  // 6. POOLED 3D METALLIC CONFETTI (`InstancedMesh`, ZERO GC)
  // =========================================================================
  const confettiGeo = new THREE.PlaneGeometry(0.11, 0.22);
  const confettiMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });
  const confettiMesh = new THREE.InstancedMesh(
    confettiGeo,
    confettiMat,
    CONFETTI_COUNT,
  );
  confettiMesh.frustumCulled = false;
  confettiMesh.visible = false;
  scene.add(confettiMesh);

  const confettiPalette = [
    new THREE.Color('#FBBF24'),
    new THREE.Color('#22D3EE'),
    new THREE.Color('#34D399'),
    new THREE.Color('#F43F5E'),
    new THREE.Color('#FFFFFF'),
  ];
  const confettiPool: ConfettiParticle[] = [];
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    confettiPool.push({
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      life: 0,
      maxLife: 0,
    });
    confettiMesh.setColorAt(i, confettiPalette[i % confettiPalette.length]);
    _scratchMat4.makeScale(0, 0, 0);
    confettiMesh.setMatrixAt(i, _scratchMat4);
  }
  if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  confettiMesh.instanceMatrix.needsUpdate = true;
  let confettiActive = false;

  function triggerConfettiBurst(originX: number, originZ: number): void {
    if (props.reducedMotion) return;
    confettiActive = true;
    confettiMesh.visible = true;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const p = confettiPool[i];
      const angle = (i / CONFETTI_COUNT) * Math.PI * 2 + (i % 7) * 0.35;
      const spread = 0.8 + ((i * 37) % 100) / 36;
      p.x = originX + Math.cos(angle) * 0.35;
      p.y = 3.8 + ((i * 19) % 100) / 55;
      p.z = originZ + Math.sin(angle) * 0.35;
      p.vx = Math.cos(angle) * spread;
      p.vy = 1.4 + ((i * 23) % 100) / 40;
      p.vz = Math.sin(angle) * spread * 0.65;
      p.rx = i * 0.7;
      p.ry = i * 1.1;
      p.rz = i * 0.5;
      p.vrx = 3.5 + (i % 5);
      p.vry = 4.2 + (i % 4);
      p.life = 0;
      p.maxLife = 2.4 + ((i * 13) % 100) / 70;
    }
  }

  // =========================================================================
  // 7. THEME & PROPS SYNCHRONIZATION
  // =========================================================================
  function applyTheme(theme: StudioThemePalette): void {
    scene.background = new THREE.Color(theme.backgroundHex);
    scene.fog = new THREE.FogExp2(theme.fogHex, theme.fogDensity);

    hemiLight.color.set(theme.hemiSkyHex);
    hemiLight.groundColor.set(theme.hemiGroundHex);
    keyLight.color.set(theme.keyLightHex);
    rimLeftLight.color.set(theme.rimLightLeftHex);
    rimRightLight.color.set(theme.rimLightRightHex);
    heroFocusLight.color.set(theme.spotlightHex);

    neonRingPrimaryMat.color.set(theme.primaryNeonHex);
    neonRingPrimaryMat.emissive.set(theme.primaryNeonHex);
    neonRingGoldMat.color.set(theme.secondaryGoldHex);
    neonRingGoldMat.emissive.set(theme.secondaryGoldHex);
    riserBodyMat.color.set(theme.floorAccentHex);
    trussMat.color.set(theme.trussMetalHex);

    heroBeamLeft.mat.color.set(theme.spotlightHex);
    heroBeamRight.mat.color.set(theme.spotlightHex);
    washBeamLeft.mat.color.set(theme.primaryNeonHex);
    washBeamRight.mat.color.set(theme.secondaryGoldHex);

    // Regenerate brushed studio floor albedo for the new theme
    const nextFloor = createStudioFloorTextures(theme, maxAnisotropy);
    floorMat.map?.dispose();
    floorMat.bumpMap?.dispose();
    floorMat.map = nextFloor.albedoMap;
    floorMat.bumpMap = nextFloor.bumpMap;
    floorMat.needsUpdate = true;

    for (const rig of podiumRigs) {
      rig.bodyMat.color.set(theme.podiumBodyHex);
      rig.trimMat.color.set(theme.podiumTrimHex);
    }
  }

  function applyLayoutAndVisualState(snap: boolean): void {
    const theme = STUDIO_THEME_PALETTES[props.themeId];
    if (props.themeId !== lastThemeId) {
      lastThemeId = props.themeId;
      applyTheme(theme);
    }

    const teamCount = Math.max(1, Math.min(MAX_PODIUMS, props.teams.length));
    const layout = computePodiumLayouts({teamCount, viewportWidth});
    backRiserGroup.visible = layout.isTwoRowNarrow;

    const avatarOffsets = computeAvatarSlotOffsets(props.membersPerTeam);

    for (let i = 0; i < MAX_PODIUMS; i++) {
      const rig = podiumRigs[i];
      if (i >= teamCount) {
        rig.root.visible = false;
        continue;
      }

      rig.root.visible = true;
      const slot = layout.slots[i];
      const team = props.teams[i];
      const isHighlighted =
        props.activeTeamIndex === i ||
        props.winnerTeamIndex === i ||
        team.status === 'buzzed' ||
        team.status === 'answering' ||
        team.status === 'winner';

      const boostScale = isHighlighted ? slot.scale * 1.07 : slot.scale;
      rig.targetPos.set(slot.x, slot.y, slot.z);
      rig.targetYaw = slot.yaw;
      rig.targetScale = boostScale;

      if (snap) {
        rig.root.position.copy(rig.targetPos);
        rig.root.rotation.y = rig.targetYaw;
        rig.root.scale.setScalar(rig.targetScale);
      }

      // Team color fins & buzzer illumination
      _scratchColor.set(team.colorHex);
      rig.neonFinMat.color.copy(_scratchColor);
      rig.neonFinMat.emissive.copy(_scratchColor);
      rig.neonFinMat.emissiveIntensity =
        team.status === 'locked_out'
          ? 0.16
          : isHighlighted
            ? 1.85
            : 0.78;

      const isBuzzed =
        team.status === 'buzzed' ||
        team.status === 'answering' ||
        team.status === 'correct' ||
        team.status === 'winner';
      rig.buzzerDome.position.y = isBuzzed ? 1.105 : 1.135;
      rig.buzzerDomeMat.color.set(
        team.status === 'correct' || team.status === 'winner'
          ? '#10B981'
          : isBuzzed
            ? '#FBBF24'
            : props.buzzerOpen && team.status !== 'locked_out'
              ? '#22D3EE'
              : '#EF4444',
      );
      rig.buzzerDomeMat.emissive.copy(rig.buzzerDomeMat.color);
      rig.buzzerDomeMat.emissiveIntensity = isBuzzed
        ? 1.8
        : props.buzzerOpen && team.status !== 'locked_out'
          ? 1.1
          : 0.35;

      // Update Podium LED display (cached by key — zero unnecessary redraws)
      drawPodiumLedDisplay(rig.ledDisplay, {
        slotNumber: team.slotNumber,
        name: team.name,
        score: team.score,
        colorHex: team.colorHex,
        status: team.status,
        isHighlighted,
        theme,
      });

      // Position 1..3 Student Avatars behind this podium
      for (let m = 0; m < MAX_MEMBERS; m++) {
        const av = rig.avatars[m];
        if (m < avatarOffsets.length) {
          const off = avatarOffsets[m];
          av.root.visible = true;
          av.root.position.set(off.x, 0, off.z);
          av.root.scale.setScalar(off.scale);
          av.sashMat.color.set(team.colorHex);
          av.sashMat.emissive.set(team.colorHex);
          av.sashMat.emissiveIntensity = isHighlighted ? 0.55 : 0.22;
        } else {
          av.root.visible = false;
        }
      }
    }

    // Update Panoramic Studio LED Backdrop Wall
    const activeTeamName =
      props.winnerTeamIndex !== null && props.phase === 'finished'
        ? props.teams[props.winnerTeamIndex]?.name ?? null
        : props.activeTeamIndex !== null
          ? props.teams[props.activeTeamIndex]?.name ?? null
          : null;
    drawMainLedWall(mainLedWall, {
      theme,
      roundId: props.roundId,
      phase: props.phase,
      headlineOverride: props.wallHeadline,
      subtitleOverride: props.wallSubtitle,
      activeTeamName,
    });

    // Floating 3D Envelopes visibility
    const showEnvelopes = props.phase === 'envelope_select';
    envelopesGroup.visible = showEnvelopes;
    if (showEnvelopes) {
      const activeLetters =
        props.availableEnvelopeLetters &&
        props.availableEnvelopeLetters.length > 0
          ? props.availableEnvelopeLetters
          : ENVELOPE_LETTERS_POOL.slice(0, Math.max(3, teamCount));
      const n = activeLetters.length;
      const spacing = n >= 6 ? 1.15 : 1.32;
      envelopeMeshes.forEach((entry) => {
        const slotIdx = activeLetters.indexOf(entry.letter);
        if (slotIdx === -1) {
          entry.mesh.visible = false;
        } else {
          entry.mesh.visible = true;
          const offset = (slotIdx - (n - 1) / 2) * spacing;
          entry.mesh.position.set(
            offset,
            2.35 + Math.cos((slotIdx - (n - 1) / 2) * 0.4) * 0.14,
            -0.45,
          );
        }
      });
    }

    // Trigger celebration confetti when celebrationNonce increments
    if (props.celebrationNonce !== lastCelebrationNonce) {
      lastCelebrationNonce = props.celebrationNonce;
      const focusIdx =
        props.phase === 'finished'
          ? props.winnerTeamIndex ?? 0
          : props.activeTeamIndex ?? 0;
      const slot = layout.slots[focusIdx] ?? layout.slots[0];
      triggerConfettiBurst(slot?.x ?? 0, slot?.z ?? 0);
    }
  }

  applyLayoutAndVisualState(true);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // =========================================================================
  // 8. RENDER LOOP (GPU rAF vs Software-WebGL `afterDraw` fenceSync Pacing)
  // =========================================================================
  let frameId = 0;
  let lastPerfMs = performance.now();
  let elapsedSec = 0;

  function aimBeamAt(
    beam: {pivot: THREE.Group},
    tx: number,
    ty: number,
    tz: number,
    dampAlpha: number,
  ): void {
    _scratchVecA.set(tx, ty, tz).sub(beam.pivot.position).normalize();
    // Cone points along local -Y, so rotate (0, -1, 0) to direction
    _scratchVecB.set(0, -1, 0);
    _scratchQuat.setFromUnitVectors(_scratchVecB, _scratchVecA);
    beam.pivot.quaternion.slerp(_scratchQuat, dampAlpha);
  }

  function stepSimulation(dt: number): void {
    elapsedSec += dt;
    const dampSlow = 1 - Math.exp(-4.5 * dt);
    const dampFast = 1 - Math.exp(-8.5 * dt);
    const teamCount = Math.max(1, Math.min(MAX_PODIUMS, props.teams.length));

    // 1. Broadcast Camera Choreography
    const camTarget = computeStageCameraRig({
      teamCount,
      viewportWidth,
      viewportHeight,
      phase: props.phase,
      roundId: props.roundId,
      activeTeamIndex: props.activeTeamIndex,
      winnerTeamIndex: props.winnerTeamIndex,
      elapsedSeconds: elapsedSec,
      reducedMotion: props.reducedMotion,
    });

    camera.position.x = THREE.MathUtils.lerp(
      camera.position.x,
      camTarget.posX,
      dampSlow,
    );
    camera.position.y = THREE.MathUtils.lerp(
      camera.position.y,
      camTarget.posY,
      dampSlow,
    );
    camera.position.z = THREE.MathUtils.lerp(
      camera.position.z,
      camTarget.posZ,
      dampSlow,
    );
    currentLookTarget.x = THREE.MathUtils.lerp(
      currentLookTarget.x,
      camTarget.lookX,
      dampSlow,
    );
    currentLookTarget.y = THREE.MathUtils.lerp(
      currentLookTarget.y,
      camTarget.lookY,
      dampSlow,
    );
    currentLookTarget.z = THREE.MathUtils.lerp(
      currentLookTarget.z,
      camTarget.lookZ,
      dampSlow,
    );
    camera.lookAt(currentLookTarget);
    if (Math.abs(camera.fov - camTarget.fov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, camTarget.fov, dampSlow);
      camera.updateProjectionMatrix();
    }

    // 2. Smooth Podium Position/Scale & Procedural Avatar Kinematics
    for (let i = 0; i < teamCount; i++) {
      const rig = podiumRigs[i];
      const team = props.teams[i];
      rig.root.position.lerp(rig.targetPos, dampFast);
      rig.root.rotation.y = THREE.MathUtils.lerp(
        rig.root.rotation.y,
        rig.targetYaw,
        dampFast,
      );
      const curS = rig.root.scale.x;
      const nextS = THREE.MathUtils.lerp(curS, rig.targetScale, dampFast);
      rig.root.scale.setScalar(nextS);

      for (let m = 0; m < props.membersPerTeam; m++) {
        const av = rig.avatars[m];
        if (!av.root.visible) continue;
        const pose = computeAvatarPoseAngles({
          status: team.status,
          elapsedSeconds: elapsedSec,
          phaseOffset: av.phaseOffset + i * 0.7,
          isCaptain: m === 0,
          reducedMotion: props.reducedMotion,
        });
        av.upperBody.position.y = av.baseY + pose.torsoBounceY;
        av.upperBody.rotation.x = THREE.MathUtils.lerp(
          av.upperBody.rotation.x,
          pose.torsoLeanX,
          dampFast,
        );
        av.headGroup.rotation.x = pose.headNodX;
        av.headGroup.rotation.y = pose.headYawY;
        av.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
          av.leftArmPivot.rotation.x,
          pose.leftArmPitch,
          dampFast,
        );
        av.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
          av.rightArmPivot.rotation.x,
          pose.rightArmPitch,
          dampFast,
        );
        av.leftArmPivot.rotation.z = pose.leftArmRoll;
        av.rightArmPivot.rotation.z = pose.rightArmRoll;
      }
    }

    // 3. Volumetric Overhead Spotlights Tracking Active / Winner Podium
    const focusIdx =
      props.phase === 'finished'
        ? props.winnerTeamIndex
        : props.activeTeamIndex;
    const focusRig =
      focusIdx !== null && focusIdx >= 0 && focusIdx < teamCount
        ? podiumRigs[focusIdx]
        : null;
    const focusX = focusRig
      ? focusRig.root.position.x
      : props.reducedMotion
        ? 0
        : Math.sin(elapsedSec * 0.55) * 2.2;
    const focusY = focusRig ? focusRig.root.position.y + 0.9 : 0.6;
    const focusZ = focusRig ? focusRig.root.position.z : 0.0;

    aimBeamAt(heroBeamLeft, focusX, focusY, focusZ, dampSlow);
    aimBeamAt(heroBeamRight, focusX, focusY, focusZ, dampSlow);

    const washSwing = props.reducedMotion ? 0 : Math.sin(elapsedSec * 0.42) * 1.8;
    aimBeamAt(washBeamLeft, -3.2 + washSwing, 0.2, -0.8, dampSlow);
    aimBeamAt(washBeamRight, 3.2 - washSwing, 0.2, -0.8, dampSlow);

    const isFocusedHero = focusRig !== null;
    const targetHeroOp = isFocusedHero ? 0.34 : 0.16;
    heroBeamLeft.mat.opacity = THREE.MathUtils.lerp(
      heroBeamLeft.mat.opacity,
      targetHeroOp,
      dampSlow,
    );
    heroBeamRight.mat.opacity = heroBeamLeft.mat.opacity;

    heroFocusLight.position.x = THREE.MathUtils.lerp(
      heroFocusLight.position.x,
      focusX,
      dampSlow,
    );
    heroFocusLight.position.z = THREE.MathUtils.lerp(
      heroFocusLight.position.z,
      focusZ + 1.0,
      dampSlow,
    );
    heroFocusLight.intensity = THREE.MathUtils.lerp(
      heroFocusLight.intensity,
      isFocusedHero ? 26 : 12,
      dampSlow,
    );

    // 4. Floating 3D Envelopes Gentle Hover
    if (envelopesGroup.visible && !props.reducedMotion) {
      envelopeMeshes.forEach((entry) => {
        if (!entry.mesh.visible) return;
        entry.mesh.rotation.y = Math.sin(elapsedSec * 1.4 + entry.idx * 0.8) * 0.24;
        entry.mesh.position.y =
          2.38 + Math.sin(elapsedSec * 2.1 + entry.idx * 0.9) * 0.1;
      });
    }

    // 5. Pooled 3D Celebration Confetti Update (zero GC)
    if (confettiActive) {
      let aliveCount = 0;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const p = confettiPool[i];
        p.life += dt;
        if (p.life < p.maxLife && p.y > 0.04) {
          aliveCount++;
          p.vy -= 3.4 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vx *= 0.985;
          p.vz *= 0.985;
          p.rx += p.vrx * dt;
          p.ry += p.vry * dt;

          const fade = Math.max(0, 1 - p.life / p.maxLife);
          _scratchEuler.set(p.rx, p.ry, p.rz);
          _scratchQuat.setFromEuler(_scratchEuler);
          _scratchScale.setScalar(0.6 + fade * 0.55);
          _scratchVecA.set(p.x, p.y, p.z);
          _scratchMat4.compose(_scratchVecA, _scratchQuat, _scratchScale);
          confettiMesh.setMatrixAt(i, _scratchMat4);
        } else {
          _scratchMat4.makeScale(0, 0, 0);
          confettiMesh.setMatrixAt(i, _scratchMat4);
        }
      }
      confettiMesh.instanceMatrix.needsUpdate = true;
      if (aliveCount === 0) {
        confettiActive = false;
        confettiMesh.visible = false;
      }
    }
  }

  function afterDraw(cb: () => void): void {
    if (disposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 90);
    }
  }

  function tick(): void {
    if (disposed || tabHidden) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastPerfMs) / 1000));
    lastPerfMs = now;

    stepSimulation(dt);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  }

  const handleVisibilityChange = () => {
    tabHidden = document.hidden;
    if (!tabHidden && !disposed) {
      lastPerfMs = performance.now();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      tick();
    }
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  tick();

  return {
    syncProps(next: LccStagePropsSnapshot) {
      if (disposed) return;
      props = next;
      applyLayoutAndVisualState(false);
    },
    resize(width: number, height: number) {
      if (disposed || width < 32 || height < 32) return;
      viewportWidth = width;
      viewportHeight = height;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      applyLayoutAndVisualState(false);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);

      // Traverse scene and dispose every geometry, material, and texture cleanly
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          for (const m of mats) {
            if (!m) continue;
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.bumpMap?.dispose();
            std.normalMap?.dispose();
            std.roughnessMap?.dispose();
            m.dispose();
          }
        }
      });

      envRT.dispose();
      contactShadowTex.dispose();
      beamTex.dispose();
      faceTextures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
