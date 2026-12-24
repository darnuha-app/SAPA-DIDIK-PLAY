import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TTS_DUCK_FACTOR,
  TugStadiumSfxEngine,
  detectBrowserTtsSpeaking,
  resolveEffectiveSfxGain,
} from './tugStadiumSfx';
import {resolveBuzzCenterAspect} from './TugOfWarPremiumArena';
import {computeCinematicCameraTarget} from './stadium3dCamera';
import {computeStudentWorldPositions} from './stadium3dMath';

test('resolveEffectiveSfxGain returns 0 when muted and scales cleanly by duckFactor when TTS is active', () => {
  assert.equal(
    resolveEffectiveSfxGain(0.08, {muted: true, ttsActive: false}),
    0,
  );
  assert.equal(
    resolveEffectiveSfxGain(0.08, {muted: true, ttsActive: true}),
    0,
  );
  assert.equal(
    resolveEffectiveSfxGain(0, {muted: false, ttsActive: false}),
    0,
  );
  assert.equal(
    resolveEffectiveSfxGain(Number.NaN, {muted: false, ttsActive: false}),
    0,
  );

  assert.equal(
    resolveEffectiveSfxGain(0.08, {muted: false, ttsActive: false}),
    0.08,
  );
  assert.equal(
    resolveEffectiveSfxGain(0.08, {muted: false, ttsActive: true}),
    0.08 * DEFAULT_TTS_DUCK_FACTOR,
  );
  // Clamps duckFactor into [0.05, 1]
  assert.equal(
    resolveEffectiveSfxGain(0.1, {
      muted: false,
      ttsActive: true,
      duckFactor: 0.001,
    }),
    0.005,
  );
  assert.equal(
    resolveEffectiveSfxGain(0.1, {
      muted: false,
      ttsActive: true,
      duckFactor: 2.5,
    }),
    0.1,
  );
});

test('TugStadiumSfxEngine manages TTS auto-ducking window, mute state, and safe headless Node no-ops', () => {
  const sfx = new TugStadiumSfxEngine();
  assert.equal(detectBrowserTtsSpeaking(), false);
  assert.equal(sfx.isMuted(), false);
  assert.equal(sfx.isTtsDuckingActive(), false);
  assert.equal(sfx.getDuckFactor(), DEFAULT_TTS_DUCK_FACTOR);

  sfx.setDuckFactor(0.3);
  assert.equal(sfx.getDuckFactor(), 0.3);
  sfx.setDuckFactor(0.01);
  assert.equal(sfx.getDuckFactor(), 0.05);

  sfx.setTtsActive(true);
  assert.equal(sfx.isTtsDuckingActive(), true);
  sfx.setTtsActive(false);
  assert.equal(sfx.isTtsDuckingActive(), false);

  sfx.notifyTtsActivity(1200);
  assert.equal(sfx.isTtsDuckingActive(Date.now()), true);
  assert.equal(sfx.isTtsDuckingActive(Date.now() + 2000), false);

  sfx.setTtsActive(false);
  assert.equal(sfx.isTtsDuckingActive(), false);

  sfx.setMuted(true);
  assert.equal(sfx.isMuted(), true);
  sfx.setMuted(false);
  assert.equal(sfx.isMuted(), false);

  // Safe no-ops without browser AudioContext
  assert.doesNotThrow(() => {
    sfx.playRefereeWhistle('start');
    sfx.playRefereeWhistle('victory');
    sfx.playRopeStrain(0.8);
    sfx.playBuzzLock('left');
    sfx.playBuzzLock('right');
    sfx.playAnswerOutcome(true);
    sfx.playAnswerOutcome(false);
    sfx.playCrowdCheer('tension');
    sfx.playCrowdCheer('victory');
    sfx.playCelebrationFanfare();
    sfx.dispose();
  });
});

test('TugStadiumSfxEngine synthesizes stadium sounds and auto-ducks master gain when AudioContext & TTS are active', () => {
  const globalRecord = globalThis as unknown as {
    window?: Record<string, unknown>;
  };
  const previousWindow = globalRecord.window;

  const createdOscillators: number[] = [];
  const createdBufferSources: number[] = [];
  const masterSetTargetCalls: number[] = [];
  const peakRampValues: number[] = [];

  class FakeAudioParam {
    public value = 1;
    setValueAtTime(val: number): void {
      this.value = val;
    }
    linearRampToValueAtTime(val: number): void {
      this.value = val;
      peakRampValues.push(val);
    }
    exponentialRampToValueAtTime(val: number): void {
      this.value = val;
    }
    setTargetAtTime(val: number): void {
      this.value = val;
      masterSetTargetCalls.push(val);
    }
  }

  class FakeGainNode {
    public gain = new FakeAudioParam();
    connect(): void {}
  }

  class FakeOscillatorNode {
    public type = 'sine';
    public frequency = new FakeAudioParam();
    connect(): void {}
    start(): void {
      createdOscillators.push(1);
    }
    stop(): void {}
  }

  class FakeFilterNode {
    public type = 'lowpass';
    public frequency = new FakeAudioParam();
    public Q = new FakeAudioParam();
    connect(): void {}
  }

  class FakeBufferSourceNode {
    public buffer: unknown = null;
    connect(): void {}
    start(): void {
      createdBufferSources.push(1);
    }
    stop(): void {}
  }

  class FakeAudioContext {
    public currentTime = 1.0;
    public sampleRate = 44100;
    public state = 'running';
    public destination = {};
    createGain(): FakeGainNode {
      return new FakeGainNode();
    }
    createOscillator(): FakeOscillatorNode {
      return new FakeOscillatorNode();
    }
    createBiquadFilter(): FakeFilterNode {
      return new FakeFilterNode();
    }
    createBuffer(_channels: number, length: number): {
      getChannelData: () => Float32Array;
    } {
      const arr = new Float32Array(length);
      return {getChannelData: () => arr};
    }
    createBufferSource(): FakeBufferSourceNode {
      return new FakeBufferSourceNode();
    }
    resume(): Promise<void> {
      return Promise.resolve();
    }
    close(): Promise<void> {
      return Promise.resolve();
    }
  }

  let speaking = false;
  globalRecord.window = {
    AudioContext: FakeAudioContext,
    speechSynthesis: {
      get speaking() {
        return speaking;
      },
      pending: false,
    },
  };

  try {
    const sfx = new TugStadiumSfxEngine();

    // 1. Normal playback (not muted, not ducked)
    sfx.playRefereeWhistle('start');
    sfx.playRopeStrain(0.9);
    sfx.playBuzzLock('left');
    sfx.playAnswerOutcome(true);
    sfx.playCrowdCheer('tension');
    sfx.playCelebrationFanfare();

    assert.ok(createdOscillators.length >= 9);
    assert.equal(createdBufferSources.length, 1);
    assert.ok(masterSetTargetCalls.includes(1));

    // 2. TTS becomes active via browser speechSynthesis -> gain smoothly ducks
    speaking = true;
    const beforeDuckedRamps = peakRampValues.length;
    sfx.playBuzzLock('right');
    assert.ok(sfx.isTtsDuckingActive());
    assert.ok(masterSetTargetCalls.includes(DEFAULT_TTS_DUCK_FACTOR));
    assert.equal(
      peakRampValues[beforeDuckedRamps],
      Number((0.09 * DEFAULT_TTS_DUCK_FACTOR).toFixed(6)),
    );

    // 3. Muted -> no new oscillators/buffers created and master gain targets 0
    speaking = false;
    sfx.setMuted(true);
    assert.ok(masterSetTargetCalls.includes(0));
    const oscBeforeMute = createdOscillators.length;
    sfx.playRefereeWhistle('victory');
    sfx.playCrowdCheer('victory');
    assert.equal(createdOscillators.length, oscBeforeMute);

    sfx.dispose();
  } finally {
    if (previousWindow === undefined) {
      delete globalRecord.window;
    } else {
      globalRecord.window = previousWindow;
    }
  }
});

test('Mode Rebutan 3-column center aspect & camera clamp preserve full 7v7 team visibility', () => {
  const narrowAspect = resolveBuzzCenterAspect(310, 420);
  assert.ok(narrowAspect < 1.0);

  for (const aspect of [0.65, 0.85, narrowAspect, 1.05]) {
    const formation = computeStudentWorldPositions('right', 7);
    const outerAnchorX = formation.slots[6].localX;
    const cam = computeCinematicCameraTarget({
      aspect,
      teamSize: 7,
      ropeWorldX: 0,
      arenaState: 'idle',
      nearWinSide: null,
      winnerSide: null,
      elapsedTime: 0,
      reducedMotion: false,
    });

    assert.ok(cam.posZ <= 19.5, `posZ ${cam.posZ} must obey 19.5m ceiling`);
    const halfWidthAtOrigin =
      cam.posZ * Math.tan((cam.fov * Math.PI) / 360) * aspect;
    assert.ok(
      halfWidthAtOrigin >= outerAnchorX + 0.25,
      `3-col Buzz aspect ${aspect} clipped 7v7 outer anchor (${halfWidthAtOrigin.toFixed(2)} vs ${outerAnchorX})`,
    );
  }
});
