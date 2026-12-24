import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  BooleanItem,
  GroupItem,
  PairItem,
  PilihanGandaItem,
  QuestionPackRecord,
  SequenceItem,
  UniversalQuestionItem,
} from '../../sdk';
import {
  buildAutoSplitDecks,
  buildOfficialEnvelopeDecks,
  buildSmartMultiPackAssignment,
  formatLccPackOptionLabel,
  isComplexLccQuestion,
  isPackCompatibleWithLcc,
  shuffleEnvelopes,
  type EnvelopePackSource,
} from './multiPackLoader';
import {
  advanceAfterFeedback,
  advanceFromRoundBumper,
  applyFastBotWajibOutcome,
  applyJuryScoreCorrection,
  buildLccSessionScorePayload,
  computeLccStars,
  createDefaultLccConfig,
  createLccMatchState,
  evaluateLccScreenAnswer,
  formatLccCorrectAnswerSummary,
  getRankedTeams,
  openBuzzerByMc,
  resetTechnicalBuzzer,
  resolveQuestionTimerSeconds,
  selectStageEnvelope,
  submitActiveAnswer,
  toggleQuestionKeyReveal,
  triggerTeamBuzz,
} from './engine';

function makeMcq(id: string, multi = false): PilihanGandaItem {
  return {
    id,
    tipe: 'pilihan_ganda',
    pertanyaan: `Pertanyaan PG ${id}?`,
    opsi: ['Alpha', 'Beta', 'Gamma', 'Delta'],
    kunci: 'Alpha',
    ...(multi ? {kunci_ganda: ['Alpha', 'Gamma']} : {}),
    visual_type: 'none',
    visual_content: '',
    audio_type: 'none',
    audio_content: '',
    enable_tts: false,
    pembahasan: `Pembahasan ${id}`,
  };
}

function makeBool(id: string): BooleanItem {
  return {
    id,
    tipe: 'boolean',
    pertanyaan: `Pernyataan ${id} benar?`,
    kunci: 'Benar',
    label_benar: 'Benar',
    label_salah: 'Salah',
    visual_type: 'none',
    visual_content: '',
    audio_type: 'none',
    audio_content: '',
    enable_tts: false,
    pembahasan: `Pembahasan bool ${id}`,
  };
}

function makePair(id: string): PairItem {
  return {
    id,
    tipe: 'pair',
    pertanyaan: `Pasangkan ibu kota ${id}:`,
    pasangan: [
      {kiri: 'Jawa Barat', kanan: 'Bandung'},
      {kiri: 'Jawa Timur', kanan: 'Surabaya'},
    ],
    visual_type: 'none',
    visual_content: '',
    audio_type: 'none',
    audio_content: '',
    enable_tts: false,
    pembahasan: `Pembahasan pair ${id}`,
  };
}

function makeSequence(id: string): SequenceItem {
  return {
    id,
    tipe: 'sequence',
    pertanyaan: `Urutkan siklus ${id}:`,
    urutan: ['Telur', 'Ulat', 'Kepompong', 'Kupu-kupu'],
    visual_type: 'none',
    visual_content: '',
    audio_type: 'none',
    audio_content: '',
    enable_tts: false,
    pembahasan: `Pembahasan seq ${id}`,
  };
}

function makeGroup(id: string): GroupItem {
  return {
    id,
    tipe: 'group',
    pertanyaan: `Kelompokkan ${id}:`,
    kategori: ['Herbivora', 'Karnivora'],
    item_kategori: [
      {teks: 'Sapi', kategori: 'Herbivora'},
      {teks: 'Harimau', kategori: 'Karnivora'},
    ],
    visual_type: 'none',
    visual_content: '',
    audio_type: 'none',
    audio_content: '',
    enable_tts: false,
    pembahasan: `Pembahasan group ${id}`,
  };
}

function makeMcqPool(prefix: string, count: number): UniversalQuestionItem[] {
  return Array.from({length: count}, (_, i) => makeMcq(`${prefix}_${i + 1}`));
}

test('Standardized Round Quota locks all teams to smallest envelope count and emits early warning', () => {
  const wajibSources: EnvelopePackSource[] = [
    {packId: 'p1', packTitle: 'Paket Wajib 1', items: makeMcqPool('w1', 7)},
    {packId: 'p2', packTitle: 'Paket Wajib 2', items: makeMcqPool('w2', 3)},
    {packId: 'p3', packTitle: 'Paket Wajib 3', items: makeMcqPool('w3', 6)},
  ];
  const lemparanSources: EnvelopePackSource[] = [
    {packId: 'l1', packTitle: 'Paket Lempar 1', items: makeMcqPool('l1', 4)},
    {packId: 'l2', packTitle: 'Paket Lempar 2', items: makeMcqPool('l2', 2)},
    {packId: 'l3', packTitle: 'Paket Lempar 3', items: makeMcqPool('l3', 5)},
  ];
  const rebutanSource: EnvelopePackSource = {
    packId: 'r1',
    packTitle: 'Paket Rebutan',
    items: makeMcqPool('r', 12),
  };

  const built = buildOfficialEnvelopeDecks({
    teamCount: 3,
    scaleId: 'penuh', // target: 5 Wajib, 3 Lemparan, 10 Rebutan
    wajibSources,
    lemparanSources,
    rebutanSource,
    answerMethod: 'screen_click',
    shuffleOrder: true,
    seed: 'test-fairness',
  });

  assert.equal(built.effectiveWajibQuota, 3);
  assert.equal(built.effectiveLemparanQuota, 2);
  assert.equal(built.effectiveRebutanCount, 10);
  assert.equal(built.wajibEnvelopes.length, 3);
  for (const env of built.wajibEnvelopes) {
    assert.equal(env.questions.length, 3);
  }
  for (const env of built.lemparanEnvelopes) {
    assert.equal(env.questions.length, 2);
  }
  assert.ok(built.warnings.some((w) => w.code === 'wajib_quota_reduced'));
  assert.ok(built.warnings.some((w) => w.code === 'lemparan_quota_reduced'));

  const shuffled = shuffleEnvelopes(built.wajibEnvelopes, 'seed-abc');
  assert.equal(shuffled.length, 3);
});

test('Auto-Split activates Cyclic Mastery Deck for small packs (< 9 items) and handles empty pack cleanly', () => {
  const empty = buildAutoSplitDecks({
    packId: 'empty',
    packTitle: 'Kosong',
    items: [],
    teamCount: 3,
    scaleId: 'kilat',
    answerMethod: 'screen_click',
  });
  assert.equal(empty.totalQuestionsPrepared, 0);
  assert.ok(empty.warnings.some((w) => w.code === 'empty_pack'));

  const smallPack = [
    makeMcq('s1'),
    makeBool('s2'),
    makePair('s3'),
    makeSequence('s4'),
  ];
  const built = buildAutoSplitDecks({
    packId: 'small',
    packTitle: 'Paket Mini',
    items: smallPack,
    teamCount: 3,
    scaleId: 'kilat', // 3*2 Wajib + 3*1 Lempar + 5 Rebutan = 14
    answerMethod: 'screen_click',
    seed: 'small-seed',
  });

  assert.equal(built.usedCyclicMastery, true);
  assert.equal(built.wajibEnvelopes.length, 3);
  assert.equal(built.wajibEnvelopes[0].questions.length, 2);
  assert.equal(built.lemparanEnvelopes.length, 3);
  assert.equal(built.rebutanQuestions.length, 5);
  assert.equal(built.totalQuestionsPrepared, 14);
  assert.ok(built.warnings.some((w) => w.code === 'cyclic_fill_used'));
});

test('Auto-Split prioritizes fast questions for Rebutan and extends timer to 20s for complex questions', () => {
  const mixedPack: UniversalQuestionItem[] = [
    ...makeMcqPool('fast', 6),
    makePair('p1'),
    makeSequence('sq1'),
    makeGroup('g1'),
    makeMcq('multi1', true),
  ];

  const built = buildAutoSplitDecks({
    packId: 'mixed',
    packTitle: 'Campuran',
    items: mixedPack,
    teamCount: 2,
    scaleId: 'kilat', // 5 Rebutan
    answerMethod: 'screen_click',
    seed: 'prio-seed',
  });

  // All 5 Rebutan questions must be drawn from the 6 fast questions!
  assert.equal(built.rebutanQuestions.length, 5);
  assert.equal(
    built.rebutanQuestions.every((q) => !isComplexLccQuestion(q)),
    true,
  );

  const cfg = {
    answerMethod: 'screen_click' as const,
    rebutanTimerSeconds: 8 as const,
    wajibTimerSeconds: 20 as const,
  };
  assert.equal(resolveQuestionTimerSeconds(makeMcq('a'), 'rebutan', cfg), 8);
  assert.equal(resolveQuestionTimerSeconds(makePair('b'), 'rebutan', cfg), 20);
  assert.equal(resolveQuestionTimerSeconds(makeGroup('c'), 'rebutan', cfg), 20);
  assert.equal(resolveQuestionTimerSeconds(makeSequence('d'), 'rebutan', cfg), 20);
  assert.equal(
    resolveQuestionTimerSeconds(makeMcq('e', true), 'rebutan', cfg),
    20,
  );
});

test('3D Stage Envelope Selection enforces turn order, blocks duplicates, and launches Babak Wajib', () => {
  const decks = buildAutoSplitDecks({
    packId: 'pack-env',
    packTitle: 'Paket Amplop',
    items: makeMcqPool('q', 20),
    teamCount: 3,
    scaleId: 'kilat',
    answerMethod: 'screen_click',
  });

  const cfg = {
    ...createDefaultLccConfig('local_teams'),
    teamCount: 3,
    scaleId: 'kilat' as const,
    enableStageEnvelopePick: true,
    wajibTurnOrder: 'round_robin' as const,
  };

  let state = createLccMatchState(cfg, decks);
  assert.equal(state.phase, 'round_bumper');
  assert.equal(state.round, 'wajib');

  state = advanceFromRoundBumper(state);
  assert.equal(state.phase, 'envelope_select');

  // Out-of-order team_2 pick is ignored
  const ignored = selectStageEnvelope(state, 'team_2', 'wajib_B');
  assert.equal(ignored.claimedEnvelopeIds.length, 0);

  // Team 1 picks Amplop C
  state = selectStageEnvelope(state, 'team_1', 'wajib_C');
  assert.equal(state.claimedEnvelopeIds.length, 1);

  // Team 2 tries duplicate Amplop C -> blocked
  const dup = selectStageEnvelope(state, 'team_2', 'wajib_C');
  assert.equal(dup.claimedEnvelopeIds.length, 1);

  // Team 2 picks Amplop A, Team 3 picks Amplop B -> launches question_active!
  state = selectStageEnvelope(state, 'team_2', 'wajib_A');
  state = selectStageEnvelope(state, 'team_3', 'wajib_B');
  assert.equal(state.phase, 'question_active');
  assert.equal(state.round, 'wajib');
  // Round-robin: Q1 -> team_1, Q2 -> team_2, Q3 -> team_3
  assert.equal(state.wajibQueue[0].ownerTeamId, 'team_1');
  assert.equal(state.wajibQueue[1].ownerTeamId, 'team_2');
  assert.equal(state.wajibQueue[2].ownerTeamId, 'team_3');
});

test('Babak Lemparan passes clockwise (sequential_2) and also supports open_rebutan with custom points', () => {
  const decks = buildAutoSplitDecks({
    packId: 'pack-lemp',
    packTitle: 'Paket Lemparan',
    items: makeMcqPool('q', 15),
    teamCount: 3,
    scaleId: 'kilat',
    answerMethod: 'jury_oral',
  });

  const cfg = {
    ...createDefaultLccConfig('local_teams'),
    teamCount: 3,
    scaleId: 'kilat' as const,
    enableStageEnvelopePick: false,
    lemparanRule: 'sequential_2' as const,
    lemparanPoints: 75 as const,
    answerMethod: 'jury_oral' as const,
  };

  // Start directly with Wajib empty to jump into Lemparan
  const lemparanOnlyDecks = {
    ...decks,
    wajibEnvelopes: [],
    effectiveWajibQuota: 0,
  };
  let state = createLccMatchState(cfg, lemparanOnlyDecks);
  assert.equal(state.round, 'lemparan');
  state = advanceFromRoundBumper(state);
  assert.equal(state.phase, 'question_active');
  assert.equal(state.activeQuestion?.answeringTeamId, 'team_1');
  assert.equal(state.activeQuestion?.currentRewardPoints, 100);

  // Team 1 misses -> passed to Team 2 (+75)
  state = submitActiveAnswer(state, {isCorrect: false});
  assert.equal(state.phase, 'question_active');
  assert.equal(state.activeQuestion?.isPassedQuestion, true);
  assert.equal(state.activeQuestion?.answeringTeamId, 'team_2');
  assert.equal(state.activeQuestion?.currentRewardPoints, 75);

  // Team 2 answers correctly -> earns +75 lemparanScore!
  state = submitActiveAnswer(state, {isCorrect: true});
  assert.equal(state.phase, 'question_feedback');
  const team2 = state.teams.find((t) => t.id === 'team_2');
  assert.equal(team2?.score, 75);
  assert.equal(team2?.lemparanScore, 75);

  // Now test open_rebutan mode
  const openCfg = {
    ...cfg,
    lemparanRule: 'open_rebutan' as const,
    lemparanPoints: 50 as const,
    buzzerOpenMode: 'auto_500ms' as const,
  };
  let openState = createLccMatchState(openCfg, lemparanOnlyDecks);
  openState = advanceFromRoundBumper(openState);
  openState = submitActiveAnswer(openState, {isCorrect: false});
  assert.equal(openState.activeQuestion?.buzzerOpen, true);
  assert.equal(openState.activeQuestion?.answeringTeamId, null);
  assert.equal(openState.activeQuestion?.currentRewardPoints, 50);

  // Locked-out team_1 cannot buzz again
  openState = triggerTeamBuzz(openState, 'team_1', 1000);
  assert.equal(openState.activeQuestion?.answeringTeamId, null);

  // Team 3 buzzes and steals +50!
  openState = triggerTeamBuzz(openState, 'team_3', 1020);
  assert.equal(openState.activeQuestion?.answeringTeamId, 'team_3');
  openState = submitActiveAnswer(openState, {isCorrect: true});
  assert.equal(openState.teams.find((t) => t.id === 'team_3')?.score, 50);
});

test('Babak Rebutan enforces MC Buzzer gating, Technical Reset (zero penalty), Lockout, Penalty & Jury Correction', () => {
  const decks = {
    ...buildAutoSplitDecks({
      packId: 'pack-reb',
      packTitle: 'Rebutan',
      items: makeMcqPool('r', 12),
      teamCount: 3,
      scaleId: 'kilat',
      answerMethod: 'jury_oral',
    }),
    wajibEnvelopes: [],
    effectiveWajibQuota: 0,
    lemparanEnvelopes: [],
    effectiveLemparanQuota: 0,
  };

  const cfg = {
    ...createDefaultLccConfig('local_teams'),
    teamCount: 3,
    scaleId: 'kilat' as const,
    answerMethod: 'jury_oral' as const,
    buzzerOpenMode: 'mc_manual' as const,
    rebutanPenalty: -50 as const,
    allowNegativeScore: true,
  };

  let state = createLccMatchState(cfg, decks);
  state = advanceFromRoundBumper(state);
  assert.equal(state.round, 'rebutan');
  assert.equal(state.activeQuestion?.buzzerOpen, false);
  assert.equal(state.activeQuestion?.keyRevealed, false);

  // Projector-safe Jury key reveal toggle
  state = toggleQuestionKeyReveal(state);
  assert.equal(state.activeQuestion?.keyRevealed, true);
  state = toggleQuestionKeyReveal(state, false);
  assert.equal(state.activeQuestion?.keyRevealed, false);

  // Buzz blocked before MC opens buzzer
  state = triggerTeamBuzz(state, 'team_1', 100);
  assert.equal(state.activeQuestion?.answeringTeamId, null);

  // MC opens buzzer -> Team 1 buzzes accidentally -> Technical Reset (zero penalty, zero lockout!)
  state = openBuzzerByMc(state);
  assert.equal(state.activeQuestion?.buzzerOpen, true);
  state = triggerTeamBuzz(state, 'team_1', 200);
  assert.equal(state.activeQuestion?.answeringTeamId, 'team_1');

  state = resetTechnicalBuzzer(state);
  assert.equal(state.activeQuestion?.answeringTeamId, null);
  assert.equal(state.activeQuestion?.lockedOutTeamIds.length, 0);
  assert.equal(state.activeQuestion?.technicalResetCount, 1);
  assert.equal(state.teams[0].score, 0);

  // Reopen -> Team 1 buzzes & answers WRONG -> -50 penalty + locked out!
  state = openBuzzerByMc(state);
  state = triggerTeamBuzz(state, 'team_1', 300);
  state = submitActiveAnswer(state, {isCorrect: false});
  assert.equal(state.teams[0].score, -50);
  assert.equal(state.teams[0].penaltyPoints, 50);
  assert.deepEqual(state.activeQuestion?.lockedOutTeamIds, ['team_1']);

  // Team 1 cannot buzz again on same question
  state = openBuzzerByMc(state);
  state = triggerTeamBuzz(state, 'team_1', 350);
  assert.equal(state.activeQuestion?.answeringTeamId, null);

  // Team 2 and Team 3 also miss -> all locked out -> reveals explanation!
  state = triggerTeamBuzz(state, 'team_2', 400);
  state = submitActiveAnswer(state, {isCorrect: false});
  state = openBuzzerByMc(state);
  state = triggerTeamBuzz(state, 'team_3', 500);
  state = submitActiveAnswer(state, {isCorrect: false});
  assert.equal(state.phase, 'question_feedback');
  assert.equal(state.lastFeedback?.outcome, 'all_locked_out');

  // Jury manual correction: give Team 1 +100 -> -50 + 100 = +50
  state = applyJuryScoreCorrection(state, {
    teamId: 'team_1',
    delta: 100,
    reason: 'Jawaban lisan diverifikasi benar oleh Ketua Juri',
  });
  assert.equal(state.teams[0].score, 50);
  assert.equal(state.teams[0].juryAdjustment, 100);
  assert.equal(state.juryLogs.length, 1);

  // Negative score sanitization check for saveSessionScore!
  const negState = applyJuryScoreCorrection(state, {
    teamId: 'team_1',
    delta: -200,
    reason: 'Uji skor negatif',
  });
  assert.equal(negState.teams[0].score, -150);
  const summary = buildLccSessionScorePayload(negState, {
    packageId: 'pack-reb',
    grade: 'Kelas 5',
    phase: 'C',
    subject: 'IPA',
  });
  assert.equal(summary.sanitizedScore, 0);
  assert.equal(summary.record.final_position, 0);
  assert.equal(summary.stars, 3); // local_teams always awards 3 pride stars
});

test('Tie-Breaker Sudden Death activates on tied top score and crowns first correct team', () => {
  const baseDecks = buildAutoSplitDecks({
    packId: 'pack-tb',
    packTitle: 'Tie',
    items: makeMcqPool('tb', 10),
    teamCount: 3,
    scaleId: 'kilat',
    answerMethod: 'screen_click',
  });
  const shortDecks = {
    ...baseDecks,
    wajibEnvelopes: [],
    effectiveWajibQuota: 0,
    lemparanEnvelopes: [],
    effectiveLemparanQuota: 0,
    rebutanQuestions: baseDecks.rebutanQuestions.slice(0, 2),
  };

  const cfg = {
    ...createDefaultLccConfig('local_teams'),
    teamCount: 3,
    buzzerOpenMode: 'auto_500ms' as const,
  };

  let state = createLccMatchState(cfg, shortDecks);
  state = advanceFromRoundBumper(state);

  // Q1: team_1 gets +100
  state = triggerTeamBuzz(state, 'team_1', 100);
  state = submitActiveAnswer(state, {isCorrect: true});
  state = advanceAfterFeedback(state);

  // Q2: team_2 gets +100 (tied 100-100 with team_1; team_3 has 0)
  state = triggerTeamBuzz(state, 'team_2', 200);
  state = submitActiveAnswer(state, {isCorrect: true});
  state = advanceAfterFeedback(state);

  assert.equal(state.round, 'tiebreaker');
  assert.equal(state.phase, 'tiebreaker_intro');
  assert.deepEqual(state.tiebreakerTeamIds, ['team_1', 'team_2']);

  state = advanceFromRoundBumper(state);
  assert.equal(state.phase, 'question_active');
  // Team 3 (score 0) is NOT eligible to buzz in Sudden Death
  state = triggerTeamBuzz(state, 'team_3', 300);
  assert.equal(state.activeQuestion?.answeringTeamId, null);

  // Team 2 buzzes and wins Sudden Death immediately!
  state = triggerTeamBuzz(state, 'team_2', 320);
  state = submitActiveAnswer(state, {isCorrect: true});
  assert.equal(state.phase, 'question_feedback');
  state = advanceAfterFeedback(state);
  assert.equal(state.phase, 'finished');
  assert.equal(state.winnerTeamId, 'team_2');
  assert.equal(getRankedTeams(state)[0].id, 'team_2');
});

test('vs_bot runs fast parallel Bot Wajib sweep after player finishes Wajib, then enters Lemparan', () => {
  const decks = buildAutoSplitDecks({
    packId: 'pack-bot',
    packTitle: 'Latihan Bot',
    items: makeMcqPool('b', 18),
    teamCount: 3,
    scaleId: 'kilat', // 2 Wajib
    answerMethod: 'screen_click',
  });

  const cfg = {
    ...createDefaultLccConfig('vs_bot'),
    teamCount: 3,
    scaleId: 'kilat' as const,
    enableStageEnvelopePick: false,
  };

  let state = createLccMatchState(cfg, decks);
  state = advanceFromRoundBumper(state);
  // Only player's 2 Wajib questions are in interactive queue
  assert.equal(state.wajibQueue.length, 2);

  state = submitActiveAnswer(state, {isCorrect: true});
  state = advanceAfterFeedback(state);
  state = submitActiveAnswer(state, {isCorrect: true});
  state = advanceAfterFeedback(state);

  assert.equal(state.phase, 'fast_bot_wajib');
  assert.equal(state.fastBotWajibSteps.length, 2);

  state = applyFastBotWajibOutcome(state, {
    teamId: 'team_2',
    correctCount: 1,
    totalQuestions: 2,
  });
  assert.equal(state.phase, 'fast_bot_wajib');
  assert.equal(state.teams[1].wajibScore, 100);

  state = applyFastBotWajibOutcome(state, {
    teamId: 'team_3',
    correctCount: 2,
    totalQuestions: 2,
  });
  assert.equal(state.round, 'lemparan');
  assert.equal(state.phase, 'round_bumper');
  assert.equal(state.teams[2].wajibScore, 200);

  // Player had 2/2 first-try accuracy -> 3 stars!
  assert.equal(computeLccStars(state), 3);
});

test('evaluateLccScreenAnswer accurately validates all 5 LCC question types including multi-select MCQ', () => {
  const mcq = makeMcq('m1');
  assert.equal(
    evaluateLccScreenAnswer(mcq, {tipe: 'pilihan_ganda', selectedOption: 'Alpha'}),
    true,
  );
  assert.equal(
    evaluateLccScreenAnswer(mcq, {tipe: 'pilihan_ganda', selectedOption: 'Beta'}),
    false,
  );

  const multi = makeMcq('m2', true);
  assert.equal(
    evaluateLccScreenAnswer(multi, {
      tipe: 'pilihan_ganda',
      selectedOption: '',
      selectedOptions: ['Gamma', 'Alpha'],
    }),
    true,
  );
  assert.equal(
    evaluateLccScreenAnswer(multi, {
      tipe: 'pilihan_ganda',
      selectedOption: '',
      selectedOptions: ['Alpha'],
    }),
    false,
  );

  const boolQ = makeBool('b1');
  assert.equal(
    evaluateLccScreenAnswer(boolQ, {tipe: 'boolean', selectedValue: 'Benar'}),
    true,
  );

  const pairQ = makePair('p1');
  assert.equal(
    evaluateLccScreenAnswer(pairQ, {
      tipe: 'pair',
      pairs: [
        {kiri: 'Jawa Timur', kanan: 'Surabaya'},
        {kiri: 'Jawa Barat', kanan: 'Bandung'},
      ],
    }),
    true,
  );
  assert.equal(
    evaluateLccScreenAnswer(pairQ, {
      tipe: 'pair',
      pairs: [
        {kiri: 'Jawa Timur', kanan: 'Bandung'},
        {kiri: 'Jawa Barat', kanan: 'Surabaya'},
      ],
    }),
    false,
  );

  const seqQ = makeSequence('sq1');
  assert.equal(
    evaluateLccScreenAnswer(seqQ, {
      tipe: 'sequence',
      orderedItems: ['Telur', 'Ulat', 'Kepompong', 'Kupu-kupu'],
    }),
    true,
  );
  assert.equal(
    evaluateLccScreenAnswer(seqQ, {
      tipe: 'sequence',
      orderedItems: ['Ulat', 'Telur', 'Kepompong', 'Kupu-kupu'],
    }),
    false,
  );

  const grpQ = makeGroup('g1');
  assert.equal(
    evaluateLccScreenAnswer(grpQ, {
      tipe: 'group',
      assignments: {Sapi: 'Herbivora', Harimau: 'Karnivora'},
    }),
    true,
  );
  assert.equal(
    evaluateLccScreenAnswer(grpQ, {
      tipe: 'group',
      assignments: {Sapi: 'Karnivora', Harimau: 'Herbivora'},
    }),
    false,
  );

  assert.ok(formatLccCorrectAnswerSummary(multi).includes('Alpha'));
  assert.ok(formatLccCorrectAnswerSummary(pairQ).includes('Bandung'));
  assert.ok(formatLccCorrectAnswerSummary(seqQ).includes('1. Telur'));
  assert.ok(formatLccCorrectAnswerSummary(grpQ).includes('Herbivora'));
});

test('resolveQuestionTimerSeconds supports custom seconds, unlimited mode, clamping, and scales 16-item complex questions', () => {
  const bigGroup: GroupItem = {
    id: 'big_group',
    tipe: 'group',
    pertanyaan: 'Kelompokkan 16 huruf:',
    kategori: ['A', 'B', 'C', 'D'],
    item_kategori: Array.from({length: 16}, (_, i) => ({
      teks: `Item ${i + 1}`,
      kategori: ['A', 'B', 'C', 'D'][i % 4],
    })),
    visual_type: 'none',
    visual_content: '',
    audio_type: 'none',
    audio_content: '',
    enable_tts: false,
    pembahasan: 'Pembahasan',
  };

  // Adaptive scales 16-item group up cleanly (>= 45s) while 2-item group stays 20s
  assert.equal(
    resolveQuestionTimerSeconds(bigGroup, 'wajib', {
      timerMode: 'adaptive',
      answerMethod: 'screen_click',
      wajibTimerSeconds: 20,
      rebutanTimerSeconds: 12,
    }),
    45,
  );

  // Custom mode honors exact user-entered seconds (clamped 5..300)
  assert.equal(
    resolveQuestionTimerSeconds(bigGroup, 'wajib', {
      timerMode: 'custom',
      answerMethod: 'screen_click',
      wajibTimerSeconds: 55,
      rebutanTimerSeconds: 18,
    }),
    55,
  );
  assert.equal(
    resolveQuestionTimerSeconds(makeMcq('r1'), 'rebutan', {
      timerMode: 'custom',
      answerMethod: 'screen_click',
      wajibTimerSeconds: 55,
      rebutanTimerSeconds: 18,
    }),
    18,
  );
  assert.equal(
    resolveQuestionTimerSeconds(makeMcq('r2'), 'wajib', {
      timerMode: 'custom',
      answerMethod: 'screen_click',
      wajibTimerSeconds: 2, // below min 5
      rebutanTimerSeconds: 999, // above max 300
    }),
    5,
  );
  assert.equal(
    resolveQuestionTimerSeconds(makeMcq('r3'), 'tiebreaker', {
      timerMode: 'custom',
      answerMethod: 'screen_click',
      wajibTimerSeconds: 2,
      rebutanTimerSeconds: 999,
    }),
    300,
  );

  // Unlimited mode returns 0 (no auto timeout) across all rounds
  assert.equal(
    resolveQuestionTimerSeconds(bigGroup, 'wajib', {
      timerMode: 'unlimited',
      answerMethod: 'screen_click',
      wajibTimerSeconds: 20,
      rebutanTimerSeconds: 12,
    }),
    0,
  );
  assert.equal(
    resolveQuestionTimerSeconds(makeMcq('u1'), 'rebutan', {
      timerMode: 'unlimited',
      answerMethod: 'screen_click',
      wajibTimerSeconds: 20,
      rebutanTimerSeconds: 12,
    }),
    0,
  );
});

test('shuffleEnvelopes keeps stage letters A..E strictly sequential while shuffling underlying pack contents', () => {
  const sources: EnvelopePackSource[] = ['p1', 'p2', 'p3', 'p4', 'p5'].map(
    (id, i) => ({
      packId: id,
      packTitle: `Paket ${i + 1}`,
      items: [makeMcq(`${id}_1`), makeMcq(`${id}_2`), makeMcq(`${id}_3`)],
    }),
  );

  const built = buildOfficialEnvelopeDecks({
    teamCount: 5,
    scaleId: 'standar',
    wajibSources: sources,
    lemparanSources: sources,
    rebutanSource: sources[0],
    answerMethod: 'screen_click',
    shuffleOrder: false,
    seed: 'seq-order-test',
  });

  const shuffled = shuffleEnvelopes(built.wajibEnvelopes, 'kocok-42');
  assert.deepEqual(
    shuffled.map((e) => e.letter),
    ['A', 'B', 'C', 'D', 'E'],
  );
  assert.deepEqual(
    shuffled.map((e) => e.label),
    ['Amplop A', 'Amplop B', 'Amplop C', 'Amplop D', 'Amplop E'],
  );
  assert.deepEqual(
    shuffled.map((e) => e.envelopeId),
    ['wajib_A', 'wajib_B', 'wajib_C', 'wajib_D', 'wajib_E'],
  );
  assert.deepEqual(
    [...shuffled.map((e) => e.sourcePackId)].sort(),
    ['p1', 'p2', 'p3', 'p4', 'p5'],
  );
  // Underlying pack order changed from original identity order
  assert.notDeepEqual(
    shuffled.map((e) => e.sourcePackId),
    ['p1', 'p2', 'p3', 'p4', 'p5'],
  );
});

test('buildSmartMultiPackAssignment distributes N Wajib + N Lemparan + 1 Rebutan across compatible packs and flags media_clue-only packs', () => {
  const makePackRecord = (
    id: string,
    title: string,
    subject: string,
    phase: QuestionPackRecord['phase'],
    supportedTypes: QuestionPackRecord['supportedTypes'],
    itemCount = 10,
  ): QuestionPackRecord => ({
    id,
    title,
    level: 'SD',
    phase,
    subject,
    schemaVersion: 2,
    source: 'bundled',
    supportedTypes,
    itemCount,
    createdAt: 1,
    updatedAt: 1,
  });

  const mediaOnly = makePackRecord('media_only', 'Tebak Gambar Saja', 'Seni', 'B', [
    'media_clue',
  ]);
  const validPacks = Array.from({length: 7}, (_, idx) =>
    makePackRecord(
      `pack_${idx + 1}`,
      `Paket Lomba ${idx + 1}`,
      'IPA',
      'C',
      ['pilihan_ganda', 'boolean'],
      12,
    ),
  );
  const allPacks = [mediaOnly, ...validPacks];

  assert.equal(isPackCompatibleWithLcc(mediaOnly), false);
  assert.equal(isPackCompatibleWithLcc(validPacks[0]), true);
  assert.match(formatLccPackOptionLabel(mediaOnly), /0 soal LCC/);
  assert.equal(
    formatLccPackOptionLabel(validPacks[0], 9),
    '[9 soal] Paket Lomba 1 · IPA · Fase C',
  );

  // For 3 teams with 7 valid packs: 3 Wajib + 3 Lemparan + 1 Rebutan should all be distinct & skip media_only
  const distinct = buildSmartMultiPackAssignment({
    availablePacks: allPacks,
    teamCount: 3,
    strategy: 'distinct_auto',
    activePackId: 'pack_1',
  });
  const selected3Team = [
    ...distinct.wajibPackIds.slice(0, 3),
    ...distinct.lemparanPackIds.slice(0, 3),
    distinct.rebutanPackId,
  ];
  assert.equal(selected3Team.includes('media_only'), false);
  assert.equal(new Set(selected3Team).size, 7);

  // Uniform strategy aligns all slots to activePackId
  const uniform = buildSmartMultiPackAssignment({
    availablePacks: allPacks,
    teamCount: 3,
    strategy: 'uniform_active',
    activePackId: 'pack_2',
  });
  assert.deepEqual(uniform.wajibPackIds.slice(0, 3), ['pack_2', 'pack_2', 'pack_2']);
  assert.deepEqual(uniform.lemparanPackIds.slice(0, 3), ['pack_2', 'pack_2', 'pack_2']);
  assert.equal(uniform.rebutanPackId, 'pack_2');
});

test('buildOfficialEnvelopeDecks with shuffleOrder=true preserves sequential A..C stage labels for 3 Wajib + 3 Lemparan + 1 Rebutan', () => {
  const wajibSources: EnvelopePackSource[] = ['w1', 'w2', 'w3'].map((id) => ({
    packId: id,
    packTitle: `Paket Wajib ${id}`,
    items: [makeMcq(`${id}_1`), makeMcq(`${id}_2`), makeMcq(`${id}_3`)],
  }));
  const lemparanSources: EnvelopePackSource[] = ['l1', 'l2', 'l3'].map((id) => ({
    packId: id,
    packTitle: `Paket Lemparan ${id}`,
    items: [makeMcq(`${id}_1`), makeMcq(`${id}_2`)],
  }));
  const rebutanSource: EnvelopePackSource = {
    packId: 'reb_shared',
    packTitle: 'Paket Rebutan',
    items: Array.from({length: 8}, (_, i) => makeMcq(`reb_${i + 1}`)),
  };

  const built = buildOfficialEnvelopeDecks({
    teamCount: 3,
    scaleId: 'standar',
    wajibSources,
    lemparanSources,
    rebutanSource,
    answerMethod: 'screen_click',
    shuffleOrder: true,
    seed: 'official-shuffle-regression',
  });

  assert.equal(built.wajibEnvelopes.length, 3);
  assert.equal(built.lemparanEnvelopes.length, 3);
  assert.deepEqual(
    built.wajibEnvelopes.map((e) => e.letter),
    ['A', 'B', 'C'],
  );
  assert.deepEqual(
    built.lemparanEnvelopes.map((e) => e.letter),
    ['A', 'B', 'C'],
  );
  assert.equal(built.effectiveWajibQuota, 3);
  assert.equal(built.effectiveLemparanQuota, 2);
  assert.equal(built.effectiveRebutanCount, 8);
});

test('Solo mode initializes positive adaptive timers and 0s unlimited timers cleanly across Wajib -> Lemparan -> Rebutan', () => {
  const items: UniversalQuestionItem[] = Array.from({length: 12}, (_, i) =>
    makeMcq(`solo_${i + 1}`),
  );
  const decks = buildAutoSplitDecks({
    packId: 'solo_pack',
    packTitle: 'Solo Pack',
    items,
    teamCount: 1,
    scaleId: 'kilat',
    answerMethod: 'screen_click',
    seed: 'solo-timer-regression',
  });

  // 1. Adaptive Solo starts Wajib Soal 1 with positive timer (>= 20s) and valid answeringTeamId
  const adaptiveCfg = {
    ...createDefaultLccConfig('solo'),
    scaleId: 'kilat' as const,
    timerMode: 'adaptive' as const,
    wajibTimerSeconds: 25,
    rebutanTimerSeconds: 15,
  };
  let s = createLccMatchState(adaptiveCfg, decks, 1000);
  s = advanceFromRoundBumper(s);
  assert.equal(s.phase, 'question_active');
  assert.equal(s.activeQuestion?.answeringTeamId, 'team_1');
  assert.equal(s.activeQuestion?.answerTimerSeconds, 25);

  // 2. Unlimited Solo sets answerTimerSeconds = 0 across Wajib, Lemparan, and Rebutan
  const unlimitedCfg = {
    ...createDefaultLccConfig('solo'),
    scaleId: 'kilat' as const,
    timerMode: 'unlimited' as const,
  };
  let u = createLccMatchState(unlimitedCfg, decks, 2000);
  u = advanceFromRoundBumper(u);
  assert.equal(u.phase, 'question_active');
  assert.equal(u.activeQuestion?.round, 'wajib');
  assert.equal(u.activeQuestion?.answerTimerSeconds, 0);

  // Complete 2 Wajib questions -> enter Lemparan bumper -> Lemparan Soal 1
  for (let i = 0; i < 2; i++) {
    u = submitActiveAnswer(u, {isCorrect: true});
    u = advanceAfterFeedback(u);
  }
  assert.equal(u.phase, 'round_bumper');
  assert.equal(u.round, 'lemparan');
  u = advanceFromRoundBumper(u);
  assert.equal(u.phase, 'question_active');
  assert.equal(u.activeQuestion?.answerTimerSeconds, 0);

  // Complete 1 Lemparan question -> enter Rebutan bumper -> Rebutan Soal 1
  u = submitActiveAnswer(u, {isCorrect: true});
  u = advanceAfterFeedback(u);
  assert.equal(u.phase, 'round_bumper');
  assert.equal(u.round, 'rebutan');
  u = advanceFromRoundBumper(u);
  assert.equal(u.phase, 'question_active');
  assert.equal(u.activeQuestion?.answerTimerSeconds, 0);
});


