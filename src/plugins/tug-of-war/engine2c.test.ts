import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceAfterFeedback,
  advanceFromExplanation,
  advanceTeamSpotlight,
  buildSessionScorePayload,
  continueAfterPackExhausted,
  createInitialTugState,
  extendTugTimer,
  getRecommendedTimerForPhase,
  selectTeacherTurnTeam,
  selectTeamSpotlight,
  submitTugAnswer,
  tickTugTimer,
  togglePauseTug,
  toggleShowExplanation,
  type TugQuestion,
} from './engine';

function makeSampleQuestions(count: number): TugQuestion[] {
  return Array.from({length: count}, (_, i) => ({
    id: `q2c-${i + 1}`,
    tipe: i % 2 === 0 ? 'pilihan_ganda' : 'boolean',
    pertanyaan: `Hitung nilai $${i + 2} \\times 3 = ?$`,
    options:
      i % 2 === 0
        ? [
            {letter: 'A', label: String((i + 2) * 3), value: String((i + 2) * 3)},
            {letter: 'B', label: String((i + 2) * 3 + 1), value: String((i + 2) * 3 + 1)},
            {letter: 'C', label: String((i + 2) * 3 + 2), value: String((i + 2) * 3 + 2)},
          ]
        : [
            {letter: 'A', label: 'Benar', value: 'Benar'},
            {letter: 'B', label: 'Salah', value: 'Salah'},
          ],
    correctValue: i % 2 === 0 ? String((i + 2) * 3) : 'Benar',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: i === 0 ? 'Karena $2 \\times 3 = 6$.' : '',
  }));
}

test('Mode Rebutan (buzz): first valid input locks immediately and rejects simultaneous second team tap', () => {
  const qs = makeSampleQuestions(4);
  const initial = createInitialTugState(
    {turnMode: 'buzz', targetSteps: 3, teamSize: 4, showExplanation: true},
    qs,
    1000,
  );

  assert.equal(initial.phase, 'playing');

  // Right team taps correct FIRST -> pulls rope to +1 and locks immediately
  const rightFirst = submitTugAnswer(initial, qs[0].correctValue, 1500, 'right');
  assert.equal(rightFirst.accepted, true);
  assert.equal(rightFirst.isCorrect, true);
  assert.equal(rightFirst.nextState.position, 1);
  assert.equal(rightFirst.nextState.stats.rightCorrect, 1);
  assert.equal(rightFirst.nextState.phase, 'feedback_lock');

  // Left team taps 5ms later on the same question -> STRICTLY REJECTED!
  const leftSimultaneous = submitTugAnswer(
    rightFirst.nextState,
    qs[0].correctValue,
    1505,
    'left',
  );
  assert.equal(leftSimultaneous.accepted, false);
  assert.equal(leftSimultaneous.nextState.position, 1);
  assert.equal(leftSimultaneous.nextState.stats.leftCorrect, 0);

  // Advance after correct -> Right team spotlight rotates 1 -> 2, Left stays 1
  const nextQ = advanceAfterFeedback(rightFirst.nextState);
  assert.equal(nextQ.phase, 'playing');
  assert.equal(nextQ.activePlayerByTeam.right, 2);
  assert.equal(nextQ.activePlayerByTeam.left, 1);

  // Wrong buzz by Left team -> pulls 1 more step toward right (+2), enters feedback_lock -> review_explanation!
  const leftWrong = submitTugAnswer(nextQ, 'Salah', 3000, 'left');
  assert.equal(leftWrong.accepted, true);
  assert.equal(leftWrong.isCorrect, false);
  assert.equal(leftWrong.nextState.position, 2, 'Wrong buzz must pull rope 1 step toward opponent');
  assert.equal(leftWrong.nextState.stats.rightCorrect, 1);

  const review = advanceAfterFeedback(leftWrong.nextState);
  assert.equal(review.phase, 'review_explanation');
  const afterReview = advanceFromExplanation(review);
  assert.equal(afterReview.phase, 'playing');
  assert.equal(afterReview.activePlayerByTeam.left, 2);
});

test('Mode Guru Memilih (teacher_select): waits for teacher pick initially, after turns, and after pack exhaustion', () => {
  const qs = makeSampleQuestions(2);
  let state = createInitialTugState(
    {turnMode: 'teacher_select', targetSteps: 5, timerSeconds: 15, showExplanation: false},
    qs,
    1000,
  );

  // Starts locked awaiting teacher pick; timer MUST NOT tick before teacher picks
  assert.equal(state.phase, 'awaiting_teacher_pick');
  assert.equal(state.questionLocked, true);
  assert.equal(tickTugTimer(state, 5000).timerRemainingMs, 15_000);
  assert.equal(submitTugAnswer(state, qs[0].correctValue, 2000).accepted, false);

  // Teacher picks Right team -> unlocks and starts playing
  state = selectTeacherTurnTeam(state, 'right');
  assert.equal(state.phase, 'playing');
  assert.equal(state.activeTeam, 'right');
  assert.equal(state.questionLocked, false);

  // Right answers Q1 correctly -> advances back to awaiting_teacher_pick
  state = advanceAfterFeedback(
    submitTugAnswer(state, qs[0].correctValue, 3000).nextState,
  );
  assert.equal(state.phase, 'awaiting_teacher_pick');
  assert.equal(state.activePlayerByTeam.right, 2);

  // Teacher picks Left for Q2 -> answers wrong -> pack exhausted
  state = selectTeacherTurnTeam(state, 'left');
  state = advanceAfterFeedback(submitTugAnswer(state, 'Salah', 5000).nextState);
  assert.equal(state.phase, 'pack_exhausted');

  // After pack exhausted -> repeat_order MUST return to awaiting_teacher_pick cleanly (never stuck!)
  const resumed = continueAfterPackExhausted(state, 'repeat_order', 6000);
  assert.equal(resumed.phase, 'awaiting_teacher_pick');
  assert.equal(resumed.questionLocked, true);
  assert.equal(resumed.currentQuestionIndex, 0);
});

test('Participant spotlight rotation and manual teacher skip/select controls wrap cleanly 1..N', () => {
  const qs = makeSampleQuestions(3);
  let state = createInitialTugState({teamSize: 3}, qs, 1000);

  assert.deepEqual(state.activePlayerByTeam, {left: 1, right: 1});

  state = advanceTeamSpotlight(state, 'left');
  assert.equal(state.activePlayerByTeam.left, 2);
  state = advanceTeamSpotlight(state, 'left');
  assert.equal(state.activePlayerByTeam.left, 3);
  state = advanceTeamSpotlight(state, 'left');
  assert.equal(state.activePlayerByTeam.left, 1, 'Wraps back to 1 after N');

  // Manual pick clamps safely within 1..teamSize
  state = selectTeamSpotlight(state, 'right', 99);
  assert.equal(state.activePlayerByTeam.right, 3);
  state = selectTeamSpotlight(state, 'right', 0);
  assert.equal(state.activePlayerByTeam.right, 1);
  state = selectTeamSpotlight(state, 'right', 2);
  assert.equal(state.activePlayerByTeam.right, 2);
});

test('Deterministic Timer: Fase A defaults Nonaktif, Pause freezes exact ms, +10s extends, and 0ms rejects tap + logs timeout_count', () => {
  assert.equal(getRecommendedTimerForPhase('A'), 0);
  assert.equal(getRecommendedTimerForPhase('B'), 15);
  assert.equal(getRecommendedTimerForPhase('D'), 15);

  const qs = makeSampleQuestions(3);
  let state = createInitialTugState(
    {turnMode: 'alternating', timerSeconds: 10, showExplanation: true},
    qs,
    1000,
  );

  assert.equal(state.timerRemainingMs, 10_000);

  // Tick 6 seconds -> 4s remaining
  state = tickTugTimer(state, 6000);
  assert.equal(state.timerRemainingMs, 4000);

  // Pause -> ticking while paused MUST NOT decrease remaining time
  state = togglePauseTug(state, 7000);
  assert.equal(state.phase, 'paused');
  assert.equal(tickTugTimer(state, 5000).timerRemainingMs, 4000);

  // Extend +10s works cleanly -> 14s remaining
  state = extendTugTimer(state, 10_000);
  assert.equal(state.timerRemainingMs, 14_000);

  // Resume -> remaining still 14s
  state = togglePauseTug(state, 12_000);
  assert.equal(state.phase, 'playing');
  assert.equal(state.timerRemainingMs, 14_000);

  // Tick full 14s -> hits 0 -> deterministic timeout (Left active team pulled +1 toward right, timeoutCount + 1, opens explanation)
  state = tickTugTimer(state, 14_000, 26_000);
  assert.equal(state.timerRemainingMs, 0);
  assert.equal(state.stats.timeoutCount, 1);
  assert.equal(state.position, 1);
  assert.equal(state.phase, 'review_explanation');
  assert.equal(state.lastOutcome?.isTimeout, true);

  // Late tap at 0ms strictly rejected
  const lateTap = submitTugAnswer(state, qs[0].correctValue, 26_000);
  assert.equal(lateTap.accepted, false);

  // Advance from explanation -> Q2 with fresh 10s timer
  const q2 = advanceFromExplanation(state);
  assert.equal(q2.phase, 'playing');
  assert.equal(q2.currentQuestionIndex, 1);
  assert.equal(q2.timerRemainingMs, 10_000);

  // Toggle explanation off mid-match preserves position & timer
  const noExp = toggleShowExplanation(q2);
  assert.equal(noExp.config.showExplanation, false);
  assert.equal(noExp.timerRemainingMs, 10_000);
});

test('timeout at targetSteps - 1 finishes match for opponent cleanly', () => {
  const qs = makeSampleQuestions(4);
  let state = createInitialTugState(
    {turnMode: 'alternating', timerSeconds: 10, targetSteps: 3, showExplanation: true},
    qs,
    1000,
  );
  // Left wrong -> +1, Right correct -> +2, Left turn times out -> +3 -> Right wins immediately!
  state = advanceFromExplanation(
    advanceAfterFeedback(submitTugAnswer(state, 'SALAH', 2000).nextState),
  );
  state = advanceAfterFeedback(
    submitTugAnswer(state, qs[1].correctValue, 3000).nextState,
  );
  assert.equal(state.position, 2);
  assert.equal(state.activeTeam, 'left');

  const finishedByTimeout = tickTugTimer(state, 10_000, 13_000);
  assert.equal(finishedByTimeout.position, 3);
  assert.equal(finishedByTimeout.phase, 'finished');
  assert.equal(finishedByTimeout.winner, 'right');
});

test('session_scores records buzz and teacher_select turn_mode and timeout_count accurately', () => {
  const qs = makeSampleQuestions(2);
  let state = createInitialTugState(
    {turnMode: 'buzz', timerSeconds: 10, targetSteps: 3, showExplanation: false},
    qs,
    5000,
  );
  state = tickTugTimer(state, 10_000, 15_000); // shared buzz timeout #1 -> position stays 0
  state = advanceAfterFeedback(state);

  const payload = buildSessionScorePayload(
    state,
    {id: 'pack-buzz', level: 'SD', kelas: '4', phase: 'B', subject: 'Matematika'},
    25_000,
  );

  assert.equal(payload.turn_mode, 'buzz');
  assert.equal(payload.timeout_count, 1);
  assert.equal(payload.final_position, 0);
});
