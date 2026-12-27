import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyBotFallbackToMatch,
  applyOnlineMatchEvent,
  createInitialOnlineMatchState,
  createMatchEventId,
} from '../../sdk';
import {
  createDefaultGrandPrixConfig,
  FALLBACK_GRAND_PRIX_QUESTIONS,
} from './constants';
import {
  extractNewOnlineOpponentMoves,
  extractNewOnlineReactions,
  haveAllOnlinePlayersAnsweredRound,
  mapOnlineParticipantsToSeeds,
  orderQuestionsByOnlineIds,
  type OnlinePlayerStatSnapshot,
} from './onlineSync';

test('mapOnlineParticipantsToSeeds preserves honest bot vs human opponentKind', () => {
  const base = createInitialOnlineMatchState({
    roomCode: 'K7P9QM',
    gameId: 'quiz_kart_grandprix',
    localPlayerId: 'local-1',
    localDisplayName: 'Budi',
    role: 'host',
    status: 'quick_matching',
  });
  const withBot = applyBotFallbackToMatch(base, 'medium');
  const config = createDefaultGrandPrixConfig('B');
  const seeds = mapOnlineParticipantsToSeeds(withBot, config);

  assert.equal(seeds.length, 2);
  assert.equal(seeds[0].isLocalPlayer, true);
  assert.equal(seeds[0].opponentKind, 'self');
  assert.equal(seeds[1].isLocalPlayer, false);
  assert.equal(seeds[1].opponentKind, 'bot');
  assert.notEqual(seeds[0].colorId, seeds[1].colorId);
});

test('orderQuestionsByOnlineIds aligns Guest deck identically to Host broadcast IDs', () => {
  const reversedIds = [
    FALLBACK_GRAND_PRIX_QUESTIONS[4].id,
    FALLBACK_GRAND_PRIX_QUESTIONS[1].id,
    FALLBACK_GRAND_PRIX_QUESTIONS[7].id,
  ];
  const deck = orderQuestionsByOnlineIds(
    FALLBACK_GRAND_PRIX_QUESTIONS,
    reversedIds,
    3,
  );
  assert.equal(deck.length, 3);
  assert.deepEqual(
    deck.map((q) => q.id),
    reversedIds,
  );
});

test('extractNewOnlineOpponentMoves is idempotent and detects all-answered round completion', () => {
  let state = createInitialOnlineMatchState({
    roomCode: 'K7P9QM',
    gameId: 'quiz_kart_grandprix',
    localPlayerId: 'host-1',
    localDisplayName: 'Ani',
    role: 'host',
  });
  state = applyBotFallbackToMatch(state, 'medium');
  const botId = state.players.find((p) => p.isBot)!.playerId;

  state = applyOnlineMatchEvent(state, {
    eventId: createMatchEventId('host-1', 1000),
    senderId: 'host-1',
    sentAt: 1000,
    type: 'match:start',
    seed: 'seed-1',
    packId: 'pack-1',
    questionIds: ['q1', 'q2'],
    totalRounds: 2,
    startedAt: 1000,
  });

  // Bot answers round 0 correctly with Super Nitro points
  state = applyOnlineMatchEvent(state, {
    eventId: createMatchEventId(botId, 2000),
    senderId: botId,
    sentAt: 2000,
    type: 'match:answer',
    roundIndex: 0,
    questionId: 'q1',
    isCorrect: true,
    pointsDelta: 150,
    elapsedMs: 2100,
  });

  assert.equal(haveAllOnlinePlayersAnsweredRound(state, 0), false);

  const firstPass = extractNewOnlineOpponentMoves({
    onlineState: state,
    appliedRoundKeys: new Set(),
    prevStats: new Map<string, OnlinePlayerStatSnapshot>(),
  });
  assert.equal(firstPass.moves.length, 1);
  assert.equal(firstPass.moves[0].playerId, botId);
  assert.equal(firstPass.moves[0].isCorrect, true);
  assert.ok(firstPass.moves[0].estimatedReactionMs <= 3000);

  // Re-running on same state produces 0 duplicate moves (strictly idempotent)
  const secondPass = extractNewOnlineOpponentMoves({
    onlineState: state,
    appliedRoundKeys: firstPass.nextAppliedKeys,
    prevStats: firstPass.nextStats,
  });
  assert.equal(secondPass.moves.length, 0);

  // Now Host answers round 0 -> all connected players have answered
  state = applyOnlineMatchEvent(state, {
    eventId: createMatchEventId('host-1', 2500),
    senderId: 'host-1',
    sentAt: 2500,
    type: 'match:answer',
    roundIndex: 0,
    questionId: 'q1',
    isCorrect: true,
    pointsDelta: 150,
    elapsedMs: 2500,
  });
  assert.equal(haveAllOnlinePlayersAnsweredRound(state, 0), true);
});

test('extractNewOnlineReactions fires only on fresh child-safe reaction timestamps', () => {
  let state = createInitialOnlineMatchState({
    roomCode: 'K7P9QM',
    gameId: 'quiz_kart_grandprix',
    localPlayerId: 'host-1',
    localDisplayName: 'Ani',
    role: 'host',
  });
  state = applyOnlineMatchEvent(state, {
    eventId: createMatchEventId('host-1', 5000),
    senderId: 'host-1',
    sentAt: 5000,
    type: 'match:reaction',
    reactionId: 'semangat',
  });

  const first = extractNewOnlineReactions({
    onlineState: state,
    prevReactionTimestamps: new Map(),
  });
  assert.equal(first.reactions.length, 1);
  assert.equal(first.reactions[0].reactionId, 'semangat');

  const repeat = extractNewOnlineReactions({
    onlineState: state,
    prevReactionTimestamps: first.nextTimestamps,
  });
  assert.equal(repeat.reactions.length, 0);
});
