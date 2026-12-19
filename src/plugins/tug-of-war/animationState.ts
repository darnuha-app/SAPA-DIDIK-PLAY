import type {SessionWinnerSide} from '../../core/storage/schema';
import type {TeamSide, TeamSize, TugGameState} from './engine';

/**
 * 5 Official Arena Animation States (Master Blueprint 4.0 Section 8 / Tahap 2B).
 */
export type ArenaAnimationState =
  | 'idle'
  | 'pulling'
  | 'stumble'
  | 'victory'
  | 'paused';

/**
 * Individual team character pose derived from the 5 arena states.
 * Notice `victory_clap` ensures the losing side always displays sportsmanlike applause.
 */
export type StudentPose =
  | 'idle_tense'
  | 'pull_strong'
  | 'pulled_forward'
  | 'stumble_mild'
  | 'victory_cheer'
  | 'victory_clap'
  | 'paused';

/** Duration of the Victory celebration beat before entering GameResultPodium (1.5s - 2.5s spec) */
export const VICTORY_CELEBRATION_MS = 2100;
/** Shortened gentle beat when Reduced Motion is active */
export const VICTORY_CELEBRATION_REDUCED_MS = 950;
/** Duration of active Pulling animation burst (500ms - 800ms spec) */
export const PULLING_ANIMATION_MS = 680;
/** Duration of gentle Stumble animation burst */
export const STUMBLE_ANIMATION_MS = 560;

/** Field SVG geometry contract (1200 x 220 viewBox) */
export const FIELD_VIEWBOX_WIDTH = 1200;
export const FIELD_VIEWBOX_HEIGHT = 220;
export const ROPE_CENTER_X = 600;
export const ROPE_BASE_Y = 144;
export const ROPE_MAX_OFFSET_X = 140; // Win zones sit at x = 460 (-T) and x = 740 (+T)

export interface StudentSlotLayout {
  playerNumber: number; // 1..N (1 = front closest to center ribbon, N = back anchor)
  x: number;
  y: number;
  scale: number;
}

export interface TeamFormationLayout {
  scale: number;
  slots: StudentSlotLayout[];
  ropeStartX: number;
  ropeEndX: number;
}

/**
 * Derives the exact 5-state Arena Animation State from pure game state + celebration overlay flag.
 * Guarantees deterministic sync between rules engine and visual animations.
 */
export function deriveArenaAnimationState(
  gameState: Pick<TugGameState, 'phase' | 'lastOutcome'>,
  options: {
    celebratingVictory: boolean;
    victoryPaused: boolean;
  },
): ArenaAnimationState {
  if (options.celebratingVictory) {
    return options.victoryPaused ? 'paused' : 'victory';
  }
  if (gameState.phase === 'paused') {
    return 'paused';
  }
  if (gameState.phase === 'finished') {
    return 'victory';
  }
  if (gameState.phase === 'feedback_lock' && gameState.lastOutcome) {
    if (gameState.lastOutcome.isTimeout) {
      return 'idle';
    }
    return gameState.lastOutcome.isCorrect ? 'pulling' : 'stumble';
  }
  return 'idle';
}

/**
 * Resolves the exact character pose for Left or Right team given the active ArenaAnimationState.
 * - `pulling`: acting team pulls strongly back, opposing team braces forward.
 * - `stumble`: acting team wobbles lightly with neutral face, opposing team stays steady.
 * - `victory`: winner cheers joyfully; opposing team ALWAYS gives sportsmanlike applause (`victory_clap`).
 * - `paused`: freezes both teams cleanly.
 */
export function deriveTeamPose(
  arenaState: ArenaAnimationState,
  side: TeamSide,
  actingTeam: TeamSide,
  winnerSide: SessionWinnerSide | null,
): StudentPose {
  switch (arenaState) {
    case 'paused':
      return 'paused';
    case 'pulling':
      return side === actingTeam ? 'pull_strong' : 'pulled_forward';
    case 'stumble':
      return side === actingTeam ? 'stumble_mild' : 'idle_tense';
    case 'victory': {
      if (winnerSide === 'left' || winnerSide === 'right') {
        return side === winnerSide ? 'victory_cheer' : 'victory_clap';
      }
      // Draw: both teams celebrate sportingly
      return 'victory_clap';
    }
    case 'idle':
    default:
      return 'idle_tense';
  }
}

/**
 * Returns the Victory celebration duration in ms (respects Reduced Motion).
 */
export function getVictoryCelebrationDurationMs(reducedMotion: boolean): number {
  return reducedMotion ? VICTORY_CELEBRATION_REDUCED_MS : VICTORY_CELEBRATION_MS;
}

/**
 * Computes proportional, symmetric student coordinates for formations 3v3..7v7.
 * Strictly bounded so that even on 7v7 at extreme +/-140 SVG rope shift:
 *   Left anchor (#7) at x = 228 -> shifted -140 = 88 (leftmost bound ~66, well inside field border x=18)
 *   Right anchor (#7) at x = 972 -> shifted +140 = 1112 (rightmost bound ~1134, well inside field border x=1182)
 * And every student's local origin (0, 0) locks directly onto y = ROPE_BASE_Y (144),
 * keeping hands mathematically connected to the rope across every team size and viewport ratio.
 */
export function computeTeamFormationLayout(
  side: TeamSide,
  teamSize: TeamSize,
): TeamFormationLayout {
  const scaleBySize: Record<TeamSize, number> = {
    3: 1.04,
    4: 0.94,
    5: 0.85,
    6: 0.77,
    7: 0.71,
  };

  // Slightly wider stance on smaller teams (3v3), compact cohesive line on 7v7
  const outerBySize: Record<TeamSize, number> = {
    3: 248,
    4: 238,
    5: 234,
    6: 230,
    7: 228,
  };
  const innerBySize: Record<TeamSize, number> = {
    3: 428,
    4: 430,
    5: 432,
    6: 432,
    7: 434,
  };

  const scale = scaleBySize[teamSize];
  const outerDist = outerBySize[teamSize];
  const innerDist = innerBySize[teamSize];

  const isLeft = side === 'left';
  const frontX = isLeft ? innerDist : FIELD_VIEWBOX_WIDTH - innerDist;
  const backX = isLeft ? outerDist : FIELD_VIEWBOX_WIDTH - outerDist;
  const stepX = teamSize > 1 ? (backX - frontX) / (teamSize - 1) : 0;

  const slots: StudentSlotLayout[] = Array.from({length: teamSize}, (_, idx) => ({
    playerNumber: idx + 1,
    x: Number((frontX + idx * stepX).toFixed(1)),
    y: ROPE_BASE_Y,
    scale,
  }));

  return {
    scale,
    slots,
    ropeStartX: outerDist - 24,
    ropeEndX: FIELD_VIEWBOX_WIDTH - outerDist + 24,
  };
}
