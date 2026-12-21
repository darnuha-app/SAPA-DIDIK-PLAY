import {
  recordToUniversalItem,
  type AudioType,
  type EducationPhase,
  type PairEntry,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type SessionScoreRecord,
} from '../../sdk';

export const MATCH_GAME_ID = 'match_and_connect' as const;
export const MISMATCH_FEEDBACK_MS = 320;
export const ROUND_CELEBRATION_MS = 1500;

export type PairsPerRoundOption = 3 | 4 | 5 | 6;
export const PAIRS_PER_ROUND_OPTIONS: readonly PairsPerRoundOption[] = [
  3, 4, 5, 6,
];
export const DEFAULT_PAIRS_PER_ROUND: PairsPerRoundOption = 4;

export type MatchPlayMode = 'santai' | 'estafet';
export type TimerSecondsOption = 0 | 30 | 60 | 90;
export const TIMER_SECONDS_OPTIONS: readonly TimerSecondsOption[] = [
  0, 30, 60, 90,
];

export type DeviceClass = 'mobile' | 'tablet' | 'laptop' | 'ifp';

export function detectDeviceClass(viewportWidth: number): DeviceClass {
  if (!Number.isFinite(viewportWidth) || viewportWidth < 640) return 'mobile';
  if (viewportWidth < 1024) return 'tablet';
  if (viewportWidth < 1440) return 'laptop';
  return 'ifp';
}

export function resolveDefaultTimerSecondsForPhase(
  phase?: EducationPhase | null,
): TimerSecondsOption {
  if (phase === 'A') return 0;
  return 0;
}

export function resolveDefaultAutoAudioForPhase(
  phase?: EducationPhase | null,
): boolean {
  if (phase === 'A' || !phase) return true;
  return true;
}

export interface PlayablePairEntry {
  id: string;
  prompt: string;
  kiri: string;
  kanan: string;
  sourceQuestionId: string;
  audioType?: AudioType;
  audioContent?: string;
  enableTts?: boolean;
}

export interface MatchPairNode {
  /** Deterministic pair ID across both columns in a round */
  pairId: string;
  /** Letter marker ('A', 'B', ...) rendered inside matched/hint/discussion lines & cards */
  markerLabel: string;
  leftText: string;
  rightText: string;
  sourceQuestionId: string;
  roundPrompt: string;
  audioType?: AudioType;
  audioContent?: string;
  enableTts?: boolean;
}

export interface MatchColumnCard {
  pairId: string;
  side: 'left' | 'right';
  text: string;
  /** Stable slot index within this round's column (0..N-1) */
  slotIndex: number;
}

export interface MatchRoundData {
  roundIndex: number;
  prompt: string;
  pairs: MatchPairNode[];
  leftCards: MatchColumnCard[];
  rightCards: MatchColumnCard[];
}

export interface MatchConnectConfig {
  pairsPerRound: PairsPerRoundOption;
  shuffleRightColumn: boolean;
  playMode: MatchPlayMode;
  timerSeconds: TimerSecondsOption;
  autoAudio: boolean;
  showDiscussionOnTimeout: boolean;
  teamLeftName: string;
  teamRightName: string;
}

export const DEFAULT_MATCH_CONFIG: MatchConnectConfig = {
  pairsPerRound: DEFAULT_PAIRS_PER_ROUND,
  shuffleRightColumn: true,
  playMode: 'santai',
  timerSeconds: 0,
  autoAudio: true,
  showDiscussionOnTimeout: true,
  teamLeftName: 'Regu Biru',
  teamRightName: 'Regu Oranye',
};

export interface SelectedCardRef {
  side: 'left' | 'right';
  pairId: string;
}

export interface MismatchFlashState {
  leftPairId: string;
  rightPairId: string;
  startedAtMs: number;
}

export type MatchPhase =
  | 'lobby'
  | 'playing'
  | 'mismatch_lock'
  | 'round_clear'
  | 'round_timeout'
  | 'paused'
  | 'finished';

export type ResumableMatchPhase =
  | 'playing'
  | 'mismatch_lock'
  | 'round_clear'
  | 'round_timeout';

export type EstafetTeamSide = 'left' | 'right';

export interface MatchGameState {
  phase: MatchPhase;
  phaseBeforePause: ResumableMatchPhase | null;
  config: MatchConnectConfig;
  rounds: MatchRoundData[];
  currentRoundIndex: number;
  selectedCard: SelectedCardRef | null;
  /** Matched pair IDs in the current round */
  matchedPairIds: string[];
  /** Pair IDs that already experienced >= 1 mismatch in the current round */
  dirtyPairIdsInRound: string[];
  mismatchFlash: MismatchFlashState | null;
  /** V1.1 Hint & 2x consecutive wrong tracking */
  lastWrongSourceCard: SelectedCardRef | null;
  consecutiveWrongOnSameSource: number;
  hintOfferSoftPulse: boolean;
  activeHintPairId: string | null;
  hintedPairIdsInRound: string[];
  /** V1.1 Deterministic Round Timer */
  timerEnabled: boolean;
  roundDurationMs: number;
  roundRemainingMs: number;
  lastTimerTickAtMs: number | null;
  /** V1.1 Estafet Tim state */
  activeTeam: EstafetTeamSide;
  teamLeftScore: number;
  teamRightScore: number;
  /** Cumulative stats across all completed/active rounds */
  totalPairsCount: number;
  totalMatchedCount: number;
  correctFirstTryCount: number;
  wrongAttemptsCount: number;
  hintsUsed: number;
  timeoutCount: number;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPauseMs: number;
  elapsedMs: number;
}

/**
 * Extended SessionScoreRecord persisted to IndexedDB `session_scores` store
 * with all Tahap 5A + 5B telemetry fields cleanly mapped without mutating Core schema.
 */
export interface MatchSessionScorePayload extends SessionScoreRecord {
  device_class: DeviceClass;
  total_pairs: number;
  correct_first_try: number;
  wrong_attempts: number;
  hints_used: number;
  play_mode: MatchPlayMode;
}

const MARKER_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function sanitizeTeamLabel(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, 16);
}

/**
 * Extracts all playable `pair` entries from Universal Question Schema records in a pack.
 * Ignores incomplete entries cleanly and attaches prompt + optional audio metadata.
 */
export function extractPlayablePairEntries(
  records: readonly QuestionItemRecord[],
): PlayablePairEntry[] {
  const result: PlayablePairEntry[] = [];

  for (const record of records) {
    if (record.questionType !== 'pair') continue;
    const universal = recordToUniversalItem(record);
    if (universal.tipe !== 'pair') continue;

    const prompt =
      universal.pertanyaan.trim() || 'Jodohkan pasangan kartu yang tepat.';
    universal.pasangan.forEach((entry: PairEntry, idx: number) => {
      const kiri = entry.kiri.trim();
      const kanan = entry.kanan.trim();
      if (!kiri || !kanan) return;
      result.push({
        id: `${universal.id}::pair-${idx}`,
        prompt,
        kiri,
        kanan,
        sourceQuestionId: universal.id,
        audioType: record.audioType,
        audioContent: record.audioContent,
        enableTts: record.enableTts,
      });
    });
  }

  return result;
}

export function shuffleWithRng<T>(
  items: readonly T[],
  rng: () => number = Math.random,
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds a right-column permutation that is GUARANTEED not to equal the exact straight
 * `[0, 1, 2, ...]` identity order whenever there are `>= 2` items.
 */
export function shuffleRightIndicesNonStraight(
  count: number,
  rng: () => number = Math.random,
): number[] {
  const indices = Array.from({length: count}, (_, i) => i);
  if (count <= 1) return indices;

  const isIdentity = (arr: number[]) => arr.every((val, idx) => val === idx);

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const candidate = shuffleWithRng(indices, rng);
    if (!isIdentity(candidate)) {
      return candidate;
    }
  }

  return [...indices.slice(1), indices[0]];
}

export function chunkPairsIntoRounds(
  entries: readonly PlayablePairEntry[],
  config: Pick<MatchConnectConfig, 'pairsPerRound' | 'shuffleRightColumn'>,
  rng: () => number = Math.random,
): MatchRoundData[] {
  if (entries.length === 0) return [];

  const safePerRound: PairsPerRoundOption =
    PAIRS_PER_ROUND_OPTIONS.includes(config.pairsPerRound)
      ? config.pairsPerRound
      : DEFAULT_PAIRS_PER_ROUND;

  const rounds: MatchRoundData[] = [];
  let cursor = 0;
  let roundIndex = 0;

  while (cursor < entries.length) {
    const slice = entries.slice(cursor, cursor + safePerRound);
    cursor += safePerRound;

    const pairs: MatchPairNode[] = slice.map((item, idx) => ({
      pairId: item.id,
      markerLabel: MARKER_LETTERS[idx] ?? String(idx + 1),
      leftText: item.kiri,
      rightText: item.kanan,
      sourceQuestionId: item.sourceQuestionId,
      roundPrompt: item.prompt,
      audioType: item.audioType,
      audioContent: item.audioContent,
      enableTts: item.enableTts,
    }));

    const leftCards: MatchColumnCard[] = pairs.map((pair, idx) => ({
      pairId: pair.pairId,
      side: 'left',
      text: pair.leftText,
      slotIndex: idx,
    }));

    const orderIndices = config.shuffleRightColumn
      ? shuffleRightIndicesNonStraight(pairs.length, rng)
      : pairs.map((_, idx) => idx);

    const rightCards: MatchColumnCard[] = orderIndices.map(
      (originIdx, slotIndex) => ({
        pairId: pairs[originIdx].pairId,
        side: 'right',
        text: pairs[originIdx].rightText,
        slotIndex,
      }),
    );

    rounds.push({
      roundIndex,
      prompt: pairs[0]?.roundPrompt ?? 'Jodohkan pasangan kartu yang tepat.',
      pairs,
      leftCards,
      rightCards,
    });
    roundIndex += 1;
  }

  return rounds;
}

export function computeMatchElapsedMs(
  state: MatchGameState,
  nowMs: number,
): number {
  if (state.phase === 'finished') {
    return state.elapsedMs;
  }
  const effectiveNow =
    state.phase === 'paused' && state.pausedAtMs !== null
      ? state.pausedAtMs
      : nowMs;
  return Math.max(
    0,
    effectiveNow - state.startedAtMs - state.accumulatedPauseMs,
  );
}

export function createInitialMatchState(
  config: Partial<MatchConnectConfig>,
  entries: readonly PlayablePairEntry[],
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
): MatchGameState {
  const timerSeconds: TimerSecondsOption = TIMER_SECONDS_OPTIONS.includes(
    config.timerSeconds as TimerSecondsOption,
  )
    ? (config.timerSeconds as TimerSecondsOption)
    : DEFAULT_MATCH_CONFIG.timerSeconds;

  const safeConfig: MatchConnectConfig = {
    pairsPerRound: PAIRS_PER_ROUND_OPTIONS.includes(
      config.pairsPerRound as PairsPerRoundOption,
    )
      ? (config.pairsPerRound as PairsPerRoundOption)
      : DEFAULT_PAIRS_PER_ROUND,
    shuffleRightColumn: config.shuffleRightColumn ?? true,
    playMode: config.playMode === 'estafet' ? 'estafet' : 'santai',
    timerSeconds,
    autoAudio: config.autoAudio ?? DEFAULT_MATCH_CONFIG.autoAudio,
    showDiscussionOnTimeout:
      config.showDiscussionOnTimeout ??
      DEFAULT_MATCH_CONFIG.showDiscussionOnTimeout,
    teamLeftName: sanitizeTeamLabel(
      config.teamLeftName,
      DEFAULT_MATCH_CONFIG.teamLeftName,
    ),
    teamRightName: sanitizeTeamLabel(
      config.teamRightName,
      DEFAULT_MATCH_CONFIG.teamRightName,
    ),
  };

  const rounds = chunkPairsIntoRounds(entries, safeConfig, rng);
  const totalPairsCount = rounds.reduce((sum, r) => sum + r.pairs.length, 0);
  const roundDurationMs = safeConfig.timerSeconds * 1000;

  return {
    phase: rounds.length > 0 ? 'playing' : 'lobby',
    phaseBeforePause: null,
    config: safeConfig,
    rounds,
    currentRoundIndex: 0,
    selectedCard: null,
    matchedPairIds: [],
    dirtyPairIdsInRound: [],
    mismatchFlash: null,
    lastWrongSourceCard: null,
    consecutiveWrongOnSameSource: 0,
    hintOfferSoftPulse: false,
    activeHintPairId: null,
    hintedPairIdsInRound: [],
    timerEnabled: safeConfig.timerSeconds > 0,
    roundDurationMs,
    roundRemainingMs: roundDurationMs,
    lastTimerTickAtMs: rounds.length > 0 ? nowMs : null,
    activeTeam: 'left',
    teamLeftScore: 0,
    teamRightScore: 0,
    totalPairsCount,
    totalMatchedCount: 0,
    correctFirstTryCount: 0,
    wrongAttemptsCount: 0,
    hintsUsed: 0,
    timeoutCount: 0,
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPauseMs: 0,
    elapsedMs: 0,
  };
}

export interface ConnectAttemptResult {
  nextState: MatchGameState;
  outcome:
    | 'ignored'
    | 'selected'
    | 'deselected'
    | 'switched_selection'
    | 'matched'
    | 'round_cleared'
    | 'mismatch'
    | 'timed_out';
  matchedPair?: MatchPairNode;
}

function transitionToRoundTimeout(state: MatchGameState): MatchGameState {
  if (state.phase === 'round_timeout' || state.phase === 'finished') {
    return state;
  }
  return {
    ...state,
    phase: 'round_timeout',
    selectedCard: null,
    mismatchFlash: null,
    activeHintPairId: null,
    hintOfferSoftPulse: false,
    lastWrongSourceCard: null,
    consecutiveWrongOnSameSource: 0,
    roundRemainingMs: 0,
    lastTimerTickAtMs: null,
    timeoutCount: state.timeoutCount + 1,
  };
}

function isRoundExpiredAt(state: MatchGameState, nowMs: number): boolean {
  if (!state.timerEnabled) return false;
  if (state.roundRemainingMs <= 0) return true;
  if (state.lastTimerTickAtMs !== null) {
    const delta = Math.max(0, nowMs - state.lastTimerTickAtMs);
    if (state.roundRemainingMs - delta <= 0) {
      return true;
    }
  }
  return false;
}

/**
 * Deterministic countdown tick for active playing/mismatch_lock phases.
 * Freezes cleanly during Pause, round_clear, round_timeout, and finished.
 */
export function tickRoundTimer(
  state: MatchGameState,
  deltaMs: number,
  nowMs?: number,
): {nextState: MatchGameState; timedOut: boolean} {
  if (
    !state.timerEnabled ||
    (state.phase !== 'playing' && state.phase !== 'mismatch_lock')
  ) {
    return {nextState: state, timedOut: false};
  }

  const safeDelta = Math.max(0, deltaMs);
  const nextRemaining = Math.max(0, state.roundRemainingMs - safeDelta);

  if (nextRemaining <= 0) {
    return {
      nextState: transitionToRoundTimeout(state),
      timedOut: true,
    };
  }

  return {
    nextState: {
      ...state,
      roundRemainingMs: nextRemaining,
      lastTimerTickAtMs: nowMs ?? state.lastTimerTickAtMs,
    },
    timedOut: false,
  };
}

function flipEstafetTeam(team: EstafetTeamSide): EstafetTeamSide {
  return team === 'left' ? 'right' : 'left';
}

function evaluatePairConnection(
  state: MatchGameState,
  first: SelectedCardRef,
  second: SelectedCardRef,
  nowMs: number,
): ConnectAttemptResult {
  // Single deterministic rule: if timer hit 0 before validation, do NOT count pair
  if (isRoundExpiredAt(state, nowMs)) {
    return {
      nextState: transitionToRoundTimeout(state),
      outcome: 'timed_out',
    };
  }

  const currentRound = state.rounds[state.currentRoundIndex];
  if (!currentRound) {
    return {nextState: state, outcome: 'ignored'};
  }

  if (first.side === second.side) {
    return {nextState: state, outcome: 'ignored'};
  }

  const leftPairId = first.side === 'left' ? first.pairId : second.pairId;
  const rightPairId = first.side === 'right' ? first.pairId : second.pairId;

  if (
    state.matchedPairIds.includes(leftPairId) ||
    state.matchedPairIds.includes(rightPairId)
  ) {
    return {nextState: state, outcome: 'ignored'};
  }

  const isEstafet = state.config.playMode === 'estafet';

  // MATCHED!
  if (leftPairId === rightPairId) {
    const wasFirstTry = !state.dirtyPairIdsInRound.includes(leftPairId);
    const nextMatched = [...state.matchedPairIds, leftPairId];
    const isRoundComplete = nextMatched.length >= currentRound.pairs.length;
    const matchedPair = currentRound.pairs.find((p) => p.pairId === leftPairId);

    const nextLeftScore =
      isEstafet && state.activeTeam === 'left'
        ? state.teamLeftScore + 1
        : state.teamLeftScore;
    const nextRightScore =
      isEstafet && state.activeTeam === 'right'
        ? state.teamRightScore + 1
        : state.teamRightScore;

    const nextState: MatchGameState = {
      ...state,
      phase: isRoundComplete ? 'round_clear' : 'playing',
      selectedCard: null,
      matchedPairIds: nextMatched,
      mismatchFlash: null,
      // Edge case: if student succeeds on 3rd attempt, soft hint offer turns off without incrementing hintsUsed
      lastWrongSourceCard: null,
      consecutiveWrongOnSameSource: 0,
      hintOfferSoftPulse: false,
      activeHintPairId:
        state.activeHintPairId === leftPairId ? null : state.activeHintPairId,
      activeTeam: isEstafet
        ? flipEstafetTeam(state.activeTeam)
        : state.activeTeam,
      teamLeftScore: nextLeftScore,
      teamRightScore: nextRightScore,
      totalMatchedCount: state.totalMatchedCount + 1,
      correctFirstTryCount: state.correctFirstTryCount + (wasFirstTry ? 1 : 0),
    };

    return {
      nextState,
      outcome: isRoundComplete ? 'round_cleared' : 'matched',
      matchedPair,
    };
  }

  // MISMATCH (Zero score penalty; tracks consecutive wrong attempts on the source card)
  const dirtySet = new Set(state.dirtyPairIdsInRound);
  dirtySet.add(leftPairId);
  dirtySet.add(rightPairId);

  const sameSourceAsPrev =
    state.lastWrongSourceCard !== null &&
    state.lastWrongSourceCard.side === first.side &&
    state.lastWrongSourceCard.pairId === first.pairId;

  const nextConsecutiveWrong = sameSourceAsPrev
    ? state.consecutiveWrongOnSameSource + 1
    : 1;

  const nextState: MatchGameState = {
    ...state,
    phase: 'mismatch_lock',
    selectedCard: null,
    dirtyPairIdsInRound: Array.from(dirtySet),
    mismatchFlash: {
      leftPairId,
      rightPairId,
      startedAtMs: nowMs,
    },
    lastWrongSourceCard: first,
    consecutiveWrongOnSameSource: nextConsecutiveWrong,
    hintOfferSoftPulse:
      state.hintOfferSoftPulse || nextConsecutiveWrong >= 2,
    activeTeam: isEstafet
      ? flipEstafetTeam(state.activeTeam)
      : state.activeTeam,
    wrongAttemptsCount: state.wrongAttemptsCount + 1,
  };

  return {
    nextState,
    outcome: 'mismatch',
  };
}

/**
 * Tap-to-Pair bidirectional handler (Left->Right OR Right->Left).
 */
export function tapMatchCard(
  state: MatchGameState,
  card: SelectedCardRef,
  nowMs: number = Date.now(),
): ConnectAttemptResult {
  if (state.phase !== 'playing') {
    return {nextState: state, outcome: 'ignored'};
  }
  if (isRoundExpiredAt(state, nowMs)) {
    return {
      nextState: transitionToRoundTimeout(state),
      outcome: 'timed_out',
    };
  }
  if (state.matchedPairIds.includes(card.pairId)) {
    return {nextState: state, outcome: 'ignored'};
  }

  if (!state.selectedCard) {
    return {
      nextState: {...state, selectedCard: card},
      outcome: 'selected',
    };
  }

  if (
    state.selectedCard.side === card.side &&
    state.selectedCard.pairId === card.pairId
  ) {
    return {
      nextState: {...state, selectedCard: null},
      outcome: 'deselected',
    };
  }

  if (state.selectedCard.side === card.side) {
    return {
      nextState: {...state, selectedCard: card},
      outcome: 'switched_selection',
    };
  }

  return evaluatePairConnection(state, state.selectedCard, card, nowMs);
}

/**
 * Drag-to-Connect pointer release handler.
 */
export function connectDraggedPair(
  state: MatchGameState,
  source: SelectedCardRef,
  target: SelectedCardRef | null,
  nowMs: number = Date.now(),
): ConnectAttemptResult {
  if (state.phase !== 'playing') {
    return {nextState: state, outcome: 'ignored'};
  }
  if (isRoundExpiredAt(state, nowMs)) {
    return {
      nextState: transitionToRoundTimeout(state),
      outcome: 'timed_out',
    };
  }
  if (state.matchedPairIds.includes(source.pairId)) {
    return {nextState: state, outcome: 'ignored'};
  }
  if (!target || target.side === source.side) {
    return {
      nextState: state.selectedCard ? {...state, selectedCard: null} : state,
      outcome: 'ignored',
    };
  }
  if (state.matchedPairIds.includes(target.pairId)) {
    return {
      nextState: state.selectedCard ? {...state, selectedCard: null} : state,
      outcome: 'ignored',
    };
  }

  return evaluatePairConnection(state, source, target, nowMs);
}

export function clearMismatchFlash(state: MatchGameState): MatchGameState {
  if (state.phase !== 'mismatch_lock') {
    return state;
  }
  if (state.timerEnabled && state.roundRemainingMs <= 0) {
    return transitionToRoundTimeout(state);
  }
  return {
    ...state,
    phase: 'playing',
    mismatchFlash: null,
  };
}

/**
 * Returns true when at least 1 unmatched, not-yet-hinted pair candidate exists in the active round.
 */
export function canTriggerTeacherHint(state: MatchGameState): boolean {
  if (state.phase !== 'playing') return false;
  const currentRound = state.rounds[state.currentRoundIndex];
  if (!currentRound) return false;
  return currentRound.pairs.some(
    (pair) =>
      !state.matchedPairIds.includes(pair.pairId) &&
      !state.hintedPairIdsInRound.includes(pair.pairId),
  );
}

/**
 * Teacher Hint trigger (`Petunjuk Guru`).
 * Highlights one unmatched pair without auto-locking or reducing score, and logs `hintsUsed + 1`.
 */
export function triggerTeacherHint(state: MatchGameState): {
  nextState: MatchGameState;
  triggered: boolean;
  targetPairId: string | null;
} {
  if (!canTriggerTeacherHint(state)) {
    return {nextState: state, triggered: false, targetPairId: null};
  }
  const currentRound = state.rounds[state.currentRoundIndex];
  if (!currentRound) {
    return {nextState: state, triggered: false, targetPairId: null};
  }

  const unmatchedUnhinted = currentRound.pairs.filter(
    (pair) =>
      !state.matchedPairIds.includes(pair.pairId) &&
      !state.hintedPairIdsInRound.includes(pair.pairId),
  );
  if (unmatchedUnhinted.length === 0) {
    return {nextState: state, triggered: false, targetPairId: null};
  }

  // Prefer the card where the student struggled 2x, else selected card, else first candidate
  const preferredId =
    state.lastWrongSourceCard?.pairId ?? state.selectedCard?.pairId ?? null;
  const targetPair =
    (preferredId
      ? unmatchedUnhinted.find((p) => p.pairId === preferredId)
      : undefined) ?? unmatchedUnhinted[0];

  return {
    triggered: true,
    targetPairId: targetPair.pairId,
    nextState: {
      ...state,
      activeHintPairId: targetPair.pairId,
      hintedPairIdsInRound: [...state.hintedPairIdsInRound, targetPair.pairId],
      hintOfferSoftPulse: false,
      hintsUsed: state.hintsUsed + 1,
    },
  };
}

/**
 * Advances cleanly from `round_clear` OR `round_timeout` to next round or `finished`.
 */
export function advanceToNextMatchRound(
  state: MatchGameState,
  nowMs: number = Date.now(),
): MatchGameState {
  if (state.phase !== 'round_clear' && state.phase !== 'round_timeout') {
    return state;
  }

  const nextIndex = state.currentRoundIndex + 1;
  if (nextIndex >= state.rounds.length) {
    return {
      ...state,
      phase: 'finished',
      selectedCard: null,
      mismatchFlash: null,
      activeHintPairId: null,
      hintOfferSoftPulse: false,
      lastTimerTickAtMs: null,
      elapsedMs: computeMatchElapsedMs(state, nowMs),
    };
  }

  return {
    ...state,
    phase: 'playing',
    currentRoundIndex: nextIndex,
    selectedCard: null,
    matchedPairIds: [],
    dirtyPairIdsInRound: [],
    mismatchFlash: null,
    lastWrongSourceCard: null,
    consecutiveWrongOnSameSource: 0,
    hintOfferSoftPulse: false,
    activeHintPairId: null,
    hintedPairIdsInRound: [],
    roundRemainingMs: state.roundDurationMs,
    lastTimerTickAtMs: nowMs,
  };
}

export function togglePauseMatch(
  state: MatchGameState,
  nowMs: number = Date.now(),
): MatchGameState {
  if (
    state.phase === 'playing' ||
    state.phase === 'mismatch_lock' ||
    state.phase === 'round_clear' ||
    state.phase === 'round_timeout'
  ) {
    return {
      ...state,
      phase: 'paused',
      phaseBeforePause: state.phase,
      pausedAtMs: nowMs,
      lastTimerTickAtMs: null,
    };
  }

  if (state.phase === 'paused') {
    const pausedDelta =
      state.pausedAtMs !== null ? Math.max(0, nowMs - state.pausedAtMs) : 0;
    const restoredPhase = state.phaseBeforePause ?? 'playing';
    const safePhase: ResumableMatchPhase =
      restoredPhase === 'mismatch_lock' ? 'playing' : restoredPhase;
    return {
      ...state,
      phase: safePhase,
      phaseBeforePause: null,
      pausedAtMs: null,
      mismatchFlash: safePhase === 'playing' ? null : state.mismatchFlash,
      lastTimerTickAtMs: safePhase === 'playing' ? nowMs : null,
      accumulatedPauseMs: state.accumulatedPauseMs + pausedDelta,
    };
  }

  return state;
}

export function finishMatchEarly(
  state: MatchGameState,
  nowMs: number = Date.now(),
): MatchGameState {
  if (state.phase === 'finished') return state;
  return {
    ...state,
    phase: 'finished',
    selectedCard: null,
    mismatchFlash: null,
    activeHintPairId: null,
    hintOfferSoftPulse: false,
    lastTimerTickAtMs: null,
    elapsedMs: computeMatchElapsedMs(state, nowMs),
  };
}

export function computeAccuracyPercent(state: MatchGameState): number {
  const attempts = state.totalMatchedCount + state.wrongAttemptsCount;
  if (attempts <= 0) return state.totalMatchedCount > 0 ? 100 : 0;
  return Math.round((state.totalMatchedCount / attempts) * 100);
}

/**
 * Resolves the next navigable card for full Keyboard Navigation (ArrowUp/Down/Left/Right)
 * while safely skipping matched cards.
 */
export function resolveArrowNavigationTarget(
  round: MatchRoundData,
  matchedPairIds: readonly string[],
  currentSide: 'left' | 'right',
  currentSlotIndex: number,
  key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
): SelectedCardRef | null {
  const sameList = currentSide === 'left' ? round.leftCards : round.rightCards;
  const oppSide: 'left' | 'right' = currentSide === 'left' ? 'right' : 'left';
  const oppList = oppSide === 'left' ? round.leftCards : round.rightCards;

  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const step = key === 'ArrowDown' ? 1 : -1;
    const len = sameList.length;
    if (len === 0) return null;
    for (let offset = 1; offset <= len; offset += 1) {
      const idx = (currentSlotIndex + step * offset + len) % len;
      const candidate = sameList[idx];
      if (!matchedPairIds.includes(candidate.pairId)) {
        return {side: currentSide, pairId: candidate.pairId};
      }
    }
    return null;
  }

  // Horizontal arrow -> move to opposite column if switching toward it (or any direction for accessibility)
  const targetSide =
    key === 'ArrowRight'
      ? currentSide === 'left'
        ? 'right'
        : null
      : currentSide === 'right'
        ? 'left'
        : null;
  if (!targetSide) return null;

  const targetList = targetSide === 'left' ? round.leftCards : oppList;
  const preferred = targetList[Math.min(currentSlotIndex, targetList.length - 1)];
  if (preferred && !matchedPairIds.includes(preferred.pairId)) {
    return {side: targetSide, pairId: preferred.pairId};
  }
  const fallback = targetList.find((c) => !matchedPairIds.includes(c.pairId));
  return fallback ? {side: targetSide, pairId: fallback.pairId} : null;
}

/**
 * Builds the `session_scores` IndexedDB payload strictly matching Tahap 5A + 5B telemetry
 * without storing student full names and without touching Core `schema.ts`.
 */
export function buildMatchSessionScorePayload(
  state: MatchGameState,
  pack: Pick<QuestionPackRecord, 'id' | 'level' | 'kelas' | 'phase' | 'subject'>,
  deviceClass: DeviceClass,
  completedAtMs: number = Date.now(),
): MatchSessionScorePayload {
  const gradeLabel = pack.kelas
    ? `${pack.level} Kelas ${pack.kelas}`
    : `${pack.level} Fase ${pack.phase as EducationPhase}`;

  const isEstafet = state.config.playMode === 'estafet';
  const estafetWinner =
    state.teamLeftScore > state.teamRightScore
      ? 'left'
      : state.teamRightScore > state.teamLeftScore
        ? 'right'
        : 'draw';

  return {
    id: `score-${MATCH_GAME_ID}-${completedAtMs}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: MATCH_GAME_ID,
    package_id: pack.id,
    grade: gradeLabel,
    phase: pack.phase,
    subject: pack.subject,
    team_names: isEstafet
      ? [state.config.teamLeftName, state.config.teamRightName]
      : ['Kelas Bersama', 'Target'],
    team_size: isEstafet ? 2 : 1,
    target_steps: state.totalPairsCount,
    turn_mode: `${state.config.playMode}_${deviceClass}`,
    correct_count: state.correctFirstTryCount,
    incorrect_count: state.wrongAttemptsCount,
    timeout_count: state.timeoutCount,
    final_position: isEstafet
      ? state.teamLeftScore - state.teamRightScore
      : state.totalMatchedCount,
    winner: isEstafet
      ? estafetWinner
      : state.totalMatchedCount > 0
        ? 'left'
        : 'draw',
    duration: Math.max(
      1,
      Math.round(computeMatchElapsedMs(state, completedAtMs) / 1000),
    ),
    completed_at: completedAtMs,
    synced: false,
    device_class: deviceClass,
    total_pairs: state.totalPairsCount,
    correct_first_try: state.correctFirstTryCount,
    wrong_attempts: state.wrongAttemptsCount,
    hints_used: state.hintsUsed,
    play_mode: state.config.playMode,
  };
}
