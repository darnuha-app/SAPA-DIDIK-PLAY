import * as THREE from 'three';
import type {StudentPose} from './animationState';
import type {TeamSide} from './engine';
import {
  getNusantaraStudentProfile,
  type NusantaraStudentVariant,
} from './IndonesianStudentSvg';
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
  variant: NusantaraStudentVariant;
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
    clapPhase: number;
  };
  dispose: () => void;
}

const SKIN_TONES = [0xf4c7a1, 0xe5ae82, 0xce9263, 0xa87048];
const HAIR_TONES = [0x1e2430, 0x29201b, 0x1b1f27, 0x2a2220];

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
  twintailGeo: THREE.SphereGeometry;
  bobBackGeo: THREE.SphereGeometry;
  capCrownGeo: THREE.SphereGeometry;
  capVisorGeo: THREE.BoxGeometry;
  clipGeo: THREE.BoxGeometry;
  armGeo: THREE.CapsuleGeometry;
  sleeveGeo: THREE.CapsuleGeometry;
  handGeo: THREE.SphereGeometry;
  legGeo: THREE.CapsuleGeometry;
  shoeGeo: THREE.BoxGeometry;
  soleGeo: THREE.BoxGeometry;
  headbandGeo: THREE.TorusGeometry;
  ribbonTailGeo: THREE.BoxGeometry;
  ringGeo: THREE.RingGeometry;
  markerGeo: THREE.OctahedronGeometry;
  whiteMat: THREE.MeshStandardMaterial;
  pupilMat: THREE.MeshStandardMaterial;
  sockMat: THREE.MeshStandardMaterial;
  soleMat: THREE.MeshStandardMaterial;
  modestDarkMat: THREE.MeshStandardMaterial;
  leftPrimaryMat: THREE.MeshStandardMaterial;
  rightPrimaryMat: THREE.MeshStandardMaterial;
  leftShortsMat: THREE.MeshStandardMaterial;
  rightShortsMat: THREE.MeshStandardMaterial;
  leftShoeMat: THREE.MeshStandardMaterial;
  rightShoeMat: THREE.MeshStandardMaterial;
  leftAccentMat: THREE.MeshStandardMaterial;
  rightAccentMat: THREE.MeshStandardMaterial;
  sdCapRedMat: THREE.MeshStandardMaterial;
  goldMarkerMat: THREE.MeshStandardMaterial;
  spotlightRingMat: THREE.MeshBasicMaterial;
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
  const hijabGeo = new THREE.SphereGeometry(0.212, 16, 12);
  const hijabDrapeGeo = new THREE.CylinderGeometry(0.19, 0.25, 0.24, 14);
  const ponytailGeo = new THREE.SphereGeometry(0.088, 10, 8);
  const twintailGeo = new THREE.SphereGeometry(0.078, 10, 8);
  const bobBackGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const capCrownGeo = new THREE.SphereGeometry(
    0.206,
    16,
    10,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.52,
  );
  const capVisorGeo = new THREE.BoxGeometry(0.18, 0.025, 0.22);
  const clipGeo = new THREE.BoxGeometry(0.07, 0.028, 0.025);
  const armGeo = new THREE.CapsuleGeometry(0.056, 0.24, 6, 10);
  const sleeveGeo = new THREE.CapsuleGeometry(0.064, 0.12, 6, 10);
  const handGeo = new THREE.SphereGeometry(0.065, 10, 8);
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.28, 6, 10);
  const shoeGeo = new THREE.BoxGeometry(0.14, 0.08, 0.22);
  const soleGeo = new THREE.BoxGeometry(0.148, 0.03, 0.23);
  const headbandGeo = new THREE.TorusGeometry(0.194, 0.026, 8, 20);
  const ribbonTailGeo = new THREE.BoxGeometry(0.12, 0.038, 0.018);
  const ringGeo = new THREE.RingGeometry(0.35, 0.46, 28);
  const markerGeo = new THREE.OctahedronGeometry(0.11, 0);

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.02,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x0f1b2d,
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
  const modestDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.04,
  });
  const leftPrimaryMat = new THREE.MeshStandardMaterial({
    color: 0xe14b4b,
    roughness: 0.56,
    metalness: 0.04,
  });
  const rightPrimaryMat = new THREE.MeshStandardMaterial({
    color: 0x1d6fe8,
    roughness: 0.56,
    metalness: 0.04,
  });
  const leftShortsMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.78,
  });
  const rightShortsMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.78,
  });
  const leftShoeMat = new THREE.MeshStandardMaterial({
    color: 0xe14b4b,
    roughness: 0.36,
    metalness: 0.08,
  });
  const rightShoeMat = new THREE.MeshStandardMaterial({
    color: 0x1d6fe8,
    roughness: 0.36,
    metalness: 0.08,
  });
  const leftAccentMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    roughness: 0.45,
  });
  const rightAccentMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.45,
  });
  const sdCapRedMat = new THREE.MeshStandardMaterial({
    color: 0xe14b4b,
    roughness: 0.52,
  });
  const goldMarkerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.85,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
  });
  const spotlightRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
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
    twintailGeo,
    bobBackGeo,
    capCrownGeo,
    capVisorGeo,
    clipGeo,
    armGeo,
    sleeveGeo,
    handGeo,
    legGeo,
    shoeGeo,
    soleGeo,
    headbandGeo,
    ribbonTailGeo,
    ringGeo,
    markerGeo,
    whiteMat,
    pupilMat,
    sockMat,
    soleMat,
    modestDarkMat,
    leftPrimaryMat,
    rightPrimaryMat,
    leftShortsMat,
    rightShortsMat,
    leftShoeMat,
    rightShoeMat,
    leftAccentMat,
    rightAccentMat,
    sdCapRedMat,
    goldMarkerMat,
    spotlightRingMat,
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
      twintailGeo.dispose();
      bobBackGeo.dispose();
      capCrownGeo.dispose();
      capVisorGeo.dispose();
      clipGeo.dispose();
      armGeo.dispose();
      sleeveGeo.dispose();
      handGeo.dispose();
      legGeo.dispose();
      shoeGeo.dispose();
      soleGeo.dispose();
      headbandGeo.dispose();
      ribbonTailGeo.dispose();
      ringGeo.dispose();
      markerGeo.dispose();
      whiteMat.dispose();
      pupilMat.dispose();
      sockMat.dispose();
      soleMat.dispose();
      modestDarkMat.dispose();
      leftPrimaryMat.dispose();
      rightPrimaryMat.dispose();
      leftShortsMat.dispose();
      rightShortsMat.dispose();
      leftShoeMat.dispose();
      rightShoeMat.dispose();
      leftAccentMat.dispose();
      rightAccentMat.dispose();
      sdCapRedMat.dispose();
      goldMarkerMat.dispose();
      spotlightRingMat.dispose();
      skinMats.forEach((m) => m.dispose());
      hairMats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds an articulated 10+ part Nusantara student athlete grounded at (0, 0, 0),
 * aligned with `slot4-poses-sheet-16x9.webp` and `getNusantaraStudentProfile`.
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
    scale,
    maxAnisotropy,
    castShadow,
  } = options;

  const isLeft = side === 'left';
  const profile = getNusantaraStudentProfile(side, playerNumber);
  const skinIdx = (playerNumber - 1 + (isLeft ? 0 : 2)) % assets.skinMats.length;
  const hairIdx = (playerNumber - 1 + (isLeft ? 0 : 1)) % assets.hairMats.length;
  const skinMat = assets.skinMats[skinIdx];
  const hairMat = assets.hairMats[hairIdx];
  const teamPrimaryMat = isLeft ? assets.leftPrimaryMat : assets.rightPrimaryMat;
  const teamShortsMat = profile.modestSportwear
    ? assets.modestDarkMat
    : isLeft
      ? assets.leftShortsMat
      : assets.rightShortsMat;
  const limbClothOrSkinMat = profile.modestSportwear
    ? assets.modestDarkMat
    : skinMat;

  const jerseyTex = createJerseyNumberTexture(side, playerNumber, maxAnisotropy);
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: jerseyTex,
    roughness: 0.7,
    metalness: 0.04,
  });
  const solidJerseyMat = new THREE.MeshStandardMaterial({
    color: isLeft ? 0xe14b4b : 0x1d6fe8,
    roughness: 0.7,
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

  // 2. Active Spotlight Ground Ring
  const spotlightRing = new THREE.Mesh(assets.ringGeo, assets.spotlightRingMat);
  spotlightRing.rotation.x = -Math.PI / 2;
  spotlightRing.position.y = 0.025;
  spotlightRing.visible = false;
  root.add(spotlightRing);

  // 3. Body Pivot at hip height (y = 0.52m)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.52;
  root.add(bodyPivot);

  // 4. Articulated Legs + White Socks / Modest Track Pants + Anti-Slip Sneakers
  const makeLeg = (zOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.02, zOffset);

    const legMesh = new THREE.Mesh(assets.legGeo, limbClothOrSkinMat);
    legMesh.position.y = -0.22;
    legMesh.castShadow = castShadow;
    legPivot.add(legMesh);

    if (!profile.modestSportwear) {
      const sockMesh = new THREE.Mesh(assets.collarGeo, assets.sockMat);
      sockMesh.scale.set(0.65, 2.2, 0.65);
      sockMesh.position.y = -0.35;
      legPivot.add(sockMesh);
    }

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(isLeft ? 0.03 : -0.03, -0.45, 0);
    const shoeUpper = new THREE.Mesh(
      assets.shoeGeo,
      profile.modestSportwear
        ? assets.sockMat
        : isLeft
          ? assets.leftShoeMat
          : assets.rightShoeMat,
    );
    shoeUpper.castShadow = castShadow;
    shoeGroup.add(shoeUpper);
    const shoeSole = new THREE.Mesh(assets.soleGeo, assets.soleMat);
    shoeSole.position.y = -0.045;
    shoeGroup.add(shoeSole);
    shoeGroup.rotation.y = Math.PI / 2;
    legPivot.add(shoeGroup);

    return legPivot;
  };

  const leftLegPivot = makeLeg(0.095);
  const rightLegPivot = makeLeg(-0.095);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // 5. Pelvis / Shorts
  const shorts = new THREE.Mesh(assets.shortsGeo, teamShortsMat);
  shorts.position.y = 0.02;
  shorts.castShadow = castShadow;
  bodyPivot.add(shorts);

  // 6. Torso with multi-material #1..#7 number jersey + white collar
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.1;
  bodyPivot.add(torsoGroup);

  const torsoMats = [
    solidJerseyMat, // +X
    solidJerseyMat, // -X
    solidJerseyMat, // +Y
    solidJerseyMat, // -Y
    jerseyMat, // +Z (camera facing)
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

  // 7. Articulated Arms + Team Jersey Sleeves + Gripping Fists
  const makeArm = (zOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(0, 0.34, zOffset);

    const sleeve = new THREE.Mesh(assets.sleeveGeo, teamPrimaryMat);
    sleeve.rotation.z = isLeft ? -Math.PI / 2.25 : Math.PI / 2.25;
    sleeve.position.set(isLeft ? 0.09 : -0.09, -0.015, 0);
    sleeve.castShadow = castShadow;
    armPivot.add(sleeve);

    const armMesh = new THREE.Mesh(assets.armGeo, limbClothOrSkinMat);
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

  // 8. Head Group + Expressive Eyes + Nusantara Variations (Slot 4)
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.56;
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(assets.headGeo, skinMat);
  head.castShadow = castShadow;
  headGroup.add(head);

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

  switch (profile.variant) {
    case 'hijab_sport': {
      const hijab = new THREE.Mesh(assets.hijabGeo, assets.modestDarkMat);
      hijab.position.set(0, 0.015, -0.018);
      hijab.castShadow = castShadow;
      const drape = new THREE.Mesh(assets.hijabDrapeGeo, assets.modestDarkMat);
      drape.position.set(0, -0.11, -0.012);
      const pin = new THREE.Mesh(assets.clipGeo, teamPrimaryMat);
      pin.position.set(isLeft ? 0.05 : -0.05, -0.08, 0.2);
      headGroup.add(hijab, drape, pin);
      break;
    }

    case 'sd_cap': {
      const hair = new THREE.Mesh(assets.hairCapGeo, hairMat);
      hair.position.y = 0.02;
      hair.rotation.x = -0.18;
      hair.castShadow = castShadow;
      const capCrown = new THREE.Mesh(assets.capCrownGeo, assets.sdCapRedMat);
      capCrown.position.y = 0.05;
      capCrown.castShadow = castShadow;
      const capFront = new THREE.Mesh(assets.clipGeo, assets.whiteMat);
      capFront.scale.set(1.6, 2.2, 1.2);
      capFront.position.set(isLeft ? 0.16 : -0.16, 0.08, 0.04);
      capFront.rotation.y = isLeft ? 0.35 : -0.35;
      const capVisor = new THREE.Mesh(assets.capVisorGeo, assets.leftShortsMat);
      capVisor.position.set(isLeft ? 0.21 : -0.21, 0.05, 0);
      capVisor.rotation.z = isLeft ? -0.15 : 0.15;
      headGroup.add(hair, capCrown, capFront, capVisor);
      break;
    }

    case 'twintails': {
      const hair = new THREE.Mesh(assets.hairCapGeo, hairMat);
      hair.position.y = 0.02;
      hair.rotation.x = -0.18;
      hair.castShadow = castShadow;
      const tailL = new THREE.Mesh(assets.twintailGeo, hairMat);
      tailL.position.set(isLeft ? -0.14 : 0.14, 0.07, 0.14);
      const tailR = new THREE.Mesh(assets.twintailGeo, hairMat);
      tailR.position.set(isLeft ? -0.14 : 0.14, 0.07, -0.14);
      const tieL = new THREE.Mesh(assets.clipGeo, teamPrimaryMat);
      tieL.position.set(isLeft ? -0.1 : 0.1, 0.09, 0.13);
      const tieR = new THREE.Mesh(assets.clipGeo, teamPrimaryMat);
      tieR.position.set(isLeft ? -0.1 : 0.1, 0.09, -0.13);
      headGroup.add(hair, tailL, tailR, tieL, tieR);
      break;
    }

    case 'ponytail': {
      const hair = new THREE.Mesh(assets.hairCapGeo, hairMat);
      hair.position.y = 0.02;
      hair.rotation.x = -0.18;
      hair.castShadow = castShadow;
      const tail = new THREE.Mesh(assets.ponytailGeo, hairMat);
      tail.position.set(isLeft ? -0.2 : 0.2, 0.06, -0.04);
      const tie = new THREE.Mesh(assets.clipGeo, teamPrimaryMat);
      tie.position.set(isLeft ? -0.17 : 0.17, 0.08, -0.03);
      headGroup.add(hair, tail, tie);
      break;
    }

    case 'bob_clip': {
      const hair = new THREE.Mesh(assets.hairCapGeo, hairMat);
      hair.position.y = 0.02;
      hair.rotation.x = -0.12;
      hair.castShadow = castShadow;
      const bobBack = new THREE.Mesh(assets.bobBackGeo, hairMat);
      bobBack.position.set(isLeft ? -0.13 : 0.13, -0.02, -0.04);
      const clip = new THREE.Mesh(
        assets.clipGeo,
        isLeft ? assets.leftAccentMat : assets.rightAccentMat,
      );
      clip.position.set(isLeft ? 0.04 : -0.04, 0.1, 0.17);
      headGroup.add(hair, bobBack, clip);
      break;
    }

    case 'captain_headband': {
      const hair = new THREE.Mesh(assets.hairCapGeo, hairMat);
      hair.position.y = 0.02;
      hair.rotation.x = -0.18;
      hair.castShadow = castShadow;
      const band = new THREE.Mesh(assets.headbandGeo, teamPrimaryMat);
      band.rotation.x = Math.PI / 2 - 0.15;
      band.position.y = 0.068;
      const tailTop = new THREE.Mesh(assets.ribbonTailGeo, teamPrimaryMat);
      tailTop.position.set(isLeft ? -0.21 : 0.21, 0.08, -0.04);
      tailTop.rotation.z = isLeft ? 0.35 : -0.35;
      const tailLow = new THREE.Mesh(assets.ribbonTailGeo, teamPrimaryMat);
      tailLow.position.set(isLeft ? -0.2 : 0.2, 0.03, -0.06);
      tailLow.rotation.z = isLeft ? -0.25 : 0.25;
      headGroup.add(hair, band, tailTop, tailLow);
      break;
    }

    case 'short_hair':
    default: {
      const hair = new THREE.Mesh(assets.hairCapGeo, hairMat);
      hair.position.y = 0.02;
      hair.rotation.x = -0.18;
      hair.castShadow = castShadow;
      headGroup.add(hair);
      break;
    }
  }

  // 9. Overhead spotlight floating gem (only visible on active participant)
  const spotlightMarker = new THREE.Mesh(
    assets.markerGeo,
    assets.goldMarkerMat,
  );
  spotlightMarker.position.y = 1.62;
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
    clapPhase: 0,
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
    variant: profile.variant,
    currentAngles,
    dispose: () => {
      jerseyTex.dispose();
      jerseyMat.dispose();
      solidJerseyMat.dispose();
    },
  };
}

/**
 * Smoothly updates joint orientations using exponential damping (`THREE.MathUtils.damp`)
 * so every pose transition feels weighted and fluid without snappy pops or GC allocations.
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

  const safeDt = dt > 0 ? dt : 0.016;
  const lambda = pose === 'paused' ? 22 : reducedMotion ? 16 : 11;
  const c = rig.currentAngles;

  c.leanZ = THREE.MathUtils.damp(c.leanZ, target.leanZ, lambda, safeDt);
  c.torsoTwistY = THREE.MathUtils.damp(
    c.torsoTwistY,
    target.torsoTwistY,
    lambda,
    safeDt,
  );
  c.bodyBobY = THREE.MathUtils.damp(c.bodyBobY, target.bodyBobY, lambda, safeDt);
  c.headNodX = THREE.MathUtils.damp(c.headNodX, target.headNodX, lambda, safeDt);
  c.headTiltZ = THREE.MathUtils.damp(
    c.headTiltZ,
    target.headTiltZ,
    lambda,
    safeDt,
  );
  c.leftArmX = THREE.MathUtils.damp(c.leftArmX, target.leftArmX, lambda, safeDt);
  c.leftArmZ = THREE.MathUtils.damp(c.leftArmZ, target.leftArmZ, lambda, safeDt);
  c.rightArmX = THREE.MathUtils.damp(
    c.rightArmX,
    target.rightArmX,
    lambda,
    safeDt,
  );
  c.rightArmZ = THREE.MathUtils.damp(
    c.rightArmZ,
    target.rightArmZ,
    lambda,
    safeDt,
  );
  c.leftThighZ = THREE.MathUtils.damp(
    c.leftThighZ,
    target.leftThighZ,
    lambda,
    safeDt,
  );
  c.rightThighZ = THREE.MathUtils.damp(
    c.rightThighZ,
    target.rightThighZ,
    lambda,
    safeDt,
  );
  c.clapPhase = THREE.MathUtils.damp(
    c.clapPhase,
    target.clapPhase,
    lambda,
    safeDt,
  );

  rig.bodyPivot.position.y = 0.52 + c.bodyBobY;
  rig.torsoGroup.rotation.set(0, c.torsoTwistY, c.leanZ);
  rig.headGroup.rotation.set(c.headNodX, 0, c.headTiltZ);

  const isLeft = rig.side === 'left';
  if (pose === 'victory_cheer') {
    rig.leftArmPivot.rotation.set(
      c.leftArmX,
      0,
      isLeft ? c.leftArmZ : -c.leftArmZ,
    );
    rig.rightArmPivot.rotation.set(
      c.rightArmX,
      0,
      isLeft ? c.rightArmZ : -c.rightArmZ,
    );
  } else if (pose === 'victory_clap') {
    const clapInward = (0.28 + c.clapPhase * 0.24) * (isLeft ? 1 : -1);
    rig.leftArmPivot.rotation.set(
      c.leftArmX,
      clapInward,
      isLeft ? c.leftArmZ : -c.leftArmZ,
    );
    rig.rightArmPivot.rotation.set(
      c.rightArmX,
      -clapInward,
      isLeft ? c.rightArmZ : -c.rightArmZ,
    );
  } else if (pose === 'stumble_mild') {
    rig.leftArmPivot.rotation.set(c.leftArmX, isLeft ? -0.35 : 0.35, isLeft ? 0.36 : -0.36);
    rig.rightArmPivot.rotation.set(c.rightArmX, isLeft ? 0.35 : -0.35, isLeft ? -0.25 : 0.25);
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
      1.6 + (reducedMotion ? 0 : Math.sin(phaseTime * 4.5) * 0.06);
    rig.spotlightMarker.rotation.y = phaseTime * 2.2;
  }
}
