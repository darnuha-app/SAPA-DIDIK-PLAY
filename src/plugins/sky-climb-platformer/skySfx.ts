import {gameSfx} from '../../sdk';

/**
 * Dedicated zero-KB Web Audio synthesizer for Game 20: Lompat Awan Ke Puncak!
 * Automatically respects global SapaDidik `gameSfx.isMuted()`.
 */
class SkyClimbSfxSynth {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined' || gameSfx.isMuted()) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext})
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(params: {
    freqStart: number;
    freqEnd: number;
    durationSec: number;
    type?: OscillatorType;
    gainPeak?: number;
    delaySec?: number;
  }): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + (params.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = params.type ?? 'sine';
    osc.frequency.setValueAtTime(params.freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, params.freqEnd),
      startTime + params.durationSec,
    );

    const peak = params.gainPeak ?? 0.14;
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      startTime + params.durationSec,
    );

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + params.durationSec + 0.02);
  }

  public playJump(isDoubleJump = false): void {
    const pitchJitter = 0.94 + Math.random() * 0.12;
    this.playTone({
      freqStart: (isDoubleJump ? 420 : 300) * pitchJitter,
      freqEnd: (isDoubleJump ? 760 : 540) * pitchJitter,
      durationSec: 0.14,
      type: 'triangle',
      gainPeak: 0.12,
    });
  }

  public playCloudBoing(): void {
    const pitchJitter = 0.93 + Math.random() * 0.14;
    this.playTone({
      freqStart: 220 * pitchJitter,
      freqEnd: 480 * pitchJitter,
      durationSec: 0.18,
      type: 'sine',
      gainPeak: 0.14,
    });
  }

  public playSpringBoost(): void {
    this.playTone({
      freqStart: 320,
      freqEnd: 980,
      durationSec: 0.28,
      type: 'triangle',
      gainPeak: 0.16,
    });
    this.playTone({
      freqStart: 640,
      freqEnd: 1280,
      durationSec: 0.18,
      type: 'sine',
      gainPeak: 0.09,
      delaySec: 0.05,
    });
  }

  public playJetpackIgnition(): void {
    this.playTone({
      freqStart: 180,
      freqEnd: 740,
      durationSec: 0.35,
      type: 'sawtooth',
      gainPeak: 0.11,
    });
    this.playTone({
      freqStart: 523.25,
      freqEnd: 1046.5,
      durationSec: 0.26,
      type: 'triangle',
      gainPeak: 0.12,
      delaySec: 0.06,
    });
  }

  public playCrystalPickup(): void {
    this.playTone({
      freqStart: 587.33,
      freqEnd: 880,
      durationSec: 0.14,
      type: 'sine',
      gainPeak: 0.12,
    });
  }

  public playStarPickup(): void {
    this.playTone({
      freqStart: 659.25,
      freqEnd: 987.77,
      durationSec: 0.12,
      type: 'triangle',
      gainPeak: 0.11,
    });
    this.playTone({
      freqStart: 987.77,
      freqEnd: 1318.51,
      durationSec: 0.15,
      type: 'sine',
      gainPeak: 0.1,
      delaySec: 0.06,
    });
  }

  public playSafetyBounce(): void {
    this.playTone({
      freqStart: 196,
      freqEnd: 392,
      durationSec: 0.22,
      type: 'sine',
      gainPeak: 0.13,
    });
  }

  public playUpdraftWhoosh(): void {
    this.playTone({
      freqStart: 260,
      freqEnd: 620,
      durationSec: 0.24,
      type: 'sine',
      gainPeak: 0.08,
    });
    this.playTone({
      freqStart: 390,
      freqEnd: 840,
      durationSec: 0.2,
      type: 'triangle',
      gainPeak: 0.05,
      delaySec: 0.04,
    });
  }

  public playCheckpointRelic(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone({
        freqStart: n,
        freqEnd: n * 1.03,
        durationSec: 0.2,
        type: 'triangle',
        gainPeak: 0.12,
        delaySec: idx * 0.07,
      });
    });
  }
}

export const skySfx = new SkyClimbSfxSynth();

