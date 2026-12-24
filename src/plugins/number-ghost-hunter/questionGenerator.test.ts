import test from 'node:test';
import assert from 'node:assert/strict';
import type {UniversalQuestionItem} from '../../sdk';
import {
  MATH_TOPIC_CATALOG,
  convertPackItemsToGhostQuestions,
  generateMathQuestion,
} from './questionGenerator';
import type {GhostHunterDifficulty, MathTopicCode} from './types';

const ALL_DIFFICULTIES: readonly GhostHunterDifficulty[] = [
  'sd_awal',
  'sd_lanjut',
  'smp',
  'sma',
];

test('Question Generator: all 17 topics produce valid, unique 4-option questions across all 4 difficulties', () => {
  assert.equal(MATH_TOPIC_CATALOG.length, 17);
  let rngState = 20261224;
  let seq = 1;

  for (const difficulty of ALL_DIFFICULTIES) {
    for (const meta of MATH_TOPIC_CATALOG) {
      for (let sample = 0; sample < 6; sample++) {
        const res = generateMathQuestion({
          topics: [meta.code],
          difficulty,
          rngState,
          sequenceId: seq++,
        });
        rngState = res.nextRngState;
        const q = res.question;

        assert.equal(
          q.options.length,
          4,
          `${meta.code} (${difficulty}) harus punya tepat 4 opsi`,
        );
        assert.equal(
          new Set(q.options).size,
          4,
          `${meta.code} (${difficulty}) seluruh 4 opsi wajib unik: ${JSON.stringify(q.options)}`,
        );
        assert.ok(
          q.correctIndex >= 0 && q.correctIndex < 4,
          `${meta.code}: correctIndex valid`,
        );
        assert.equal(
          q.options[q.correctIndex],
          q.correctAnswer,
          `${meta.code}: options[correctIndex] wajib cocok dengan correctAnswer`,
        );
        assert.ok(q.prompt.trim().length >= 5, `${meta.code}: prompt tidak kosong`);
      }
    }
  }
});

test('Question Generator: Spec §7 guarantees non-negative SD subtraction and integer DIV/SQRT/CBRT', () => {
  let rngState = 99123;
  const sdDifficulties: readonly GhostHunterDifficulty[] = ['sd_awal', 'sd_lanjut'];

  for (const diff of sdDifficulties) {
    for (let i = 0; i < 40; i++) {
      for (const topic of ['SUB', 'SUB_2D'] as const) {
        const res = generateMathQuestion({
          topics: [topic],
          difficulty: diff,
          rngState,
          sequenceId: i + 1,
        });
        rngState = res.nextRngState;
        const num = Number(res.question.correctAnswer);
        assert.ok(
          Number.isInteger(num) && num >= 0,
          `${topic} (${diff}) wajib >= 0, dapat ${res.question.correctAnswer} (${res.question.prompt})`,
        );
      }
    }
  }

  for (const topic of ['DIV', 'SQRT', 'CBRT'] as const) {
    for (let i = 0; i < 30; i++) {
      const res = generateMathQuestion({
        topics: [topic],
        difficulty: 'smp',
        rngState,
        sequenceId: 200 + i,
      });
      rngState = res.nextRngState;
      const num = Number(res.question.correctAnswer);
      assert.ok(
        Number.isInteger(num) && num > 0,
        `${topic} wajib bilangan bulat positif, dapat ${res.question.correctAnswer}`,
      );
      assert.equal(
        res.question.prompt.includes('÷ 0'),
        false,
        'Tidak boleh ada pembagian dengan nol',
      );
    }
  }
});

test('Question Generator: PENJEBAK_DISTRKTOR populates distractorTrapIndex on a wrong option', () => {
  let rngState = 777;
  const topics: readonly MathTopicCode[] = ['ADD', 'MUL', 'POW2', 'PCT', 'TIME'];
  for (let i = 0; i < topics.length; i++) {
    const res = generateMathQuestion({
      topics: [topics[i]],
      difficulty: 'sd_lanjut',
      rngState,
      sequenceId: i + 1,
      includeDistractorTrap: true,
    });
    rngState = res.nextRngState;
    const q = res.question;
    assert.ok(
      typeof q.distractorTrapIndex === 'number' &&
        q.distractorTrapIndex >= 0 &&
        q.distractorTrapIndex < 4 &&
        q.distractorTrapIndex !== q.correctIndex,
      `${topics[i]} wajib punya distractorTrapIndex yang bukan jawaban benar`,
    );
  }
});

test('Question Generator: Bank Soal adapter converts pilihan_ganda and boolean items cleanly', () => {
  const sampleItems: UniversalQuestionItem[] = [
    {
      id: 'q1',
      tipe: 'pilihan_ganda',
      pertanyaan: 'Planet terbesar di tata surya adalah...',
      opsi: ['Mars', 'Jupiter', 'Venus', 'Merkurius'],
      kunci: 'Jupiter',
      visual_type: 'none',
      visual_content: '',
      audio_type: 'none',
      audio_content: '',
      enable_tts: false,
      pembahasan: 'Jupiter adalah planet terbesar.',
    },
    {
      id: 'q2',
      tipe: 'boolean',
      pertanyaan: 'Air mendidih pada suhu 100 derajat Celcius di tekanan 1 atm.',
      kunci: 'Benar',
      label_benar: 'Benar',
      label_salah: 'Salah',
      visual_type: 'none',
      visual_content: '',
      audio_type: 'none',
      audio_content: '',
      enable_tts: false,
      pembahasan: '',
    },
  ];

  const converted = convertPackItemsToGhostQuestions(sampleItems, 101);
  assert.equal(converted.length, 2);
  assert.equal(converted[0].topic, 'PACK');
  assert.equal(converted[0].options.length, 4);
  assert.equal(converted[0].options[converted[0].correctIndex], 'Jupiter');
  assert.deepEqual(converted[1].options, ['Benar', 'Salah']);
  assert.equal(converted[1].correctIndex, 0);
});
