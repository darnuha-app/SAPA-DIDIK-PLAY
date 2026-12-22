import test from 'node:test';
import assert from 'node:assert/strict';
import type {QuestionItemRecord} from '../../sdk';
import {
  DEFAULT_TKA_CONFIG,
  TKA_GAME_ID,
  advanceExpeditionQuestion,
  applyBotTurnResult,
  applyTactic5050,
  applyTacticSorotMetode,
  buildTkaSessionScorePayload,
  calculateTkaScore,
  calculateTkaStars,
  canParkBackupPost,
  canUseTactic5050,
  computeTkaSummary,
  createTkaGameState,
  evaluateTkaAnswer,
  extractSafeHint,
  extractTkaQuestions,
  jumpToTryoutQuestion,
  lockExpeditionAnswer,
  parkBackupPost,
  resolveTkaKeyboardAction,
  submitTryoutExam,
  tickTkaTimer,
  togglePauseTka,
  toggleTryoutRagu,
  updateTkaDraft,
  type TkaGroupQuestion,
  type TkaPairQuestion,
  type TkaPgComplexQuestion,
  type TkaSequenceQuestion,
} from './engine';
import {
  BOT_PROFILES,
  generateBotDecision,
  generateGenericBotDecision,
  scheduleBotDecision,
} from '../../sdk';

function makeRecord(
  partial: Partial<QuestionItemRecord> &
    Pick<QuestionItemRecord, 'id' | 'questionType' | 'prompt' | 'payload'>,
): QuestionItemRecord {
  return {
    packId: 'pack-tka-test',
    order: 0,
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: 'Pembahasan uji coba $2 + 2 = 4$.',
    mediaRefs: [],
    updatedAt: 1700000000000,
    ...partial,
  };
}

function buildSample5TypeRecords(): QuestionItemRecord[] {
  return [
    makeRecord({
      id: 'q-pg-single',
      order: 0,
      questionType: 'pilihan_ganda',
      prompt: 'Berapakah hasil dari $3 \\times 4$?',
      payload: {opsi: ['7', '12', '14', '16'], kunci: '12'},
    }),
    makeRecord({
      id: 'q-pg-complex',
      order: 1,
      questionType: 'pilihan_ganda',
      prompt: 'Pilih semua bilangan prima berikut ini!',
      payload: {
        opsi: ['2', '3', '4', '9'],
        kunci: '2',
        kunci_ganda: ['2', '3'],
      },
    }),
    makeRecord({
      id: 'q-boolean',
      order: 2,
      questionType: 'boolean',
      prompt: 'Fotosintesis tumbuhan hijau menghasilkan oksigen.',
      payload: {
        label_benar: 'Sesuai',
        label_salah: 'Tidak Sesuai',
        kunci: 'Sesuai',
      },
    }),
    makeRecord({
      id: 'q-group',
      order: 3,
      questionType: 'group',
      prompt: 'Kelompokkan perubahan wujud berikut!',
      payload: {
        kategori: ['Mencair', 'Membeku'],
        item_kategori: [
          {teks: 'Es batu di ruang terbuka', kategori: 'Mencair'},
          {teks: 'Air dimasukkan ke freezer', kategori: 'Membeku'},
          {teks: 'Mentega dipanaskan', kategori: 'Mencair'},
          {teks: 'Lilin cair didinginkan', kategori: 'Membeku'},
        ],
      },
    }),
    makeRecord({
      id: 'q-pair',
      order: 4,
      questionType: 'pair',
      prompt: 'Pasangkan besaran dengan satuannya!',
      payload: {
        pasangan: [
          {kiri: 'Panjang', kanan: 'Meter'},
          {kiri: 'Massa', kanan: 'Kilogram'},
          {kiri: 'Waktu', kanan: 'Sekon'},
        ],
      },
    }),
    makeRecord({
      id: 'q-seq',
      order: 5,
      questionType: 'sequence',
      prompt: 'Urutkan tahapan metamorfosis kupu-kupu!',
      payload: {
        urutan: ['Telur', 'Ulat', 'Kepompong', 'Kupu-kupu'],
      },
    }),
    makeRecord({
      id: 'q-media-skip',
      order: 6,
      questionType: 'media_clue',
      prompt: 'Tebak gambar ini',
      payload: {jawaban: 'Candi Borobudur', petunjuk: ['Di Jawa Tengah']},
    }),
  ];
}

test('extractTkaQuestions extracts all 5 TKA adapters and excludes media_clue', () => {
  const questions = extractTkaQuestions(buildSample5TypeRecords());
  assert.equal(questions.length, 6);
  assert.deepEqual(
    questions.map((q) => q.adapterKind),
    ['pg_single', 'pg_complex', 'boolean', 'group', 'pair', 'sequence'],
  );
});

test('PG Kompleks Parsial Adil Anti-Spam grades all-checked as 0.0 and partial selection fairly', () => {
  const questions = extractTkaQuestions(buildSample5TypeRecords());
  const pgComplex = questions[1] as TkaPgComplexQuestion;

  // Anti-spam: selecting ALL 4 options (2 right, 2 distractors) => 2/2 - 2/2 = 0.0!
  const spamEval = evaluateTkaAnswer(
    pgComplex,
    {kind: 'pg_complex', selectedOptions: ['2', '3', '4', '9']},
    'partial_fair',
  );
  assert.equal(spamEval.itemAccuracy, 0);
  assert.equal(spamEval.basePoints, 0);
  assert.equal(spamEval.isPerfect, false);

  // Selecting 1 correct and 0 wrong => 1/2 - 0 = 0.5
  const halfEval = evaluateTkaAnswer(
    pgComplex,
    {kind: 'pg_complex', selectedOptions: ['2']},
    'partial_fair',
  );
  assert.equal(halfEval.itemAccuracy, 0.5);
  assert.equal(halfEval.isPartial, true);

  // Selecting 2 correct and 1 wrong => 2/2 - 1/2 = 0.5
  const penalizedEval = evaluateTkaAnswer(
    pgComplex,
    {kind: 'pg_complex', selectedOptions: ['2', '3', '4']},
    'partial_fair',
  );
  assert.equal(penalizedEval.itemAccuracy, 0.5);

  // Selecting exact kunci_ganda => 1.0 (NOT using single `kunci`!)
  const perfectEval = evaluateTkaAnswer(
    pgComplex,
    {kind: 'pg_complex', selectedOptions: ['3', '2']},
    'partial_fair',
  );
  assert.equal(perfectEval.itemAccuracy, 1);
  assert.equal(perfectEval.isPerfect, true);

  // Strict TKA mode: 1 of 2 right => 0.0; both right & 0 wrong => 1.0
  assert.equal(
    evaluateTkaAnswer(
      pgComplex,
      {kind: 'pg_complex', selectedOptions: ['2']},
      'strict_tka',
    ).itemAccuracy,
    0,
  );
  assert.equal(
    evaluateTkaAnswer(
      pgComplex,
      {kind: 'pg_complex', selectedOptions: ['2', '3']},
      'strict_tka',
    ).itemAccuracy,
    1,
  );
});

test('group sanitization caps > 4 valid categories and filters invalid items cleanly', () => {
  const rec = makeRecord({
    id: 'q-group-overflow',
    questionType: 'group',
    prompt: 'Kelompokkan item berikut!',
    payload: {
      kategori: ['Kat1', 'KatKosong', 'Kat2', 'Kat3', 'Kat4', 'Kat5'],
      item_kategori: [
        {teks: 'Item A', kategori: 'Kat1'},
        {teks: 'Item B', kategori: 'Kat2'},
        {teks: 'Item C', kategori: 'Kat3'},
        {teks: 'Item D', kategori: 'Kat4'},
        {teks: 'Item E', kategori: 'Kat5'},
        {teks: 'Item Invalid', kategori: 'TidakAda'},
      ],
    },
  });

  const [q] = extractTkaQuestions([rec]);
  assert.ok(q && q.adapterKind === 'group');
  const groupQ = q as TkaGroupQuestion;
  assert.deepEqual(groupQ.kategori, ['Kat1', 'Kat2', 'Kat3', 'Kat4']);
  assert.equal(groupQ.trimmedCategoryCount, 1);
  assert.equal(groupQ.statements.length, 4);

  // Partial accuracy: 3 of 4 statements matched => 0.75
  const ev = evaluateTkaAnswer(
    groupQ,
    {
      kind: 'group',
      assignments: {0: 'Kat1', 1: 'Kat2', 2: 'Kat3', 3: 'Kat1'},
    },
    'partial_fair',
  );
  assert.equal(ev.itemAccuracy, 0.75);
  assert.equal(ev.correctSubItems, 3);
});

test('pair and sequence adapters grade per-item accuracy accurately', () => {
  const questions = extractTkaQuestions(buildSample5TypeRecords());
  const pairQ = questions[4] as TkaPairQuestion;
  const seqQ = questions[5] as TkaSequenceQuestion;

  // Pair: 2 of 3 right => 2/3
  const pairEval = evaluateTkaAnswer(
    pairQ,
    {kind: 'pair', matches: {0: 0, 1: 2, 2: 2}},
    'partial_fair',
  );
  assert.equal(pairEval.correctSubItems, 2);
  assert.equal(pairEval.totalSubItems, 3);
  assert.ok(Math.abs(pairEval.itemAccuracy - 2 / 3) < 1e-6);

  // Sequence: 2 of 4 positions right => 0.5
  const seqEval = evaluateTkaAnswer(
    seqQ,
    {kind: 'sequence', orderedPoolIndices: [0, 2, 1, 3]},
    'partial_fair',
  );
  assert.equal(seqEval.correctSubItems, 2);
  assert.equal(seqEval.itemAccuracy, 0.5);
});

test('tka_score (0-100), stars thresholds, and Expedition Combo Fokus (+15/+30/+45) work strictly', () => {
  assert.equal(calculateTkaStars(80), 3);
  assert.equal(calculateTkaStars(79), 2);
  assert.equal(calculateTkaStars(55), 2);
  assert.equal(calculateTkaStars(54), 1);
  assert.equal(calculateTkaScore([{itemAccuracy: -0.5}], 1), 0);

  const questions = extractTkaQuestions(buildSample5TypeRecords()).slice(0, 4);
  let state = createTkaGameState(
    questions,
    {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'},
    1000,
  );

  // Q0 PG Single perfect (streak 1 -> combo 0)
  state = updateTkaDraft(state, 'q-pg-single', {
    kind: 'pg_single',
    selectedOption: '12',
  });
  state = lockExpeditionAnswer(state);
  assert.equal(state.evaluations['q-pg-single'].comboBonus, 0);
  state = advanceExpeditionQuestion(state, 2000);

  // Q1 PG Complex perfect (streak 2 -> combo +15)
  state = updateTkaDraft(state, 'q-pg-complex', {
    kind: 'pg_complex',
    selectedOptions: ['2', '3'],
  });
  state = lockExpeditionAnswer(state);
  assert.equal(state.evaluations['q-pg-complex'].comboBonus, 15);
  state = advanceExpeditionQuestion(state, 3000);

  // Q2 Boolean perfect (streak 3 -> combo +30)
  state = updateTkaDraft(state, 'q-boolean', {
    kind: 'boolean',
    selectedOption: 'Sesuai',
  });
  state = lockExpeditionAnswer(state);
  assert.equal(state.evaluations['q-boolean'].comboBonus, 30);
  state = advanceExpeditionQuestion(state, 4000);

  // Q3 Group perfect (streak 4 -> combo +45)
  state = updateTkaDraft(state, 'q-group', {
    kind: 'group',
    assignments: {0: 'Mencair', 1: 'Membeku', 2: 'Mencair', 3: 'Membeku'},
  });
  state = lockExpeditionAnswer(state);
  assert.equal(state.evaluations['q-group'].comboBonus, 45);
  state = advanceExpeditionQuestion(state, 5000);

  assert.equal(state.phase, 'finished');
  const summary = computeTkaSummary(state);
  assert.equal(summary.tkaScore, 100);
  assert.equal(summary.stars, 3);
  assert.equal(summary.totalPoints, 400 + 15 + 30 + 45);
  assert.equal(summary.bestStreak, 4);
});

test('tryout_sim preserves drafts & raguIds across pause, auto-submits on 00:00, and builds valid session_scores payload', () => {
  const questions = extractTkaQuestions(buildSample5TypeRecords()).slice(0, 3);
  let state = createTkaGameState(
    questions,
    {
      ...DEFAULT_TKA_CONFIG,
      gameMode: 'tryout_sim',
      tryoutPaceMode: 'fast_90s',
    },
    10_000,
  );

  // 3 questions * 90s = 270s
  assert.equal(state.remainingSeconds, 270);

  // Answer Q0, mark Q1 Ragu-Ragu, leave Q2 blank
  state = updateTkaDraft(state, 'q-pg-single', {
    kind: 'pg_single',
    selectedOption: '12',
  });
  state = jumpToTryoutQuestion(state, 1);
  state = toggleTryoutRagu(state);
  state = updateTkaDraft(state, 'q-pg-complex', {
    kind: 'pg_complex',
    selectedOptions: ['2', '3'],
  });
  assert.deepEqual(state.raguIds, ['q-pg-complex']);
  assert.equal(Object.keys(state.evaluations).length, 0); // NO mid-session spoiler!

  // Pause freezes timer and keeps drafts intact
  state = togglePauseTka(state, 20_000);
  state = tickTkaTimer(state, 10, 30_000);
  assert.equal(state.remainingSeconds, 270);
  state = togglePauseTka(state, 35_000);

  // Tick down to 00:00 -> auto-submit!
  state = tickTkaTimer(state, 270, 50_000);
  assert.equal(state.phase, 'finished');
  assert.equal(state.timedOut, true);
  assert.equal(Object.keys(state.evaluations).length, 3);

  const payload = buildTkaSessionScorePayload(
    state,
    {
      id: 'pack-tka-test',
      level: 'SD',
      kelas: '6',
      phase: 'C',
      subject: 'Matematika & IPA',
    },
    'desktop',
    50_000,
  );

  assert.equal(payload.game_id, TKA_GAME_ID);
  assert.equal(payload.package_id, 'pack-tka-test');
  assert.equal(payload.device_class, 'desktop');
  assert.equal(payload.game_mode, 'tryout_sim');
  assert.equal(payload.total_items, 3);
  assert.equal(payload.tka_score, 67); // 2/3 = 66.67 -> 67
  assert.equal(payload.stars, 2);
  assert.equal(payload.ragu_count, 1);
  assert.deepEqual(payload.lifelines_used, []);
  assert.ok(payload.duration >= 1);

  // Manual submit path also works when not timed out
  const manualState = submitTryoutExam(
    createTkaGameState(questions, {...DEFAULT_TKA_CONFIG, gameMode: 'tryout_sim'}),
    60_000,
    false,
  );
  assert.equal(manualState.phase, 'finished');
  assert.equal(manualState.timedOut, false);
});

// ============================================================================
// STAGE 10B UNIT TESTS
// ============================================================================

test('Stage 10B 50:50 handles PG Tunggal, PG Kompleks (<2 distractor guard), Boolean disable, Group, Pair, Sequence', () => {
  const questions = extractTkaQuestions(buildSample5TypeRecords());

  // 1) PG Tunggal (4 opsi, 1 kunci -> removes 2 distractors leaving 2 options = 50:50)
  let s1 = createTkaGameState(questions, {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  assert.equal(canUseTactic5050(s1).allowed, true);
  s1 = applyTactic5050(s1);
  assert.equal(s1.tactic5050UsedCount, 1);
  assert.equal(s1.eliminatedOptionsByQ['q-pg-single'].length, 2);
  assert.ok(!s1.eliminatedOptionsByQ['q-pg-single'].includes('12'));
  assert.deepEqual(s1.lifelinesUsed, ['50_50']);

  // 2) PG Kompleks with only 1 distractor (< 2 distractors) -> auto-disabled & does NOT consume quota
  const pgComplex1Wrong = extractTkaQuestions([
    makeRecord({
      id: 'q-pgc-1wrong',
      questionType: 'pilihan_ganda',
      prompt: 'Pilih dua bilangan genap!',
      payload: {opsi: ['2', '4', '7'], kunci: '2', kunci_ganda: ['2', '4']},
    }),
  ]);
  let s2 = createTkaGameState(pgComplex1Wrong, {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  assert.equal(canUseTactic5050(s2).allowed, false);
  s2 = applyTactic5050(s2);
  assert.equal(s2.tactic5050UsedCount, 0);

  // PG Kompleks with 2 distractors -> allowed, eliminates 1 distractor
  let s3 = createTkaGameState([questions[1]], {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  assert.equal(canUseTactic5050(s3).allowed, true);
  s3 = applyTactic5050(s3);
  assert.equal(s3.tactic5050UsedCount, 1);
  assert.equal(s3.eliminatedOptionsByQ['q-pg-complex'].length, 1);

  // 3) Boolean -> auto-disabled
  const sBool = createTkaGameState([questions[2]], {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  assert.equal(canUseTactic5050(sBool).allowed, false);

  // 4) Group -> auto-fills & locks 1 statement
  let sGroup = createTkaGameState([questions[3]], {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  sGroup = applyTactic5050(sGroup);
  assert.deepEqual(sGroup.lockedSubItemsByQ['q-group']?.groupIndices, [0]);
  assert.equal(
    (sGroup.drafts['q-group'] as {kind: 'group'; assignments: Record<number, string>})
      .assignments[0],
    'Mencair',
  );

  // 5) Pair -> auto-locks 1 correct pair
  let sPair = createTkaGameState([questions[4]], {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  sPair = applyTactic5050(sPair);
  assert.deepEqual(sPair.lockedSubItemsByQ['q-pair']?.pairLeftIndices, [0]);
  assert.equal(
    (sPair.drafts['q-pair'] as {kind: 'pair'; matches: Record<number, number>}).matches[0],
    0,
  );

  // 6) Sequence -> auto-locks slot 0 with poolIndex 0
  let sSeq = createTkaGameState([questions[5]], {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  sSeq = applyTactic5050(sSeq);
  assert.deepEqual(sSeq.lockedSubItemsByQ['q-seq']?.sequenceSlots, [0]);
  assert.equal(
    (sSeq.drafts['q-seq'] as {kind: 'sequence'; orderedPoolIndices: number[]})
      .orderedPoolIndices[0],
    0,
  );

  // Quota cap max 2x per session
  const multiQ = [questions[0], questions[3], questions[4]];
  let capped = createTkaGameState(multiQ, {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  capped = applyTactic5050(capped);
  capped = lockExpeditionAnswer(capped);
  capped = advanceExpeditionQuestion(capped);
  capped = applyTactic5050(capped);
  capped = lockExpeditionAnswer(capped);
  capped = advanceExpeditionQuestion(capped);
  assert.equal(capped.tactic5050UsedCount, 2);
  assert.equal(canUseTactic5050(capped).allowed, false);
});

test('Stage 10B extractSafeHint strips answer leaks and falls back safely when pembahasan only states the answer', () => {
  const [pgSingle] = extractTkaQuestions([
    makeRecord({
      id: 'q-leak-test',
      questionType: 'pilihan_ganda',
      prompt: 'Hitung luas persegi dengan sisi 6 cm.',
      pembahasan:
        'Gunakan rumus luas persegi s x s untuk menghitung bidang tersebut. Jadi jawabannya adalah B.',
      payload: {opsi: ['12 cm2', '36 cm2', '24 cm2', '18 cm2'], kunci: '36 cm2'},
    }),
  ]);

  const safeRes = extractSafeHint(pgSingle);
  assert.ok(safeRes.hintText);
  assert.ok(!/jawabannya/i.test(safeRes.hintText!));
  assert.ok(!/adalah\s+B/i.test(safeRes.hintText!));

  // Pure leak / empty pembahasan triggers safe fallback (eliminates 1 distractor on PG Single)
  const [pureLeakQ] = extractTkaQuestions([
    makeRecord({
      id: 'q-pure-leak',
      questionType: 'pilihan_ganda',
      prompt: 'Manakah ibu kota Indonesia?',
      pembahasan: 'Jadi jawabannya adalah B (Jakarta).',
      payload: {opsi: ['Bandung', 'Jakarta', 'Surabaya', 'Medan'], kunci: 'Jakarta'},
    }),
  ]);

  const leakExtracted = extractSafeHint(pureLeakQ);
  assert.equal(leakExtracted.hintText, null);
  assert.equal(leakExtracted.shouldFallbackToEliminateOrKeyword, true);

  let state = createTkaGameState([pureLeakQ], {...DEFAULT_TKA_CONFIG, gameMode: 'ekspedisi'});
  state = applyTacticSorotMetode(state);
  assert.equal(state.tacticSorotUsedCount, 1);
  assert.equal(state.eliminatedOptionsByQ['q-pure-leak'].length, 1);
  assert.ok(!state.eliminatedOptionsByQ['q-pure-leak'].includes('Jakarta'));
  assert.equal(state.revealedHintsByQ['q-pure-leak']?.usedFallbackElimination, true);
  assert.ok(state.lifelinesUsed.includes('sorot_metode'));
});

test('Stage 10B Pos Cadangan parks current pos to queue tail in Ekspedisi Solo and is blocked on vs_bot & local_teams', () => {
  const questions = extractTkaQuestions(buildSample5TypeRecords()).slice(0, 3);
  let soloState = createTkaGameState(questions, {
    ...DEFAULT_TKA_CONFIG,
    gameMode: 'ekspedisi',
    stage10bSlots: {playModeExtension: 'solo'},
  });

  assert.equal(canParkBackupPost(soloState).allowed, true);
  soloState = parkBackupPost(soloState);
  assert.deepEqual(
    soloState.questions.map((q) => q.id),
    ['q-pg-complex', 'q-boolean', 'q-pg-single'],
  );
  assert.deepEqual(soloState.parkedQuestionIds, ['q-pg-single']);
  assert.ok(soloState.lifelinesUsed.includes('pos_cadangan'));

  // Must be blocked on vs_bot and local_teams
  const botState = createTkaGameState(questions, {
    ...DEFAULT_TKA_CONFIG,
    gameMode: 'ekspedisi',
    stage10bSlots: {playModeExtension: 'vs_bot', botDifficulty: 'medium'},
  });
  assert.equal(canParkBackupPost(botState).allowed, false);
  assert.equal(parkBackupPost(botState).questions[0].id, 'q-pg-single');

  const teamState = createTkaGameState(questions, {
    ...DEFAULT_TKA_CONFIG,
    gameMode: 'ekspedisi',
    stage10bSlots: {playModeExtension: 'local_teams'},
  });
  assert.equal(canParkBackupPost(teamState).allowed, false);
  assert.equal(parkBackupPost(teamState).questions[0].id, 'q-pg-single');
});

test('Stage 10B vs_bot scheduleBotDecision cancel() prevents callbacks and local_teams alternates turns & scores', async () => {
  const records = buildSample5TypeRecords().slice(0, 2);
  const decision = generateBotDecision(records[0], {difficulty: 'hard'});
  const genericDecision = generateGenericBotDecision(
    {
      prompt: records[1].prompt,
      questionType: 'pilihan_ganda',
      options: ['2', '3', '4', '9'],
      correctAnswer: '2',
    },
    {difficulty: 'medium'},
  );
  assert.equal(genericDecision.botName, BOT_PROFILES.medium.displayName);

  // scheduleBotDecision cancel() prevents onAnswer from firing
  let fired = false;
  const cancel = scheduleBotDecision(
    {...decision, thinkDurationMs: 25, readingMs: 10},
    {onAnswer: () => { fired = true; }},
  );
  cancel();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(fired, false);

  // vs_bot payload records bot opponent score & lifelines_used cleanly
  const qs = extractTkaQuestions(records);
  let vsBot = createTkaGameState(qs, {
    ...DEFAULT_TKA_CONFIG,
    gameMode: 'ekspedisi',
    stage10bSlots: {playModeExtension: 'vs_bot', botDifficulty: 'easy'},
  });
  vsBot = applyBotTurnResult(vsBot, 'q-pg-single', {
    questionId: 'q-pg-single',
    isCorrect: true,
    points: 100,
    statusLabel: 'Kak Raka selesai',
  });
  assert.equal(vsBot.botState?.totalPoints, 100);

  // local_teams turn alternation and podium winner calculation
  let teams = createTkaGameState(qs, {
    ...DEFAULT_TKA_CONFIG,
    gameMode: 'ekspedisi',
    stage10bSlots: {
      playModeExtension: 'local_teams',
      teamNames: ['Garuda', 'Elang'],
    },
  });
  assert.equal(teams.localTeamsState?.activeTeamIndex, 0);
  teams = updateTkaDraft(teams, 'q-pg-single', {
    kind: 'pg_single',
    selectedOption: '12',
  });
  teams = lockExpeditionAnswer(teams);
  assert.equal(teams.localTeamsState?.teams[0].totalPoints, 100);
  teams = advanceExpeditionQuestion(teams);
  assert.equal(teams.localTeamsState?.activeTeamIndex, 1);

  const packMeta = {
    id: 'pack-tka-test',
    level: 'SD' as const,
    kelas: '6',
    phase: 'C' as const,
    subject: 'Matematika',
  };
  const teamPayload = buildTkaSessionScorePayload(teams, packMeta, 'ifp');
  assert.deepEqual(teamPayload.team_names, ['Garuda', 'Elang']);
  assert.equal(teamPayload.winner, 'left');
  assert.equal(teamPayload.team_size, 2);
});

test('Stage 10B resolveTkaKeyboardAction respects input focus, modals, pause overlay, and mode guards', () => {
  const baseInput = {
    key: '1',
    phase: 'playing' as const,
    gameMode: 'ekspedisi' as const,
    playModeExtension: 'solo' as const,
    isPaused: false,
    isCurrentLocked: false,
    isLastQuestion: false,
    canLockExpedition: true,
    isScratchpadOpen: false,
    isConfirmModalOpen: false,
    isMobileNavOpen: false,
    isInputFocused: false,
    adapterKind: 'pg_single' as const,
    optionCount: 4,
    eliminatedOptions: ['7'],
    optionTexts: ['7', '12', '14', '16'],
  };

  // Eliminated option '1' ('7') is blocked; '2' ('12') works
  assert.equal(resolveTkaKeyboardAction(baseInput), null);
  assert.deepEqual(resolveTkaKeyboardAction({...baseInput, key: '2'}), {
    type: 'SELECT_OPTION_INDEX',
    index: 1,
  });

  // Blocked inside focused input
  assert.equal(
    resolveTkaKeyboardAction({...baseInput, key: 'c', isInputFocused: true}),
    null,
  );

  // Blocked while paused except 'p' and 'Escape'
  assert.equal(
    resolveTkaKeyboardAction({...baseInput, key: 'Enter', isPaused: true}),
    null,
  );
  assert.deepEqual(
    resolveTkaKeyboardAction({...baseInput, key: 'p', isPaused: true}),
    {type: 'TOGGLE_PAUSE'},
  );
  assert.deepEqual(
    resolveTkaKeyboardAction({...baseInput, key: 'Escape', isPaused: true}),
    {type: 'TOGGLE_PAUSE'},
  );

  // Confirm modal captures Escape and blocks everything else
  assert.deepEqual(
    resolveTkaKeyboardAction({
      ...baseInput,
      key: 'Escape',
      isConfirmModalOpen: true,
    }),
    {type: 'CLOSE_CONFIRM_MODAL'},
  );
  assert.equal(
    resolveTkaKeyboardAction({
      ...baseInput,
      key: 'p',
      isConfirmModalOpen: true,
    }),
    null,
  );

  // 'r' triggers Pos Cadangan in Ekspedisi Solo, Ragu-Ragu in Tryout, and null in vs_bot
  assert.deepEqual(resolveTkaKeyboardAction({...baseInput, key: 'r'}), {
    type: 'USE_POS_CADANGAN',
  });
  assert.deepEqual(
    resolveTkaKeyboardAction({...baseInput, key: 'r', gameMode: 'tryout_sim'}),
    {type: 'TOGGLE_RAGU'},
  );
  assert.equal(
    resolveTkaKeyboardAction({
      ...baseInput,
      key: 'r',
      playModeExtension: 'vs_bot',
    }),
    null,
  );
});

