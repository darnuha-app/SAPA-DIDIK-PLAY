import type {NitroTier, RacePhase} from './types';

export interface EngineAudioProfile {
  readonly frequencyHz: number;
  readonly targetGain: number;
  readonly ducked: boolean;
}

/**
 * Pure audio mixing helper:
 * - Returns 0 gain when muted or paused/lobby.
 * - Automatically ducks engine volume to ~18% during Question phase or active TTS speech.
 * - Raises engine pitch & energy cleanly during Turbo / Super Nitro sprints.
 */
export function computeEngineAudioProfile(params: {
  readonly phase: RacePhase;
  readonly nitroTier: NitroTier | null;
  readonly muted: boolean;
  readonly ttsActive: boolean;
}): EngineAudioProfile {
  if (
    params.muted ||
    params.phase === 'lobby' ||
    params.phase === 'online_room' ||
    params.phase === 'paused' ||
    params.phase === 'finished'
  ) {
    return {frequencyHz: 68, targetGain: 0, ducked: false};
  }

  const isQuestionDuck =
    params.phase === 'question' ||
    params.phase === 'waiting_opponent' ||
    params.ttsActive;

  if (params.phase === 'countdown') {
    return {frequencyHz: 82, targetGain: 0.035, ducked: false};
  }

  if (isQuestionDuck) {
    return {
      frequencyHz: 74,
      targetGain: 0.014, // ~18% of full sprint engine gain
      ducked: true,
    };
  }

  // Sprint Nitro phase
  const tier = params.nitroTier ?? 'cruise';
  if (tier === 'super_nitro') {
    return {frequencyHz: 176, targetGain: 0.08, ducked: false};
  }
  if (tier === 'turbo') {
    return {frequencyHz: 146, targetGain: 0.072, ducked: false};
  }
  if (tier === 'slip') {
    return {frequencyHz: 78, targetGain: 0.04, ducked: false};
  }
  return {frequencyHz: 118, targetGain: 0.06, ducked: false};
}

/**
 * Zero-KB procedural Web Audio synthesizer for Quiz Kart Grand Prix.
 * Safe no-op in headless Node environments and supports instant unlock, mute, & auto-ducking.
 */
export class GrandPrixAudioEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private muted = false;
  private ttsActive = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(
        nextMuted ? 0 : this.engineGain.gain.value,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public setTtsActive(active: boolean): void {
    this.ttsActive = active;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.engineOsc && this.ctx) {
      try {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 72;
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        gain.gain.value = 0;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();

        this.engineOsc = osc;
        this.engineFilter = filter;
        this.engineGain = gain;
      } catch {
        // Ignore browser audio policy errors safely
      }
    }
  }

  public syncEngine(phase: RacePhase, nitroTier: NitroTier | null): EngineAudioProfile {
    const profile = computeEngineAudioProfile({
      phase,
      nitroTier,
      muted: this.muted,
      ttsActive: this.ttsActive,
    });

    if (this.ctx && this.engineOsc && this.engineGain && this.engineFilter) {
      const now = this.ctx.currentTime;
      this.engineOsc.frequency.setTargetAtTime(profile.frequencyHz, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(
        profile.ducked ? 220 : profile.frequencyHz * 3.2,
        now,
        0.12,
      );
      this.engineGain.gain.setTargetAtTime(profile.targetGain, now, 0.08);
    }
    return profile;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    peakGain: number,
    delaySec = 0,
  ): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime + delaySec;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, freqEnd),
          now + durationSec,
        );
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Safe no-op
    }
  }

  public playCountdownBeep(isGo: boolean): void {
    if (isGo) {
      this.playTone(784, 1046, 0.28, 'triangle', 0.14);
    } else {
      this.playTone(440, 440, 0.16, 'sine', 0.11);
    }
  }

  public playNitroBurst(tier: NitroTier): void {
    if (tier === 'super_nitro') {
      this.playTone(220, 880, 0.32, 'sawtooth', 0.1);
      this.playTone(523, 1046, 0.28, 'triangle', 0.12, 0.06);
    } else if (tier === 'turbo') {
      this.playTone(190, 620, 0.26, 'sawtooth', 0.085);
      this.playTone(440, 660, 0.22, 'triangle', 0.09, 0.05);
    } else if (tier === 'cruise') {
      this.playTone(392, 587, 0.18, 'triangle', 0.08);
    } else {
      this.playSlip();
    }
  }

  public playSlip(): void {
    this.playTone(290, 140, 0.26, 'triangle', 0.09);
  }

  public playCoinPickup(): void {
    this.playTone(987, 1318, 0.14, 'sine', 0.1);
  }

  public playPowerUp(): void {
    this.playTone(523, 784, 0.16, 'triangle', 0.1);
    this.playTone(784, 1046, 0.18, 'triangle', 0.1, 0.09);
  }

  public playShieldBlock(): void {
    this.playTone(620, 320, 0.18, 'sine', 0.11);
  }

  public playOvertake(): void {
    this.playTone(587, 880, 0.14, 'triangle', 0.1);
    this.playTone(880, 1174, 0.2, 'triangle', 0.11, 0.08);
  }

  public playFinishFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq, 0.22, 'triangle', 0.12, idx * 0.11);
    });
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineOsc?.disconnect();
      this.engineFilter?.disconnect();
      this.engineGain?.disconnect();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close().catch(() => {});
      }
    } catch {
      // Ignore cleanup errors
    } finally {
      this.engineOsc = null;
      this.engineFilter = null;
      this.engineGain = null;
      this.ctx = null;
    }
  }
}
