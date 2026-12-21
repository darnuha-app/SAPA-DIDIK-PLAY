import assert from 'node:assert/strict';
import test from 'node:test';
import type {QuestionItemRecord} from '../../sdk';
import {
  DEFAULT_MILLIONAIRE_CONFIG,
  MILLIONAIRE_GAME_ID,
  SUMMIT_ALTITUDE_MDPL,
  advanceToNextPos,
  applyFiftyFifty,
  buildMillionaireSessionScorePayload,
  buildMountainLadder,
  createInitialMillionaireState,
  extractPlayableMountainQuestions,
  getFiftyFiftyAvailability,
  getSecuredSafeHavenAltitude,
  lockSelectedAnswer,
  resolveAnswerReveal,
  selectOption,
  walkAwaySafe,
  type MillionaireQuestion,
} from './engine';

function makePgRecord(
  id: string,
  order: number,
  options: string[],
  correct: string,
  difficulty?: string,
): QuestionItemRecord {
  return {
    id,
    packId: 'pack-test',
    questionType: 'pilihan_ganda',
    order,
    prompt: `Soal ${id}`,
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: `Pembahasan ${id}`,
    payload: {
      opsi: options,
      kunci: correct,
      ...(difficulty ? {difficulty} : {}),
    },
    mediaRefs: [],
    updatedAt: 1000,
  };
}

function makeBoolRecord(
  id: string,
  order: number,
  correct: 'Benar' | 'Salah',
  difficulty?: string,
): QuestionItemRecord {
  return {
    id,
    packId: 'pack-test',
    questionType: 'boolean',
    order,
    prompt: `Pernyataan ${id}`,
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: `Pembahasan ${id}`,
    payload: {
      label_benar: 'Benar',
      label_salah: 'Salah',
      kunci: correct,
      ...(difficulty ? {difficulty} : {}),
    },
    mediaRefs: [],
    updatedAt: 1000,
  };
}

function makeSyntheticQuestions(count: number): MillionaireQuestion[] {
  const list: MillionaireQuestion[] = [];
  for (let i = 1; i <= count; i++) {
    list.push({
      id: `q-${i}`,
      tipe: 'pilihan_ganda',
      pertanyaan: `Pertanyaan Pos ${i}`,
      options: [
        {letter: 'A', label: `Opsi A${i}`, value: `A${i}`},
        {letter: 'B', label: `Opsi B${i}`, value: `B${i}`},
        {letter: 'C', label: `Opsi C${i}`, value: `C${i}`},
        {letter: 'D', label: `Opsi D${i}`, value: `D${i}`},
      ],
      correctValue: `B${i}`,
      visualType: 'none',
      visualContent: '',
      audioType: 'none',
      audioContent: '',
      enableTts: false,
      pembahasan: '',
      difficultyRank: null,
    });
  }
  return list;
}

test('buildMountainLadder builds 10 Pos (Safe Haven 3 & 6) and 15 Pos (Safe Haven 5 & 10) reaching 3.676 MDPL', () => {
  const ladder10 = buildMountainLadder(10, 12);
  assert.equal(ladder10.length, 10);
  assert.equal(ladder10[0].altitude, 300);
  assert.equal(ladder10[9].altitude, SUMMIT_ALTITUDE_MDPL);
  assert.equal(ladder10[9].isSummit, true);
  assert.deepEqual(
    ladder10.filter((r) => r.isSafeHaven).map((r) => r.level),
    [3, 6],
  );

  const ladder15 = buildMountainLadder(15, 20);
  assert.equal(ladder15.length, 15);
  assert.equal(ladder15[14].altitude, SUMMIT_ALTITUDE_MDPL);
  assert.deepEqual(
    ladder15.filter((r) => r.isSafeHaven).map((r) => r.level),
    [5, 10],
  );
});

test('buildMountainLadder auto-adapts short packs (5–8 questions) without duplicates or empty rungs', () => {
  for (const count of [2, 5, 6, 7, 8]) {
    const ladder = buildMountainLadder(10, count);
    assert.equal(ladder.length, count);
    assert.equal(ladder[count - 1].altitude, SUMMIT_ALTITUDE_MDPL);
    assert.equal(ladder[count - 1].isSummit, true);
    for (let i = 1; i < ladder.length; i++) {
      assert.ok(
        ladder[i].altitude > ladder[i - 1].altitude,
        `Altitudes must strictly ascend for pack size ${count}`,
      );
    }
    const safeLevels = ladder.filter((r) => r.isSafeHaven).map((r) => r.level);
    assert.ok(
      safeLevels.length >= 1 && safeLevels.every((lvl) => lvl < count),
      `Safe havens for size ${count} must sit strictly below summit`,
    );
  }
});

test('extractPlayableMountainQuestions adapts boolean to A/B, ignores non-supported types, and orders difficulty safely', () => {
  const records: QuestionItemRecord[] = [
    {
      ...makePgRecord('pair-ignored', 1, ['1', '2'], '1'),
      questionType: 'pair',
    },
    makePgRecord('q-hard', 2, ['1', '2', '3', '4'], '4', 'hard'),
    makeBoolRecord('q-easy', 3, 'Benar', 'easy'),
    makePgRecord('q-med', 4, ['a', 'b', 'c', 'd'], 'a', 'medium'),
  ];

  const extracted = extractPlayableMountainQuestions(records);
  assert.equal(extracted.length, 3);
  assert.deepEqual(
    extracted.map((q) => q.id),
    ['q-easy', 'q-med', 'q-hard'],
  );
  assert.equal(extracted[0].options.length, 2);
  assert.equal(extracted[0].options[0].letter, 'A');
  assert.equal(extracted[0].options[0].label, 'Benar');
  assert.equal(extracted[0].options[1].letter, 'B');
  assert.equal(extracted[0].options[1].label, 'Salah');

  // When no difficulty tags exist, preserve exact pack order
  const untagged = extractPlayableMountainQuestions([
    makePgRecord('first', 1, ['x', 'y'], 'x'),
    makeBoolRecord('second', 2, 'Salah'),
  ]);
  assert.deepEqual(
    untagged.map((q) => q.id),
    ['first', 'second'],
  );
});

test('Safe Haven calculation awards last passed Safe Haven on WRONG answer (or 0 before first Safe Haven)', () => {
  const questions = makeSyntheticQuestions(10);
  let state = createInitialMillionaireState(DEFAULT_MILLIONAIRE_CONFIG, questions, 1000);

  // Wrong at Pos 1 (before Pos 3 safe haven) -> 0 MDPL
  let sel = selectOption(state, 0); // wrong (correct is idx 1)
  let lock = lockSelectedAnswer(sel.nextState);
  let rev = resolveAnswerReveal(lock.nextState, 5000);
  assert.equal(rev.outcome, 'wrong');
  assert.equal(rev.nextState.endStatus, 'WRONG');
  assert.equal(rev.nextState.pointsEarned, 0);

  // Pass Pos 1, 2, 3 (Safe Haven 1 = 900 MDPL), then fail at Pos 5 -> keeps 900 MDPL
  state = createInitialMillionaireState(
    {requestedLadderSize: 10, confirmationMode: 'direct'},
    questions,
    1000,
  );
  for (let pos = 1; pos <= 4; pos++) {
    state = selectOption(state, 1).nextState; // correct
    state = resolveAnswerReveal(state, 1000 + pos * 1000).nextState;
    state = advanceToNextPos(state);
  }
  assert.equal(state.reachedLevel, 4);
  assert.equal(getSecuredSafeHavenAltitude(state.ladder, state.reachedLevel), 900);

  // Fail at Pos 5
  state = selectOption(state, 0).nextState;
  const wrongPos5 = resolveAnswerReveal(state, 9000);
  assert.equal(wrongPos5.outcome, 'wrong');
  assert.equal(wrongPos5.nextState.pointsEarned, 900);
  assert.equal(wrongPos5.nextState.endStatus, 'WRONG');
});

test('50:50 removes 2 wrong options, blocks reuse, and safely disables on < 4 options without consuming lifeline', () => {
  const twoOptQ: MillionaireQuestion = {
    id: 'bool-1',
    tipe: 'boolean',
    pertanyaan: '2 + 2 = 4',
    options: [
      {letter: 'A', label: 'Benar', value: 'Benar'},
      {letter: 'B', label: 'Salah', value: 'Salah'},
    ],
    correctValue: 'Benar',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: '',
    difficultyRank: null,
  };
  const fourOptQ = makeSyntheticQuestions(1)[0];

  let state = createInitialMillionaireState(
    {requestedLadderSize: 10, confirmationMode: 'direct'},
    [twoOptQ, fourOptQ],
    1000,
  );

  // On Pos 1 (2 options): 50:50 MUST be unavailable and NOT consumed
  const avail1 = getFiftyFiftyAvailability(state);
  assert.equal(avail1.available, false);
  assert.equal(avail1.used, false);
  assert.equal(avail1.reason, 'Perlu 4 opsi');
  const attempt1 = applyFiftyFifty(state);
  assert.equal(attempt1.applied, false);
  assert.equal(attempt1.nextState.lifelinesUsed.length, 0);

  // Advance to Pos 2 (4 options): 50:50 works cleanly
  state = selectOption(state, 0).nextState;
  state = resolveAnswerReveal(state, 2000).nextState;
  state = advanceToNextPos(state);

  const avail2 = getFiftyFiftyAvailability(state);
  assert.equal(avail2.available, true);
  const attempt2 = applyFiftyFifty(state, () => 0.42);
  assert.equal(attempt2.applied, true);
  assert.equal(attempt2.nextState.eliminatedOptionIndices.length, 2);
  assert.equal(
    attempt2.nextState.eliminatedOptionIndices.includes(1), // correct index is 1
    false,
    '50:50 must never eliminate the correct answer',
  );
  assert.deepEqual(attempt2.nextState.lifelinesUsed, ['fifty_fifty']);

  // Eliminated option taps are ignored
  const eliminatedIdx = attempt2.nextState.eliminatedOptionIndices[0];
  assert.equal(selectOption(attempt2.nextState, eliminatedIdx).action, 'ignored');

  // Re-using 50:50 is blocked
  assert.equal(applyFiftyFifty(attempt2.nextState).applied, false);
});

test('Rapid-tap lock during revealing blocks options, 50:50, and Walk Away; Walk Away secures previous rung', () => {
  const questions = makeSyntheticQuestions(3);
  let state = createInitialMillionaireState(DEFAULT_MILLIONAIRE_CONFIG, questions, 1000);

  // Confirm mode: first tap highlights Amber, second tap on same option locks
  const firstTap = selectOption(state, 1);
  assert.equal(firstTap.action, 'selected');
  assert.equal(firstTap.nextState.phase, 'playing');

  const secondTap = selectOption(firstTap.nextState, 1);
  assert.equal(secondTap.action, 'locked');
  assert.equal(secondTap.nextState.phase, 'revealing');

  // While 'revealing', rapid taps on another option, 50:50, or Walk Away MUST be rejected
  assert.equal(selectOption(secondTap.nextState, 2).action, 'ignored');
  assert.equal(applyFiftyFifty(secondTap.nextState).applied, false);
  assert.equal(walkAwaySafe(secondTap.nextState, 2500).walkedAway, false);

  // Resolve Pos 1 correct -> advance to Pos 2 -> Walk Away keeps Pos 1 altitude
  const resolved1 = resolveAnswerReveal(secondTap.nextState, 3000);
  assert.equal(resolved1.outcome, 'correct');
  const pos2 = advanceToNextPos(resolved1.nextState);
  const pos1Alt = pos2.ladder[0].altitude;

  const walked = walkAwaySafe(pos2, 6000);
  assert.equal(walked.walkedAway, true);
  assert.equal(walked.nextState.endStatus, 'WALK_AWAY');
  assert.equal(walked.nextState.pointsEarned, pos1Alt);

  // Build session_scores payload and verify mandatory Tahap 6A fields
  const payload = buildMillionaireSessionScorePayload(
    walked.nextState,
    {
      id: 'pack-smp-1',
      level: 'SMP',
      kelas: '8',
      phase: 'D',
      subject: 'IPA',
    },
    'ifp',
    6000,
  );

  assert.equal(payload.game_id, MILLIONAIRE_GAME_ID);
  assert.equal(payload.package_id, 'pack-smp-1');
  assert.equal(payload.phase, 'D');
  assert.equal(payload.subject, 'IPA');
  assert.equal(payload.device_class, 'ifp');
  assert.equal(payload.ladder_size, 3);
  assert.equal(payload.reached_level, 1);
  assert.equal(payload.points_earned, pos1Alt);
  assert.equal(payload.end_status, 'WALK_AWAY');
  assert.deepEqual(payload.lifelines_used, []);
  assert.equal(payload.duration, 5);
});
