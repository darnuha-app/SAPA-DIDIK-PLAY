import test from 'node:test';
import assert from 'node:assert/strict';
import type {UniversalQuestionItem} from '../../sdk';
import {buildAutoSplitDecks} from './multiPackLoader';
import {createDefaultLccConfig, createLccMatchState} from './engine';
import {
  buildBotDecisionForLccQuestion,
  computeBotRebutanBuzzDelayMs,
  computeFastBotWajibCorrectCount,
  syncOnlineOpponentIntoLccState,
} from './lccBotAndOnline';

function makeSampleMcq(id: string, prompt: string): UniversalQuestionItem {
  return {
    id,
    tipe: 'pilihan_ganda',
    pertanyaan: prompt,
    opsi: ['Jakarta', 'Bandung', 'Surabaya', 'Medan'],
    kunci: 'Jakarta',
    visual_type: 'none',
    visual_content: '',
    audio_type: 'none',
    audio_content: '',
    enable_tts: false,
    pembahasan: 'Jakarta adalah ibu kota Indonesia.',
  };
}

test('computeBotRebutanBuzzDelayMs scales cleanly across easy, medium, and hard difficulties', () => {
  const q = makeSampleMcq('q1', 'Ibu kota negara Republik Indonesia adalah?');

  const easyAvg =
    [1, 2, 3, 4, 5].reduce(
      (sum, i) =>
        sum +
        computeBotRebutanBuzzDelayMs({
          difficulty: 'easy',
          question: q,
          seed: `easy-${i}`,
        }),
      0,
    ) / 5;

  const hardAvg =
    [1, 2, 3, 4, 5].reduce(
      (sum, i) =>
        sum +
        computeBotRebutanBuzzDelayMs({
          difficulty: 'hard',
          question: q,
          seed: `hard-${i}`,
        }),
      0,
    ) / 5;

  assert.ok(
    hardAvg < easyAvg,
    `Expected hard bot (${hardAvg}ms) to buzz faster on average than easy bot (${easyAvg}ms)`,
  );
  assert.ok(hardAvg >= 1150, 'Hard bot should never buzz instantaneously');
});

test('buildBotDecisionForLccQuestion produces deterministic valid decisions capped inside timer', () => {
  const q = makeSampleMcq('q2', 'Berapakah hasil dari $6 \\times 7$?');

  const d1 = buildBotDecisionForLccQuestion({
    question: q,
    difficulty: 'medium',
    roundIndex: 2,
    humanScore: 300,
    botScore: 200,
    roundTimeLimitMs: 10000,
    seed: 'same-seed-42',
  });
  const d2 = buildBotDecisionForLccQuestion({
    question: q,
    difficulty: 'medium',
    roundIndex: 2,
    humanScore: 300,
    botScore: 200,
    roundTimeLimitMs: 10000,
    seed: 'same-seed-42',
  });

  assert.equal(d1.isCorrect, d2.isCorrect);
  assert.equal(d1.thinkDurationMs, d2.thinkDurationMs);
  assert.ok(
    d1.thinkDurationMs >= 1100 && d1.thinkDurationMs <= 4200,
    'Think duration should stay watchable on TV stage',
  );
});

test('computeFastBotWajibCorrectCount stays within [0, totalQuestions] and respects difficulty', () => {
  const easyTotal = Array.from({length: 10}).reduce<number>(
    (acc, _, i) =>
      acc +
      computeFastBotWajibCorrectCount({
        difficulty: 'easy',
        totalQuestions: 5,
        seed: `sweep-e-${i}`,
      }),
    0,
  );
  const hardTotal = Array.from({length: 10}).reduce<number>(
    (acc, _, i) =>
      acc +
      computeFastBotWajibCorrectCount({
        difficulty: 'hard',
        totalQuestions: 5,
        seed: `sweep-h-${i}`,
      }),
    0,
  );

  assert.ok(hardTotal > easyTotal, 'Hard bot should average more correct Wajib answers');
  assert.equal(
    computeFastBotWajibCorrectCount({
      difficulty: 'medium',
      totalQuestions: 0,
      seed: 'empty',
    }),
    0,
  );
});

test('syncOnlineOpponentIntoLccState updates Podium #2 cleanly without mutating Podium #1', () => {
  const items = Array.from({length: 12}).map((_, i) =>
    makeSampleMcq(`q_${i}`, `Pertanyaan ${i + 1}`),
  );
  const config = createDefaultLccConfig('online_match');
  const decks = buildAutoSplitDecks({
    packId: 'p1',
    packTitle: 'Paket Uji',
    items,
    teamCount: 2,
    scaleId: 'kilat',
    answerMethod: 'screen_click',
    seed: 'online-sync-test',
  });
  const state = createLccMatchState(config, decks, 1000);

  const synced = syncOnlineOpponentIntoLccState(state, {
    displayName: 'Regu Nusantara Super Panjang',
    score: 450,
    correctCount: 5,
    wrongCount: 1,
  });

  assert.equal(synced.teams[0].score, 0);
  assert.equal(synced.teams[1].name.length, 16);
  assert.equal(synced.teams[1].score, 450);
  assert.equal(synced.teams[1].correctCount, 5);
  assert.equal(synced.teams[1].wrongCount, 1);
});
