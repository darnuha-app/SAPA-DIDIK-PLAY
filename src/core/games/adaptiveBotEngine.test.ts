import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOT_PROFILES,
  analyzePromptComplexity,
  computeAdaptiveAccuracy,
  createBotThinkingTimeline,
  createSeededRng,
  estimateQuestionReadingMs,
  generateBotDecision,
  generateGenericBotDecision,
  scheduleBotDecision,
} from './adaptiveBotEngine';
import type {
  BooleanItem,
  GroupItem,
  MediaClueItem,
  PairItem,
  PilihanGandaItem,
  SequenceItem,
} from '../questions/universalSchema';
import type {QuestionItemRecord} from '../storage/schema';

const sampleMcq: PilihanGandaItem = {
  id: 'q-mcq-1',
  tipe: 'pilihan_ganda',
  pertanyaan: 'Berapakah hasil dari $\\frac{3}{4} + \\frac{1}{4}$?',
  opsi: ['1', '2', '3/8', '4/8'],
  kunci: '1',
  visual_type: 'none',
  visual_content: '',
  audio_type: 'none',
  audio_content: '',
  enable_tts: false,
  pembahasan: 'Tiga perempat ditambah seperempat sama dengan 1.',
};

const sampleBoolean: BooleanItem = {
  id: 'q-bool-1',
  tipe: 'boolean',
  pertanyaan: 'Air mendidih pada suhu 100 derajat Celcius di tekanan normal.',
  kunci: 'Benar',
  label_benar: 'Benar',
  label_salah: 'Salah',
  visual_type: 'none',
  visual_content: '',
  audio_type: 'none',
  audio_content: '',
  enable_tts: false,
  pembahasan: '',
};

const samplePair: PairItem = {
  id: 'q-pair-1',
  tipe: 'pair',
  pertanyaan: 'Pasangkan provinsi dan ibu kotanya.',
  pasangan: [
    {kiri: 'Jawa Barat', kanan: 'Bandung'},
    {kiri: 'Jawa Tengah', kanan: 'Semarang'},
    {kiri: 'Jawa Timur', kanan: 'Surabaya'},
  ],
  visual_type: 'none',
  visual_content: '',
  audio_type: 'none',
  audio_content: '',
  enable_tts: false,
  pembahasan: '',
};

const sampleSequence: SequenceItem = {
  id: 'q-seq-1',
  tipe: 'sequence',
  pertanyaan: 'Urutkan siklus hidup kupu-kupu dari awal hingga dewasa.',
  urutan: ['Telur', 'Ulat', 'Kepompong', 'Kupu-kupu'],
  visual_type: 'none',
  visual_content: '',
  audio_type: 'none',
  audio_content: '',
  enable_tts: false,
  pembahasan: '',
};

const sampleGroup: GroupItem = {
  id: 'q-grp-1',
  tipe: 'group',
  pertanyaan: 'Kelompokkan hewan berikut berdasarkan makanannya.',
  kategori: ['Herbivora', 'Karnivora'],
  item_kategori: [
    {teks: 'Sapi', kategori: 'Herbivora'},
    {teks: 'Harimau', kategori: 'Karnivora'},
    {teks: 'Kelinci', kategori: 'Herbivora'},
  ],
  visual_type: 'none',
  visual_content: '',
  audio_type: 'none',
  audio_content: '',
  enable_tts: false,
  pembahasan: '',
};

const sampleMediaClue: MediaClueItem = {
  id: 'q-clue-1',
  tipe: 'media_clue',
  pertanyaan: 'Hewan apakah yang menjadi simbol burung nasional Indonesia?',
  jawaban: 'Garuda',
  petunjuk: ['Memiliki sayap lebar', 'Menjadi lambang negara'],
  visual_type: 'emoji',
  visual_content: '🦅',
  audio_type: 'none',
  audio_content: '',
  enable_tts: false,
  pembahasan: '',
};

test('seeded PRNG produces identical sequences for identical seeds', () => {
  const rngA = createSeededRng('sapadidik-match-01');
  const rngB = createSeededRng('sapadidik-match-01');
  const rngC = createSeededRng('sapadidik-match-02');

  const seqA = Array.from({length: 8}, () => rngA());
  const seqB = Array.from({length: 8}, () => rngB());
  const seqC = Array.from({length: 8}, () => rngC());

  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  for (const val of seqA) {
    assert.ok(val >= 0 && val < 1);
  }
});

test('difficulty tiers maintain realistic, monotonically separated accuracy over 1000 turns', () => {
  const simulateRate = (difficulty: 'easy' | 'medium' | 'hard'): number => {
    const rng = createSeededRng(`accuracy-bench-${difficulty}`);
    let correct = 0;
    const rounds = 1000;
    for (let i = 0; i < rounds; i += 1) {
      const decision = generateBotDecision(sampleMcq, {difficulty, rng});
      if (decision.isCorrect) correct += 1;
    }
    return correct / rounds;
  };

  const easyRate = simulateRate('easy');
  const mediumRate = simulateRate('medium');
  const hardRate = simulateRate('hard');

  assert.ok(
    easyRate >= 0.5 && easyRate <= 0.66,
    `Expected easy rate near 58%, got ${(easyRate * 100).toFixed(1)}%`,
  );
  assert.ok(
    mediumRate >= 0.7 && mediumRate <= 0.84,
    `Expected medium rate near 77%, got ${(mediumRate * 100).toFixed(1)}%`,
  );
  assert.ok(
    hardRate >= 0.85 && hardRate <= 0.96,
    `Expected hard rate near 91%, got ${(hardRate * 100).toFixed(1)}%`,
  );
  assert.ok(easyRate < mediumRate && mediumRate < hardRate);
});

test('reading time scales naturally with word length, LaTeX formulas, question type, and phase', () => {
  const shortAnalysis = analyzePromptComplexity('Ibu kota Indonesia?');
  const formulaAnalysis = analyzePromptComplexity(
    'Hitung nilai $x$ jika $\\frac{2x + 4}{3} = 10$ dan tentukan hasilnya dengan teliti!',
  );

  assert.ok(formulaAnalysis.wordCount > shortAnalysis.wordCount);
  assert.ok(formulaAnalysis.formulaCount >= 2);

  const profile = BOT_PROFILES.medium;
  const shortMs = estimateQuestionReadingMs({
    prompt: 'Ibu kota Indonesia?',
    profile,
    questionType: 'boolean',
    phase: 'F',
  });
  const complexMs = estimateQuestionReadingMs({
    prompt:
      'Hitung nilai $x$ jika $\\frac{2x + 4}{3} = 10$ lalu cocokkan hasilnya dengan langkah penyelesaian yang tepat!',
    profile,
    questionType: 'sequence',
    phase: 'A',
  });

  assert.ok(
    complexMs > shortMs * 1.8,
    `Expected complex Fase A sequence with formula (${complexMs}ms) to take much longer than short Fase F boolean (${shortMs}ms)`,
  );
});

test('bot respects roundTimeLimitMs ceiling and stays within realistic bounds', () => {
  const rng = createSeededRng('time-limit-guard');
  for (let i = 0; i < 30; i += 1) {
    const decision = generateBotDecision(sampleSequence, {
      difficulty: 'easy',
      phase: 'A',
      roundTimeLimitMs: 5000,
      rng,
    });
    assert.ok(decision.thinkDurationMs <= Math.floor(5000 * 0.85));
    assert.ok(decision.thinkDurationMs >= 600);
    assert.ok(decision.readingMs > 0 && decision.readingMs < decision.thinkDurationMs);
  }
});

test('gentle rubber-banding softens Easy when student trails while keeping Hard strictly fair', () => {
  const easyNeutral = computeAdaptiveAccuracy({
    difficulty: 'easy',
    humanScore: 3,
    botScore: 3,
  });
  const easyStudentTrailing = computeAdaptiveAccuracy({
    difficulty: 'easy',
    humanScore: 1,
    botScore: 5,
    humanMissStreak: 3,
  });
  const easyStudentLeading = computeAdaptiveAccuracy({
    difficulty: 'easy',
    humanScore: 7,
    botScore: 2,
    humanStreak: 5,
  });

  assert.ok(easyStudentTrailing < easyNeutral);
  assert.ok(easyStudentLeading > easyNeutral);

  const hardNeutral = computeAdaptiveAccuracy({
    difficulty: 'hard',
    humanScore: 3,
    botScore: 3,
  });
  const hardStudentTrailing = computeAdaptiveAccuracy({
    difficulty: 'hard',
    humanScore: 0,
    botScore: 6,
    humanMissStreak: 4,
  });
  assert.equal(hardStudentTrailing, hardNeutral);
});

test('generates realistic correct and wrong answer payloads for all 6 Universal Question types', () => {
  const forceCorrectRng = () => 0.01;
  const forceWrongRng = () => 0.99;

  // 1. pilihan_ganda
  const mcqRight = generateBotDecision(sampleMcq, {
    difficulty: 'medium',
    rng: forceCorrectRng,
  });
  assert.equal(mcqRight.isCorrect, true);
  assert.equal(mcqRight.answer.questionType, 'pilihan_ganda');
  if (mcqRight.answer.questionType === 'pilihan_ganda') {
    assert.equal(mcqRight.answer.selectedOption, '1');
    assert.equal(mcqRight.answer.selectedIndex, 0);
  }

  const mcqWrong = generateBotDecision(sampleMcq, {
    difficulty: 'medium',
    rng: forceWrongRng,
  });
  assert.equal(mcqWrong.isCorrect, false);
  if (mcqWrong.answer.questionType === 'pilihan_ganda') {
    assert.notEqual(mcqWrong.answer.selectedOption, '1');
    assert.ok(sampleMcq.opsi.includes(mcqWrong.answer.selectedOption));
  }

  // 2. boolean
  const boolWrong = generateBotDecision(sampleBoolean, {
    difficulty: 'easy',
    rng: forceWrongRng,
  });
  assert.equal(boolWrong.isCorrect, false);
  assert.equal(boolWrong.answer.questionType, 'boolean');
  if (boolWrong.answer.questionType === 'boolean') {
    assert.equal(boolWrong.answer.selectedLabel, 'Salah');
  }

  // 3. pair
  const pairWrong = generateBotDecision(samplePair, {
    difficulty: 'easy',
    rng: forceWrongRng,
  });
  assert.equal(pairWrong.isCorrect, false);
  if (pairWrong.answer.questionType === 'pair') {
    assert.equal(pairWrong.answer.pairs.length, 3);
    assert.notDeepEqual(pairWrong.answer.pairs, samplePair.pasangan);
  }

  // 4. sequence
  const seqWrong = generateBotDecision(sampleSequence, {
    difficulty: 'easy',
    rng: forceWrongRng,
  });
  assert.equal(seqWrong.isCorrect, false);
  if (seqWrong.answer.questionType === 'sequence') {
    assert.equal(seqWrong.answer.steps.length, 4);
    assert.notDeepEqual(seqWrong.answer.steps, sampleSequence.urutan);
  }

  // 5. group
  const grpWrong = generateBotDecision(sampleGroup, {
    difficulty: 'easy',
    rng: forceWrongRng,
  });
  assert.equal(grpWrong.isCorrect, false);
  if (grpWrong.answer.questionType === 'group') {
    assert.equal(grpWrong.answer.assignments.length, 3);
    assert.notDeepEqual(grpWrong.answer.assignments, sampleGroup.item_kategori);
  }

  // 6. media_clue with distractor pool
  const clueWrong = generateBotDecision(sampleMediaClue, {
    difficulty: 'easy',
    distractorPool: ['Garuda', 'Elang Jawa', 'Cenderawasih'],
    rng: forceWrongRng,
  });
  assert.equal(clueWrong.isCorrect, false);
  if (clueWrong.answer.questionType === 'media_clue') {
    assert.notEqual(clueWrong.answer.textAnswer, 'Garuda');
    assert.ok(['Elang Jawa', 'Cenderawasih'].includes(clueWrong.answer.textAnswer));
  }
});

test('accepts IndexedDB QuestionItemRecord directly and supports generic mini-game prompts', () => {
  const record: QuestionItemRecord = {
    id: 'rec-1',
    packId: 'pack-1',
    questionType: 'pilihan_ganda',
    order: 0,
    prompt: 'Planet terdekat dengan Matahari adalah...',
    payload: {
      opsi: ['Merkurius', 'Venus', 'Bumi', 'Mars'],
      kunci: 'Merkurius',
    },
    mediaRefs: [],
    updatedAt: Date.now(),
  };

  const fromRecord = generateBotDecision(record, {
    difficulty: 'hard',
    rng: () => 0.05,
  });
  assert.equal(fromRecord.isCorrect, true);
  assert.equal(fromRecord.answer.questionType, 'pilihan_ganda');

  const generic = generateGenericBotDecision(
    {
      prompt: '7 x 8 = ?',
      options: ['54', '56', '64', '48'],
      correctAnswer: '56',
    },
    {difficulty: 'medium', rng: () => 0.99},
  );
  assert.equal(generic.isCorrect, false);
  assert.equal(generic.answer.questionType, 'generic');
  if (generic.answer.questionType === 'generic') {
    assert.notEqual(generic.answer.selectedOption, '56');
  }
});

test('thinking timeline is monotonically ordered and scheduleBotDecision cancels cleanly', async () => {
  const decision = generateBotDecision(sampleMcq, {
    difficulty: 'medium',
    rng: createSeededRng('timeline-seed'),
  });

  const timeline = createBotThinkingTimeline(decision);
  assert.ok(timeline.length >= 3);
  assert.equal(timeline[0].phase, 'reading');
  assert.equal(timeline[0].atMs, 0);
  assert.equal(timeline[timeline.length - 1].phase, 'ready');
  assert.equal(timeline[timeline.length - 1].atMs, decision.thinkDurationMs);

  for (let i = 1; i < timeline.length; i += 1) {
    assert.ok(timeline[i].atMs >= timeline[i - 1].atMs);
  }

  // Test immediate cancellation prevents onAnswer from ever firing
  let answeredAfterCancel = false;
  const fastDecision = {...decision, thinkDurationMs: 40, readingMs: 15};
  const cancel = scheduleBotDecision(fastDecision, {
    onAnswer: () => {
      answeredAfterCancel = true;
    },
  });
  cancel();

  await new Promise((resolve) => setTimeout(resolve, 70));
  assert.equal(answeredAfterCancel, false);

  // Test full completion delivers decision
  const phasesSeen: string[] = [];
  let deliveredCorrect: boolean | null = null;
  await new Promise<void>((resolve) => {
    scheduleBotDecision(fastDecision, {
      onPhaseChange: (step) => phasesSeen.push(step.phase),
      onAnswer: (result) => {
        deliveredCorrect = result.isCorrect;
        resolve();
      },
    });
  });

  assert.equal(deliveredCorrect, fastDecision.isCorrect);
  assert.equal(phasesSeen[0], 'reading');
  assert.equal(phasesSeen[phasesSeen.length - 1], 'ready');
});
