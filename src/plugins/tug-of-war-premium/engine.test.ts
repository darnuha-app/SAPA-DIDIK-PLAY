import assert from 'node:assert/strict';
import test from 'node:test';
import type {QuestionItemRecord} from '../../sdk';
import {
  TUG_PREMIUM_GAME_ID,
  advanceAfterFeedback,
  buildSessionScorePayload,
  computeRopeNormalizedRatio,
  continueAfterPackExhausted,
  countSkippedMultiSelectQuestions,
  createInitialTugState,
  extractPlayableQuestions,
  finishEarlyWithCurrentResult,
  sanitizeTeamName,
  skipOrAdvanceQuestion,
  submitTugAnswer,
  togglePauseTug,
  type TugQuestion,
} from './engine';

function makeSampleQuestions(count: number): TugQuestion[] {
  return Array.from({length: count}, (_, i) => ({
    id: `q-${i + 1}`,
    tipe: i % 2 === 0 ? 'pilihan_ganda' : 'boolean',
    pertanyaan: `Soal contoh nomor ${i + 1}: $2 + ${i} = ?$`,
    options:
      i % 2 === 0
        ? [
            {letter: 'A', label: String(2 + i), value: String(2 + i)},
            {letter: 'B', label: String(3 + i), value: String(3 + i)},
            {letter: 'C', label: String(4 + i), value: String(4 + i)},
          ]
        : [
            {letter: 'A', label: 'Benar', value: 'Benar'},
            {letter: 'B', label: 'Salah', value: 'Salah'},
          ],
    correctValue: i % 2 === 0 ? String(2 + i) : 'Benar',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: false,
    pembahasan: '',
  }));
}

test('extractPlayableQuestions supports only single-choice pilihan_ganda (2..6 opts A-F) & boolean and counts multi-select skips', () => {
  const records: QuestionItemRecord[] = [
    {
      id: 'pg-1',
      packId: 'p1',
      questionType: 'pilihan_ganda',
      order: 1,
      prompt: 'Berapa $3 + 4$?',
      payload: {opsi: ['6', '7', '8', '9', '10', '11'], kunci: '7'},
      mediaRefs: [],
      updatedAt: 1000,
    },
    {
      id: 'pg-multi',
      packId: 'p1',
      questionType: 'pilihan_ganda',
      order: 2,
      prompt: 'Pilih dua bilangan genap',
      payload: {
        opsi: ['2', '3', '4', '5'],
        kunci: '2',
        kunci_ganda: ['2', '4'],
      },
      mediaRefs: [],
      updatedAt: 1000,
    },
    {
      id: 'pair-1',
      packId: 'p1',
      questionType: 'pair',
      order: 3,
      prompt: 'Pasangkan benda',
      payload: {pasangan: [{kiri: 'A', kanan: 'B'}]},
      mediaRefs: [],
      updatedAt: 1000,
    },
    {
      id: 'bool-1',
      packId: 'p1',
      questionType: 'boolean',
      order: 4,
      prompt: '$\\frac{1}{2} > \\frac{1}{4}$',
      payload: {label_benar: 'Benar', label_salah: 'Salah', kunci: 'Benar'},
      mediaRefs: [],
      updatedAt: 1000,
    },
    {
      id: 'pg-single-opt',
      packId: 'p1',
      questionType: 'pilihan_ganda',
      order: 5,
      prompt: 'Tidak valid (< 2 opsi)',
      payload: {opsi: ['Hanya satu', '   '], kunci: 'Hanya satu'},
      mediaRefs: [],
      updatedAt: 1000,
    },
  ];

  assert.equal(countSkippedMultiSelectQuestions(records), 1);

  const extracted = extractPlayableQuestions(records);
  assert.equal(extracted.length, 2);
  assert.equal(extracted[0].tipe, 'pilihan_ganda');
  assert.equal(extracted[0].correctValue, '7');
  assert.equal(extracted[0].options.length, 6);
  assert.equal(extracted[0].options[5].letter, 'F');
  assert.equal(extracted[1].tipe, 'boolean');
  assert.equal(extracted[1].options.length, 2);
  assert.equal(extracted[1].correctValue, 'Benar');
});

test('wrong answer shifts rope 1 step toward opponent (without adding opponent correctCount) and alternates turn', () => {
  const questions = makeSampleQuestions(6);
  let state = createInitialTugState(
    {targetSteps: 5, showExplanation: false},
    questions,
    1000,
  );

  assert.equal(state.position, 0);
  assert.equal(state.activeTeam, 'left');

  // Left team answers WRONG -> rope moves +1 toward Right Team
  const res1 = submitTugAnswer(state, 'WRONG_VALUE', 2000);
  assert.equal(res1.accepted, true);
  assert.equal(res1.isCorrect, false);
  assert.equal(res1.reachedTarget, false);
  assert.equal(
    res1.nextState.position,
    1,
    'Wrong answer by Left must shift rope 1 step toward Right (+1)',
  );
  assert.equal(res1.nextState.stats.incorrectCount, 1);
  assert.equal(res1.nextState.stats.rightCorrect, 0);
  assert.equal(res1.nextState.phase, 'feedback_lock');
  assert.equal(res1.nextState.questionLocked, true);

  // Advance after 2s feedback lock -> turn strictly switches to Right Team
  state = advanceAfterFeedback(res1.nextState);
  assert.equal(state.phase, 'playing');
  assert.equal(state.activeTeam, 'right');
  assert.equal(state.position, 1);
  assert.equal(state.currentQuestionIndex, 1);
});

test('opponent reaches victory immediately if repeated wrong answers push rope to ±T', () => {
  const questions = makeSampleQuestions(6);
  let state = createInitialTugState(
    {targetSteps: 3, showExplanation: false},
    questions,
    1000,
  );

  // Right starts after Left wrong (+1), Right answers right (+2), Left answers wrong (+3 -> Right wins!)
  state = advanceAfterFeedback(
    submitTugAnswer(state, 'WRONG', 2000).nextState,
  );
  assert.equal(state.position, 1);

  state = advanceAfterFeedback(
    submitTugAnswer(state, questions[1].correctValue, 3000).nextState,
  );
  assert.equal(state.position, 2);

  const fatalWrong = submitTugAnswer(state, 'WRONG', 4000);
  assert.equal(fatalWrong.accepted, true);
  assert.equal(fatalWrong.isCorrect, false);
  assert.equal(fatalWrong.reachedTarget, true);
  assert.equal(fatalWrong.nextState.position, 3);
  assert.equal(fatalWrong.nextState.phase, 'finished');
  assert.equal(fatalWrong.nextState.winner, 'right');
});

test('rapid-tap / duplicate answer during feedback_lock or pause is strictly rejected', () => {
  const questions = makeSampleQuestions(4);
  const initial = createInitialTugState({targetSteps: 3}, questions, 1000);

  const first = submitTugAnswer(initial, questions[0].correctValue, 2000);
  assert.equal(first.accepted, true);
  assert.equal(first.nextState.position, -1);

  const duplicate = submitTugAnswer(
    first.nextState,
    questions[0].correctValue,
    2050,
  );
  assert.equal(duplicate.accepted, false);
  assert.equal(duplicate.nextState.position, -1);
  assert.equal(duplicate.nextState.stats.correctCount, 1);

  const nextTurn = advanceAfterFeedback(first.nextState);
  const paused = togglePauseTug(nextTurn, 3000);
  assert.equal(paused.phase, 'paused');
  const tapWhilePaused = submitTugAnswer(
    paused,
    questions[1].correctValue,
    3500,
  );
  assert.equal(tapWhilePaused.accepted, false);
  assert.equal(tapWhilePaused.nextState.position, -1);
});

test('win conditions trigger accurately at targetSteps T = 3, 5, and 7 on both sides', () => {
  for (const target of [3, 5, 7] as const) {
    // Left answers right (-1), Right answers wrong (-1 again -> -2 per full round!)
    const questions = makeSampleQuestions(target * 2 + 2);
    let state = createInitialTugState(
      {targetSteps: target, showExplanation: false},
      questions,
      1000,
    );

    let safety = 0;
    while (state.phase === 'playing' && safety < 20) {
      safety += 1;
      const q = state.questions[state.currentQuestionIndex];
      const value = state.activeTeam === 'left' ? q.correctValue : 'WRONG_VAL';
      const res = submitTugAnswer(state, value, 2000 + safety * 1000);
      state = res.nextState;
      assert.equal(
        computeRopeNormalizedRatio(state.position, target),
        state.position / target,
      );
      if (res.reachedTarget) {
        assert.equal(state.phase, 'finished');
        assert.equal(state.winner, 'left');
        assert.equal(state.position, -target);
        break;
      }
      state = advanceAfterFeedback(state);
    }
    assert.equal(state.phase, 'finished');
    assert.equal(state.winner, 'left');
  }

  // Right wins at +3
  const questionsR = makeSampleQuestions(6);
  let stateR = createInitialTugState(
    {targetSteps: 3, showExplanation: false},
    questionsR,
    1000,
  );
  // Left wrong (+1), Right correct (+2), Left wrong (+3 -> Right wins!)
  stateR = advanceAfterFeedback(
    submitTugAnswer(stateR, 'NOPE', 2000).nextState,
  );
  stateR = advanceAfterFeedback(
    submitTugAnswer(stateR, questionsR[1].correctValue, 3000).nextState,
  );
  const winR = submitTugAnswer(stateR, 'NOPE', 4000);
  assert.equal(winR.reachedTarget, true);
  assert.equal(winR.nextState.position, 3);
  assert.equal(winR.nextState.winner, 'right');
  assert.equal(winR.nextState.phase, 'finished');
});

test('pack exhaustion before reaching target NEVER loops silently and supports all 3 teacher actions', () => {
  const twoQuestions = makeSampleQuestions(2);
  let state = createInitialTugState(
    {targetSteps: 5, showExplanation: false},
    twoQuestions,
    1000,
  );

  // Q1 (Left correct -> -1)
  state = advanceAfterFeedback(
    submitTugAnswer(state, twoQuestions[0].correctValue, 2000).nextState,
  );
  // Q2 (Right wrong -> shifts 1 toward Left -> -2), advance hits end of pack!
  const afterQ2 = submitTugAnswer(state, 'WRONG', 4000).nextState;
  const exhausted = advanceAfterFeedback(afterQ2);

  assert.equal(exhausted.phase, 'pack_exhausted');
  assert.equal(exhausted.position, -2);

  // Option A: End with current results -> Left wins
  const ended = continueAfterPackExhausted(exhausted, 'end_now', 6000);
  assert.equal(ended.phase, 'finished');
  assert.equal(ended.winner, 'left');

  // Option B: Repeat order -> preserves position & stats, resets index to 0
  const repeated = continueAfterPackExhausted(exhausted, 'repeat_order', 6000);
  assert.equal(repeated.phase, 'playing');
  assert.equal(repeated.currentQuestionIndex, 0);
  assert.equal(repeated.position, -2);
  assert.equal(repeated.questions[0].id, 'q-1');

  // Option C: Shuffle & continue -> preserves position, resets index to 0
  const shuffled = continueAfterPackExhausted(
    exhausted,
    'shuffle_continue',
    6000,
    () => 0,
  );
  assert.equal(shuffled.phase, 'playing');
  assert.equal(shuffled.currentQuestionIndex, 0);
  assert.equal(shuffled.position, -2);
  assert.equal(shuffled.questions.length, 2);
});

test('skip, team name sanitization (1..16 chars), pause duration exclusion, and session_scores payload', () => {
  assert.equal(sanitizeTeamName('   ', 'Tim Merah'), 'Tim Merah');
  assert.equal(
    sanitizeTeamName('Tim Harimau Nusantara Juara 1', 'Tim Merah').length,
    16,
  );

  const questions = makeSampleQuestions(3);
  let state = createInitialTugState(
    {
      teamSize: 7,
      leftTeamName: 'Tim Harimau Kelas 4A',
      rightTeamName: 'Tim Elang',
      targetSteps: 5,
    },
    questions,
    10_000,
  );

  // Teacher skips Q1 -> timeoutCount increments and turn alternates
  state = skipOrAdvanceQuestion(state);
  assert.equal(state.stats.timeoutCount, 1);
  assert.equal(state.activeTeam, 'right');

  // Pause 20_000 -> 40_000 (20s pause MUST NOT inflate duration!)
  state = togglePauseTug(state, 20_000);
  state = togglePauseTug(state, 40_000);

  // Early finish at 55_000 -> active time = 55s - 10s - 20s = 25s
  const finished = finishEarlyWithCurrentResult(state, 55_000);
  assert.equal(finished.phase, 'finished');
  assert.equal(finished.winner, 'draw');

  const payload = buildSessionScorePayload(
    finished,
    {
      id: 'bundled-sd-fase-b-pecahan-siklus',
      level: 'SD',
      kelas: '3-4',
      phase: 'B',
      subject: 'Matematika & IPAS',
    },
    55_000,
  );

  assert.equal(payload.game_id, TUG_PREMIUM_GAME_ID);
  assert.equal(payload.synced, false);
  assert.equal(payload.package_id, 'bundled-sd-fase-b-pecahan-siklus');
  assert.equal(payload.phase, 'B');
  assert.equal(payload.grade, 'SD Kelas 3-4');
  assert.equal(payload.subject, 'Matematika & IPAS');
  assert.equal(payload.team_names[0].length, 16);
  assert.equal(payload.team_names[1], 'Tim Elang');
  assert.equal(payload.team_size, 7);
  assert.equal(payload.target_steps, 5);
  assert.equal(payload.turn_mode, 'alternating');
  assert.equal(payload.timeout_count, 1);
  assert.equal(payload.final_position, 0);
  assert.equal(payload.winner, 'draw');
  assert.equal(payload.duration, 25);
});
