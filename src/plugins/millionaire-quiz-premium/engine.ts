/**
 * Pure game engine & dynamic Mahameru 3.676 MDPL expedition ladder
 * for Puncak Juara Ilmu Pro (`millionaire_quiz_premium`).
 *
 * Constitutional rules enforced:
 * - Dynamic ladder strictly derived from `buildMountainLadder(N)` (zero hardcoded pos/safe haven).
 * - Safe Havens are always strictly `< N` (never colliding with Summit `level === N`) with 0 duplicate pos IDs.
 * - Safe extraction via `extractPlayableMountainQuestions` with PG Kompleks (`isMultiSelectMcq`) guard.
 * - Shared Prompt Guard: single source of truth for active question, eliminations, hint, and timer.
 * - Active Turn Guard: in `local_teams` mode, strictly ONE team is active (`GILIRAN`) while opponent is `SIAGA`.
 * - Deterministic timer freezes cleanly when paused or while `AskClassModal` (`askClassOpen`) is open.
 * - Metaphor is strictly a tiered quiz expedition board (no physical survival fatigue/weather/physics).
 */

import {
  isMultiSelectMcq,
  recordToUniversalItem,
  type AudioType,
  type EducationPhase,
  type PlayMode,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type SessionScoreRecord,
  type SessionWinnerSide,
  type VisualType,
} from '../../sdk';
import {
  MILLIONAIRE_PRO_GAME_ID,
  resolveAtmosphereForProgress,
  type AtmospherePreference,
  type AtmospherePresetId,
} from './assets';

export {MILLIONAIRE_PRO_GAME_ID};

export const SUMMIT_ALTITUDE_MDPL = 3676;
export const REVEAL_DELAY_MS = 1200;
export const REVEAL_DELAY_REDUCED_MS = 350;

export const TIMER_SECONDS_OPTIONS = [0, 20, 30, 45, 60] as const;
export type MillionaireProTimerOption = (typeof TIMER_SECONDS_OPTIONS)[number];

export const WRONG_PENALTY_SECONDS_OPTIONS = [2, 3, 5, 7] as const;
export type WrongPenaltySecondsOption = (typeof WRONG_PENALTY_SECONDS_OPTIONS)[number];
export const DEFAULT_WRONG_PENALTY_SECONDS: WrongPenaltySecondsOption = 3;

export type MillionaireProPlayMode = Extract<PlayMode, 'solo' | 'local_teams'>;
export type TeamCompetitionMode = 'turn_based' | 'fast_race' | 'independent_race';
export type TeamId = 'red' | 'blue';
export type TeamTurnBadgeStatus =
  | 'GILIRAN'
  | 'SIAGA'
  | 'ADU CEPAT'
  | 'REBUT'
  | 'TERKUNCI'
  | 'BALAP'
  | 'PENALTI'
  | 'AMAN'
  | 'SELESAI';
export type ConfirmationMode = 'confirm' | 'direct';
export type DeviceClass = 'mobile' | 'tablet' | 'laptop' | 'ifp';
export type MillionaireProEndStatus = 'WINNER' | 'WALK_AWAY' | 'WRONG' | 'TIMEOUT' | 'COMPLETED';
export type MillionaireProLifelineId = 'fifty_fifty' | 'ask_class' | 'hint_or_swap';
export type MillionaireProPhase =
  | 'playing'
  | 'paused'
  | 'revealing'
  | 'round_feedback'
  | 'finished';
export type LadderZone = 'base' | 'slope' | 'ridge' | 'summit';
export type DifficultyRank = 0 | 1 | 2;

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

const STANDARD_ALTITUDES_10: readonly number[] = [
  300, 600, 900, 1200, 1500, 1850, 2250, 2700, 3200, SUMMIT_ALTITUDE_MDPL,
];

const STANDARD_ALTITUDES_15: readonly number[] = [
  250, 450, 700, 950, 1200, 1450, 1750, 2050, 2350, 2650, 2900, 3100, 3300,
  3500, SUMMIT_ALTITUDE_MDPL,
];

export interface MountainOption {
  readonly letter: string;
  readonly label: string;
  readonly value: string;
}

export interface PlayableMountainQuestion {
  readonly id: string;
  readonly tipe: 'pilihan_ganda' | 'boolean';
  readonly pertanyaan: string;
  readonly options: readonly MountainOption[];
  readonly correctValue: string;
  readonly visualType: VisualType;
  readonly visualContent: string;
  readonly audioType: AudioType;
  readonly audioContent: string;
  readonly enableTts: boolean;
  readonly pembahasan: string;
  readonly hint?: string;
  readonly difficultyRank: DifficultyRank | null;
}

export interface MountainLadderNode {
  /** Unique canonical ID (`pos-1` .. `pos-N`), guaranteed 0 duplicates */
  readonly id: string;
  /** 1-based pos index (`1..N`) */
  readonly level: number;
  /** Strictly ascending elevation in MDPL, reaching 3.676 MDPL at pos N */
  readonly altitude: number;
  /** True when this node is a Safe Haven (always strictly `< N`) */
  readonly isSafeHaven: boolean;
  /** True only for the final node (`level === N`) */
  readonly isSummit: boolean;
  /** Display label for UI & SVG markers */
  readonly campName: string;
  /** Short compact label (`POS 1`, `AMAN 5`, `PUNCAK`) */
  readonly shortLabel: string;
  /** Normalized height progress (`0` at Pos 1, `1` at Summit) */
  readonly progressRatio: number;
  /** Visual terrain zone for styling/SVG markers */
  readonly zone: LadderZone;
}

export interface PackMountainExtractionReport {
  readonly questions: readonly PlayableMountainQuestion[];
  readonly totalRecords: number;
  readonly skippedMultiSelectCount: number;
  readonly skippedUnsupportedTypeCount: number;
  readonly skippedMalformedCount: number;
}

export interface MillionaireProConfig {
  readonly playMode: MillionaireProPlayMode;
  /** 2-team flow: 'turn_based' (Bergantian), 'fast_race' (Adu Rebutan), or 'independent_race' (Balap Puncak). Defaults to 'turn_based'. */
  readonly teamCompetitionMode?: TeamCompetitionMode;
  /** Wrong-answer cooldown penalty in seconds for 'independent_race' mode (default 3s). */
  readonly wrongPenaltySeconds?: number;
  readonly confirmationMode: ConfirmationMode;
  readonly timerSeconds: MillionaireProTimerOption;
  readonly sfxEnabled: boolean;
  readonly atmospherePreference: AtmospherePreference;
  /** Optional max pos cap (`null` uses all playable questions dynamically) */
  readonly maxQuestions?: number | null;
  readonly teamNames?: readonly [string, string];
}

export const DEFAULT_MILLIONAIRE_PRO_CONFIG: MillionaireProConfig = {
  playMode: 'local_teams',
  teamCompetitionMode: 'turn_based',
  wrongPenaltySeconds: DEFAULT_WRONG_PENALTY_SECONDS,
  confirmationMode: 'confirm',
  timerSeconds: 30,
  sfxEnabled: true,
  atmospherePreference: 'auto',
  maxQuestions: null,
  teamNames: ['Tim Merah', 'Tim Biru'],
};

export interface TeamExpeditionState {
  readonly id: TeamId;
  readonly name: string;
  /** Highest 1-based pos currently held (`0..N`) */
  readonly reachedLevel: number;
  /** Current secured elevation in MDPL matching `reachedLevel` */
  readonly currentAltitude: number;
  /** Highest passed Safe Haven level (`0` if none yet) */
  readonly safeHavenLevel: number;
  /** Highest passed Safe Haven altitude in MDPL */
  readonly safeHavenAltitude: number;
  /** Total expedition score points (MDPL + streak bonus) */
  readonly score: number;
  /** Consecutive correct answers */
  readonly streak: number;
  /** Best streak achieved in session */
  readonly bestStreak: number;
  /** Optional spirit/streak meter (`0..100`, purely motivational, never blocks play) */
  readonly spiritEnergy: number;
  readonly correctCount: number;
  readonly incorrectCount: number;
  readonly timeoutCount: number;
  readonly lifelinesUsed: readonly MillionaireProLifelineId[];
  /** True when team chose "Amankan Skor / Walk Away" in 2-team mode */
  readonly walkedAway: boolean;
  readonly walkedAwayAltitude: number | null;
}

export interface LastTurnOutcome {
  readonly teamId: TeamId;
  readonly questionId: string;
  readonly result: 'correct' | 'wrong' | 'timeout' | 'walk_away' | 'winner';
  readonly pointsDelta: number;
  readonly fromLevel: number;
  readonly toLevel: number;
  readonly fellToSafeHaven: boolean;
  readonly correctOptionIndex: number | null;
}

export interface IndependentTeamRaceState {
  readonly questions: readonly PlayableMountainQuestion[];
  readonly questionIndex: number;
  readonly eliminatedOptionIndices: readonly number[];
  readonly activeHintText: string | null;
  readonly swappedQuestionNotice: boolean;
  /** Active wrong-answer lockout countdown in ms (>0 blocks only this team) */
  readonly penaltyRemainingMs: number;
  /** Total penalty duration in ms for progress bar display */
  readonly penaltyDurationMs: number;
  /** Wrong option tapped while penalty countdown is active */
  readonly wrongOptionIndex: number | null;
  /** Last side-local feedback flash */
  readonly lastFeedback: {
    readonly result: 'correct' | 'wrong';
    readonly pointsDelta: number;
    readonly toLevel: number;
    readonly seq: number;
  } | null;
}

export interface MillionaireProGameState {
  readonly config: MillionaireProConfig;
  readonly phase: MillionaireProPhase;
  readonly ladder: readonly MountainLadderNode[];
  /** Single canonical question queue (Shared Prompt Guard) */
  readonly questions: readonly PlayableMountainQuestion[];
  /** Unused reserve questions for Lifeline 3 (Ganti Soal) */
  readonly reserveQuestions: readonly PlayableMountainQuestion[];
  /** 0-based active question index into `questions` */
  readonly currentQuestionIndex: number;
  /** Active team whose turn is currently live (Active Turn Guard) */
  readonly activeTeam: TeamId;
  readonly teams: Readonly<Record<TeamId, TeamExpeditionState>>;
  /** Teams locked out of current question in fast_race after an incorrect attempt */
  readonly fastRaceLockedTeams: readonly TeamId[];
  /** Per-team independent lanes used only in 'independent_race' (Balap Puncak) mode */
  readonly teamRace: Readonly<Record<TeamId, IndependentTeamRaceState>> | null;
  /** Shared prompt interaction state bound to single source of truth */
  readonly selectedOptionIndex: number | null;
  readonly lockedOptionIndex: number | null;
  readonly eliminatedOptionIndices: readonly number[];
  readonly revealedCorrectIndex: number | null;
  readonly askClassOpen: boolean;
  readonly askClassVotes: readonly number[];
  readonly askClassSimulated: boolean;
  readonly activeHintText: string | null;
  readonly swappedQuestionNotice: boolean;
  /** Deterministic timer (freezes on pause or askClassOpen) */
  readonly timerDurationMs: number | null;
  readonly remainingTimerMs: number | null;
  /** Active atmosphere preset resolved from progress or preference */
  readonly activeAtmosphere: AtmospherePresetId;
  readonly lastOutcome: LastTurnOutcome | null;
  readonly endStatus: MillionaireProEndStatus | null;
  readonly winnerSide: SessionWinnerSide | null;
  readonly startedAtMs: number;
  readonly completedAtMs: number | null;
}

export interface SharedPromptSnapshot {
  readonly question: PlayableMountainQuestion | null;
  readonly questionNumber: number;
  readonly totalQuestions: number;
  readonly activeTeam: TeamId;
  readonly isFastRace: boolean;
  readonly isIndependentRace: boolean;
  readonly fastRaceLockedTeams: readonly TeamId[];
  readonly phase: MillionaireProPhase;
  readonly selectedOptionIndex: number | null;
  readonly lockedOptionIndex: number | null;
  readonly eliminatedOptionIndices: readonly number[];
  readonly revealedCorrectIndex: number | null;
  readonly activeHintText: string | null;
  readonly swappedQuestionNotice: boolean;
  readonly remainingTimerMs: number | null;
  readonly timerDurationMs: number | null;
}

export interface MillionaireProSessionScorePayload extends SessionScoreRecord {
  readonly play_mode: MillionaireProPlayMode;
  readonly device_class: DeviceClass;
  readonly ladder_size: number;
  readonly reached_level: number;
  readonly points_earned: number;
  readonly end_status: MillionaireProEndStatus;
  readonly lifelines_used: readonly MillionaireProLifelineId[];
  readonly red_score: number;
  readonly blue_score: number;
  readonly red_level: number;
  readonly blue_level: number;
}

export type MillionaireProKeyboardAction =
  | {type: 'none'}
  | {type: 'select_option'; optionIndex: number; teamId?: TeamId}
  | {type: 'lock_answer'}
  | {type: 'advance_next'}
  | {type: 'use_fifty_fifty'}
  | {type: 'open_ask_class'}
  | {type: 'use_hint_or_swap'}
  | {type: 'toggle_pause'}
  | {type: 'close_ask_class'}
  | {type: 'close_walkaway'}
  | {type: 'close_drawer'};

export interface MillionaireProGateFlags {
  readonly minTier: 'free' | 'plus' | 'pro' | 'platinum';
  readonly proGateEnabled: boolean;
}

/**
 * Constitutional safe default Root Admin gate flags:
 * ALWAYS free and unlocked unless explicitly raised by Root Admin.
 */
export const DEFAULT_MILLIONAIRE_PRO_GATE_FLAGS: MillionaireProGateFlags = {
  minTier: 'free',
  proGateEnabled: false,
};

export function evaluateMillionaireProGate(params?: {
  flags?: Partial<MillionaireProGateFlags>;
  isLicensedOffline?: boolean;
}): {
  readonly allowed: boolean;
  readonly requiresUpgrade: boolean;
  readonly minTier: MillionaireProGateFlags['minTier'];
  readonly proGateEnabled: boolean;
} {
  const minTier = params?.flags?.minTier ?? DEFAULT_MILLIONAIRE_PRO_GATE_FLAGS.minTier;
  const proGateEnabled =
    params?.flags?.proGateEnabled ?? DEFAULT_MILLIONAIRE_PRO_GATE_FLAGS.proGateEnabled;
  const isLicensedOffline = params?.isLicensedOffline ?? true;

  const gateActive = proGateEnabled || minTier !== 'free';
  if (!gateActive || isLicensedOffline) {
    return {
      allowed: true,
      requiresUpgrade: false,
      minTier,
      proGateEnabled,
    };
  }

  return {
    allowed: false,
    requiresUpgrade: true,
    minTier,
    proGateEnabled,
  };
}

export function detectDeviceClass(viewportWidth: number): DeviceClass {
  if (viewportWidth < 640) return 'mobile';
  if (viewportWidth < 1024) return 'tablet';
  if (viewportWidth < 1440) return 'laptop';
  return 'ifp';
}

export function formatAltitudeMdpl(altitude: number): string {
  const safe = Math.max(0, Math.round(altitude));
  return `${safe.toLocaleString('id-ID')} MDPL`;
}

export function formatPointsPts(points: number): string {
  const safe = Math.max(0, Math.round(points));
  return `${safe.toLocaleString('id-ID')} PTS`;
}

export function resolveRevealDelayMs(reducedMotion: boolean): number {
  return reducedMotion ? REVEAL_DELAY_REDUCED_MS : REVEAL_DELAY_MS;
}

export function getOppositeTeam(teamId: TeamId): TeamId {
  return teamId === 'red' ? 'blue' : 'red';
}

function normalizeDifficultyRank(raw: unknown): DifficultyRank | null {
  if (typeof raw !== 'string') return null;
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;
  if (lower === 'easy' || lower.includes('mudah') || lower === '1') return 0;
  if (lower === 'medium' || lower.includes('sedang') || lower === '2') return 1;
  if (
    lower === 'hard' ||
    lower.includes('sulit') ||
    lower.includes('menantang') ||
    lower === '3'
  ) {
    return 2;
  }
  return null;
}

function extractOptionalHint(payload: Record<string, unknown> | undefined): string {
  if (!payload || typeof payload !== 'object') return '';
  const raw = payload.hint ?? payload.petunjuk;
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw)) {
    const first = raw.find((v) => typeof v === 'string' && v.trim().length > 0);
    return typeof first === 'string' ? first.trim() : '';
  }
  return '';
}

/**
 * Counts Pilihan Ganda Kompleks (`isMultiSelectMcq`) items safely skipped
 * by single-choice expedition games.
 */
export function countSkippedMultiSelectMountainQuestions(
  records: readonly QuestionItemRecord[],
): number {
  let skipped = 0;
  for (const record of records) {
    if (!record || record.questionType !== 'pilihan_ganda') continue;
    try {
      const universal = recordToUniversalItem(record);
      if (isMultiSelectMcq(universal)) {
        skipped += 1;
      }
    } catch {
      // Malformed record handled cleanly by extraction guard
    }
  }
  return skipped;
}

/**
 * Full diagnostic extractor returning playable questions plus counts of
 * skipped PG Kompleks, unsupported question types, and malformed entries.
 */
export function inspectAndExtractPlayableMountainQuestions(
  records: readonly QuestionItemRecord[],
): PackMountainExtractionReport {
  const playable: Array<{item: PlayableMountainQuestion; originalIndex: number}> = [];
  const seenIds = new Set<string>();
  let skippedMultiSelectCount = 0;
  let skippedUnsupportedTypeCount = 0;
  let skippedMalformedCount = 0;

  for (let idx = 0; idx < records.length; idx++) {
    const record = records[idx];
    if (!record || typeof record !== 'object') {
      skippedMalformedCount += 1;
      continue;
    }

    if (
      record.questionType !== 'pilihan_ganda' &&
      record.questionType !== 'boolean'
    ) {
      skippedUnsupportedTypeCount += 1;
      continue;
    }

    let universal;
    try {
      universal = recordToUniversalItem(record);
    } catch {
      skippedMalformedCount += 1;
      continue;
    }

    if (isMultiSelectMcq(universal)) {
      skippedMultiSelectCount += 1;
      continue;
    }

    const promptText = universal.pertanyaan.trim();
    if (!promptText) {
      skippedMalformedCount += 1;
      continue;
    }

    const difficultyRank = normalizeDifficultyRank(
      record.payload?.difficulty ?? record.payload?.tingkat_kesulitan,
    );
    const hintText = extractOptionalHint(record.payload);

    // Guarantee unique question IDs even if source pack has duplicate/blank IDs
    const baseId = universal.id.trim() || `q-${idx + 1}`;
    let uniqueId = baseId;
    let suffix = 2;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${baseId}-${suffix}`;
      suffix += 1;
    }

    if (universal.tipe === 'pilihan_ganda') {
      const cleanOpts = universal.opsi
        .map((opt) => (typeof opt === 'string' ? opt.trim() : ''))
        .filter((opt) => opt.length > 0);
      if (cleanOpts.length < 2) {
        skippedMalformedCount += 1;
        continue;
      }

      seenIds.add(uniqueId);
      playable.push({
        originalIndex: idx,
        item: {
          id: uniqueId,
          tipe: 'pilihan_ganda',
          pertanyaan: promptText,
          options: cleanOpts.slice(0, OPTION_LETTERS.length).map((opt, i) => ({
            letter: OPTION_LETTERS[i] ?? String(i + 1),
            label: opt,
            value: opt,
          })),
          correctValue: universal.kunci.trim(),
          visualType: universal.visual_type,
          visualContent: universal.visual_content,
          audioType: universal.audio_type,
          audioContent: universal.audio_content,
          enableTts: universal.enable_tts,
          pembahasan: universal.pembahasan,
          hint: hintText || undefined,
          difficultyRank,
        },
      });
    } else if (universal.tipe === 'boolean') {
      const trueLabel = universal.label_benar.trim() || 'Benar';
      const falseLabel = universal.label_salah.trim() || 'Salah';
      seenIds.add(uniqueId);
      playable.push({
        originalIndex: idx,
        item: {
          id: uniqueId,
          tipe: 'boolean',
          pertanyaan: promptText,
          options: [
            {letter: 'A', label: trueLabel, value: trueLabel},
            {letter: 'B', label: falseLabel, value: falseLabel},
          ],
          correctValue: universal.kunci.trim() || trueLabel,
          visualType: universal.visual_type,
          visualContent: universal.visual_content,
          audioType: universal.audio_type,
          audioContent: universal.audio_content,
          enableTts: universal.enable_tts,
          pembahasan: universal.pembahasan,
          hint: hintText || undefined,
          difficultyRank,
        },
      });
    }
  }

  const hasAnyDifficulty = playable.some((entry) => entry.item.difficultyRank !== null);
  const ordered = hasAnyDifficulty
    ? [...playable]
        .sort((a, b) => {
          const rankA = a.item.difficultyRank ?? 1;
          const rankB = b.item.difficultyRank ?? 1;
          if (rankA !== rankB) return rankA - rankB;
          return a.originalIndex - b.originalIndex;
        })
        .map((entry) => entry.item)
    : playable.map((entry) => entry.item);

  return {
    questions: ordered,
    totalRecords: records.length,
    skippedMultiSelectCount,
    skippedUnsupportedTypeCount,
    skippedMalformedCount,
  };
}

/**
 * Canonical extractor for playable single-choice & boolean mountain questions.
 * - Guards against PG Kompleks (`isMultiSelectMcq`), unsupported types, and malformed items.
 * - Stably orders easy -> medium -> hard when difficulty metadata exists.
 */
export function extractPlayableMountainQuestions(
  records: readonly QuestionItemRecord[],
): PlayableMountainQuestion[] {
  return [...inspectAndExtractPlayableMountainQuestions(records).questions];
}

/**
 * Computes dynamic Safe Haven rung numbers (1-based) strictly `< N` for ANY `N`.
 * - N <= 1       : [] (never places Safe Haven on Summit!)
 * - N = 2..3     : [1] (mini pack: Safe Haven at Pos 1, strictly < N)
 * - N = 4..9     : 1 Safe Haven at lower-mid position (`Math.floor(N / 2)`, strictly < N)
 * - N = 10       : [3, 6] (2 Safe Havens)
 * - N = 15       : [5, 10] (2 Safe Havens)
 * - N >= 11 (!=15): 2 proportional distinct Safe Havens strictly `< N`
 */
export function computeSafeHavenLevels(totalQuestions: number): number[] {
  const n = Number.isFinite(totalQuestions) ? Math.floor(totalQuestions) : 0;
  if (n <= 1) return [];
  if (n <= 3) return [1];
  if (n <= 9) {
    return [Math.max(1, Math.min(n - 1, Math.floor(n / 2)))];
  }
  if (n === 10) return [3, 6];
  if (n === 15) return [5, 10];

  const first = Math.max(2, Math.min(n - 2, Math.round(n / 3)));
  const second = Math.max(first + 1, Math.min(n - 1, Math.round((n * 2) / 3)));
  return first < second && second < n ? [first, second] : [first];
}

function buildAscendingAltitudes(totalQuestions: number): number[] {
  if (totalQuestions <= 0) return [];
  if (totalQuestions === 1) return [SUMMIT_ALTITUDE_MDPL];
  if (totalQuestions === 10) return [...STANDARD_ALTITUDES_10];
  if (totalQuestions === 15) return [...STANDARD_ALTITUDES_15];

  const minBase = totalQuestions <= 5 ? 600 : totalQuestions <= 10 ? 300 : 250;
  const maxStepSpan = Math.floor((SUMMIT_ALTITUDE_MDPL - 50) / totalQuestions);
  const stepUnit = maxStepSpan >= 100 ? 50 : maxStepSpan >= 25 ? 25 : 1;
  const effectiveMin = Math.min(minBase, Math.max(stepUnit, maxStepSpan));

  const altitudes: number[] = [];
  for (let i = 0; i < totalQuestions; i++) {
    if (i === totalQuestions - 1) {
      altitudes.push(SUMMIT_ALTITUDE_MDPL);
      continue;
    }

    const ratio = i / (totalQuestions - 1);
    const raw = effectiveMin + (SUMMIT_ALTITUDE_MDPL - effectiveMin) * ratio;
    const snapped = Math.round(raw / stepUnit) * stepUnit;
    const prev = altitudes[i - 1] ?? 0;
    const remainingSlots = totalQuestions - 1 - i;
    const maxAllowed = SUMMIT_ALTITUDE_MDPL - remainingSlots * stepUnit;
    const clamped = Math.max(prev + stepUnit, Math.min(maxAllowed, snapped));
    altitudes.push(clamped);
  }

  return altitudes;
}

function resolveLadderZone(level: number, totalQuestions: number): LadderZone {
  if (level >= totalQuestions) return 'summit';
  const ratio = totalQuestions > 1 ? (level - 1) / (totalQuestions - 1) : 1;
  if (ratio < 0.34) return 'base';
  if (ratio < 0.7) return 'slope';
  return 'ridge';
}

/**
 * Builds the dynamic Mahameru 3.676 MDPL expedition ladder strictly from `N` active questions.
 * - Guarantees 0 duplicate pos IDs (`pos-1` .. `pos-N`).
 * - Guarantees strictly ascending MDPL altitudes ending at `3676` on pos `N`.
 * - Guarantees all Safe Havens sit strictly below Summit (`level < N`).
 */
export function buildMountainLadder(totalQuestions: number): MountainLadderNode[] {
  const n = Number.isFinite(totalQuestions) ? Math.max(0, Math.floor(totalQuestions)) : 0;
  if (n === 0) return [];

  const altitudes = buildAscendingAltitudes(n);
  const safeHavens = new Set(computeSafeHavenLevels(n));

  return altitudes.map((altitude, index) => {
    const level = index + 1;
    const isSummit = level === n;
    const isSafeHaven = !isSummit && safeHavens.has(level);
    const campName = isSummit
      ? 'Puncak Mahameru'
      : isSafeHaven
        ? `Titik Aman (Pos ${level})`
        : `Pos ${level}`;
    const shortLabel = isSummit
      ? 'PUNCAK'
      : isSafeHaven
        ? `AMAN ${level}`
        : `POS ${level}`;
    const progressRatio = n === 1 ? 1 : index / (n - 1);

    return {
      id: `pos-${level}`,
      level,
      altitude,
      isSafeHaven,
      isSummit,
      campName,
      shortLabel,
      progressRatio,
      zone: resolveLadderZone(level, n),
    };
  });
}

export function getSecuredSafeHavenNode(
  ladder: readonly MountainLadderNode[],
  reachedLevel: number,
): MountainLadderNode | null {
  let secured: MountainLadderNode | null = null;
  for (const node of ladder) {
    if (node.isSafeHaven && node.level <= reachedLevel) {
      secured = node;
    }
  }
  return secured;
}

export function getSecuredSafeHavenAltitude(
  ladder: readonly MountainLadderNode[],
  reachedLevel: number,
): number {
  return getSecuredSafeHavenNode(ladder, reachedLevel)?.altitude ?? 0;
}

export function findCorrectOptionIndex(question: PlayableMountainQuestion): number {
  const exactIdx = question.options.findIndex(
    (opt) => opt.value.trim() === question.correctValue.trim(),
  );
  if (exactIdx >= 0) return exactIdx;

  const lowerKey = question.correctValue.trim().toLowerCase();
  const ciIdx = question.options.findIndex(
    (opt) =>
      opt.value.trim().toLowerCase() === lowerKey ||
      opt.label.trim().toLowerCase() === lowerKey ||
      opt.letter.toLowerCase() === lowerKey,
  );
  return ciIdx >= 0 ? ciIdx : 0;
}

function createInitialTeamState(id: TeamId, name: string): TeamExpeditionState {
  return {
    id,
    name,
    reachedLevel: 0,
    currentAltitude: 0,
    safeHavenLevel: 0,
    safeHavenAltitude: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    spiritEnergy: 100,
    correctCount: 0,
    incorrectCount: 0,
    timeoutCount: 0,
    lifelinesUsed: [],
    walkedAway: false,
    walkedAwayAltitude: null,
  };
}

export function createInitialMillionaireProState(
  config: Partial<MillionaireProConfig>,
  playableQuestions: readonly PlayableMountainQuestion[],
  startedAtMs: number = Date.now(),
): MillionaireProGameState {
  const normalizedConfig: MillionaireProConfig = {
    ...DEFAULT_MILLIONAIRE_PRO_CONFIG,
    ...config,
    teamNames:
      config.teamNames && config.teamNames.length === 2
        ? [
            config.teamNames[0].trim() || 'Tim Merah',
            config.teamNames[1].trim() || 'Tim Biru',
          ]
        : config.playMode === 'solo'
          ? ['Pendaki Solo', 'Puncak Mahameru']
          : ['Tim Merah', 'Tim Biru'],
  };

  const maxCap =
    typeof normalizedConfig.maxQuestions === 'number' &&
    Number.isFinite(normalizedConfig.maxQuestions) &&
    normalizedConfig.maxQuestions > 0
      ? Math.floor(normalizedConfig.maxQuestions)
      : playableQuestions.length;

  const activeCount = Math.min(playableQuestions.length, maxCap);
  const ladder = buildMountainLadder(activeCount);
  const questions = playableQuestions.slice(0, activeCount);
  const reserveQuestions = playableQuestions.slice(activeCount);

  const isIndependentRace =
    normalizedConfig.playMode === 'local_teams' &&
    normalizedConfig.teamCompetitionMode === 'independent_race';

  const penaltySeconds = normalizeWrongPenaltySeconds(
    normalizedConfig.wrongPenaltySeconds,
  );
  const penaltyDurationMs = penaltySeconds * 1000;

  const timerDurationMs = isIndependentRace
    ? null
    : normalizedConfig.timerSeconds > 0
      ? normalizedConfig.timerSeconds * 1000
      : null;

  const [redName, blueName] = normalizedConfig.teamNames ?? ['Tim Merah', 'Tim Biru'];

  const teamRace: Readonly<Record<TeamId, IndependentTeamRaceState>> | null =
    isIndependentRace
      ? buildInitialIndependentTeamRace(questions, startedAtMs, penaltyDurationMs)
      : null;

  return {
    config: {
      ...normalizedConfig,
      wrongPenaltySeconds: penaltySeconds,
    },
    phase: ladder.length > 0 ? 'playing' : 'finished',
    ladder,
    questions,
    reserveQuestions,
    currentQuestionIndex: 0,
    activeTeam: 'red',
    teams: {
      red: createInitialTeamState('red', redName),
      blue: createInitialTeamState('blue', blueName),
    },
    fastRaceLockedTeams: [],
    teamRace,
    selectedOptionIndex: null,
    lockedOptionIndex: null,
    eliminatedOptionIndices: [],
    revealedCorrectIndex: null,
    askClassOpen: false,
    askClassVotes: [],
    askClassSimulated: false,
    activeHintText: null,
    swappedQuestionNotice: false,
    timerDurationMs,
    remainingTimerMs: timerDurationMs,
    activeAtmosphere: resolveAtmosphereForProgress(
      0,
      Math.max(1, ladder.length),
      normalizedConfig.atmospherePreference,
    ),
    lastOutcome: null,
    endStatus: ladder.length > 0 ? null : 'WALK_AWAY',
    winnerSide: ladder.length > 0 ? null : 'draw',
    startedAtMs,
    completedAtMs: ladder.length > 0 ? null : startedAtMs,
  };
}

export function normalizeWrongPenaltySeconds(raw: number | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_WRONG_PENALTY_SECONDS;
  }
  return Math.max(1, Math.min(15, Math.round(raw)));
}

function deterministicShuffleQuestions(
  items: readonly PlayableMountainQuestion[],
  seed: number,
): PlayableMountainQuestion[] {
  const copy = [...items];
  let s = (seed >>> 0) || 1;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildInitialIndependentTeamRace(
  questions: readonly PlayableMountainQuestion[],
  seed: number,
  penaltyDurationMs: number,
): Readonly<Record<TeamId, IndependentTeamRaceState>> {
  const redDeck = deterministicShuffleQuestions(questions, seed ^ 0x51a7f3);
  let blueDeck = deterministicShuffleQuestions(questions, seed ^ 0x9e3779);
  if (
    blueDeck.length >= 2 &&
    redDeck.length >= 2 &&
    blueDeck[0].id === redDeck[0].id
  ) {
    // Rotate Blue by 1 so both sides always start on different questions
    blueDeck = [...blueDeck.slice(1), blueDeck[0]];
  }
  const makeLane = (
    deck: readonly PlayableMountainQuestion[],
  ): IndependentTeamRaceState => ({
    questions: deck,
    questionIndex: 0,
    eliminatedOptionIndices: [],
    activeHintText: null,
    swappedQuestionNotice: false,
    penaltyRemainingMs: 0,
    penaltyDurationMs,
    wrongOptionIndex: null,
    lastFeedback: null,
  });
  return {
    red: makeLane(redDeck),
    blue: makeLane(blueDeck),
  };
}

export function isFastRaceMode(state: MillionaireProGameState): boolean {
  return (
    state.config.playMode === 'local_teams' &&
    state.config.teamCompetitionMode === 'fast_race'
  );
}

export function isIndependentRaceMode(state: MillionaireProGameState): boolean {
  return (
    state.config.playMode === 'local_teams' &&
    state.config.teamCompetitionMode === 'independent_race' &&
    state.teamRace !== null
  );
}

export function getTeamCurrentQuestion(
  state: MillionaireProGameState,
  teamId?: TeamId,
): PlayableMountainQuestion | null {
  if (isIndependentRaceMode(state) && state.teamRace) {
    const lane = state.teamRace[teamId ?? state.activeTeam];
    return lane.questions[lane.questionIndex] ?? null;
  }
  return state.questions[state.currentQuestionIndex] ?? null;
}

export function getTeamEliminatedOptions(
  state: MillionaireProGameState,
  teamId?: TeamId,
): readonly number[] {
  if (isIndependentRaceMode(state) && state.teamRace) {
    return state.teamRace[teamId ?? state.activeTeam].eliminatedOptionIndices;
  }
  return state.eliminatedOptionIndices;
}

export function getTeamActiveHint(
  state: MillionaireProGameState,
  teamId?: TeamId,
): string | null {
  if (isIndependentRaceMode(state) && state.teamRace) {
    return state.teamRace[teamId ?? state.activeTeam].activeHintText;
  }
  return state.activeHintText;
}

export function getTeamPenaltyRemainingMs(
  state: MillionaireProGameState,
  teamId: TeamId,
): number {
  if (!isIndependentRaceMode(state) || !state.teamRace) return 0;
  return state.teamRace[teamId].penaltyRemainingMs;
}

/**
 * Shared Prompt Guard selector: both Tim Merah & Tim Biru cards bind exclusively
 * to this single snapshot so option eliminations, hints, and timer can NEVER drift.
 */
export function getSharedPromptSnapshot(
  state: MillionaireProGameState,
): SharedPromptSnapshot {
  return {
    question: state.questions[state.currentQuestionIndex] ?? null,
    questionNumber: state.questions.length > 0 ? state.currentQuestionIndex + 1 : 0,
    totalQuestions: state.questions.length,
    activeTeam: state.activeTeam,
    isFastRace: isFastRaceMode(state),
    isIndependentRace: isIndependentRaceMode(state),
    fastRaceLockedTeams: state.fastRaceLockedTeams,
    phase: state.phase,
    selectedOptionIndex: state.selectedOptionIndex,
    lockedOptionIndex: state.lockedOptionIndex,
    eliminatedOptionIndices: state.eliminatedOptionIndices,
    revealedCorrectIndex: state.revealedCorrectIndex,
    activeHintText: state.activeHintText,
    swappedQuestionNotice: state.swappedQuestionNotice,
    remainingTimerMs: state.remainingTimerMs,
    timerDurationMs: state.timerDurationMs,
  };
}

export function getCurrentQuestion(
  state: MillionaireProGameState,
): PlayableMountainQuestion | null {
  return getTeamCurrentQuestion(state, state.activeTeam);
}

export function getActiveTeamState(
  state: MillionaireProGameState,
): TeamExpeditionState {
  return state.teams[state.activeTeam];
}

/**
 * Active Turn Guard:
 * - In `turn_based` mode: strictly ONE team has status `GILIRAN`, opponent is `SIAGA`.
 * - In `fast_race` mode: both eligible teams show `ADU CEPAT` simultaneously; if one misses,
 *   that team becomes `TERKUNCI` and the opponent gets an exclusive `REBUT` chance.
 * - In `independent_race` mode: each team races independently (`BALAP`) or waits out a short `PENALTI`.
 */
export function getTeamTurnStatus(
  state: MillionaireProGameState,
  teamId: TeamId,
): TeamTurnBadgeStatus {
  if (state.phase === 'finished') {
    return 'SELESAI';
  }
  const team = state.teams[teamId];
  if (team.walkedAway) {
    return 'AMAN';
  }
  if (isIndependentRaceMode(state) && state.teamRace) {
    return state.teamRace[teamId].penaltyRemainingMs > 0 ? 'PENALTI' : 'BALAP';
  }
  if (isFastRaceMode(state)) {
    if (state.phase === 'revealing' || state.phase === 'round_feedback') {
      return state.activeTeam === teamId ? 'GILIRAN' : 'SIAGA';
    }
    if (state.fastRaceLockedTeams.includes(teamId)) {
      return 'TERKUNCI';
    }
    if (state.fastRaceLockedTeams.length > 0) {
      return 'REBUT';
    }
    return 'ADU CEPAT';
  }
  return state.activeTeam === teamId ? 'GILIRAN' : 'SIAGA';
}

function isTeamAuthorized(
  state: MillionaireProGameState,
  actingTeam?: TeamId,
): boolean {
  if (actingTeam === undefined) return true;
  if (isIndependentRaceMode(state) && state.teamRace) {
    if (state.teams[actingTeam].walkedAway) return false;
    if (state.teamRace[actingTeam].penaltyRemainingMs > 0) return false;
    return true;
  }
  if (isFastRaceMode(state)) {
    if (state.teams[actingTeam].walkedAway) return false;
    if (state.fastRaceLockedTeams.includes(actingTeam)) return false;
    return true;
  }
  return actingTeam === state.activeTeam;
}

function resolveLeadingProgressStep(state: MillionaireProGameState): number {
  const maxReached =
    state.config.playMode === 'solo'
      ? state.teams.red.reachedLevel
      : Math.max(state.teams.red.reachedLevel, state.teams.blue.reachedLevel);
  return Math.max(state.currentQuestionIndex, maxReached);
}

function resolveTwoTeamWinner(
  red: TeamExpeditionState,
  blue: TeamExpeditionState,
): SessionWinnerSide {
  if (red.score !== blue.score) {
    return red.score > blue.score ? 'left' : 'right';
  }
  if (red.currentAltitude !== blue.currentAltitude) {
    return red.currentAltitude > blue.currentAltitude ? 'left' : 'right';
  }
  if (red.reachedLevel !== blue.reachedLevel) {
    return red.reachedLevel > blue.reachedLevel ? 'left' : 'right';
  }
  if (red.correctCount !== blue.correctCount) {
    return red.correctCount > blue.correctCount ? 'left' : 'right';
  }
  return 'draw';
}

function computeNextActiveTeam(
  state: MillionaireProGameState,
  updatedTeams: Readonly<Record<TeamId, TeamExpeditionState>>,
): TeamId {
  if (state.config.playMode === 'solo') {
    return 'red';
  }
  const opponent = getOppositeTeam(state.activeTeam);
  if (!updatedTeams[opponent].walkedAway) {
    return opponent;
  }
  return state.activeTeam;
}

export function setAtmospherePreference(
  state: MillionaireProGameState,
  preference: AtmospherePreference,
): MillionaireProGameState {
  const nextAtmosphere = resolveAtmosphereForProgress(
    resolveLeadingProgressStep(state),
    Math.max(1, state.ladder.length),
    preference,
  );
  return {
    ...state,
    config: {
      ...state.config,
      atmospherePreference: preference,
    },
    activeAtmosphere: nextAtmosphere,
  };
}

/**
 * Lifeline 1: 50:50 (Kompas 2 Jalur) — per active team, requires >= 4 options.
 */
export function getFiftyFiftyAvailability(
  state: MillionaireProGameState,
  actingTeam?: TeamId,
): {available: boolean; used: boolean; reason: string | null} {
  const targetTeam = actingTeam ?? state.activeTeam;
  const team = state.teams[targetTeam];
  const used = team.lifelinesUsed.includes('fifty_fifty');
  if (used) {
    return {available: false, used: true, reason: 'Sudah dipakai'};
  }
  if (!isTeamAuthorized(state, actingTeam)) {
    return {available: false, used: false, reason: 'Menunggu giliran'};
  }
  if (state.phase !== 'playing' || state.askClassOpen) {
    return {available: false, used: false, reason: 'Sedang terkunci'};
  }
  const currentQ = getTeamCurrentQuestion(state, targetTeam);
  if (!currentQ || currentQ.options.length < 4) {
    return {available: false, used: false, reason: 'Perlu 4 opsi'};
  }
  return {available: true, used: false, reason: null};
}

export function applyFiftyFifty(
  state: MillionaireProGameState,
  rng: () => number = Math.random,
  actingTeam?: TeamId,
): {applied: boolean; nextState: MillionaireProGameState} {
  const check = getFiftyFiftyAvailability(state, actingTeam);
  if (!check.available) {
    return {applied: false, nextState: state};
  }
  const effectiveTeamId =
    (isFastRaceMode(state) || isIndependentRaceMode(state)) && actingTeam
      ? actingTeam
      : state.activeTeam;
  const question = getTeamCurrentQuestion(state, effectiveTeamId);
  if (!question) return {applied: false, nextState: state};

  const correctIdx = findCorrectOptionIndex(question);
  const wrongIndices = question.options
    .map((_, idx) => idx)
    .filter((idx) => idx !== correctIdx);
  if (wrongIndices.length < 3) {
    return {applied: false, nextState: state};
  }

  const shuffled = [...wrongIndices];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rng())) * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const eliminated = shuffled.slice(0, 2).sort((a, b) => a - b);
  const activeTeam = state.teams[effectiveTeamId];

  if (isIndependentRaceMode(state) && state.teamRace) {
    const lane = state.teamRace[effectiveTeamId];
    return {
      applied: true,
      nextState: {
        ...state,
        teamRace: {
          ...state.teamRace,
          [effectiveTeamId]: {
            ...lane,
            eliminatedOptionIndices: eliminated,
          },
        },
        teams: {
          ...state.teams,
          [effectiveTeamId]: {
            ...activeTeam,
            lifelinesUsed: [...activeTeam.lifelinesUsed, 'fifty_fifty'],
          },
        },
      },
    };
  }

  const clearedSelection =
    state.selectedOptionIndex !== null &&
    eliminated.includes(state.selectedOptionIndex)
      ? null
      : state.selectedOptionIndex;

  return {
    applied: true,
    nextState: {
      ...state,
      selectedOptionIndex: clearedSelection,
      eliminatedOptionIndices: eliminated,
      teams: {
        ...state.teams,
        [effectiveTeamId]: {
          ...activeTeam,
          lifelinesUsed: [...activeTeam.lifelinesUsed, 'fifty_fifty'],
        },
      },
    },
  };
}

/**
 * Lifeline 2: Tanya Kelas (Diskusi Regu) — freezes countdown timer while open.
 */
export function getAskClassAvailability(
  state: MillionaireProGameState,
  actingTeam?: TeamId,
): {available: boolean; used: boolean; reason: string | null} {
  const targetTeam = actingTeam ?? state.activeTeam;
  const team = state.teams[targetTeam];
  const used = team.lifelinesUsed.includes('ask_class');
  if (used) {
    return {available: false, used: true, reason: 'Sudah dipakai'};
  }
  if (!isTeamAuthorized(state, actingTeam)) {
    return {available: false, used: false, reason: 'Menunggu giliran'};
  }
  if (state.phase !== 'playing' || state.askClassOpen) {
    return {available: false, used: false, reason: 'Sedang terkunci'};
  }
  const currentQ = getTeamCurrentQuestion(state, targetTeam);
  if (!currentQ || currentQ.options.length < 2) {
    return {available: false, used: false, reason: 'Tidak tersedia'};
  }
  return {available: true, used: false, reason: null};
}

export function openAskClass(
  state: MillionaireProGameState,
  actingTeam?: TeamId,
): {opened: boolean; nextState: MillionaireProGameState} {
  const check = getAskClassAvailability(state, actingTeam);
  if (!check.available) {
    return {opened: false, nextState: state};
  }
  const effectiveTeamId =
    (isFastRaceMode(state) || isIndependentRaceMode(state)) && actingTeam
      ? actingTeam
      : state.activeTeam;
  const currentQ = getTeamCurrentQuestion(state, effectiveTeamId);
  if (!currentQ) return {opened: false, nextState: state};

  const activeTeam = state.teams[effectiveTeamId];
  return {
    opened: true,
    nextState: {
      ...state,
      activeTeam: effectiveTeamId,
      askClassOpen: true,
      askClassVotes: Array.from({length: currentQ.options.length}, () => 0),
      askClassSimulated: false,
      teams: {
        ...state.teams,
        [effectiveTeamId]: {
          ...activeTeam,
          lifelinesUsed: [...activeTeam.lifelinesUsed, 'ask_class'],
        },
      },
    },
  };
}

export function adjustAskClassVote(
  state: MillionaireProGameState,
  optionIndex: number,
  delta: number,
): MillionaireProGameState {
  if (!state.askClassOpen) return state;
  const currentQ = getTeamCurrentQuestion(state, state.activeTeam);
  const eliminated = getTeamEliminatedOptions(state, state.activeTeam);
  if (
    !currentQ ||
    optionIndex < 0 ||
    optionIndex >= currentQ.options.length ||
    eliminated.includes(optionIndex)
  ) {
    return state;
  }

  const baseVotes =
    state.askClassSimulated || state.askClassVotes.length !== currentQ.options.length
      ? Array.from({length: currentQ.options.length}, () => 0)
      : [...state.askClassVotes];
  baseVotes[optionIndex] = Math.max(0, (baseVotes[optionIndex] ?? 0) + delta);

  return {
    ...state,
    askClassVotes: baseVotes,
    askClassSimulated: false,
  };
}

export function simulateAskClassPoll(
  state: MillionaireProGameState,
  rng: () => number = Math.random,
): MillionaireProGameState {
  if (!state.askClassOpen) return state;
  const currentQ = getTeamCurrentQuestion(state, state.activeTeam);
  if (!currentQ) return state;

  const eliminated = getTeamEliminatedOptions(state, state.activeTeam);
  const activeIndices = currentQ.options
    .map((_, idx) => idx)
    .filter((idx) => !eliminated.includes(idx));
  if (activeIndices.length === 0) return state;

  const correctIdx = findCorrectOptionIndex(currentQ);
  const votes = Array.from({length: currentQ.options.length}, () => 0);

  const totalVirtual = 20;
  const correctShare = activeIndices.includes(correctIdx)
    ? Math.min(
        totalVirtual - (activeIndices.length - 1),
        Math.max(
          Math.ceil(totalVirtual * 0.45),
          Math.round(
            totalVirtual * (0.5 + Math.max(0, Math.min(0.99, rng())) * 0.2),
          ),
        ),
      )
    : 0;

  if (activeIndices.includes(correctIdx)) {
    votes[correctIdx] = correctShare;
  }

  const others = activeIndices.filter((idx) => idx !== correctIdx);
  let remaining = totalVirtual - correctShare;
  for (let i = 0; i < others.length; i++) {
    const idx = others[i];
    if (i === others.length - 1) {
      votes[idx] = Math.max(0, remaining);
    } else {
      const take = Math.max(
        1,
        Math.floor(
          Math.max(0, Math.min(0.99, rng())) *
            Math.max(1, remaining - (others.length - 1 - i)),
        ),
      );
      votes[idx] = take;
      remaining = Math.max(0, remaining - take);
    }
  }

  return {
    ...state,
    askClassVotes: votes,
    askClassSimulated: true,
  };
}

export function closeAskClass(
  state: MillionaireProGameState,
): MillionaireProGameState {
  if (!state.askClassOpen) return state;
  return {
    ...state,
    askClassOpen: false,
  };
}

export function computeAskClassPercentages(votes: readonly number[]): number[] {
  const total = votes.reduce((acc, v) => acc + Math.max(0, v), 0);
  if (total <= 0) {
    return votes.map(() => 0);
  }
  const exact = votes.map((v) => (Math.max(0, v) / total) * 100);
  const rounded = exact.map((p) => Math.floor(p));
  let remainder = 100 - rounded.reduce((acc, v) => acc + v, 0);
  const byFraction = exact
    .map((p, idx) => ({idx, frac: p - Math.floor(p)}))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < byFraction.length && remainder > 0; i++) {
    rounded[byFraction[i].idx] += 1;
    remainder -= 1;
  }
  return rounded;
}

/**
 * Lifeline 3: Petunjuk / Ganti Soal (Jalur Cadangan).
 */
export function getHintOrSwapAvailability(
  state: MillionaireProGameState,
  actingTeam?: TeamId,
): {
  available: boolean;
  used: boolean;
  mode: 'hint' | 'swap' | 'exhausted' | 'locked';
  reason: string | null;
} {
  const targetTeam = actingTeam ?? state.activeTeam;
  const team = state.teams[targetTeam];
  const used = team.lifelinesUsed.includes('hint_or_swap');
  if (used) {
    return {available: false, used: true, mode: 'locked', reason: 'Sudah dipakai'};
  }
  if (!isTeamAuthorized(state, actingTeam)) {
    return {available: false, used: false, mode: 'locked', reason: 'Menunggu giliran'};
  }
  if (state.phase !== 'playing' || state.askClassOpen) {
    return {available: false, used: false, mode: 'locked', reason: 'Sedang terkunci'};
  }
  const currentQ = getTeamCurrentQuestion(state, targetTeam);
  if (currentQ?.hint && currentQ.hint.trim().length > 0) {
    return {available: true, used: false, mode: 'hint', reason: null};
  }
  if (state.reserveQuestions.length > 0) {
    return {available: true, used: false, mode: 'swap', reason: null};
  }
  return {available: false, used: false, mode: 'exhausted', reason: '(Habis)'};
}

export function applyHintOrSwap(
  state: MillionaireProGameState,
  actingTeam?: TeamId,
): {applied: boolean; mode: 'hint' | 'swap' | 'none'; nextState: MillionaireProGameState} {
  const check = getHintOrSwapAvailability(state, actingTeam);
  if (!check.available) {
    return {applied: false, mode: 'none', nextState: state};
  }
  const effectiveTeamId =
    (isFastRaceMode(state) || isIndependentRaceMode(state)) && actingTeam
      ? actingTeam
      : state.activeTeam;
  const currentQ = getTeamCurrentQuestion(state, effectiveTeamId);
  if (!currentQ) return {applied: false, mode: 'none', nextState: state};

  const activeTeam = state.teams[effectiveTeamId];

  if (check.mode === 'hint' && currentQ.hint) {
    if (isIndependentRaceMode(state) && state.teamRace) {
      const lane = state.teamRace[effectiveTeamId];
      return {
        applied: true,
        mode: 'hint',
        nextState: {
          ...state,
          teamRace: {
            ...state.teamRace,
            [effectiveTeamId]: {
              ...lane,
              activeHintText: currentQ.hint.trim(),
            },
          },
          teams: {
            ...state.teams,
            [effectiveTeamId]: {
              ...activeTeam,
              lifelinesUsed: [...activeTeam.lifelinesUsed, 'hint_or_swap'],
            },
          },
        },
      };
    }
    return {
      applied: true,
      mode: 'hint',
      nextState: {
        ...state,
        activeHintText: currentQ.hint.trim(),
        teams: {
          ...state.teams,
          [effectiveTeamId]: {
            ...activeTeam,
            lifelinesUsed: [...activeTeam.lifelinesUsed, 'hint_or_swap'],
          },
        },
      },
    };
  }

  if (check.mode === 'swap' && state.reserveQuestions.length > 0) {
    const [replacement, ...restReserve] = state.reserveQuestions;

    if (isIndependentRaceMode(state) && state.teamRace) {
      const lane = state.teamRace[effectiveTeamId];
      const nextLaneQuestions = [...lane.questions];
      nextLaneQuestions[lane.questionIndex] = replacement;
      return {
        applied: true,
        mode: 'swap',
        nextState: {
          ...state,
          reserveQuestions: restReserve,
          teamRace: {
            ...state.teamRace,
            [effectiveTeamId]: {
              ...lane,
              questions: nextLaneQuestions,
              eliminatedOptionIndices: [],
              activeHintText: null,
              swappedQuestionNotice: true,
            },
          },
          teams: {
            ...state.teams,
            [effectiveTeamId]: {
              ...activeTeam,
              lifelinesUsed: [...activeTeam.lifelinesUsed, 'hint_or_swap'],
            },
          },
        },
      };
    }

    const nextQuestions = [...state.questions];
    nextQuestions[state.currentQuestionIndex] = replacement;

    return {
      applied: true,
      mode: 'swap',
      nextState: {
        ...state,
        questions: nextQuestions,
        reserveQuestions: restReserve,
        fastRaceLockedTeams: [],
        selectedOptionIndex: null,
        lockedOptionIndex: null,
        eliminatedOptionIndices: [],
        activeHintText: null,
        swappedQuestionNotice: true,
        remainingTimerMs: state.timerDurationMs,
        teams: {
          ...state.teams,
          [effectiveTeamId]: {
            ...activeTeam,
            lifelinesUsed: [...activeTeam.lifelinesUsed, 'hint_or_swap'],
          },
        },
      },
    };
  }

  return {applied: false, mode: 'none', nextState: state};
}

export function togglePauseMillionairePro(
  state: MillionaireProGameState,
): MillionaireProGameState {
  if (state.askClassOpen) return state;
  if (state.phase === 'playing') {
    return {...state, phase: 'paused'};
  }
  if (state.phase === 'paused') {
    return {...state, phase: 'playing'};
  }
  return state;
}

/**
 * Shared penalty helper when a team answers wrong or times out.
 * - Solo: ends expedition immediately at highest passed Safe Haven MDPL.
 * - Local Teams: drops active team to nearest passed Safe Haven & passes turn cleanly.
 */
function applyWrongOrTimeoutOutcome(
  state: MillionaireProGameState,
  kind: 'wrong' | 'timeout',
  nowMs: number,
): MillionaireProGameState {
  const question = getCurrentQuestion(state);
  const correctIdx = question ? findCorrectOptionIndex(question) : null;
  const activeTeamId = state.activeTeam;
  const team = state.teams[activeTeamId];
  const fastRace = isFastRaceMode(state);

  // In fast_race, if timer expires before ANY team attempts an answer, neither team loses Safe Haven
  if (fastRace && kind === 'timeout' && state.fastRaceLockedTeams.length === 0) {
    const neutralOutcome: LastTurnOutcome = {
      teamId: activeTeamId,
      questionId: question?.id ?? '',
      result: 'timeout',
      pointsDelta: 0,
      fromLevel: team.reachedLevel,
      toLevel: team.reachedLevel,
      fellToSafeHaven: false,
      correctOptionIndex: correctIdx,
    };
    const hasMoreQuestions = state.currentQuestionIndex + 1 < state.questions.length;
    if (!hasMoreQuestions) {
      return {
        ...state,
        phase: 'finished',
        remainingTimerMs: 0,
        revealedCorrectIndex: correctIdx,
        lastOutcome: neutralOutcome,
        endStatus: 'COMPLETED',
        winnerSide: resolveTwoTeamWinner(state.teams.red, state.teams.blue),
        completedAtMs: nowMs,
      };
    }
    return {
      ...state,
      phase: 'round_feedback',
      remainingTimerMs: 0,
      revealedCorrectIndex: correctIdx,
      lastOutcome: neutralOutcome,
    };
  }

  const safeNode = getSecuredSafeHavenNode(state.ladder, team.reachedLevel);
  const nextLevel = safeNode?.level ?? 0;
  const nextAltitude = safeNode?.altitude ?? 0;
  const fellToSafeHaven = nextLevel < team.reachedLevel;

  // Score drops cleanly to Safe Haven baseline when falling back, never negative
  const nextScore = fellToSafeHaven ? nextAltitude : team.score;
  const pointsDelta = nextScore - team.score;

  const updatedTeam: TeamExpeditionState = {
    ...team,
    reachedLevel: nextLevel,
    currentAltitude: nextAltitude,
    safeHavenLevel: nextLevel,
    safeHavenAltitude: nextAltitude,
    score: nextScore,
    streak: 0,
    spiritEnergy: Math.max(35, team.spiritEnergy - 15),
    incorrectCount: team.incorrectCount + (kind === 'wrong' ? 1 : 0),
    timeoutCount: team.timeoutCount + (kind === 'timeout' ? 1 : 0),
  };

  const updatedTeams: Readonly<Record<TeamId, TeamExpeditionState>> = {
    ...state.teams,
    [activeTeamId]: updatedTeam,
  };

  const outcome: LastTurnOutcome = {
    teamId: activeTeamId,
    questionId: question?.id ?? '',
    result: kind,
    pointsDelta,
    fromLevel: team.reachedLevel,
    toLevel: nextLevel,
    fellToSafeHaven,
    correctOptionIndex: correctIdx,
  };

  if (state.config.playMode === 'solo') {
    return {
      ...state,
      phase: 'finished',
      teams: updatedTeams,
      remainingTimerMs: kind === 'timeout' ? 0 : state.remainingTimerMs,
      revealedCorrectIndex: correctIdx,
      lastOutcome: outcome,
      endStatus: kind === 'timeout' ? 'TIMEOUT' : 'WRONG',
      winnerSide: 'right',
      completedAtMs: nowMs,
    };
  }

  // Fast-race rebound: if first team answered wrong, lock them out & let opponent steal!
  if (fastRace && kind === 'wrong') {
    const nextLockedTeams: readonly TeamId[] = state.fastRaceLockedTeams.includes(activeTeamId)
      ? state.fastRaceLockedTeams
      : [...state.fastRaceLockedTeams, activeTeamId];
    const opponentId = getOppositeTeam(activeTeamId);
    const opponentEligible =
      !updatedTeams[opponentId].walkedAway && !nextLockedTeams.includes(opponentId);
    const wrongOpt = state.lockedOptionIndex;
    const nextEliminated =
      wrongOpt !== null && !state.eliminatedOptionIndices.includes(wrongOpt)
        ? [...state.eliminatedOptionIndices, wrongOpt].sort((a, b) => a - b)
        : state.eliminatedOptionIndices;
    const remainingOptionsCount =
      (question?.options.length ?? 0) - nextEliminated.length;

    if (opponentEligible && remainingOptionsCount >= 1) {
      const reboundTimerMs =
        state.timerDurationMs !== null
          ? Math.max(
              state.remainingTimerMs ?? 0,
              Math.min(state.timerDurationMs, 15000),
            )
          : null;
      return {
        ...state,
        phase: 'playing',
        activeTeam: opponentId,
        teams: updatedTeams,
        fastRaceLockedTeams: nextLockedTeams,
        eliminatedOptionIndices: nextEliminated,
        selectedOptionIndex: null,
        lockedOptionIndex: null,
        revealedCorrectIndex: null,
        remainingTimerMs: reboundTimerMs,
        lastOutcome: outcome,
      };
    }
  }

  // Local teams mode: finish only if this was the final question in the deck
  const hasMoreQuestions = state.currentQuestionIndex + 1 < state.questions.length;
  if (!hasMoreQuestions) {
    return {
      ...state,
      phase: 'finished',
      teams: updatedTeams,
      remainingTimerMs: kind === 'timeout' ? 0 : state.remainingTimerMs,
      revealedCorrectIndex: correctIdx,
      lastOutcome: outcome,
      endStatus: 'COMPLETED',
      winnerSide: resolveTwoTeamWinner(updatedTeams.red, updatedTeams.blue),
      completedAtMs: nowMs,
    };
  }

  return {
    ...state,
    phase: 'round_feedback',
    teams: updatedTeams,
    remainingTimerMs: kind === 'timeout' ? 0 : state.remainingTimerMs,
    revealedCorrectIndex: correctIdx,
    lastOutcome: outcome,
  };
}

/**
 * Deterministic countdown ticker.
 * Freezes completely when `phase !== 'playing'` or `askClassOpen === true`.
 */
export function tickQuestionTimer(
  state: MillionaireProGameState,
  deltaMs: number,
  nowMs: number = Date.now(),
): {timedOut: boolean; nextState: MillionaireProGameState} {
  if (
    state.phase !== 'playing' ||
    state.askClassOpen ||
    state.remainingTimerMs === null
  ) {
    return {timedOut: false, nextState: state};
  }

  const nextRemaining = Math.max(0, state.remainingTimerMs - Math.max(0, deltaMs));
  if (nextRemaining > 0) {
    return {
      timedOut: false,
      nextState: {
        ...state,
        remainingTimerMs: nextRemaining,
      },
    };
  }

  return {
    timedOut: true,
    nextState: applyWrongOrTimeoutOutcome(state, 'timeout', nowMs),
  };
}

/**
 * Independent Race penalty ticker:
 * Decrements each team's wrong-answer lockout timer independently.
 * When a team's penalty hits 0, unlocks that side and advances it to a fresh question.
 */
export function tickIndependentRacePenalties(
  state: MillionaireProGameState,
  deltaMs: number,
): MillionaireProGameState {
  if (
    !isIndependentRaceMode(state) ||
    !state.teamRace ||
    state.phase !== 'playing' ||
    state.askClassOpen
  ) {
    return state;
  }

  const safeDelta = Math.max(0, deltaMs);
  if (safeDelta === 0) return state;

  let changed = false;
  const nextRace: Record<TeamId, IndependentTeamRaceState> = {
    red: state.teamRace.red,
    blue: state.teamRace.blue,
  };

  for (const tid of ['red', 'blue'] as const) {
    const lane = state.teamRace[tid];
    if (lane.penaltyRemainingMs <= 0) continue;
    changed = true;
    const remaining = Math.max(0, lane.penaltyRemainingMs - safeDelta);
    if (remaining > 0) {
      nextRace[tid] = {
        ...lane,
        penaltyRemainingMs: remaining,
      };
    } else {
      const nextIdx =
        lane.questions.length > 0
          ? (lane.questionIndex + 1) % lane.questions.length
          : 0;
      nextRace[tid] = {
        ...lane,
        questionIndex: nextIdx,
        penaltyRemainingMs: 0,
        wrongOptionIndex: null,
        eliminatedOptionIndices: [],
        activeHintText: null,
        swappedQuestionNotice: false,
      };
    }
  }

  return changed ? {...state, teamRace: nextRace} : state;
}

/**
 * Option tap handler with Active Turn Guard, Shared Prompt Guard, Fast Race, and Independent Race.
 */
export function selectOption(
  state: MillionaireProGameState,
  optionIndex: number,
  actingTeam?: TeamId,
  nowMs: number = Date.now(),
): {action: 'ignored' | 'selected' | 'locked'; nextState: MillionaireProGameState} {
  if (
    state.phase !== 'playing' ||
    state.askClassOpen ||
    !isTeamAuthorized(state, actingTeam)
  ) {
    return {action: 'ignored', nextState: state};
  }

  const effectiveTeamId = actingTeam ?? state.activeTeam;
  const question = getTeamCurrentQuestion(state, effectiveTeamId);
  const eliminated = getTeamEliminatedOptions(state, effectiveTeamId);
  if (
    !question ||
    optionIndex < 0 ||
    optionIndex >= question.options.length ||
    eliminated.includes(optionIndex)
  ) {
    return {action: 'ignored', nextState: state};
  }

  // Independent Race (Balap Puncak - Model 2 Cara A): instant per-team resolve without blocking opponent
  if (isIndependentRaceMode(state) && state.teamRace) {
    const lane = state.teamRace[effectiveTeamId];
    const team = state.teams[effectiveTeamId];
    const correctIdx = findCorrectOptionIndex(question);
    const isCorrect = optionIndex === correctIdx;
    const nextSeq = (lane.lastFeedback?.seq ?? 0) + 1;

    if (isCorrect) {
      const nextLevel = Math.min(state.ladder.length, team.reachedLevel + 1);
      const targetNode = state.ladder[nextLevel - 1];
      const nextAltitude = targetNode?.altitude ?? team.currentAltitude;
      const safeNode = getSecuredSafeHavenNode(state.ladder, nextLevel);

      const nextStreak = team.streak + 1;
      const streakBonus = nextStreak >= 2 ? Math.min(150, (nextStreak - 1) * 50) : 0;
      const altitudeGain = Math.max(0, nextAltitude - team.currentAltitude);
      const pointsGain = altitudeGain + streakBonus;
      const nextScore = Math.max(nextAltitude, team.score + pointsGain);

      const updatedTeam: TeamExpeditionState = {
        ...team,
        reachedLevel: nextLevel,
        currentAltitude: nextAltitude,
        safeHavenLevel: safeNode?.level ?? team.safeHavenLevel,
        safeHavenAltitude: safeNode?.altitude ?? team.safeHavenAltitude,
        score: nextScore,
        streak: nextStreak,
        bestStreak: Math.max(team.bestStreak, nextStreak),
        spiritEnergy: targetNode?.isSafeHaven
          ? 100
          : Math.min(100, team.spiritEnergy + 15),
        correctCount: team.correctCount + 1,
      };
      const updatedTeams: Readonly<Record<TeamId, TeamExpeditionState>> = {
        ...state.teams,
        [effectiveTeamId]: updatedTeam,
      };

      const reachedSummit =
        Boolean(targetNode?.isSummit) || nextLevel >= state.ladder.length;
      const nextIdx =
        lane.questions.length > 0
          ? (lane.questionIndex + 1) % lane.questions.length
          : 0;
      const updatedLane: IndependentTeamRaceState = {
        ...lane,
        questionIndex: reachedSummit ? lane.questionIndex : nextIdx,
        eliminatedOptionIndices: [],
        activeHintText: null,
        swappedQuestionNotice: false,
        penaltyRemainingMs: 0,
        wrongOptionIndex: null,
        lastFeedback: {
          result: 'correct',
          pointsDelta: pointsGain,
          toLevel: nextLevel,
          seq: nextSeq,
        },
      };

      const nextAtmosphere = resolveAtmosphereForProgress(
        Math.max(updatedTeams.red.reachedLevel, updatedTeams.blue.reachedLevel),
        Math.max(1, state.ladder.length),
        state.config.atmospherePreference,
      );

      if (reachedSummit) {
        return {
          action: 'locked',
          nextState: {
            ...state,
            phase: 'finished',
            activeTeam: effectiveTeamId,
            teams: updatedTeams,
            teamRace: {
              ...state.teamRace,
              [effectiveTeamId]: updatedLane,
            },
            activeAtmosphere: nextAtmosphere,
            lastOutcome: {
              teamId: effectiveTeamId,
              questionId: question.id,
              result: 'winner',
              pointsDelta: pointsGain,
              fromLevel: team.reachedLevel,
              toLevel: nextLevel,
              fellToSafeHaven: false,
              correctOptionIndex: correctIdx,
            },
            endStatus: 'WINNER',
            winnerSide: effectiveTeamId === 'red' ? 'left' : 'right',
            completedAtMs: nowMs,
          },
        };
      }

      return {
        action: 'locked',
        nextState: {
          ...state,
          activeTeam: effectiveTeamId,
          teams: updatedTeams,
          teamRace: {
            ...state.teamRace,
            [effectiveTeamId]: updatedLane,
          },
          activeAtmosphere: nextAtmosphere,
          lastOutcome: {
            teamId: effectiveTeamId,
            questionId: question.id,
            result: 'correct',
            pointsDelta: pointsGain,
            fromLevel: team.reachedLevel,
            toLevel: nextLevel,
            fellToSafeHaven: false,
            correctOptionIndex: correctIdx,
          },
        },
      };
    }

    // Wrong answer in independent_race -> apply configurable time lockout ONLY to acting team
    const penaltyMs =
      normalizeWrongPenaltySeconds(state.config.wrongPenaltySeconds) * 1000;
    const updatedTeam: TeamExpeditionState = {
      ...team,
      streak: 0,
      spiritEnergy: Math.max(35, team.spiritEnergy - 10),
      incorrectCount: team.incorrectCount + 1,
    };
    const updatedLane: IndependentTeamRaceState = {
      ...lane,
      penaltyRemainingMs: penaltyMs,
      penaltyDurationMs: penaltyMs,
      wrongOptionIndex: optionIndex,
      lastFeedback: {
        result: 'wrong',
        pointsDelta: 0,
        toLevel: team.reachedLevel,
        seq: nextSeq,
      },
    };
    return {
      action: 'locked',
      nextState: {
        ...state,
        teams: {
          ...state.teams,
          [effectiveTeamId]: updatedTeam,
        },
        teamRace: {
          ...state.teamRace,
          [effectiveTeamId]: updatedLane,
        },
        lastOutcome: {
          teamId: effectiveTeamId,
          questionId: question.id,
          result: 'wrong',
          pointsDelta: 0,
          fromLevel: team.reachedLevel,
          toLevel: team.reachedLevel,
          fellToSafeHaven: false,
          correctOptionIndex: correctIdx,
        },
      },
    };
  }

  if (isFastRaceMode(state)) {
    const claimingTeam = actingTeam ?? state.activeTeam;
    return {
      action: 'locked',
      nextState: {
        ...state,
        activeTeam: claimingTeam,
        phase: 'revealing',
        selectedOptionIndex: optionIndex,
        lockedOptionIndex: optionIndex,
      },
    };
  }

  if (state.config.confirmationMode === 'direct') {
    return {
      action: 'locked',
      nextState: {
        ...state,
        phase: 'revealing',
        selectedOptionIndex: optionIndex,
        lockedOptionIndex: optionIndex,
      },
    };
  }

  if (state.selectedOptionIndex === optionIndex) {
    return {
      action: 'locked',
      nextState: {
        ...state,
        phase: 'revealing',
        lockedOptionIndex: optionIndex,
      },
    };
  }

  return {
    action: 'selected',
    nextState: {
      ...state,
      selectedOptionIndex: optionIndex,
    },
  };
}

export function lockSelectedAnswer(
  state: MillionaireProGameState,
  actingTeam?: TeamId,
): {locked: boolean; nextState: MillionaireProGameState} {
  if (
    state.phase !== 'playing' ||
    state.askClassOpen ||
    state.selectedOptionIndex === null ||
    !isTeamAuthorized(state, actingTeam)
  ) {
    return {locked: false, nextState: state};
  }
  return {
    locked: true,
    nextState: {
      ...state,
      phase: 'revealing',
      lockedOptionIndex: state.selectedOptionIndex,
    },
  };
}

export function resolveAnswerReveal(
  state: MillionaireProGameState,
  nowMs: number = Date.now(),
): {
  outcome: 'ignored' | 'correct' | 'winner' | 'wrong' | 'completed';
  nextState: MillionaireProGameState;
} {
  if (state.phase !== 'revealing' || state.lockedOptionIndex === null) {
    return {outcome: 'ignored', nextState: state};
  }

  const question = getCurrentQuestion(state);
  if (!question) {
    return {outcome: 'ignored', nextState: state};
  }

  const correctIdx = findCorrectOptionIndex(question);
  const isCorrect = state.lockedOptionIndex === correctIdx;

  if (!isCorrect) {
    const nextState = applyWrongOrTimeoutOutcome(state, 'wrong', nowMs);
    return {
      outcome: nextState.endStatus === 'COMPLETED' ? 'completed' : 'wrong',
      nextState,
    };
  }

  const activeTeamId = state.activeTeam;
  const team = state.teams[activeTeamId];
  const nextLevel = Math.min(state.ladder.length, team.reachedLevel + 1);
  const targetNode = state.ladder[nextLevel - 1];
  const nextAltitude = targetNode?.altitude ?? team.currentAltitude;
  const safeNode = getSecuredSafeHavenNode(state.ladder, nextLevel);

  const nextStreak = team.streak + 1;
  const streakBonus = nextStreak >= 2 ? Math.min(150, (nextStreak - 1) * 50) : 0;
  const altitudeGain = Math.max(0, nextAltitude - team.currentAltitude);
  const pointsGain = altitudeGain + streakBonus;
  const nextScore = Math.max(nextAltitude, team.score + pointsGain);

  const arrivedAtSafeHaven = Boolean(targetNode?.isSafeHaven);
  const nextEnergy = arrivedAtSafeHaven
    ? 100
    : Math.min(100, team.spiritEnergy + 15);

  const updatedTeam: TeamExpeditionState = {
    ...team,
    reachedLevel: nextLevel,
    currentAltitude: nextAltitude,
    safeHavenLevel: safeNode?.level ?? team.safeHavenLevel,
    safeHavenAltitude: safeNode?.altitude ?? team.safeHavenAltitude,
    score: nextScore,
    streak: nextStreak,
    bestStreak: Math.max(team.bestStreak, nextStreak),
    spiritEnergy: nextEnergy,
    correctCount: team.correctCount + 1,
  };

  const updatedTeams: Readonly<Record<TeamId, TeamExpeditionState>> = {
    ...state.teams,
    [activeTeamId]: updatedTeam,
  };

  const reachedSummit = Boolean(targetNode?.isSummit) || nextLevel >= state.ladder.length;
  const hasMoreQuestions = state.currentQuestionIndex + 1 < state.questions.length;

  const nextAtmosphere = resolveAtmosphereForProgress(
    Math.max(
      state.currentQuestionIndex,
      state.config.playMode === 'solo'
        ? updatedTeam.reachedLevel
        : Math.max(updatedTeams.red.reachedLevel, updatedTeams.blue.reachedLevel),
    ),
    Math.max(1, state.ladder.length),
    state.config.atmospherePreference,
  );

  if (reachedSummit) {
    return {
      outcome: 'winner',
      nextState: {
        ...state,
        phase: 'finished',
        teams: updatedTeams,
        revealedCorrectIndex: correctIdx,
        activeAtmosphere: nextAtmosphere,
        lastOutcome: {
          teamId: activeTeamId,
          questionId: question.id,
          result: 'winner',
          pointsDelta: pointsGain,
          fromLevel: team.reachedLevel,
          toLevel: nextLevel,
          fellToSafeHaven: false,
          correctOptionIndex: correctIdx,
        },
        endStatus: 'WINNER',
        winnerSide: activeTeamId === 'red' ? 'left' : 'right',
        completedAtMs: nowMs,
      },
    };
  }

  if (!hasMoreQuestions) {
    return {
      outcome: 'completed',
      nextState: {
        ...state,
        phase: 'finished',
        teams: updatedTeams,
        revealedCorrectIndex: correctIdx,
        activeAtmosphere: nextAtmosphere,
        lastOutcome: {
          teamId: activeTeamId,
          questionId: question.id,
          result: 'correct',
          pointsDelta: pointsGain,
          fromLevel: team.reachedLevel,
          toLevel: nextLevel,
          fellToSafeHaven: false,
          correctOptionIndex: correctIdx,
        },
        endStatus: 'COMPLETED',
        winnerSide:
          state.config.playMode === 'solo'
            ? 'left'
            : resolveTwoTeamWinner(updatedTeams.red, updatedTeams.blue),
        completedAtMs: nowMs,
      },
    };
  }

  return {
    outcome: 'correct',
    nextState: {
      ...state,
      phase: 'round_feedback',
      teams: updatedTeams,
      revealedCorrectIndex: correctIdx,
      activeAtmosphere: nextAtmosphere,
      lastOutcome: {
        teamId: activeTeamId,
        questionId: question.id,
        result: 'correct',
        pointsDelta: pointsGain,
        fromLevel: team.reachedLevel,
        toLevel: nextLevel,
        fellToSafeHaven: false,
        correctOptionIndex: correctIdx,
      },
    },
  };
}

/**
 * Advances to the next question & hands turn to the next active team (in `local_teams`).
 */
export function advanceToNextTurn(
  state: MillionaireProGameState,
): MillionaireProGameState {
  if (state.phase !== 'round_feedback') return state;
  const nextQuestionIndex = state.currentQuestionIndex + 1;
  if (nextQuestionIndex >= state.questions.length) {
    return state;
  }

  const nextActiveTeam = computeNextActiveTeam(state, state.teams);
  const nextAtmosphere = resolveAtmosphereForProgress(
    Math.max(nextQuestionIndex, resolveLeadingProgressStep(state)),
    Math.max(1, state.ladder.length),
    state.config.atmospherePreference,
  );

  return {
    ...state,
    phase: 'playing',
    currentQuestionIndex: nextQuestionIndex,
    activeTeam: nextActiveTeam,
    fastRaceLockedTeams: [],
    selectedOptionIndex: null,
    lockedOptionIndex: null,
    eliminatedOptionIndices: [],
    revealedCorrectIndex: null,
    askClassOpen: false,
    askClassVotes: [],
    askClassSimulated: false,
    activeHintText: null,
    swappedQuestionNotice: false,
    remainingTimerMs: state.timerDurationMs,
    activeAtmosphere: nextAtmosphere,
  };
}

/**
 * Walk Away ("Amankan Skor"):
 * - Solo: immediately ends expedition securing current altitude/score (`WALK_AWAY`).
 * - Local Teams: locks active team's current altitude/score and hands remaining turns to opponent;
 *   if both teams have walked away, finishes the match cleanly.
 */
export function walkAwaySafe(
  state: MillionaireProGameState,
  nowMs: number = Date.now(),
  actingTeam?: TeamId,
): {walkedAway: boolean; nextState: MillionaireProGameState} {
  if (
    state.phase !== 'playing' ||
    state.askClassOpen ||
    !isTeamAuthorized(state, actingTeam)
  ) {
    return {walkedAway: false, nextState: state};
  }

  const activeTeamId =
    (isFastRaceMode(state) || isIndependentRaceMode(state)) && actingTeam
      ? actingTeam
      : state.activeTeam;
  const team = state.teams[activeTeamId];
  const updatedTeam: TeamExpeditionState = {
    ...team,
    walkedAway: true,
    walkedAwayAltitude: team.currentAltitude,
  };
  const updatedTeams: Readonly<Record<TeamId, TeamExpeditionState>> = {
    ...state.teams,
    [activeTeamId]: updatedTeam,
  };

  const outcome: LastTurnOutcome = {
    teamId: activeTeamId,
    questionId: getTeamCurrentQuestion(state, activeTeamId)?.id ?? '',
    result: 'walk_away',
    pointsDelta: 0,
    fromLevel: team.reachedLevel,
    toLevel: team.reachedLevel,
    fellToSafeHaven: false,
    correctOptionIndex: null,
  };

  if (state.config.playMode === 'solo') {
    return {
      walkedAway: true,
      nextState: {
        ...state,
        phase: 'finished',
        teams: updatedTeams,
        lastOutcome: outcome,
        endStatus: 'WALK_AWAY',
        winnerSide: 'draw',
        completedAtMs: nowMs,
      },
    };
  }

  const opponentId = getOppositeTeam(activeTeamId);
  const bothWalkedAway = updatedTeams[opponentId].walkedAway;

  if (bothWalkedAway) {
    return {
      walkedAway: true,
      nextState: {
        ...state,
        phase: 'finished',
        teams: updatedTeams,
        lastOutcome: outcome,
        endStatus: 'WALK_AWAY',
        winnerSide: resolveTwoTeamWinner(updatedTeams.red, updatedTeams.blue),
        completedAtMs: nowMs,
      },
    };
  }

  // In independent_race, keep opponent's lane untouched!
  if (isIndependentRaceMode(state)) {
    return {
      walkedAway: true,
      nextState: {
        ...state,
        phase: 'playing',
        activeTeam: opponentId,
        teams: updatedTeams,
        lastOutcome: outcome,
      },
    };
  }

  // Hand current active question directly to opponent without losing a question!
  return {
    walkedAway: true,
    nextState: {
      ...state,
      phase: 'playing',
      activeTeam: opponentId,
      teams: updatedTeams,
      fastRaceLockedTeams: [],
      selectedOptionIndex: null,
      lockedOptionIndex: null,
      eliminatedOptionIndices: [],
      activeHintText: null,
      swappedQuestionNotice: false,
      remainingTimerMs: state.timerDurationMs,
      lastOutcome: outcome,
    },
  };
}

export function resolveMillionaireProKeyboardAction(params: {
  key: string;
  state: MillionaireProGameState;
  walkAwayDialogOpen: boolean;
  ladderDrawerOpen: boolean;
  isInteractiveTarget: boolean;
}): MillionaireProKeyboardAction {
  const {key, state, walkAwayDialogOpen, ladderDrawerOpen, isInteractiveTarget} =
    params;

  if (state.phase === 'revealing' || state.phase === 'finished') {
    return {type: 'none'};
  }

  if (key === 'Escape') {
    if (walkAwayDialogOpen) return {type: 'close_walkaway'};
    if (ladderDrawerOpen) return {type: 'close_drawer'};
    if (state.askClassOpen) return {type: 'close_ask_class'};
    if (state.phase === 'paused') return {type: 'toggle_pause'};
    return {type: 'none'};
  }

  if (walkAwayDialogOpen || ladderDrawerOpen || state.askClassOpen) {
    return {type: 'none'};
  }

  if (state.phase === 'paused') {
    if (!isInteractiveTarget && (key === 'p' || key === 'P' || key === ' ')) {
      return {type: 'toggle_pause'};
    }
    return {type: 'none'};
  }

  if (state.phase === 'round_feedback') {
    if (key === 'Enter' && !isInteractiveTarget) {
      return {type: 'advance_next'};
    }
    return {type: 'none'};
  }

  const upper = key.toUpperCase();

  // Simultaneous dual-side laptop keyboard controls (both fast_race & independent_race):
  // Tim Merah (Left): 1-4 or Q/W/E/R | Tim Biru (Right): 7-0 or U/I/O/P
  if (isFastRaceMode(state) || isIndependentRaceMode(state)) {
    const redFastMap: Record<string, number> = {
      '1': 0,
      '2': 1,
      '3': 2,
      '4': 3,
      Q: 0,
      W: 1,
      E: 2,
      R: 3,
    };
    const blueFastMap: Record<string, number> = {
      '7': 0,
      '8': 1,
      '9': 2,
      '0': 3,
      U: 0,
      I: 1,
      O: 2,
      P: 3,
    };
    if (upper in redFastMap && isTeamAuthorized(state, 'red')) {
      const idx = redFastMap[upper];
      const redQ = getTeamCurrentQuestion(state, 'red');
      const redElim = getTeamEliminatedOptions(state, 'red');
      if (redQ && idx < redQ.options.length && !redElim.includes(idx)) {
        return {type: 'select_option', optionIndex: idx, teamId: 'red'};
      }
      return {type: 'none'};
    }
    if (upper in blueFastMap && isTeamAuthorized(state, 'blue')) {
      const idx = blueFastMap[upper];
      const blueQ = getTeamCurrentQuestion(state, 'blue');
      const blueElim = getTeamEliminatedOptions(state, 'blue');
      if (blueQ && idx < blueQ.options.length && !blueElim.includes(idx)) {
        return {type: 'select_option', optionIndex: idx, teamId: 'blue'};
      }
      return {type: 'none'};
    }
    if (!isInteractiveTarget && key === ' ') {
      return {type: 'toggle_pause'};
    }
    return {type: 'none'};
  }

  const optionMap: Record<string, number> = {A: 0, B: 1, C: 2, D: 3};
  if (upper in optionMap) {
    const idx = optionMap[upper];
    const currentQ = getCurrentQuestion(state);
    if (
      currentQ &&
      idx < currentQ.options.length &&
      !state.eliminatedOptionIndices.includes(idx)
    ) {
      return {type: 'select_option', optionIndex: idx};
    }
    return {type: 'none'};
  }

  if (key === 'Enter' && !isInteractiveTarget) {
    if (
      state.config.confirmationMode === 'confirm' &&
      state.selectedOptionIndex !== null
    ) {
      return {type: 'lock_answer'};
    }
    return {type: 'none'};
  }

  if (key === '1') return {type: 'use_fifty_fifty'};
  if (key === '2') return {type: 'open_ask_class'};
  if (key === '3') return {type: 'use_hint_or_swap'};

  if (!isInteractiveTarget && (key === 'p' || key === 'P' || key === ' ')) {
    return {type: 'toggle_pause'};
  }

  return {type: 'none'};
}

/**
 * Builds EXACTLY ONE `SessionScoreRecord` payload per game session for IndexedDB storage.
 */
export function buildMillionaireProSessionScorePayload(
  state: MillionaireProGameState,
  pack: Pick<QuestionPackRecord, 'id' | 'level' | 'kelas' | 'phase' | 'subject'>,
  deviceClass: DeviceClass,
  completedAtMs: number = Date.now(),
): MillionaireProSessionScorePayload {
  const gradeLabel = pack.kelas
    ? `${pack.level} Kelas ${pack.kelas}`
    : `${pack.level} Fase ${pack.phase as EducationPhase}`;

  const isSolo = state.config.playMode === 'solo';
  const red = state.teams.red;
  const blue = state.teams.blue;

  const endStatus: MillionaireProEndStatus = state.endStatus ?? 'WALK_AWAY';
  const durationSeconds = Math.max(
    1,
    Math.round(
      Math.max(0, (state.completedAtMs ?? completedAtMs) - state.startedAtMs) /
        1000,
    ),
  );

  const combinedCorrect = isSolo ? red.correctCount : red.correctCount + blue.correctCount;
  const combinedIncorrect = isSolo
    ? red.incorrectCount
    : red.incorrectCount + blue.incorrectCount;
  const combinedTimeouts = isSolo ? red.timeoutCount : red.timeoutCount + blue.timeoutCount;

  const reachedLevel = isSolo
    ? red.reachedLevel
    : Math.max(red.reachedLevel, blue.reachedLevel);

  const pointsEarned = isSolo
    ? red.score
    : Math.max(red.score, blue.score);

  const lifelinesUsed = isSolo
    ? [...red.lifelinesUsed]
    : Array.from(new Set([...red.lifelinesUsed, ...blue.lifelinesUsed]));

  const winner: SessionWinnerSide =
    state.winnerSide ??
    (isSolo
      ? endStatus === 'WINNER'
        ? 'left'
        : endStatus === 'WALK_AWAY'
          ? 'draw'
          : 'right'
      : resolveTwoTeamWinner(red, blue));

  return {
    id: `score-${MILLIONAIRE_PRO_GAME_ID}-${completedAtMs}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: MILLIONAIRE_PRO_GAME_ID,
    package_id: pack.id,
    grade: gradeLabel,
    phase: pack.phase,
    subject: pack.subject,
    team_names: [red.name, blue.name],
    team_size: isSolo ? 1 : 2,
    target_steps: state.ladder.length,
    turn_mode: `${state.config.playMode}_${state.config.confirmationMode}_${deviceClass}`,
    correct_count: combinedCorrect,
    incorrect_count: combinedIncorrect,
    timeout_count: combinedTimeouts,
    final_position: reachedLevel,
    winner,
    duration: durationSeconds,
    completed_at: completedAtMs,
    synced: false,
    play_mode: state.config.playMode,
    device_class: deviceClass,
    ladder_size: state.ladder.length,
    reached_level: reachedLevel,
    points_earned: pointsEarned,
    end_status: endStatus,
    lifelines_used: lifelinesUsed,
    red_score: red.score,
    blue_score: blue.score,
    red_level: red.reachedLevel,
    blue_level: blue.reachedLevel,
  };
}
