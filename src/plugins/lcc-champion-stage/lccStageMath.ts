import type {
  LccPhase,
  LccRoundId,
  MembersPerTeam,
  StudioThemeId,
  TeamVisualStatus,
} from './engine';

export interface StudioThemePalette {
  id: StudioThemeId;
  label: string;
  shortLabel: string;
  backgroundHex: string;
  fogHex: string;
  fogDensity: number;
  floorBaseHex: string;
  floorAccentHex: string;
  primaryNeonHex: string;
  secondaryGoldHex: string;
  trussMetalHex: string;
  keyLightHex: string;
  hemiSkyHex: string;
  hemiGroundHex: string;
  rimLightLeftHex: string;
  rimLightRightHex: string;
  ledBgTopHex: string;
  ledBgBottomHex: string;
  ledBorderHex: string;
  spotlightHex: string;
  podiumBodyHex: string;
  podiumTrimHex: string;
}

export const STUDIO_THEME_PALETTES: Record<StudioThemeId, StudioThemePalette> =
  {
    cyber_cyan_gold: {
      id: 'cyber_cyan_gold',
      label: 'Cyber Cyan-Gold',
      shortLabel: 'Cyan-Gold',
      backgroundHex: '#060E20',
      fogHex: '#060E20',
      fogDensity: 0.026,
      floorBaseHex: '#0B1730',
      floorAccentHex: '#152C54',
      primaryNeonHex: '#22D3EE',
      secondaryGoldHex: '#F59E0B',
      trussMetalHex: '#64748B',
      keyLightHex: '#FFF3DC',
      hemiSkyHex: '#7DD3FC',
      hemiGroundHex: '#1E293B',
      rimLightLeftHex: '#22D3EE',
      rimLightRightHex: '#F59E0B',
      ledBgTopHex: '#0A1E3D',
      ledBgBottomHex: '#040B1A',
      ledBorderHex: '#22D3EE',
      spotlightHex: '#67E8F9',
      podiumBodyHex: '#101E3A',
      podiumTrimHex: '#F59E0B',
    },
    merah_putih_gala: {
      id: 'merah_putih_gala',
      label: 'Merah Putih Gala',
      shortLabel: 'Merah Putih',
      backgroundHex: '#16080E',
      fogHex: '#16080E',
      fogDensity: 0.026,
      floorBaseHex: '#240E17',
      floorAccentHex: '#431625',
      primaryNeonHex: '#F43F5E',
      secondaryGoldHex: '#FBBF24',
      trussMetalHex: '#94A3B8',
      keyLightHex: '#FFF6E5',
      hemiSkyHex: '#FECDD3',
      hemiGroundHex: '#2D1119',
      rimLightLeftHex: '#EF4444',
      rimLightRightHex: '#FBBF24',
      ledBgTopHex: '#3B0F1E',
      ledBgBottomHex: '#14060B',
      ledBorderHex: '#FBBF24',
      spotlightHex: '#FDE68A',
      podiumBodyHex: '#2A101B',
      podiumTrimHex: '#F8FAFC',
    },
    emerald_arena: {
      id: 'emerald_arena',
      label: 'Emerald Arena',
      shortLabel: 'Emerald',
      backgroundHex: '#051714',
      fogHex: '#051714',
      fogDensity: 0.026,
      floorBaseHex: '#09241E',
      floorAccentHex: '#114036',
      primaryNeonHex: '#10B981',
      secondaryGoldHex: '#F59E0B',
      trussMetalHex: '#64748B',
      keyLightHex: '#FEF9E7',
      hemiSkyHex: '#6EE7B7',
      hemiGroundHex: '#0C2922',
      rimLightLeftHex: '#10B981',
      rimLightRightHex: '#F59E0B',
      ledBgTopHex: '#0A332A',
      ledBgBottomHex: '#03120F',
      ledBorderHex: '#34D399',
      spotlightHex: '#A7F3D0',
      podiumBodyHex: '#0D2923',
      podiumTrimHex: '#F59E0B',
    },
  };

export const STUDIO_THEME_IDS: readonly StudioThemeId[] = [
  'cyber_cyan_gold',
  'merah_putih_gala',
  'emerald_arena',
] as const;

export interface PodiumLayoutSlot {
  index: number;
  x: number;
  y: number;
  z: number;
  /** Facing angle in radians around Y so the podium turns smoothly toward center camera */
  yaw: number;
  /** 0 = front/single arc, 1 = elevated back riser arc (narrow viewport 5-7 teams) */
  row: 0 | 1;
  /** Subtle uniform scale factor to keep 2..7 podiums balanced */
  scale: number;
}

export interface PodiumLayoutResult {
  isTwoRowNarrow: boolean;
  backRiserHeight: number;
  slots: PodiumLayoutSlot[];
}

/**
 * Computes grounded 3D curved-arc positions for 1..7 contestant podiums.
 * - `1` team (Solo): centered hero podium facing straight forward.
 * - `2` teams (1v1 Duel / Online): symmetrical prestige pair angled gently inward.
 * - `3..7` teams on wide screens (`viewportWidth >= 760`): sweeping broadcast semicircle arc.
 * - `5..7` teams on narrow screens (`viewportWidth < 760`): automatic 2-row curved `4+3` / `3+2` / `3+3`
 *   arrangement with an elevated back riser so LED scores and avatars remain crisp.
 */
export function computePodiumLayouts(params: {
  teamCount: number;
  viewportWidth: number;
}): PodiumLayoutResult {
  const count = Math.max(1, Math.min(7, Math.round(params.teamCount)));
  const isTwoRowNarrow = params.viewportWidth < 760 && count >= 5;
  const backRiserHeight = isTwoRowNarrow ? 0.56 : 0;

  if (count === 1) {
    return {
      isTwoRowNarrow: false,
      backRiserHeight: 0,
      slots: [{index: 0, x: 0, y: 0, z: 0.4, yaw: 0, row: 0, scale: 1.08}],
    };
  }

  if (count === 2) {
    return {
      isTwoRowNarrow: false,
      backRiserHeight: 0,
      slots: [
        {index: 0, x: -2.05, y: 0, z: 0.35, yaw: 0.18, row: 0, scale: 1.04},
        {index: 1, x: 2.05, y: 0, z: 0.35, yaw: -0.18, row: 0, scale: 1.04},
      ],
    };
  }

  if (isTwoRowNarrow) {
    // Back row gets ceil(N/2) -> 4 for 7, 3 for 6, 3 for 5; front row gets floor(N/2) -> 3 for 7, 3 for 6, 2 for 5
    const backCount = Math.ceil(count / 2);
    const frontCount = count - backCount;
    const slots: PodiumLayoutSlot[] = [];

    const backSpacing = backCount >= 4 ? 1.88 : 2.18;
    const frontSpacing = frontCount >= 3 ? 2.05 : 2.45;
    const scale = count >= 7 ? 0.86 : 0.9;

    // Front row first (indices 0 .. frontCount-1) or sequential left-to-right across rows:
    // Place Teams 1..backCount on top/back arc (left-to-right) or front-first?
    // Front row = Teams 1..frontCount? Wait: TV quiz viewers read left-to-right top-to-bottom OR front-to-back.
    // Putting 1..backCount on back row (higher on screen) and rest on front row (lower on screen)
    // matches natural reading order (top row: 1,2,3,4; bottom row: 5,6,7) -> exact "4 + 3"!
    for (let i = 0; i < backCount; i++) {
      const t = backCount === 1 ? 0 : i / (backCount - 1) - 0.5; // -0.5 .. +0.5
      const x = t * (backCount - 1) * backSpacing;
      const arcDepth = Math.cos(t * Math.PI * 0.7) * 0.55;
      const z = -1.35 - arcDepth;
      const yaw = -t * 0.36;
      slots.push({
        index: i,
        x,
        y: backRiserHeight,
        z,
        yaw,
        row: 1,
        scale,
      });
    }

    for (let j = 0; j < frontCount; j++) {
      const t = frontCount === 1 ? 0 : j / (frontCount - 1) - 0.5;
      const x = t * (frontCount - 1) * frontSpacing;
      const arcDepth = Math.cos(t * Math.PI * 0.65) * 0.4;
      const z = 1.05 - arcDepth;
      const yaw = -t * 0.32;
      slots.push({
        index: backCount + j,
        x,
        y: 0,
        z,
        yaw,
        row: 0,
        scale: scale * 1.02,
      });
    }

    return {
      isTwoRowNarrow: true,
      backRiserHeight,
      slots,
    };
  }

  // Wide single curved broadcast arc (3..7 teams)
  const slots: PodiumLayoutSlot[] = [];
  const radiusX = count <= 3 ? 3.55 : count <= 5 ? 5.15 : 6.45;
  const radiusZ = count <= 3 ? 1.15 : count <= 5 ? 1.75 : 2.35;
  const maxAngle = count <= 3 ? 0.68 : count <= 5 ? 0.92 : 1.08; // radians half-span
  const scale = count <= 3 ? 1.0 : count <= 5 ? 0.92 : 0.84;

  for (let i = 0; i < count; i++) {
    const norm = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1 .. +1
    const angle = norm * maxAngle;
    const x = Math.sin(angle) * radiusX;
    // Outer podiums curve slightly forward toward camera, center sits smoothly back in the arc
    const z = (1 - Math.cos(angle)) * radiusZ - 0.25;
    const yaw = -angle * 0.42;
    slots.push({
      index: i,
      x,
      y: 0,
      z,
      yaw,
      row: 0,
      scale,
    });
  }

  return {
    isTwoRowNarrow: false,
    backRiserHeight: 0,
    slots,
  };
}

export interface AvatarSlotOffset {
  memberIndex: number;
  x: number;
  z: number;
  scale: number;
  isCaptain: boolean;
}

/**
 * Computes symmetric 1, 2, or 3 student avatar positions standing behind a podium.
 * - 1 member: full 1.0x centered contestant (Solo & 1-peserta).
 * - 2 members: side-by-side 0.90x balanced duo.
 * - 3 members: Captain center (0.94x, slightly closer to mic) + 2 wing teammates (0.84x).
 */
export function computeAvatarSlotOffsets(
  membersPerTeam: MembersPerTeam,
): AvatarSlotOffset[] {
  if (membersPerTeam === 1) {
    return [{memberIndex: 0, x: 0, z: -0.52, scale: 1.0, isCaptain: true}];
  }
  if (membersPerTeam === 2) {
    return [
      {memberIndex: 0, x: -0.34, z: -0.54, scale: 0.9, isCaptain: true},
      {memberIndex: 1, x: 0.34, z: -0.54, scale: 0.9, isCaptain: false},
    ];
  }
  return [
    {memberIndex: 0, x: 0, z: -0.48, scale: 0.94, isCaptain: true},
    {memberIndex: 1, x: -0.46, z: -0.62, scale: 0.84, isCaptain: false},
    {memberIndex: 2, x: 0.46, z: -0.62, scale: 0.84, isCaptain: false},
  ];
}

export interface StageCameraTarget {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

/**
 * Pure helper computing vertical world frustum bounds (`topY`, `bottomY`) along the camera centerline
 * at a given `worldZ` plane (e.g. `worldZ = -6.0` for the LED backdrop wall or `0.5` for front podiums).
 */
export function computeCameraFrustumYBoundsAtZ(
  cam: StageCameraTarget,
  worldZ: number,
): {topY: number; bottomY: number} {
  const dzCamLook = Math.max(0.1, cam.posZ - cam.lookZ);
  const pitchDownRad = Math.atan2(cam.posY - cam.lookY, dzCamLook);
  const halfFovRad = ((cam.fov * 0.5) * Math.PI) / 180;
  const distToPlane = Math.max(0.5, cam.posZ - worldZ);
  const topRayAngle = halfFovRad - pitchDownRad;
  const bottomRayAngle = -halfFovRad - pitchDownRad;
  return {
    topY: cam.posY + Math.tan(topRayAngle) * distToPlane,
    bottomY: cam.posY + Math.tan(bottomRayAngle) * distToPlane,
  };
}

/**
 * Computes broadcast TV camera framing across all viewport ratios & game phases.
 * Guarantees all 1..7 podiums and the entire giant LED header (`y <= 4.70` at `z = -6.0`)
 * remain cleanly framed on Desktop/IFP (`16:9` / ultra-wide strip), HP Landscape (`844x390`), and HP Portrait (`390x844`).
 */
export function computeStageCameraRig(params: {
  teamCount: number;
  viewportWidth: number;
  viewportHeight: number;
  phase: LccPhase;
  roundId: LccRoundId;
  activeTeamIndex: number | null;
  winnerTeamIndex: number | null;
  elapsedSeconds: number;
  reducedMotion: boolean;
}): StageCameraTarget {
  const safeW = Math.max(240, params.viewportWidth);
  const safeH = Math.max(120, params.viewportHeight);
  const aspect = safeW / safeH;

  const layout = computePodiumLayouts({
    teamCount: params.teamCount,
    viewportWidth: safeW,
  });

  // Measure horizontal span of podiums so camera backs up enough on narrow aspects
  let maxAbsX = 1.6;
  for (const slot of layout.slots) {
    maxAbsX = Math.max(maxAbsX, Math.abs(slot.x) + 1.15 * slot.scale);
  }

  // Base FOV & vertical framing calibrated to preserve full LED wall headroom
  const isUltraWideStrip = aspect > 2.4;
  const isPortraitLike = aspect < 1.35;
  const baseFov = isUltraWideStrip ? 39 : isPortraitLike ? 46 : 42;
  const vFovRad = (baseFov * Math.PI) / 180;
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

  // Required distance to fit full podium width with comfortable broadcast margin
  const requiredDistForWidth =
    (maxAbsX * 1.14) / Math.max(0.28, Math.tan(hFovRad / 2));
  const minDist = layout.isTwoRowNarrow
    ? 8.2
    : params.teamCount <= 2
      ? 7.2
      : 7.9;
  const baseZ = Math.max(minDist, Math.min(16.5, requiredDistForWidth));
  const baseY = layout.isTwoRowNarrow
    ? 3.25
    : isUltraWideStrip
      ? 2.1
      : 2.55;
  const baseLookY = layout.isTwoRowNarrow
    ? 1.55
    : isUltraWideStrip
      ? 1.52
      : 1.48;

  const motionFactor = params.reducedMotion ? 0 : 1;
  const gentleDriftX = Math.sin(params.elapsedSeconds * 0.28) * 0.35 * motionFactor;
  const gentleDriftY = Math.cos(params.elapsedSeconds * 0.22) * 0.08 * motionFactor;

  // Victory championship sweep
  if (params.phase === 'finished') {
    const winSlot =
      params.winnerTeamIndex !== null
        ? layout.slots[params.winnerTeamIndex] ?? layout.slots[0]
        : layout.slots[0];
    const sweepX = Math.sin(params.elapsedSeconds * 0.55) * 1.6 * motionFactor;
    return {
      posX: winSlot.x * 0.65 + sweepX,
      posY: baseY * 0.94 + 0.1,
      posZ: Math.max(6.4, baseZ * 0.78),
      lookX: winSlot.x * 0.85,
      lookY: winSlot.y + 1.52,
      lookZ: winSlot.z - 0.2,
      fov: baseFov - 1.5,
    };
  }

  // Round bumper dramatic crane reveal
  if (params.phase === 'round_bumper' || params.phase === 'tiebreaker_intro') {
    const craneX = Math.sin(params.elapsedSeconds * 0.85) * 1.9 * motionFactor;
    return {
      posX: craneX,
      posY: baseY + 0.45,
      posZ: baseZ + 0.9,
      lookX: 0,
      lookY: baseLookY + 0.28,
      lookZ: -1.4,
      fov: baseFov + 1.5,
    };
  }

  // Floating 3D Envelopes showcase
  if (params.phase === 'envelope_select') {
    return {
      posX: gentleDriftX * 0.6,
      posY: 2.5 + gentleDriftY,
      posZ: Math.max(7.2, baseZ * 0.92),
      lookX: 0,
      lookY: 1.68,
      lookZ: -0.6,
      fov: baseFov,
    };
  }

  // Active / Buzzed team focus (subtle broadcast push-in while keeping LED headline unclipped)
  if (
    params.activeTeamIndex !== null &&
    params.activeTeamIndex >= 0 &&
    params.activeTeamIndex < layout.slots.length &&
    (params.phase === 'question_active' ||
      params.phase === 'question_feedback' ||
      params.phase === 'fast_bot_wajib')
  ) {
    const focusSlot = layout.slots[params.activeTeamIndex];
    const zoomRatio = params.teamCount <= 2 ? 0.93 : 0.88;
    return {
      posX: focusSlot.x * 0.52 + gentleDriftX * 0.35,
      posY: baseY * 0.95 + focusSlot.y * 0.35 + gentleDriftY * 0.5,
      posZ: Math.max(6.8, baseZ * zoomRatio),
      lookX: focusSlot.x * 0.65,
      lookY: focusSlot.y + (isUltraWideStrip ? 1.5 : 1.44),
      lookZ: focusSlot.z - 0.2,
      fov: baseFov - 1.0,
    };
  }

  // Default wide establishing shot
  return {
    posX: gentleDriftX,
    posY: baseY + gentleDriftY,
    posZ: baseZ,
    lookX: 0,
    lookY: baseLookY,
    lookZ: -0.4,
    fov: baseFov,
  };
}

export interface AvatarPoseAngles {
  torsoBounceY: number;
  torsoLeanX: number;
  headNodX: number;
  headYawY: number;
  leftArmPitch: number;
  rightArmPitch: number;
  leftArmRoll: number;
  rightArmRoll: number;
}

/**
 * Pure procedural limb & torso kinematics for 3D student avatars standing behind each podium.
 */
export function computeAvatarPoseAngles(params: {
  status: TeamVisualStatus;
  elapsedSeconds: number;
  phaseOffset: number;
  isCaptain: boolean;
  reducedMotion: boolean;
}): AvatarPoseAngles {
  const t = params.elapsedSeconds + params.phaseOffset;
  const m = params.reducedMotion ? 0 : 1;

  switch (params.status) {
    case 'buzzed':
      return {
        torsoBounceY: Math.abs(Math.sin(t * 9)) * 0.045 * m,
        torsoLeanX: params.isCaptain ? 0.22 : 0.1,
        headNodX: -0.06,
        headYawY: Math.sin(t * 4) * 0.05 * m,
        leftArmPitch: params.isCaptain ? -0.4 : -0.35,
        rightArmPitch: params.isCaptain ? -1.15 : -0.85,
        leftArmRoll: 0.14,
        rightArmRoll: -0.1,
      };
    case 'answering':
      return {
        torsoBounceY: Math.sin(t * 3.2) * 0.014 * m,
        torsoLeanX: params.isCaptain ? 0.14 : 0.06,
        headNodX: Math.sin(t * 4.5) * 0.07 * m,
        headYawY: Math.sin(t * 2.1) * 0.08 * m,
        leftArmPitch: -0.38,
        rightArmPitch: params.isCaptain ? -0.58 + Math.sin(t * 5) * 0.12 * m : -0.35,
        leftArmRoll: 0.12,
        rightArmRoll: -0.14,
      };
    case 'correct':
    case 'winner': {
      const cheerSpeed = params.status === 'winner' ? 7.2 : 8.5;
      const bounce = Math.abs(Math.sin(t * cheerSpeed)) * 0.11 * m;
      const wave = Math.sin(t * (cheerSpeed * 1.15)) * 0.22 * m;
      return {
        torsoBounceY: bounce,
        torsoLeanX: -0.04,
        headNodX: -0.1 + Math.sin(t * 6) * 0.05 * m,
        headYawY: Math.sin(t * 3.5) * 0.12 * m,
        leftArmPitch: -2.45 + wave,
        rightArmPitch: -2.45 - wave,
        leftArmRoll: 0.35,
        rightArmRoll: -0.35,
      };
    }
    case 'wrong':
      // Warm, supportive reaction (gentle tilt/nod, never mocking)
      return {
        torsoBounceY: 0,
        torsoLeanX: 0.04,
        headNodX: 0.12,
        headYawY: Math.sin(t * 4.2) * 0.14 * m,
        leftArmPitch: -0.22,
        rightArmPitch: -0.22,
        leftArmRoll: 0.18,
        rightArmRoll: -0.18,
      };
    case 'locked_out':
      return {
        torsoBounceY: Math.sin(t * 1.4) * 0.005 * m,
        torsoLeanX: -0.03,
        headNodX: 0.06,
        headYawY: 0,
        leftArmPitch: -0.1,
        rightArmPitch: -0.1,
        leftArmRoll: 0.08,
        rightArmRoll: -0.08,
      };
    case 'ready':
      return {
        torsoBounceY: Math.sin(t * 3.4) * 0.018 * m,
        torsoLeanX: 0.08,
        headNodX: -0.02,
        headYawY: Math.sin(t * 1.8) * 0.06 * m,
        leftArmPitch: -0.42,
        rightArmPitch: params.isCaptain ? -0.72 : -0.42,
        leftArmRoll: 0.1,
        rightArmRoll: -0.1,
      };
    case 'idle':
    default:
      return {
        torsoBounceY: Math.sin(t * 2.1) * 0.012 * m,
        torsoLeanX: 0.02,
        headNodX: Math.sin(t * 1.3) * 0.03 * m,
        headYawY: Math.sin(t * 0.9) * 0.09 * m,
        leftArmPitch: -0.26,
        rightArmPitch: -0.26,
        leftArmRoll: 0.08,
        rightArmRoll: -0.08,
      };
  }
}
