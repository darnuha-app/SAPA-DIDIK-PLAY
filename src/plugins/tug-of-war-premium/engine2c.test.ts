import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_LOBBY_TUG_CONFIG,
  MAX_TIMER_MS,
  advanceAfterFeedback,
  advanceFromExplanation,
  advanceTeamSpotlight,
  buildSessionScorePayload,
  continueAfterPackExhausted,
  createDefaultLobbyConfig,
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
            {
              letter: 'B',
              label: String((i + 2) * 3 + 1),
              value: String((i + 2) * 3 + 1),
            },
            {
              letter: 'C',
              label: String((i + 2) * 3 + 2),
              value: String((i + 2) * 3 + 2),
            },
          ]
        : [
            {letter: 'A', label: 'Benar', value: 'Benar'},
            {letter: 'B', label: 'Salah', value: 'Salah'},
          ],
    correctValue: i % 2 === 0 ? String((i + 2) * 3) : 'Benar',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: false,
    pembahasan: i === 0 ? 'Karena $2 \\times 3 = 6$.' : '',
  }));
}

test('Lobby defaults match contract (teamSize=4, targetSteps=5, alternating, showExplanation=true, difficulty=pack)', () => {
  assert.equal(DEFAULT_LOBBY_TUG_CONFIG.teamSize, 4);
  assert.equal(DEFAULT_LOBBY_TUG_CONFIG.targetSteps, 5);
  assert.equal(DEFAULT_LOBBY_TUG_CONFIG.turnMode, 'alternating');
  assert.equal(DEFAULT_LOBBY_TUG_CONFIG.showExplanation, true);
  assert.equal(DEFAULT_LOBBY_TUG_CONFIG.difficulty, 'pack');

  assert.equal(createDefaultLobbyConfig('A').timerSeconds, 0);
  assert.equal(createDefaultLobbyConfig(null).timerSeconds, 0);
  assert.equal(createDefaultLobbyConfig('B').timerSeconds, 15);
  assert.equal(createDefaultLobbyConfig('F').timerSeconds, 15);
});

test('Mode Rebutan (buzz): first tap locks, wrong shifts 1 to opponent, and timeout stays neutral (0)', () => {
  const qs = makeSampleQuestions(4);
  const initial = createInitialTugState(
    {turnMode: 'buzz', targetSteps: 5, teamSize: 4, showExplanation: true},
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

  // Advance after correct -> Right spotlight rotates 1 -> 2, Left stays 1
  const nextQ = advanceAfterFeedback(rightFirst.nextState);
  assert.equal(nextQ.phase, 'playing');
  assert.equal(nextQ.activePlayerByTeam.right, 2);
  assert.equal(nextQ.activePlayerByTeam.left, 1);

  // Wrong buzz by Left team -> shifts 1 toward Right (+2), enters feedback_lock -> review_explanation!
  const leftWrong = submitTugAnswer(nextQ, 'Salah', 3000, 'left');
  assert.equal(leftWrong.accepted, true);
  assert.equal(leftWrong.isCorrect, false);
  assert.equal(
    leftWrong.nextState.position,
    2,
    'Wrong buzz by Left shifts rope 1 step toward Right (+2)',
  );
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
    {
      turnMode: 'teacher_select',
      targetSteps: 5,
      timerSeconds: 15,
      showExplanation: false,
    },
    qs,
    1000,
  );

  assert.equal(state.phase, 'awaiting_teacher_pick');
  assert.equal(state.questionLocked, true);
  assert.equal(tickTugTimer(state, 5000).timerRemainingMs, 15_000);
  assert.equal(submitTugAnswer(state, qs[0].correctValue, 2000).accepted, false);

  state = selectTeacherTurnTeam(state, 'right');
  assert.equal(state.phase, 'playing');
  assert.equal(state.activeTeam, 'right');
  assert.equal(state.questionLocked, false);

  state = advanceAfterFeedback(
    submitTugAnswer(state, qs[0].correctValue, 3000).nextState,
  );
  assert.equal(state.phase, 'awaiting_teacher_pick');
  assert.equal(state.activePlayerByTeam.right, 2);

  state = selectTeacherTurnTeam(state, 'left');
  state = advanceAfterFeedback(submitTugAnswer(state, 'Salah', 5000).nextState);
  assert.equal(state.phase, 'pack_exhausted');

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

  state = selectTeamSpotlight(state, 'right', 99);
  assert.equal(state.activePlayerByTeam.right, 3);
  state = selectTeamSpotlight(state, 'right', 0);
  assert.equal(state.activePlayerByTeam.right, 1);
  state = selectTeamSpotlight(state, 'right', 2);
  assert.equal(state.activePlayerByTeam.right, 2);
});

test('Deterministic Timer: alternating timeout shifts 1 to opponent, buzz timeout stays 0, Pause freezes ms, +10s caps at 99s', () => {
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

  state = tickTugTimer(state, 6000);
  assert.equal(state.timerRemainingMs, 4000);

  state = togglePauseTug(state, 7000);
  assert.equal(state.phase, 'paused');
  assert.equal(tickTugTimer(state, 5000).timerRemainingMs, 4000);

  state = extendTugTimer(state, 10_000);
  assert.equal(state.timerRemainingMs, 14_000);

  // Cap check at MAX_TIMER_MS = 99_000
  const capped = extendTugTimer(state, 120_000);
  assert.equal(capped.timerRemainingMs, MAX_TIMER_MS);

  state = togglePauseTug(state, 12_000);
  assert.equal(state.phase, 'playing');
  assert.equal(state.timerRemainingMs, 14_000);

  // Full 14s timeout on Left turn -> shifts rope +1 toward Right, logs timeoutCount + 1, opens explanation
  state = tickTugTimer(state, 14_000, 26_000);
  assert.equal(state.timerRemainingMs, 0);
  assert.equal(state.stats.timeoutCount, 1);
  assert.equal(
    state.position,
    1,
    'Alternating timeout on Left shifts rope 1 step to opponent (+1)',
  );
  assert.equal(state.phase, 'review_explanation');
  assert.equal(state.lastOutcome?.isTimeout, true);

  const lateTap = submitTugAnswer(state, qs[0].correctValue, 26_000);
  assert.equal(lateTap.accepted, false);

  const q2 = advanceFromExplanation(state);
  assert.equal(q2.phase, 'playing');
  assert.equal(q2.currentQuestionIndex, 1);
  assert.equal(q2.timerRemainingMs, 10_000);

  const noExp = toggleShowExplanation(q2);
  assert.equal(noExp.config.showExplanation, false);
  assert.equal(noExp.timerRemainingMs, 10_000);
});

test('session_scores records buzz timeout as 0 rope delta and teacher_select timeout shifts 1 to opponent', () => {
  const qs = makeSampleQuestions(2);
  let buzzState = createInitialTugState(
    {turnMode: 'buzz', timerSeconds: 10, targetSteps: 3, showExplanation: false},
    qs,
    5000,
  );
  buzzState = tickTugTimer(buzzState, 10_000, 15_000);
  buzzState = advanceAfterFeedback(buzzState);

  const buzzPayload = buildSessionScorePayload(
    buzzState,
    {id: 'pack-buzz', level: 'SD', kelas: '4', phase: 'B', subject: 'Matematika'},
    25_000,
  );

  assert.equal(buzzPayload.turn_mode, 'buzz');
  assert.equal(buzzPayload.timeout_count, 1);
  assert.equal(buzzPayload.final_position, 0);

  // Verify teacher_select timeout shifts 1 to opponent (-1 when Right times out)
  let tsState = createInitialTugState(
    {
      turnMode: 'teacher_select',
      timerSeconds: 10,
      targetSteps: 3,
      showExplanation: false,
    },
    qs,
    5000,
  );
  tsState = selectTeacherTurnTeam(tsState, 'right');
  tsState = tickTugTimer(tsState, 10_000, 15_000);
  assert.equal(tsState.position, -1);
  assert.equal(tsState.stats.timeoutCount, 1);
});
