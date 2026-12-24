import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENGINE_CONSTANTS,
  createGhostHunterEngineState,
  drainEngineEvents,
  pauseGame,
  resumeGame,
  spawnSpecificGhostForLane,
  startMatch,
  stepGame,
  submitPlayerAnswer,
} from './engine';

function advanceMs(
  state: ReturnType<typeof createGhostHunterEngineState>,
  totalMs: number,
  stepSec = 0.05,
): void {
  let remainingSec = totalMs / 1000;
  while (remainingSec > 0.0001) {
    const dt = Math.min(stepSec, remainingSec);
    stepGame(state, dt);
    remainingSec -= dt;
  }
}

test('Engine Lifecycle: LOBBY -> COUNTDOWN -> WAVE_ACTIVE -> PAUSED -> WAVE_CLEAR -> SUMMARY (victory)', () => {
  const state = createGhostHunterEngineState({
    matchMode: 'solo',
    playerCount: 1,
    sessionLength: 'quick_3',
    difficulty: 'sd_lanjut',
    sdFriendlyMode: true,
    seed: 12345,
  });

  assert.equal(state.phase, 'LOBBY');
  startMatch(state);
  assert.equal(state.phase, 'COUNTDOWN');

  // Advance past countdown (2400ms)
  advanceMs(state, ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS + 100);
  assert.equal(state.phase, 'WAVE_ACTIVE');
  assert.equal(state.wave, 1);
  assert.equal(state.ghosts.length, 1);
  assert.ok(state.players[0].activeQuestion !== null);

  // Pause freezes time completely
  pauseGame(state);
  assert.equal(state.phase, 'PAUSED');
  const elapsedBeforePause = state.elapsedPlayMs;
  advanceMs(state, 500);
  assert.equal(state.elapsedPlayMs, elapsedBeforePause);
  resumeGame(state);
  assert.equal(state.phase, 'WAVE_ACTIVE');

  // Seal all 3 waves to reach victory SUMMARY
  let safetySteps = 0;
  while (state.phase !== 'SUMMARY' && safetySteps < 200) {
    safetySteps += 1;
    if (state.phase === 'WAVE_ACTIVE') {
      const p = state.players[0];
      const ghost = state.ghosts[0];
      if (
        p.activeQuestion &&
        p.lockoutRemainingMs === 0 &&
        ghost &&
        (ghost.animState === 'idle_patrol' || ghost.animState === 'telegraph')
      ) {
        const res = submitPlayerAnswer(state, 0, p.activeQuestion.correctIndex);
        assert.equal(res.accepted, true);
        assert.equal(res.correct, true);
        assert.ok(res.pointsDelta >= 100);
      }
    }
    advanceMs(state, 150);
  }

  assert.equal(state.phase, 'SUMMARY');
  assert.ok(state.summary !== null);
  assert.equal(state.summary.victory, true);
  assert.equal(state.summary.wavesCleared, 3);
  assert.equal(state.summary.rankings.length, 1);
  assert.equal(state.summary.rankings[0].accuracyPct, 100);
  assert.ok(state.summary.recommendedTopicLabel.length > 0);
});

test('Engine Mode Ramah SD vs Normal: lockout cooldown (600ms vs 1000ms), +35% telegraph, zero flicker', () => {
  const normal = createGhostHunterEngineState({
    matchMode: 'solo',
    sdFriendlyMode: false,
    seed: 555,
  });
  const sd = createGhostHunterEngineState({
    matchMode: 'solo',
    sdFriendlyMode: true,
    seed: 555,
  });

  startMatch(normal);
  startMatch(sd);
  advanceMs(normal, ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS + 50);
  advanceMs(sd, ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS + 50);

  const gNormal = spawnSpecificGhostForLane(normal, 0, 'kuntilanak');
  const gSd = spawnSpecificGhostForLane(sd, 0, 'kuntilanak');

  // Telegraph in SD Friendly must be ~35% longer
  assert.ok(
    gSd.telegraphTotalMs >= Math.round(gNormal.telegraphTotalMs * 1.33),
    `SD telegraph (${gSd.telegraphTotalMs}) harus >= 1.35x Normal (${gNormal.telegraphTotalMs})`,
  );

  // Wrong answer lockout: 1000ms Normal vs 600ms SD Friendly
  const wrongIdxNormal = (normal.players[0].activeQuestion!.correctIndex + 1) % 4;
  const wrongIdxSd = (sd.players[0].activeQuestion!.correctIndex + 1) % 4;
  submitPlayerAnswer(normal, 0, wrongIdxNormal);
  submitPlayerAnswer(sd, 0, wrongIdxSd);

  assert.equal(normal.players[0].lockoutRemainingMs, 1000);
  assert.equal(sd.players[0].lockoutRemainingMs, 600);

  // Debounce rejects rapid second tap during lockout
  const blocked = submitPlayerAnswer(sd, 0, sd.players[0].activeQuestion!.correctIndex);
  assert.equal(blocked.accepted, false);

  // Advance Kuntilanak into final 1.5s of telegraph: flicker active in Normal, disabled in SD Friendly
  gNormal.telegraphElapsedMs = gNormal.telegraphTotalMs - 1200;
  gSd.telegraphElapsedMs = gSd.telegraphTotalMs - 1200;
  stepGame(normal, 0.05);
  stepGame(sd, 0.05);
  assert.equal(gNormal.visibilityFlickerActive, true);
  assert.equal(gSd.visibilityFlickerActive, false);
});

test('Engine Ghost Traits: Genderuwo 2-HP armor vs Streak >= 2 Segel Ganda, Tuyul time steal, Jenglot +40% bonus', () => {
  const state = createGhostHunterEngineState({
    matchMode: 'solo',
    sdFriendlyMode: false,
    seed: 888,
  });
  startMatch(state);
  advanceMs(state, ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS + 50);

  // 1. Genderuwo at streak 0 takes 2 hits (1st cracks armor, 2nd seals)
  const g1 = spawnSpecificGhostForLane(state, 0, 'genderuwo');
  assert.equal(g1.hp, 2);
  drainEngineEvents(state);
  const hit1 = submitPlayerAnswer(state, 0, state.players[0].activeQuestion!.correctIndex);
  assert.equal(hit1.correct, true);
  assert.equal(g1.hp, 1);
  assert.notEqual(g1.animState, 'sealed');
  assert.ok(drainEngineEvents(state).some((e) => e.type === 'sfx_armor_crack'));

  // Wait out debounce & hitstop, then 2nd hit seals Genderuwo
  advanceMs(state, 350);
  const hit2 = submitPlayerAnswer(state, 0, state.players[0].activeQuestion!.correctIndex);
  assert.equal(hit2.correct, true);
  assert.equal(g1.hp, 0);
  assert.equal(g1.animState, 'sealed');

  // 2. Now Streak is 2 -> Segel Ganda pierces a fresh 2-HP Genderuwo in 1 single shot!
  advanceMs(state, 500);
  const g2 = spawnSpecificGhostForLane(state, 0, 'genderuwo');
  assert.equal(g2.hp, 2);
  assert.equal(state.players[0].streak, 2);
  const pierce = submitPlayerAnswer(state, 0, state.players[0].activeQuestion!.correctIndex);
  assert.equal(pierce.correct, true);
  assert.equal(g2.hp, 0);
  assert.equal(g2.animState, 'sealed');

  // Streak just reached 3 -> Lampu Suar 4s global slow activated!
  assert.equal(state.players[0].streak, 3);
  assert.equal(state.beaconActiveRemainingMs, ENGINE_CONSTANTS.BEACON_DURATION_MS);

  // 3. Tuyul reaching danger line steals time
  advanceMs(state, 500);
  state.beaconActiveRemainingMs = 0;
  const tuyul = spawnSpecificGhostForLane(state, 0, 'tuyul');
  tuyul.progress = 0.996;
  stepGame(state, 0.05);
  assert.equal(tuyul.animState, 'hit_player');
  assert.equal(state.stolenTimeMs, ENGINE_CONSTANTS.TUYUL_STEAL_TIME_MS);

  // 4. Jenglot awards +40% points multiplier vs Pocong
  advanceMs(state, 600);
  state.players[0].streak = 0;
  const pocong = spawnSpecificGhostForLane(state, 0, 'pocong');
  pocong.telegraphElapsedMs = pocong.telegraphTotalMs * 0.5;
  const pScore = submitPlayerAnswer(state, 0, state.players[0].activeQuestion!.correctIndex);
  advanceMs(state, 550);
  state.players[0].streak = 0;
  const jenglot = spawnSpecificGhostForLane(state, 0, 'jenglot');
  jenglot.telegraphElapsedMs = jenglot.telegraphTotalMs * 0.5;
  const jScore = submitPlayerAnswer(state, 0, state.players[0].activeQuestion!.correctIndex);
  assert.ok(
    jScore.pointsDelta > pScore.pointsDelta,
    `Skor Jenglot (${jScore.pointsDelta}) harus lebih tinggi dari Pocong (${pScore.pointsDelta})`,
  );
});

test('Engine Multiplayer: Versus 4P micro-slows rivals & Co-op 3P shares parallel questions + Lampu Suar', () => {
  // Versus 4P
  const versus = createGhostHunterEngineState({
    matchMode: 'versus',
    playerCount: 4,
    seed: 2026,
  });
  startMatch(versus);
  advanceMs(versus, ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS + 50);

  assert.equal(versus.players.length, 4);
  assert.equal(versus.ghosts.length, 4);

  // Player 0 answers correctly -> players 1, 2, 3 get 600ms micro-slow
  const res = submitPlayerAnswer(versus, 0, versus.players[0].activeQuestion!.correctIndex);
  assert.equal(res.correct, true);
  assert.equal(versus.players[0].opponentSlowRemainingMs, 0);
  assert.equal(versus.players[1].opponentSlowRemainingMs, ENGINE_CONSTANTS.VERSUS_MICRO_SLOW_MS);
  assert.equal(versus.players[2].opponentSlowRemainingMs, ENGINE_CONSTANTS.VERSUS_MICRO_SLOW_MS);
  assert.equal(versus.players[3].opponentSlowRemainingMs, ENGINE_CONSTANTS.VERSUS_MICRO_SLOW_MS);

  // Co-op 3P
  const coop = createGhostHunterEngineState({
    matchMode: 'coop',
    playerCount: 3,
    seed: 2027,
  });
  startMatch(coop);
  advanceMs(coop, ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS + 50);

  assert.equal(coop.players.length, 3);
  assert.equal(coop.ghosts.length, 1, 'Co-op menjaga 1 pos utama bersama');
  assert.ok(coop.players[0].activeQuestion !== null);
  assert.ok(coop.players[1].activeQuestion !== null);
  assert.ok(coop.players[2].activeQuestion !== null);

  // Player 1 seals shared ghost -> beaconCharge increases & Player 1 immediately receives next parallel question
  const prevQId = coop.players[1].activeQuestion!.id;
  const coopHit = submitPlayerAnswer(coop, 1, coop.players[1].activeQuestion!.correctIndex);
  assert.equal(coopHit.correct, true);
  assert.ok(coop.beaconCharge >= 25 || coop.beaconActiveRemainingMs > 0);
  assert.notEqual(coop.players[1].activeQuestion!.id, prevQId);
});

test('Engine Stability: dt clamping (<= 0.05s) prevents ghost tunneling on huge frame spike', () => {
  const state = createGhostHunterEngineState({
    matchMode: 'solo',
    seed: 31415,
  });
  startMatch(state);
  advanceMs(state, ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS + 50);
  const ghost = state.ghosts[0];
  const beforeProgress = ghost.progress;

  // Simulate massive 10-second tab-switch spike
  stepGame(state, 10.0);
  const delta = ghost.progress - beforeProgress;
  assert.ok(
    delta < 0.05,
    `dt clamp wajib mencegah ghost teleport saat lag spike (delta=${delta})`,
  );
});
