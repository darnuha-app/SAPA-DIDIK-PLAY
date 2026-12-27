import test from 'node:test';
import assert from 'node:assert/strict';
import type {QuestionItemRecord} from '../../sdk';
import {
  COUNTDOWN_STEP_MS,
  FALLBACK_GRAND_PRIX_QUESTIONS,
  QUIZ_KART_GAME_ID,
  SPRINT_DURATION_MS,
  createDefaultGrandPrixConfig,
} from './constants';
import {
  advanceOnlineSectorIdempotent,
  applyOpponentSectorResult,
  applyRacerReaction,
  buildGrandPrixSessionScorePayload,
  computeGrandPrixResultSummary,
  computeSectorMove,
  computeStarRating,
  createInitialRaceState,
  evaluateNitroTier,
  extractGrandPrixQuestions,
  pruneExpiredReactions,
  steerPlayerLane,
  submitSectorAnswer,
  tickCountdown,
  tickQuestionTimer,
  tickSprintPhase,
  togglePauseRace,
} from './engine';

test('evaluateNitroTier & computeSectorMove enforce Fase A reading-friendly windows, positive Ban Slip, and Combo Streak cap', () => {
  // Standard tempo: <= 3s Super Nitro, <= 7s Turbo, > 7s Melaju
  assert.equal(evaluateNitroTier(true, 2900, 'standard'), 'super_nitro');
  assert.equal(evaluateNitroTier(true, 3100, 'standard'), 'turbo');
  assert.equal(evaluateNitroTier(true, 7000, 'standard'), 'turbo');
  assert.equal(evaluateNitroTier(true, 7200, 'standard'), 'cruise');
  assert.equal(evaluateNitroTier(false, 1200, 'standard'), 'slip');

  // Fase A / Reading Friendly: <= 6s Super Nitro, <= 11s Turbo
  assert.equal(evaluateNitroTier(true, 5800, 'reading_friendly'), 'super_nitro');
  assert.equal(evaluateNitroTier(true, 10500, 'reading_friendly'), 'turbo');
  assert.equal(evaluateNitroTier(true, 12000, 'reading_friendly'), 'cruise');

  // Combo streak scaling: 1st = +0, 2nd = +20m/+25pts, 5th = capped at +60m/+75pts
  const first = computeSectorMove({
    isCorrect: true,
    reactionMs: 2000,
    tempo: 'standard',
    currentStreak: 0,
  });
  assert.equal(first.totalMeters, 200);
  assert.equal(first.totalPoints, 150);
  assert.equal(first.comboBonusMeters, 0);

  const second = computeSectorMove({
    isCorrect: true,
    reactionMs: 2000,
    tempo: 'standard',
    currentStreak: 1,
  });
  assert.equal(second.comboBonusMeters, 20);
  assert.equal(second.comboBonusPoints, 25);
  assert.equal(second.totalMeters, 220);

  const fifth = computeSectorMove({
    isCorrect: true,
    reactionMs: 2000,
    tempo: 'standard',
    currentStreak: 4,
  });
  assert.equal(fifth.comboBonusMeters, 60);
  assert.equal(fifth.comboBonusPoints, 75);
  assert.equal(fifth.totalMeters, 260);

  // Positive pedagogy Ban Slip: still moves +40m, 0 negative score, resets streak
  const slip = computeSectorMove({
    isCorrect: false,
    reactionMs: 5000,
    tempo: 'standard',
    currentStreak: 3,
  });
  assert.equal(slip.nitroTier, 'slip');
  assert.equal(slip.newStreak, 0);
  assert.equal(slip.totalMeters, 40);
  assert.equal(slip.totalPoints, 0);
});

test('extractGrandPrixQuestions skips PG Kompleks multi-select and falls back to 16 built-in questions when empty', () => {
  const emptyRes = extractGrandPrixQuestions([]);
  assert.equal(emptyRes.usedFallbackQuestions, true);
  assert.equal(emptyRes.questions.length, FALLBACK_GRAND_PRIX_QUESTIONS.length);

  const records: QuestionItemRecord[] = [
    {
      id: 'q1',
      packId: 'p1',
      questionType: 'pilihan_ganda',
      order: 1,
      prompt: '2 + 2 = ?',
      payload: {opsi: ['3', '4', '5', '6'], kunci: '4'},
      mediaRefs: [],
      updatedAt: 1,
    },
    {
      id: 'q2-multi',
      packId: 'p1',
      questionType: 'pilihan_ganda',
      order: 2,
      prompt: 'Pilih dua bilangan genap',
      payload: {opsi: ['2', '3', '4', '5'], kunci: '2', kunci_ganda: ['2', '4']},
      mediaRefs: [],
      updatedAt: 1,
    },
    {
      id: 'q3-bool',
      packId: 'p1',
      questionType: 'boolean',
      order: 3,
      prompt: 'Matahari terbit di timur',
      payload: {kunci: 'Benar', label_benar: 'Benar', label_salah: 'Salah'},
      mediaRefs: [],
      updatedAt: 1,
    },
  ];

  const extracted = extractGrandPrixQuestions(records);
  assert.equal(extracted.usedFallbackQuestions, false);
  assert.equal(extracted.skippedMultiSelectCount, 1);
  assert.equal(extracted.questions.length, 2);
  assert.equal(extracted.questions[0].correctValue, '4');
  assert.equal(extracted.questions[1].questionType, 'boolean');
});

test('Countdown -> Question -> Anti-double-submit -> Interactive 3-Lane Sprint -> Finish full cycle', () => {
  const config = {
    ...createDefaultGrandPrixConfig('B'),
    playMode: 'solo' as const,
    sectorCount: 4,
  };
  let state = createInitialRaceState({
    config,
    questions: FALLBACK_GRAND_PRIX_QUESTIONS,
    usedFallbackQuestions: true,
    nowMs: 1000,
  });

  assert.equal(state.phase, 'countdown');
  state = tickCountdown(state, COUNTDOWN_STEP_MS * 4);
  assert.equal(state.phase, 'question');

  // Submit correct fast answer -> enters sprint
  const q0 = state.questions[0];
  const res1 = submitSectorAnswer(state, q0.correctValue, 1800);
  assert.equal(res1.accepted, true);
  assert.equal(res1.outcome?.nitroTier, 'super_nitro');
  assert.equal(res1.nextState.phase, 'sprint');
  assert.equal(res1.nextState.answerLocked, true);
  assert.ok(res1.nextState.sprintEntities.length >= 4);

  // Double-submit MUST be rejected
  const dup = submitSectorAnswer(res1.nextState, q0.correctValue, 1900);
  assert.equal(dup.accepted, false);

  // Steer onto the lane of the first Star Coin and tick sprint
  state = res1.nextState;
  const firstCoin = state.sprintEntities.find((e) => e.kind === 'star_coin');
  assert.ok(firstCoin);
  state = steerPlayerLane(state, firstCoin.lane);
  const midTick = tickSprintPhase(state, Math.round(SPRINT_DURATION_MS * 0.35));
  assert.ok(
    midTick.events.some((ev) => ev.kind === 'star_coin'),
    'Memutar kemudi ke lajur koin harus memungut Koin Bintang',
  );
  assert.equal(midTick.nextState.racers[0].coins >= 1, true);

  // Complete sprint -> advances to sector 1
  const endTick = tickSprintPhase(midTick.nextState, SPRINT_DURATION_MS);
  assert.equal(endTick.sprintFinished, true);
  assert.equal(endTick.nextState.phase, 'question');
  assert.equal(endTick.nextState.currentSectorIndex, 1);

  // Finish remaining 3 sectors
  state = endTick.nextState;
  for (let i = 1; i < 4; i += 1) {
    const q = state.questions[state.currentSectorIndex];
    state = submitSectorAnswer(state, q.correctValue, 2200).nextState;
    state = tickSprintPhase(state, SPRINT_DURATION_MS + 100).nextState;
  }

  assert.equal(state.phase, 'finished');
  const summary = computeGrandPrixResultSummary(state);
  assert.equal(summary.stars, 3);
  assert.equal(summary.accuracyPercent, 100);
  assert.equal(summary.playerRanking.rank, 1);

  const scoreRecord = buildGrandPrixSessionScorePayload({
    state,
    activePack: null,
    completedAtMs: 50000,
  });
  assert.equal(scoreRecord.game_id, QUIZ_KART_GAME_ID);
  assert.equal(scoreRecord.correct_count, 4);
  assert.equal(scoreRecord.winner, 'left');
});

test('Shield absorbs obstacles cleanly, Magnet pulls adjacent coins, and Barrier never causes premature Game Over', () => {
  const config = {
    ...createDefaultGrandPrixConfig('B'),
    playMode: 'solo' as const,
    sectorCount: 4,
  };
  let state = createInitialRaceState({
    config,
    questions: FALLBACK_GRAND_PRIX_QUESTIONS,
  });
  state = tickCountdown(state, COUNTDOWN_STEP_MS * 4);
  const q0 = state.questions[0];
  state = submitSectorAnswer(state, q0.correctValue, 2000).nextState;

  // Give player active Shield & Magnet and place a Barrier + adjacent Star Coin
  state = {
    ...state,
    racers: state.racers.map((r) => ({
      ...r,
      lane: 0,
      shieldActive: true,
      magnetActive: true,
      hearts: 1,
    })),
    sprintEntities: [
      {
        id: 'test-barrier',
        kind: 'barrier',
        category: 'obstacle',
        assetKey: 'obsBarrier',
        lane: 0,
        progressZ: 0.2,
        collectedOrHit: false,
      },
      {
        id: 'test-adjacent-coin',
        kind: 'star_coin',
        category: 'item',
        assetKey: 'itemStarCoin',
        lane: 1,
        progressZ: 0.3,
        collectedOrHit: false,
      },
      {
        id: 'test-barrier-2',
        kind: 'barrier',
        category: 'obstacle',
        assetKey: 'obsBarrier',
        lane: 0,
        progressZ: 0.5,
        collectedOrHit: false,
      },
    ],
  };

  const tick = tickSprintPhase(state, Math.round(SPRINT_DURATION_MS * 0.6));
  const barrier1 = tick.events.find((e) => e.entityId === 'test-barrier');
  const adjCoin = tick.events.find((e) => e.entityId === 'test-adjacent-coin');
  const barrier2 = tick.events.find((e) => e.entityId === 'test-barrier-2');

  assert.equal(barrier1?.absorbedByShield, true);
  assert.equal(adjCoin?.collectedByMagnet, true);
  assert.equal(barrier2?.absorbedByShield, false);
  // Hearts hit 0 after second unshielded barrier, but race stays alive (positive pedagogy!)
  assert.equal(tick.nextState.racers[0].hearts, 0);
  assert.equal(tick.nextState.phase, 'sprint');
});

test('Local Teams (3 teams) balances sector count evenly and rotates turns fairly', () => {
  const config = {
    ...createDefaultGrandPrixConfig('C'),
    playMode: 'local_teams' as const,
    localTeamCount: 3 as const,
    sectorCount: 8,
  };
  let state = createInitialRaceState({
    config,
    questions: FALLBACK_GRAND_PRIX_QUESTIONS,
  });

  // 8 rounded up to multiple of 3 = 9 sectors (3 turns per team)
  assert.equal(state.totalSectors, 9);
  assert.equal(state.racers.length, 3);
  state = tickCountdown(state, COUNTDOWN_STEP_MS * 4);

  const actedTeams: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    actedTeams.push(state.activeTeamIndex);
    const q = state.questions[state.currentSectorIndex];
    state = submitSectorAnswer(state, q.correctValue, 2500).nextState;
    state = tickSprintPhase(state, SPRINT_DURATION_MS + 50).nextState;
  }
  assert.deepEqual(actedTeams, [0, 1, 2]);
});

test('Online Match: Pause disabled, idempotent advanceRound ignores duplicates, Photo-Finish tie-breaker picks faster reaction, & Reactions expire', () => {
  const config = {
    ...createDefaultGrandPrixConfig('D'),
    playMode: 'online_match' as const,
    sectorCount: 4,
  };
  let state = createInitialRaceState({
    config,
    questions: FALLBACK_GRAND_PRIX_QUESTIONS,
    onlineParticipants: [
      {id: 'me', name: 'Budi', isLocalPlayer: true, opponentKind: 'self'},
      {id: 'rival', name: 'Siti', isLocalPlayer: false, opponentKind: 'human'},
    ],
  });

  state = tickCountdown(state, COUNTDOWN_STEP_MS * 4);
  assert.equal(state.phase, 'question');

  // Pause MUST be ignored during online_match
  assert.equal(togglePauseRace(state, true).phase, 'question');

  // Local submits -> waits for opponent
  const q0 = state.questions[0];
  state = submitSectorAnswer(state, q0.correctValue, 1500, {
    waitForOnlineOpponent: true,
  }).nextState;
  assert.equal(state.phase, 'waiting_opponent');

  // Opponent answers slightly slower (same Super Nitro distance +200m, slower reaction 2500ms)
  state = applyOpponentSectorResult(state, 'rival', true, 2500);

  // Idempotent advanceRound: first call transitions to sprint; duplicate call on round 0 is ignored
  state = advanceOnlineSectorIdempotent(state, 0);
  assert.equal(state.phase, 'sprint');
  const halfTick = tickSprintPhase({...state, sprintEntities: []}, 1000).nextState;
  const dupAdvance = advanceOnlineSectorIdempotent(halfTick, 0);
  assert.equal(dupAdvance.sprintRemainingMs, halfTick.sprintRemainingMs);

  // Snap distances equal (200m vs 200m) and verify Photo-Finish tie-breaker awards #1 to faster avg reaction ('me')
  const finished = tickSprintPhase(halfTick, SPRINT_DURATION_MS).nextState;
  const summary = computeGrandPrixResultSummary(finished);
  assert.equal(summary.isPhotoFinish, true);
  assert.equal(summary.rankings[0].racer.id, 'me');

  // Reaction bubble lifecycle
  const withRx = applyRacerReaction(finished, 'me', 'semangat', 10000);
  assert.equal(withRx.racers[0].activeReaction?.reactionId, 'semangat');
  const pruned = pruneExpiredReactions(withRx, 15000);
  assert.equal(pruned.racers[0].activeReaction, null);
});

test('Question timer timeout triggers Ban Slip gracefully and star thresholds match 80% / 50% / <50%', () => {
  const config = {
    ...createDefaultGrandPrixConfig('B'),
    playMode: 'solo' as const,
    tempo: 'standard' as const,
    sectorCount: 4,
  };
  let state = createInitialRaceState({
    config,
    questions: FALLBACK_GRAND_PRIX_QUESTIONS,
  });
  state = tickCountdown(state, COUNTDOWN_STEP_MS * 4);

  const timeoutTick = tickQuestionTimer(state, state.sectorTimeLimitMs + 100);
  assert.equal(timeoutTick.timedOut, true);
  assert.equal(timeoutTick.nextState.lastOutcome?.isTimeout, true);
  assert.equal(timeoutTick.nextState.lastOutcome?.nitroTier, 'slip');
  assert.equal(timeoutTick.nextState.lastOutcome?.deltaMeters, 40);

  assert.equal(computeStarRating(80), 3);
  assert.equal(computeStarRating(79), 2);
  assert.equal(computeStarRating(50), 2);
  assert.equal(computeStarRating(49), 1);
  assert.equal(computeStarRating(0), 1);
});
