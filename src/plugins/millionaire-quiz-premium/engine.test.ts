import assert from 'node:assert/strict';
import test from 'node:test';
import type {QuestionItemRecord} from '../../sdk';
import {
  DEFAULT_MILLIONAIRE_PRO_CONFIG,
  DEFAULT_WRONG_PENALTY_SECONDS,
  MILLIONAIRE_PRO_GAME_ID,
  SUMMIT_ALTITUDE_MDPL,
  adjustAskClassVote,
  advanceToNextTurn,
  applyFiftyFifty,
  applyHintOrSwap,
  buildMillionaireProSessionScorePayload,
  buildMountainLadder,
  closeAskClass,
  computeAskClassPercentages,
  computeSafeHavenLevels,
  countSkippedMultiSelectMountainQuestions,
  createInitialMillionaireProState,
  extractPlayableMountainQuestions,
  getFiftyFiftyAvailability,
  getHintOrSwapAvailability,
  getSecuredSafeHavenAltitude,
  getSharedPromptSnapshot,
  getTeamCurrentQuestion,
  getTeamEliminatedOptions,
  getTeamPenaltyRemainingMs,
  getTeamTurnStatus,
  inspectAndExtractPlayableMountainQuestions,
  isIndependentRaceMode,
  lockSelectedAnswer,
  normalizeWrongPenaltySeconds,
  openAskClass,
  resolveAnswerReveal,
  resolveMillionaireProKeyboardAction,
  selectOption,
  setAtmospherePreference,
  simulateAskClassPoll,
  tickIndependentRacePenalties,
  tickQuestionTimer,
  togglePauseMillionairePro,
  walkAwaySafe,
  type PlayableMountainQuestion,
} from './engine';

function makePgRecord(
  id: string,
  order: number,
  options: string[],
  correct: string,
  extraPayload: Record<string, unknown> = {},
): QuestionItemRecord {
  return {
    id,
    packId: 'pack-pro-test',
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
      ...extraPayload,
    },
    mediaRefs: [],
    updatedAt: 1000,
  };
}

function makeBoolRecord(
  id: string,
  order: number,
  correct: 'Benar' | 'Salah',
  extraPayload: Record<string, unknown> = {},
): QuestionItemRecord {
  return {
    id,
    packId: 'pack-pro-test',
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
      ...extraPayload,
    },
    mediaRefs: [],
    updatedAt: 1000,
  };
}

function makeSyntheticQuestions(count: number): PlayableMountainQuestion[] {
  const list: PlayableMountainQuestion[] = [];
  for (let i = 1; i <= count; i++) {
    list.push({
      id: `q-pro-${i}`,
      tipe: 'pilihan_ganda',
      pertanyaan: `Pertanyaan Ekspedisi Pos ${i}`,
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
      pembahasan: `Pembahasan Pos ${i}`,
      difficultyRank: null,
    });
  }
  return list;
}

test('TAHAP 2: buildMountainLadder(N) for N = 1, 2, 3, 5, 10, 15 has 0 duplicate IDs, strictly ascending MDPL, and Safe Haven < N', () => {
  const mandatorySizes = [1, 2, 3, 5, 10, 15];

  for (const n of mandatorySizes) {
    const ladder = buildMountainLadder(n);
    assert.equal(ladder.length, n, `Jumlah pos wajib tepat ${n}`);

    // Zero duplicate pos IDs & sequential 1..N levels
    const idSet = new Set(ladder.map((node) => node.id));
    assert.equal(idSet.size, n, `Ditemukan duplikasi ID pos pada N=${n}`);
    assert.deepEqual(
      ladder.map((node) => node.id),
      Array.from({length: n}, (_, idx) => `pos-${idx + 1}`),
    );
    assert.deepEqual(
      ladder.map((node) => node.level),
      Array.from({length: n}, (_, idx) => idx + 1),
    );

    // Strictly ascending altitudes ending at 3.676 MDPL
    for (let i = 1; i < ladder.length; i++) {
      assert.ok(
        ladder[i].altitude > ladder[i - 1].altitude,
        `Ketinggian MDPL harus naik ketat pada N=${n}, pos=${i + 1}`,
      );
    }
    assert.equal(ladder[n - 1].altitude, SUMMIT_ALTITUDE_MDPL);
    assert.equal(ladder[n - 1].isSummit, true);
    assert.equal(
      ladder.filter((node) => node.isSummit).length,
      1,
      `Hanya 1 puncak yang diperbolehkan pada N=${n}`,
    );

    // Every Safe Haven MUST be strictly < N and NEVER on Summit
    const safeLevels = ladder.filter((node) => node.isSafeHaven).map((node) => node.level);
    assert.equal(ladder[n - 1].isSafeHaven, false, `Puncak (N=${n}) dilarang menjadi Titik Aman`);
    for (const lvl of safeLevels) {
      assert.ok(lvl >= 1 && lvl < n, `Titik Aman ${lvl} harus < ${n}`);
    }
  }

  // Exact Safe Haven expectations per specification
  assert.deepEqual(computeSafeHavenLevels(1), []);
  assert.deepEqual(computeSafeHavenLevels(2), [1]);
  assert.deepEqual(computeSafeHavenLevels(3), [1]);
  assert.deepEqual(computeSafeHavenLevels(5), [2]);
  assert.deepEqual(computeSafeHavenLevels(10), [3, 6]);
  assert.deepEqual(computeSafeHavenLevels(15), [5, 10]);

  // Additional edge cases (0, negative, NaN, large N=20)
  assert.deepEqual(buildMountainLadder(0), []);
  assert.deepEqual(buildMountainLadder(-4), []);
  assert.deepEqual(buildMountainLadder(Number.NaN), []);
  const ladder20 = buildMountainLadder(20);
  assert.equal(ladder20.length, 20);
  assert.equal(new Set(ladder20.map((r) => r.id)).size, 20);
  assert.equal(ladder20[19].altitude, SUMMIT_ALTITUDE_MDPL);
  assert.ok(ladder20.filter((r) => r.isSafeHaven).every((r) => r.level < 20));
});

test('TAHAP 2: extractPlayableMountainQuestions guards against PG Kompleks, unsupported types, malformed records, and duplicate IDs', () => {
  const records: QuestionItemRecord[] = [
    // PG Kompleks (multi-select) -> MUST be skipped cleanly
    makePgRecord('pg-kompleks-1', 1, ['A', 'B', 'C', 'D'], 'A', {
      kunci_ganda: ['A', 'C'],
      tipe_pilihan: 'kompleks',
    }),
    // Unsupported question types -> MUST be skipped cleanly
    {
      ...makePgRecord('pair-1', 2, ['1', '2'], '1'),
      questionType: 'pair',
    },
    {
      ...makePgRecord('seq-1', 3, ['1', '2'], '1'),
      questionType: 'sequence',
    },
    // Malformed PG (< 2 valid options) -> skipped cleanly
    makePgRecord('malformed-1', 4, ['Tunggal', '   '], 'Tunggal'),
    // Valid hard, easy boolean, medium PG, and duplicate ID PG
    makePgRecord('q-hard', 5, ['1', '2', '3', '4'], '4', {
      difficulty: 'hard',
      hint: 'Periksa pangkat dua.',
    }),
    makeBoolRecord('q-easy', 6, 'Benar', {difficulty: 'easy'}),
    makePgRecord('q-dup', 7, ['X', 'Y', 'Z', 'W'], 'Y', {difficulty: 'medium'}),
    makePgRecord('q-dup', 8, ['P', 'Q', 'R', 'S'], 'P', {difficulty: 'medium'}),
  ];

  assert.equal(countSkippedMultiSelectMountainQuestions(records), 1);

  const report = inspectAndExtractPlayableMountainQuestions(records);
  assert.equal(report.totalRecords, 8);
  assert.equal(report.skippedMultiSelectCount, 1);
  assert.equal(report.skippedUnsupportedTypeCount, 2);
  assert.equal(report.skippedMalformedCount, 1);
  assert.equal(report.questions.length, 4);

  // Ordered stably: easy -> medium -> medium(dup) -> hard, with 0 duplicate IDs
  const extracted = extractPlayableMountainQuestions(records);
  assert.deepEqual(
    extracted.map((q) => q.id),
    ['q-easy', 'q-dup', 'q-dup-2', 'q-hard'],
  );
  assert.equal(new Set(extracted.map((q) => q.id)).size, 4);
  assert.equal(extracted[0].options.length, 2);
  assert.equal(extracted[3].hint, 'Periksa pangkat dua.');

  // Untagged pack preserves original order
  const untagged = extractPlayableMountainQuestions([
    makePgRecord('first', 1, ['a', 'b', 'c', 'd'], 'a'),
    makeBoolRecord('second', 2, 'Salah'),
  ]);
  assert.deepEqual(
    untagged.map((q) => q.id),
    ['first', 'second'],
  );
});

test('TAHAP 2: Active Turn Guard & Shared Prompt Guard enforce single active team (GILIRAN vs SIAGA) in local_teams mode', () => {
  const questions = makeSyntheticQuestions(5);
  let state = createInitialMillionaireProState(
    {
      playMode: 'local_teams',
      confirmationMode: 'direct',
      timerSeconds: 30,
      teamNames: ['Tim Merah', 'Tim Biru'],
    },
    questions,
    1000,
  );

  // Initially ONLY Red is GILIRAN and Blue is SIAGA
  assert.equal(state.activeTeam, 'red');
  assert.equal(getTeamTurnStatus(state, 'red'), 'GILIRAN');
  assert.equal(getTeamTurnStatus(state, 'blue'), 'SIAGA');

  // Non-active team (blue) MUST be rejected on options, lifelines, and walk away
  assert.equal(selectOption(state, 1, 'blue').action, 'ignored');
  assert.equal(applyFiftyFifty(state, () => 0.2, 'blue').applied, false);
  assert.equal(openAskClass(state, 'blue').opened, false);
  assert.equal(walkAwaySafe(state, 2000, 'blue').walkedAway, false);

  // Shared prompt snapshot reflects single canonical question and 50:50 eliminations
  const ff = applyFiftyFifty(state, () => 0.35, 'red');
  assert.equal(ff.applied, true);
  state = ff.nextState;

  const snap = getSharedPromptSnapshot(state);
  assert.equal(snap.question?.id, 'q-pro-1');
  assert.equal(snap.activeTeam, 'red');
  assert.equal(snap.eliminatedOptionIndices.length, 2);
  assert.equal(snap.eliminatedOptionIndices.includes(1), false);
  // Team Blue's own 50:50 lifeline stays untouched!
  assert.deepEqual(state.teams.red.lifelinesUsed, ['fifty_fifty']);
  assert.deepEqual(state.teams.blue.lifelinesUsed, []);

  // Red answers Q1 right -> climbs to Pos 1 -> advances to Q2 & flips turn to Blue
  state = selectOption(state, 1, 'red').nextState;
  const rev1 = resolveAnswerReveal(state, 3000);
  assert.equal(rev1.outcome, 'correct');
  state = advanceToNextTurn(rev1.nextState);

  assert.equal(state.currentQuestionIndex, 1);
  assert.equal(state.activeTeam, 'blue');
  assert.equal(getTeamTurnStatus(state, 'red'), 'SIAGA');
  assert.equal(getTeamTurnStatus(state, 'blue'), 'GILIRAN');
  assert.equal(state.teams.red.reachedLevel, 1);
  assert.equal(state.teams.blue.reachedLevel, 0);
  // Blue's 50:50 is available now!
  assert.equal(getFiftyFiftyAvailability(state, 'blue').available, true);
  assert.equal(getFiftyFiftyAvailability(state, 'red').used, true);
});

test('TAHAP 2: Safe Haven fallback in 2-team mode drops only active team on wrong/timeout and finishes cleanly at end of deck', () => {
  const questions = makeSyntheticQuestions(5); // Safe Haven at Pos 2
  let state = createInitialMillionaireProState(
    {playMode: 'local_teams', confirmationMode: 'direct', timerSeconds: 20},
    questions,
    1000,
  );

  // Q1 (Red correct -> Pos 1)
  state = resolveAnswerReveal(selectOption(state, 1, 'red').nextState, 2000).nextState;
  state = advanceToNextTurn(state);
  // Q2 (Blue correct -> Pos 1)
  state = resolveAnswerReveal(selectOption(state, 1, 'blue').nextState, 3000).nextState;
  state = advanceToNextTurn(state);
  // Q3 (Red correct -> Pos 2 = Titik Aman!)
  state = resolveAnswerReveal(selectOption(state, 1, 'red').nextState, 4000).nextState;
  assert.equal(state.teams.red.reachedLevel, 2);
  assert.equal(state.teams.red.safeHavenLevel, 2);
  state = advanceToNextTurn(state);
  // Q4 (Blue wrong at Pos 1 < Safe Haven Pos 2 -> drops to Pos 0)
  state = resolveAnswerReveal(selectOption(state, 0, 'blue').nextState, 5000).nextState;
  assert.equal(state.teams.blue.reachedLevel, 0);
  assert.equal(state.teams.blue.currentAltitude, 0);
  assert.equal(state.teams.red.reachedLevel, 2); // Red untouched!
  state = advanceToNextTurn(state);
  // Q5 (Red timeout -> stays anchored at Safe Haven Pos 2, match finishes as COMPLETED)
  const expired = tickQuestionTimer(state, 20000, 25000);
  assert.equal(expired.timedOut, true);
  assert.equal(expired.nextState.phase, 'finished');
  assert.equal(expired.nextState.endStatus, 'COMPLETED');
  assert.equal(expired.nextState.teams.red.reachedLevel, 2);
  assert.equal(
    expired.nextState.teams.red.currentAltitude,
    getSecuredSafeHavenAltitude(expired.nextState.ladder, 2),
  );
  assert.equal(expired.nextState.winnerSide, 'left');

  const payload = buildMillionaireProSessionScorePayload(
    expired.nextState,
    {id: 'pack-5', level: 'SMP', kelas: '7', phase: 'D', subject: 'IPA'},
    'ifp',
    25000,
  );
  assert.equal(payload.game_id, MILLIONAIRE_PRO_GAME_ID);
  assert.equal(payload.team_size, 2);
  assert.equal(payload.target_steps, 5);
  assert.equal(payload.winner, 'left');
  assert.equal(payload.correct_count, 3);
  assert.equal(payload.incorrect_count, 1);
  assert.equal(payload.timeout_count, 1);
});

test('TAHAP 2: Solo mode handles N=1 summit win, AskClass timer freeze, Hint/Swap fallback, and Walk Away cleanly', () => {
  // Edge case N = 1: single correct answer reaches Summit 3.676 MDPL immediately
  const oneQ = makeSyntheticQuestions(1);
  let solo1 = createInitialMillionaireProState(
    {playMode: 'solo', confirmationMode: 'confirm', timerSeconds: 30},
    oneQ,
    1000,
  );
  assert.equal(solo1.ladder.length, 1);
  assert.equal(solo1.ladder[0].isSummit, true);
  assert.equal(solo1.ladder[0].isSafeHaven, false);

  // Open Ask Class -> timer MUST freeze at 30000ms
  const opened = openAskClass(solo1);
  assert.equal(opened.opened, true);
  solo1 = opened.nextState;
  assert.equal(tickQuestionTimer(solo1, 12000, 13000).nextState.remainingTimerMs, 30000);

  // Manual vote + simulated poll + percentage sum == 100
  solo1 = adjustAskClassVote(solo1, 1, 3);
  solo1 = adjustAskClassVote(solo1, 0, 1);
  assert.deepEqual(computeAskClassPercentages(solo1.askClassVotes), [25, 75, 0, 0]);
  solo1 = simulateAskClassPoll(solo1, () => 0.5);
  assert.equal(
    solo1.askClassVotes.reduce((a, b) => a + b, 0),
    20,
  );

  // Close Ask Class -> timer resumes
  solo1 = closeAskClass(solo1);
  assert.equal(tickQuestionTimer(solo1, 5000, 18000).nextState.remainingTimerMs, 25000);

  // Confirm mode lock + reveal -> WINNER at 3.676 MDPL
  solo1 = selectOption(solo1, 1).nextState;
  solo1 = lockSelectedAnswer(solo1).nextState;
  const winRev = resolveAnswerReveal(solo1, 20000);
  assert.equal(winRev.outcome, 'winner');
  assert.equal(winRev.nextState.endStatus, 'WINNER');
  assert.equal(winRev.nextState.teams.red.currentAltitude, SUMMIT_ALTITUDE_MDPL);

  // Hint / Swap with reserve question + Pause + Atmosphere toggle + Keyboard shortcuts
  const reservePack = makeSyntheticQuestions(6);
  let soloCap = createInitialMillionaireProState(
    {
      ...DEFAULT_MILLIONAIRE_PRO_CONFIG,
      playMode: 'solo',
      maxQuestions: 5,
      timerSeconds: 45,
    },
    reservePack,
    1000,
  );
  assert.equal(soloCap.ladder.length, 5);
  assert.equal(soloCap.reserveQuestions.length, 1);
  assert.equal(getHintOrSwapAvailability(soloCap).mode, 'swap');

  soloCap = applyFiftyFifty(soloCap, () => 0.2).nextState;
  const swapped = applyHintOrSwap(soloCap);
  assert.equal(swapped.applied, true);
  assert.equal(swapped.mode, 'swap');
  assert.equal(swapped.nextState.questions[0].id, 'q-pro-6');
  assert.equal(swapped.nextState.eliminatedOptionIndices.length, 0);
  assert.equal(getFiftyFiftyAvailability(swapped.nextState).used, true);

  const paused = togglePauseMillionairePro(swapped.nextState);
  assert.equal(paused.phase, 'paused');
  assert.equal(tickQuestionTimer(paused, 10000, 11000).nextState.remainingTimerMs, 45000);
  assert.deepEqual(
    resolveMillionaireProKeyboardAction({
      key: 'Escape',
      state: paused,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'toggle_pause'},
  );

  const senjaState = setAtmospherePreference(togglePauseMillionairePro(paused), 'senja');
  assert.equal(senjaState.activeAtmosphere, 'senja');

  const walked = walkAwaySafe(senjaState, 15000);
  assert.equal(walked.walkedAway, true);
  assert.equal(walked.nextState.endStatus, 'WALK_AWAY');
});

test('TAHAP 4 QA: Root Admin default gate (minTier: free, proGateEnabled: false), responsive device classes, and SessionScoreRecord contract', async () => {
  const {
    DEFAULT_MILLIONAIRE_PRO_GATE_FLAGS,
    detectDeviceClass,
    evaluateMillionaireProGate,
  } = await import('./engine');
  const {millionaireQuizPremiumPlugin} = await import('./index');
  const {registerAllGamePlugins} = await import('../index');
  const {gamePluginRegistry} = await import('../../core/registry/pluginRegistry');

  // 1. Safe default Root Admin gate flags
  assert.equal(DEFAULT_MILLIONAIRE_PRO_GATE_FLAGS.minTier, 'free');
  assert.equal(DEFAULT_MILLIONAIRE_PRO_GATE_FLAGS.proGateEnabled, false);
  assert.equal(millionaireQuizPremiumPlugin.minTier, 'free');

  // Default allows play even when offline license flag is false (because proGateEnabled === false & minTier === 'free')
  const defaultGate = evaluateMillionaireProGate({isLicensedOffline: false});
  assert.equal(defaultGate.allowed, true);
  assert.equal(defaultGate.requiresUpgrade, false);

  // Explicit admin enablement blocks unlicensed users, allows licensed users
  const lockedGate = evaluateMillionaireProGate({
    flags: {minTier: 'pro', proGateEnabled: true},
    isLicensedOffline: false,
  });
  assert.equal(lockedGate.allowed, false);
  assert.equal(lockedGate.requiresUpgrade, true);

  const unlockedProGate = evaluateMillionaireProGate({
    flags: {minTier: 'pro', proGateEnabled: true},
    isLicensedOffline: true,
  });
  assert.equal(unlockedProGate.allowed, true);
  assert.equal(unlockedProGate.requiresUpgrade, false);

  // 2. Registry contains BOTH classic millionaire_quiz and new millionaire_quiz_premium
  registerAllGamePlugins();
  assert.ok(gamePluginRegistry.getById('millionaire_quiz'), 'Classic millionaire_quiz harus tetap terdaftar utuh');
  assert.ok(
    gamePluginRegistry.getById(MILLIONAIRE_PRO_GAME_ID),
    'millionaire_quiz_premium wajib terdaftar di gamePluginRegistry',
  );

  // 3. Responsive device class detection across mandatory QA viewports (360px, 768px, 1280px, IFP)
  assert.equal(detectDeviceClass(360), 'mobile');
  assert.equal(detectDeviceClass(768), 'tablet');
  assert.equal(detectDeviceClass(1280), 'laptop');
  assert.equal(detectDeviceClass(1920), 'ifp');
});

test('FAST RACE (Adu Cepat): both teams can claim simultaneously, wrong first tap triggers opponent REBUT, and keyboard maps left/right sides cleanly', () => {
  const questions = makeSyntheticQuestions(5);
  let state = createInitialMillionaireProState(
    {
      playMode: 'local_teams',
      teamCompetitionMode: 'fast_race',
      confirmationMode: 'confirm',
      timerSeconds: 30,
      teamNames: ['Tim Merah', 'Tim Biru'],
    },
    questions,
    1000,
  );

  // Both teams start simultaneously ready in ADU CEPAT
  assert.equal(getTeamTurnStatus(state, 'red'), 'ADU CEPAT');
  assert.equal(getTeamTurnStatus(state, 'blue'), 'ADU CEPAT');

  // Dual-team keyboard shortcuts map left (1-4 / Q-R) to Red and right (7-0 / U-P) to Blue
  assert.deepEqual(
    resolveMillionaireProKeyboardAction({
      key: '8',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'select_option', optionIndex: 1, teamId: 'blue'},
  );
  assert.deepEqual(
    resolveMillionaireProKeyboardAction({
      key: 'q',
      state,
      walkAwayDialogOpen: false,
      ladderDrawerOpen: false,
      isInteractiveTarget: false,
    }),
    {type: 'select_option', optionIndex: 0, teamId: 'red'},
  );

  // Tim Biru taps first and answers RIGHT immediately (instant 1-tap lock even with confirmationMode='confirm')
  const claimBlue = selectOption(state, 1, 'blue');
  assert.equal(claimBlue.action, 'locked');
  assert.equal(claimBlue.nextState.activeTeam, 'blue');
  assert.equal(claimBlue.nextState.phase, 'revealing');
  const revBlue = resolveAnswerReveal(claimBlue.nextState, 2000);
  assert.equal(revBlue.outcome, 'correct');
  assert.equal(revBlue.nextState.teams.blue.reachedLevel, 1);
  assert.equal(revBlue.nextState.teams.red.reachedLevel, 0);

  // Next question opens again to BOTH teams
  state = advanceToNextTurn(revBlue.nextState);
  assert.equal(getTeamTurnStatus(state, 'red'), 'ADU CEPAT');
  assert.equal(getTeamTurnStatus(state, 'blue'), 'ADU CEPAT');

  // Tim Merah taps first but answers WRONG -> locked out (TERKUNCI), wrong option eliminated, Tim Biru gets REBUT!
  const claimRedWrong = selectOption(state, 0, 'red');
  assert.equal(claimRedWrong.action, 'locked');
  const revRedWrong = resolveAnswerReveal(claimRedWrong.nextState, 3000);
  assert.equal(revRedWrong.outcome, 'wrong');
  state = revRedWrong.nextState;
  assert.equal(state.phase, 'playing');
  assert.equal(getTeamTurnStatus(state, 'red'), 'TERKUNCI');
  assert.equal(getTeamTurnStatus(state, 'blue'), 'REBUT');
  assert.equal(state.eliminatedOptionIndices.includes(0), true);
  // Locked-out Red cannot tap again on this question
  assert.equal(selectOption(state, 1, 'red').action, 'ignored');

  // Tim Biru steals with correct answer -> climbs to Pos 2 (Safe Haven!)
  const stealBlue = selectOption(state, 1, 'blue');
  assert.equal(stealBlue.action, 'locked');
  const revSteal = resolveAnswerReveal(stealBlue.nextState, 4000);
  assert.equal(revSteal.outcome, 'correct');
  assert.equal(revSteal.nextState.teams.blue.reachedLevel, 2);

  // Next question: if nobody answers before timer expires, neither team is unfairly dropped
  state = advanceToNextTurn(revSteal.nextState);
  const neutralTimeout = tickQuestionTimer(state, 30000, 35000);
  assert.equal(neutralTimeout.timedOut, true);
  assert.equal(neutralTimeout.nextState.phase, 'round_feedback');
  assert.equal(neutralTimeout.nextState.teams.blue.reachedLevel, 2);
});

test('INDEPENDENT RACE (Balap Puncak - Model 2 Cara A): separate decks, non-blocking wrong penalty cooldown, per-team 50:50, and first-to-summit victory', () => {
  assert.equal(DEFAULT_WRONG_PENALTY_SECONDS, 3);
  assert.equal(normalizeWrongPenaltySeconds(undefined), 3);
  assert.equal(normalizeWrongPenaltySeconds(0), 1);
  assert.equal(normalizeWrongPenaltySeconds(25), 15);
  assert.equal(normalizeWrongPenaltySeconds(5), 5);

  const questions = makeSyntheticQuestions(3);
  let state = createInitialMillionaireProState(
    {
      playMode: 'local_teams',
      teamCompetitionMode: 'independent_race',
      wrongPenaltySeconds: 5,
      confirmationMode: 'confirm',
      timerSeconds: 30,
      teamNames: ['Tim Merah', 'Tim Biru'],
    },
    questions,
    12345,
  );

  assert.equal(isIndependentRaceMode(state), true);
  assert.equal(state.remainingTimerMs, null);
  assert.equal(getTeamTurnStatus(state, 'red'), 'BALAP');
  assert.equal(getTeamTurnStatus(state, 'blue'), 'BALAP');

  // Red & Blue start on different questions when N >= 2
  const redQ0 = getTeamCurrentQuestion(state, 'red');
  const blueQ0 = getTeamCurrentQuestion(state, 'blue');
  assert.ok(redQ0 && blueQ0);
  assert.notEqual(redQ0.id, blueQ0.id);

  // Per-team 50:50 eliminates options ONLY on Red's lane, leaving Blue untouched
  const ffRed = applyFiftyFifty(state, () => 0.25, 'red');
  assert.equal(ffRed.applied, true);
  state = ffRed.nextState;
  assert.equal(getTeamEliminatedOptions(state, 'red').length, 2);
  assert.equal(getTeamEliminatedOptions(state, 'blue').length, 0);

  // Red answers WRONG (index 0 when correct is index 1) -> ONLY Red enters 5s PENALTI
  const redWrong = selectOption(state, 0, 'red', 20000);
  assert.equal(redWrong.action, 'locked');
  state = redWrong.nextState;
  assert.equal(getTeamTurnStatus(state, 'red'), 'PENALTI');
  assert.equal(getTeamPenaltyRemainingMs(state, 'red'), 5000);
  assert.equal(state.teams.red.reachedLevel, 0);
  assert.equal(getTeamTurnStatus(state, 'blue'), 'BALAP');
  assert.equal(getTeamPenaltyRemainingMs(state, 'blue'), 0);

  // While Red is locked in PENALTI, Red taps are ignored
  assert.equal(selectOption(state, 1, 'red', 20500).action, 'ignored');

  // Meanwhile Blue answers RIGHT immediately and climbs to Pos 1 without blocking Red!
  const blueRight1 = selectOption(state, 1, 'blue', 21000);
  assert.equal(blueRight1.action, 'locked');
  state = blueRight1.nextState;
  assert.equal(state.teams.blue.reachedLevel, 1);
  assert.equal(getTeamTurnStatus(state, 'red'), 'PENALTI');
  assert.notEqual(getTeamCurrentQuestion(state, 'blue')?.id, blueQ0.id);

  // Tick 2000ms -> Red still has 3000ms remaining
  state = tickIndependentRacePenalties(state, 2000);
  assert.equal(getTeamPenaltyRemainingMs(state, 'red'), 3000);
  assert.equal(getTeamTurnStatus(state, 'red'), 'PENALTI');

  // Tick remaining 3000ms -> Red unlocks on a fresh question!
  state = tickIndependentRacePenalties(state, 3000);
  assert.equal(getTeamPenaltyRemainingMs(state, 'red'), 0);
  assert.equal(getTeamTurnStatus(state, 'red'), 'BALAP');
  assert.notEqual(getTeamCurrentQuestion(state, 'red')?.id, redQ0.id);

  // Blue races to Pos 2 and Pos 3 (Summit!) -> instant WINNER for right side
  state = selectOption(state, 1, 'blue', 26000).nextState;
  assert.equal(state.teams.blue.reachedLevel, 2);
  assert.equal(state.phase, 'playing');

  state = selectOption(state, 1, 'blue', 27000).nextState;
  assert.equal(state.teams.blue.reachedLevel, 3);
  assert.equal(state.teams.blue.currentAltitude, SUMMIT_ALTITUDE_MDPL);
  assert.equal(state.phase, 'finished');
  assert.equal(state.endStatus, 'WINNER');
  assert.equal(state.winnerSide, 'right');
});



