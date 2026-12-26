import assert from 'node:assert/strict';
import test from 'node:test';
import {createKingdomDefenseAudio} from './audio';
import {
  INITIAL_CASTLE_HP,
  INITIAL_MANA,
  INITIAL_METEOR_CHARGE,
  QUIZ_REWARD_MANA_CORRECT,
  QUIZ_REWARD_MANA_WRONG,
  QUIZ_REWARD_METEOR_CORRECT,
  QUIZ_WAVE_COOLDOWN_SEC,
} from './constants';
import {
  addPauseReason,
  applyQuizAnswerResult,
  buildTower,
  canCastMeteor,
  canOpenQuiz,
  castMeteorShower,
  computeKingdomDefenseScore,
  computeVictoryStars,
  createInitialGameState,
  isGamePaused,
  markQuizSessionClosed,
  removePauseReason,
  sellTower,
  startNewMatch,
  startNextWave,
  stepGameSimulation,
  toggleGameSpeed,
  upgradeTower,
} from './engine';
import {SHARED_PATH_LOOKUP} from './maps';

test('Benteng Penjaga Engine: nilai awal ekonomi, peta, dan durasi gelombang sesuai spesifikasi V2.2', () => {
  const fast = startNewMatch('emerald', 'fast', 1000);
  const standard = startNewMatch('desert', 'standard', 1000);
  const challenge = startNewMatch('snow', 'challenge', 1000);

  assert.equal(fast.phase, 'prep');
  assert.equal(fast.mana, INITIAL_MANA);
  assert.equal(fast.hp, INITIAL_CASTLE_HP);
  assert.equal(fast.meteorCharge, INITIAL_METEOR_CHARGE);
  assert.equal(fast.totalWaves, 5);
  assert.equal(standard.totalWaves, 8);
  assert.equal(challenge.totalWaves, 10);
});

test('Benteng Penjaga Engine: bangun, upgrade Lv1->Lv3, dan jual menara mengembalikan 70% total investasi Mana', () => {
  let state = startNewMatch('emerald', 'standard', 1000);
  // Give enough mana to test full upgrade path for Arrow (50 + 75 + 110 = 235)
  state = {...state, mana: 300};

  const built = buildTower(state, 'pad-1', 'arrow');
  assert.equal(built.ok, true);
  assert.equal(built.state.mana, 250);
  assert.equal(built.state.towers.length, 1);
  assert.equal(built.state.towers[0].level, 1);
  assert.equal(built.state.towers[0].totalInvestedMana, 50);

  // Duplicate build on same pad must fail
  const dup = buildTower(built.state, 'pad-1', 'ice');
  assert.equal(dup.ok, false);

  const up2 = upgradeTower(built.state, 'pad-1');
  assert.equal(up2.ok, true);
  assert.equal(up2.state.mana, 175);
  assert.equal(up2.state.towers[0].level, 2);
  assert.equal(up2.state.towers[0].totalInvestedMana, 125);

  const up3 = upgradeTower(up2.state, 'pad-1');
  assert.equal(up3.ok, true);
  assert.equal(up3.state.mana, 65);
  assert.equal(up3.state.towers[0].level, 3);
  assert.equal(up3.state.towers[0].totalInvestedMana, 235);

  // Cannot upgrade beyond Lv 3
  const up4 = upgradeTower(up3.state, 'pad-1');
  assert.equal(up4.ok, false);

  // Sell refunds 70% of 235 = 164.5 -> 165 Mana
  const sold = sellTower(up3.state, 'pad-1');
  assert.equal(sold.ok, true);
  assert.equal(sold.state.towers.length, 0);
  assert.equal(sold.state.mana, 65 + Math.round(235 * 0.7));
});

test('Benteng Penjaga Engine: kuis benar +60 Mana & +25% Meteor, kuis salah +10 Mana tanpa penalti HP, cooldown hanya saat wave aktif', () => {
  let state = startNewMatch('emerald', 'standard', 1000);
  assert.equal(canOpenQuiz(state), true);

  const right = applyQuizAnswerResult(state, 1, true);
  assert.equal(right.state.mana, INITIAL_MANA + QUIZ_REWARD_MANA_CORRECT);
  assert.equal(
    right.state.meteorCharge,
    INITIAL_METEOR_CHARGE + QUIZ_REWARD_METEOR_CORRECT,
  );
  assert.equal(right.state.hp, INITIAL_CASTLE_HP);
  assert.equal(right.feedback.isCorrect, true);

  const wrong = applyQuizAnswerResult(right.state, 0, false);
  assert.equal(wrong.state.mana, right.state.mana + QUIZ_REWARD_MANA_WRONG);
  assert.equal(wrong.state.hp, INITIAL_CASTLE_HP);
  assert.equal(wrong.feedback.isCorrect, false);

  // Closing quiz during prep keeps cooldown = 0
  const closedPrep = markQuizSessionClosed(addPauseReason(wrong.state, 'quiz'));
  assert.equal(closedPrep.quizCooldownSec, 0);
  assert.equal(canOpenQuiz(closedPrep), true);

  // Closing quiz during active wave triggers 20s cooldown
  const waveStarted = startNextWave(closedPrep).state;
  const closedWave = markQuizSessionClosed(addPauseReason(waveStarted, 'quiz'));
  assert.equal(closedWave.quizCooldownSec, QUIZ_WAVE_COOLDOWN_SEC);
  assert.equal(canOpenQuiz(closedWave), false);
});

test('Benteng Penjaga Engine: auto-pause membekukan simulasi total dan regenerasi Mana pasif +2 setiap 3 detik saat wave', () => {
  let state = startNewMatch('emerald', 'fast', 1000);
  state = startNextWave(state).state;

  // Pause via quiz -> ticking does nothing
  const paused = addPauseReason(state, 'quiz');
  assert.equal(isGamePaused(paused), true);
  const pausedTick = stepGameSimulation(paused, 0.05, 1050);
  assert.equal(pausedTick.state.waveElapsedSec, 0);
  assert.equal(pausedTick.state.mana, state.mana);

  // Unpause & simulate 3.05 seconds in 0.05s steps -> passive mana +2 triggers
  let active = removePauseReason(paused, 'quiz');
  const manaBefore = active.mana;
  for (let i = 0; i < 61; i++) {
    active = stepGameSimulation(active, 0.05, 1100 + i * 50).state;
  }
  assert.ok(active.mana >= manaBefore + 2, 'Passive mana harus bertambah +2 setelah 3 detik');
  assert.ok(active.enemies.length > 0, 'Musuh gelombang 1 harus mulai muncul');
});

test('Benteng Penjaga Engine: Menara Es memperlambat 40%, Menara Petir menyambar rantai, dan Hujan Meteor melibas musuh aktif', () => {
  let state = startNewMatch('emerald', 'fast', 1000);
  state = {...state, mana: 500, meteorCharge: 100};

  // Build Ice on pad-1 (292,114) and Lightning on pad-2 (382,282)
  state = buildTower(state, 'pad-1', 'ice').state;
  state = buildTower(state, 'pad-2', 'lightning').state;
  state = startNextWave(state).state;

  // Advance simulation until enemies reach tower range and take slow / lightning chain
  let sawSlow = false;
  let sawLightningArc = false;
  for (let i = 0; i < 160; i++) {
    const step = stepGameSimulation(state, 0.05, 2000 + i * 50);
    state = step.state;
    if (state.enemies.some((e) => e.slowRemainingSec > 0 && e.slowPercent === 0.4)) {
      sawSlow = true;
    }
    if (state.lightningArcs.length > 0) {
      sawLightningArc = true;
    }
    if (sawSlow && sawLightningArc && state.enemies.length >= 2) break;
  }

  assert.equal(sawSlow, true, 'Menara Kristal Es harus menerapkan slow 40%');
  assert.equal(sawLightningArc, true, 'Menara Petir harus memunculkan efek sambaran rantai');

  // Cast Meteor Shower at 100% charge with active enemies
  state = {...state, meteorCharge: 100};
  assert.equal(canCastMeteor(state), true);
  const meteorRes = castMeteorShower(state);
  assert.equal(meteorRes.ok, true);
  assert.equal(meteorRes.state.meteorCharge, 0);
  assert.ok(meteorRes.state.meteorStrikes.length > 0);

  // Step 1.2s so meteors impact and trigger screen shake
  let afterMeteor = meteorRes.state;
  let sawMeteorImpact = false;
  for (let i = 0; i < 24; i++) {
    const step = stepGameSimulation(afterMeteor, 0.05, 9000 + i * 50);
    afterMeteor = step.state;
    if (step.cues.includes('meteor_impact')) sawMeteorImpact = true;
  }
  assert.equal(sawMeteorImpact, true, 'Hujan Meteor harus meledak dan mengenai musuh');
});

test('Benteng Penjaga Engine: transisi gelombang bersih menuju Victory pada wave terakhir & Defeat saat HP 0', () => {
  // 1) Test clean victory when last wave finishes (spawnQueue empty & enemies empty)
  let winState = startNewMatch('emerald', 'fast', 1000);
  winState = {
    ...winState,
    phase: 'wave',
    currentWave: winState.totalWaves,
    spawnQueue: [],
    enemies: [],
    hp: 18,
  };
  const winStep = stepGameSimulation(winState, 0.05, 5000);
  assert.equal(winStep.state.phase, 'victory');
  assert.ok(winStep.cues.includes('victory'));
  assert.equal(computeVictoryStars(winStep.state), 3);
  assert.ok(computeKingdomDefenseScore(winStep.state) > 500);

  // 2) Test defeat when Golem reaches end of S-curve with low castle HP
  let loseState = startNewMatch('emerald', 'fast', 1000);
  loseState = {
    ...loseState,
    phase: 'wave',
    currentWave: 1,
    hp: 3,
    spawnQueue: [],
    enemies: [
      {
        id: 'en-boss-test',
        type: 'golem',
        hp: 300,
        maxHp: 300,
        baseSpeed: 60,
        distanceTraveled: SHARED_PATH_LOOKUP.totalLength - 1,
        x: 1120,
        y: 250,
        dirX: 1,
        dirY: 0,
        slowRemainingSec: 0,
        slowPercent: 0,
        hitFlashSec: 0,
        animTime: 0,
        castleDamage: 5,
        manaReward: 42,
        meteorChargeReward: 14,
      },
    ],
  };

  const loseStep = stepGameSimulation(loseState, 0.05, 6000);
  assert.equal(loseStep.state.phase, 'defeat');
  assert.equal(loseStep.state.hp, 0);
  assert.ok(loseStep.cues.includes('defeat'));
  assert.equal(computeVictoryStars(loseStep.state), 0);
});

test('Benteng Penjaga Engine & Audio: speed toggle 1x/2x dan Web Audio engine aman di lingkungan non-browser', () => {
  const init = createInitialGameState();
  const fast = toggleGameSpeed(init);
  assert.equal(fast.speed, 2);
  assert.equal(toggleGameSpeed(fast).speed, 1);

  const audio = createKingdomDefenseAudio();
  assert.equal(audio.isMuted(), false);
  audio.unlock();
  audio.play('build');
  audio.playMany(['shoot_arrow', 'victory']);
  assert.equal(audio.toggleMuted(), true);
  audio.play('explosion');
  audio.dispose();
});
