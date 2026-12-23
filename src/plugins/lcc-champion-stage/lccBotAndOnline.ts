import {
  BOT_PROFILES,
  createSeededRng,
  estimateQuestionReadingMs,
  generateBotDecision,
  type BotDecision,
  type BotDifficulty,
  type UniversalQuestionItem,
} from '../../sdk';
import type {LccMatchState} from './engine';

export interface BotRebutanDelayInput {
  difficulty: BotDifficulty;
  question: UniversalQuestionItem;
  seed: string;
  /** Optional cap so bots buzz before round timeout */
  maxWindowMs?: number;
}

/**
 * Computes a realistic, fair, difficulty-calibrated reaction delay (ms)
 * before a Bot AI team presses the buzzer in Babak Rebutan or Open Lemparan.
 * - `easy`: slow & encouraging (~3.2s – 6.2s)
 * - `medium`: balanced (~2.0s – 4.3s)
 * - `hard`: crisp competitive race (~1.2s – 2.8s)
 */
export function computeBotRebutanBuzzDelayMs(
  input: BotRebutanDelayInput,
): number {
  const rng = createSeededRng(input.seed);
  const profile = BOT_PROFILES[input.difficulty];
  const readingMs = estimateQuestionReadingMs({
    prompt: input.question.pertanyaan,
    profile,
    questionType: input.question.tipe,
  });

  const rangeByDifficulty: Record<
    BotDifficulty,
    {min: number; max: number; readFactor: number}
  > = {
    easy: {min: 3100, max: 6200, readFactor: 0.55},
    medium: {min: 1950, max: 4300, readFactor: 0.42},
    hard: {min: 1150, max: 2750, readFactor: 0.28},
  };

  const cfg = rangeByDifficulty[input.difficulty];
  const raw =
    cfg.min +
    readingMs * cfg.readFactor +
    rng() * Math.max(400, cfg.max - cfg.min - 450);

  const cap = input.maxWindowMs ?? 7500;
  return Math.round(Math.max(cfg.min, Math.min(cap, Math.min(cfg.max, raw))));
}

export interface LccBotAnswerInput {
  question: UniversalQuestionItem;
  difficulty: BotDifficulty;
  roundIndex: number;
  humanScore: number;
  botScore: number;
  roundTimeLimitMs: number;
  seed: string;
}

/**
 * Generates an SDK Adaptive Bot decision for any of the 5 official LCC question types
 * (`pilihan_ganda`, `boolean`, `pair`, `sequence`, `group`).
 * Caps thinking time cleanly inside the active podium timer so bots always respond on-air.
 */
export function buildBotDecisionForLccQuestion(
  input: LccBotAnswerInput,
): BotDecision {
  const rng = createSeededRng(input.seed);
  const safeLimitMs = Math.max(2500, input.roundTimeLimitMs - 1400);

  const decision = generateBotDecision(input.question, {
    difficulty: input.difficulty,
    roundIndex: input.roundIndex,
    humanScore: input.humanScore,
    botScore: input.botScore,
    roundTimeLimitMs: safeLimitMs,
    rng,
  });

  // Ensure think duration is brisk & watchable on stage (1.1s .. min(4.2s, safeLimitMs))
  const cappedThinkMs = Math.round(
    Math.max(1100, Math.min(4200, safeLimitMs, decision.thinkDurationMs)),
  );

  return {
    ...decision,
    thinkDurationMs: cappedThinkMs,
    readingMs: Math.min(decision.readingMs, Math.round(cappedThinkMs * 0.45)),
  };
}

/**
 * Deterministic Fast Bot Wajib Sweep score generator calibrated to SDK BOT_PROFILES.
 */
export function computeFastBotWajibCorrectCount(params: {
  difficulty: BotDifficulty;
  totalQuestions: number;
  seed: string;
}): number {
  const {difficulty, totalQuestions, seed} = params;
  if (totalQuestions <= 0) return 0;

  const rng = createSeededRng(seed);
  const baseAcc = BOT_PROFILES[difficulty].baseAccuracy;
  let correct = 0;
  for (let i = 0; i < totalQuestions; i++) {
    if (rng() < baseAcc) {
      correct += 1;
    }
  }
  return correct;
}

export interface OnlineOpponentSyncSnapshot {
  displayName: string;
  score: number;
  correctCount: number;
  wrongCount: number;
}

/**
 * Synchronizes a live human Online Match opponent's score into Podium #2
 * without disturbing local question turn state.
 */
export function syncOnlineOpponentIntoLccState(
  state: LccMatchState,
  opponent: OnlineOpponentSyncSnapshot,
): LccMatchState {
  if (state.config.playMode !== 'online_match' || state.teams.length < 2) {
    return state;
  }

  const sanitizedName = opponent.displayName.trim().slice(0, 16) || 'Tim Lawan';
  const nextTeams = state.teams.map((team, idx) => {
    if (idx !== 1) return team;
    return {
      ...team,
      name: sanitizedName,
      score: Math.max(0, Math.round(opponent.score)),
      correctCount: Math.max(0, Math.round(opponent.correctCount)),
      wrongCount: Math.max(0, Math.round(opponent.wrongCount)),
    };
  });

  return {
    ...state,
    teams: nextTeams,
  };
}
