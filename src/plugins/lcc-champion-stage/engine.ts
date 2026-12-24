import {
  isMultiSelectMcq,
  type BotDifficulty,
  type EducationPhase,
  type PlayMode,
  type QuestionType,
  type SessionScoreRecord,
  type SessionWinnerSide,
  type UniversalQuestionItem,
} from '../../sdk';
import {
  LCC_SUPPORTED_QUESTION_TYPES,
  isComplexLccQuestion,
  type BuiltLccMatchDecks,
  type LccEnvelopeDeck,
  type MatchScaleId,
} from './multiPackLoader';

export const LCC_GAME_ID = 'lcc_champion_stage';

export const LCC_SUPPORTED_PHASES: readonly EducationPhase[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
] as const;

export const LCC_SUPPORTED_TYPES: readonly QuestionType[] =
  LCC_SUPPORTED_QUESTION_TYPES;

export const LCC_SUPPORTED_PLAY_MODES: readonly PlayMode[] = [
  'solo',
  'vs_bot',
  'local_teams',
  'online_match',
] as const;

export type StudioThemeId =
  | 'cyber_cyan_gold'
  | 'merah_putih_gala'
  | 'emerald_arena';

export type AnswerMethod = 'screen_click' | 'jury_oral';
export type WajibTurnOrder = 'per_team_finish' | 'round_robin';
export type LemparanRule =
  | 'sequential_1'
  | 'sequential_2'
  | 'sequential_all'
  | 'open_rebutan';
export type RebutanPenalty = 0 | -50 | -100;
export type LemparanPoints = 100 | 75 | 50;
export type BuzzerOpenMode = 'auto_500ms' | 'mc_manual';
export type MembersPerTeam = 1 | 2 | 3;
export type LccTimerMode = 'adaptive' | 'custom' | 'unlimited';

export type LccRoundId = 'wajib' | 'lemparan' | 'rebutan' | 'tiebreaker';

export type LccPhase =
  | 'round_bumper'
  | 'envelope_select'
  | 'question_active'
  | 'fast_bot_wajib'
  | 'question_feedback'
  | 'tiebreaker_intro'
  | 'finished';

export type TeamVisualStatus =
  | 'idle'
  | 'ready'
  | 'buzzed'
  | 'answering'
  | 'correct'
  | 'wrong'
  | 'locked_out'
  | 'winner';

export interface LccTeamColorSpec {
  hex: string;
  glowHex: string;
  softBgHex: string;
  defaultName: string;
}

export const LCC_TEAM_PALETTE: readonly LccTeamColorSpec[] = [
  {
    hex: '#EF4444',
    glowHex: '#FCA5A5',
    softBgHex: '#FEF2F2',
    defaultName: 'Regu Garuda',
  },
  {
    hex: '#2563EB',
    glowHex: '#93C5FD',
    softBgHex: '#EFF6FF',
    defaultName: 'Regu Elang',
  },
  {
    hex: '#10B981',
    glowHex: '#6EE7B7',
    softBgHex: '#ECFDF5',
    defaultName: 'Regu Cendrawasih',
  },
  {
    hex: '#F59E0B',
    glowHex: '#FDE68A',
    softBgHex: '#FFFBEB',
    defaultName: 'Regu Rajawali',
  },
  {
    hex: '#8B5CF6',
    glowHex: '#C4B5FD',
    softBgHex: '#F5F3FF',
    defaultName: 'Regu Merpati',
  },
  {
    hex: '#06B6D4',
    glowHex: '#67E8F9',
    softBgHex: '#ECFEFF',
    defaultName: 'Regu Bintang',
  },
  {
    hex: '#EC4899',
    glowHex: '#F9A8D4',
    softBgHex: '#FDF2F8',
    defaultName: 'Regu Nusantara',
  },
] as const;

export const ROUND_DISPLAY_META: Record<
  LccRoundId,
  {title: string; shortTitle: string; subtitle: string; badgeText: string}
> = {
  wajib: {
    title: 'Babak 1 — Soal Wajib',
    shortTitle: 'Babak Wajib',
    subtitle: 'Setiap tim menjawab paket soalnya sendiri (+100 benar, tanpa penalti)',
    badgeText: 'BABAK 1 · WAJIB',
  },
  lemparan: {
    title: 'Babak 2 — Soal Lemparan',
    shortTitle: 'Babak Lemparan',
    subtitle: 'Jika meleset, soal dilempar untuk direbut tim berikutnya!',
    badgeText: 'BABAK 2 · LEMPARAN',
  },
  rebutan: {
    title: 'Babak 3 — Soal Rebutan',
    shortTitle: 'Babak Rebutan',
    subtitle: 'Tekan bel tercepat untuk menjawab & raih puncak klasemen!',
    badgeText: 'BABAK 3 · REBUTAN',
  },
  tiebreaker: {
    title: 'Babak Penentuan — Sudden Death',
    shortTitle: 'Tie-Breaker',
    subtitle: 'Skor juara imbang! Jawaban benar pertama langsung menang!',
    badgeText: 'SUDDEN DEATH',
  },
};

export interface LccTeamState {
  id: string;
  slotIndex: number; // 1..7
  symbol: string; // "[1]".."[7]"
  name: string;
  accentHex: string;
  glowHex: string;
  isBot: boolean;
  botDifficulty: BotDifficulty;
  isLocalPlayer: boolean;
  membersPerTeam: MembersPerTeam;
  score: number;
  wajibScore: number;
  lemparanScore: number;
  rebutanScore: number;
  tiebreakerScore: number;
  juryAdjustment: number;
  correctCount: number;
  wrongCount: number;
  timeoutCount: number;
  penaltyPoints: number;
  firstTryCorrect: number;
  firstTryTotal: number;
  assignedWajibEnvelopeId: string | null;
  assignedLemparanEnvelopeId: string | null;
  status: TeamVisualStatus;
}

export interface LccMatchConfig {
  playMode: PlayMode;
  teamCount: number; // 1 for solo, 2 for online_match, 3..7 for local_teams/vs_bot
  membersPerTeam: MembersPerTeam;
  teamNames?: string[];
  botDifficulty: BotDifficulty;
  scaleId: MatchScaleId;
  answerMethod: AnswerMethod;
  buzzerOpenMode: BuzzerOpenMode;
  wajibTurnOrder: WajibTurnOrder;
  enableStageEnvelopePick: boolean;
  lemparanRule: LemparanRule;
  lemparanPoints: LemparanPoints;
  rebutanPenalty: RebutanPenalty;
  allowNegativeScore: boolean;
  timerMode?: LccTimerMode;
  rebutanTimerSeconds: number;
  wajibTimerSeconds: number;
  studioTheme: StudioThemeId;
  /** True when Online Quick Match transparently pairs the player with a Bot AI opponent */
  onlineOpponentIsBot?: boolean;
}

export interface LccTurnQueueItem {
  round: 'wajib' | 'lemparan';
  ownerTeamId: string;
  envelopeId: string;
  questionIndexInEnvelope: number;
  question: UniversalQuestionItem;
}

export interface JuryCorrectionLogEntry {
  id: string;
  teamId: string;
  teamName: string;
  delta: number;
  reason: string;
  round: LccRoundId;
  timestampMs: number;
}

export interface ActiveQuestionState {
  round: LccRoundId;
  question: UniversalQuestionItem;
  questionNumberInRound: number;
  totalQuestionsInRound: number;
  /** Original team assigned to this question in Wajib or Lemparan; null in Rebutan/Tiebreaker */
  ownerTeamId: string | null;
  /** Team currently allowed to answer (either owner, pass recipient, or buzzer winner) */
  answeringTeamId: string | null;
  /** Teams eligible to buzz in Rebutan / Open Lemparan / Tie-Breaker */
  eligibleTeamIds: string[];
  /** Teams locked out from buzzing again on this exact question */
  lockedOutTeamIds: string[];
  /** Whether buzzer is currently open for pressing (Rebutan / Open Lemparan / Tiebreaker) */
  buzzerOpen: boolean;
  /** Timestamp of winning buzz for fairness tie-break */
  buzzTimestampMs: number | null;
  /** True when Lemparan question has been passed at least once */
  isPassedQuestion: boolean;
  /** How many times this Lemparan question has already been passed */
  passCount: number;
  /** Point value awarded on a correct answer right now */
  currentRewardPoints: number;
  /** Computed timer duration for answering (20s for complex screen_click questions) */
  answerTimerSeconds: number;
  /** Number of technical buzzer resets performed on this question */
  technicalResetCount: number;
  /** True when answer key is explicitly revealed on screen (projector-safe for Jury Oral mode) */
  keyRevealed: boolean;
}

export interface QuestionFeedbackState {
  round: LccRoundId;
  question: UniversalQuestionItem;
  teamId: string | null;
  teamName: string | null;
  outcome: 'correct' | 'wrong' | 'timeout' | 'all_locked_out';
  pointsDelta: number;
  headline: string;
  subtext: string;
  explanation: string;
  correctAnswerSummary: string;
}

export interface FastBotWajibStep {
  teamId: string;
  teamName: string;
  correctCount: number;
  totalQuestions: number;
  pointsEarned: number;
  completed: boolean;
}

export interface LccMatchState {
  config: LccMatchConfig;
  decks: BuiltLccMatchDecks;
  teams: LccTeamState[];
  round: LccRoundId;
  phase: LccPhase;
  /** Envelope selection progress for Wajib or Lemparan */
  envelopePickerTeamIndex: number;
  claimedEnvelopeIds: string[];
  /** Prepared turn queues built once envelopes are assigned */
  wajibQueue: LccTurnQueueItem[];
  wajibCursor: number;
  lemparanQueue: LccTurnQueueItem[];
  lemparanCursor: number;
  rebutanCursor: number;
  tiebreakerCursor: number;
  /** Tied top team IDs eligible for Sudden Death */
  tiebreakerTeamIds: string[];
  /** Fast parallel Wajib sweep progress for Bot teams in vs_bot */
  fastBotWajibSteps: FastBotWajibStep[];
  activeQuestion: ActiveQuestionState | null;
  lastFeedback: QuestionFeedbackState | null;
  /** Brief sporty banner text (e.g. "🔁 SOAL DILEMPAR!", "↺ Bel Direset Panitia") */
  stageBanner: string | null;
  juryLogs: JuryCorrectionLogEntry[];
  totalQuestionsAnswered: number;
  totalQuestionsCycled: number;
  startedAtMs: number;
  finishedAtMs: number | null;
  winnerTeamId: string | null;
}

export type LccScreenAnswerSubmission =
  | {tipe: 'pilihan_ganda'; selectedOption: string; selectedOptions?: string[]}
  | {tipe: 'boolean'; selectedValue: string}
  | {tipe: 'pair'; pairs: Array<{kiri: string; kanan: string}>}
  | {tipe: 'sequence'; orderedItems: string[]}
  | {tipe: 'group'; assignments: Record<string, string>};

export function createDefaultLccConfig(
  playMode: PlayMode = 'local_teams',
): LccMatchConfig {
  const isSolo = playMode === 'solo';
  const isOnline = playMode === 'online_match';
  const isLocal = playMode === 'local_teams';
  return {
    playMode,
    teamCount: isSolo ? 1 : isOnline ? 2 : 3,
    membersPerTeam: isSolo ? 1 : isOnline ? 2 : 3,
    botDifficulty: 'medium',
    scaleId: isOnline ? 'online_mini' : 'standar',
    answerMethod: isLocal ? 'screen_click' : 'screen_click',
    buzzerOpenMode: 'auto_500ms',
    wajibTurnOrder: 'per_team_finish',
    enableStageEnvelopePick: isLocal,
    lemparanRule: 'sequential_2',
    lemparanPoints: 75,
    rebutanPenalty: isLocal ? -50 : -50,
    allowNegativeScore: false,
    timerMode: 'adaptive',
    rebutanTimerSeconds: 12,
    wajibTimerSeconds: 20,
    studioTheme: 'cyber_cyan_gold',
  };
}

function normalizeStr(s: string): string {
  return s.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Pure validator for all 5 official LCC question types (`pilihan_ganda` single &
 * multi-select `kunci_ganda`, `boolean`, `pair`, `sequence`, `group`).
 */
export function evaluateLccScreenAnswer(
  question: UniversalQuestionItem,
  submission: LccScreenAnswerSubmission,
): boolean {
  if (question.tipe !== submission.tipe) return false;

  switch (question.tipe) {
    case 'pilihan_ganda': {
      const sub = submission as Extract<
        LccScreenAnswerSubmission,
        {tipe: 'pilihan_ganda'}
      >;
      if (isMultiSelectMcq(question) && Array.isArray(question.kunci_ganda)) {
        const expected = new Set(question.kunci_ganda.map(normalizeStr));
        const pickedList = Array.isArray(sub.selectedOptions)
          ? sub.selectedOptions
          : sub.selectedOption
            ? [sub.selectedOption]
            : [];
        const picked = new Set(pickedList.map(normalizeStr));
        if (picked.size !== expected.size) return false;
        for (const key of expected) {
          if (!picked.has(key)) return false;
        }
        return true;
      }
      return normalizeStr(sub.selectedOption) === normalizeStr(question.kunci);
    }

    case 'boolean': {
      const sub = submission as Extract<
        LccScreenAnswerSubmission,
        {tipe: 'boolean'}
      >;
      return normalizeStr(sub.selectedValue) === normalizeStr(question.kunci);
    }

    case 'pair': {
      const sub = submission as Extract<LccScreenAnswerSubmission, {tipe: 'pair'}>;
      if (sub.pairs.length !== question.pasangan.length) return false;
      const expectedMap = new Map(
        question.pasangan.map((p) => [normalizeStr(p.kiri), normalizeStr(p.kanan)]),
      );
      const seenLeft = new Set<string>();
      for (const pair of sub.pairs) {
        const left = normalizeStr(pair.kiri);
        const right = normalizeStr(pair.kanan);
        if (seenLeft.has(left)) return false;
        seenLeft.add(left);
        if (expectedMap.get(left) !== right) return false;
      }
      return seenLeft.size === expectedMap.size;
    }

    case 'sequence': {
      const sub = submission as Extract<
        LccScreenAnswerSubmission,
        {tipe: 'sequence'}
      >;
      if (sub.orderedItems.length !== question.urutan.length) return false;
      return question.urutan.every(
        (step, idx) => normalizeStr(sub.orderedItems[idx] ?? '') === normalizeStr(step),
      );
    }

    case 'group': {
      const sub = submission as Extract<
        LccScreenAnswerSubmission,
        {tipe: 'group'}
      >;
      for (const entry of question.item_kategori) {
        const assigned = sub.assignments[entry.teks];
        if (!assigned) return false;
        if (normalizeStr(assigned) !== normalizeStr(entry.kategori)) {
          return false;
        }
      }
      return true;
    }

    default:
      return false;
  }
}

/**
 * Formats a concise human-readable answer key for Jury Reveal / Feedback cards.
 */
export function formatLccCorrectAnswerSummary(
  question: UniversalQuestionItem,
): string {
  switch (question.tipe) {
    case 'pilihan_ganda':
      if (isMultiSelectMcq(question) && Array.isArray(question.kunci_ganda)) {
        return question.kunci_ganda.join(' & ');
      }
      return question.kunci;
    case 'boolean':
      return question.kunci;
    case 'pair':
      return question.pasangan.map((p) => `${p.kiri} → ${p.kanan}`).join(' | ');
    case 'sequence':
      return question.urutan.map((u, idx) => `${idx + 1}. ${u}`).join(' → ');
    case 'group':
      return question.item_kategori
        .map((entry) => `${entry.teks} (${entry.kategori})`)
        .join(', ');
    case 'media_clue':
      return question.jawaban;
  }
}

export function clampLccTimerSeconds(
  rawSeconds: number,
  fallbackSeconds: number,
): number {
  const safe = Number.isFinite(rawSeconds) ? rawSeconds : fallbackSeconds;
  return Math.max(5, Math.min(300, Math.round(safe)));
}

function getComplexQuestionItemCount(question: UniversalQuestionItem): number {
  switch (question.tipe) {
    case 'group':
      return question.item_kategori.length;
    case 'pair':
      return question.pasangan.length;
    case 'sequence':
      return question.urutan.length;
    case 'pilihan_ganda':
      return question.opsi.length;
    default:
      return 1;
  }
}

/**
 * Computes answer timer duration:
 * - `'unlimited'`: returns `0` (santai tanpa batas waktu; panitia/peserta pegang kendali penuh).
 * - `'custom'`: strictly uses the user's configured seconds (5–300s) for Wajib/Lemparan vs Rebutan/Tiebreaker.
 * - `'adaptive'` (default): extends time cleanly for complex multi-item screen_click questions
 *   (`>= 20s` for `<= 6` items, scaling up to `90s` for 16+ item classification boards).
 */
export function resolveQuestionTimerSeconds(
  question: UniversalQuestionItem,
  round: LccRoundId,
  config: Pick<
    LccMatchConfig,
    'answerMethod' | 'rebutanTimerSeconds' | 'wajibTimerSeconds' | 'timerMode'
  >,
): number {
  const mode: LccTimerMode = config.timerMode ?? 'adaptive';
  if (mode === 'unlimited') {
    return 0;
  }

  const wajibSec = clampLccTimerSeconds(config.wajibTimerSeconds, 20);
  const rebutanSec = clampLccTimerSeconds(config.rebutanTimerSeconds, 12);

  if (mode === 'custom') {
    return round === 'rebutan' || round === 'tiebreaker' ? rebutanSec : wajibSec;
  }

  if (config.answerMethod === 'screen_click' && isComplexLccQuestion(question)) {
    const itemCount = getComplexQuestionItemCount(question);
    const adaptiveComplexSec =
      itemCount <= 6
        ? 20
        : Math.min(90, 20 + Math.ceil((itemCount - 6) * 2.5));
    return round === 'wajib' || round === 'lemparan'
      ? Math.max(adaptiveComplexSec, wajibSec)
      : adaptiveComplexSec;
  }
  if (round === 'rebutan' || round === 'tiebreaker') {
    return rebutanSec;
  }
  return wajibSec;
}

function clampScore(nextScore: number, allowNegativeScore: boolean): number {
  return allowNegativeScore ? nextScore : Math.max(0, nextScore);
}

function buildInitialTeams(config: LccMatchConfig): LccTeamState[] {
  const count =
    config.playMode === 'solo'
      ? 1
      : config.playMode === 'online_match'
        ? 2
        : Math.max(2, Math.min(7, Math.floor(config.teamCount)));

  const botDiffs: BotDifficulty[] = ['easy', 'medium', 'hard'];

  return Array.from({length: count}, (_, idx) => {
    const palette = LCC_TEAM_PALETTE[idx % LCC_TEAM_PALETTE.length];
    const customName = config.teamNames?.[idx]?.trim();
    const isBot =
      (config.playMode === 'vs_bot' && idx > 0) ||
      (config.playMode === 'online_match' &&
        Boolean(config.onlineOpponentIsBot) &&
        idx > 0);
    const isLocalPlayer =
      config.playMode === 'solo' ||
      (config.playMode === 'vs_bot' && idx === 0) ||
      (config.playMode === 'online_match' && idx === 0);

    let defaultName = palette.defaultName;
    if (config.playMode === 'solo') {
      defaultName = 'Tim Kamu';
    } else if (config.playMode === 'vs_bot') {
      defaultName = idx === 0 ? 'Tim Kamu' : `Tim Bot ${idx} (${palette.defaultName.replace('Regu ', '')})`;
    } else if (config.playMode === 'online_match') {
      defaultName = idx === 0 ? 'Tim Kamu' : 'Tim Lawan';
    }

    return {
      id: `team_${idx + 1}`,
      slotIndex: idx + 1,
      symbol: `[${idx + 1}]`,
      name: customName || defaultName,
      accentHex: palette.hex,
      glowHex: palette.glowHex,
      isBot,
      botDifficulty: isBot
        ? config.botDifficulty ?? botDiffs[idx % botDiffs.length]
        : config.botDifficulty,
      isLocalPlayer,
      membersPerTeam: config.membersPerTeam,
      score: 0,
      wajibScore: 0,
      lemparanScore: 0,
      rebutanScore: 0,
      tiebreakerScore: 0,
      juryAdjustment: 0,
      correctCount: 0,
      wrongCount: 0,
      timeoutCount: 0,
      penaltyPoints: 0,
      firstTryCorrect: 0,
      firstTryTotal: 0,
      assignedWajibEnvelopeId: null,
      assignedLemparanEnvelopeId: null,
      status: 'idle',
    };
  });
}

function buildRoundTurnQueue(
  round: 'wajib' | 'lemparan',
  teams: readonly LccTeamState[],
  envelopes: readonly LccEnvelopeDeck[],
  turnOrder: WajibTurnOrder,
  playMode: PlayMode,
): LccTurnQueueItem[] {
  const envelopeMap = new Map(envelopes.map((e) => [e.envelopeId, e]));
  // In vs_bot or Online Bot fallback Wajib, bots resolve via fast_bot_wajib sweep.
  // In real human Online Duel, each device plays its own local player's turns while mirroring opponent score live.
  const hasBotTeams = teams.some((t) => t.isBot);
  const activeTeams =
    playMode === 'online_match' && !hasBotTeams
      ? teams.filter((t) => t.isLocalPlayer)
      : round === 'wajib' && hasBotTeams
        ? teams.filter((t) => !t.isBot)
        : teams;

  const teamDecks = activeTeams.map((team, idx) => {
    const assignedId =
      round === 'wajib'
        ? team.assignedWajibEnvelopeId
        : team.assignedLemparanEnvelopeId;
    const envelope =
      (assignedId ? envelopeMap.get(assignedId) : null) ??
      envelopes[idx % Math.max(1, envelopes.length)] ??
      null;
    return {team, envelope};
  });

  const queue: LccTurnQueueItem[] = [];

  if (round === 'wajib' && turnOrder === 'round_robin') {
    const maxLen = Math.max(
      0,
      ...teamDecks.map((td) => td.envelope?.questions.length ?? 0),
    );
    for (let qIdx = 0; qIdx < maxLen; qIdx++) {
      for (const td of teamDecks) {
        const question = td.envelope?.questions[qIdx];
        if (td.envelope && question) {
          queue.push({
            round,
            ownerTeamId: td.team.id,
            envelopeId: td.envelope.envelopeId,
            questionIndexInEnvelope: qIdx,
            question,
          });
        }
      }
    }
  } else {
    for (const td of teamDecks) {
      if (!td.envelope) continue;
      td.envelope.questions.forEach((question, qIdx) => {
        queue.push({
          round,
          ownerTeamId: td.team.id,
          envelopeId: td.envelope!.envelopeId,
          questionIndexInEnvelope: qIdx,
          question,
        });
      });
    }
  }

  return queue;
}

function resetTeamVisualStatuses(
  teams: readonly LccTeamState[],
  highlightTeamId: string | null = null,
  statusForHighlight: TeamVisualStatus = 'answering',
): LccTeamState[] {
  return teams.map((team) => ({
    ...team,
    status: team.id === highlightTeamId ? statusForHighlight : 'idle',
  }));
}

function startActiveQuestionForCurrentRound(state: LccMatchState): LccMatchState {
  if (state.round === 'wajib') {
    const item = state.wajibQueue[state.wajibCursor];
    if (!item) {
      // In vs_bot or online_match with Bot fallback, trigger fast parallel bot Wajib sweep before Lemparan!
      if (
        (state.config.playMode === 'vs_bot' ||
          state.config.playMode === 'online_match') &&
        state.fastBotWajibSteps.length === 0 &&
        state.teams.some((t) => t.isBot)
      ) {
        const botSteps: FastBotWajibStep[] = state.teams
          .filter((t) => t.isBot)
          .map((bot) => ({
            teamId: bot.id,
            teamName: bot.name,
            correctCount: 0,
            totalQuestions: state.decks.effectiveWajibQuota,
            pointsEarned: 0,
            completed: false,
          }));
        return {
          ...state,
          phase: 'fast_bot_wajib',
          fastBotWajibSteps: botSteps,
          activeQuestion: null,
          lastFeedback: null,
          stageBanner: '⚡ Tim Bot Menyelesaikan Babak Wajib...',
          teams: resetTeamVisualStatuses(state.teams),
        };
      }
      return transitionToNextRound(state, 'lemparan');
    }

    const timerSec = resolveQuestionTimerSeconds(
      item.question,
      'wajib',
      state.config,
    );
    return {
      ...state,
      phase: 'question_active',
      lastFeedback: null,
      stageBanner: null,
      teams: resetTeamVisualStatuses(state.teams, item.ownerTeamId, 'answering'),
      activeQuestion: {
        round: 'wajib',
        question: item.question,
        questionNumberInRound: state.wajibCursor + 1,
        totalQuestionsInRound: state.wajibQueue.length,
        ownerTeamId: item.ownerTeamId,
        answeringTeamId: item.ownerTeamId,
        eligibleTeamIds: [item.ownerTeamId],
        lockedOutTeamIds: [],
        buzzerOpen: false,
        buzzTimestampMs: null,
        isPassedQuestion: false,
        passCount: 0,
        currentRewardPoints: 100,
        answerTimerSeconds: timerSec,
        technicalResetCount: 0,
        keyRevealed: false,
      },
    };
  }

  if (state.round === 'lemparan') {
    const item = state.lemparanQueue[state.lemparanCursor];
    if (!item) {
      return transitionToNextRound(state, 'rebutan');
    }
    const timerSec = resolveQuestionTimerSeconds(
      item.question,
      'lemparan',
      state.config,
    );
    return {
      ...state,
      phase: 'question_active',
      lastFeedback: null,
      stageBanner: null,
      teams: resetTeamVisualStatuses(state.teams, item.ownerTeamId, 'answering'),
      activeQuestion: {
        round: 'lemparan',
        question: item.question,
        questionNumberInRound: state.lemparanCursor + 1,
        totalQuestionsInRound: state.lemparanQueue.length,
        ownerTeamId: item.ownerTeamId,
        answeringTeamId: item.ownerTeamId,
        eligibleTeamIds: state.teams.map((t) => t.id),
        lockedOutTeamIds: [],
        buzzerOpen: false,
        buzzTimestampMs: null,
        isPassedQuestion: false,
        passCount: 0,
        currentRewardPoints: 100,
        answerTimerSeconds: timerSec,
        technicalResetCount: 0,
        keyRevealed: false,
      },
    };
  }

  if (state.round === 'rebutan') {
    const question = state.decks.rebutanQuestions[state.rebutanCursor];
    if (!question) {
      return finalizeOrStartTiebreaker(state);
    }
    const timerSec = resolveQuestionTimerSeconds(
      question,
      'rebutan',
      state.config,
    );
    const isSolo = state.teams.length === 1;
    const soloTeamId = isSolo ? state.teams[0].id : null;
    const autoOpen = !isSolo && state.config.buzzerOpenMode === 'auto_500ms';

    return {
      ...state,
      phase: 'question_active',
      lastFeedback: null,
      stageBanner: isSolo
        ? '⚡ Babak Rebutan Cepat — Jawab Sebelum Waktu Habis!'
        : state.config.buzzerOpenMode === 'mc_manual'
          ? '🎙️ Menunggu MC Membuka Bel...'
          : '🔔 BEL TERBUKA! Tekan Bel Tercepat!',
      teams: state.teams.map((t) => ({
        ...t,
        status: isSolo ? 'answering' : autoOpen ? 'ready' : 'idle',
      })),
      activeQuestion: {
        round: 'rebutan',
        question,
        questionNumberInRound: state.rebutanCursor + 1,
        totalQuestionsInRound: state.decks.rebutanQuestions.length,
        ownerTeamId: soloTeamId,
        answeringTeamId: soloTeamId,
        eligibleTeamIds: state.teams.map((t) => t.id),
        lockedOutTeamIds: [],
        buzzerOpen: autoOpen,
        buzzTimestampMs: null,
        isPassedQuestion: false,
        passCount: 0,
        currentRewardPoints: 100,
        answerTimerSeconds: timerSec,
        technicalResetCount: 0,
        keyRevealed: false,
      },
    };
  }

  // Tie-Breaker (Sudden Death)
  const tbPool = state.decks.tiebreakerQuestions;
  const question =
    tbPool[state.tiebreakerCursor % Math.max(1, tbPool.length)] ??
    state.decks.rebutanQuestions[0];
  if (!question) {
    return finishMatchState(state);
  }
  const timerSec = resolveQuestionTimerSeconds(
    question,
    'tiebreaker',
    state.config,
  );
  const autoOpen = state.config.buzzerOpenMode === 'auto_500ms';

  return {
    ...state,
    phase: 'question_active',
    lastFeedback: null,
    stageBanner: '⚡ SUDDEN DEATH! Jawaban Benar Pertama Langsung Juara!',
    teams: state.teams.map((t) => ({
      ...t,
      status: state.tiebreakerTeamIds.includes(t.id)
        ? autoOpen
          ? 'ready'
          : 'idle'
        : 'locked_out',
    })),
    activeQuestion: {
      round: 'tiebreaker',
      question,
      questionNumberInRound: state.tiebreakerCursor + 1,
      totalQuestionsInRound: Math.max(1, tbPool.length),
      ownerTeamId: null,
      answeringTeamId: null,
      eligibleTeamIds: [...state.tiebreakerTeamIds],
      lockedOutTeamIds: [],
      buzzerOpen: autoOpen,
      buzzTimestampMs: null,
      isPassedQuestion: false,
      passCount: 0,
      currentRewardPoints: 100,
      answerTimerSeconds: timerSec,
      technicalResetCount: 0,
      keyRevealed: false,
    },
  };
}

function transitionToNextRound(
  state: LccMatchState,
  nextRound: 'lemparan' | 'rebutan',
): LccMatchState {
  if (
    nextRound === 'lemparan' &&
    (state.decks.effectiveLemparanQuota === 0 ||
      state.decks.lemparanEnvelopes.length === 0)
  ) {
    return transitionToNextRound(state, 'rebutan');
  }
  if (
    nextRound === 'rebutan' &&
    state.decks.rebutanQuestions.length === 0
  ) {
    return finalizeOrStartTiebreaker(state);
  }

  return {
    ...state,
    round: nextRound,
    phase: 'round_bumper',
    envelopePickerTeamIndex: 0,
    claimedEnvelopeIds: [],
    activeQuestion: null,
    lastFeedback: null,
    stageBanner: ROUND_DISPLAY_META[nextRound].title,
    teams: resetTeamVisualStatuses(state.teams),
  };
}

export function getTiedTopTeamIds(teams: readonly LccTeamState[]): string[] {
  if (teams.length <= 1) return teams.map((t) => t.id);
  const maxScore = Math.max(...teams.map((t) => t.score));
  return teams.filter((t) => t.score === maxScore).map((t) => t.id);
}

function finalizeOrStartTiebreaker(state: LccMatchState): LccMatchState {
  const tiedTop = getTiedTopTeamIds(state.teams);
  if (
    tiedTop.length >= 2 &&
    state.decks.tiebreakerQuestions.length > 0 &&
    state.round !== 'tiebreaker'
  ) {
    return {
      ...state,
      round: 'tiebreaker',
      phase: 'tiebreaker_intro',
      tiebreakerTeamIds: tiedTop,
      tiebreakerCursor: 0,
      activeQuestion: null,
      lastFeedback: null,
      stageBanner: `⚡ SKOR IMBANG! ${tiedTop.length} Tim Masuk Babak Sudden Death!`,
      teams: state.teams.map((t) => ({
        ...t,
        status: tiedTop.includes(t.id) ? 'ready' : 'idle',
      })),
    };
  }
  return finishMatchState(state);
}

function finishMatchState(state: LccMatchState): LccMatchState {
  const ranked = getRankedTeams(state);
  const topTeam = ranked[0] ?? null;
  return {
    ...state,
    phase: 'finished',
    activeQuestion: null,
    lastFeedback: null,
    stageBanner: topTeam ? `🏆 JUARA 1: ${topTeam.name}!` : '🏆 Pertandingan Selesai!',
    winnerTeamId: topTeam?.id ?? null,
    finishedAtMs: Date.now(),
    teams: state.teams.map((t) => ({
      ...t,
      status: t.id === topTeam?.id ? 'winner' : 'idle',
    })),
  };
}

/**
 * Creates the initial match state for Panggung Juara Cerdas Cermat 3D!
 */
export function createLccMatchState(
  config: LccMatchConfig,
  decks: BuiltLccMatchDecks,
  nowMs = Date.now(),
): LccMatchState {
  const teams = buildInitialTeams(config);
  const startRound: LccRoundId =
    decks.effectiveWajibQuota > 0 && decks.wajibEnvelopes.length > 0
      ? 'wajib'
      : decks.effectiveLemparanQuota > 0 && decks.lemparanEnvelopes.length > 0
        ? 'lemparan'
        : 'rebutan';

  return {
    config,
    decks,
    teams,
    round: startRound,
    phase: 'round_bumper',
    envelopePickerTeamIndex: 0,
    claimedEnvelopeIds: [],
    wajibQueue: [],
    wajibCursor: 0,
    lemparanQueue: [],
    lemparanCursor: 0,
    rebutanCursor: 0,
    tiebreakerCursor: 0,
    tiebreakerTeamIds: [],
    fastBotWajibSteps: [],
    activeQuestion: null,
    lastFeedback: null,
    stageBanner: ROUND_DISPLAY_META[startRound].title,
    juryLogs: [],
    totalQuestionsAnswered: 0,
    totalQuestionsCycled: 0,
    startedAtMs: nowMs,
    finishedAtMs: null,
    winnerTeamId: null,
  };
}

/**
 * Advances out of `round_bumper` (or `tiebreaker_intro`) into either:
 * - `envelope_select` (3D floating Envelope A..G picker) for Wajib/Lemparan when enabled, OR
 * - directly to the first question with auto-assigned envelopes!
 */
export function advanceFromRoundBumper(state: LccMatchState): LccMatchState {
  if (state.phase === 'tiebreaker_intro') {
    return startActiveQuestionForCurrentRound(state);
  }
  if (state.phase !== 'round_bumper') return state;

  if (state.round === 'wajib' || state.round === 'lemparan') {
    const envelopes =
      state.round === 'wajib'
        ? state.decks.wajibEnvelopes
        : state.decks.lemparanEnvelopes;
    const canPickEnvelopes =
      state.config.enableStageEnvelopePick &&
      state.teams.length >= 2 &&
      envelopes.length >= state.teams.length;

    if (canPickEnvelopes) {
      return {
        ...state,
        phase: 'envelope_select',
        envelopePickerTeamIndex: 0,
        claimedEnvelopeIds: [],
        stageBanner: `✉️ ${state.teams[0]?.name ?? 'Tim 1'}, pilih Amplop Soal 3D!`,
        teams: resetTeamVisualStatuses(
          state.teams,
          state.teams[0]?.id ?? null,
          'ready',
        ),
      };
    }

    // Auto-assign envelopes cleanly in Lobby order
    return autoAssignRemainingEnvelopes(state);
  }

  return startActiveQuestionForCurrentRound(state);
}

/**
 * Lets the currently picking team choose a floating 3D Envelope (`Amplop A..G`).
 * Prevents duplicate claims and automatically launches the round once all teams have picked.
 */
export function selectStageEnvelope(
  state: LccMatchState,
  teamId: string,
  envelopeId: string,
): LccMatchState {
  if (state.phase !== 'envelope_select') return state;
  if (state.round !== 'wajib' && state.round !== 'lemparan') return state;

  const expectedTeam = state.teams[state.envelopePickerTeamIndex];
  if (!expectedTeam || expectedTeam.id !== teamId) return state;

  const envelopes =
    state.round === 'wajib'
      ? state.decks.wajibEnvelopes
      : state.decks.lemparanEnvelopes;
  const targetEnvelope = envelopes.find((e) => e.envelopeId === envelopeId);
  if (!targetEnvelope || state.claimedEnvelopeIds.includes(envelopeId)) {
    return state;
  }

  const nextTeams = state.teams.map((t) => {
    if (t.id !== teamId) return t;
    return state.round === 'wajib'
      ? {...t, assignedWajibEnvelopeId: envelopeId}
      : {...t, assignedLemparanEnvelopeId: envelopeId};
  });

  const nextClaimed = [...state.claimedEnvelopeIds, envelopeId];
  const nextPickerIndex = state.envelopePickerTeamIndex + 1;

  if (nextPickerIndex >= nextTeams.length) {
    const queue = buildRoundTurnQueue(
      state.round,
      nextTeams,
      envelopes,
      state.config.wajibTurnOrder,
      state.config.playMode,
    );
    const readyState: LccMatchState = {
      ...state,
      teams: nextTeams,
      claimedEnvelopeIds: nextClaimed,
      envelopePickerTeamIndex: nextPickerIndex,
      wajibQueue: state.round === 'wajib' ? queue : state.wajibQueue,
      wajibCursor: state.round === 'wajib' ? 0 : state.wajibCursor,
      lemparanQueue: state.round === 'lemparan' ? queue : state.lemparanQueue,
      lemparanCursor: state.round === 'lemparan' ? 0 : state.lemparanCursor,
    };
    return startActiveQuestionForCurrentRound(readyState);
  }

  const nextPickerTeam = nextTeams[nextPickerIndex];
  return {
    ...state,
    teams: resetTeamVisualStatuses(nextTeams, nextPickerTeam?.id ?? null, 'ready'),
    claimedEnvelopeIds: nextClaimed,
    envelopePickerTeamIndex: nextPickerIndex,
    stageBanner: `✉️ ${expectedTeam.name} memilih ${targetEnvelope.label}! Giliran ${nextPickerTeam?.name ?? ''}.`,
  };
}

/**
 * Automatically assigns all unclaimed envelopes to remaining teams and starts the round immediately.
 */
export function autoAssignRemainingEnvelopes(
  state: LccMatchState,
): LccMatchState {
  if (state.round !== 'wajib' && state.round !== 'lemparan') {
    return startActiveQuestionForCurrentRound(state);
  }
  const envelopes =
    state.round === 'wajib'
      ? state.decks.wajibEnvelopes
      : state.decks.lemparanEnvelopes;

  const claimed = new Set(state.claimedEnvelopeIds);
  const unclaimed = envelopes.filter((e) => !claimed.has(e.envelopeId));
  let unclaimedIdx = 0;

  const nextTeams = state.teams.map((team) => {
    const existing =
      state.round === 'wajib'
        ? team.assignedWajibEnvelopeId
        : team.assignedLemparanEnvelopeId;
    if (existing) return team;
    const assigned = unclaimed[unclaimedIdx++]?.envelopeId ?? envelopes[0]?.envelopeId ?? null;
    if (assigned) claimed.add(assigned);
    return state.round === 'wajib'
      ? {...team, assignedWajibEnvelopeId: assigned}
      : {...team, assignedLemparanEnvelopeId: assigned};
  });

  const queue = buildRoundTurnQueue(
    state.round,
    nextTeams,
    envelopes,
    state.config.wajibTurnOrder,
    state.config.playMode,
  );

  const readyState: LccMatchState = {
    ...state,
    teams: nextTeams,
    claimedEnvelopeIds: Array.from(claimed),
    envelopePickerTeamIndex: nextTeams.length,
    wajibQueue: state.round === 'wajib' ? queue : state.wajibQueue,
    wajibCursor: state.round === 'wajib' ? 0 : state.wajibCursor,
    lemparanQueue: state.round === 'lemparan' ? queue : state.lemparanQueue,
    lemparanCursor: state.round === 'lemparan' ? 0 : state.lemparanCursor,
  };

  return startActiveQuestionForCurrentRound(readyState);
}

/**
 * `[🔔 MC Buka Bel]` — Opens the buzzer for all eligible non-locked-out teams.
 */
export function openBuzzerByMc(state: LccMatchState): LccMatchState {
  if (state.phase !== 'question_active' || !state.activeQuestion) return state;
  const aq = state.activeQuestion;
  if (aq.answeringTeamId !== null) return state;

  return {
    ...state,
    stageBanner: '🔔 BEL TERBUKA! Tekan Bel Tercepat!',
    teams: state.teams.map((t) => ({
      ...t,
      status:
        aq.eligibleTeamIds.includes(t.id) && !aq.lockedOutTeamIds.includes(t.id)
          ? 'ready'
          : aq.lockedOutTeamIds.includes(t.id)
            ? 'locked_out'
            : 'idle',
    })),
    activeQuestion: {
      ...aq,
      buzzerOpen: true,
    },
  };
}

/**
 * Locks the stage buzzer for the fastest eligible team (`e.timeStamp`).
 * Strictly blocks teams already in `lockedOutTeamIds` or ineligible teams.
 */
export function triggerTeamBuzz(
  state: LccMatchState,
  teamId: string,
  timestampMs = Date.now(),
): LccMatchState {
  if (state.phase !== 'question_active' || !state.activeQuestion) return state;
  const aq = state.activeQuestion;
  if (!aq.buzzerOpen || aq.answeringTeamId !== null) return state;
  if (!aq.eligibleTeamIds.includes(teamId)) return state;
  if (aq.lockedOutTeamIds.includes(teamId)) return state;

  const team = state.teams.find((t) => t.id === teamId);
  if (!team) return state;

  return {
    ...state,
    stageBanner: `🔔 ${team.name} (${team.symbol}) MENEKAN BEL TERCEPAT!`,
    teams: state.teams.map((t) => ({
      ...t,
      status:
        t.id === teamId
          ? 'buzzed'
          : aq.lockedOutTeamIds.includes(t.id)
            ? 'locked_out'
            : 'idle',
    })),
    activeQuestion: {
      ...aq,
      buzzerOpen: false,
      answeringTeamId: teamId,
      buzzTimestampMs: timestampMs,
    },
  };
}

/**
 * `[↺ Reset Bel Teknis]` — Committee/MC safety valve: cancels accidental buzzer press
 * before the question was finished being read, with ZERO penalty and ZERO lockout!
 */
export function resetTechnicalBuzzer(state: LccMatchState): LccMatchState {
  if (state.phase !== 'question_active' || !state.activeQuestion) return state;
  const aq = state.activeQuestion;
  // Works whenever a buzzer round/open-lemparan currently has a locked team
  const isBuzzerFlow =
    aq.round === 'rebutan' ||
    aq.round === 'tiebreaker' ||
    (aq.round === 'lemparan' &&
      aq.isPassedQuestion &&
      state.config.lemparanRule === 'open_rebutan');

  if (!isBuzzerFlow) return state;

  const reopenImmediately = state.config.buzzerOpenMode === 'auto_500ms';
  return {
    ...state,
    stageBanner: '↺ Bel Direset Panitia (Bebas Penalti) — Siap Ulang!',
    teams: state.teams.map((t) => ({
      ...t,
      status: aq.lockedOutTeamIds.includes(t.id)
        ? 'locked_out'
        : aq.eligibleTeamIds.includes(t.id) && reopenImmediately
          ? 'ready'
          : 'idle',
    })),
    activeQuestion: {
      ...aq,
      answeringTeamId: null,
      buzzTimestampMs: null,
      buzzerOpen: reopenImmediately,
      technicalResetCount: aq.technicalResetCount + 1,
    },
  };
}

/**
 * Projector-safe Jury Oral Mode helper: reveals or hides answer key on stage.
 */
export function toggleQuestionKeyReveal(
  state: LccMatchState,
  revealed?: boolean,
): LccMatchState {
  if (!state.activeQuestion) return state;
  return {
    ...state,
    activeQuestion: {
      ...state.activeQuestion,
      keyRevealed: revealed ?? !state.activeQuestion.keyRevealed,
    },
  };
}

function getNextClockwiseTeamId(
  teams: readonly LccTeamState[],
  currentTeamId: string,
  excludedIds: readonly string[],
): string | null {
  const idx = teams.findIndex((t) => t.id === currentTeamId);
  if (idx < 0 || teams.length <= 1) return null;
  for (let offset = 1; offset < teams.length; offset++) {
    const candidate = teams[(idx + offset) % teams.length];
    if (candidate && !excludedIds.includes(candidate.id)) {
      return candidate.id;
    }
  }
  return null;
}

function getMaxLemparanPasses(
  rule: LemparanRule,
  teamCount: number,
): number {
  if (teamCount <= 1) return 0;
  switch (rule) {
    case 'sequential_1':
      return 1;
    case 'sequential_2':
      return Math.min(2, teamCount - 1);
    case 'sequential_all':
      return teamCount - 1;
    case 'open_rebutan':
      return teamCount - 1;
  }
}

/**
 * Submits the active team's answer outcome (from Screen Click validator or Jury Oral buttons).
 * Handles all 4 rounds cleanly: Wajib, Lemparan (sequential & open), Rebutan (penalty + lockout),
 * and Tie-Breaker (Sudden Death instant victory).
 */
export function submitActiveAnswer(
  state: LccMatchState,
  input: {isCorrect: boolean; isTimeout?: boolean},
): LccMatchState {
  if (state.phase !== 'question_active' || !state.activeQuestion) return state;
  const aq = state.activeQuestion;
  const answeringId = aq.answeringTeamId;
  if (!answeringId) return state;

  const team = state.teams.find((t) => t.id === answeringId);
  if (!team) return state;

  const isTimeout = Boolean(input.isTimeout);
  const summary = formatLccCorrectAnswerSummary(aq.question);
  const explanation = aq.question.pembahasan || 'Pembahasan soal selesai ditampilkan.';

  // 1. CORRECT ANSWER (applies uniformly across all 4 rounds!)
  if (input.isCorrect) {
    const reward = aq.currentRewardPoints;
    const isFirstTryForQuestion = aq.lockedOutTeamIds.length === 0 && !aq.isPassedQuestion;
    const updatedTeams = state.teams.map((t) => {
      if (t.id !== answeringId) {
        return {...t, status: 'idle' as TeamVisualStatus};
      }
      return {
        ...t,
        score: t.score + reward,
        wajibScore: aq.round === 'wajib' ? t.wajibScore + reward : t.wajibScore,
        lemparanScore:
          aq.round === 'lemparan' ? t.lemparanScore + reward : t.lemparanScore,
        rebutanScore:
          aq.round === 'rebutan' ? t.rebutanScore + reward : t.rebutanScore,
        tiebreakerScore:
          aq.round === 'tiebreaker'
            ? t.tiebreakerScore + reward
            : t.tiebreakerScore,
        correctCount: t.correctCount + 1,
        firstTryCorrect: isFirstTryForQuestion
          ? t.firstTryCorrect + 1
          : t.firstTryCorrect,
        firstTryTotal: isFirstTryForQuestion ? t.firstTryTotal + 1 : t.firstTryTotal,
        status: 'correct' as TeamVisualStatus,
      };
    });

    // Sudden Death instant victory!
    if (aq.round === 'tiebreaker') {
      const wonState: LccMatchState = {
        ...state,
        teams: updatedTeams,
        totalQuestionsAnswered: state.totalQuestionsAnswered + 1,
        totalQuestionsCycled: state.totalQuestionsCycled + 1,
        phase: 'question_feedback',
        stageBanner: `🏆 ${team.name} MEMENANGKAN SUDDEN DEATH (+${reward})!`,
        lastFeedback: {
          round: 'tiebreaker',
          question: aq.question,
          teamId: team.id,
          teamName: team.name,
          outcome: 'correct',
          pointsDelta: reward,
          headline: `🏆 Tepat Sekali! ${team.name} Juara Sudden Death!`,
          subtext: `+${reward} poin penentuan — langsung mengamankan Juara 1!`,
          explanation,
          correctAnswerSummary: summary,
        },
        activeQuestion: {...aq, keyRevealed: true},
      };
      return wonState;
    }

    return {
      ...state,
      teams: updatedTeams,
      totalQuestionsAnswered: state.totalQuestionsAnswered + 1,
      totalQuestionsCycled: state.totalQuestionsCycled + 1,
      phase: 'question_feedback',
      stageBanner: `✨ TEPAT! ${team.name} meraih +${reward} poin!`,
      lastFeedback: {
        round: aq.round,
        question: aq.question,
        teamId: team.id,
        teamName: team.name,
        outcome: 'correct',
        pointsDelta: reward,
        headline: `Tepat Sekali! +${reward} untuk ${team.name}`,
        subtext: aq.isPassedQuestion
          ? 'Berhasil mencuri poin dari soal lemparan!'
          : 'Jawaban mantap dan akurat!',
        explanation,
        correctAnswerSummary: summary,
      },
      activeQuestion: {...aq, keyRevealed: true},
    };
  }

  // 2. WRONG / TIMEOUT IN BABAK WAJIB (0 penalty, never passed)
  if (aq.round === 'wajib') {
    const updatedTeams = state.teams.map((t) => {
      if (t.id !== answeringId) return t;
      return {
        ...t,
        wrongCount: t.wrongCount + 1,
        timeoutCount: isTimeout ? t.timeoutCount + 1 : t.timeoutCount,
        firstTryTotal: t.firstTryTotal + 1,
        status: 'wrong' as TeamVisualStatus,
      };
    });

    return {
      ...state,
      teams: updatedTeams,
      totalQuestionsAnswered: state.totalQuestionsAnswered + 1,
      totalQuestionsCycled: state.totalQuestionsCycled + 1,
      phase: 'question_feedback',
      stageBanner: isTimeout
        ? `⏱️ Waktu Habis — Tetap Semangat ${team.name}!`
        : `Kurang Tepat — Tetap Semangat ${team.name}!`,
      lastFeedback: {
        round: 'wajib',
        question: aq.question,
        teamId: team.id,
        teamName: team.name,
        outcome: isTimeout ? 'timeout' : 'wrong',
        pointsDelta: 0,
        headline: isTimeout
          ? `Waktu Habis untuk ${team.name}`
          : `Belum Tepat — Semangat ${team.name}!`,
        subtext: 'Babak Wajib tidak mengurangi skor. Mari lihat pembahasannya!',
        explanation,
        correctAnswerSummary: summary,
      },
      activeQuestion: {...aq, keyRevealed: true},
    };
  }

  // 3. WRONG / TIMEOUT IN BABAK LEMPARAN (Pass clockwise OR open buzzer!)
  if (aq.round === 'lemparan') {
    const nextLocked = Array.from(new Set([...aq.lockedOutTeamIds, answeringId]));
    const maxPasses = getMaxLemparanPasses(
      state.config.lemparanRule,
      state.teams.length,
    );
    const isFirstMiss = !aq.isPassedQuestion;

    const updatedTeams = state.teams.map((t) => {
      if (t.id !== answeringId) return t;
      return {
        ...t,
        wrongCount: t.wrongCount + 1,
        timeoutCount: isTimeout ? t.timeoutCount + 1 : t.timeoutCount,
        firstTryTotal: isFirstMiss ? t.firstTryTotal + 1 : t.firstTryTotal,
        status: 'locked_out' as TeamVisualStatus,
      };
    });

    const remainingEligible = aq.eligibleTeamIds.filter(
      (id) => !nextLocked.includes(id),
    );
    const nextPassCount = aq.passCount + 1;

    // Can we still pass this question?
    if (remainingEligible.length > 0 && nextPassCount <= maxPasses) {
      if (state.config.lemparanRule === 'open_rebutan') {
        const reopenNow = state.config.buzzerOpenMode === 'auto_500ms';
        return {
          ...state,
          teams: updatedTeams.map((t) => ({
            ...t,
            status: nextLocked.includes(t.id)
              ? 'locked_out'
              : reopenNow
                ? 'ready'
                : 'idle',
          })),
          stageBanner: `🔁 SOAL DILEMPAR TERBUKA! (+${state.config.lemparanPoints} poin)`,
          activeQuestion: {
            ...aq,
            answeringTeamId: null,
            lockedOutTeamIds: nextLocked,
            buzzerOpen: reopenNow,
            buzzTimestampMs: null,
            isPassedQuestion: true,
            passCount: nextPassCount,
            currentRewardPoints: state.config.lemparanPoints,
          },
        };
      }

      // Sequential clockwise pass
      const nextTeamId = getNextClockwiseTeamId(
        updatedTeams,
        answeringId,
        nextLocked,
      );
      if (nextTeamId) {
        const nextTeam = updatedTeams.find((t) => t.id === nextTeamId);
        return {
          ...state,
          teams: updatedTeams.map((t) => ({
            ...t,
            status:
              t.id === nextTeamId
                ? 'answering'
                : nextLocked.includes(t.id)
                  ? 'locked_out'
                  : 'idle',
          })),
          stageBanner: `🔁 SOAL DILEMPAR ke ${nextTeam?.name ?? 'Tim Berikutnya'} (+${state.config.lemparanPoints} poin)!`,
          activeQuestion: {
            ...aq,
            answeringTeamId: nextTeamId,
            lockedOutTeamIds: nextLocked,
            buzzerOpen: false,
            buzzTimestampMs: null,
            isPassedQuestion: true,
            passCount: nextPassCount,
            currentRewardPoints: state.config.lemparanPoints,
          },
        };
      }
    }

    // No passes left -> reveal explanation cleanly
    return {
      ...state,
      teams: updatedTeams,
      totalQuestionsAnswered: state.totalQuestionsAnswered + 1,
      totalQuestionsCycled: state.totalQuestionsCycled + 1,
      phase: 'question_feedback',
      stageBanner: 'Kesempatan lemparan selesai — mari simak kunci & pembahasan!',
      lastFeedback: {
        round: 'lemparan',
        question: aq.question,
        teamId: team.id,
        teamName: team.name,
        outcome: aq.isPassedQuestion ? 'all_locked_out' : isTimeout ? 'timeout' : 'wrong',
        pointsDelta: 0,
        headline: 'Belum Ada yang Berhasil Menjawab Lemparan',
        subtext: 'Tetap semangat! Mari kita pelajari jawaban yang tepat bersama.',
        explanation,
        correctAnswerSummary: summary,
      },
      activeQuestion: {...aq, lockedOutTeamIds: nextLocked, keyRevealed: true},
    };
  }

  // 4. WRONG / TIMEOUT IN BABAK REBUTAN & TIE-BREAKER (Penalty + Lockout!)
  const penaltyDelta =
    aq.round === 'rebutan' ? state.config.rebutanPenalty : 0;
  const penaltyAbs = Math.abs(penaltyDelta);
  const nextLocked = Array.from(new Set([...aq.lockedOutTeamIds, answeringId]));
  const isFirstTry = aq.lockedOutTeamIds.length === 0;

  const updatedTeams = state.teams.map((t) => {
    if (t.id !== answeringId) return t;
    const nextScore = clampScore(
      t.score + penaltyDelta,
      state.config.allowNegativeScore,
    );
    const appliedDelta = nextScore - t.score;
    return {
      ...t,
      score: nextScore,
      rebutanScore:
        aq.round === 'rebutan' ? t.rebutanScore + appliedDelta : t.rebutanScore,
      wrongCount: t.wrongCount + 1,
      timeoutCount: isTimeout ? t.timeoutCount + 1 : t.timeoutCount,
      penaltyPoints: t.penaltyPoints + Math.abs(appliedDelta),
      firstTryTotal: isFirstTry ? t.firstTryTotal + 1 : t.firstTryTotal,
      status: 'locked_out' as TeamVisualStatus,
    };
  });

  const remainingEligible = aq.eligibleTeamIds.filter(
    (id) => !nextLocked.includes(id),
  );

  // If other teams are still eligible to buzz -> reopen stage for them!
  if (remainingEligible.length > 0) {
    const reopenNow = state.config.buzzerOpenMode === 'auto_500ms';
    const penaltyLabel = penaltyDelta < 0 ? ` (${penaltyDelta})` : '';
    return {
      ...state,
      teams: updatedTeams.map((t) => ({
        ...t,
        status: nextLocked.includes(t.id)
          ? 'locked_out'
          : remainingEligible.includes(t.id) && reopenNow
            ? 'ready'
            : 'idle',
      })),
      stageBanner: `Kurang Tepat${penaltyLabel} — Kesempatan Tim Lain!`,
      activeQuestion: {
        ...aq,
        answeringTeamId: null,
        lockedOutTeamIds: nextLocked,
        buzzerOpen: reopenNow,
        buzzTimestampMs: null,
      },
    };
  }

  // All eligible teams locked out (or Solo missed) -> reveal answer & explanation!
  const penaltyText =
    penaltyAbs > 0 ? ` (${penaltyDelta} poin penalti)` : ' (tanpa penalti)';
  return {
    ...state,
    teams: updatedTeams,
    totalQuestionsAnswered: state.totalQuestionsAnswered + 1,
    totalQuestionsCycled: state.totalQuestionsCycled + 1,
    phase: 'question_feedback',
    stageBanner:
      state.teams.length === 1
        ? `Kurang Tepat${penaltyText} — Yuk Lihat Pembahasan!`
        : 'Semua tim sudah mencoba — mari buka kunci & pembahasan!',
    lastFeedback: {
      round: aq.round,
      question: aq.question,
      teamId: team.id,
      teamName: team.name,
      outcome: state.teams.length === 1 ? (isTimeout ? 'timeout' : 'wrong') : 'all_locked_out',
      pointsDelta: penaltyDelta,
      headline:
        state.teams.length === 1
          ? `Belum Tepat${penaltyText}`
          : 'Kesempatan Semua Tim Selesai',
      subtext: 'Tetap sportif! Simak kunci jawaban sebelum lanjut ke soal berikutnya.',
      explanation,
      correctAnswerSummary: summary,
    },
    activeQuestion: {...aq, lockedOutTeamIds: nextLocked, keyRevealed: true},
  };
}

/**
 * `[🔧 Koreksi Skor Juri]` — Allows official Jury/MC to adjust any team's score cleanly
 * with full audit trail inside the Pause menu or live stage.
 */
export function applyJuryScoreCorrection(
  state: LccMatchState,
  input: {teamId: string; delta: number; reason?: string; timestampMs?: number},
): LccMatchState {
  if (!Number.isFinite(input.delta) || input.delta === 0) return state;
  const target = state.teams.find((t) => t.id === input.teamId);
  if (!target) return state;

  const roundedDelta = Math.round(input.delta);
  const nextTeams = state.teams.map((t) => {
    if (t.id !== input.teamId) return t;
    const nextScore = clampScore(
      t.score + roundedDelta,
      state.config.allowNegativeScore,
    );
    const applied = nextScore - t.score;
    return {
      ...t,
      score: nextScore,
      juryAdjustment: t.juryAdjustment + applied,
    };
  });

  const logEntry: JuryCorrectionLogEntry = {
    id: `jury_${state.juryLogs.length + 1}_${input.timestampMs ?? Date.now()}`,
    teamId: target.id,
    teamName: target.name,
    delta: roundedDelta,
    reason: input.reason?.trim() || 'Penyesuaian skor resmi Dewan Juri',
    round: state.round,
    timestampMs: input.timestampMs ?? Date.now(),
  };

  return {
    ...state,
    teams: nextTeams,
    juryLogs: [logEntry, ...state.juryLogs],
    stageBanner: `🔧 Koreksi Juri: ${target.name} (${roundedDelta > 0 ? `+${roundedDelta}` : roundedDelta} poin)`,
  };
}

/**
 * Applies fast parallel Wajib outcome for Bot teams during `fast_bot_wajib` sweep
 * (`~1.8s` per bot so students in `vs_bot` never sit idle waiting through bot Wajib turns).
 */
export function applyFastBotWajibOutcome(
  state: LccMatchState,
  outcome: {teamId: string; correctCount: number; totalQuestions: number},
): LccMatchState {
  if (state.phase !== 'fast_bot_wajib') return state;
  const safeTotal = Math.max(0, Math.floor(outcome.totalQuestions));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Math.floor(outcome.correctCount)));
  const pointsEarned = safeCorrect * 100;
  const wrongCount = safeTotal - safeCorrect;

  const nextTeams = state.teams.map((t) => {
    if (t.id !== outcome.teamId) return t;
    return {
      ...t,
      score: t.score + pointsEarned,
      wajibScore: t.wajibScore + pointsEarned,
      correctCount: t.correctCount + safeCorrect,
      wrongCount: t.wrongCount + wrongCount,
      firstTryCorrect: t.firstTryCorrect + safeCorrect,
      firstTryTotal: t.firstTryTotal + safeTotal,
      status: (safeCorrect > 0 ? 'correct' : 'idle') as TeamVisualStatus,
    };
  });

  const nextSteps = state.fastBotWajibSteps.map((step) =>
    step.teamId === outcome.teamId
      ? {
          ...step,
          correctCount: safeCorrect,
          totalQuestions: safeTotal,
          pointsEarned,
          completed: true,
        }
      : step,
  );

  const botName = nextTeams.find((t) => t.id === outcome.teamId)?.name ?? 'Tim Bot';
  const nextState: LccMatchState = {
    ...state,
    teams: nextTeams,
    fastBotWajibSteps: nextSteps,
    totalQuestionsAnswered: state.totalQuestionsAnswered + safeTotal,
    totalQuestionsCycled: state.totalQuestionsCycled + safeTotal,
    stageBanner: `⚡ ${botName} menyelesaikan Wajib: ${safeCorrect}/${safeTotal} benar (+${pointsEarned})`,
  };

  if (nextSteps.every((s) => s.completed)) {
    return transitionToNextRound(nextState, 'lemparan');
  }

  return nextState;
}

/**
 * Advances from `question_feedback` to the next question, next round, Tie-Breaker, or Podium.
 */
export function advanceAfterFeedback(state: LccMatchState): LccMatchState {
  if (state.phase !== 'question_feedback') return state;

  if (state.round === 'tiebreaker') {
    if (state.lastFeedback?.outcome === 'correct') {
      return finishMatchState(state);
    }
    return startActiveQuestionForCurrentRound({
      ...state,
      tiebreakerCursor: state.tiebreakerCursor + 1,
    });
  }

  if (state.round === 'wajib') {
    return startActiveQuestionForCurrentRound({
      ...state,
      wajibCursor: state.wajibCursor + 1,
    });
  }

  if (state.round === 'lemparan') {
    return startActiveQuestionForCurrentRound({
      ...state,
      lemparanCursor: state.lemparanCursor + 1,
    });
  }

  // Rebutan
  return startActiveQuestionForCurrentRound({
    ...state,
    rebutanCursor: state.rebutanCursor + 1,
  });
}

/**
 * Deterministic standings ranking (Score desc -> Rebutan desc -> Correct desc -> Slot asc).
 */
export function getRankedTeams(state: LccMatchState): LccTeamState[] {
  return [...state.teams].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.rebutanScore !== a.rebutanScore) return b.rebutanScore - a.rebutanScore;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return a.slotIndex - b.slotIndex;
  });
}

/**
 * Computes celebration stars (`1..3`):
 * - Official classroom stage (`local_teams`): always awards 3 Pride Stars for all participating teams!
 * - `solo` / `vs_bot` / `online_match`: based on local player's `firstTryAccuracy`
 *   (`>= 80%` -> 3★, `50–79%` -> 2★, `< 50%` -> 1★).
 */
export function computeLccStars(state: LccMatchState): 1 | 2 | 3 {
  if (state.config.playMode === 'local_teams') {
    return 3;
  }
  const localTeam =
    state.teams.find((t) => t.isLocalPlayer) ?? state.teams[0] ?? null;
  if (!localTeam || localTeam.firstTryTotal <= 0) {
    return 1;
  }
  const accuracy = localTeam.firstTryCorrect / localTeam.firstTryTotal;
  if (accuracy >= 0.8) return 3;
  if (accuracy >= 0.5) return 2;
  return 1;
}

export interface LccSessionScoreSummary {
  /** Official backward-compatible IndexedDB `SessionScoreRecord` payload */
  record: Omit<SessionScoreRecord, 'id' | 'completed_at' | 'synced'>;
  /** Sanitized non-negative top/player score (`Math.max(0, score)`) */
  sanitizedScore: number;
  stars: 1 | 2 | 3;
  totalPenaltyPoints: number;
}

/**
 * Builds the official backward-compatible `saveSessionScore` payload while guaranteeing
 * that negative Rebutan board scores are ALWAYS sanitized via `Math.max(0, score)`.
 */
export function buildLccSessionScorePayload(
  state: LccMatchState,
  meta: {
    packageId: string;
    grade: string;
    phase: EducationPhase;
    subject: string;
    nowMs?: number;
  },
): LccSessionScoreSummary {
  const ranked = getRankedTeams(state);
  const topTeam = ranked[0];
  const runnerUp = ranked[1];
  const localPlayer = state.teams.find((t) => t.isLocalPlayer);

  const rawFocusScore =
    state.config.playMode === 'local_teams'
      ? (topTeam?.score ?? 0)
      : (localPlayer?.score ?? topTeam?.score ?? 0);
  const sanitizedScore = Math.max(0, rawFocusScore);
  const stars = computeLccStars(state);

  const totalCorrect = state.teams.reduce((s, t) => s + t.correctCount, 0);
  const totalWrong = state.teams.reduce((s, t) => s + t.wrongCount, 0);
  const totalTimeout = state.teams.reduce((s, t) => s + t.timeoutCount, 0);
  const totalPenaltyPoints = state.teams.reduce((s, t) => s + t.penaltyPoints, 0);

  let winner: SessionWinnerSide = 'left';
  if (state.teams.length >= 2) {
    if (
      state.config.playMode === 'vs_bot' ||
      state.config.playMode === 'online_match'
    ) {
      const p1 = state.teams[0];
      const topOther = Math.max(...state.teams.slice(1).map((t) => t.score));
      winner =
        p1.score > topOther ? 'left' : p1.score < topOther ? 'right' : 'draw';
    } else if (topTeam && runnerUp && topTeam.score === runnerUp.score) {
      winner = 'draw';
    } else {
      winner = 'left';
    }
  }

  const endMs = state.finishedAtMs ?? meta.nowMs ?? Date.now();
  const durationSeconds = Math.max(1, Math.round((endMs - state.startedAtMs) / 1000));

  const teamNames: [string, string] = [
    topTeam?.name ?? 'Tim 1',
    runnerUp?.name ?? (state.config.playMode === 'solo' ? 'Target Podium' : 'Tim 2'),
  ];

  return {
    record: {
      game_id: LCC_GAME_ID,
      package_id: meta.packageId,
      grade: meta.grade,
      phase: meta.phase,
      subject: meta.subject,
      team_names: teamNames,
      team_size: state.teams.length,
      target_steps: state.decks.totalQuestionsPrepared,
      turn_mode: `lcc_${state.config.playMode}_${state.config.scaleId}_m${state.config.membersPerTeam}`,
      correct_count: totalCorrect,
      incorrect_count: totalWrong,
      timeout_count: totalTimeout,
      final_position: sanitizedScore,
      winner,
      duration: durationSeconds,
    },
    sanitizedScore,
    stars,
    totalPenaltyPoints,
  };
}
