import * as THREE from 'three';
import type {CalistungActiveStation} from './calistungBank';

export interface Wonderland3DHandles {
  root: THREE.Group;
  windmillBlades: THREE.Group;
  beeGroup: THREE.Group;
  beeWings: THREE.Mesh[];
  kokoMascot: THREE.Group;
  kokoRightArm: THREE.Group;
  clouds: THREE.Group[];
  balloons: THREE.Group[];
  stationGroups: Record<CalistungActiveStation, THREE.Group>;
  interactiveHitMeshes: THREE.Mesh[];
}

function makeMat(
  color: number,
  roughness = 0.48,
  metalness = 0.05,
  extra?: THREE.MeshStandardMaterialParameters,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlaqueTexture(
  title: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 84, 24);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.fillStyle = textHex;
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 128, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadow(
  tex: THREE.CanvasTexture,
  radius: number,
  yOffset = 0.03,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = yOffset;
  return mesh;
}

function buildStationBaca(
  shadowTex: THREE.CanvasTexture,
  interactiveHitMeshes: THREE.Mesh[],
): {group: THREE.Group; blades: THREE.Group; balloons: THREE.Group[]} {
  const group = new THREE.Group();
  group.position.set(-4.1, 0, -0.4);
  group.userData = {interactType: 'station', stationId: 'baca'};

  group.add(createContactShadow(shadowTex, 1.9));

  // Stepped circular cobblestone plaza
  const baseMat = makeMat(0xdbeafe, 0.72, 0.04);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.72, 0.28, 24), baseMat);
  base.position.y = 0.14;
  base.receiveShadow = true;
  group.add(base);

  // Stacked giant picture books pedestal
  const bookColors = [0x3b82f6, 0xf59e0b, 0x10b981];
  bookColors.forEach((col, i) => {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(1.55 - i * 0.12, 0.24, 1.15 - i * 0.08),
      makeMat(col, 0.42, 0.08),
    );
    book.position.y = 0.4 + i * 0.24;
    book.rotation.y = (i - 1) * 0.16;
    book.castShadow = true;
    book.receiveShadow = true;
    group.add(book);
  });

  // Storybook tower body
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.74, 1.75, 16),
    makeMat(0xffffff, 0.55, 0.02),
  );
  tower.position.y = 1.85;
  tower.castShadow = true;
  group.add(tower);

  // Conical blue roof
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(0.84, 0.85, 16),
    makeMat(0x2563eb, 0.35, 0.15),
  );
  roof.position.y = 3.12;
  roof.castShadow = true;
  group.add(roof);

  // Golden finial star sphere
  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 12),
    makeMat(0xfacc15, 0.22, 0.55),
  );
  finial.position.y = 3.6;
  group.add(finial);

  // Spinning Windmill Letter Sails
  const windmillBlades = new THREE.Group();
  windmillBlades.position.set(0, 2.32, 0.72);
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.2, 14),
    makeMat(0xf59e0b, 0.25, 0.45),
  );
  hub.rotation.x = Math.PI / 2;
  windmillBlades.add(hub);

  const bladeColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b];
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.05, 8),
      makeMat(0x92400e, 0.7, 0.05),
    );
    spar.position.y = 0.52;
    arm.add(spar);

    const sail = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.68, 0.06),
      makeMat(bladeColors[i], 0.36, 0.08),
    );
    sail.position.set(0.14, 0.68, 0.03);
    sail.castShadow = true;
    arm.add(sail);
    windmillBlades.add(arm);
  }
  group.add(windmillBlades);

  // Floating Glossy Letter Balloons
  const balloons: THREE.Group[] = [];
  const balloonCoords: Array<[number, number, number, number]> = [
    [-1.15, 2.75, 0.55, 0xec4899],
    [1.1, 2.95, 0.45, 0x38bdf8],
  ];
  balloonCoords.forEach(([bx, by, bz, col]) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, bz);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 14),
      makeMat(col, 0.2, 0.12),
    );
    orb.scale.set(1, 1.15, 1);
    orb.castShadow = true;
    bGroup.add(orb);
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 1.15, 6),
      makeMat(0xffffff, 0.8, 0),
    );
    string.position.y = -0.78;
    bGroup.add(string);
    group.add(bGroup);
    balloons.push(bGroup);
  });

  // Floating plaque badge
  const plaqueTex = createPlaqueTexture('BACA', '#EFF6FF', '#2563EB', '#1D4ED8');
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.54),
    new THREE.MeshBasicMaterial({map: plaqueTex, transparent: true}),
  );
  plaque.position.set(0, 4.18, 0.2);
  group.add(plaque);

  // Invisible generous raycast hitbox
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.7, 4.4, 12),
    new THREE.MeshBasicMaterial({visible: false}),
  );
  hitMesh.position.y = 2.1;
  hitMesh.userData = {interactType: 'station', stationId: 'baca'};
  group.add(hitMesh);
  interactiveHitMeshes.push(hitMesh);

  return {group, blades: windmillBlades, balloons};
}

function buildStationTulis(
  shadowTex: THREE.CanvasTexture,
  interactiveHitMeshes: THREE.Mesh[],
): {group: THREE.Group; beeGroup: THREE.Group; beeWings: THREE.Mesh[]} {
  const group = new THREE.Group();
  group.position.set(0, 0, -3.25);
  group.userData = {interactType: 'station', stationId: 'tulis'};

  group.add(createContactShadow(shadowTex, 2.0));

  // Platform plinth
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.78, 0.28, 24),
    makeMat(0xfef3c7, 0.7, 0.04),
  );
  base.position.y = 0.14;
  base.receiveShadow = true;
  group.add(base);

  // Craft Sketchpad House Base
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.7, 1.5),
    makeMat(0xfffbeb, 0.65, 0.02),
  );
  pad.position.y = 0.62;
  pad.castShadow = true;
  pad.receiveShadow = true;
  group.add(pad);

  // Giant Hexagonal Golden Pencil Tower
  const pencilBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 1.85, 6),
    makeMat(0xfbbf24, 0.36, 0.08),
  );
  pencilBody.position.y = 1.88;
  pencilBody.castShadow = true;
  group.add(pencilBody);

  // Wood sharpened collar + Graphite tip
  const coneWood = new THREE.Mesh(
    new THREE.ConeGeometry(0.56, 0.72, 6),
    makeMat(0xfde68a, 0.65, 0.02),
  );
  coneWood.position.y = 3.16;
  coneWood.castShadow = true;
  group.add(coneWood);

  const leadTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.25, 8),
    makeMat(0x1e293b, 0.3, 0.3),
  );
  leadTip.position.y = 3.44;
  group.add(leadTip);

  // Silver ferrule + Pink Eraser Side Arch Gate
  const ferrule = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.2, 16),
    makeMat(0xd1d5db, 0.25, 0.75),
  );
  ferrule.position.y = 1.05;
  group.add(ferrule);

  // Animated 3D Guide Bee Mascot
  const beeGroup = new THREE.Group();
  beeGroup.position.set(1.35, 2.75, 0.75);

  const beeBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 14, 14),
    makeMat(0xfacc15, 0.35, 0.08),
  );
  beeBody.scale.set(1, 0.9, 1.25);
  beeBody.castShadow = true;
  beeGroup.add(beeBody);

  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.06, 8, 16),
    makeMat(0x1e293b, 0.5, 0.1),
  );
  stripe.position.z = -0.04;
  beeGroup.add(stripe);

  const beeWings: THREE.Mesh[] = [];
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      makeMat(0xe0f2fe, 0.15, 0.1, {transparent: true, opacity: 0.75}),
    );
    wing.scale.set(1.1, 0.18, 0.65);
    wing.position.set(side * 0.26, 0.24, 0);
    beeGroup.add(wing);
    beeWings.push(wing);
  });
  group.add(beeGroup);

  const plaqueTex = createPlaqueTexture('TULIS', '#FFFBEB', '#F59E0B', '#B45309');
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.54),
    new THREE.MeshBasicMaterial({map: plaqueTex, transparent: true}),
  );
  plaque.position.set(0, 4.12, 0.2);
  group.add(plaque);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.75, 4.4, 12),
    new THREE.MeshBasicMaterial({visible: false}),
  );
  hitMesh.position.y = 2.1;
  hitMesh.userData = {interactType: 'station', stationId: 'tulis'};
  group.add(hitMesh);
  interactiveHitMeshes.push(hitMesh);

  return {group, beeGroup, beeWings};
}

function buildStationHitung(
  shadowTex: THREE.CanvasTexture,
  interactiveHitMeshes: THREE.Mesh[],
): {group: THREE.Group} {
  const group = new THREE.Group();
  group.position.set(4.1, 0, -0.4);
  group.userData = {interactType: 'station', stationId: 'hitung'};

  group.add(createContactShadow(shadowTex, 1.95));

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.72, 0.28, 24),
    makeMat(0xd1fae5, 0.7, 0.04),
  );
  base.position.y = 0.14;
  base.receiveShadow = true;
  group.add(base);

  // Giant Lathe Wicker Basket
  const points = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.75, 0),
    new THREE.Vector2(1.06, 0.95),
    new THREE.Vector2(0.95, 0.98),
    new THREE.Vector2(0.68, 0.12),
  ];
  const basketGeo = new THREE.LatheGeometry(points, 20);
  const basketMesh = new THREE.Mesh(basketGeo, makeMat(0xd97706, 0.65, 0.04));
  basketMesh.position.y = 0.28;
  basketMesh.castShadow = true;
  basketMesh.receiveShadow = true;
  group.add(basketMesh);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.11, 10, 24),
    makeMat(0xb45309, 0.55, 0.05),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.25;
  group.add(rim);

  // Glossy 3D Apples & Oranges overflowing the basket
  const fruitDefs: Array<[number, number, number, number]> = [
    [-0.36, 1.32, 0.16, 0xef4444],
    [0.34, 1.34, 0.18, 0xf97316],
    [0.0, 1.46, -0.18, 0xef4444],
    [-0.14, 1.26, -0.34, 0x22c55e],
    [0.12, 1.56, 0.15, 0xfacc15],
  ];
  fruitDefs.forEach(([fx, fy, fz, col]) => {
    const fruit = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 14),
      makeMat(col, 0.22, 0.06),
    );
    fruit.position.set(fx, fy, fz);
    fruit.castShadow = true;
    group.add(fruit);
  });

  // Mini Orchard Fruit Tree beside basket
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 1.6, 10),
    makeMat(0x92400e, 0.85, 0),
  );
  trunk.position.set(1.08, 1.05, -0.45);
  trunk.castShadow = true;
  group.add(trunk);

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.76, 14, 14),
    makeMat(0x22c55e, 0.65, 0.02),
  );
  canopy.position.set(1.08, 2.1, -0.45);
  canopy.castShadow = true;
  group.add(canopy);

  const plaqueTex = createPlaqueTexture('HITUNG', '#ECFDF5', '#10B981', '#047857');
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.54),
    new THREE.MeshBasicMaterial({map: plaqueTex, transparent: true}),
  );
  plaque.position.set(0, 3.2, 0.2);
  group.add(plaque);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.75, 3.8, 12),
    new THREE.MeshBasicMaterial({visible: false}),
  );
  hitMesh.position.y = 1.8;
  hitMesh.userData = {interactType: 'station', stationId: 'hitung'};
  group.add(hitMesh);
  interactiveHitMeshes.push(hitMesh);

  return {group};
}

function buildKokoLionMascot(
  shadowTex: THREE.CanvasTexture,
  interactiveHitMeshes: THREE.Mesh[],
): {kokoMascot: THREE.Group; rightArm: THREE.Group} {
  const mascot = new THREE.Group();
  mascot.position.set(0, 0.26, 1.55);

  mascot.add(createContactShadow(shadowTex, 0.9, -0.22));

  const furMat = makeMat(0xf59e0b, 0.52, 0.04);
  const bellyMat = makeMat(0xfef3c7, 0.6, 0.02);
  const maneMat = makeMat(0xb45309, 0.72, 0.02);

  // Body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 14), furMat);
  torso.scale.set(0.95, 1.12, 0.88);
  torso.position.y = 0.55;
  torso.castShadow = true;
  mascot.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), bellyMat);
  belly.position.set(0, 0.52, 0.24);
  mascot.add(belly);

  // Scalloped Mane Ring
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), maneMat);
    tuft.position.set(Math.cos(angle) * 0.44, 1.32 + Math.sin(angle) * 0.44, -0.04);
    tuft.castShadow = true;
    mascot.add(tuft);
  }

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 16), furMat);
  head.position.set(0, 1.32, 0.05);
  head.castShadow = true;
  mascot.add(head);

  // Cute glossy eyes
  [-0.15, 0.15].forEach((ex) => {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 10),
      makeMat(0x0f172a, 0.1, 0.2),
    );
    eye.position.set(ex, 1.39, 0.43);
    mascot.add(eye);
  });

  // Snout + Red Nose
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bellyMat);
  snout.scale.set(1.25, 0.85, 0.9);
  snout.position.set(0, 1.24, 0.42);
  mascot.add(snout);

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    makeMat(0xdc2626, 0.2, 0.1),
  );
  nose.position.set(0, 1.28, 0.56);
  mascot.add(nose);

  // Feet
  [-0.22, 0.22].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), furMat);
    foot.scale.set(1, 0.65, 1.25);
    foot.position.set(fx, 0.1, 0.12);
    mascot.add(foot);
  });

  // Left arm + Waving Right Arm
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 10), furMat);
  leftArm.position.set(-0.48, 0.68, 0.1);
  leftArm.rotation.z = 0.5;
  mascot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.45, 0.78, 0.08);
  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.3, 6, 10), furMat);
  armMesh.position.set(0.08, 0.16, 0);
  armMesh.rotation.z = -0.55;
  rightArm.add(armMesh);
  mascot.add(rightArm);

  // Hitbox for mascot tap greeting
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 1.9, 10),
    new THREE.MeshBasicMaterial({visible: false}),
  );
  hitMesh.position.y = 0.95;
  hitMesh.userData = {interactType: 'mascot'};
  mascot.add(hitMesh);
  interactiveHitMeshes.push(hitMesh);

  return {kokoMascot: mascot, rightArm};
}

export function buildWonderlandSceneModels(scene: THREE.Scene): Wonderland3DHandles {
  const root = new THREE.Group();
  scene.add(root);

  const shadowTex = createSoftShadowTexture();
  const interactiveHitMeshes: THREE.Mesh[] = [];

  // Layered grassy floating island + sandy rim
  const islandTop = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 6.8, 0.85, 42),
    makeMat(0x86efac, 0.84, 0.02),
  );
  islandTop.position.y = -0.43;
  islandTop.receiveShadow = true;
  root.add(islandTop);

  const islandEarth = new THREE.Mesh(
    new THREE.CylinderGeometry(6.75, 4.1, 2.2, 32),
    makeMat(0xd97706, 0.9, 0.01),
  );
  islandEarth.position.y = -1.9;
  root.add(islandEarth);

  // Pastel Stepping Stone Footpaths linking Plaza -> Stations
  const stoneMat = makeMat(0xfef9c3, 0.72, 0.02);
  const pathCoords: Array<[number, number]> = [
    [-1.4, 0.8],
    [-2.5, 0.25],
    [1.4, 0.8],
    [2.5, 0.25],
    [0, -0.35],
    [0, -1.45],
  ];
  pathCoords.forEach(([sx, sz]) => {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 12), stoneMat);
    stone.position.set(sx, 0.02, sz);
    stone.receiveShadow = true;
    root.add(stone);
  });

  // 6-Band Glossy Rainbow Arch framing the Wonderland Horizon
  const rainbowGroup = new THREE.Group();
  rainbowGroup.position.set(0, -0.2, -5.8);
  const rainbowCols = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0x8b5cf6];
  rainbowCols.forEach((col, i) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(6.2 - i * 0.24, 0.13, 10, 48, Math.PI),
      makeMat(col, 0.25, 0.12),
    );
    rainbowGroup.add(arc);
  });
  root.add(rainbowGroup);

  // Instanced Stylized Trees & Flowers along Island Perimeter (±15% scale variation)
  const treeCount = 12;
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.8, 8);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, makeMat(0x92400e, 0.85, 0), treeCount);
  const crownGeo = new THREE.SphereGeometry(0.55, 10, 10);
  const crownMat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.7});
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  const foliagePalette = [0x4ade80, 0x22c55e, 0x34d399, 0x84cc16];
  for (let i = 0; i < treeCount; i++) {
    const angle = Math.PI * 0.12 + (i / (treeCount - 1)) * Math.PI * 0.76;
    const radius = 5.65 + (i % 2) * 0.55;
    const tx = Math.cos(angle) * radius * (i % 2 === 0 ? 1 : -1);
    const tz = -Math.sin(angle) * radius + 1.2;
    const scale = 0.86 + ((i * 7) % 5) * 0.07;

    dummy.position.set(tx, 0.35 * scale, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 0.98 * scale, tz);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
    crownInst.setColorAt(i, cColor.setHex(foliagePalette[i % foliagePalette.length]));
  }
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  root.add(trunkInst, crownInst);

  // Drifting Fluffy 3D Clouds
  const clouds: THREE.Group[] = [];
  const cloudPositions: Array<[number, number, number]> = [
    [-5.8, 5.2, -5.5],
    [5.6, 5.5, -5.0],
    [-0.4, 6.2, -7.2],
  ];
  const cloudMat = makeMat(0xffffff, 0.7, 0);
  cloudPositions.forEach(([cx, cy, cz]) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 0.65],
      [-0.55, -0.1, 0.1, 0.48],
      [0.55, -0.08, 0.05, 0.52],
    ];
    puffs.forEach(([px, py, pz, r]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), cloudMat);
      m.position.set(px, py, pz);
      cGroup.add(m);
    });
    root.add(cGroup);
    clouds.push(cGroup);
  });

  // 3 Hero Station Landmarks + Koko Mascot
  const baca = buildStationBaca(shadowTex, interactiveHitMeshes);
  const tulis = buildStationTulis(shadowTex, interactiveHitMeshes);
  const hitung = buildStationHitung(shadowTex, interactiveHitMeshes);
  const koko = buildKokoLionMascot(shadowTex, interactiveHitMeshes);

  root.add(baca.group, tulis.group, hitung.group, koko.kokoMascot);

  return {
    root,
    windmillBlades: baca.blades,
    beeGroup: tulis.beeGroup,
    beeWings: tulis.beeWings,
    kokoMascot: koko.kokoMascot,
    kokoRightArm: koko.rightArm,
    clouds,
    balloons: baca.balloons,
    stationGroups: {
      baca: baca.group,
      tulis: tulis.group,
      hitung: hitung.group,
    },
    interactiveHitMeshes,
  };
}
