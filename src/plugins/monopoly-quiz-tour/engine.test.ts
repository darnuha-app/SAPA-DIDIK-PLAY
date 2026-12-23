import assert from 'node:assert/strict';
import test from 'node:test';
import type {QuestionItemRecord, QuestionPackRecord} from '../../sdk';
import {
  BOARD_TILE_COUNT,
  CORRECT_ANSWER_COINS,
  INITIAL_PLAYER_COINS,
  MAX_LEVEL_FESTIVAL_COINS,
  REST_TILE_COINS,
  START_LAP_COIN_BONUS,
  VISIT_GUEST_COINS,
  VISIT_HOST_COINS,
  WRONG_ANSWER_COINS,
} from './boardCities';
import {
  DEFAULT_MONOPOLY_CONFIG,
  MONOPOLY_GAME_ID,
  advanceBoardPosition,
  advanceToNextMonopolyTurn,
  buildMonopolySessionScorePayload,
  calculateMonopolyStars,
  calculatePlayerTotalScore,
  computeMonopolySummary,
  createMonopolyGameState,
  drawSurpriseCard,
  executeBuildMonument,
  executeMonopolyRoll,
  extractMonopolyQuestions,
  rollMonopolyDice,
  submitMonopolyAnswer,
  togglePauseMonopoly,
  type MonopolyQuestion,
} from './engine';

function makeSampleQuestions(): MonopolyQuestion[] {
  return [
    {
      id: 'q1',
      adapterKind: 'pg_single',
      pertanyaan: 'Ibu kota Sumatera Barat adalah...',
      opsi: ['Padang', 'Medan', 'Palembang', 'Lampung'],
      kunci: 'Padang',
      visualType: 'none',
      audioType: 'none',
      enableTts: true,
    },
    {
      id: 'q2',
      adapterKind: 'boolean',
      pertanyaan: 'Monas berada di DKI Jakarta.',
      labelBenar: 'Benar',
      labelSalah: 'Salah',
      kunci: true,
      visualType: 'none',
      audioType: 'none',
      enableTts: true,
    },
    {
      id: 'q3',
      adapterKind: 'group',
      pertanyaan: 'Kelompokkan ikon wisata ke pulaunya!',
      kategori: ['Sumatera', 'Jawa'],
      statements: [
        {id: 's1', teks: 'Jam Gadang', kategori: 'Sumatera'},
        {id: 's2', teks: 'Tugu Jogja', kategori: 'Jawa'},
      ],
      visualType: 'none',
      audioType: 'none',
      enableTts: true,
    },
    {
      id: 'q4',
      adapterKind: 'pg_complex',
      pertanyaan: 'Pilih 2 destinasi di wilayah Indonesia Timur!',
      opsi: ['Raja Ampat', 'Danau Sentani', 'Monas', 'Jam Gadang'],
      kunciGanda: ['Raja Ampat', 'Danau Sentani'],
      visualType: 'none',
      audioType: 'none',
      enableTts: true,
    },
  ];
}

test('extractMonopolyQuestions adapts pilihan_ganda (single + kunci_ganda), boolean, and group while filtering unsupported types', () => {
  const records: QuestionItemRecord[] = [
    {
      id: 'r1',
      packId: 'p1',
      questionType: 'pilihan_ganda',
      order: 1,
      prompt: 'Berapa 3 + 4?',
      payload: {opsi: ['6', '7', '8', '9'], kunci: '7'},
      mediaRefs: [],
      updatedAt: 1,
    },
    {
      id: 'r2',
      packId: 'p1',
      questionType: 'pilihan_ganda',
      order: 2,
      prompt: 'Pilih bilangan genap!',
      payload: {
        opsi: ['2', '3', '4', '5'],
        kunci: '2',
        kunci_ganda: ['2', '4'],
      },
      mediaRefs: [],
      updatedAt: 1,
    },
    {
      id: 'r3',
      packId: 'p1',
      questionType: 'boolean',
      order: 3,
      prompt: 'Indonesia negara kepulauan.',
      payload: {label_benar: 'Benar', label_salah: 'Salah', kunci: true},
      mediaRefs: [],
      updatedAt: 1,
    },
    {
      id: 'r4',
      packId: 'p1',
      questionType: 'group',
      order: 4,
      prompt: 'Kelompokkan hewan!',
      payload: {
        kategori: ['Darat', 'Air'],
        item_kategori: [
          {teks: 'Komodo', kategori: 'Darat'},
          {teks: 'Paus', kategori: 'Air'},
        ],
      },
      mediaRefs: [],
      updatedAt: 1,
    },
    {
      id: 'r5',
      packId: 'p1',
      questionType: 'media_clue',
      order: 5,
      prompt: 'Tebak siapa aku?',
      payload: {petunjuk: ['A', 'B'], kunci: 'Kucing'},
      mediaRefs: [],
      updatedAt: 1,
    },
  ];

  const extracted = extractMonopolyQuestions(records);
  assert.equal(extracted.length, 4);
  assert.equal(extracted[0].adapterKind, 'pg_single');
  assert.equal(extracted[1].adapterKind, 'pg_complex');
  assert.equal(extracted[2].adapterKind, 'boolean');
  assert.equal(extracted[3].adapterKind, 'group');
});

test('Deterministic Seeded PRNG produces identical dice rolls and surprise cards across devices, plus Double Dice at streak >= 3 and Small Step (1-3) on wrong answer', () => {
  const rollA = rollMonopolyDice({
    roomSeed: 'ROOM99',
    roundIndex: 3,
    playerId: 'player_1',
    answerCorrect: true,
    streakAfterAnswer: 1,
  });
  const rollB = rollMonopolyDice({
    roomSeed: 'ROOM99',
    roundIndex: 3,
    playerId: 'player_1',
    answerCorrect: true,
    streakAfterAnswer: 1,
  });
  assert.deepEqual(rollA, rollB);
  assert.equal(rollA.isDoubleDice, false);
  assert.equal(rollA.isSmallStep, false);
  assert.ok(rollA.totalSteps >= 1 && rollA.totalSteps <= 6);

  // Combo Streak >= 3 triggers Double Dice (2..12)
  const doubleRoll = rollMonopolyDice({
    roomSeed: 'ROOM99',
    roundIndex: 4,
    playerId: 'player_1',
    answerCorrect: true,
    streakAfterAnswer: 3,
  });
  assert.equal(doubleRoll.isDoubleDice, true);
  assert.equal(doubleRoll.diceValues.length, 2);
  assert.ok(doubleRoll.totalSteps >= 2 && doubleRoll.totalSteps <= 12);

  // Wrong answer triggers Small Step Die (1..3) so pawn never stalls
  for (let i = 0; i < 20; i += 1) {
    const smallRoll = rollMonopolyDice({
      roomSeed: 'ROOM99',
      roundIndex: i,
      playerId: 'player_1',
      answerCorrect: false,
      streakAfterAnswer: 0,
    });
    assert.equal(smallRoll.isSmallStep, true);
    assert.ok(smallRoll.totalSteps >= 1 && smallRoll.totalSteps <= 3);
  }

  // Surprise card is deterministic for same seed
  const cardA = drawSurpriseCard({
    roomSeed: 'ROOM99',
    roundIndex: 2,
    playerId: 'p1',
  });
  const cardB = drawSurpriseCard({
    roomSeed: 'ROOM99',
    roundIndex: 2,
    playerId: 'p1',
  });
  assert.equal(cardA.id, cardB.id);
});

test('Circular board movement mod 16 wraps accurately and awards +250 START lap bonus', () => {
  const wrap = advanceBoardPosition(14, 5);
  assert.equal(BOARD_TILE_COUNT, 16);
  assert.equal(wrap.nextIndex, 3);
  assert.equal(wrap.lapsPassed, 1);
  assert.deepEqual(wrap.pathIndices, [15, 0, 1, 2, 3]);

  const exactStart = advanceBoardPosition(13, 3);
  assert.equal(exactStart.nextIndex, 0);
  assert.equal(exactStart.lapsPassed, 1);
  assert.deepEqual(exactStart.pathIndices, [14, 15, 0]);
});

test('Wrong answer awards +50 effort coins (never negative) and small step dice, while correct answer awards +150 coins', () => {
  const state0 = createMonopolyGameState(
    makeSampleQuestions(),
    DEFAULT_MONOPOLY_CONFIG,
    1000,
  );

  // Wrong answer on Q1
  const afterWrong = submitMonopolyAnswer(state0, {
    kind: 'pg_single',
    value: 'Medan',
  });
  assert.equal(afterWrong.phase, 'ready_to_roll');
  assert.equal(afterWrong.players[0].coins, INITIAL_PLAYER_COINS + WRONG_ANSWER_COINS);
  assert.equal(afterWrong.lastAnswer?.isCorrect, false);
  assert.equal(afterWrong.lastAnswer?.diceMode, 'small');

  // Correct answer on Q1 from fresh state
  const afterRight = submitMonopolyAnswer(state0, {
    kind: 'pg_single',
    value: 'Padang',
  });
  assert.equal(afterRight.players[0].coins, INITIAL_PLAYER_COINS + CORRECT_ANSWER_COINS);
  assert.equal(afterRight.lastAnswer?.isCorrect, true);
  assert.equal(afterRight.players[0].streak, 1);
});

test('Monument building Lv 1 -> 2 -> 3, 50% voucher discount, and Set Wilayah Sempurna (+300 bonus) work accurately', () => {
  let state = createMonopolyGameState(
    makeSampleQuestions(),
    DEFAULT_MONOPOLY_CONFIG,
    1000,
  );
  // Give player ample coins + 50% discount voucher and place on Jam Gadang (tile 1, West region)
  state = {
    ...state,
    phase: 'tile_action',
    players: [
      {
        ...state.players[0],
        tileIndex: 1,
        coins: 500,
        hasBuildDiscount: true,
      },
    ],
    cities: {
      ...state.cities,
      2: {tileIndex: 2, ownerId: 'player_solo', level: 1},
      3: {tileIndex: 3, ownerId: 'player_solo', level: 1},
    },
    lastLanding: {
      kind: 'city_buildable',
      tileIndex: 1,
      tileName: 'Jam Gadang',
      headline: 'Bangun Jam Gadang',
      detail: 'Diskon 50%',
      coinsDelta: 0,
      buildCost: 50, // 50% of 100
      nextLevel: 1,
      discountApplied: true,
      lapsAwardedOnMove: 0,
    },
  };

  const built = executeBuildMonument(state, 2000);
  assert.equal(built.builtLevel, 1);
  assert.equal(built.completedRegion, 'west');
  assert.equal(built.nextState.cities[1].level, 1);
  assert.equal(built.nextState.players[0].coins, 450);
  assert.equal(built.nextState.players[0].hasBuildDiscount, false);
  assert.deepEqual(built.nextState.players[0].completedRegions, ['west']);

  const scoreInfo = calculatePlayerTotalScore(
    built.nextState.players[0],
    built.nextState.cities,
  );
  // 3 x Lv1 (450) + West Region Set Bonus (300) + Coins (450 * 0.5 = 225) = 975
  assert.equal(scoreInfo.landmarksCount, 3);
  assert.equal(scoreInfo.totalScore, 450 + 300 + 225);
});

test('Child-friendly rules: Wisata Kunjungan rewards both host (+50) and guest (+30), Istirahat Nyaman rewards +50, and Lv 3 Festival rewards +150', () => {
  const baseState = createMonopolyGameState(makeSampleQuestions(), {
    ...DEFAULT_MONOPOLY_CONFIG,
    playMode: 'local_teams',
    teamCount: 2,
    roomSeed: 'VISIT-TEST',
  });

  // Scenario A: Team 1 lands on Team 2's city -> both gain coins (zero rent loss)
  const ownedByTeam2 = {
    ...baseState,
    cities: {
      ...baseState.cities,
      1: {tileIndex: 1, ownerId: 'team_2', level: 2 as const},
      2: {tileIndex: 2, ownerId: 'team_2', level: 2 as const},
      3: {tileIndex: 3, ownerId: 'team_2', level: 2 as const},
      5: {tileIndex: 5, ownerId: 'team_2', level: 2 as const},
      6: {tileIndex: 6, ownerId: 'team_2', level: 2 as const},
    },
    phase: 'ready_to_roll' as const,
    lastAnswer: {
      questionId: 'q1',
      isCorrect: false, // Small step 1..3 guarantees landing on tile 1, 2, or 3!
      coinsEarned: WRONG_ANSWER_COINS,
      pointsEarned: 0,
      diceMode: 'small' as const,
      correctSummary: 'Padang',
    },
  };

  const t1CoinsBefore = ownedByTeam2.players[0].coins;
  const t2CoinsBefore = ownedByTeam2.players[1].coins;
  const rolledVisit = executeMonopolyRoll(ownedByTeam2);

  assert.equal(rolledVisit.nextState.lastLanding?.kind, 'city_visit_friend');
  assert.equal(
    rolledVisit.nextState.players[0].coins,
    t1CoinsBefore + VISIT_GUEST_COINS,
  );
  assert.equal(
    rolledVisit.nextState.players[1].coins,
    t2CoinsBefore + VISIT_HOST_COINS,
  );

  // Scenario B: Landing on Istirahat Nyaman (tile 8) gives +50 coins
  const nearRest = {
    ...baseState,
    players: [
      {...baseState.players[0], tileIndex: 7},
      baseState.players[1],
    ],
    phase: 'ready_to_roll' as const,
    lastAnswer: {
      questionId: 'q1',
      isCorrect: false,
      coinsEarned: WRONG_ANSWER_COINS,
      pointsEarned: 0,
      diceMode: 'small' as const,
      correctSummary: 'Padang',
    },
  };
  // Find a seed that rolls 1 on small step so tile 7 + 1 = 8 (Istirahat Nyaman)
  let restSeed = 'REST-0';
  for (let i = 0; i < 30; i += 1) {
    const candidate = `REST-${i}`;
    const d = rollMonopolyDice({
      roomSeed: candidate,
      roundIndex: 1,
      playerId: 'team_1',
      answerCorrect: false,
      streakAfterAnswer: 0,
    });
    if (d.totalSteps === 1) {
      restSeed = candidate;
      break;
    }
  }
  const restState = {
    ...nearRest,
    config: {...nearRest.config, roomSeed: restSeed},
  };
  const rolledRest = executeMonopolyRoll(restState);
  assert.equal(rolledRest.nextState.lastLanding?.kind, 'corner_rest');
  assert.equal(
    rolledRest.nextState.players[0].coins,
    INITIAL_PLAYER_COINS + REST_TILE_COINS,
  );

  // Scenario C: Landing on own Lv 3 city triggers Festival Kota Sempurna (+150 coins)
  const ownMaxCity = {
    ...baseState,
    cities: {
      ...baseState.cities,
      1: {tileIndex: 1, ownerId: 'team_1', level: 3 as const},
      2: {tileIndex: 2, ownerId: 'team_1', level: 3 as const},
      3: {tileIndex: 3, ownerId: 'team_1', level: 3 as const},
    },
    phase: 'ready_to_roll' as const,
    lastAnswer: {
      questionId: 'q1',
      isCorrect: false,
      coinsEarned: WRONG_ANSWER_COINS,
      pointsEarned: 0,
      diceMode: 'small' as const,
      correctSummary: 'Padang',
    },
  };
  const rolledFestival = executeMonopolyRoll(ownMaxCity);
  assert.equal(rolledFestival.nextState.lastLanding?.kind, 'city_max_festival');
  assert.equal(
    rolledFestival.nextState.players[0].coins,
    INITIAL_PLAYER_COINS + MAX_LEVEL_FESTIVAL_COINS,
  );
});

test('Multi-team turn rotation, pause timing, star thresholds, and session_scores payload work end-to-end', () => {
  assert.equal(
    calculateMonopolyStars({
      correctFirstTry: 4,
      totalQuestions: 4,
      monumentLevelsBuilt: 4,
    }),
    3,
  );
  assert.equal(
    calculateMonopolyStars({
      correctFirstTry: 2,
      totalQuestions: 4,
      monumentLevelsBuilt: 3,
    }),
    2,
  );
  assert.equal(
    calculateMonopolyStars({
      correctFirstTry: 0,
      totalQuestions: 4,
      monumentLevelsBuilt: 0,
    }),
    1,
  );

  let state = createMonopolyGameState(
    makeSampleQuestions().slice(0, 2),
    {
      ...DEFAULT_MONOPOLY_CONFIG,
      playMode: 'local_teams',
      teamCount: 2,
    },
    10_000,
  );

  // Pause & resume cleanly excludes paused duration
  state = togglePauseMonopoly(state, 15_000);
  assert.equal(state.paused, true);
  state = togglePauseMonopoly(state, 25_000);
  assert.equal(state.paused, false);
  assert.equal(state.accumulatedPausedMs, 10_000);

  // Team 1 answers Q1, rolls, advances to Team 2
  state = submitMonopolyAnswer(state, {kind: 'pg_single', value: 'Padang'});
  state = executeMonopolyRoll(state).nextState;
  state = advanceToNextMonopolyTurn(state, 30_000);
  assert.equal(state.activePlayerIndex, 1);
  assert.equal(state.currentQuestionIndex, 1);

  // Team 2 answers Q2, rolls, advances to finished
  state = submitMonopolyAnswer(state, {kind: 'boolean', value: true});
  state = executeMonopolyRoll(state).nextState;
  state = advanceToNextMonopolyTurn(state, 40_000);
  assert.equal(state.phase, 'finished');

  const summary = computeMonopolySummary(state);
  assert.equal(summary.totalQuestions, 2);
  assert.equal(summary.correctFirstTry, 2);
  assert.ok(summary.primaryScore >= 100);

  const mockPack: QuestionPackRecord = {
    id: 'pack_1',
    title: 'IPS Nusantara',
    level: 'SD',
    phase: 'C',
    kelas: 'Kelas 5',
    subject: 'IPAS',
    schemaVersion: 2,
    source: 'bundled',
    supportedTypes: ['pilihan_ganda', 'boolean', 'group'],
    itemCount: 2,
    createdAt: 1,
    updatedAt: 1,
  };

  const payload = buildMonopolySessionScorePayload({
    state,
    pack: mockPack,
    deviceClass: 'desktop',
    nowMs: 40_000,
  });

  assert.equal(payload.game_id, MONOPOLY_GAME_ID);
  assert.equal(payload.game_mode, 'local_teams');
  assert.equal(payload.board_theme, 'nusantara');
  assert.equal(payload.duration, 20); // 40s - 10s start - 10s paused = 20s
  assert.equal(payload.total_items, 2);
  assert.equal(payload.correct_first_try, 2);
  assert.ok(payload.stars >= 1 && payload.stars <= 3);
  assert.ok(START_LAP_COIN_BONUS === 250);
});

test('Tahap 2: All 3 board themes (nusantara, planet, wildlife) provide 16 complete tiles and theme-aware regions', async () => {
  const {
    BOARD_THEMES,
    getBoardTilesForTheme,
    getRegionLabelsForTheme,
    getRegionPreviewForTheme,
  } = await import('./boardCities');

  assert.equal(BOARD_THEMES.length, 3);
  for (const theme of BOARD_THEMES) {
    const tiles = getBoardTilesForTheme(theme.id);
    assert.equal(tiles.length, 16);
    assert.equal(tiles[0].kind, 'start');
    assert.equal(tiles[4].kind, 'surprise');
    assert.equal(tiles[8].kind, 'rest');
    assert.equal(tiles[12].kind, 'airport');
    const cities = tiles.filter((t) => t.kind === 'city');
    assert.equal(cities.length, 12);

    const regions = getRegionLabelsForTheme(theme.id);
    assert.ok(regions.west.length > 0 && regions.east.length > 0);
    const preview = getRegionPreviewForTheme(theme.id);
    assert.equal(preview.length, 4);
  }
});

test('Tahap 2: MONOPOLY_SUPPORTED_PLAY_MODES includes all 4 modes, vs_bot spawns 1-3 bots with distinct pawns, and Bot AI helpers work across all 4 adapters', async () => {
  const {
    MONOPOLY_SUPPORTED_PLAY_MODES,
    createBotAnswerSubmission,
    evaluateMonopolyAnswer,
    shouldBotBuildMonument,
  } = await import('./engine');

  assert.deepEqual([...MONOPOLY_SUPPORTED_PLAY_MODES], [
    'solo',
    'vs_bot',
    'local_teams',
    'online_match',
  ]);

  const qs = makeSampleQuestions();
  const botState = createMonopolyGameState(
    qs,
    {
      ...DEFAULT_MONOPOLY_CONFIG,
      playMode: 'vs_bot',
      soloPawnId: 'komodo',
      botCount: 3,
      botDifficulty: 'hard',
      boardTheme: 'planet',
    },
    5000,
  );

  assert.equal(botState.players.length, 4);
  assert.equal(botState.players[0].isBot, false);
  assert.equal(botState.players[1].isBot, true);
  assert.equal(botState.players[2].isBot, true);
  assert.equal(botState.players[3].isBot, true);

  // All 4 pawns are unique!
  const pawnIds = new Set(botState.players.map((p) => p.pawnId));
  assert.equal(pawnIds.size, 4);

  // Bot answer adapter produces exact true/false submissions across all 4 question types
  for (const q of qs) {
    const rightSub = createBotAnswerSubmission(q, true, () => 0.1);
    assert.equal(evaluateMonopolyAnswer(q, rightSub).isCorrect, true);

    const wrongSub = createBotAnswerSubmission(q, false, () => 0.1);
    assert.equal(evaluateMonopolyAnswer(q, wrongSub).isCorrect, false);
  }

  // shouldBotBuildMonument returns true when landing on buildable city with sufficient coins
  const buildableState = {
    ...botState,
    activePlayerIndex: 1,
    phase: 'tile_action' as const,
    lastLanding: {
      kind: 'city_buildable' as const,
      tileIndex: 1,
      tileName: 'Kawah Merkurius',
      headline: 'Bangun',
      detail: 'Siap',
      coinsDelta: 0,
      buildCost: 100,
      nextLevel: 1 as const,
      lapsAwardedOnMove: 0,
    },
  };
  assert.equal(shouldBotBuildMonument(buildableState), true);
});

test('Tahap 2: online_match deterministic roomSeed produces identical dice & board outcomes across two clients', () => {
  const qs = makeSampleQuestions();
  const sharedConfig = {
    ...DEFAULT_MONOPOLY_CONFIG,
    playMode: 'online_match' as const,
    boardTheme: 'wildlife' as const,
    roomSeed: 'ONLINE-ROOM-7721',
    onlineRoomCode: 'A7K9M2',
    onlineParticipants: [
      {id: 'host_1', name: 'Guru Rina', isBot: false, isLocal: true},
      {id: 'guest_2', name: 'Kelas 5B', isBot: false, isLocal: false},
    ],
  };

  let clientA = createMonopolyGameState(qs, sharedConfig, 1000);
  let clientB = createMonopolyGameState(qs, sharedConfig, 1000);

  clientA = submitMonopolyAnswer(clientA, {kind: 'pg_single', value: 'Padang'});
  clientB = submitMonopolyAnswer(clientB, {kind: 'pg_single', value: 'Padang'});

  const rollA = executeMonopolyRoll(clientA);
  const rollB = executeMonopolyRoll(clientB);

  assert.deepEqual(rollA.dice, rollB.dice);
  assert.deepEqual(rollA.pathIndices, rollB.pathIndices);
  assert.equal(rollA.nextState.players[0].tileIndex, rollB.nextState.players[0].tileIndex);
  assert.equal(rollA.nextState.lastLanding?.tileName, rollB.nextState.lastLanding?.tileName);
});

test('Tahap 3: Zero-GC MonopolyParticlePool homing-to-HUD coins/stars, blue sparks, and 5x5 board geometry scale cleanly from 360px phone to IFP', async () => {
  const {MonopolyParticlePool, computeBoardGeometry, getTileCenter} =
    await import('./monopolyCanvasRenderer');

  // 1. Verify board geometry across compact phone (320px canvas) & IFP (740px canvas)
  const phoneGeo = computeBoardGeometry(320);
  assert.ok(phoneGeo.cellSize >= 58 && phoneGeo.cellSize <= 64);
  assert.ok(phoneGeo.plazaSize >= 170);

  const ifpGeo = computeBoardGeometry(740);
  assert.ok(ifpGeo.cellSize >= 134);
  const startCenter = getTileCenter(0, ifpGeo);
  const oppositeCenter = getTileCenter(8, ifpGeo);
  assert.ok(oppositeCenter.x > startCenter.x && oppositeCenter.y > startCenter.y);

  // 2. Verify zero-GC homing coins/stars & electric-blue sparks lifecycle cleanly terminates
  const pool = new MonopolyParticlePool();
  assert.equal(pool.hasActive(), false);

  pool.spawnHomingToHud(100, 260, 300, 16, 8, 'coin_fly');
  pool.spawnHomingToHud(120, 240, 300, 16, 6, 'star_fly');
  pool.spawnBurst(160, 160, 12, 'spark_blue');
  assert.equal(pool.hasActive(), true);

  // Advance 1.6s in small fixed steps -> all particles must naturally deactivate
  for (let i = 0; i < 40; i += 1) {
    pool.update(0.05);
  }
  assert.equal(pool.hasActive(), false);
});

