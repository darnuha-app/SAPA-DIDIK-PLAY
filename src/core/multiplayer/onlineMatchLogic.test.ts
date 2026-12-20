import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHILD_SAFE_REACTIONS,
  SAFE_ROOM_CODE_ALPHABET,
  applyBotFallbackToMatch,
  applyOnlineMatchEvent,
  createInitialOnlineMatchState,
  generateRoomCode,
  isChildSafeReactionId,
  isValidRoomCode,
  normalizeRoomCode,
  reconcilePresencePlayers,
  resolveOnlineMatchWinner,
  selectQuickMatchPair,
  type ChildSafeReactionId,
  type OnlineMatchEvent,
  type OnlinePresenceMember,
} from './onlineMatchLogic';
import {createSeededRng} from '../games/adaptiveBotEngine';

test('room code generator produces valid 6-char unambiguous codes (zero 0/O/1/I)', () => {
  const rng = createSeededRng('room-code-test');
  for (let i = 0; i < 50; i += 1) {
    const code = generateRoomCode(rng);
    assert.equal(code.length, 6);
    assert.equal(isValidRoomCode(code), true);
    assert.equal(/[01OI]/.test(code), false);
    for (const ch of code) {
      assert.ok(SAFE_ROOM_CODE_ALPHABET.includes(ch));
    }
  }

  assert.equal(normalizeRoomCode('ab-23 cd'), 'AB23CD');
  assert.equal(isValidRoomCode('AB-23 CD'), true);
  assert.equal(isValidRoomCode('00OO11'), false);
  assert.equal(isValidRoomCode('ABC'), false);
});

test('strict child-safe reaction whitelist rejects arbitrary chat text and enforces cooldown', () => {
  assert.equal(CHILD_SAFE_REACTIONS.length, 6);
  assert.equal(isChildSafeReactionId('semangat'), true);
  assert.equal(isChildSafeReactionId('halo bebas chat'), false);

  let state = createInitialOnlineMatchState({
    roomCode: 'AB23CD',
    gameId: 'kuis_jutaan',
    localPlayerId: 'p1',
    localDisplayName: 'Rina',
    role: 'host',
  });

  // Valid reaction accepted
  state = applyOnlineMatchEvent(state, {
    eventId: 'ev-r1',
    senderId: 'p1',
    sentAt: 10_000,
    type: 'match:reaction',
    reactionId: 'semangat',
  });
  assert.equal(state.players[0].lastReactionId, 'semangat');

  // Cooldown blocks rapid spam (< 1500ms)
  state = applyOnlineMatchEvent(state, {
    eventId: 'ev-r2',
    senderId: 'p1',
    sentAt: 10_400,
    type: 'match:reaction',
    reactionId: 'keren',
  });
  assert.equal(state.players[0].lastReactionId, 'semangat');

  // After cooldown, valid reaction updates
  state = applyOnlineMatchEvent(state, {
    eventId: 'ev-r3',
    senderId: 'p1',
    sentAt: 12_000,
    type: 'match:reaction',
    reactionId: 'keren',
  });
  assert.equal(state.players[0].lastReactionId, 'keren');

  // Arbitrary free-text injection via unsafe cast is strictly rejected
  state = applyOnlineMatchEvent(state, {
    eventId: 'ev-r4',
    senderId: 'p1',
    sentAt: 15_000,
    type: 'match:reaction',
    reactionId: 'pesan bebas ilegal' as ChildSafeReactionId,
  });
  assert.equal(state.players[0].lastReactionId, 'keren');
});

test('event reducer is strictly idempotent against duplicate eventIds and duplicate round answers', () => {
  let state = createInitialOnlineMatchState({
    roomCode: 'KD45MN',
    gameId: 'kuis_jutaan',
    localPlayerId: 'p1',
    localDisplayName: 'Rina',
    role: 'host',
  });
  state = reconcilePresencePlayers(state, [
    {playerId: 'p1', displayName: 'Rina', role: 'host', joinedAt: 100},
    {playerId: 'p2', displayName: 'Budi', role: 'guest', joinedAt: 200},
  ]);
  assert.equal(state.status, 'ready');
  assert.equal(state.players.length, 2);

  state = applyOnlineMatchEvent(state, {
    eventId: 'ev-start',
    senderId: 'p1',
    sentAt: 1000,
    type: 'match:start',
    seed: 'seed-1',
    packId: 'pack-sd-1',
    questionIds: ['q1', 'q2'],
    totalRounds: 2,
    startedAt: 1000,
  });
  assert.equal(state.status, 'playing');

  const answerEv: OnlineMatchEvent = {
    eventId: 'ev-ans-1',
    senderId: 'p1',
    sentAt: 2000,
    type: 'match:answer',
    roundIndex: 0,
    questionId: 'q1',
    isCorrect: true,
    pointsDelta: 100,
    elapsedMs: 1800,
  };

  // Apply same event twice (simulates network replay) -> MUST NOT double score
  state = applyOnlineMatchEvent(state, answerEv);
  state = applyOnlineMatchEvent(state, answerEv);
  assert.equal(state.players[0].score, 100);
  assert.equal(state.players[0].correctCount, 1);

  // Different eventId for the SAME round & player -> STILL blocked
  state = applyOnlineMatchEvent(state, {
    ...answerEv,
    eventId: 'ev-ans-1-retry',
  });
  assert.equal(state.players[0].score, 100);

  // Guest answers round 0 cleanly
  state = applyOnlineMatchEvent(state, {
    eventId: 'ev-ans-2',
    senderId: 'p2',
    sentAt: 2400,
    type: 'match:answer',
    roundIndex: 0,
    questionId: 'q1',
    isCorrect: false,
    pointsDelta: 100,
    elapsedMs: 2200,
  });
  assert.equal(state.players[1].score, 0);
  assert.equal(state.players[1].incorrectCount, 1);

  // Advance past totalRounds -> automatically finishes match
  state = applyOnlineMatchEvent(state, {
    eventId: 'ev-adv-end',
    senderId: 'p1',
    sentAt: 5000,
    type: 'match:round_advance',
    nextRoundIndex: 2,
  });
  assert.equal(state.status, 'finished');
  assert.equal(resolveOnlineMatchWinner(state).outcome, 'local');
});

test('Presence disconnect preserves scores and host state_sync reconciles reconnecting guest', () => {
  let hostState = createInitialOnlineMatchState({
    roomCode: 'PQ78RS',
    gameId: 'kuis_jutaan',
    localPlayerId: 'host-1',
    localDisplayName: 'Ibu Sari',
    role: 'host',
  });
  hostState = reconcilePresencePlayers(hostState, [
    {playerId: 'host-1', displayName: 'Ibu Sari', role: 'host', joinedAt: 1},
    {playerId: 'guest-2', displayName: 'Andi', role: 'guest', joinedAt: 2},
  ]);
  hostState = applyOnlineMatchEvent(hostState, {
    eventId: 's1',
    senderId: 'host-1',
    sentAt: 100,
    type: 'match:start',
    seed: 'abc',
    packId: 'pack-1',
    questionIds: ['q1', 'q2', 'q3'],
    totalRounds: 3,
    startedAt: 100,
  });
  hostState = applyOnlineMatchEvent(hostState, {
    eventId: 'a1',
    senderId: 'guest-2',
    sentAt: 500,
    type: 'match:answer',
    roundIndex: 0,
    questionId: 'q1',
    isCorrect: true,
    pointsDelta: 50,
    elapsedMs: 900,
  });

  // Guest drops offline temporarily
  hostState = reconcilePresencePlayers(hostState, [
    {playerId: 'host-1', displayName: 'Ibu Sari', role: 'host', joinedAt: 1},
  ]);
  const droppedGuest = hostState.players.find((p) => p.playerId === 'guest-2')!;
  assert.equal(droppedGuest.connected, false);
  assert.equal(droppedGuest.score, 50);

  // Fresh guest instance reconciles via host match:state_sync
  let freshGuest = createInitialOnlineMatchState({
    roomCode: 'PQ78RS',
    gameId: 'kuis_jutaan',
    localPlayerId: 'guest-2',
    localDisplayName: 'Andi',
    role: 'guest',
  });
  freshGuest = applyOnlineMatchEvent(freshGuest, {
    eventId: 'sync-1',
    senderId: 'host-1',
    sentAt: 900,
    type: 'match:state_sync',
    snapshot: {
      status: hostState.status,
      packId: hostState.packId,
      seed: hostState.seed,
      questionIds: hostState.questionIds,
      currentRound: hostState.currentRound,
      totalRounds: hostState.totalRounds,
      players: hostState.players,
      answeredRoundKeys: hostState.answeredRoundKeys,
      startedAt: hostState.startedAt,
      finishedAt: hostState.finishedAt,
      finishReason: hostState.finishReason,
    },
  });
  assert.equal(freshGuest.status, 'playing');
  assert.equal(
    freshGuest.players.find((p) => p.playerId === 'guest-2')?.score,
    50,
  );
});

test('Quick Match deterministic pairing converges on identical roomCode and host for both peers', () => {
  const lobby: OnlinePresenceMember[] = [
    {playerId: 'user_zeta', displayName: 'Zeta', joinedAt: 1000},
    {playerId: 'user_alpha', displayName: 'Alpha', joinedAt: 1050},
  ];

  const viewZeta = selectQuickMatchPair(lobby, 'user_zeta');
  const viewAlpha = selectQuickMatchPair(lobby, 'user_alpha');

  assert.equal(viewZeta.matched, true);
  assert.equal(viewAlpha.matched, true);
  assert.equal(viewZeta.roomCode, viewAlpha.roomCode);
  assert.equal(viewZeta.hostPlayerId, 'user_alpha');
  assert.equal(viewAlpha.hostPlayerId, 'user_alpha');
  assert.equal(viewAlpha.role, 'host');
  assert.equal(viewZeta.role, 'guest');
});

test('Quick Match auto-fallback to Bot transitions honestly to opponentKind=bot with real BotProfile', () => {
  const waiting = createInitialOnlineMatchState({
    roomCode: 'QM99AA',
    gameId: 'kuis_jutaan',
    localPlayerId: 'student-1',
    localDisplayName: 'Dina',
    role: 'host',
    status: 'quick_matching',
    botDifficulty: 'medium',
  });

  const withBot = applyBotFallbackToMatch(waiting, 'hard');
  assert.equal(withBot.opponentKind, 'bot');
  assert.equal(withBot.botDifficulty, 'hard');
  assert.equal(withBot.status, 'ready');
  assert.equal(withBot.players.length, 2);
  assert.equal(withBot.players[1].isBot, true);
  assert.equal(withBot.players[1].displayName, 'Prof. Cendekia');
  assert.ok(withBot.statusNotice.includes('Bot'));
});
