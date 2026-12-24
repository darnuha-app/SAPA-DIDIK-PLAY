import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MYSTERY_GAME_ID,
  MYSTERY_LUCKY_BOX_BONUS,
  DEFAULT_STAGE_8B_SLOTS,
  TIMED_DETECTIVE_CLUE2_MS,
  TIMED_DETECTIVE_CLUE3_MS,
  TIMED_DETECTIVE_TOTAL_MS,
  advanceToNextMystery,
  buildMysteryBoardTiles,
  buildMysteryMcqOptions,
  buildMysterySessionScorePayload,
  calculateMysteryStars,
  calculateMysteryStreakBonus,
  computePeekTileMask,
  createMysteryGameState,
  dismissMysteryLuckyBanner,
  extractMysteryQuestions,
  getMysteryPotentialTier,
  getMysteryTimerRemainingSec,
  holdMysteryTimer,
  isPeekVisualAvailable,
  passClassTeamTurn,
  resolveDefaultAutoReadForPhase,
  resolveMysteryKeyboardAction,
  resolveMysteryOptionsGridLayout,
  resolveRecommendedMysteryMode,
  resolveRevealedMystery,
  revealMysteryCurtain,
  revealNextMysteryClue,
  sanitizeMysteryTextForTts,
  selectMysteryBoardTile,
  shouldUsePeekTiles,
  submitSoloMcqAnswer,
  tickMysteryTimer,
  togglePauseMystery,
  type MysteryConfig,
  type MysteryQuestion,
} from './engine';
import type {QuestionItemRecord} from '../../sdk';

function makeMediaClueRecord(
  id: string,
  jawaban: string,
  petunjuk: string[],
  overrides: Partial<{
    pertanyaan: string;
    visual_type: 'none' | 'emoji' | 'svg' | 'url';
    visual_content: string;
    opsi: string[];
    pembahasan: string;
  }> = {},
): QuestionItemRecord {
  const visualType = overrides.visual_type ?? 'emoji';
  const visualContent = overrides.visual_content ?? (visualType === 'none' ? '' : '🦁');
  const pembahasan = overrides.pembahasan ?? `Penjelasan singkat untuk ${jawaban}.`;
  return {
    id,
    packId: 'pack-mystery-test',
    questionType: 'media_clue',
    order: 1,
    prompt: overrides.pertanyaan ?? 'Siapakah Aku?',
    visualType,
    visualContent,
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan,
    mediaRefs: [],
    updatedAt: 1738368000000,
    payload: {
      jawaban,
      petunjuk,
      ...(overrides.opsi ? {opsi: overrides.opsi} : {}),
    },
  };
}

const DEFAULT_SOLO_MCQ_CONFIG: MysteryConfig = {
  gameMode: 'solo_mcq',
  classVariant: 'single_class',
  teamCount: 2,
  stage8bSlots: DEFAULT_STAGE_8B_SLOTS,
};

test('extractMysteryQuestions handles 1, 2, and 3+ clues, default prompt, no-visual shrinkage flag, and filters non-media_clue', () => {
  const records: QuestionItemRecord[] = [
    makeMediaClueRecord('m-1', 'Segi Enam', ['Punya 6 sisi lurus.'], {
      pertanyaan: '',
      visual_type: 'none',
      visual_content: '',
    }),
    makeMediaClueRecord('m-2', 'Komodo', ['Kadal terbesar di dunia.', 'Berasal dari NTT.'], {
      visual_type: 'emoji',
      visual_content: '🦎',
    }),
    makeMediaClueRecord('m-3', 'Matahari', ['Bintang di pusat tata surya.', 'Terbit dari timur.', 'Sumber energi bumi.', 'Jaraknya 150 juta km.']),
    {
      id: 'pg-ignored',
      packId: 'pack-mystery-test',
      questionType: 'pilihan_ganda',
      order: 4,
      prompt: 'Bukan media_clue',
      mediaRefs: [],
      updatedAt: 1738368000000,
      payload: {
        tipe: 'pilihan_ganda',
        pertanyaan: 'Bukan media_clue',
        opsi: ['A', 'B'],
        kunci: 'A',
      },
    },
  ];

  const questions = extractMysteryQuestions(records);
  assert.equal(questions.length, 3);
  assert.equal(questions[0].prompt, 'Siapakah Aku?');
  assert.equal(questions[0].hasVisual, false);
  assert.equal(questions[0].petunjuk.length, 1);
  assert.equal(questions[1].hasVisual, true);
  assert.equal(questions[1].petunjuk.length, 2);
  assert.equal(questions[2].petunjuk.length, 4);
});

test('tier points (+300/+200/+100) adapt cleanly across 1, 2, and 3+ clues and drop 1 step on wrong MCQ guess without negative score', () => {
  assert.deepEqual(getMysteryPotentialTier(1, 0), {points: 300, bucket: 1});
  assert.deepEqual(getMysteryPotentialTier(2, 0), {points: 200, bucket: 2});
  assert.deepEqual(getMysteryPotentialTier(3, 0), {points: 100, bucket: 3});
  assert.deepEqual(getMysteryPotentialTier(4, 0), {points: 100, bucket: 3});

  // Wrong MCQ guess steps tier down (300 -> 200 -> 100) without ever going below 100 or subtracting score
  assert.deepEqual(getMysteryPotentialTier(1, 1), {points: 200, bucket: 2});
  assert.deepEqual(getMysteryPotentialTier(1, 2), {points: 100, bucket: 3});
  assert.deepEqual(getMysteryPotentialTier(1, 5), {points: 100, bucket: 3});

  const questions = extractMysteryQuestions([
    makeMediaClueRecord('q1', 'Apel', ['Buah renyah', 'Warnanya merah atau hijau', 'Tumbuh di Malang']),
    makeMediaClueRecord('q2', 'Jeruk', ['Kaya vitamin C']),
    makeMediaClueRecord('q3', 'Mangga', ['Buah tropis manis']),
  ]);

  let state = createMysteryGameState(questions, DEFAULT_SOLO_MCQ_CONFIG, 1000, () => 0.1);
  const wrongOpt = state.currentOptions.find((o) => !o.isCorrect)!;
  const correctOpt = state.currentOptions.find((o) => o.isCorrect)!;

  const wrongRes = submitSoloMcqAnswer(state, wrongOpt.id);
  assert.equal(wrongRes.outcome, 'wrong');
  state = wrongRes.nextState;
  assert.equal(state.totalScore, 0, 'Wrong answer must never deduct score');
  assert.equal(state.wrongAttempts, 1);
  assert.equal(state.isCurtainRevealed, false, 'Curtain must stay closed on wrong MCQ guess');
  assert.equal(state.suggestNextCluePulse, true, 'Locked clue button should pulse gently');
  assert.equal(
    getMysteryPotentialTier(state.revealedClueCount, state.wrongPenaltyStepsOnCurrent).points,
    200,
    'Potential tier drops 300 -> 200 after 1 wrong guess',
  );

  // Now answer correctly -> awards +200 (bucket 2), 0 streak bonus because not first-try
  const correctRes = submitSoloMcqAnswer(state, correctOpt.id);
  assert.equal(correctRes.outcome, 'correct');
  state = correctRes.nextState;
  assert.equal(state.isCurtainRevealed, true);
  assert.equal(state.baseScore, 200);
  assert.equal(state.streakBonusTotal, 0);
  assert.equal(state.totalScore, 200);
  assert.equal(state.solvedClue2, 1);
});

test('streak bonus (+25/+50/+75 cap) accumulates in Mandiri & 1 Kelas, while stars depend STRICTLY on base_score / (total_items * 300)', () => {
  assert.equal(calculateMysteryStreakBonus(0), 0);
  assert.equal(calculateMysteryStreakBonus(1), 0);
  assert.equal(calculateMysteryStreakBonus(2), 25);
  assert.equal(calculateMysteryStreakBonus(3), 50);
  assert.equal(calculateMysteryStreakBonus(4), 75);
  assert.equal(calculateMysteryStreakBonus(7), 75);

  // Isolated star rating check: 4 items -> max base = 1200.
  // Suppose player got Clue 2 (+200) on all 4 items first-try -> base = 800 (66.7% -> 2 stars!)
  // Even though streak bonus adds +25 + +50 + +75 = +150 (total = 950 -> 79.2%), stars MUST remain 2★!
  const questions = extractMysteryQuestions([
    makeMediaClueRecord('s1', 'A1', ['C1', 'C2']),
    makeMediaClueRecord('s2', 'A2', ['C1', 'C2']),
    makeMediaClueRecord('s3', 'A3', ['C1', 'C2']),
    makeMediaClueRecord('s4', 'A4', ['C1', 'C2']),
  ]);

  let state = createMysteryGameState(
    questions,
    {
      gameMode: 'solo_selfcheck',
      classVariant: 'single_class',
      teamCount: 2,
      stage8bSlots: DEFAULT_STAGE_8B_SLOTS,
    },
    1000,
  );

  for (let i = 0; i < 4; i++) {
    state = revealNextMysteryClue(state); // Open Clue 2 (+200 tier)
    state = revealMysteryCurtain(state);
    state = resolveRevealedMystery(state, true, 1000 + (i + 1) * 2000);
  }

  assert.equal(state.phase, 'finished');
  assert.equal(state.baseScore, 800);
  assert.equal(state.streakBonusTotal, 150); // 0 + 25 + 50 + 75
  assert.equal(state.totalScore, 950);
  assert.equal(state.bestStreak, 4);
  assert.equal(state.solvedClue2, 4);
  assert.equal(
    calculateMysteryStars(state.baseScore, state.questions.length),
    2,
    'Stars must be computed purely from base_score (66.7% -> 2★), never inflated by streak bonus!',
  );

  // Verify boundary thresholds: 75% -> 3★, 45% -> 2★, 44% -> 1★
  assert.equal(calculateMysteryStars(900, 4), 3); // 75%
  assert.equal(calculateMysteryStars(540, 4), 2); // 45%
  assert.equal(calculateMysteryStars(520, 4), 1); // 43.3%
});

test('Class Stage Duel 2–4 Regu: [Salah -> Lempar Regu] keeps curtain closed (anti-spoiler), rotates teams, and alerts when all teams tried', () => {
  const questions = extractMysteryQuestions([
    makeMediaClueRecord('c1', 'Borobudur', ['Candi Buddha terbesar', 'Di Magelang']),
    makeMediaClueRecord('c2', 'Prambanan', ['Candi Hindu terbesar']),
  ]);

  let state = createMysteryGameState(
    questions,
    {
      gameMode: 'class_stage',
      classVariant: 'team_duel',
      teamCount: 3,
      stage8bSlots: DEFAULT_STAGE_8B_SLOTS,
    },
    5000,
  );

  assert.equal(state.teams.length, 3);
  assert.equal(state.activeTeamIndex, 0); // Tim Merah
  assert.equal(state.isCurtainRevealed, false);

  // Pass 1: Merah salah -> Lempar ke Biru (curtain MUST stay closed!)
  state = passClassTeamTurn(state);
  assert.equal(state.isCurtainRevealed, false);
  assert.equal(state.wrongAttempts, 1);
  assert.equal(state.activeTeamIndex, 1); // Tim Biru
  assert.equal(state.allTeamsTriedOnCurrent, false);
  assert.match(state.teamPassBanner ?? '', /Tim Biru/);

  // Pass 2: Biru salah -> Lempar ke Hijau
  state = passClassTeamTurn(state);
  assert.equal(state.isCurtainRevealed, false);
  assert.equal(state.wrongAttempts, 2);
  assert.equal(state.activeTeamIndex, 2); // Tim Hijau
  assert.equal(state.allTeamsTriedOnCurrent, false);
  assert.match(state.teamPassBanner ?? '', /Tim Hijau/);

  // Pass 3: Hijau salah -> all 3 teams have now tried!
  state = passClassTeamTurn(state);
  assert.equal(state.isCurtainRevealed, false);
  assert.equal(state.wrongAttempts, 3);
  assert.equal(state.allTeamsTriedOnCurrent, true);
  assert.match(state.teamPassBanner ?? '', /Semua regu sudah menebak/);

  // Teacher now reveals curtain and marks Tim Merah correct (+300)
  state = revealMysteryCurtain(state);
  assert.equal(state.isCurtainRevealed, true);
  state = resolveRevealedMystery(state, true, 9000);
  assert.equal(state.teams[0].score, 300);
  assert.equal(state.currentIndex, 1);
  assert.equal(state.isCurtainRevealed, false, 'Next mystery starts with curtain closed');
});

test('distractor generator & mini-pack guard: uses explicit opsi, avoids duplicates on <3 unique answers, and recommends Kartu Jujur on mobile', () => {
  // Mini-pack with only 2 unique answers & no explicit opsi
  const miniQuestions = extractMysteryQuestions([
    makeMediaClueRecord('m1', 'Segi Enam', ['6 sisi']),
    makeMediaClueRecord('m2', 'Segitiga', ['3 sisi']),
  ]);

  const phoneRec = resolveRecommendedMysteryMode(390, miniQuestions);
  assert.equal(phoneRec.recommendedMode, 'solo_selfcheck');
  assert.equal(phoneRec.hasEnoughForMcq, false);

  const laptopRec = resolveRecommendedMysteryMode(1280, miniQuestions);
  assert.equal(laptopRec.recommendedMode, 'class_stage');

  const miniOptions = buildMysteryMcqOptions(miniQuestions[0], miniQuestions, () => 0.5);
  assert.equal(miniOptions.options.length, 2, 'Mini pack must NEVER fabricate duplicate distractors');
  assert.equal(miniOptions.isMiniPackLimited, true);
  assert.equal(new Set(miniOptions.options.map((o) => o.label)).size, 2);

  // Explicit opsi respected directly
  const explicitQ = extractMysteryQuestions([
    makeMediaClueRecord('e1', 'Fotosintesis', ['Proses membuat makanan'], {
      opsi: ['Fotosintesis', 'Respirasi', 'Evaporasi', 'Fermentasi'],
    }),
  ]);
  const explicitRec = resolveRecommendedMysteryMode(360, explicitQ);
  assert.equal(explicitRec.recommendedMode, 'solo_mcq');
  const explicitOpts = buildMysteryMcqOptions(explicitQ[0], explicitQ, () => 0.3);
  assert.equal(explicitOpts.options.length, 4);
  assert.equal(explicitOpts.options.filter((o) => o.isCorrect).length, 1);
});

test('adaptive MCQ grid switches between 2x2 (<=20 chars & no KaTeX) and 1x4 (>20 chars or contains KaTeX)', () => {
  assert.equal(
    resolveMysteryOptionsGridLayout([
      {label: 'Segitiga'},
      {label: 'Persegi'},
      {label: 'Lingkaran'},
      {label: 'Trapesium'},
    ]),
    'grid_2x2',
  );

  assert.equal(
    resolveMysteryOptionsGridLayout([
      {label: 'Proklamasi Kemerdekaan Indonesia 1945'},
      {label: 'Peristiwa Rengasdengklok Sebelum Kemerdekaan'},
      {label: 'Konferensi Meja Bundar di Den Haag'},
    ]),
    'stack_1x4',
  );

  assert.equal(
    resolveMysteryOptionsGridLayout([
      {label: '$\\frac{1}{2}$'},
      {label: '$\\frac{1}{4}$'},
      {label: '$\\frac{3}{4}$'},
    ]),
    'stack_1x4',
  );
});

test('session_scores payload contains required Tahap 8A telemetry fields and excludes pause duration', () => {
  const questions: MysteryQuestion[] = extractMysteryQuestions([
    makeMediaClueRecord('p1', 'Kucing', ['Hewan peliharaan', 'Mengeong']),
    makeMediaClueRecord('p2', 'Kelinci', ['Telinga panjang', 'Suka wortel']),
    makeMediaClueRecord('p3', 'Kura-kura', ['Punya tempurung', 'Berjalan pelan']),
  ]);

  let state = createMysteryGameState(questions, DEFAULT_SOLO_MCQ_CONFIG, 10_000, () => 0.2);

  // Solve Q1 on clue 1 (+300)
  const c1 = state.currentOptions.find((o) => o.isCorrect)!;
  state = submitSoloMcqAnswer(state, c1.id).nextState;
  state = advanceToNextMystery(state, 14_000, () => 0.2);

  // Pause for 10 full seconds (14_000 -> 24_000)
  state = togglePauseMystery(state, 14_000);
  state = togglePauseMystery(state, 24_000);

  // Solve Q2 on clue 1 (+300 + 25 streak)
  const c2 = state.currentOptions.find((o) => o.isCorrect)!;
  state = submitSoloMcqAnswer(state, c2.id).nextState;
  state = advanceToNextMystery(state, 27_000, () => 0.2);

  // Solve Q3 on clue 2 (+200 + 50 streak)
  state = revealNextMysteryClue(state);
  const c3 = state.currentOptions.find((o) => o.isCorrect)!;
  state = submitSoloMcqAnswer(state, c3.id).nextState;
  state = advanceToNextMystery(state, 30_000, () => 0.2);

  assert.equal(state.phase, 'finished');
  assert.equal(state.gallery.length, 3);

  const payload = buildMysterySessionScorePayload(
    state,
    {
      id: 'pack-fauna',
      level: 'SD',
      kelas: '3-4',
      phase: 'B',
      subject: 'IPAS',
    },
    'phone',
    30_000,
  );

  assert.equal(payload.game_id, MYSTERY_GAME_ID);
  assert.equal(payload.package_id, 'pack-fauna');
  assert.equal(payload.phase, 'B');
  assert.equal(payload.subject, 'IPAS');
  assert.equal(payload.device_class, 'phone');
  assert.equal(payload.game_mode, 'solo_mcq');
  assert.equal(payload.total_items, 3);
  assert.equal(payload.score, 875); // 300 + 325 + 250
  assert.equal(payload.stars, 3); // base_score 800 / 900 = 88.9% -> 3★
  assert.equal(payload.solved_clue_1, 2);
  assert.equal(payload.solved_clue_2, 1);
  assert.equal(payload.solved_clue_3, 0);
  assert.equal(payload.wrong_attempts, 0);
  assert.equal(payload.best_streak, 3);
  // Active elapsed time: (30_000 - 10_000) - 10_000 pause = 10_000ms = 10s
  assert.equal(payload.duration, 10);
});

// ============================================================================
// TAHAP 8B UNIT TESTS
// ============================================================================

test('8B Number Board (1..N) preserves every question 1-to-1, disables Kotak Berkah on mini pack (N < 4), and isolates +50 luck_bonus from star rating', () => {
  // Mini pack (3 questions): NEVER spawns Kotak Berkah even with rng() = 0.01 (< 0.10)
  const miniTiles = buildMysteryBoardTiles(3, () => 0.01);
  assert.equal(miniTiles.length, 3);
  assert.equal(miniTiles.some((t) => t.isLuckyBox), false);
  assert.deepEqual(
    miniTiles.map((t) => t.questionIndex).sort((a, b) => a - b),
    [0, 1, 2],
  );

  // Standard pack (4 questions) with deterministic lucky roll
  const questions = extractMysteryQuestions([
    makeMediaClueRecord('b1', 'Harimau', ['Kucing besar belang', 'Dari Sumatera']),
    makeMediaClueRecord('b2', 'Gajah', ['Berbelalai panjang', 'Bertelinga lebar']),
    makeMediaClueRecord('b3', 'Elang', ['Burung pemangsa', 'Terbang tinggi']),
    makeMediaClueRecord('b4', 'Penyu', ['Reptil laut', 'Bertelur di pantai']),
  ]);

  const boardConfig: MysteryConfig = {
    gameMode: 'class_stage',
    classVariant: 'team_duel',
    teamCount: 2,
    stage8bSlots: {
      ...DEFAULT_STAGE_8B_SLOTS,
      boardSelectionMode: 'mystery_grid',
    },
  };

  let state = createMysteryGameState(questions, boardConfig, 1000, () => 0.05);
  assert.equal(state.awaitingBoardPick, true);
  assert.equal(state.boardTiles.length, 4);
  assert.equal(state.boardTiles.some((t) => t.isLuckyBox), true);

  // Pick tile #1 -> grants +50 luck_bonus to active team WITHOUT touching baseScore, and opens real question
  state = selectMysteryBoardTile(state, 1, () => 0.5);
  assert.equal(state.awaitingBoardPick, false);
  assert.equal(state.activeBoardTileNumber, 1);
  assert.equal(state.luckBonusTotal, MYSTERY_LUCKY_BOX_BONUS);
  assert.equal(state.totalScore, 50);
  assert.equal(state.baseScore, 0);
  assert.equal(state.teams[0].score, 50);
  assert.ok(state.activeLuckyBoxBanner !== null);
  assert.equal(state.isCurtainRevealed, false); // strict anti-spoiler

  // Dismiss lucky banner and solve on clue 2 (+200 base) -> returns to board with tile #1 opened
  state = dismissMysteryLuckyBanner(state);
  assert.equal(state.activeLuckyBoxBanner, null);
  state = revealNextMysteryClue(state);
  state = revealMysteryCurtain(state);
  state = resolveRevealedMystery(state, true, 5000, () => 0.5);
  assert.equal(state.awaitingBoardPick, true);
  assert.equal(state.boardTiles[0].opened, true);
  assert.equal(state.baseScore, 200);
  assert.equal(state.luckBonusTotal, 50);
  assert.equal(state.totalScore, 250);

  // Verify stars strictly ignore luckBonusTotal: baseScore 200 / (4*300 = 1200) = 16.7% -> 1★
  assert.equal(calculateMysteryStars(state.baseScore, questions.length), 1);
});

test('8B 3D Peek Tiles automatically disables on visual_type none and keeps at least 1 cover tile closed until full reveal', () => {
  assert.equal(shouldUsePeekTiles('peek_tiles_3d', true), true);
  assert.equal(shouldUsePeekTiles('peek_tiles_3d', false), false);
  assert.equal(shouldUsePeekTiles('curtain', true), false);

  assert.deepEqual(computePeekTileMask(1, false), [true, false, false, false]);
  assert.deepEqual(computePeekTileMask(2, false), [true, true, false, false]);
  assert.deepEqual(computePeekTileMask(3, false), [true, true, true, false]);
  assert.deepEqual(computePeekTileMask(4, false), [true, true, true, false]);
  assert.deepEqual(computePeekTileMask(1, true), [true, true, true, true]);

  // Offline URL & text badge visuals must gracefully disable peek tiles
  assert.equal(
    isPeekVisualAvailable(
      {hasVisual: true, visualType: 'url', visualContent: 'https://example.com/a.png'},
      false,
    ),
    false,
  );
  assert.equal(
    isPeekVisualAvailable(
      {hasVisual: true, visualType: 'url', visualContent: 'https://example.com/a.png'},
      true,
    ),
    true,
  );
  assert.equal(
    isPeekVisualAvailable(
      {hasVisual: true, visualType: 'emoji', visualContent: 'H2O'},
      true,
    ),
    false,
  );
  assert.equal(
    isPeekVisualAvailable(
      {hasVisual: true, visualType: 'emoji', visualContent: '🦁'},
      false,
    ),
    true,
  );
});

test('8B Timed Detective (0-7-14-24s): auto-opens clues, freezes on Tahan Waktu & Pause, resumes on Lempar Regu, and gently reveals at 24s with 0 pts', () => {
  const questions = extractMysteryQuestions([
    makeMediaClueRecord('t1', 'Borobudur', ['Candi Buddha terbesar', 'Berada di Magelang', 'Memiliki stupa bertingkat']),
    makeMediaClueRecord('t2', 'Prambanan', ['Candi Hindu megah', 'Berada di perbatasan Yogyakarta-Klaten']),
  ]);

  const timedClassConfig: MysteryConfig = {
    gameMode: 'class_stage',
    classVariant: 'team_duel',
    teamCount: 2,
    stage8bSlots: {
      ...DEFAULT_STAGE_8B_SLOTS,
      fastDetectiveTimerSec: 24,
    },
  };

  let state = createMysteryGameState(questions, timedClassConfig, 10_000, () => 0.3);
  assert.equal(getMysteryTimerRemainingSec(state), 24);
  assert.equal(state.revealedClueCount, 1);

  // Tick 5s -> still Clue 1 (+300), 19s left
  state = tickMysteryTimer(state, 5_000, 15_000);
  assert.equal(state.revealedClueCount, 1);
  assert.equal(getMysteryTimerRemainingSec(state), 19);

  // Press "Jawab Sekarang! (Tahan Waktu)" -> timer freezes cleanly at 5000ms
  state = holdMysteryTimer(state);
  assert.equal(state.timerFrozenByHold, true);
  state = tickMysteryTimer(state, 10_000, 25_000);
  assert.equal(state.timerElapsedMs, 5_000);
  assert.equal(state.revealedClueCount, 1);

  // Press [Salah -> Lempar Regu] -> curtain stays CLOSED, team rotates, timer RESUMES cleanly!
  state = passClassTeamTurn(state);
  assert.equal(state.isCurtainRevealed, false);
  assert.equal(state.timerFrozenByHold, false);
  assert.equal(state.activeTeamIndex, 1);

  // Tick +2s (total 7s) -> auto-opens Clue 2!
  state = tickMysteryTimer(state, TIMED_DETECTIVE_CLUE2_MS - 5_000, 27_000);
  assert.equal(state.timerElapsedMs, 7_000);
  assert.equal(state.revealedClueCount, 2);

  // Pause freezes timer completely
  state = togglePauseMystery(state, 27_000);
  state = tickMysteryTimer(state, 5_000, 32_000);
  assert.equal(state.timerElapsedMs, 7_000);
  state = togglePauseMystery(state, 32_000);

  // Tick +7s (total 14s) -> auto-opens Clue 3!
  state = tickMysteryTimer(state, TIMED_DETECTIVE_CLUE3_MS - 7_000, 39_000);
  assert.equal(state.revealedClueCount, 3);

  // Tick +10s (total 24s) -> gentle timeout reveal (0 pts, timeout_count +1)
  state = tickMysteryTimer(state, TIMED_DETECTIVE_TOTAL_MS - 14_000, 49_000);
  assert.equal(state.isCurtainRevealed, true);
  assert.equal(state.isCurrentResolved, true);
  assert.equal(state.isTimedOutOnCurrent, true);
  assert.equal(state.timedOutCount, 1);
  assert.equal(state.baseScore, 0);
  assert.equal(state.gallery.length, 1);
  assert.equal(state.gallery[0].solved, false);
});

test('8B Keyboard resolver supports Space/Enter/R/1-4/B/L/P/Esc and blocks actions behind Pause, Lucky Banner, or transition lock', () => {
  const baseCtx = {
    phase: 'playing' as const,
    isTransitionLocked: false,
    isTypingInInput: false,
    hasLuckyBanner: false,
    awaitingBoardPick: false,
    isCurtainRevealed: false,
    isCurrentResolved: false,
    gameMode: 'class_stage' as const,
    classVariant: 'team_duel' as const,
    isTimedDetective: true,
    canUnlockMoreClues: true,
    optionCount: 4,
    unopenedTileNumbers: [2, 5, 7, 9],
  };

  // Class Timed Detective Space -> hold_timer, and Space again while held -> resume_timer
  assert.deepEqual(resolveMysteryKeyboardAction(' ', baseCtx), {type: 'hold_timer'});
  assert.deepEqual(
    resolveMysteryKeyboardAction(' ', {...baseCtx, timerFrozenByHold: true}),
    {type: 'resume_timer'},
  );
  // Dedicated 'C' key unlocks clue even in Timed Detective mode
  assert.deepEqual(resolveMysteryKeyboardAction('c', baseCtx), {type: 'unlock_clue'});
  // Non-timed Space -> unlock_clue
  assert.deepEqual(
    resolveMysteryKeyboardAction(' ', {...baseCtx, isTimedDetective: false}),
    {type: 'unlock_clue'},
  );
  // R -> reveal_curtain; L (pre-reveal duel) -> pass_team
  assert.deepEqual(resolveMysteryKeyboardAction('r', baseCtx), {type: 'reveal_curtain'});
  assert.deepEqual(resolveMysteryKeyboardAction('L', baseCtx), {type: 'pass_team'});
  // Post-reveal B -> judge_correct; L -> judge_wrong
  assert.deepEqual(
    resolveMysteryKeyboardAction('b', {...baseCtx, isCurtainRevealed: true}),
    {type: 'judge_correct'},
  );
  assert.deepEqual(
    resolveMysteryKeyboardAction('l', {...baseCtx, isCurtainRevealed: true}),
    {type: 'judge_wrong'},
  );
  // Solo MCQ 1-4 -> select_mcq_option
  assert.deepEqual(
    resolveMysteryKeyboardAction('3', {...baseCtx, gameMode: 'solo_mcq'}),
    {type: 'select_mcq_option', optionIndex: 2},
  );
  // Board Pick 1-9 -> matches exact unopened tileNumber (not array index!)
  assert.deepEqual(
    resolveMysteryKeyboardAction('2', {...baseCtx, awaitingBoardPick: true}),
    {type: 'pick_board_tile', tileNumber: 2},
  );
  assert.deepEqual(
    resolveMysteryKeyboardAction('9', {...baseCtx, awaitingBoardPick: true}),
    {type: 'pick_board_tile', tileNumber: 9},
  );
  assert.equal(
    resolveMysteryKeyboardAction('1', {...baseCtx, awaitingBoardPick: true}),
    null,
  );
  // Transition lock blocks shortcuts completely
  assert.equal(resolveMysteryKeyboardAction('r', {...baseCtx, isTransitionLocked: true}), null);
  // Pause overlay blocks gameplay keys, allowing ONLY P / Escape
  assert.equal(resolveMysteryKeyboardAction('r', {...baseCtx, phase: 'paused'}), null);
  assert.deepEqual(
    resolveMysteryKeyboardAction('Escape', {...baseCtx, phase: 'paused'}),
    {type: 'toggle_pause'},
  );
  // Lucky banner blocks gameplay keys, allowing ONLY Enter/Space/Escape
  assert.equal(resolveMysteryKeyboardAction('r', {...baseCtx, hasLuckyBanner: true}), null);
  assert.deepEqual(
    resolveMysteryKeyboardAction('Enter', {...baseCtx, hasLuckyBanner: true}),
    {type: 'dismiss_lucky_banner'},
  );
});

test('8B TTS LaTeX Sanitizer translates basic Indonesian math naturally and silently skips complex/raw backslash formulas', () => {
  assert.equal(resolveDefaultAutoReadForPhase('A'), true);
  assert.equal(resolveDefaultAutoReadForPhase('C'), false);

  assert.equal(
    sanitizeMysteryTextForTts('Nilai pecahan $\\frac{3}{4}$ adalah bagian dari keseluruhan.'),
    'Nilai pecahan 3 per 4 adalah bagian dari keseluruhan.',
  );
  assert.equal(
    sanitizeMysteryTextForTts('Hasil dari $6 \\times 4 \\div 2 + 1 = 13$'),
    'Hasil dari 6 kali 4 bagi 2 tambah 1 sama dengan 13',
  );
  assert.equal(
    sanitizeMysteryTextForTts('Rumus air $H_2O$ dan hasil $8 - 3 = 5$'),
    'Rumus air H2O dan hasil 8 kurang 3 sama dengan 5',
  );
  // Complex integral/matrix/sqrt formula: MUST NOT contain backslash or crash!
  const complexOnly = sanitizeMysteryTextForTts('$\\int_{0}^{1} \\sqrt{x^2 + 1} dx$');
  assert.equal(complexOnly, '');
  assert.equal(complexOnly.includes('\\'), false);

  const mixedComplex = sanitizeMysteryTextForTts(
    'Rumus integral $\\int_0^\\infty e^{-x} dx$ sering dipakai di kalkulus.',
  );
  assert.equal(mixedComplex.includes('\\'), false);
  assert.ok(mixedComplex.includes('kalkulus'));
});
