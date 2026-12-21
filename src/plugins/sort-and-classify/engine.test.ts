import assert from 'node:assert/strict';
import test from 'node:test';
import type {QuestionItemRecord} from '../../sdk';
import {
  DEFAULT_SORT_CONFIG,
  MAX_VISUAL_TOKENS_PER_BASKET,
  RELAY_TURN_LOCK_MS,
  SORT_GAME_ID,
  advanceToNextSortRound,
  analyzePackConveyorSuitability,
  buildSortSessionScorePayload,
  calculateStarRating,
  calculateStreakBonus,
  canTriggerSortHint,
  computeConveyorTransitDurationMs,
  createInitialSortState,
  extractAndBatchSortRounds,
  getActiveSortItem,
  getFeedbackLockDurationMs,
  getVisibleLivingTokenCount,
  handleCancelledDrag,
  handleConveyorItemMissed,
  resolveFeedbackLock,
  resolveMagneticSnapTarget,
  resolveRelayWinner,
  resolveSortKeyboardAction,
  sanitizeTextForIndonesianTts,
  selectConveyorTargetItem,
  shouldStartDrag,
  splitCategoriesIntoBalancedBatches,
  submitSortAttempt,
  tickSortTimer,
  togglePauseSort,
  triggerSortHint,
} from './engine';

function makeGroupRecord(
  id: string,
  kategori: string[],
  item_kategori: Array<Record<string, string>>,
  prompt = 'Kelompokkan item berikut!',
  hint?: string,
): QuestionItemRecord {
  return {
    id,
    packId: 'pack-test',
    questionType: 'group',
    order: 0,
    prompt,
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: 'Pembahasan singkat.',
    payload: {
      kategori,
      item_kategori,
      ...(hint ? {hint} : {}),
    },
    mediaRefs: [],
    updatedAt: 1000,
  };
}

// ============================================================================
// TAHAP 7A CORE ENGINE TESTS (ALL 7 PRESERVED)
// ============================================================================

test('splitCategoriesIntoBalancedBatches balances >4 categories without ever leaving a 1-category batch', () => {
  assert.deepEqual(
    splitCategoriesIntoBalancedBatches(['A', 'B']).map((b) => b.length),
    [2],
  );
  assert.deepEqual(
    splitCategoriesIntoBalancedBatches(['A', 'B', 'C', 'D']).map(
      (b) => b.length,
    ),
    [4],
  );
  assert.deepEqual(
    splitCategoriesIntoBalancedBatches(['A', 'B', 'C', 'D', 'E']).map(
      (b) => b.length,
    ),
    [3, 2],
  );
  assert.deepEqual(
    splitCategoriesIntoBalancedBatches(['1', '2', '3', '4', '5', '6']).map(
      (b) => b.length,
    ),
    [3, 3],
  );
  assert.deepEqual(
    splitCategoriesIntoBalancedBatches(['1', '2', '3', '4', '5', '6', '7']).map(
      (b) => b.length,
    ),
    [4, 3],
  );
  assert.deepEqual(
    splitCategoriesIntoBalancedBatches([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
    ]).map((b) => b.length),
    [4, 4],
  );
  assert.deepEqual(
    splitCategoriesIntoBalancedBatches([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
    ]).map((b) => b.length),
    [3, 3, 3],
  );
});

test('extractAndBatchSortRounds strips empty categories BEFORE batching and ignores mismatched items', () => {
  const rec = makeGroupRecord(
    'q-empty-strip',
    ['Herbivora', 'Karnivora', 'Omnivora', 'Insektivora', 'Frugivora'],
    [
      {item: 'Sapi', kategori: 'Herbivora'},
      {teks: 'Harimau', kategori: 'Karnivora'},
      {item: 'Cicak', kategori: 'Insektivora'},
      {teks: 'Kelelawar Buah', kategori: 'Frugivora'},
      {item: 'UFO', kategori: 'Alien'},
    ],
  );

  const rounds = extractAndBatchSortRounds([rec], () => 0.42);
  assert.equal(rounds.length, 1);
  assert.equal(rounds[0].baskets.length, 4);
  assert.deepEqual(
    rounds[0].baskets.map((b) => b.label),
    ['Herbivora', 'Karnivora', 'Insektivora', 'Frugivora'],
  );
  assert.equal(rounds[0].items.length, 4);
  assert.ok(!rounds[0].items.some((i) => i.text === 'UFO'));
});

test('extractAndBatchSortRounds skips non-group items and questions with <2 valid non-empty categories', () => {
  const nonGroup: QuestionItemRecord = {
    id: 'q-pg',
    packId: 'p',
    questionType: 'pilihan_ganda',
    order: 0,
    prompt: 'PG',
    payload: {opsi: ['A', 'B'], kunci: 'A'},
    mediaRefs: [],
    updatedAt: 1000,
  };
  const onlyOneNonEmpty = makeGroupRecord(
    'q-one-cat',
    ['Kat A', 'Kat B'],
    [
      {teks: 'Item 1', kategori: 'Kat A'},
      {teks: 'Item 2', kategori: 'Kat A'},
    ],
  );

  const rounds = extractAndBatchSortRounds([nonGroup, onlyOneNonEmpty]);
  assert.equal(rounds.length, 0);
});

test('shouldStartDrag enforces strict > 6px threshold so taps never detach card', () => {
  assert.equal(shouldStartDrag(100, 100, 100, 100), false);
  assert.equal(shouldStartDrag(100, 100, 106, 100), false);
  assert.equal(shouldStartDrag(100, 100, 104, 104), false);
  assert.equal(shouldStartDrag(100, 100, 106.1, 100), true);
  assert.equal(shouldStartDrag(100, 100, 105, 105), true);
});

test('resolveMagneticSnapTarget picks largest intersection / nearest-center when overlapping >1 basket (never array index 0)', () => {
  const baskets = [
    {basketId: 'b1', rect: {left: 0, top: 200, right: 160, bottom: 300}},
    {basketId: 'b2', rect: {left: 170, top: 200, right: 330, bottom: 300}},
  ];

  const cardNearB2 = {left: 155, top: 210, right: 255, bottom: 280};
  assert.equal(resolveMagneticSnapTarget(cardNearB2, baskets, 20), 'b2');

  const cardInMagnetZoneB2 = {left: 200, top: 150, right: 290, bottom: 188};
  assert.equal(resolveMagneticSnapTarget(cardInMagnetZoneB2, baskets, 20), 'b2');

  const cardInEmptyArea = {left: 100, top: 10, right: 200, bottom: 80};
  assert.equal(resolveMagneticSnapTarget(cardInEmptyArea, baskets, 20), null);

  const mobile2Plus1 = [
    {basketId: 'b1', rect: {left: 10, top: 400, right: 175, bottom: 485}},
    {basketId: 'b2', rect: {left: 185, top: 400, right: 350, bottom: 485}},
    {basketId: 'b3', rect: {left: 10, top: 495, right: 350, bottom: 580}},
  ];
  const cardOverB3 = {left: 120, top: 500, right: 240, bottom: 570};
  assert.equal(resolveMagneticSnapTarget(cardOverB3, mobile2Plus1, 20), 'b3');
});

test('scoring awards +100 first-try, +50 retry, streak bonus +20/+40/+60 cap, and 0 penalty on wrong or cancelled drag', () => {
  assert.equal(calculateStreakBonus(0), 0);
  assert.equal(calculateStreakBonus(2), 0);
  assert.equal(calculateStreakBonus(3), 20);
  assert.equal(calculateStreakBonus(4), 40);
  assert.equal(calculateStreakBonus(5), 60);
  assert.equal(calculateStreakBonus(9), 60);

  const rec = makeGroupRecord(
    'q-score',
    ['Genap', 'Ganjil'],
    [
      {teks: '2', kategori: 'Genap'},
      {teks: '3', kategori: 'Ganjil'},
      {teks: '4', kategori: 'Genap'},
      {teks: '5', kategori: 'Ganjil'},
      {teks: '6', kategori: 'Genap'},
      {teks: '7', kategori: 'Ganjil'},
    ],
  );
  const rounds = extractAndBatchSortRounds([rec], () => 0.1);
  let state = createInitialSortState(DEFAULT_SORT_CONFIG, rounds, 1000);

  const item1 = getActiveSortItem(state)!;
  let res = submitSortAttempt(state, item1.targetCategoryId, 1100);
  assert.equal(res.outcome, 'correct');
  assert.equal(res.pointsAwarded, 100);
  assert.equal(res.nextState.score, 100);
  assert.equal(res.nextState.streak, 1);

  const ignored = submitSortAttempt(
    res.nextState,
    item1.targetCategoryId,
    1150,
  );
  assert.equal(ignored.outcome, 'ignored');
  state = resolveFeedbackLock(res.nextState, 1400);

  state = handleCancelledDrag(state);
  assert.equal(state.wrongAttempts, 0);
  assert.equal(state.streak, 1);

  const item2 = getActiveSortItem(state)!;
  res = submitSortAttempt(state, item2.targetCategoryId, 1500);
  assert.equal(res.pointsAwarded, 100);
  assert.equal(res.nextState.streak, 2);
  state = resolveFeedbackLock(res.nextState, 1800);

  const item3 = getActiveSortItem(state)!;
  res = submitSortAttempt(state, item3.targetCategoryId, 1900);
  assert.equal(res.pointsAwarded, 120);
  assert.equal(res.nextState.streak, 3);
  assert.equal(res.nextState.lastFeedback?.streakMilestone, 3);
  state = resolveFeedbackLock(res.nextState, 2200);

  const item4 = getActiveSortItem(state)!;
  const wrongBasket = rounds[0].baskets.find(
    (b) => b.id !== item4.targetCategoryId,
  )!;
  res = submitSortAttempt(state, wrongBasket.id, 2300);
  assert.equal(res.outcome, 'wrong');
  assert.equal(res.pointsAwarded, 0);
  assert.equal(res.nextState.score, 320);
  assert.equal(res.nextState.streak, 0);
  assert.equal(res.nextState.wrongAttempts, 1);

  const locked = submitSortAttempt(
    res.nextState,
    item4.targetCategoryId,
    2400,
  );
  assert.equal(locked.outcome, 'ignored');
  state = resolveFeedbackLock(res.nextState, 2650);

  res = submitSortAttempt(state, item4.targetCategoryId, 2700);
  assert.equal(res.outcome, 'correct');
  assert.equal(res.pointsAwarded, 50);
  assert.equal(res.nextState.correctFirstTry, 3);
  assert.equal(res.nextState.score, 370);
});

test('stars rating & multi-batch round advancement & session_scores payload match Tahap 7A spec', () => {
  assert.equal(calculateStarRating(9, 10), 3);
  assert.equal(calculateStarRating(17, 20), 3);
  assert.equal(calculateStarRating(12, 20), 2);
  assert.equal(calculateStarRating(11, 20), 1);
  assert.equal(calculateStarRating(0, 10), 1);

  assert.equal(getVisibleLivingTokenCount(0), 0);
  assert.equal(getVisibleLivingTokenCount(4), 4);
  assert.equal(getVisibleLivingTokenCount(18), MAX_VISUAL_TOKENS_PER_BASKET);

  const rec5 = makeGroupRecord(
    'q-5cats',
    ['K1', 'K2', 'K3', 'K4', 'K5'],
    [
      {teks: 'A', kategori: 'K1'},
      {teks: 'B', kategori: 'K2'},
      {teks: 'C', kategori: 'K3'},
      {teks: 'D', kategori: 'K4'},
      {teks: 'E', kategori: 'K5'},
    ],
  );
  const rounds = extractAndBatchSortRounds([rec5], () => 0.25);
  assert.equal(rounds.length, 2);
  assert.equal(rounds[0].baskets.length, 3);
  assert.equal(rounds[1].baskets.length, 2);

  let state = createInitialSortState(DEFAULT_SORT_CONFIG, rounds, 5000);
  for (let i = 0; i < 3; i += 1) {
    const item = getActiveSortItem(state)!;
    const res = submitSortAttempt(state, item.targetCategoryId, 5200 + i * 200);
    state = resolveFeedbackLock(res.nextState, 5350 + i * 200);
  }
  assert.equal(state.phase, 'round_complete');

  state = advanceToNextSortRound(state, 6000);
  assert.equal(state.phase, 'playing');
  assert.equal(state.currentRoundIndex, 1);

  for (let i = 0; i < 2; i += 1) {
    const item = getActiveSortItem(state)!;
    const res = submitSortAttempt(state, item.targetCategoryId, 6200 + i * 200);
    state = resolveFeedbackLock(res.nextState, 6350 + i * 200);
  }
  assert.equal(state.phase, 'finished');
  assert.equal(state.bestStreak, 5);
  assert.equal(state.correctFirstTry, 5);
  assert.equal(state.groupedSummary.length, 5);
  assert.ok(state.groupedSummary.every((entry) => entry.items.length === 1));

  const payload = buildSortSessionScorePayload(
    state,
    {
      id: 'pack-ipa',
      level: 'SD',
      kelas: '5-6',
      phase: 'C',
      subject: 'IPAS',
    },
    'ifp',
    9000,
  );
  assert.equal(payload.game_id, SORT_GAME_ID);
  assert.equal(payload.package_id, 'pack-ipa');
  assert.equal(payload.device_class, 'ifp');
  assert.equal(payload.game_mode, 'relaxed');
  assert.equal(payload.total_items, 5);
  assert.equal(payload.stars, 3);
  assert.equal(payload.best_streak, 5);
  assert.equal(payload.correct_first_try, 5);
  assert.equal(payload.wrong_attempts, 0);
  assert.equal(payload.hints_used, 0);
  assert.equal(payload.missed_conveyor, 0);
  assert.equal(payload.timeout_count, 0);
  assert.ok(payload.duration >= 1);
});

// ============================================================================
// TAHAP 7B NEW UNIT TESTS
// ============================================================================

test('7B Conveyor: max-1 requeue anti-infinite-loop, unique total_items, silent streak reset, auto-pacing & Lobby advice', () => {
  const longMathRec = makeGroupRecord(
    'q-conv-math',
    ['Persamaan Linear', 'Persamaan Kuadrat'],
    [
      {
        teks: 'Persamaan garis lurus dengan dua variabel $y = 2x + 3$ dan $x = 4$',
        kategori: 'Persamaan Linear',
      },
      {
        teks: 'Persamaan parabola dengan bentuk baku $ax^2 + bx + c = 0$ dan $a \\neq 0$',
        kategori: 'Persamaan Kuadrat',
      },
    ],
  );
  const rounds = extractAndBatchSortRounds([longMathRec], () => 0.3);
  const suitability = analyzePackConveyorSuitability(rounds);
  assert.equal(suitability.recommendRelaxed, true);
  assert.ok(suitability.reason && suitability.reason.includes('Mode Santai'));

  // Auto-pacing extends transit time for long/math cards compared to short cards
  const shortMs = computeConveyorTransitDurationMs('Sapi');
  const longMs = computeConveyorTransitDurationMs(rounds[0].items[0].text);
  assert.ok(longMs > shortMs + 4000);

  let state = createInitialSortState(
    {...DEFAULT_SORT_CONFIG, gameMode: 'conveyor'},
    rounds,
    1000,
  );
  assert.equal(state.totalUniqueItems, 2);

  // Tap-select 2nd card as TARGET AKTIF
  const secondItem = state.roundQueue[1];
  state = selectConveyorTargetItem(state, secondItem.itemId);
  assert.equal(getActiveSortItem(state)?.itemId, secondItem.itemId);

  // Build streak of 1 on secondItem -> score 100
  const hit = submitSortAttempt(state, secondItem.targetCategoryId, 1200);
  state = resolveFeedbackLock(hit.nextState, 1450);
  assert.equal(state.score, 100);
  assert.equal(state.streak, 1);

  // Remaining item missed ONCE -> requeued (max 1x), streak resets to 0, score stays 100 (no penalty!), totalUniqueItems stays 2
  const lastItem = state.roundQueue[0];
  state = handleConveyorItemMissed(state, lastItem.itemId, 2000);
  assert.equal(state.phase, 'playing');
  assert.equal(state.roundQueue.length, 1);
  assert.equal(state.missedConveyor, 1);
  assert.equal(state.streak, 0);
  assert.equal(state.score, 100);
  assert.equal(state.totalUniqueItems, 2);

  // Missed a SECOND time -> finalized to review, round ends cleanly (NO infinite loop!)
  state = handleConveyorItemMissed(state, lastItem.itemId, 3000);
  assert.equal(state.phase, 'finished');
  assert.equal(state.roundQueue.length, 0);
  assert.equal(state.missedConveyor, 2);
  assert.equal(state.missedForReviewIds.length, 1);
  assert.equal(state.totalUniqueItems, 2);
  assert.equal(state.score, 100);
});

test('7B Estafet Tim (Relay): wrong requeues fresh item on 2 categories, 400ms grace lock, combined class score & team winner', () => {
  const rec = makeGroupRecord(
    'q-relay-2cat',
    ['Perubahan Fisika', 'Perubahan Kimia'],
    [
      {teks: 'Es mencair', kategori: 'Perubahan Fisika'},
      {teks: 'Kertas dibakar', kategori: 'Perubahan Kimia'},
      {teks: 'Air menguap', kategori: 'Perubahan Fisika'},
      {teks: 'Besi berkarat', kategori: 'Perubahan Kimia'},
    ],
  );
  const rounds = extractAndBatchSortRounds([rec], () => 0.2);
  let state = createInitialSortState(
    {
      ...DEFAULT_SORT_CONFIG,
      gameMode: 'relay',
      teamNames: ['Tim Merah', 'Tim Biru'],
    },
    rounds,
    1000,
  );

  assert.equal(state.activeTeam, 'red');
  assert.equal(getFeedbackLockDurationMs(state), RELAY_TURN_LOCK_MS);

  // Tim Merah answers WRONG on item A -> must NOT stay on screen for Tim Biru (anti-free-answer!)
  const firstItem = getActiveSortItem(state)!;
  const wrongBasket = rounds[0].baskets.find(
    (b) => b.id !== firstItem.targetCategoryId,
  )!;
  const wrongRes = submitSortAttempt(state, wrongBasket.id, 1100);
  assert.equal(wrongRes.outcome, 'wrong');
  assert.equal(wrongRes.nextState.phase, 'wrong_lock');
  assert.equal(wrongRes.nextState.activeTeam, 'blue');
  // Rapid tap during 400ms grace lock MUST be ignored
  const clash = submitSortAttempt(
    wrongRes.nextState,
    firstItem.targetCategoryId,
    1200,
  );
  assert.equal(clash.outcome, 'ignored');
  state = resolveFeedbackLock(wrongRes.nextState, 1500);

  // Verify a DIFFERENT item is now served to Tim Biru, and firstItem was moved to queue back
  const nextItemForBlue = getActiveSortItem(state)!;
  assert.notEqual(nextItemForBlue.itemId, firstItem.itemId);
  assert.equal(
    state.roundQueue[state.roundQueue.length - 1].itemId,
    firstItem.itemId,
  );

  // Tim Biru answers correctly (+100) -> turn back to Tim Merah
  const blueHit = submitSortAttempt(
    state,
    nextItemForBlue.targetCategoryId,
    1700,
  );
  assert.equal(blueHit.outcome, 'correct');
  assert.equal(blueHit.pointsAwarded, 100);
  assert.equal(blueHit.nextState.teamScores.blue, 100);
  assert.equal(blueHit.nextState.teamScores.red, 0);
  assert.equal(blueHit.nextState.score, 100);
  assert.equal(blueHit.nextState.activeTeam, 'red');
  assert.equal(resolveRelayWinner(blueHit.nextState), 'right');
});

test('7B Teacher Hint: disabled on 2 categories, glows after 2x wrong on >=3 categories, self-success clears glow without hintsUsed, and fallback eliminates 1 wrong basket', () => {
  // Case A: 2 categories -> Hint strictly disabled
  const rec2 = makeGroupRecord(
    'q-2cat',
    ['A', 'B'],
    [
      {teks: '1', kategori: 'A'},
      {teks: '2', kategori: 'B'},
    ],
  );
  const state2 = createInitialSortState(
    DEFAULT_SORT_CONFIG,
    extractAndBatchSortRounds([rec2], () => 0.1),
  );
  assert.equal(canTriggerSortHint(state2), false);
  assert.equal(triggerSortHint(state2).triggered, false);

  // Case B: 3 categories WITHOUT text hint -> glows after 2x wrong, eliminates 1 wrong basket on click
  const rec3 = makeGroupRecord(
    'q-3cat',
    ['Herbivora', 'Karnivora', 'Omnivora'],
    [
      {teks: 'Sapi', kategori: 'Herbivora'},
      {teks: 'Harimau', kategori: 'Karnivora'},
      {teks: 'Ayam', kategori: 'Omnivora'},
    ],
  );
  let state3 = createInitialSortState(
    DEFAULT_SORT_CONFIG,
    extractAndBatchSortRounds([rec3], () => 0.1),
  );
  assert.equal(canTriggerSortHint(state3), true);

  const item1 = getActiveSortItem(state3)!;
  const wrongBaskets = state3.rounds[0].baskets.filter(
    (b) => b.id !== item1.targetCategoryId,
  );

  // 1st wrong -> no glow yet
  state3 = resolveFeedbackLock(
    submitSortAttempt(state3, wrongBaskets[0].id, 100).nextState,
    400,
  );
  assert.equal(state3.hintOfferSoftGlow, false);

  // 2nd wrong -> soft glow turns ON!
  state3 = resolveFeedbackLock(
    submitSortAttempt(state3, wrongBaskets[1].id, 500).nextState,
    800,
  );
  assert.equal(state3.hintOfferSoftGlow, true);

  // Edge Case: student solves 3rd attempt on their own -> glow clears & hintsUsed stays 0!
  state3 = resolveFeedbackLock(
    submitSortAttempt(state3, item1.targetCategoryId, 900).nextState,
    1200,
  );
  assert.equal(state3.hintOfferSoftGlow, false);
  assert.equal(state3.hintsUsed, 0);

  // Next item: teacher triggers Hint -> eliminates 1 wrong basket & increments hintsUsed
  const item2 = getActiveSortItem(state3)!;
  const hintRes = triggerSortHint(state3);
  assert.equal(hintRes.triggered, true);
  assert.equal(hintRes.kind, 'eliminate_basket');
  assert.ok(
    hintRes.eliminatedBasketId &&
      hintRes.eliminatedBasketId !== item2.targetCategoryId,
  );
  assert.equal(hintRes.nextState.hintsUsed, 1);
  // Attempting to tap or keyboard-select the eliminated basket is ignored
  const elimAttempt = submitSortAttempt(
    hintRes.nextState,
    hintRes.eliminatedBasketId!,
  );
  assert.equal(elimAttempt.outcome, 'ignored');
});

test('7B Round Timer & Keyboard Resolver: Pause freezes timer, 0ms triggers neutral round_timeout (+1 timeout_count), and Keyboard respects locks & overlays', () => {
  const rec = makeGroupRecord(
    'q-timer',
    ['Kat 1', 'Kat 2', 'Kat 3'],
    [
      {teks: 'A', kategori: 'Kat 1'},
      {teks: 'B', kategori: 'Kat 2'},
      {teks: 'C', kategori: 'Kat 3'},
    ],
  );
  let state = createInitialSortState(
    {...DEFAULT_SORT_CONFIG, timerSeconds: 45},
    extractAndBatchSortRounds([rec], () => 0.1),
    1000,
  );

  assert.equal(state.timerEnabled, true);
  assert.equal(state.roundRemainingMs, 45000);

  // Keyboard 1-3 valid, 4 invalid (only 3 baskets)
  assert.equal(resolveSortKeyboardAction(state, '1', false).type, 'select_basket');
  assert.equal(resolveSortKeyboardAction(state, '3', false).type, 'select_basket');
  assert.equal(resolveSortKeyboardAction(state, '4', false).type, 'none');
  // Confirm modal blocks 1-3, allows Escape
  assert.equal(resolveSortKeyboardAction(state, '1', true).type, 'none');
  assert.equal(resolveSortKeyboardAction(state, 'Escape', true).type, 'close_overlay');

  // Tick 15s -> 30s left
  state = tickSortTimer(state, 15000, 16000).nextState;
  assert.equal(state.roundRemainingMs, 30000);

  // Pause freezes exact ms AND blocks numeric keys
  state = togglePauseSort(state, 16000);
  assert.equal(state.phase, 'paused');
  assert.equal(resolveSortKeyboardAction(state, '1', false).type, 'none');
  assert.equal(resolveSortKeyboardAction(state, 'Escape', false).type, 'close_overlay');
  state = tickSortTimer(state, 10000, 26000).nextState;
  assert.equal(state.roundRemainingMs, 30000);

  // Resume & let remaining 30s expire -> neutral round_timeout, timeoutCount = 1, score stays 0 (no negative!)
  state = togglePauseSort(state, 26000);
  const timeoutRes = tickSortTimer(state, 30000, 56000);
  assert.equal(timeoutRes.timedOut, true);
  assert.equal(timeoutRes.nextState.phase, 'round_timeout');
  assert.equal(timeoutRes.nextState.timeoutCount, 1);
  assert.equal(timeoutRes.nextState.score, 0);
});

test('7B TTS LaTeX Sanitizer: reads Indonesian math/chemistry naturally and silently skips complex/raw backslash formulas', () => {
  assert.equal(
    sanitizeTextForIndonesianTts('$\\frac{3}{4} + \\frac{1}{2} = \\frac{5}{4}$'),
    '3 per 4 tambah 1 per 2 sama dengan 5 per 4',
  );
  assert.equal(
    sanitizeTextForIndonesianTts('$6 \\times 4 \\div 2 - 5$'),
    '6 kali 4 bagi 2 kurang 5',
  );
  assert.equal(
    sanitizeTextForIndonesianTts('Molekul air adalah $H_2O$ dan $CO_2$'),
    'Molekul air adalah H 2 O dan CO 2',
  );
  // Preserves normal Indonesian hyphenated words cleanly!
  assert.equal(
    sanitizeTextForIndonesianTts('Hewan Pemakan Buah-Buahan'),
    'Hewan Pemakan Buah-Buahan',
  );
  // Complex nested root/matrix formulas -> silent safe skip (NEVER speaks "backslash"!)
  assert.equal(
    sanitizeTextForIndonesianTts('$\\sqrt{\\frac{x^2+1}{y}}$'),
    '',
  );
  assert.equal(
    sanitizeTextForIndonesianTts('$\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}$'),
    '',
  );
});
