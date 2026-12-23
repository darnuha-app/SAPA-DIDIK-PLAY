import type {StudentPose} from './animationState';
import type {TeamSide, TeamSize} from './engine';

/** World-space horizontal span of the stadium pitch (in meters). */
export const STADIUM_MAX_ROPE_OFFSET_M = 3.6;
export const STADIUM_ROPE_HEIGHT_M = 0.86;
export const STADIUM_ROPE_MIN_HEIGHT_M = 0.08;

export type QualityTier = 'high' | 'medium' | 'lite';

export interface StadiumRopeState {
  normalizedRatio: number; // -1..+1
  worldOffsetX: number; // -3.6..+3.6 meters
  tension: number; // 0..1
  nearWinSide: TeamSide | null;
}

export interface StudentWorldSlot {
  playerNumber: number; // 1..N (1 = front closest to center ribbon, N = anchor)
  localX: number; // Offset relative to rope center
  worldZ: number; // Staggered slight Z offset so hands grip cleanly on opposite sides
  scale: number;
  isAnchor: boolean;
  facingDir: 1 | -1; // Left team faces +X (+1) or leans back -X, orient toward center
}

export interface StudentJointAngles {
  leanZ: number; // Negative = lean left (-X), positive = lean right (+X)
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
  kneeBend: number;
  clapPhase: number;
}

/**
 * Maps discrete integer game position (-T..+T) to exact 3D world-space rope displacement.
 * Left winning pulls toward -X (-3.6m); Right winning pulls toward +X (+3.6m).
 */
export function computeStadiumRopeTransform(
  position: number,
  targetSteps: number,
): StadiumRopeState {
  const safeTarget = Math.max(1, targetSteps);
  const clampedPos = Math.max(-safeTarget, Math.min(safeTarget, position));
  const normalizedRatio = clampedPos / safeTarget;
  const worldOffsetX = Number(
    (normalizedRatio * STADIUM_MAX_ROPE_OFFSET_M).toFixed(4),
  );
  const absRatio = Math.abs(normalizedRatio);

  let nearWinSide: TeamSide | null = null;
  if (Math.abs(clampedPos) >= Math.max(1, safeTarget - 1) && clampedPos !== 0) {
    nearWinSide = clampedPos < 0 ? 'left' : 'right';
  }

  return {
    normalizedRatio,
    worldOffsetX,
    tension: Math.min(1, 0.35 + absRatio * 0.65),
    nearWinSide,
  };
}

/**
 * Computes symmetric 3D formation slots relative to the moving rope center.
 * Students stand staggered slightly in Z (±0.15m) like real tug-of-war athletes
 * while keeping total span well inside the [-10m, +10m] central stadium grass.
 */
export function computeStudentWorldPositions(
  side: TeamSide,
  teamSize: TeamSize,
): {
  slots: StudentWorldSlot[];
  ropeStartOffsetX: number;
  ropeEndOffsetX: number;
} {
  const scaleBySize: Record<TeamSize, number> = {
    3: 1.06,
    4: 1.0,
    5: 0.94,
    6: 0.89,
    7: 0.84,
  };
  const scale = scaleBySize[teamSize];
  const innerDist = 1.85;
  const spacingBySize: Record<TeamSize, number> = {
    3: 1.15,
    4: 0.98,
    5: 0.86,
    6: 0.76,
    7: 0.68,
  };
  const stepDist = spacingBySize[teamSize];
  const isLeft = side === 'left';

  const slots: StudentWorldSlot[] = Array.from({length: teamSize}, (_, idx) => {
    const playerNumber = idx + 1;
    const distFromCenter = innerDist + idx * stepDist;
    const localX = Number(
      (isLeft ? -distFromCenter : distFromCenter).toFixed(3),
    );
    const staggerSign = idx % 2 === 0 ? 1 : -1;
    const worldZ = Number((staggerSign * 0.14).toFixed(3));
    return {
      playerNumber,
      localX,
      worldZ,
      scale,
      isAnchor: playerNumber === teamSize,
      facingDir: isLeft ? 1 : -1,
    };
  });

  const outerDist = innerDist + (teamSize - 1) * stepDist + 0.38;
  return {
    slots,
    ropeStartOffsetX: Number((-outerDist).toFixed(3)),
    ropeEndOffsetX: Number(outerDist.toFixed(3)),
  };
}

/**
 * Generates smooth 3D catenary spline points along the tug-of-war rope.
 * When `isSlack` is true (victory celebration), the center sags onto the stadium grass.
 */
export function computeCatenaryRopePoints(options: {
  startX: number;
  endX: number;
  baseY?: number;
  sagMeters: number;
  vibrationAmp?: number;
  phaseTime?: number;
  segmentCount?: number;
}): Array<{x: number; y: number; z: number}> {
  const {
    startX,
    endX,
    baseY = STADIUM_ROPE_HEIGHT_M,
    sagMeters,
    vibrationAmp = 0,
    phaseTime = 0,
    segmentCount = 24,
  } = options;

  const count = Math.max(4, segmentCount);
  const points: Array<{x: number; y: number; z: number}> = [];

  for (let i = 0; i <= count; i++) {
    const t = i / count; // 0..1
    const x = startX + (endX - startX) * t;
    // Parabolic catenary profile: 0 at ends, 1 at center (t = 0.5)
    const arch = 4 * t * (1 - t);
    const vib =
      vibrationAmp > 0
        ? Math.sin(t * Math.PI * 3 + phaseTime * 22) * vibrationAmp * arch
        : 0;
    const y = Math.max(
      STADIUM_ROPE_MIN_HEIGHT_M,
      baseY - sagMeters * arch + vib,
    );
    const z =
      vibrationAmp > 0
        ? Math.cos(t * Math.PI * 2 + phaseTime * 17) * vibrationAmp * 0.45 * arch
        : 0;
    points.push({x, y, z});
  }

  return points;
}

/**
 * Computes deterministic, expressive skeletal limb angles for a student in 3D space.
 * `side === 'left'` stands at -X facing +X; pulling leans AWAY from center (-X -> leanZ > 0 in Three.js Z rotation?
 * Wait: right-handed Z rotation by +theta tilts +Y axis toward -X!
 * So for Left team (at -X), leaning BACK to pull = +theta (+leanZ);
 * for Right team (at +X), leaning BACK to pull = -theta (-leanZ).
 */
export function computeProceduralLimbAngles(options: {
  pose: StudentPose;
  side: TeamSide;
  phaseTime: number;
  playerNumber: number;
  isHighlighted: boolean;
  reducedMotion: boolean;
}): StudentJointAngles {
  const {pose, side, phaseTime, playerNumber, isHighlighted, reducedMotion} =
    options;
  const pullBackSign = side === 'left' ? 1 : -1;
  const personalPhase = phaseTime + playerNumber * 0.55;
  const motionScale = reducedMotion ? 0.3 : 1;

  switch (pose) {
    case 'paused':
      return {
        leanZ: pullBackSign * 0.14,
        torsoTwistY: 0,
        bodyBobY: 0,
        headNodX: 0,
        headTiltZ: 0,
        leftArmX: -0.25,
        leftArmZ: 0.2,
        rightArmX: 0.25,
        rightArmZ: 0.2,
        leftThighZ: -0.28,
        rightThighZ: 0.26,
        kneeBend: 0.28,
        clapPhase: 0,
      };

    case 'pull_strong': {
      const heave = Math.sin(personalPhase * 9.5) * 0.08 * motionScale;
      return {
        leanZ: pullBackSign * (0.44 + heave),
        torsoTwistY: side === 'left' ? -0.18 : 0.18,
        bodyBobY: -0.055 + Math.abs(Math.sin(personalPhase * 9.5)) * 0.025 * motionScale,
        headNodX: -0.12,
        headTiltZ: pullBackSign * 0.12,
        leftArmX: -0.18,
        leftArmZ: 0.38,
        rightArmX: 0.18,
        rightArmZ: 0.32,
        leftThighZ: -pullBackSign * 0.42,
        rightThighZ: pullBackSign * 0.36,
        kneeBend: 0.45,
        clapPhase: 0,
      };
    }

    case 'pulled_forward': {
      const tug = Math.sin(personalPhase * 10.5) * 0.07 * motionScale;
      return {
        leanZ: -pullBackSign * (0.26 + tug),
        torsoTwistY: side === 'left' ? 0.12 : -0.12,
        bodyBobY: -0.03,
        headNodX: 0.14,
        headTiltZ: -pullBackSign * 0.08,
        leftArmX: -0.2,
        leftArmZ: 0.55,
        rightArmX: 0.2,
        rightArmZ: 0.52,
        leftThighZ: -pullBackSign * 0.24,
        rightThighZ: pullBackSign * 0.42,
        kneeBend: 0.36,
        clapPhase: 0,
      };
    }

    case 'stumble_mild': {
      const wobble = Math.sin(personalPhase * 12) * 0.16 * motionScale;
      return {
        leanZ: wobble,
        torsoTwistY: wobble * 0.8,
        bodyBobY: Math.abs(Math.sin(personalPhase * 12)) * 0.03 * motionScale,
        headNodX: 0.08,
        headTiltZ: wobble * 0.7,
        leftArmX: -0.32,
        leftArmZ: 0.45,
        rightArmX: 0.32,
        rightArmZ: 0.42,
        leftThighZ: -0.22 + wobble * 0.4,
        rightThighZ: 0.25 - wobble * 0.4,
        kneeBend: 0.3,
        clapPhase: 0,
      };
    }

    case 'victory_cheer': {
      const jump = Math.abs(Math.sin(personalPhase * 6.2)) * 0.24 * motionScale;
      const wave = Math.sin(personalPhase * 8.4) * 0.22 * motionScale;
      return {
        leanZ: 0,
        torsoTwistY: Math.sin(personalPhase * 3.1) * 0.15 * motionScale,
        bodyBobY: jump,
        headNodX: -0.18,
        headTiltZ: wave * 0.4,
        leftArmX: -0.3 + wave,
        leftArmZ: 2.55, // Arms raised in joyous V-cheer
        rightArmX: 0.3 - wave,
        rightArmZ: 2.55,
        leftThighZ: -0.14,
        rightThighZ: 0.14,
        kneeBend: jump > 0.08 ? 0.18 : 0.1,
        clapPhase: 0,
      };
    }

    case 'victory_clap': {
      const clap = (Math.sin(personalPhase * 8.5) + 1) * 0.5;
      return {
        leanZ: 0,
        torsoTwistY: 0,
        bodyBobY: Math.abs(Math.sin(personalPhase * 4.2)) * 0.04 * motionScale,
        headNodX: Math.sin(personalPhase * 4.2) * 0.07 * motionScale,
        headTiltZ: 0,
        leftArmX: 0.42,
        leftArmZ: 0.95 - clap * 0.28,
        rightArmX: -0.42,
        rightArmZ: 0.95 - clap * 0.28,
        leftThighZ: -0.08,
        rightThighZ: 0.08,
        kneeBend: 0.08,
        clapPhase: clap,
      };
    }

    case 'idle_tense':
    default: {
      const breathe = Math.sin(personalPhase * 3.0) * 0.025 * motionScale;
      const readyAccent = isHighlighted ? 0.05 : 0;
      return {
        leanZ: pullBackSign * (0.16 + breathe + readyAccent),
        torsoTwistY: (side === 'left' ? -0.1 : 0.1) + breathe * 0.4,
        bodyBobY: -0.02 + Math.sin(personalPhase * 3.0) * 0.014 * motionScale,
        headNodX: breathe * 0.5,
        headTiltZ: 0,
        leftArmX: -0.22,
        leftArmZ: 0.3,
        rightArmX: 0.22,
        rightArmZ: 0.26,
        leftThighZ: -pullBackSign * 0.28,
        rightThighZ: pullBackSign * 0.24,
        kneeBend: 0.26,
        clapPhase: 0,
      };
    }
  }
}

/**
 * Adaptive quality scaler for smooth 60fps across IFP 4K, Laptops, and Standard Phones.
 * Steps down gracefully if sustained frame time exceeds 28ms (~35fps).
 */
export function evaluateQualityStep(
  avgFrameMs: number,
  currentTier: QualityTier,
): QualityTier {
  if (avgFrameMs > 30) {
    if (currentTier === 'high') return 'medium';
    if (currentTier === 'medium') return 'lite';
  }
  return currentTier;
}
