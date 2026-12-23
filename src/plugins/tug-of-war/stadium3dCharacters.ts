import * as THREE from 'three';
import type {StudentPose} from './animationState';
import type {TeamSide} from './engine';
import {computeProceduralLimbAngles} from './stadium3dMath';
import {createJerseyNumberTexture} from './stadium3dTextures';

export interface StudentRig3D {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  spotlightRing: THREE.Mesh;
  spotlightMarker: THREE.Mesh;
  side: TeamSide;
  playerNumber: number;
  currentAngles: {
    leanZ: number;
    torsoTwistY: number;
    bodyBobY: number;
    headNodX: number;
    headTiltZ: number;
    leftArmX: number;
    leftArmZ: number;
    rightArmX: number;
    rightArmZ: number;
    leftThighZ: number;
    rightThighZ: number;
  };
  dispose: () => void;
}

const SKIN_TONES = [0xf5c8a3, 0xe8b087, 0xd4956a, 0xf8d3b4];
const HAIR_TONES = [0x1f2937, 0x3b2618, 0x111827, 0x4a2e1b];

export interface SharedCharacterAssets {
  shadowPlaneGeo: THREE.PlaneGeometry;
  shadowMat: THREE.MeshBasicMaterial;
  shortsGeo: THREE.BoxGeometry;
  torsoGeo: THREE.BoxGeometry;
  collarGeo: THREE.CylinderGeometry;
  headGeo: THREE.SphereGeometry;
  eyeGeo: THREE.SphereGeometry;
  pupilGeo: THREE.SphereGeometry;
  hairCapGeo: THREE.SphereGeometry;
  hijabGeo: THREE.SphereGeometry;
  hijabDrapeGeo: THREE.CylinderGeometry;
  ponytailGeo: THREE.SphereGeometry;
  armGeo: THREE.CapsuleGeometry;
  handGeo: THREE.SphereGeometry;
  legGeo: THREE.CapsuleGeometry;
  shoeGeo: THREE.BoxGeometry;
  soleGeo: THREE.BoxGeometry;
  headbandGeo: THREE.TorusGeometry;
  ringGeo: THREE.RingGeometry;
  markerGeo: THREE.OctahedronGeometry;
  whiteMat: THREE.MeshStandardMaterial;
  pupilMat: THREE.MeshStandardMaterial;
  sockMat: THREE.MeshStandardMaterial;
  soleMat: THREE.MeshStandardMaterial;
  leftShortsMat: THREE.MeshStandardMaterial;
  rightShortsMat: THREE.MeshStandardMaterial;
  leftShoeMat: THREE.MeshStandardMaterial;
  rightShoeMat: THREE.MeshStandardMaterial;
  leftBandMat: THREE.MeshStandardMaterial;
  rightBandMat: THREE.MeshStandardMaterial;
  goldMarkerMat: THREE.MeshStandardMaterial;
  leftRingMat: THREE.MeshBasicMaterial;
  rightRingMat: THREE.MeshBasicMaterial;
  skinMats: THREE.MeshStandardMaterial[];
  hairMats: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function createSharedCharacterAssets(
  contactShadowTex: THREE.Texture,
): SharedCharacterAssets {
  const shadowPlaneGeo = new THREE.PlaneGeometry(0.92, 0.92);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const shortsGeo = new THREE.BoxGeometry(0.32, 0.16, 0.24);
  const torsoGeo = new THREE.BoxGeometry(0.34, 0.4, 0.22);
  const collarGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.06, 12);
  const headGeo = new THREE.SphereGeometry(0.19, 18, 14);
  const eyeGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const pupilGeo = new THREE.SphereGeometry(0.018, 8, 8);
  const hairCapGeo = new THREE.SphereGeometry(
    0.204,
    16,
    12,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.62,
  );
  const hijabGeo = new THREE.SphereGeometry(0.21, 16, 12);
  const hijabDrapeGeo = new THREE.CylinderGeometry(0.19, 0.25, 0.24, 14);
  const ponytailGeo = new THREE.SphereGeometry(0.085, 10, 8);
  const armGeo = new THREE.CapsuleGeometry(0.056, 0.24, 6, 10);
  const handGeo = new THREE.SphereGeometry(0.065, 10, 8);
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.28, 6, 10);
  const shoeGeo = new THREE.BoxGeometry(0.14, 0.08, 0.22);
  const soleGeo = new THREE.BoxGeometry(0.148, 0.03, 0.23);
  const headbandGeo = new THREE.TorusGeometry(0.192, 0.025, 8, 20);
  const ringGeo = new THREE.RingGeometry(0.34, 0.45, 28);
  const markerGeo = new THREE.OctahedronGeometry(0.11, 0);

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.02,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.1,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.65,
  });
  const leftShortsMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.78,
  });
  const rightShortsMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.78,
  });
  const leftShoeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.36,
    metalness: 0.08,
  });
  const rightShoeMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.36,
    metalness: 0.08,
  });
  const leftBandMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.52,
    emissive: 0x92400e,
    emissiveIntensity: 0.25,
  });
  const rightBandMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.52,
    emissive: 0x0369a1,
    emissiveIntensity: 0.25,
  });
  const goldMarkerMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.85,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
  });
  const leftRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const rightRingMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });

  const skinMats = SKIN_TONES.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.58,
        metalness: 0.02,
      }),
  );
  const hairMats = HAIR_TONES.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.82,
        metalness: 0.02,
      }),
  );

  return {
    shadowPlaneGeo,
    shadowMat,
    shortsGeo,
    torsoGeo,
    collarGeo,
    headGeo,
    eyeGeo,
    pupilGeo,
    hairCapGeo,
    hijabGeo,
    hijabDrapeGeo,
    ponytailGeo,
    armGeo,
    handGeo,
    legGeo,
    shoeGeo,
    soleGeo,
    headbandGeo,
    ringGeo,
    markerGeo,
    whiteMat,
    pupilMat,
    sockMat,
    soleMat,
    leftShortsMat,
    rightShortsMat,
    leftShoeMat,
    rightShoeMat,
    leftBandMat,
    rightBandMat,
    goldMarkerMat,
    leftRingMat,
    rightRingMat,
    skinMats,
    hairMats,
    dispose: () => {
      shadowPlaneGeo.dispose();
      shadowMat.dispose();
      shortsGeo.dispose();
      torsoGeo.dispose();
      collarGeo.dispose();
      headGeo.dispose();
      eyeGeo.dispose();
      pupilGeo.dispose();
      hairCapGeo.dispose();
      hijabGeo.dispose();
      hijabDrapeGeo.dispose();
      ponytailGeo.dispose();
      armGeo.dispose();
      handGeo.dispose();
      legGeo.dispose();
      shoeGeo.dispose();
      soleGeo.dispose();
      headbandGeo.dispose();
      ringGeo.dispose();
      markerGeo.dispose();
      whiteMat.dispose();
      pupilMat.dispose();
      sockMat.dispose();
      soleMat.dispose();
      leftShortsMat.dispose();
      rightShortsMat.dispose();
      leftShoeMat.dispose();
      rightShoeMat.dispose();
      leftBandMat.dispose();
      rightBandMat.dispose();
      goldMarkerMat.dispose();
      leftRingMat.dispose();
      rightRingMat.dispose();
      skinMats.forEach((m) => m.dispose());
      hairMats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds an articulated 10+ part Nusantara student athlete grounded at (0, 0, 0).
 */
export function createStudentRig3D(options: {
  assets: SharedCharacterAssets;
  side: TeamSide;
  playerNumber: number;
  isAnchor: boolean;
  scale: number;
  maxAnisotropy: number;
  castShadow: boolean;
}): StudentRig3D {
  const {
    assets,
    side,
    playerNumber,
    isAnchor,
    scale,
    maxAnisotropy,
    castShadow,
  } = options;

  const isLeft = side === 'left';
  const variantIdx = (playerNumber + (isLeft ? 0 : 2)) % 4;
  const skinMat = assets.skinMats[variantIdx];
  const hairMat = assets.hairMats[variantIdx];
  const hasHijab = (playerNumber + (isLeft ? 1 : 0)) % 3 === 0;
  const hasPonytail = !hasHijab && (playerNumber + (isLeft ? 0 : 1)) % 3 === 1;

  const jerseyTex = createJerseyNumberTexture(side, playerNumber, maxAnisotropy);
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: jerseyTex,
    roughness: 0.74,
    metalness: 0.04,
  });
  const solidJerseyMat = new THREE.MeshStandardMaterial({
    color: isLeft ? 0xdc2626 : 0x1d4ed8,
    roughness: 0.74,
    metalness: 0.04,
  });

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // 1. Grounded contact shadow disc
  const shadowDisc = new THREE.Mesh(assets.shadowPlaneGeo, assets.shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  shadowDisc.receiveShadow = false;
  root.add(shadowDisc);

  // 2. Active Spotlight Ground Ring (visible for active participant #1..#N)
  const spotlightRing = new THREE.Mesh(
    assets.ringGeo,
    isLeft ? assets.leftRingMat : assets.rightRingMat,
  );
  spotlightRing.rotation.x = -Math.PI / 2;
  spotlightRing.position.y = 0.025;
  spotlightRing.visible = false;
  root.add(spotlightRing);

  // 3. Body Pivot at hip height (y = 0.52m)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.52;
  root.add(bodyPivot);

  // Legs (left/right thigh-shin-sneaker) attached to hips
  const makeLeg = (zOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.02, zOffset);

    const legMesh = new THREE.Mesh(assets.legGeo, skinMat);
    legMesh.position.y = -0.22;
    legMesh.castShadow = castShadow;
    legPivot.add(legMesh);

    const sockMesh = new THREE.Mesh(
      assets.collarGeo,
      assets.sockMat,
    );
    sockMesh.scale.set(0.65, 2.2, 0.65);
    sockMesh.position.y = -0.35;
    legPivot.add(sockMesh);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(isLeft ? 0.03 : -0.03, -0.45, 0);
    const shoeUpper = new THREE.Mesh(
      assets.shoeGeo,
      isLeft ? assets.leftShoeMat : assets.rightShoeMat,
    );
    shoeUpper.castShadow = castShadow;
    shoeGroup.add(shoeUpper);
    const shoeSole = new THREE.Mesh(assets.soleGeo, assets.soleMat);
    shoeSole.position.y = -0.045;
    shoeGroup.add(shoeSole);
    // Rotate shoe to face center (+X for left team, -X for right team)
    shoeGroup.rotation.y = Math.PI / 2;
    legPivot.add(shoeGroup);

    return legPivot;
  };

  const leftLegPivot = makeLeg(0.095);
  const rightLegPivot = makeLeg(-0.095);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // Shorts pelvis
  const shorts = new THREE.Mesh(
    assets.shortsGeo,
    isLeft ? assets.leftShortsMat : assets.rightShortsMat,
  );
  shorts.position.y = 0.02;
  shorts.castShadow = castShadow;
  bodyPivot.add(shorts);

  // Torso group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.1;
  bodyPivot.add(torsoGroup);

  // Multi-material jersey (sides use front/back number texture, rest solid color)
  const torsoMats = [
    solidJerseyMat, // +X
    solidJerseyMat, // -X
    solidJerseyMat, // +Y
    solidJerseyMat, // -Y
    jerseyMat, // +Z (camera facing!)
    jerseyMat, // -Z
  ];
  const torsoMesh = new THREE.Mesh(assets.torsoGeo, torsoMats);
  torsoMesh.position.y = 0.2;
  torsoMesh.castShadow = castShadow;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  const collar = new THREE.Mesh(assets.collarGeo, assets.whiteMat);
  collar.position.y = 0.41;
  torsoGroup.add(collar);

  // Articulated Arms (reach forward along +/-X toward the rope)
  const makeArm = (zOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(0, 0.34, zOffset);

    const armMesh = new THREE.Mesh(assets.armGeo, skinMat);
    // Rotate capsule so it extends horizontally toward center (+X or -X) then hangs slightly down
    armMesh.rotation.z = isLeft ? -Math.PI / 2.25 : Math.PI / 2.25;
    armMesh.position.set(isLeft ? 0.18 : -0.18, -0.04, 0);
    armMesh.castShadow = castShadow;
    armPivot.add(armMesh);

    const hand = new THREE.Mesh(assets.handGeo, skinMat);
    hand.position.set(isLeft ? 0.34 : -0.34, -0.08, 0);
    hand.castShadow = castShadow;
    armPivot.add(hand);

    return armPivot;
  };

  const leftArmPivot = makeArm(0.15);
  const rightArmPivot = makeArm(-0.15);
  torsoGroup.add(leftArmPivot, rightArmPivot);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.56;
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(assets.headGeo, skinMat);
  head.castShadow = castShadow;
  headGroup.add(head);

  // Expressive Eyes facing camera (+Z) & slight turn toward center (+/-X)
  const faceYaw = isLeft ? 0.28 : -0.28;
  const faceGroup = new THREE.Group();
  faceGroup.rotation.y = faceYaw;
  headGroup.add(faceGroup);

  for (const eyeX of [-0.068, 0.068]) {
    const eye = new THREE.Mesh(assets.eyeGeo, assets.whiteMat);
    eye.position.set(eyeX, 0.025, 0.172);
    const pupil = new THREE.Mesh(assets.pupilGeo, assets.pupilMat);
    pupil.position.set(eyeX + (isLeft ? 0.008 : -0.008), 0.025, 0.195);
    faceGroup.add(eye, pupil);
  }

  // Inclusive Nusantara Hair / Sports Hijab
  if (hasHijab) {
    const hijab = new THREE.Mesh(assets.hijabGeo, assets.whiteMat);
    hijab.position.set(0, 0.015, -0.015);
    hijab.castShadow = castShadow;
    const drape = new THREE.Mesh(assets.hijabDrapeGeo, assets.whiteMat);
    drape.position.set(0, -0.11, -0.01);
    headGroup.add(hijab, drape);
  } else {
    const hair = new THREE.Mesh(assets.hairCapGeo, hairMat);
    hair.position.y = 0.02;
    hair.rotation.x = -0.18;
    hair.castShadow = castShadow;
    headGroup.add(hair);

    if (hasPonytail) {
      const tail = new THREE.Mesh(assets.ponytailGeo, hairMat);
      tail.position.set(isLeft ? -0.18 : 0.18, 0.06, -0.08);
      headGroup.add(tail);
    }
  }

  // Anchor (#N) wears a bold golden/cyan captain headband
  if (isAnchor) {
    const band = new THREE.Mesh(
      assets.headbandGeo,
      isLeft ? assets.leftBandMat : assets.rightBandMat,
    );
    band.rotation.x = Math.PI / 2 - 0.15;
    band.position.y = 0.065;
    headGroup.add(band);
  }

  // Overhead spotlight floating gem (only visible on highlighted participant)
  const spotlightMarker = new THREE.Mesh(
    assets.markerGeo,
    assets.goldMarkerMat,
  );
  spotlightMarker.position.y = 1.56;
  spotlightMarker.visible = false;
  root.add(spotlightMarker);

  const currentAngles = {
    leanZ: isLeft ? 0.16 : -0.16,
    torsoTwistY: 0,
    bodyBobY: 0,
    headNodX: 0,
    headTiltZ: 0,
    leftArmX: -0.22,
    leftArmZ: 0.3,
    rightArmX: 0.22,
    rightArmZ: 0.26,
    leftThighZ: isLeft ? -0.28 : 0.28,
    rightThighZ: isLeft ? 0.24 : -0.24,
  };

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    spotlightRing,
    spotlightMarker,
    side,
    playerNumber,
    currentAngles,
    dispose: () => {
      jerseyTex.dispose();
      jerseyMat.dispose();
      solidJerseyMat.dispose();
    },
  };
}

/**
 * Smoothly updates joint orientations using exponential damping so every pose transition
 * feels weighted and fluid without snappy pops or GC allocations.
 */
export function updateStudentRigPose(
  rig: StudentRig3D,
  options: {
    pose: StudentPose;
    phaseTime: number;
    dt: number;
    isHighlighted: boolean;
    reducedMotion: boolean;
  },
): void {
  const {pose, phaseTime, dt, isHighlighted, reducedMotion} = options;
  const target = computeProceduralLimbAngles({
    pose,
    side: rig.side,
    phaseTime,
    playerNumber: rig.playerNumber,
    isHighlighted,
    reducedMotion,
  });

  const lambda = pose === 'paused' ? 20 : reducedMotion ? 16 : 11;
  const c = rig.currentAngles;

  c.leanZ = THREE.MathUtils.damp(c.leanZ, target.leanZ, lambda, dt);
  c.torsoTwistY = THREE.MathUtils.damp(
    c.torsoTwistY,
    target.torsoTwistY,
    lambda,
    dt,
  );
  c.bodyBobY = THREE.MathUtils.damp(c.bodyBobY, target.bodyBobY, lambda, dt);
  c.headNodX = THREE.MathUtils.damp(c.headNodX, target.headNodX, lambda, dt);
  c.headTiltZ = THREE.MathUtils.damp(
    c.headTiltZ,
    target.headTiltZ,
    lambda,
    dt,
  );
  c.leftArmX = THREE.MathUtils.damp(c.leftArmX, target.leftArmX, lambda, dt);
  c.leftArmZ = THREE.MathUtils.damp(c.leftArmZ, target.leftArmZ, lambda, dt);
  c.rightArmX = THREE.MathUtils.damp(
    c.rightArmX,
    target.rightArmX,
    lambda,
    dt,
  );
  c.rightArmZ = THREE.MathUtils.damp(
    c.rightArmZ,
    target.rightArmZ,
    lambda,
    dt,
  );
  c.leftThighZ = THREE.MathUtils.damp(
    c.leftThighZ,
    target.leftThighZ,
    lambda,
    dt,
  );
  c.rightThighZ = THREE.MathUtils.damp(
    c.rightThighZ,
    target.rightThighZ,
    lambda,
    dt,
  );

  rig.bodyPivot.position.y = 0.52 + c.bodyBobY;
  rig.torsoGroup.rotation.set(0, c.torsoTwistY, c.leanZ);
  rig.headGroup.rotation.set(c.headNodX, 0, c.headTiltZ);

  const isLeft = rig.side === 'left';
  if (pose === 'victory_cheer' || pose === 'victory_clap') {
    rig.leftArmPivot.rotation.set(c.leftArmX, 0, isLeft ? c.leftArmZ : -c.leftArmZ);
    rig.rightArmPivot.rotation.set(
      c.rightArmX,
      0,
      isLeft ? c.rightArmZ : -c.rightArmZ,
    );
  } else {
    rig.leftArmPivot.rotation.set(c.leftArmX, 0, isLeft ? -0.1 : 0.1);
    rig.rightArmPivot.rotation.set(c.rightArmX, 0, isLeft ? -0.1 : 0.1);
  }

  rig.leftLegPivot.rotation.z = c.leftThighZ;
  rig.rightLegPivot.rotation.z = c.rightThighZ;

  // Spotlight visual cues for active participant
  rig.spotlightRing.visible = isHighlighted;
  rig.spotlightMarker.visible = isHighlighted;
  if (isHighlighted) {
    const pulseScale = reducedMotion
      ? 1
      : 1 + Math.sin(phaseTime * 5) * 0.08;
    rig.spotlightRing.scale.setScalar(pulseScale);
    rig.spotlightMarker.position.y =
      1.54 + (reducedMotion ? 0 : Math.sin(phaseTime * 4.5) * 0.06);
    rig.spotlightMarker.rotation.y = phaseTime * 2.2;
  }
}
