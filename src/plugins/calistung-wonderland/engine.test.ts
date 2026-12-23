import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CALISTUNG_WORDS,
  PHOENETIC_ID_MAP,
  sanitizeForIndonesianTts,
  toIndonesianPhoneticText,
} from './calistungBank';
import {CALISTUNG_GLYPHS} from './calistungGlyphs';
import {
  DEFAULT_CALISTUNG_CONFIG,
  adaptPackItemsToCalistungChallenges,
  addFruitToBasket,
  buildCalistungSessionDeck,
  buildCalistungSessionScorePayload,
  buildCompareScaleChallenge,
  buildConnectDotsFromGlyph,
  computeCalistungStars,
  createBasketState,
  createTracingProgress,
  evaluateTracingPointerPoint,
  filterCompatiblePacksForCalistung,
  removeFruitFromBasket,
  tryAdaptArithmeticFromPackItem,
} from './engine';
import type {QuestionItemRecord, QuestionPackRecord} from '../../sdk';

test('Bank Kurikulum Calistung memuat 60+ kata suku kata & seluruh huruf A-Z, a-z, 0-9, dan pola pra-menulis', () => {
  assert.ok(
    CALISTUNG_WORDS.length >= 60,
    `Minimal 60 kata Calistung, saat ini ${CALISTUNG_WORDS.length}`,
  );
  const patterns = CALISTUNG_GLYPHS.filter((g) => g.kind === 'pattern');
  const digits = CALISTUNG_GLYPHS.filter((g) => g.kind === 'digit');
  const uppers = CALISTUNG_GLYPHS.filter((g) => g.kind === 'uppercase');
  const lowers = CALISTUNG_GLYPHS.filter((g) => g.kind === 'lowercase');

  assert.equal(patterns.length, 6);
  assert.equal(digits.length, 10);
  assert.equal(uppers.length, 26);
  assert.equal(lowers.length, 26);
});

test('Kamus Fonetik Indonesia mencegah pelafalan huruf tunggal dengan aksen Inggris', () => {
  assert.equal(PHOENETIC_ID_MAP.B, 'Be');
  assert.equal(PHOENETIC_ID_MAP.C, 'Ce');
  assert.equal(PHOENETIC_ID_MAP.Q, 'Ki');
  assert.equal(toIndonesianPhoneticText('B'), 'Be');
  assert.equal(toIndonesianPhoneticText('h'), 'Ha');
  assert.equal(toIndonesianPhoneticText('4'), 'Empat');
  assert.equal(sanitizeForIndonesianTts('🍎 Huruf B untuk Baju'), 'Huruf Be untuk Baju');
});

test('Multi-stroke checkpoint engine: huruf A (3 tarikan) berpindah stroke otomatis dan toleran terhadap tangan goyang', () => {
  const glyphA = CALISTUNG_GLYPHS.find((g) => g.id === 'upper-A');
  assert.ok(glyphA);
  assert.equal(glyphA.strokes.length, 3);

  let state = createTracingProgress(glyphA);
  assert.equal(state.activeStrokeIndex, 0);
  assert.equal(state.isGlyphComplete, false);

  // Off-path tap triggers gentle off_path without resetting progress
  const offRes = evaluateTracingPointerPoint(glyphA, state, {x: 0.95, y: 0.1});
  assert.equal(offRes.event, 'off_path');
  state = offRes.progress;
  assert.equal(state.activeStrokeIndex, 0);

  // Trace all 3 strokes slightly offset (simulating 4-year-old child wiggle within tolerant corridor)
  for (let s = 0; s < 3; s++) {
    const strokePts = glyphA.strokes[s].points;
    const start = strokePts[0];
    const end = strokePts[strokePts.length - 1];
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = start[0] + (end[0] - start[0]) * t + 0.03; // 3% offset within tolerant corridor
      const py = start[1] + (end[1] - start[1]) * t - 0.02;
      const res = evaluateTracingPointerPoint(glyphA, state, {x: px, y: py});
      state = res.progress;
      if (res.event === 'stroke_completed' || res.event === 'glyph_completed') {
        break;
      }
    }
  }

  assert.equal(state.completedStrokes.every(Boolean), true);
  assert.equal(state.isGlyphComplete, true);
});

test('Multi-stroke dot stroke: huruf i kecil selesai dengan 1 tarikan + 1 ketukan titik', () => {
  const glyphI = CALISTUNG_GLYPHS.find((g) => g.id === 'lower-i');
  assert.ok(glyphI);
  assert.equal(glyphI.strokes.length, 2);

  let state = createTracingProgress(glyphI);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const res = evaluateTracingPointerPoint(glyphI, state, {
      x: 0.5,
      y: 0.42 + (0.82 - 0.42) * t,
    });
    state = res.progress;
    if (res.event === 'stroke_completed') break;
  }

  assert.equal(state.activeStrokeIndex, 1);
  assert.equal(state.isCurrentStrokeDot, true);

  const dotRes = evaluateTracingPointerPoint(glyphI, state, {x: 0.52, y: 0.25});
  assert.equal(dotRes.event, 'glyph_completed');
  assert.equal(dotRes.progress.isGlyphComplete, true);
});

test('Keranjang Hitung: menghitung tepat 1..target dan memantulkan buah berlebih secara ramah', () => {
  let basket = createBasketState(3);
  const r1 = addFruitToBasket(basket, 'f1', 'Apel');
  assert.equal(r1.outcome, 'added');
  assert.equal(r1.spokenText, 'Satu!');
  basket = r1.state;

  const r2 = addFruitToBasket(basket, 'f2', 'Apel');
  assert.equal(r2.outcome, 'added');
  assert.equal(r2.spokenText, 'Dua!');
  basket = r2.state;

  const r3 = addFruitToBasket(basket, 'f3', 'Apel');
  assert.equal(r3.outcome, 'added');
  assert.equal(r3.state.isComplete, true);
  basket = r3.state;

  // Attempt 4th fruit -> gentle overflow bounce
  const r4 = addFruitToBasket(basket, 'f4', 'Apel');
  assert.equal(r4.outcome, 'overflow_bounced');
  assert.equal(r4.state.inBasketIds.length, 3);
  assert.match(r4.gentleNotice ?? '', /3 Apel/);

  basket = removeFruitFromBasket(basket, 'f2');
  assert.equal(basket.inBasketIds.length, 2);
  assert.equal(basket.isComplete, false);
});

test('Deck builder berjalan offline tanpa activePack (null) dan mampu mengadaptasi activePack Fase A', () => {
  const builtinDeck = buildCalistungSessionDeck({
    config: {...DEFAULT_CALISTUNG_CONFIG, station: 'campur', roundLength: 5},
  });
  assert.equal(builtinDeck.length, 5);
  assert.equal(builtinDeck[0].station, 'baca');
  assert.equal(builtinDeck[1].station, 'tulis');
  assert.equal(builtinDeck[2].station, 'hitung');

  const samplePackItems: QuestionItemRecord[] = [
    {
      id: 'q1',
      packId: 'p1',
      questionType: 'sequence',
      order: 1,
      prompt: 'Susun kata Kucing',
      visualType: 'emoji',
      visualContent: '🐱',
      audioType: 'tts',
      audioContent: '',
      enableTts: true,
      payload: {urutan: ['KU', 'CING']},
      mediaRefs: [],
      updatedAt: 1000,
    },
    {
      id: 'q2',
      packId: 'p1',
      questionType: 'pilihan_ganda',
      order: 2,
      prompt: 'Hewan berkaki empat?',
      visualType: 'emoji',
      visualContent: '🐄',
      audioType: 'tts',
      audioContent: '',
      enableTts: true,
      payload: {opsi: ['Sapi', 'Ayam', 'Ikan'], kunci: 'Sapi'},
      mediaRefs: [],
      updatedAt: 1000,
    },
  ];

  const packDeck = buildCalistungSessionDeck({
    config: {
      ...DEFAULT_CALISTUNG_CONFIG,
      station: 'baca',
      contentSource: 'pack',
      roundLength: 5,
    },
    packItems: samplePackItems,
  });
  assert.equal(packDeck.length, 5);
  assert.equal(packDeck[0].kind, 'syllable_builder');
  assert.equal(packDeck[1].kind, 'choice_card');
});

test('Sistem Bintang Semangat & SessionScoreRecord selalu memotivasi (min 2 bintang) dan valid SKD', () => {
  assert.equal(computeCalistungStars(1, 5), 2);
  assert.equal(computeCalistungStars(3, 5), 3);

  const payload = buildCalistungSessionScorePayload({
    activePack: null,
    config: DEFAULT_CALISTUNG_CONFIG,
    totalItems: 5,
    correctFirstTry: 4,
    gentleRetries: 1,
    teamScores: [500, 0],
    durationSeconds: 75,
  });

  assert.equal(payload.game_id, 'calistung_wonderland');
  assert.equal(payload.package_id, 'sandbox_calistung');
  assert.equal(payload.phase, 'A');
  assert.equal(payload.correct_count, 4);
  assert.equal(payload.duration, 75);
});

test('filterCompatiblePacksForCalistung memprioritaskan Fase A dan menerima paket Bank Soal lain yang sesuai', () => {
  const packs: QuestionPackRecord[] = [
    {
      id: 'pack-b',
      schemaVersion: 1,
      title: 'Paket Fase B',
      level: 'SD',
      phase: 'B',
      kelas: '3-4',
      subject: 'Matematika',
      bahasa: 'id-ID',
      source: 'bundled',
      supportedTypes: ['pilihan_ganda'],
      itemCount: 3,
      createdAt: 1000,
      updatedAt: 2000,
    },
    {
      id: 'pack-empty',
      schemaVersion: 1,
      title: 'Paket Kosong',
      level: 'SD',
      phase: 'A',
      kelas: '1',
      subject: 'Bahasa',
      bahasa: 'id-ID',
      source: 'user_custom',
      supportedTypes: ['pilihan_ganda'],
      itemCount: 0,
      createdAt: 1000,
      updatedAt: 3000,
    },
    {
      id: 'pack-a',
      schemaVersion: 1,
      title: 'Paket Fase A',
      level: 'SD',
      phase: 'A',
      kelas: '1-2',
      subject: 'Calistung',
      bahasa: 'id-ID',
      source: 'bundled',
      supportedTypes: ['pair', 'media_clue'],
      itemCount: 4,
      createdAt: 1000,
      updatedAt: 1500,
    },
  ];

  const result = filterCompatiblePacksForCalistung(packs);
  assert.equal(result.length, 2);
  assert.equal(result[0].id, 'pack-a');
  assert.equal(result[1].id, 'pack-b');
});

test('Adaptor Paket Guru mendukung soal pair, media_clue, dan mengekstrak soal cerita ke Wahana Hitung', () => {
  const items: QuestionItemRecord[] = [
    {
      id: 'math-1',
      packId: 'p-fa',
      questionType: 'pilihan_ganda',
      order: 1,
      prompt: 'Ibu membeli $3$ apel merah dan $4$ apel hijau. Berapa jumlah semua apel Ibu?',
      visualType: 'emoji',
      visualContent: '🍎🍏',
      audioType: 'tts',
      audioContent: '',
      enableTts: true,
      payload: {opsi: ['6 apel', '7 apel', '8 apel'], kunci: '7 apel'},
      mediaRefs: [],
      updatedAt: 1000,
    },
    {
      id: 'pair-1',
      packId: 'p-fa',
      questionType: 'pair',
      order: 2,
      prompt: 'Pasangkan bangun datar!',
      visualType: 'emoji',
      visualContent: '🔺⭕',
      audioType: 'tts',
      audioContent: '',
      enableTts: true,
      payload: {
        pasangan: [
          {kiri: 'Segitiga', kanan: '3 sisi'},
          {kiri: 'Lingkaran', kanan: '1 lengkung'},
        ],
      },
      mediaRefs: [],
      updatedAt: 1000,
    },
    {
      id: 'clue-1',
      packId: 'p-fa',
      questionType: 'media_clue',
      order: 3,
      prompt: 'Tebak bangun datar!',
      visualType: 'svg',
      visualContent: '/assets/svg/hexagon.svg',
      audioType: 'tts',
      audioContent: '',
      enableTts: true,
      payload: {jawaban: 'Segi Enam', petunjuk: ['Memiliki 6 sisi lurus']},
      mediaRefs: [],
      updatedAt: 1000,
    },
  ];

  const mathAdapted = tryAdaptArithmeticFromPackItem(items[0], () => 0.1, 0);
  assert.ok(mathAdapted);
  assert.equal(mathAdapted.station, 'hitung');
  assert.equal(mathAdapted.kind, 'visual_arithmetic');
  assert.equal(mathAdapted.answer, 7);

  const adapted = adaptPackItemsToCalistungChallenges(items, () => 0.25);
  assert.ok(adapted.bacaChallenges.some((c) => c.kind === 'pair_match'));
  assert.ok(
    adapted.bacaChallenges.some(
      (c) => c.kind === 'choice_card' && (c.hints?.length ?? 0) > 0,
    ),
  );
  assert.ok(adapted.hitungChallenges.length >= 1);
  assert.ok(adapted.hintChars.length >= 1);
});

test('Mini-game tambahan: connect_dots Tulis, compare_scale Hitung, dan variasi Baca terbentuk valid', () => {
  const glyphA = CALISTUNG_GLYPHS.find((g) => g.id === 'upper-A');
  assert.ok(glyphA);
  const dotsChallenge = buildConnectDotsFromGlyph(glyphA, 'Dari Paket: "Apel"');
  assert.equal(dotsChallenge.kind, 'connect_dots');
  assert.ok(dotsChallenge.dots.length >= 3);
  assert.equal(dotsChallenge.sourceContextLabel, 'Dari Paket: "Apel"');

  const compare = buildCompareScaleChallenge('fase_a', () => 0.2, 1);
  assert.equal(compare.kind, 'compare_scale');
  assert.notEqual(compare.leftCount, compare.rightCount);

  const bacaDeck = buildCalistungSessionDeck({
    config: {...DEFAULT_CALISTUNG_CONFIG, station: 'baca', roundLength: 5},
  });
  const kinds = new Set(bacaDeck.map((d) => d.kind));
  assert.ok(kinds.has('syllable_builder'));
  assert.ok(kinds.has('balloon_pop'));
  assert.ok(kinds.has('pair_match'));
});
