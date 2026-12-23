import assert from 'node:assert/strict';
import test from 'node:test';
import type {QuestionItemRecord, QuestionPackRecord} from '../../sdk';
import {
  CITY_OBJECT_CATALOG,
  WORLD_CENTER,
  type WorldCityObject,
} from './cityObjects';
import {
  HOLE_TIERS,
  SWALLOW_DURATION_MS,
  advanceAfterHoleQuestion,
  buildHoleSessionScorePayload,
  buildWavePlan,
  canHoleSwallowObject,
  computeHoleMetricsFromMass,
  computeHoleResultSummary,
  createHoleGameState,
  evaluateHoleQuestionAnswer,
  extractHoleQuestions,
  stepHoleSimulationInPlace,
  type HoleQuestion,
} from './engine';

function makeSampleRecords(): QuestionItemRecord[] {
  const now = Date.now();
  return [
    {
      id: 'q_pg_1',
      packId: 'pack_1',
      questionType: 'pilihan_ganda',
      order: 1,
      prompt: 'Berapakah 7 + 8?',
      payload: {
        opsi: ['13', '14', '15', '16'],
        kunci: '15',
      },
      mediaRefs: [],
      updatedAt: now,
    },
    {
      id: 'q_bool_1',
      packId: 'pack_1',
      questionType: 'boolean',
      order: 2,
      prompt: 'Matahari terbit dari arah timur.',
      payload: {
        kunci: 'Benar',
        label_benar: 'Benar',
        label_salah: 'Salah',
      },
      mediaRefs: [],
      updatedAt: now,
    },
    {
      id: 'q_group_1',
      packId: 'pack_1',
      questionType: 'group',
      order: 3,
      prompt: 'Kelompokkan benda berikut!',
      payload: {
        kategori: ['Padat', 'Cair'],
        item_kategori: [
          {teks: 'Batu', kategori: 'Padat'},
          {teks: 'Air', kategori: 'Cair'},
        ],
      },
      mediaRefs: [],
      updatedAt: now,
    },
  ];
}

function makeSimpleQuestions(count: number): HoleQuestion[] {
  return Array.from({length: count}, (_, i) => ({
    id: `hq_${i + 1}`,
    sourceType: 'pilihan_ganda',
    prompt: `Pertanyaan ke-${i + 1}`,
    options: [
      {id: 'opt_0', label: 'A', text: 'Jawaban Benar'},
      {id: 'opt_1', label: 'B', text: 'Jawaban Pengecoh'},
    ],
    isMultiSelect: false,
    correctOptionIds: ['opt_0'],
    pembahasan: 'Penjelasan singkat untuk belajar.',
  }));
}

test('extractHoleQuestions adapts pilihan_ganda, boolean, and group records cleanly', () => {
  const adapted = extractHoleQuestions(makeSampleRecords());
  assert.equal(adapted.length, 4); // 1 PG + 1 Boolean + 2 Group entries
  assert.equal(adapted[0].sourceType, 'pilihan_ganda');
  assert.deepEqual(adapted[0].correctOptionIds, ['opt_2']);
  assert.equal(adapted[1].sourceType, 'boolean');
  assert.deepEqual(adapted[1].correctOptionIds, ['bool_true']);
  assert.equal(adapted[2].sourceType, 'group');
  assert.deepEqual(adapted[2].correctOptionIds, ['grp_0']);
  assert.equal(adapted[3].sourceType, 'group');
  assert.deepEqual(adapted[3].correctOptionIds, ['grp_1']);
});

test('buildWavePlan splits questions into 3–5 balanced waves (1–3 per wave)', () => {
  assert.equal(buildWavePlan(4).length, 3);
  assert.equal(buildWavePlan(8).length, 4);
  assert.equal(buildWavePlan(12).length, 5);
  const plan12 = buildWavePlan(12);
  const totalInPlan = plan12.reduce((sum, w) => sum + w.questionIndices.length, 0);
  assert.equal(totalInPlan, 12);
  assert.ok(plan12.every((w) => w.questionIndices.length >= 1 && w.questionIndices.length <= 3));
});

test('4-Tier Eat & Grow progression evolves smoothly with exact Dynamic Camera Zoom targets', () => {
  const t1 = computeHoleMetricsFromMass(0);
  const t2 = computeHoleMetricsFromMass(HOLE_TIERS[1].minMass);
  const t3 = computeHoleMetricsFromMass(HOLE_TIERS[2].minMass);
  const t4 = computeHoleMetricsFromMass(HOLE_TIERS[3].minMass);

  assert.equal(t1.tier, 1);
  assert.equal(t1.sizeMeters, 22);
  assert.equal(t1.targetZoom, 1.55);

  assert.equal(t2.tier, 2);
  assert.equal(t2.sizeMeters, 42);
  assert.equal(t2.targetZoom, 1.2);

  assert.equal(t3.tier, 3);
  assert.equal(t3.sizeMeters, 75);
  assert.equal(t3.targetZoom, 0.9);

  assert.equal(t4.tier, 4);
  assert.equal(t4.sizeMeters, 120);
  assert.equal(t4.targetZoom, 0.65);

  assert.ok(t1.radiusPx < t2.radiusPx && t2.radiusPx < t3.radiusPx && t3.radiusPx < t4.radiusPx);
});

test('Hole size & mass persist continuously across waves (NEVER reset to 0) and wrong answers still grant 10s action time', () => {
  const questions = makeSimpleQuestions(4);
  let state = createHoleGameState({questions, startInLobby: false});

  // Wave 1 has 2 questions: answer 1st wrong then retry correct, 2nd correct first try
  const wrongRes = evaluateHoleQuestionAnswer(state, ['opt_1']);
  assert.equal(wrongRes.outcome.isCorrect, false);
  assert.equal(wrongRes.outcome.actionTimeAddedSec, 10);
  assert.equal(wrongRes.nextState.questionPoints, 0); // zero negative penalty!
  state = wrongRes.nextState;

  const retryRes = evaluateHoleQuestionAnswer(state, ['opt_0']);
  assert.equal(retryRes.outcome.isCorrect, true);
  assert.equal(retryRes.outcome.isFirstTry, false);
  assert.equal(retryRes.outcome.pointsAwarded, 80);
  state = advanceAfterHoleQuestion(retryRes.nextState);
  assert.equal(state.phase, 'question');

  const q2Res = evaluateHoleQuestionAnswer(state, ['opt_0']);
  assert.equal(q2Res.outcome.isCorrect, true);
  assert.equal(q2Res.outcome.isFirstTry, true);
  assert.equal(q2Res.outcome.pointsAwarded, 150);
  assert.equal(q2Res.outcome.magnetAddedSec, 5);
  state = advanceAfterHoleQuestion(q2Res.nextState);

  assert.equal(state.phase, 'action');
  assert.equal(state.actionRemainingSec, 14);
  const massAfterWave1Start = state.hole.mass;
  assert.ok(massAfterWave1Start > 0);

  // Fast-forward Wave 1 action timer to end -> transitions to Wave 2 question phase
  for (let i = 0; i < 320 && state.phase === 'action'; i++) {
    stepHoleSimulationInPlace(state, 0.05, {moveX: 0, moveY: 0});
  }
  assert.equal(state.phase, 'question');
  assert.equal(state.currentWaveIndex, 1);
  // CRITICAL: hole mass & radius NEVER reset between waves!
  assert.ok(state.hole.mass >= massAfterWave1Start);
  assert.ok(state.hole.sizeMeters >= 22);
});

test('Swallow capture queues 260ms spiral animation, increases score/mass, and slides cleanly around larger-tier objects without penalty', () => {
  const questions = makeSimpleQuestions(3);
  let state = createHoleGameState({questions, startInLobby: false});
  const ans = evaluateHoleQuestionAnswer(state, ['opt_0']);
  state = advanceAfterHoleQuestion(ans.nextState);
  assert.equal(state.phase, 'action');

  const coinSpec = CITY_OBJECT_CATALOG.coin;
  const skyscraperSpec = CITY_OBJECT_CATALOG.skyscraper;
  const testCoin: WorldCityObject = {
    id: 'test_coin',
    kind: 'coin',
    tier: 1,
    x: state.hole.x + 12,
    y: state.hole.y,
    rotation: 0,
    radiusPx: coinSpec.radiusPx,
    mass: coinSpec.mass,
    score: coinSpec.score,
    variant: 0,
  };
  const testSkyscraper: WorldCityObject = {
    id: 'test_sky',
    kind: 'skyscraper',
    tier: 4,
    x: state.hole.x - (state.hole.radiusPx + skyscraperSpec.radiusPx * 0.72),
    y: state.hole.y,
    rotation: 0,
    radiusPx: skyscraperSpec.radiusPx,
    mass: skyscraperSpec.mass,
    score: skyscraperSpec.score,
    variant: 0,
  };
  state.worldObjects = [testCoin, testSkyscraper];
  const scoreBefore = state.swallowedObjectScore;

  assert.equal(canHoleSwallowObject(state.hole, testCoin), true);
  assert.equal(canHoleSwallowObject(state.hole, testSkyscraper), false);

  const ev = stepHoleSimulationInPlace(state, 0.016, {moveX: -1, moveY: 0.4});
  assert.equal(ev.swallowedCount, 1);
  assert.equal(ev.swallowedScore, coinSpec.score);
  assert.equal(state.swallowedObjectScore, scoreBefore + coinSpec.score);
  assert.equal(state.swallowing.length, 1);
  assert.equal(state.swallowing[0].durationMs, SWALLOW_DURATION_MS);

  // Larger skyscraper caused sliding separation with ZERO score penalty
  assert.equal(ev.bumpedLargeObject, true);
  assert.equal(state.swallowedObjectScore, scoreBefore + coinSpec.score);
  const distToSky = Math.hypot(
    state.hole.x - testSkyscraper.x,
    state.hole.y - testSkyscraper.y,
  );
  assert.ok(distToSky >= state.hole.radiusPx + skyscraperSpec.radiusPx * 0.8 - 1);

  // Advance > 260ms so swallowing animation completes and cleans up
  for (let i = 0; i < 8; i++) {
    stepHoleSimulationInPlace(state, 0.04, {moveX: 0, moveY: 0});
  }
  assert.equal(state.swallowing.length, 0);
});

test('Tap-to-Glide waypoint glides smoothly to target and stops cleanly on arrival', () => {
  const questions = makeSimpleQuestions(3);
  let state = createHoleGameState({questions, startInLobby: false});
  state = advanceAfterHoleQuestion(evaluateHoleQuestionAnswer(state, ['opt_0']).nextState);
  state.worldObjects = []; // empty road for pure kinematics test

  const target = {x: WORLD_CENTER + 140, y: WORLD_CENTER + 60};
  stepHoleSimulationInPlace(state, 0.02, {
    moveX: 0,
    moveY: 0,
    newWaypoint: target,
  });
  assert.ok(state.hole.waypoint !== null);

  for (let i = 0; i < 45; i++) {
    stepHoleSimulationInPlace(state, 0.03, {moveX: 0, moveY: 0});
  }

  const remainingDist = Math.hypot(state.hole.x - target.x, state.hole.y - target.y);
  assert.ok(remainingDist < 20, `Expected arrival near target, remaining=${remainingDist}`);
  assert.equal(state.hole.waypoint, null);
});

test('Score formula, star thresholds (3/2/1 stars), and saveSessionScore payload follow Game 19 spec', () => {
  const questions = makeSimpleQuestions(4);
  const state = createHoleGameState({questions, startInLobby: false});

  // High accuracy (4/4) + Tier 3 achieved -> 3 stars
  state.correctFirstTry = 4;
  state.questionPoints = 600;
  state.comboBonus = 150;
  state.swallowedObjectScore = 450;
  state.objectsSwallowed = 18;
  state.maxTierReached = 3;
  state.hole.sizeMeters = 80;

  const highSummary = computeHoleResultSummary(state);
  assert.equal(highSummary.totalScore, 600 + 150 + 450 + 80 * 5);
  assert.equal(highSummary.stars, 3);

  // Mid accuracy (2/4 = 0.5) + Tier 2/3 -> 0.35 + 0.20 = 0.55 -> 2 stars
  state.correctFirstTry = 2;
  state.maxTierReached = 2;
  assert.equal(computeHoleResultSummary(state).stars, 2);

  // Low accuracy (0/4) + Tier 1/3 -> 0.10 -> 1 appreciation star minimum
  state.correctFirstTry = 0;
  state.maxTierReached = 1;
  assert.equal(computeHoleResultSummary(state).stars, 1);

  const mockPack: QuestionPackRecord = {
    id: 'pack_demo',
    title: 'Paket Uji',
    level: 'SD',
    phase: 'B',
    kelas: 'Kelas 4',
    subject: 'Matematika',
    schemaVersion: 2,
    source: 'bundled',
    supportedTypes: ['pilihan_ganda'],
    itemCount: 4,
    createdAt: 1000,
    updatedAt: 1000,
  };
  const payload = buildHoleSessionScorePayload({
    state,
    pack: mockPack,
    deviceClass: 'desktop',
    nowMs: state.startedAtMs + 65_000,
  });
  assert.equal(payload.game_id, 'hole_absorb_quiz');
  assert.equal(payload.objects_swallowed, 18);
  assert.equal(payload.final_hole_size, 80);
  assert.equal(payload.duration, 65);
});

test('Tahap 2 Mud Puddles trigger harmless 1.0s slow with zero score penalty', () => {
  const questions = makeSimpleQuestions(3);
  let state = createHoleGameState({
    questions,
    config: {enableMudPuddles: true, mapTheme: 'safari_beach'},
    startInLobby: false,
  });
  assert.ok(state.mudPuddles.length >= 6);
  state = advanceAfterHoleQuestion(evaluateHoleQuestionAnswer(state, ['opt_0']).nextState);

  // Place player directly onto first mud puddle
  const puddle = state.mudPuddles[0];
  state.hole.x = puddle.x;
  state.hole.y = puddle.y;
  const scoreBefore = state.swallowedObjectScore;

  const ev = stepHoleSimulationInPlace(state, 0.03, {moveX: 1, moveY: 0});
  assert.equal(ev.hitMudPuddle, true);
  assert.ok(state.hole.mudSlowRemainingSec > 0.9 && state.hole.mudSlowRemainingSec <= 1.0);
  assert.equal(state.swallowedObjectScore, scoreBefore); // Zero penalty!
});

test('Tahap 2 vs_bot Rival hunts objects autonomously and bounces politely off player (zero player-eating!)', () => {
  const questions = makeSimpleQuestions(4);
  let state = createHoleGameState({
    questions,
    config: {playMode: 'vs_bot', botDifficulty: 'medium', mapTheme: 'cyber_neon', holeSkin: 'galaxy_rainbow'},
    startInLobby: false,
  });
  assert.ok(state.bot !== null);

  state = advanceAfterHoleQuestion(evaluateHoleQuestionAnswer(state, ['opt_0']).nextState);
  state = advanceAfterHoleQuestion(evaluateHoleQuestionAnswer(state, ['opt_0']).nextState);
  assert.equal(state.phase, 'action');

  // Make Bot much bigger (Tier 3) and overlap directly with Player (Tier 1) -> MUST bounce politely, NEVER eat player!
  state.bot!.hole.mass = 90;
  state.bot!.hole.tier = 3;
  state.bot!.hole.radiusPx = 72;
  state.bot!.hole.x = state.hole.x + 20;
  state.bot!.hole.y = state.hole.y;
  const playerScoreBefore = state.swallowedObjectScore;

  const ev = stepHoleSimulationInPlace(state, 0.03, {moveX: 0, moveY: 0});
  assert.equal(ev.bumpedBotHole, true);
  assert.equal(state.swallowedObjectScore, playerScoreBefore); // Zero penalty!
  const sep = Math.hypot(
    state.hole.x - state.bot!.hole.x,
    state.hole.y - state.bot!.hole.y,
  );
  assert.ok(sep >= state.hole.radiusPx + state.bot!.hole.radiusPx);
});

test('Tahap 2 local_teams (3 teams) rotates active team per wave and attributes points accurately', () => {
  const questions = makeSimpleQuestions(6);
  let state = createHoleGameState({
    questions,
    config: {
      playMode: 'local_teams',
      teamCount: 3,
      teamNames: ['Garuda', 'Rajawali', 'Elang'],
    },
    startInLobby: false,
  });
  assert.equal(state.teams.length, 3);
  assert.equal(state.teams[0].name, 'Garuda');
  assert.equal(state.activeTeamIndex, 0);

  // Wave 1 answered by Garuda -> credits Garuda
  const wave1Count = state.waves[0].questionIndices.length;
  for (let i = 0; i < wave1Count; i++) {
    state = advanceAfterHoleQuestion(evaluateHoleQuestionAnswer(state, ['opt_0']).nextState);
  }
  assert.equal(state.phase, 'action');
  assert.ok(state.teams[0].questionPoints >= 150);
  assert.equal(state.teams[1].questionPoints, 0);

  // Fast-forward Wave 1 to end -> rotates automatically to Team 1 (Rajawali)!
  for (let i = 0; i < 20 && state.phase === 'action'; i++) {
    stepHoleSimulationInPlace(state, 1.0, {moveX: 0, moveY: 0});
  }
  assert.equal(state.phase, 'question');
  assert.equal(state.activeTeamIndex, 1);
  assert.equal(state.teams[1].name, 'Rajawali');
});

test('Tahap 3 Auto-DPR monitor keeps 2.0 at 60fps and downscales to 1.5 when < 40fps', async () => {
  const {createFpsMonitorState, stepFpsMonitor} = await import('./engine');
  const mon = createFpsMonitorState();
  assert.equal(mon.dprCap, 2.0);
  assert.equal(mon.particleScale, 1.0);

  // 24 frames at 60fps (16.6ms) -> stays 2.0
  for (let i = 0; i < 24; i++) {
    const res = stepFpsMonitor(mon, 1 / 60);
    assert.equal(res.dprChanged, false);
  }
  assert.equal(mon.dprCap, 2.0);

  // Outlier pause spike ignored cleanly
  const spike = stepFpsMonitor(mon, 1.5);
  assert.equal(spike.dprChanged, false);

  // 24 frames at ~35fps (28.5ms) -> downscales cleanly to 1.5 DPR & 0.75 particleScale
  let triggered = false;
  for (let i = 0; i < 24; i++) {
    const res = stepFpsMonitor(mon, 1 / 35);
    if (res.dprChanged) triggered = true;
  }
  assert.equal(triggered, true);
  assert.equal(mon.dprCap, 1.5);
  assert.equal(mon.particleScale, 0.75);
});


