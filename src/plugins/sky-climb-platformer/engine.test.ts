import assert from 'node:assert/strict';
import test from 'node:test';
import type {QuestionPackRecord} from '../../sdk';
import {
  COYOTE_TIME_SEC,
  DEFAULT_SKY_CONFIG,
  JUMP_BUFFER_SEC,
  MAX_GENERATED_EDGE_DX,
  MAX_GENERATED_STEP_DY,
  STAMINA_JUMP_COST,
  STAMINA_LOW_THRESHOLD,
  STAMINA_MAX,
  UNITS_PER_METER,
  acknowledgeTeamHandover,
  applySkyBotQuestionOutcome,
  buildSkySessionScorePayload,
  computeSkyResultSummary,
  createSkyClimbState,
  deriveNumericSeedFromString,
  evaluateSkyQuestionAnswer,
  generateClimbPlatforms,
  resumeClimbAfterQuestion,
  stepSkySimulationInPlace,
  verifyReachabilityInvariant,
  type SkyClimbInput,
  type SkyQuestion,
} from './engine';

const SAMPLE_QUESTIONS: SkyQuestion[] = [
  {
    id: 'q1',
    sourceType: 'pilihan_ganda',
    prompt: 'Hasil dari 6 x 7 adalah ...',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: '6 dikali 7 sama dengan 42.',
    options: ['36', '42', '48', '54'],
    correctOptions: ['42'],
    isMultiSelect: false,
    categories: [],
    groupEntries: [],
    pairEntries: [],
    sequenceSteps: [],
  },
  {
    id: 'q2',
    sourceType: 'boolean',
    prompt: 'Matahari terbit dari arah timur.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: 'Bumi berotasi dari barat ke timur sehingga matahari tampak terbit di timur.',
    options: ['Benar', 'Salah'],
    correctOptions: ['Benar'],
    isMultiSelect: false,
    categories: [],
    groupEntries: [],
    pairEntries: [],
    sequenceSteps: [],
  },
  {
    id: 'q3',
    sourceType: 'group',
    prompt: 'Kelompokkan bilangan berikut:',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: '2 & 4 genap; 3 & 5 ganjil.',
    options: [],
    correctOptions: [],
    isMultiSelect: false,
    categories: ['Genap', 'Ganjil'],
    groupEntries: [
      {teks: '2', kategori: 'Genap'},
      {teks: '3', kategori: 'Ganjil'},
    ],
    pairEntries: [],
    sequenceSteps: [],
  },
  {
    id: 'q4',
    sourceType: 'pair',
    prompt: 'Pasangkan provinsi dan ibu kotanya:',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: 'Jawa Barat beribu kota di Bandung, Jawa Timur di Surabaya.',
    options: [],
    correctOptions: [],
    isMultiSelect: false,
    categories: [],
    groupEntries: [],
    pairEntries: [
      {kiri: 'Jawa Barat', kanan: 'Bandung'},
      {kiri: 'Jawa Timur', kanan: 'Surabaya'},
    ],
    sequenceSteps: [],
  },
  {
    id: 'q5',
    sourceType: 'sequence',
    prompt: 'Urutkan bilangan dari terkecil ke terbesar:',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    pembahasan: 'Urutan menanjak: 10 -> 20 -> 30.',
    options: [],
    correctOptions: [],
    isMultiSelect: false,
    categories: [],
    groupEntries: [],
    pairEntries: [],
    sequenceSteps: ['10', '20', '30'],
  },
];

const IDLE_INPUT: SkyClimbInput = {
  moveX: 0,
  jumpHeld: false,
  jumpJustPressed: false,
  jumpJustReleased: false,
  jetpackJustPressed: false,
};

test('Reachability Invariant holds across 100 random seeds for full 5-summit (1.250m) climbs', () => {
  for (let i = 1; i <= 100; i += 1) {
    const {platforms, targetAltitudeM} = generateClimbPlatforms({
      seed: 10_000 + i * 7919,
      summitCount: 5,
    });
    assert.equal(targetAltitudeM, 1250);

    const check = verifyReachabilityInvariant(platforms);
    assert.equal(
      check.ok,
      true,
      `Seed ${i} failed reachability: stepDy=${check.worstStepDy}, edgeDx=${check.worstEdgeDx}`,
    );
    assert.ok(check.worstStepDy <= MAX_GENERATED_STEP_DY + 0.01);
    assert.ok(check.worstEdgeDx <= MAX_GENERATED_EDGE_DX + 0.01);

    const checkpoints = platforms
      .filter((p) => p.isCheckpoint)
      .map((p) => Math.round(-p.y / UNITS_PER_METER));
    assert.deepEqual(checkpoints, [250, 500, 750, 1000, 1250]);
  }
});

test('Coyote Time (110ms) and Jump Buffer (120ms) allow reliable manual jumps', () => {
  const state = createSkyClimbState({
    questions: SAMPLE_QUESTIONS,
    config: {...DEFAULT_SKY_CONFIG, controlStyle: 'manual'},
    startInLobby: false,
  });

  // Simulate walking off edge: grounded=false, coyoteTimerSec=COYOTE_TIME_SEC
  state.player.grounded = false;
  state.player.groundedPlatformId = null;
  state.player.coyoteTimerSec = COYOTE_TIME_SEC * 0.7;

  const evCoyote = stepSkySimulationInPlace(
    state,
    {...IDLE_INPUT, jumpJustPressed: true, jumpHeld: true},
    0.016,
  );
  assert.equal(evCoyote.jumped, true);
  assert.ok(state.player.vy < -600);

  // Jump Buffer test: press jump 60ms before touching a platform
  state.player.coyoteTimerSec = 0;
  state.player.doubleJumpAvailable = false;
  state.player.vy = 200;
  state.player.y = -15; // just above platform at y=0
  stepSkySimulationInPlace(
    state,
    {...IDLE_INPUT, jumpJustPressed: true, jumpHeld: true},
    0.016,
  );
  assert.ok(state.player.jumpBufferTimerSec <= JUMP_BUFFER_SEC);

  // Advance until landing on start platform (y=0) -> next step executes buffered jump
  let jumpedFromBuffer = false;
  for (let frame = 0; frame < 15; frame += 1) {
    const ev = stepSkySimulationInPlace(state, {...IDLE_INPUT, jumpHeld: true}, 0.016);
    if (ev.jumped) {
      jumpedFromBuffer = true;
      break;
    }
  }
  assert.equal(jumpedFromBuffer, true);
});

test('Stamina Land-Safe trigger NEVER interrupts player mid-air and triggers only after landing', () => {
  const state = createSkyClimbState({
    questions: SAMPLE_QUESTIONS,
    config: {...DEFAULT_SKY_CONFIG, controlStyle: 'manual'},
    startInLobby: false,
  });

  // Set low stamina near threshold and jump mid-air
  state.player.stamina = STAMINA_LOW_THRESHOLD + STAMINA_JUMP_COST;
  const evJump = stepSkySimulationInPlace(
    state,
    {...IDLE_INPUT, jumpJustPressed: true, jumpHeld: true},
    0.016,
  );
  assert.equal(evJump.jumped, true);
  assert.equal(state.player.pendingStaminaQuiz, true);
  assert.equal(
    state.phase,
    'climbing',
    'Must NOT interrupt mid-air when stamina crosses threshold',
  );

  // Keep falling mid-air for 8 frames — still climbing!
  for (let i = 0; i < 8; i += 1) {
    stepSkySimulationInPlace(state, IDLE_INPUT, 0.016);
  }
  assert.equal(state.phase, 'climbing');

  // Once landed safely back on platform y=0, phase transitions to 'question'
  for (let i = 0; i < 90; i += 1) {
    const ev = stepSkySimulationInPlace(state, IDLE_INPUT, 0.016);
    if (ev.enteredQuestion) break;
  }
  assert.equal(state.phase, 'question');
  assert.notEqual(state.activeQuestionIndex, null);
});

test('All 5 question types evaluate accurately and Cyclic Mastery Deck prevents star inflation', () => {
  // Mini 2-question pack played across multiple cycles
  const miniPack = [SAMPLE_QUESTIONS[0], SAMPLE_QUESTIONS[3]];
  let state = createSkyClimbState({
    questions: miniPack,
    config: {...DEFAULT_SKY_CONFIG, expeditionScope: 'kilat_2'},
    startInLobby: false,
  });

  // Trigger 1st question with drained stamina (10%): wrong first, then retry right -> firstSeen must stay false
  state.phase = 'question';
  state.activeQuestionIndex = 0; // q1 (42)
  state.player.stamina = 10;
  const wrongRes = evaluateSkyQuestionAnswer(state, {
    kind: 'choice',
    selectedTexts: ['36'],
  });
  state = wrongRes.nextState;
  assert.equal(wrongRes.outcome.isCorrect, false);
  assert.equal(state.firstSeenOutcomes.q1, false);
  assert.equal(state.player.stamina, 85);

  const retryRes = evaluateSkyQuestionAnswer(state, {
    kind: 'choice',
    selectedTexts: ['42'],
  });
  state = resumeClimbAfterQuestion(retryRes.nextState);
  assert.equal(retryRes.outcome.isCorrect, true);
  assert.equal(retryRes.outcome.isFirstTry, false);
  assert.equal(
    state.firstSeenOutcomes.q1,
    false,
    'Retried answer must NOT overwrite first-seen failure',
  );

  // Trigger 2nd question: pair type answered correctly on 1st try -> Jetpack awarded!
  state.phase = 'question';
  state.activeQuestionIndex = 1; // q4 (pair)
  const pairRes = evaluateSkyQuestionAnswer(state, {
    kind: 'pair',
    pairs: {'Jawa Barat': 'Bandung', 'Jawa Timur': 'Surabaya'},
  });
  state = resumeClimbAfterQuestion(pairRes.nextState);
  assert.equal(pairRes.outcome.isCorrect, true);
  assert.equal(pairRes.outcome.jetpackAwarded, true);
  assert.equal(state.player.jetpackCharges, 1);

  // Simulate cycling q1 again (3rd question answered overall, only 2 unique questions!)
  state.phase = 'question';
  state.activeQuestionIndex = 0;
  const cycleRes = evaluateSkyQuestionAnswer(state, {
    kind: 'choice',
    selectedTexts: ['42'],
  });
  state = resumeClimbAfterQuestion(cycleRes.nextState);

  const summary = computeSkyResultSummary(state);
  assert.equal(summary.totalUniqueQuestions, 2);
  assert.equal(
    summary.uniqueFirstTryCorrect,
    1,
    'uniqueFirstTryCorrect must never exceed totalUniqueQuestions even across cycles',
  );
  assert.equal(state.questionsCycled, 3);

  // Verify group & sequence evaluation helpers directly
  const allState = createSkyClimbState({
    questions: SAMPLE_QUESTIONS,
    config: DEFAULT_SKY_CONFIG,
    startInLobby: false,
  });
  allState.phase = 'question';
  allState.activeQuestionIndex = 2; // group
  const groupRes = evaluateSkyQuestionAnswer(allState, {
    kind: 'group',
    assignments: {'2': 'Genap', '3': 'Ganjil'},
  });
  assert.equal(groupRes.outcome.isCorrect, true);

  allState.activeQuestionIndex = 4; // sequence
  const seqRes = evaluateSkyQuestionAnswer(allState, {
    kind: 'sequence',
    order: ['10', '20', '30'],
  });
  assert.equal(seqRes.outcome.isCorrect, true);

  assert.equal(STAMINA_MAX, 100);
});

test('Geyser Angin (updraft_geyser) lifts climbing player upward smoothly without spending stamina', () => {
  const state = createSkyClimbState({
    questions: SAMPLE_QUESTIONS,
    config: {...DEFAULT_SKY_CONFIG, controlStyle: 'manual'},
    startInLobby: false,
  });

  state.platforms.push({
    id: 'test-geyser',
    x: 450,
    y: -140,
    baseX: 450,
    width: 116,
    height: 30,
    kind: 'updraft_geyser',
    moveAmp: 0,
    moveSpeed: 0,
    phaseOffset: 0,
    dipOffset: 0,
    dipVelocity: 0,
    isCheckpoint: false,
    checkpointSummitIndex: 0,
    biomeIndex: 0,
    hasWaterfall: false,
    visited: false,
  });

  state.player.x = 450;
  state.player.y = -180;
  state.player.vy = 120; // falling into updraft column
  state.player.grounded = false;
  state.player.groundedPlatformId = null;
  state.player.doubleJumpAvailable = false;
  const startStamina = state.player.stamina;

  let lifted = false;
  for (let i = 0; i < 18; i += 1) {
    const ev = stepSkySimulationInPlace(state, IDLE_INPUT, 0.016);
    if (ev.inUpdraft) lifted = true;
  }

  assert.equal(lifted, true);
  assert.ok(state.player.vy < -200, 'Updraft should accelerate player upward');
  assert.equal(state.player.doubleJumpAvailable, true);
  assert.equal(state.player.stamina, startStamina);
});

test('Online deterministic string seed generates identical islands for Host and Guest', () => {
  const roomSeed = 'sky_climb_platformer:XK9P4B:2026';
  const hostNumSeed = deriveNumericSeedFromString(roomSeed);
  const guestNumSeed = deriveNumericSeedFromString(roomSeed);
  assert.equal(hostNumSeed, guestNumSeed);

  const hostState = createSkyClimbState({
    questions: SAMPLE_QUESTIONS,
    config: {
      ...DEFAULT_SKY_CONFIG,
      playMode: 'online_match',
      expeditionScope: 'penuh_5',
      onlineSeedString: roomSeed,
    },
    startInLobby: false,
  });
  const guestState = createSkyClimbState({
    questions: SAMPLE_QUESTIONS,
    config: {
      ...DEFAULT_SKY_CONFIG,
      playMode: 'online_match',
      expeditionScope: 'penuh_5',
      onlineSeedString: roomSeed,
    },
    startInLobby: false,
  });

  assert.equal(hostState.platforms.length, guestState.platforms.length);
  assert.deepEqual(
    hostState.platforms.slice(0, 10).map((p) => [p.id, Math.round(p.x), Math.round(p.y), p.kind]),
    guestState.platforms.slice(0, 10).map((p) => [p.id, Math.round(p.x), Math.round(p.y), p.kind]),
  );
});

test('vs_bot advances rival climber & local_teams rotates relay teams cleanly after summit checkpoints', () => {
  // vs_bot progression
  let botState = createSkyClimbState({
    questions: SAMPLE_QUESTIONS,
    config: {...DEFAULT_SKY_CONFIG, playMode: 'vs_bot', botDifficulty: 'hard'},
    startInLobby: false,
  });
  assert.ok(botState.rival);
  for (let i = 0; i < 60; i += 1) {
    stepSkySimulationInPlace(botState, IDLE_INPUT, 0.03);
  }
  assert.ok(botState.rival!.altitudeM > 10, 'Bot rival should climb continuously');
  botState = applySkyBotQuestionOutcome(botState, true, 1200);
  assert.equal(botState.rival!.correctCount, 1);

  // local_teams relay handover
  let teamState = createSkyClimbState({
    questions: SAMPLE_QUESTIONS,
    config: {
      ...DEFAULT_SKY_CONFIG,
      playMode: 'local_teams',
      expeditionScope: 'penuh_5',
      teamCount: 3,
    },
    startInLobby: false,
  });
  assert.equal(teamState.relayTeams.length, 3);
  assert.equal(teamState.activeTeamIndex, 0);

  teamState.phase = 'question';
  teamState.activeQuestionIndex = 0;
  teamState.pendingQuestionFromCheckpoint = true;
  teamState.unlockedSummitIndex = 1;
  teamState = evaluateSkyQuestionAnswer(teamState, {
    kind: 'choice',
    selectedTexts: ['42'],
  }).nextState;
  teamState = resumeClimbAfterQuestion(teamState);

  assert.equal(teamState.pendingTeamHandover, true);
  assert.equal(teamState.activeTeamIndex, 1, 'Active team should advance to Regu 2');
  assert.ok(teamState.relayTeams[0].score >= 300);

  teamState = acknowledgeTeamHandover(teamState);
  assert.equal(teamState.pendingTeamHandover, false);

  const mockPack: QuestionPackRecord = {
    id: 'pack-1',
    title: 'Uji Langit',
    level: 'SD',
    phase: 'C',
    subject: 'Matematika',
    supportedTypes: ['pilihan_ganda'],
    itemCount: 5,
    source: 'bundled',
    visibility: 'official',
    createdAt: 1,
    updatedAt: 1,
    schemaVersion: 2,
  };
  const payload = buildSkySessionScorePayload({
    state: teamState,
    pack: mockPack,
    deviceClass: 'ifp_4k',
    screenOrientation: 'landscape',
  });
  assert.equal(payload.game_mode, 'local_teams');
  assert.equal(payload.team_size, 3);
});

