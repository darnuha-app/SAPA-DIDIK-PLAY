import type {ChildSafeReactionId, OnlineMatchState} from '../../sdk';
import {KART_IDS, TEAM_COLOR_IDS} from './constants';
import type {OnlineRacerSeed} from './engine';
import type {GrandPrixConfig, GrandPrixQuestion} from './types';

export interface OnlinePlayerStatSnapshot {
  readonly correctCount: number;
  readonly incorrectCount: number;
  readonly score: number;
}

export interface DetectedOpponentMove {
  readonly roundIndex: number;
  readonly playerId: string;
  readonly isCorrect: boolean;
  readonly estimatedReactionMs: number;
}

export interface DetectedOnlineReaction {
  readonly playerId: string;
  readonly reactionId: ChildSafeReactionId;
  readonly reactedAt: number;
}

/**
 * Maps official SDK `OnlineMatchState.players` into deterministic Grand Prix racer seeds,
 * keeping `opponentKind` strictly honest (`'bot'` vs `'human'`).
 */
export function mapOnlineParticipantsToSeeds(
  onlineState: OnlineMatchState,
  config: GrandPrixConfig,
): readonly OnlineRacerSeed[] {
  const ordered = [...onlineState.players].sort((a, b) => {
    if (a.playerId === onlineState.localPlayerId) return -1;
    if (b.playerId === onlineState.localPlayerId) return 1;
    return a.playerId.localeCompare(b.playerId);
  });

  const usedColors = new Set([config.teamColorId]);
  const usedKarts = new Set([config.kartId]);

  const pickAltColor = (idx: number) => {
    for (const c of TEAM_COLOR_IDS) {
      if (!usedColors.has(c)) {
        usedColors.add(c);
        return c;
      }
    }
    return TEAM_COLOR_IDS[idx % TEAM_COLOR_IDS.length];
  };

  const pickAltKart = (idx: number) => {
    for (const k of KART_IDS) {
      if (!usedKarts.has(k)) {
        usedKarts.add(k);
        return k;
      }
    }
    return KART_IDS[idx % KART_IDS.length];
  };

  return ordered.map((player, idx) => {
    const isLocal = player.playerId === onlineState.localPlayerId;
    return {
      id: player.playerId,
      name: player.displayName,
      isLocalPlayer: isLocal,
      opponentKind: isLocal ? 'self' : player.isBot ? 'bot' : 'human',
      kartId: isLocal ? config.kartId : pickAltKart(idx),
      colorId: isLocal ? config.teamColorId : pickAltColor(idx),
    };
  });
}

/**
 * Aligns Guest & Host question decks identically using the Host's broadcast `questionIds`.
 * Falls back gracefully to the local pool if any ID is missing.
 */
export function orderQuestionsByOnlineIds(
  sourceQuestions: readonly GrandPrixQuestion[],
  questionIds: readonly string[],
  totalRounds: number,
): readonly GrandPrixQuestion[] {
  if (sourceQuestions.length === 0) return [];
  if (questionIds.length === 0) return sourceQuestions;

  const byId = new Map<string, GrandPrixQuestion>();
  for (const q of sourceQuestions) {
    byId.set(q.id, q);
  }

  const ordered: GrandPrixQuestion[] = [];
  const targetLen = Math.max(1, totalRounds || questionIds.length);
  for (let i = 0; i < targetLen; i += 1) {
    const id = questionIds[i];
    const found = id ? byId.get(id) : undefined;
    ordered.push(found ?? sourceQuestions[i % sourceQuestions.length]);
  }
  return ordered;
}

/**
 * Checks whether all connected participants have submitted an answer for `roundIndex`.
 */
export function haveAllOnlinePlayersAnsweredRound(
  onlineState: OnlineMatchState,
  roundIndex: number,
): boolean {
  const activePlayers = onlineState.players.filter((p) => p.connected || p.isBot);
  if (activePlayers.length < 2) return false;
  return activePlayers.every((player) =>
    onlineState.answeredRoundKeys.includes(`${roundIndex}:${player.playerId}`),
  );
}

/**
 * Estimates opponent Nitro reaction time cleanly from the synchronized points delta
 * so the opponent kart accelerates with matching Super Nitro / Turbo / Cruise energy.
 */
export function estimateReactionMsFromPointsDelta(
  isCorrect: boolean,
  pointsDelta: number,
): number {
  if (!isCorrect) return 12000;
  if (pointsDelta >= 145) return 2200; // Super Nitro tier
  if (pointsDelta >= 115) return 5200; // Turbo tier
  return 8500; // Cruise tier
}

/**
 * Strictly idempotent diff extractor that finds newly recorded opponent answers
 * from `OnlineMatchState` without ever double-applying the same `roundIndex:playerId`.
 */
export function extractNewOnlineOpponentMoves(params: {
  readonly onlineState: OnlineMatchState;
  readonly appliedRoundKeys: ReadonlySet<string>;
  readonly prevStats: ReadonlyMap<string, OnlinePlayerStatSnapshot>;
}): {
  readonly moves: readonly DetectedOpponentMove[];
  readonly nextAppliedKeys: Set<string>;
  readonly nextStats: Map<string, OnlinePlayerStatSnapshot>;
} {
  const {onlineState, appliedRoundKeys, prevStats} = params;
  const nextAppliedKeys = new Set(appliedRoundKeys);
  const nextStats = new Map(prevStats);
  const moves: DetectedOpponentMove[] = [];

  for (const player of onlineState.players) {
    const prev = prevStats.get(player.playerId) ?? {
      correctCount: 0,
      incorrectCount: 0,
      score: 0,
    };

    if (player.playerId !== onlineState.localPlayerId) {
      const playerRoundKeys = onlineState.answeredRoundKeys.filter((key) =>
        key.endsWith(`:${player.playerId}`),
      );

      const deltaCorrect = Math.max(0, player.correctCount - prev.correctCount);
      const deltaScore = Math.max(0, player.score - prev.score);

      for (const key of playerRoundKeys) {
        if (nextAppliedKeys.has(key)) continue;
        nextAppliedKeys.add(key);

        const roundIndex = Number(key.split(':')[0]);
        if (!Number.isFinite(roundIndex)) continue;

        const isCorrect = deltaCorrect > 0;
        const estimatedReactionMs = estimateReactionMsFromPointsDelta(
          isCorrect,
          deltaScore,
        );

        moves.push({
          roundIndex,
          playerId: player.playerId,
          isCorrect,
          estimatedReactionMs,
        });
      }
    }

    nextStats.set(player.playerId, {
      correctCount: player.correctCount,
      incorrectCount: player.incorrectCount,
      score: player.score,
    });
  }

  return {moves, nextAppliedKeys, nextStats};
}

/**
 * Detects newly sent child-safe preset reactions from any player in `OnlineMatchState`.
 */
export function extractNewOnlineReactions(params: {
  readonly onlineState: OnlineMatchState;
  readonly prevReactionTimestamps: ReadonlyMap<string, number>;
}): {
  readonly reactions: readonly DetectedOnlineReaction[];
  readonly nextTimestamps: Map<string, number>;
} {
  const nextTimestamps = new Map(params.prevReactionTimestamps);
  const reactions: DetectedOnlineReaction[] = [];

  for (const player of params.onlineState.players) {
    if (!player.lastReactionId || !player.lastReactionAt) continue;
    const prevAt = params.prevReactionTimestamps.get(player.playerId) ?? 0;
    if (player.lastReactionAt > prevAt) {
      nextTimestamps.set(player.playerId, player.lastReactionAt);
      reactions.push({
        playerId: player.playerId,
        reactionId: player.lastReactionId,
        reactedAt: player.lastReactionAt,
      });
    }
  }

  return {reactions, nextTimestamps};
}
