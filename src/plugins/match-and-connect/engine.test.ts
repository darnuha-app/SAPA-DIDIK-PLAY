import test from 'node:test';
import assert from 'node:assert/strict';
import type {QuestionItemRecord} from '../../sdk';
import {
  MATCH_GAME_ID,
  advanceToNextMatchRound,
  buildMatchSessionScorePayload,
  canTriggerTeacherHint,
  chunkPairsIntoRounds,
  clearMismatchFlash,
  connectDraggedPair,
  createInitialMatchState,
  detectDeviceClass,
  extractPlayablePairEntries,
  finishMatchEarly,
  resolveArrowNavigationTarget,
  resolveDefaultTimerSecondsForPhase,
  shuffleRightIndicesNonStraight,
  tapMatchCard,
  tickRoundTimer,
  togglePauseMatch,
  triggerTeacherHint,
} from './engine';

function makePairRecord(
  id: string,
  pasangan: Array<{kiri: string; kanan: string}>,
  prompt = 'Jodohkan pasangan yang benar',
): QuestionItemRecord {
  return {
    id,
    packId: 'pack-pair-test',
    questionType: 'pair',
    order: 1,
    prompt,
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: '',
    payload: {pasangan},
    mediaRefs: [],
    updatedAt: 1000,
  };
}

test('extractPlayablePairEntries ignores non-pair types and extracts all valid pairs', () => {
  const nonPair: QuestionItemRecord = {
    id: 'pg-1',
    packId: 'pack-pair-test',
    questionType: 'pilihan_ganda',
    order: 1,
    prompt: 'Soal PG',
    payload: {opsi: ['A', 'B'], kunci: 'A'},
    mediaRefs: [],
    updatedAt: 1000,
  };
  const pairRec = makePairRecord('pair-1', [
    {kiri: 'Segitiga', kanan: '3 sisi'},
    {kiri: 'Persegi', kanan: '4 sisi'},
    {kiri: 'Lingkaran', kanan: '1 sisi lengkung'},
  ]);

  const extracted = extractPlayablePairEntries([nonPair, pairRec]);
  assert.equal(extracted.length, 3);
  assert.equal(extracted[0].kiri, 'Segitiga');
  assert.equal(extracted[2].kanan, '1 sisi lengkung');
});

test('shuffleRightIndicesNonStraight guarantees >= 3 items never produce straight 1-to-1 identity order', () => {
  const zeroRng = () => 0;
  for (const count of [3, 4, 5, 6]) {
    const order = shuffleRightIndicesNonStraight(count, zeroRng);
    assert.equal(order.length, count);
    const isIdentity = order.every((v, idx) => v === idx);
    assert.equal(isIdentity, false, `Count ${count} produced straight 1-1 identity order`);
    assert.deepEqual([...order].sort((a, b) => a - b), Array.from({length: count}, (_, i) => i));
  }
});

test('chunkPairsIntoRounds handles remainder pairs gracefully on last round without duplication', () => {
  const pairRec = makePairRecord('pair-6', [
    {kiri: 'K1', kanan: 'R1'},
    {kiri: 'K2', kanan: 'R2'},
    {kiri: 'K3', kanan: 'R3'},
    {kiri: 'K4', kanan: 'R4'},
    {kiri: 'K5', kanan: 'R5'},
    {kiri: 'K6', kanan: 'R6'},
  ]);
  const entries = extractPlayablePairEntries([pairRec]);

  const rounds = chunkPairsIntoRounds(entries, {
    pairsPerRound: 4,
    shuffleRightColumn: true,
  });
  assert.equal(rounds.length, 2);
  assert.equal(rounds[0].pairs.length, 4);
  assert.equal(rounds[1].pairs.length, 2);
});

test('Tap-to-Pair works bidirectionally, switches same-column selection with 0 penalty, and ignores matched cards', () => {
  const rec = makePairRecord('pair-tap', [
    {kiri: 'A', kanan: '1'},
    {kiri: 'B', kanan: '2'},
    {kiri: 'C', kanan: '3'},
  ]);
  const entries = extractPlayablePairEntries([rec]);
  let state = createInitialMatchState(
    {pairsPerRound: 3, shuffleRightColumn: true},
    entries,
    1000,
  );
  const p0 = state.rounds[0].pairs[0].pairId;
  const p1 = state.rounds[0].pairs[1].pairId;
  const p2 = state.rounds[0].pairs[2].pairId;

  let res = tapMatchCard(state, {side: 'left', pairId: p0}, 1100);
  assert.equal(res.outcome, 'selected');
  state = res.nextState;

  res = tapMatchCard(state, {side: 'left', pairId: p1}, 1200);
  assert.equal(res.outcome, 'switched_selection');
  assert.equal(res.nextState.selectedCard?.pairId, p1);
  assert.equal(res.nextState.wrongAttemptsCount, 0);
  state = res.nextState;

  res = tapMatchCard(state, {side: 'right', pairId: p1}, 1300);
  assert.equal(res.outcome, 'matched');
  assert.equal(res.nextState.matchedPairIds.includes(p1), true);
  assert.equal(res.nextState.correctFirstTryCount, 1);
  state = res.nextState;

  const matchedTap = tapMatchCard(state, {side: 'left', pairId: p1}, 1350);
  assert.equal(matchedTap.outcome, 'ignored');

  res = tapMatchCard(state, {side: 'right', pairId: p0}, 1400);
  assert.equal(res.outcome, 'selected');
  state = res.nextState;

  res = tapMatchCard(state, {side: 'left', pairId: p2}, 1500);
  assert.equal(res.outcome, 'mismatch');
  assert.equal(res.nextState.phase, 'mismatch_lock');
  assert.equal(res.nextState.wrongAttemptsCount, 1);
  state = clearMismatchFlash(res.nextState);
  assert.equal(state.phase, 'playing');

  res = tapMatchCard(state, {side: 'right', pairId: p0}, 1900);
  state = res.nextState;
  res = tapMatchCard(state, {side: 'left', pairId: p0}, 1950);
  assert.equal(res.outcome, 'matched');
  assert.equal(res.nextState.correctFirstTryCount, 1);
  state = res.nextState;

  res = tapMatchCard(state, {side: 'left', pairId: p2}, 2000);
  state = res.nextState;
  res = tapMatchCard(state, {side: 'right', pairId: p2}, 2050);
  assert.equal(res.outcome, 'round_cleared');
  assert.equal(res.nextState.phase, 'round_clear');
  state = advanceToNextMatchRound(res.nextState, 3500);
  assert.equal(state.phase, 'finished');
});

test('Drag-to-Connect ignores empty/same-side drops with 0 penalty and builds valid session_scores payload', () => {
  const rec = makePairRecord('pair-drag', [
    {kiri: 'Matahari', kanan: 'Bintang terdekat Bumi'},
    {kiri: 'Bulan', kanan: 'Satelit alami Bumi'},
    {kiri: 'Bumi', kanan: 'Planet tempat kita tinggal'},
  ]);
  const entries = extractPlayablePairEntries([rec]);
  let state = createInitialMatchState(
    {pairsPerRound: 4, shuffleRightColumn: true},
    entries,
    10_000,
  );
  const p0 = state.rounds[0].pairs[0].pairId;
  const p1 = state.rounds[0].pairs[1].pairId;

  const emptyDrop = connectDraggedPair(
    state,
    {side: 'left', pairId: p0},
    null,
    10_500,
  );
  assert.equal(emptyDrop.outcome, 'ignored');
  assert.equal(emptyDrop.nextState.wrongAttemptsCount, 0);

  const sameSideDrop = connectDraggedPair(
    state,
    {side: 'left', pairId: p0},
    {side: 'left', pairId: p1},
    10_600,
  );
  assert.equal(sameSideDrop.outcome, 'ignored');
  assert.equal(sameSideDrop.nextState.wrongAttemptsCount, 0);

  const matched = connectDraggedPair(
    state,
    {side: 'left', pairId: p0},
    {side: 'right', pairId: p0},
    11_000,
  );
  assert.equal(matched.outcome, 'matched');
  state = matched.nextState;

  state = togglePauseMatch(state, 15_000);
  assert.equal(state.phase, 'paused');
  state = togglePauseMatch(state, 20_000);
  assert.equal(state.phase, 'playing');

  state = finishMatchEarly(state, 25_000);
  assert.equal(detectDeviceClass(390), 'mobile');
  assert.equal(detectDeviceClass(768), 'tablet');
  assert.equal(detectDeviceClass(1280), 'laptop');
  assert.equal(detectDeviceClass(1920), 'ifp');

  const payload = buildMatchSessionScorePayload(
    state,
    {
      id: 'bundled-sd-fase-a-hitung-bangun',
      level: 'SD',
      kelas: '1-2',
      phase: 'A',
      subject: 'Matematika',
    },
    'ifp',
    25_000,
  );

  assert.equal(payload.game_id, MATCH_GAME_ID);
  assert.equal(payload.package_id, 'bundled-sd-fase-a-hitung-bangun');
  assert.equal(payload.phase, 'A');
  assert.equal(payload.subject, 'Matematika');
  assert.equal(payload.device_class, 'ifp');
  assert.equal(payload.total_pairs, 3);
  assert.equal(payload.correct_first_try, 1);
  assert.equal(payload.wrong_attempts, 0);
  assert.equal(payload.hints_used, 0);
  assert.equal(payload.timeout_count, 0);
  assert.equal(payload.duration, 10);
});

// ============================================================================
// TAHAP 5B UNIT TESTS: Hint 2x Wrong, Timer & Timeout, Estafet Tim, Keyboard
// ============================================================================

test('2x consecutive wrong on same source triggers soft hint offer and clears if 3rd attempt succeeds without hintsUsed', () => {
  const rec = makePairRecord('pair-hint', [
    {kiri: 'A', kanan: '1'},
    {kiri: 'B', kanan: '2'},
    {kiri: 'C', kanan: '3'},
  ]);
  const entries = extractPlayablePairEntries([rec]);
  let state = createInitialMatchState({pairsPerRound: 3}, entries, 1000);
  const p0 = state.rounds[0].pairs[0].pairId;
  const p1 = state.rounds[0].pairs[1].pairId;
  const p2 = state.rounds[0].pairs[2].pairId;

  // Mismatch #1 with source left p0 -> right p1
  state = tapMatchCard(state, {side: 'left', pairId: p0}, 1100).nextState;
  state = tapMatchCard(state, {side: 'right', pairId: p1}, 1200).nextState;
  state = clearMismatchFlash(state);
  assert.equal(state.consecutiveWrongOnSameSource, 1);
  assert.equal(state.hintOfferSoftPulse, false);

  // Mismatch #2 with SAME source left p0 -> right p2 -> soft pulse activates!
  state = tapMatchCard(state, {side: 'left', pairId: p0}, 1600).nextState;
  state = tapMatchCard(state, {side: 'right', pairId: p2}, 1700).nextState;
  state = clearMismatchFlash(state);
  assert.equal(state.consecutiveWrongOnSameSource, 2);
  assert.equal(state.hintOfferSoftPulse, true);
  assert.equal(state.hintsUsed, 0);

  // 3rd attempt: student solves left p0 -> right p0 cleanly on their own
  state = tapMatchCard(state, {side: 'left', pairId: p0}, 2100).nextState;
  state = tapMatchCard(state, {side: 'right', pairId: p0}, 2200).nextState;
  assert.equal(state.hintOfferSoftPulse, false);
  assert.equal(state.consecutiveWrongOnSameSource, 0);
  assert.equal(state.hintsUsed, 0);

  // Teacher presses Petunjuk for remaining pairs -> increments hintsUsed + highlights candidate
  assert.equal(canTriggerTeacherHint(state), true);
  const hint1 = triggerTeacherHint(state);
  assert.equal(hint1.triggered, true);
  assert.equal(hint1.nextState.hintsUsed, 1);
  assert.ok(hint1.nextState.activeHintPairId);
  state = hint1.nextState;

  const hint2 = triggerTeacherHint(state);
  assert.equal(hint2.triggered, true);
  assert.equal(hint2.nextState.hintsUsed, 2);
  state = hint2.nextState;

  // No remaining unhinted candidates -> button disabled cleanly
  assert.equal(canTriggerTeacherHint(state), false);
  const hint3 = triggerTeacherHint(state);
  assert.equal(hint3.triggered, false);
  assert.equal(hint3.nextState.hintsUsed, 2);
});

test('Deterministic Timer: Fase A defaults Nonaktif, Pause freezes ms, and 0ms timeout beats simultaneous tap + logs timeout_count', () => {
  assert.equal(resolveDefaultTimerSecondsForPhase('A'), 0);

  const rec = makePairRecord('pair-timer', [
    {kiri: 'K1', kanan: 'R1'},
    {kiri: 'K2', kanan: 'R2'},
    {kiri: 'K3', kanan: 'R3'},
    {kiri: 'K4', kanan: 'R4'},
  ]);
  const entries = extractPlayablePairEntries([rec]);
  // 2 pairs/round? Min is 3, so use 3 pairs per round -> 2 rounds (3 + 1)
  let state = createInitialMatchState(
    {pairsPerRound: 3, timerSeconds: 30},
    entries,
    10_000,
  );
  assert.equal(state.timerEnabled, true);
  assert.equal(state.roundRemainingMs, 30_000);

  // Tick 10s
  state = tickRoundTimer(state, 10_000, 20_000).nextState;
  assert.equal(state.roundRemainingMs, 20_000);

  // Pause freezes timer at exact remaining ms
  state = togglePauseMatch(state, 20_000);
  const frozenCheck = tickRoundTimer(state, 5_000, 25_000);
  assert.equal(frozenCheck.nextState.roundRemainingMs, 20_000);
  assert.equal(frozenCheck.timedOut, false);
  state = togglePauseMatch(frozenCheck.nextState, 25_000);

  // Edge case: timer reaches 0 simultaneously with final drag/tap (at 45_000 -> 20_000ms elapsed since lastTickAtMs=25_000)
  const p0 = state.rounds[0].pairs[0].pairId;
  const simultaneousAttempt = connectDraggedPair(
    state,
    {side: 'left', pairId: p0},
    {side: 'right', pairId: p0},
    45_000,
  );
  assert.equal(simultaneousAttempt.outcome, 'timed_out');
  assert.equal(simultaneousAttempt.nextState.phase, 'round_timeout');
  assert.equal(simultaneousAttempt.nextState.totalMatchedCount, 0);
  assert.equal(simultaneousAttempt.nextState.timeoutCount, 1);

  // Advance from timeout round -> resets round timer cleanly for Round 2
  state = advanceToNextMatchRound(simultaneousAttempt.nextState, 46_000);
  assert.equal(state.phase, 'playing');
  assert.equal(state.currentRoundIndex, 1);
  assert.equal(state.roundRemainingMs, 30_000);

  // Tick full 30s -> timedOut on round 2 -> advance goes to finished
  const tOut2 = tickRoundTimer(state, 30_000, 76_000);
  assert.equal(tOut2.timedOut, true);
  assert.equal(tOut2.nextState.timeoutCount, 2);
  state = advanceToNextMatchRound(tOut2.nextState, 77_000);
  assert.equal(state.phase, 'finished');
});

test('Mode Estafet Tim alternates turns fairly, persists scores across rounds, and logs session_scores', () => {
  const rec = makePairRecord('pair-estafet', [
    {kiri: '1', kanan: 'Satu'},
    {kiri: '2', kanan: 'Dua'},
    {kiri: '3', kanan: 'Tiga'},
    {kiri: '4', kanan: 'Empat'},
  ]);
  const entries = extractPlayablePairEntries([rec]);
  let state = createInitialMatchState(
    {
      pairsPerRound: 3,
      playMode: 'estafet',
      teamLeftName: 'Tim Elang',
      teamRightName: 'Tim Garuda',
    },
    entries,
    1000,
  );

  const p0 = state.rounds[0].pairs[0].pairId;
  const p1 = state.rounds[0].pairs[1].pairId;
  const p2 = state.rounds[0].pairs[2].pairId;

  // Turn 1: Left matches p0 -> Left +1, switches to Right
  state = connectDraggedPair(
    state,
    {side: 'left', pairId: p0},
    {side: 'right', pairId: p0},
    1200,
  ).nextState;
  assert.equal(state.teamLeftScore, 1);
  assert.equal(state.teamRightScore, 0);
  assert.equal(state.activeTeam, 'right');

  // Turn 2: Right mismatches p1 vs p2 -> Right 0, switches back to Left
  state = connectDraggedPair(
    state,
    {side: 'left', pairId: p1},
    {side: 'right', pairId: p2},
    1400,
  ).nextState;
  state = clearMismatchFlash(state);
  assert.equal(state.teamRightScore, 0);
  assert.equal(state.activeTeam, 'left');

  // Turn 3: Left matches p1 -> Left +2, switches to Right
  state = connectDraggedPair(
    state,
    {side: 'left', pairId: p1},
    {side: 'right', pairId: p1},
    1600,
  ).nextState;
  assert.equal(state.teamLeftScore, 2);
  assert.equal(state.activeTeam, 'right');

  // Turn 4: Right matches p2 -> round_clear, Right +1, switches to Left
  const rClear = connectDraggedPair(
    state,
    {side: 'left', pairId: p2},
    {side: 'right', pairId: p2},
    1800,
  );
  assert.equal(rClear.outcome, 'round_cleared');
  state = advanceToNextMatchRound(rClear.nextState, 2000);
  assert.equal(state.currentRoundIndex, 1);
  assert.equal(state.teamLeftScore, 2);
  assert.equal(state.teamRightScore, 1);

  const payload = buildMatchSessionScorePayload(
    finishMatchEarly(state, 3000),
    {
      id: 'pack-1',
      level: 'SD',
      kelas: '3-4',
      phase: 'B',
      subject: 'Bahasa Indonesia',
    },
    'laptop',
    3000,
  );
  assert.equal(payload.play_mode, 'estafet');
  assert.equal(payload.turn_mode, 'estafet_laptop');
  assert.deepEqual(payload.team_names, ['Tim Elang', 'Tim Garuda']);
  assert.equal(payload.winner, 'left');
});

test('Keyboard navigation resolver skips matched cards and jumps across columns cleanly', () => {
  const rec = makePairRecord('pair-kbd', [
    {kiri: 'A', kanan: '1'},
    {kiri: 'B', kanan: '2'},
    {kiri: 'C', kanan: '3'},
  ]);
  const entries = extractPlayablePairEntries([rec]);
  const state = createInitialMatchState({pairsPerRound: 3}, entries, 1000);
  const round = state.rounds[0];
  const p0 = round.leftCards[0].pairId;
  const p1 = round.leftCards[1].pairId;
  const p2 = round.leftCards[2].pairId;

  // Suppose p1 (slot 1) is already matched; ArrowDown from slot 0 should jump directly to slot 2 (p2)
  const nextDown = resolveArrowNavigationTarget(round, [p1], 'left', 0, 'ArrowDown');
  assert.deepEqual(nextDown, {side: 'left', pairId: p2});

  // ArrowRight from left slot 0 jumps to an unmatched card in right column
  const jumpRight = resolveArrowNavigationTarget(round, [p1], 'left', 0, 'ArrowRight');
  assert.equal(jumpRight?.side, 'right');
  assert.notEqual(jumpRight?.pairId, p1);
  assert.ok(jumpRight?.pairId === p0 || jumpRight?.pairId === p2);
});
