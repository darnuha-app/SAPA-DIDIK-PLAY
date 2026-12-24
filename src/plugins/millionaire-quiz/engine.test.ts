import assert from 'node:assert/strict';
import test from 'node:test';
import type {QuestionItemRecord} from '../../sdk';
import {
  DEFAULT_MILLIONAIRE_CONFIG,
  MILLIONAIRE_GAME_ID,
  SUMMIT_ALTITUDE_MDPL,
  adjustAskClassVote,
  advanceToNextPos,
  applyFiftyFifty,
  applyHintOrSwap,
  buildMillionaireSessionScorePayload,
  buildMountainLadder,
  closeAskClass,
  computeAskClassPercentages,
  computeMillionaireActiveDurationSeconds,
  createInitialMillionaireState,
  extractPlayableMountainQuestions,
  findCorrectOptionIndex,
  getFiftyFiftyAvailability,
  getHintOrSwapAvailability,
  getSecuredSafeHavenAltitude,
  lockSelectedAnswer,
  openAskClass,
  resolveAnswerReveal,
  resolveMillionaireKeyboardAction,
  resolveMillionaireTeamWinner,
  selectOption,
  simulateAskClassPoll,
  tickQuestionTimer,
  togglePauseMillionaire,
  walkAwaySafe,
  type MillionaireQuestion,
} from './engine';

function makePgRecord(
  id: string,
  order: number,
  options: string[],
  correct: string,
  difficulty?: string,
): QuestionItemRecord {
  return {
    id,
    packId: 'pack-test',
    questionType: 'pilihan_ganda',
    order,
    prompt: `Soal ${id}`,
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: `Pembahasan ${id}`,
    payload: {
      opsi: options,
      kunci: correct,
      ...(difficulty ? {difficulty} : {}),
    },
    mediaRefs: [],
    updatedAt: 1000,
  };
}

function makeBoolRecord(
  id: string,
  order: number,
  correct: 'Benar' | 'Salah',
  difficulty?: string,
): QuestionItemRecord {
  return {
    id,
    packId: 'pack-test',
    questionType: 'boolean',
    order,
    prompt: `Pernyataan ${id}`,
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: `Pembahasan ${id}`,
    payload: {
      label_benar: 'Benar',
      label_salah: 'Salah',
      kunci: correct,
      ...(difficulty ? {difficulty} : {}),
    },
    mediaRefs: [],
    updatedAt: 1000,
  };
}

function makeSyntheticQuestions(count: number): MillionaireQuestion[] {
  const list: MillionaireQuestion[] = [];
  for (let i = 1; i <= count; i++) {
    list.push({
      id: `q-${i}`,
      tipe: 'pilihan_ganda',
      pertanyaan: `Pertanyaan Pos ${i}`,
      options: [
        {letter: 'A', label: `Opsi A${i}`, value: `A${i}`},
        {letter: 'B', label: `Opsi B${i}`, value: `B${i}`},
        {letter: 'C', label: `Opsi C${i}`, value: `C${i}`},
        {letter: 'D', label: `Opsi D${i}`, value: `D${i}`},
      ],
      correctValue: `B${i}`,
      visualType: 'none',
      visualContent: '',
      audioType: 'none',
      audioContent: '',
      enableTts: false,
      pembahasan: '',
      difficultyRank: null,
    });
  }
  return list;
}

test('buildMountainLadder builds 10 Pos (Safe Haven 3 & 6) and 15 Pos (Safe Haven 5 & 10) reaching 3.676 MDPL', () => {
  const ladder10 = buildMountainLadder(10, 12);
  assert.equal(ladder10.length, 10);
  assert.equal(ladder10[0].altitude, 300);
  assert.equal(ladder10[9].altitude, SUMMIT_ALTITUDE_MDPL);
  assert.equal(ladder10[9].isSummit, true);
  assert.deepEqual(
    ladder10.filter((r) => r.isSafeHaven).map((r) => r.level),
    [3, 6],
  );

  const ladder15 = buildMountainLadder(15, 20);
  assert.equal(ladder15.length, 15);
  assert.equal(ladder15[14].altitude, SUMMIT_ALTITUDE_MDPL);
  assert.deepEqual(
    ladder15.filter((r) => r.isSafeHaven).map((r) => r.level),
    [5, 10],
  );
});

test('buildMountainLadder auto-adapts short packs (5–8 questions) without duplicates or empty rungs', () => {
  for (const count of [2, 5, 6, 7, 8]) {
    const ladder = buildMountainLadder(10, count);
    assert.equal(ladder.length, count);
    assert.equal(ladder[count - 1].altitude, SUMMIT_ALTITUDE_MDPL);
    assert.equal(ladder[count - 1].isSummit, true);
    for (let i = 1; i < ladder.length; i++) {
      assert.ok(
        ladder[i].altitude > ladder[i - 1].altitude,
        `Altitudes must strictly ascend for pack size ${count}`,
      );
    }
    const safeLevels = ladder.filter((r) => r.isSafeHaven).map((r) => r.level);
    assert.ok(
      safeLevels.length >= 1 && safeLevels.every((lvl) => lvl < count),
      `Safe havens for size ${count} must sit strictly below summit`,
    );
  }
});

test('extractPlayableMountainQuestions adapts boolean to A/B, ignores non-supported types, and orders difficulty safely', () => {
  const records: QuestionItemRecord[] = [
    {
      ...makePgRecord('pair-ignored', 1, ['1', '2'], '1'),
      questionType: 'pair',
    },
    makePgRecord('q-hard', 2, ['1', '2', '3', '4'], '4', 'hard'),
    makeBoolRecord('q-easy', 3, 'Benar', 'easy'),
    makePgRecord('q-med', 4, ['a', 'b', 'c', 'd'], 'a', 'medium'),
  ];

  const extracted = extractPlayableMountainQuestions(records);
  assert.equal(extracted.length, 3);
  assert.deepEqual(
    extracted.map((q) => q.id),
    ['q-easy', 'q-med', 'q-hard'],
  );
  assert.equal(extracted[0].options.length, 2);
  assert.equal(extracted[0].options[0].letter, 'A');
  assert.equal(extracted[0].options[0].label, 'Benar');
  assert.equal(extracted[0].options[1].letter, 'B');
  assert.equal(extracted[0].options[1].label, 'Salah');

  // When no difficulty tags exist, preserve exact pack order
  const untagged = extractPlayableMountainQuestions([
    makePgRecord('first', 1, ['x', 'y'], 'x'),
    makeBoolRecord('second', 2, 'Salah'),
  ]);
  assert.deepEqual(
    untagged.map((q) => q.id),
    ['first', 'second'],
  );
});

test('Safe Haven calculation awards last passed Safe Haven on WRONG answer (or 0 before first Safe Haven)', () => {
  const questions = makeSyntheticQuestions(10);
  let state = createInitialMillionaireState(DEFAULT_MILLIONAIRE_CONFIG, questions, 1000);

  // Wrong at Pos 1 (before Pos 3 safe haven) -> 0 MDPL
  let sel = selectOption(state, 0); // wrong (correct is idx 1)
  let lock = lockSelectedAnswer(sel.nextState);
  let rev = resolveAnswerReveal(lock.nextState, 5000);
  assert.equal(rev.outcome, 'wrong');
  assert.equal(rev.nextState.endStatus, 'WRONG');
  assert.equal(rev.nextState.pointsEarned, 0);

  // Pass Pos 1, 2, 3 (Safe Haven 1 = 900 MDPL), then fail at Pos 5 -> keeps 900 MDPL
  state = createInitialMillionaireState(
    {requestedLadderSize: 10, confirmationMode: 'direct'},
    questions,
    1000,
  );
  for (let pos = 1; pos <= 4; pos++) {
    state = selectOption(state, 1).nextState; // correct
    state = resolveAnswerReveal(state, 1000 + pos * 1000).nextState;
    state = advanceToNextPos(state);
  }
  assert.equal(state.reachedLevel, 4);
  assert.equal(getSecuredSafeHavenAltitude(state.ladder, state.reachedLevel), 900);

  // Fail at Pos 5
  state = selectOption(state, 0).nextState;
  const wrongPos5 = resolveAnswerReveal(state, 9000);
  assert.equal(wrongPos5.outcome, 'wrong');
  assert.equal(wrongPos5.nextState.pointsEarned, 900);
  assert.equal(wrongPos5.nextState.endStatus, 'WRONG');
});

test('50:50 removes 2 wrong options, blocks reuse, and safely disables on < 4 options without consuming lifeline', () => {
  const twoOptQ: MillionaireQuestion = {
    id: 'bool-1',
    tipe: 'boolean',
    pertanyaan: '2 + 2 = 4',
    options: [
      {letter: 'A', label: 'Benar', value: 'Benar'},
      {letter: 'B', label: 'Salah', value: 'Salah'},
    ],
    correctValue: 'Benar',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: '',
    difficultyRank: null,
  };
  const fourOptQ = makeSyntheticQuestions(1)[0];

  let state = createInitialMillionaireState(
    {requestedLadderSize: 10, confirmationMode: 'direct'},
    [twoOptQ, fourOptQ],
    1000,
  );

  // On Pos 1 (2 options): 50:50 MUST be unavailable and NOT consumed
  const avail1 = getFiftyFiftyAvailability(state);
  assert.equal(avail1.available, false);
  assert.equal(avail1.used, false);
  assert.equal(avail1.reason, 'Perlu 4 opsi');
  const attempt1 = applyFiftyFifty(state);
  assert.equal(attempt1.applied, false);
  assert.equal(attempt1.nextState.lifelinesUsed.length, 0);

  // Advance to Pos 2 (4 options): 50:50 works cleanly
  state = selectOption(state, 0).nextState;
  state = resolveAnswerReveal(state, 2000).nextState;
  state = advanceToNextPos(state);

  const avail2 = getFiftyFiftyAvailability(state);
  assert.equal(avail2.available, true);
  const attempt2 = applyFiftyFifty(state, () => 0.42);
  assert.equal(attempt2.applied, true);
  assert.equal(attempt2.nextState.eliminatedOptionIndices.length, 2);
  assert.equal(
    attempt2.nextState.eliminatedOptionIndices.includes(1), // correct index is 1
    false,
    '50:50 must never eliminate the correct answer',
  );
  assert.deepEqual(attempt2.nextState.lifelinesUsed, ['fifty_fifty']);

  // Eliminated option taps are ignored
  const eliminatedIdx = attempt2.nextState.eliminatedOptionIndices[0];
  assert.equal(selectOption(attempt2.nextState, eliminatedIdx).action, 'ignored');

  // Re-using 50:50 is blocked
  assert.equal(applyFiftyFifty(attempt2.nextState).applied, false);
});

test('Rapid-tap lock during revealing blocks options, 50:50, and Walk Away; Walk Away secures previous rung', () => {
  const questions = makeSyntheticQuestions(3);
  let state = createInitialMillionaireState(DEFAULT_MILLIONAIRE_CONFIG, questions, 1000);

  // Confirm mode: first tap highlights Amber, second tap on same option locks
  const firstTap = selectOption(state, 1);
  assert.equal(firstTap.action, 'selected');
  assert.equal(firstTap.nextState.phase, 'playing');

  const secondTap = selectOption(firstTap.nextState, 1);
  assert.equal(secondTap.action, 'locked');
  assert.equal(secondTap.nextState.phase, 'revealing');

  // While 'revealing', rapid taps on another option, 50:50, or Walk Away MUST be rejected
  assert.equal(selectOption(secondTap.nextState, 2).action, 'ignored');
  assert.equal(applyFiftyFifty(secondTap.nextState).applied, false);
  assert.equal(walkAwaySafe(secondTap.nextState, 2500).walkedAway, false);

  // Resolve Pos 1 correct -> advance to Pos 2 -> Walk Away keeps Pos 1 altitude
  const resolved1 = resolveAnswerReveal(secondTap.nextState, 3000);
  assert.equal(resolved1.outcome, 'correct');
  const pos2 = advanceToNextPos(resolved1.nextState);
  const pos1Alt = pos2.ladder[0].altitude;

  const walked = walkAwaySafe(pos2, 6000);
  assert.equal(walked.walkedAway, true);
  assert.equal(walked.nextState.endStatus, 'WALK_AWAY');
  assert.equal(walked.nextState.pointsEarned, pos1Alt);

  // Build session_scores payload and verify mandatory Tahap 6A fields
  const payload = buildMillionaireSessionScorePayload(
    walked.nextState,
    {
      id: 'pack-smp-1',
      level: 'SMP',
      kelas: '8',
      phase: 'D',
      subject: 'IPA',
    },
    'ifp',
    6000,
  );

  assert.equal(payload.game_id, MILLIONAIRE_GAME_ID);
  assert.equal(payload.package_id, 'pack-smp-1');
  assert.equal(payload.phase, 'D');
  assert.equal(payload.subject, 'IPA');
  assert.equal(payload.device_class, 'ifp');
  assert.equal(payload.ladder_size, 3);
  assert.equal(payload.reached_level, 1);
  assert.equal(payload.points_earned, pos1Alt);
  assert.equal(payload.end_status, 'WALK_AWAY');
  assert.deepEqual(payload.lifelines_used, []);
  assert.equal(payload.duration, 5);
});

// ======================== TAHAP 6B V1.1 UNIT TESTS ========================

test('6B Tanya Kelas: handles manual +/- votes, honest simulation, < 4 options (boolean), and locks after use', () => {
  const boolQ: MillionaireQuestion = {
    id: 'bool-poll',
    tipe: 'boolean',
    pertanyaan: 'Air mendidih pada 100 derajat C di permukaan laut.',
    options: [
      {letter: 'A', label: 'Benar', value: 'Benar'},
      {letter: 'B', label: 'Salah', value: 'Salah'},
    ],
    correctValue: 'Benar',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: '',
    difficultyRank: null,
  };

  let state = createInitialMillionaireState(
    {requestedLadderSize: 10, confirmationMode: 'confirm', timerSeconds: 30},
    [boolQ],
    1000,
  );

  // Open Tanya Kelas on a 2-option boolean question -> strictly 2 bars (no phantom C/D)
  const opened = openAskClass(state);
  assert.equal(opened.opened, true);
  state = opened.nextState;
  assert.equal(state.askClassOpen, true);
  assert.equal(state.askClassVotes.length, 2);
  assert.deepEqual(state.lifelinesUsed, ['ask_class']);

  // Timer MUST freeze while Tanya Kelas is open
  const tickedOpen = tickQuestionTimer(state, 10000, 11000);
  assert.equal(tickedOpen.timedOut, false);
  assert.equal(tickedOpen.nextState.remainingTimerMs, 30000);

  // Teacher manual +/- votes calculate accurate percentages
  state = adjustAskClassVote(state, 0, 3);
  state = adjustAskClassVote(state, 1, 1);
  assert.deepEqual(state.askClassVotes, [3, 1]);
  assert.deepEqual(computeAskClassPercentages(state.askClassVotes), [75, 25]);
  assert.equal(state.askClassSimulated, false);

  // Simulation mode marks askClassSimulated = true and stays strictly 2 bars
  state = simulateAskClassPoll(state, () => 0.5);
  assert.equal(state.askClassSimulated, true);
  assert.equal(state.askClassVotes.length, 2);
  assert.equal(
    state.askClassVotes.reduce((a, b) => a + b, 0),
    20,
  );

  // Close -> locked for rest of session and timer resumes ticking
  state = closeAskClass(state);
  assert.equal(state.askClassOpen, false);
  assert.equal(openAskClass(state).opened, false);
  const tickedAfter = tickQuestionTimer(state, 5000, 16000);
  assert.equal(tickedAfter.nextState.remainingTimerMs, 25000);
});

test('6B Petunjuk / Ganti Soal: shows hint first, swaps reserve question (resetting 50:50 mask but keeping 50:50 locked), or disables (Habis)', () => {
  // Case 1: Question has hint metadata -> displays hint without swapping
  const hintedQ: MillionaireQuestion = {
    ...makeSyntheticQuestions(1)[0],
    id: 'q-hinted',
    hint: 'Perhatikan satuan pada rumus luas segitiga.',
  };
  let s1 = createInitialMillionaireState(DEFAULT_MILLIONAIRE_CONFIG, [hintedQ], 1000);
  assert.equal(getHintOrSwapAvailability(s1).mode, 'hint');
  const res1 = applyHintOrSwap(s1);
  assert.equal(res1.applied, true);
  assert.equal(res1.mode, 'hint');
  assert.equal(res1.nextState.activeHintText, 'Perhatikan satuan pada rumus luas segitiga.');
  assert.deepEqual(res1.nextState.lifelinesUsed, ['hint_or_swap']);

  // Case 2: No hint, pack has 11 questions on 10 Pos ladder -> 1 reserve question available!
  // Use 50:50 FIRST, then swap -> replacement question must have full 4 options (eliminatedOptionIndices = []),
  // while 50:50 stays locked in lifelinesUsed!
  const elevenQs = makeSyntheticQuestions(11);
  let s2 = createInitialMillionaireState(
    {requestedLadderSize: 10, confirmationMode: 'confirm', timerSeconds: 45},
    elevenQs,
    1000,
  );
  assert.equal(s2.reserveQuestions.length, 1);
  s2 = applyFiftyFifty(s2, () => 0.3).nextState;
  assert.equal(s2.eliminatedOptionIndices.length, 2);
  assert.deepEqual(s2.lifelinesUsed, ['fifty_fifty']);

  assert.equal(getHintOrSwapAvailability(s2).mode, 'swap');
  const swapped = applyHintOrSwap(s2);
  assert.equal(swapped.applied, true);
  assert.equal(swapped.mode, 'swap');
  assert.equal(swapped.nextState.questions[0].id, 'q-11');
  assert.equal(swapped.nextState.eliminatedOptionIndices.length, 0);
  assert.equal(swapped.nextState.currentStepIndex, 0);
  assert.deepEqual(swapped.nextState.lifelinesUsed, ['fifty_fifty', 'hint_or_swap']);
  assert.equal(getFiftyFiftyAvailability(swapped.nextState).used, true);

  // Case 3: No hint AND no reserve questions -> disabled with '(Habis)' before use, 0 lifelines consumed
  const exactTen = makeSyntheticQuestions(10);
  const s3 = createInitialMillionaireState(DEFAULT_MILLIONAIRE_CONFIG, exactTen, 1000);
  const avail3 = getHintOrSwapAvailability(s3);
  assert.equal(avail3.available, false);
  assert.equal(avail3.mode, 'exhausted');
  assert.equal(avail3.reason, '(Habis)');
  const attempt3 = applyHintOrSwap(s3);
  assert.equal(attempt3.applied, false);
  assert.equal(attempt3.nextState.lifelinesUsed.length, 0);
});

test('6B Deterministic Timer: Pause freezes exact ms, TIMEOUT at 0ms secures Safe Haven & blocks simultaneous Lock/WalkAway', () => {
  const qs = makeSyntheticQuestions(10);
  let state = createInitialMillionaireState(
    {requestedLadderSize: 10, confirmationMode: 'direct', timerSeconds: 30},
    qs,
    1000,
  );

  // Climb past Safe Haven 1 (Pos 3 = 900 MDPL)
  for (let pos = 1; pos <= 3; pos++) {
    state = selectOption(state, 1).nextState;
    state = resolveAnswerReveal(state, 1000 + pos * 1000).nextState;
    state = advanceToNextPos(state);
  }
  assert.equal(state.reachedLevel, 3);
  assert.equal(state.remainingTimerMs, 30000);

  // Tick 12s -> 18s left, then Pause -> tick 20s must stay frozen at 18s
  state = tickQuestionTimer(state, 12000, 16000).nextState;
  assert.equal(state.remainingTimerMs, 18000);

  state = togglePauseMillionaire(state);
  assert.equal(state.phase, 'paused');
  assert.equal(tickQuestionTimer(state, 20000, 36000).nextState.remainingTimerMs, 18000);

  // Resume and expire remaining 18s -> deterministic TIMEOUT with 900 MDPL Safe Haven
  state = togglePauseMillionaire(state);
  assert.equal(state.phase, 'playing');
  const expired = tickQuestionTimer(state, 18000, 54000);
  assert.equal(expired.timedOut, true);
  assert.equal(expired.nextState.phase, 'finished');
  assert.equal(expired.nextState.endStatus, 'TIMEOUT');
  assert.equal(expired.nextState.pointsEarned, 900);
  assert.equal(expired.nextState.timeoutCount, 1);

  // Simultaneous option click, lock, or walk-away AFTER timeout MUST be rejected (single end status)
  assert.equal(selectOption(expired.nextState, 1).action, 'ignored');
  assert.equal(lockSelectedAnswer(expired.nextState).locked, false);
  assert.equal(walkAwaySafe(expired.nextState, 54000).walkedAway, false);

  const payload = buildMillionaireSessionScorePayload(
    expired.nextState,
    {id: 'pack-t', level: 'SMP', kelas: '8', phase: 'D', subject: 'IPA'},
    'laptop',
    54000,
  );
  assert.equal(payload.end_status, 'TIMEOUT');
  assert.equal(payload.timeout_count, 1);
  assert.equal(payload.points_earned, 900);
});

test('6B Keyboard Resolver: maps A-D/Enter/1/2/3/P/Esc cleanly and blocks inputs behind overlays & during revealing', () => {
  const qs = makeSyntheticQuestions(4);
  let state = createInitialMillionaireState(DEFAULT_MILLIONAIRE_CONFIG, qs, 1000);

  // Playing: A-D select, 1/2/3 lifelines, P/Space pause
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: 'b',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'select_option', optionIndex: 1},
  );
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: '1',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'use_fifty_fifty'},
  );
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: '2',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'open_ask_class'},
  );
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: '3',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'use_hint_or_swap'},
  );

  // Space ignored when focus is on a button/input
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: ' ',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: true,
    }),
    {type: 'none'},
  );

  // When Tanya Kelas overlay is open: A/B/C/D MUST be blocked; Esc closes overlay!
  const askState = openAskClass(state).nextState;
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: 'a',
      state: askState,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'none'},
  );
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: 'Escape',
      state: askState,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'close_ask_class'},
  );

  // During revealing phase: ALL shortcuts strictly locked
  const revealingState = selectOption(selectOption(state, 1).nextState, 1).nextState;
  assert.equal(revealingState.phase, 'revealing');
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: 'Escape',
      state: revealingState,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'none'},
  );
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: 'a',
      state: revealingState,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'none'},
  );
});

test('local_teams mode alternates turns, gives each team independent lifelines, continues after wrong/timeout, and scores winner accurately', () => {
  const questions = makeSyntheticQuestions(4);
  let state = createInitialMillionaireState(
    {
      playMode: 'local_teams',
      teamNames: ['Regu Elang', 'Regu Rajawali'],
      requestedLadderSize: 10,
      confirmationMode: 'direct',
      timerSeconds: 30,
    },
    questions,
    1000,
  );

  assert.equal(state.playMode, 'local_teams');
  assert.deepEqual(state.teamNames, ['Regu Elang', 'Regu Rajawali']);
  assert.equal(state.activeTeamIndex, 0);

  // Regu Elang uses 50:50 on Pos 1, answers correctly
  const ff0 = applyFiftyFifty(state, () => 0.1);
  assert.equal(ff0.applied, true);
  state = ff0.nextState;
  assert.equal(getFiftyFiftyAvailability(state).used, true);

  state = selectOption(state, 1).nextState; // B1 (correct)
  const r1 = resolveAnswerReveal(state, 5000);
  assert.equal(r1.outcome, 'correct');
  state = r1.nextState;
  assert.ok(state.teamPoints[0] > 0);
  assert.equal(state.teamCorrectCounts[0], 1);

  // Advance to Pos 2 -> turn switches to Regu Rajawali (index 1) whose 50:50 is still fresh!
  state = advanceToNextPos(state);
  assert.equal(state.activeTeamIndex, 1);
  assert.equal(getFiftyFiftyAvailability(state).available, true);
  assert.equal(getFiftyFiftyAvailability(state).used, false);

  // Regu Rajawali times out on Pos 2 -> enters review (correct_wait) instead of ending entire game!
  const timeoutPos2 = tickQuestionTimer(state, 30000, 12000);
  assert.equal(timeoutPos2.timedOut, true);
  state = timeoutPos2.nextState;
  assert.equal(state.phase, 'correct_wait');
  assert.equal(state.lastRoundOutcome, 'timeout');
  assert.equal(state.teamPoints[1], 0);

  // Advance to Pos 3 -> Regu Elang answers wrong -> still continues to Pos 4!
  state = advanceToNextPos(state);
  assert.equal(state.activeTeamIndex, 0);
  state = selectOption(state, 0).nextState; // A3 (wrong)
  const r3 = resolveAnswerReveal(state, 18000);
  assert.equal(r3.outcome, 'wrong');
  state = r3.nextState;
  assert.equal(state.phase, 'correct_wait');
  assert.equal(state.lastRoundOutcome, 'wrong');

  // Final Pos 4 -> Regu Rajawali answers correctly -> game finishes, winner compared!
  state = advanceToNextPos(state);
  assert.equal(state.activeTeamIndex, 1);
  state = selectOption(state, 1).nextState; // B4 (correct)
  const r4 = resolveAnswerReveal(state, 25000);
  state = r4.nextState;
  assert.equal(state.phase, 'finished');
  assert.equal(state.endStatus, 'WINNER');
  assert.ok(state.teamPoints[1] > state.teamPoints[0]);
  assert.equal(resolveMillionaireTeamWinner(state), 'right');

  const payload = buildMillionaireSessionScorePayload(
    state,
    {
      id: 'pack-team',
      level: 'SMP',
      kelas: '8',
      phase: 'D',
      subject: 'IPA',
    },
    'laptop',
    25000,
  );
  assert.deepEqual(payload.team_names, ['Regu Elang', 'Regu Rajawali']);
  assert.equal(payload.team_size, 2);
  assert.equal(payload.winner, 'right');
});

test('pause and Tanya Kelas intervals are excluded from active session duration', () => {
  const questions = makeSyntheticQuestions(2);
  let state = createInitialMillionaireState(
    {
      playMode: 'solo',
      requestedLadderSize: 10,
      confirmationMode: 'direct',
      timerSeconds: 0,
    },
    questions,
    10_000, // started at 10s
  );

  // Pause for 120 seconds (15_000 -> 135_000)
  state = togglePauseMillionaire(state, 15_000);
  assert.equal(state.pausedAtMs, 15_000);
  state = togglePauseMillionaire(state, 135_000);
  assert.equal(state.pausedAtMs, null);
  assert.equal(state.accumulatedPauseMs, 120_000);

  // Open Tanya Kelas for 30 seconds (140_000 -> 170_000)
  state = openAskClass(state, 140_000).nextState;
  state = closeAskClass(state, 170_000);
  assert.equal(state.accumulatedPauseMs, 150_000);

  // Finish at 180_000 -> raw elapsed 170s, paused 150s => active duration = 20s!
  const walked = walkAwaySafe(state, 180_000).nextState;
  assert.equal(computeMillionaireActiveDurationSeconds(walked), 20);
});

test('keyboard resolver supports options E/F and boolean normalizes legacy true/false keys', () => {
  const fiveOptionQuestion: MillionaireQuestion = {
    id: 'q-5opt',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Soal SMA 5 opsi',
    options: [
      {letter: 'A', label: '1', value: '1'},
      {letter: 'B', label: '2', value: '2'},
      {letter: 'C', label: '3', value: '3'},
      {letter: 'D', label: '4', value: '4'},
      {letter: 'E', label: '5', value: '5'},
    ],
    correctValue: '5',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: '',
    difficultyRank: null,
  };
  const state = createInitialMillionaireState(
    DEFAULT_MILLIONAIRE_CONFIG,
    [fiveOptionQuestion],
    1000,
  );

  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: 'e',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'select_option', optionIndex: 4},
  );
  // F is out of bounds for 5-option question
  assert.deepEqual(
    resolveMillionaireKeyboardAction({
      key: 'f',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'none'},
  );

  const legacyBoolQuestion: MillionaireQuestion = {
    id: 'q-bool-legacy',
    tipe: 'boolean',
    pertanyaan: 'Matahari terbit dari timur.',
    options: [
      {letter: 'A', label: 'Fakta', value: 'Fakta'},
      {letter: 'B', label: 'Opini', value: 'Opini'},
    ],
    correctValue: 'false',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: '',
    difficultyRank: null,
  };
  assert.equal(findCorrectOptionIndex(legacyBoolQuestion), 1);
});
