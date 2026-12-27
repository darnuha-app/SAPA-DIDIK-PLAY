import test from 'node:test';
import assert from 'node:assert/strict';
import {GrandPrixAudioEngine, computeEngineAudioProfile} from './audio';
import {
  createKartRendererVisualState,
  projectPseudo3DPoint,
  stepKartRendererVisuals,
} from './kartCanvasRenderer';
import {
  COUNTDOWN_STEP_MS,
  FALLBACK_GRAND_PRIX_QUESTIONS,
  createDefaultGrandPrixConfig,
} from './constants';
import {createInitialRaceState, submitSectorAnswer, tickCountdown} from './engine';

test('computeEngineAudioProfile applies Auto Audio Ducking during Question/TTS and mutes cleanly', () => {
  const sprintSuper = computeEngineAudioProfile({
    phase: 'sprint',
    nitroTier: 'super_nitro',
    muted: false,
    ttsActive: false,
  });
  assert.equal(sprintSuper.ducked, false);
  assert.ok(sprintSuper.frequencyHz >= 160);
  assert.ok(sprintSuper.targetGain > 0.06);

  const questionDucked = computeEngineAudioProfile({
    phase: 'question',
    nitroTier: 'super_nitro',
    muted: false,
    ttsActive: false,
  });
  assert.equal(questionDucked.ducked, true);
  assert.ok(
    questionDucked.targetGain <= sprintSuper.targetGain * 0.25,
    'Audio mesin wajib auto-ducking ke <= 25% saat Fase Soal aktif',
  );

  const ttsDucked = computeEngineAudioProfile({
    phase: 'sprint',
    nitroTier: 'super_nitro',
    muted: false,
    ttsActive: true,
  });
  assert.equal(ttsDucked.ducked, true);
  assert.ok(ttsDucked.targetGain <= 0.02);

  const muted = computeEngineAudioProfile({
    phase: 'sprint',
    nitroTier: 'super_nitro',
    muted: true,
    ttsActive: false,
  });
  assert.equal(muted.targetGain, 0);
});

test('GrandPrixAudioEngine operates safely in headless Node without throwing', () => {
  const audio = new GrandPrixAudioEngine();
  audio.unlock();
  audio.setMuted(false);
  audio.setTtsActive(true);
  const prof = audio.syncEngine('sprint', 'turbo');
  assert.equal(prof.ducked, true);

  audio.playCountdownBeep(false);
  audio.playCountdownBeep(true);
  audio.playNitroBurst('super_nitro');
  audio.playCoinPickup();
  audio.playPowerUp();
  audio.playShieldBlock();
  audio.playOvertake();
  audio.playFinishFanfare();
  audio.dispose();
});

test('projectPseudo3DPoint scales monotonically from horizon to foreground and centers lane 0', () => {
  const far = projectPseudo3DPoint({
    depth01: 0.15,
    laneOffset: 0,
    curveOffset: 0,
  });
  const near = projectPseudo3DPoint({
    depth01: 0.9,
    laneOffset: 0,
    curveOffset: 0,
  });

  assert.ok(near.screenY > far.screenY);
  assert.ok(near.scale > far.scale);
  assert.ok(near.roadHalfWidth > far.roadHalfWidth);
  assert.equal(Math.round(near.screenX), 640);

  const leftLane = projectPseudo3DPoint({
    depth01: 0.85,
    laneOffset: -1,
    curveOffset: 0,
  });
  const rightLane = projectPseudo3DPoint({
    depth01: 0.85,
    laneOffset: 1,
    curveOffset: 0,
  });
  assert.ok(leftLane.screenX < near.screenX);
  assert.ok(rightLane.screenX > near.screenX);
});

test('stepKartRendererVisuals triggers Super Nitro callout/particles and respects reducedMotion', () => {
  const config = createDefaultGrandPrixConfig('B');
  let state = createInitialRaceState({
    config,
    questions: FALLBACK_GRAND_PRIX_QUESTIONS,
  });
  state = tickCountdown(state, COUNTDOWN_STEP_MS * 4);
  state = submitSectorAnswer(state, state.questions[0].correctValue, 1500).nextState;

  const fullMotionVisual = createKartRendererVisualState();
  stepKartRendererVisuals(fullMotionVisual, state, 0.03, false);
  assert.ok(fullMotionVisual.callout !== null);
  assert.ok(fullMotionVisual.particles.length > 0);
  assert.ok(fullMotionVisual.roadScrollZ > 0);

  const reducedVisual = createKartRendererVisualState();
  stepKartRendererVisuals(reducedVisual, state, 0.03, true);
  assert.equal(reducedVisual.currentCurve, 0);
  assert.equal(reducedVisual.cameraShake, 0);
  assert.equal(reducedVisual.particles.length, 0);
});
