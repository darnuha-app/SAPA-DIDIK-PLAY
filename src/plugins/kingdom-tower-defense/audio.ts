import type {EngineAudioCue} from './engine';

type AudioContextCtor = typeof AudioContext;

interface WindowWithWebkitAudio extends Window {
  AudioContext?: AudioContextCtor;
  webkitAudioContext?: AudioContextCtor;
}

/**
 * Lightweight, zero-dependency Web Audio API procedural synthesizer for "Benteng Penjaga!".
 * Produces pleasant, classroom-friendly Royal Fantasy SFX with automatic gesture unlock,
 * polyphony rate limiting, and clean teardown on unmount.
 */
export class KingdomDefenseAudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private lastPlayedAt = new Map<EngineAudioCue, number>();
  private noiseBuffer: AudioBuffer | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
  }

  public toggleMuted(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  /**
   * Unlocks / resumes Web AudioContext on the first user pointer/click gesture.
   * Safe to call repeatedly across desktop, Android, and iOS Safari.
   */
  public unlock(): void {
    const context = this.ensureContext();
    if (!context) return;
    if (context.state === 'suspended') {
      void context.resume().catch(() => {
        // Ignore gesture-restricted rejection until next user interaction
      });
    }
  }

  public dispose(): void {
    if (this.ctx) {
      const closing = this.ctx;
      this.ctx = null;
      this.noiseBuffer = null;
      void closing.close().catch(() => {
        // Safe cleanup
      });
    }
    this.lastPlayedAt.clear();
  }

  public playMany(cues: readonly EngineAudioCue[]): void {
    if (this.muted || cues.length === 0) return;
    for (const cue of cues) {
      this.play(cue);
    }
  }

  public play(cue: EngineAudioCue): void {
    if (this.muted) return;
    const context = this.ensureContext();
    if (!context) return;

    if (context.state === 'suspended') {
      void context.resume().catch(() => {
        // Will play once user unlocks audio
      });
    }

    // Per-cue rate limit to avoid distortion during intense bursts or Meteor strikes
    const nowMs = Date.now();
    const minIntervalMs = this.getCueThrottleMs(cue);
    const prevMs = this.lastPlayedAt.get(cue) ?? 0;
    if (nowMs - prevMs < minIntervalMs) return;
    this.lastPlayedAt.set(cue, nowMs);

    const t = context.currentTime;
    try {
      switch (cue) {
        case 'ui_click':
          this.playTone(context, 'triangle', 660, 520, t, 0.055, 0.08);
          break;
        case 'build':
          this.playTone(context, 'triangle', 196, 148, t, 0.09, 0.14);
          this.playTone(context, 'sine', 523.25, 523.25, t + 0.04, 0.12, 0.11);
          this.playTone(context, 'sine', 783.99, 783.99, t + 0.11, 0.16, 0.11);
          break;
        case 'upgrade':
          this.playNotes(context, 'triangle', [523.25, 659.25, 783.99, 1046.5], t, 0.06, 0.13, 0.11);
          break;
        case 'sell':
          this.playTone(context, 'sine', 1174.66, 1174.66, t, 0.09, 0.1);
          this.playTone(context, 'sine', 1567.98, 1567.98, t + 0.07, 0.14, 0.09);
          break;
        case 'shoot_arrow':
          this.playTone(context, 'triangle', 740, 320, t, 0.075, 0.075);
          this.playNoise(context, t, 0.05, 0.04, 'highpass', 2400);
          break;
        case 'shoot_ice':
          this.playTone(context, 'sine', 1320, 1760, t, 0.09, 0.07);
          this.playTone(context, 'triangle', 1980, 1480, t + 0.025, 0.1, 0.055);
          break;
        case 'shoot_cannon':
          this.playTone(context, 'sine', 165, 54, t, 0.19, 0.16);
          this.playNoise(context, t, 0.14, 0.11, 'lowpass', 620);
          break;
        case 'shoot_lightning':
          this.playTone(context, 'sawtooth', 980, 310, t, 0.11, 0.065);
          this.playNoise(context, t, 0.09, 0.07, 'bandpass', 1800);
          break;
        case 'explosion':
          this.playTone(context, 'sine', 130, 42, t, 0.22, 0.15);
          this.playNoise(context, t, 0.18, 0.12, 'lowpass', 520);
          break;
        case 'enemy_defeat':
          this.playTone(context, 'sine', 540, 880, t, 0.09, 0.075);
          break;
        case 'castle_hit':
          this.playTone(context, 'sawtooth', 180, 88, t, 0.24, 0.12);
          this.playTone(context, 'sine', 120, 62, t, 0.26, 0.15);
          break;
        case 'wave_start':
          this.playTone(context, 'triangle', 392.0, 392.0, t, 0.18, 0.14);
          this.playTone(context, 'triangle', 523.25, 523.25, t + 0.17, 0.34, 0.16);
          break;
        case 'wave_clear':
          this.playNotes(context, 'triangle', [523.25, 659.25, 783.99], t, 0.09, 0.22, 0.13);
          break;
        case 'meteor_launch':
          this.playTone(context, 'sine', 1020, 260, t, 0.42, 0.12);
          this.playNoise(context, t, 0.36, 0.08, 'bandpass', 1200);
          break;
        case 'meteor_impact':
          this.playTone(context, 'sine', 150, 38, t, 0.32, 0.18);
          this.playNoise(context, t, 0.26, 0.15, 'lowpass', 700);
          this.playTone(context, 'triangle', 660, 440, t + 0.04, 0.18, 0.08);
          break;
        case 'quiz_correct':
          this.playNotes(context, 'triangle', [523.25, 659.25, 783.99, 1046.5], t, 0.075, 0.2, 0.14);
          break;
        case 'quiz_wrong':
          this.playTone(context, 'sine', 349.23, 329.63, t, 0.14, 0.1);
          this.playTone(context, 'sine', 311.13, 293.66, t + 0.13, 0.18, 0.09);
          break;
        case 'victory':
          this.playNotes(
            context,
            'triangle',
            [523.25, 659.25, 783.99, 1046.5, 1318.51],
            t,
            0.1,
            0.34,
            0.15,
          );
          break;
        case 'defeat':
          this.playNotes(context, 'sine', [392.0, 349.23, 329.63, 261.63], t, 0.16, 0.3, 0.12);
          break;
      }
    } catch {
      // Never allow audio failures to interrupt gameplay
    }
  }

  private getCueThrottleMs(cue: EngineAudioCue): number {
    switch (cue) {
      case 'shoot_arrow':
      case 'shoot_ice':
      case 'shoot_lightning':
      case 'enemy_defeat':
        return 65;
      case 'shoot_cannon':
      case 'explosion':
      case 'meteor_impact':
        return 95;
      case 'castle_hit':
        return 140;
      default:
        return 45;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const win = window as WindowWithWebkitAudio;
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private ensureNoiseBuffer(context: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === context.sampleRate) {
      return this.noiseBuffer;
    }
    const sampleCount = Math.floor(context.sampleRate * 0.45);
    const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      channel[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    context: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    durationSec: number,
    peakGain: number,
  ): void {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (Math.abs(endFreq - startFreq) > 1) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        startTime + durationSec,
      );
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private playNotes(
    context: AudioContext,
    type: OscillatorType,
    frequencies: readonly number[],
    startTime: number,
    stepSec: number,
    noteDurationSec: number,
    peakGain: number,
  ): void {
    frequencies.forEach((freq, idx) => {
      this.playTone(
        context,
        type,
        freq,
        freq,
        startTime + idx * stepSec,
        noteDurationSec,
        peakGain,
      );
    });
  }

  private playNoise(
    context: AudioContext,
    startTime: number,
    durationSec: number,
    peakGain: number,
    filterType: BiquadFilterType,
    cutoffHz: number,
  ): void {
    const src = context.createBufferSource();
    src.buffer = this.ensureNoiseBuffer(context);

    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(cutoffHz, startTime);

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    src.start(startTime);
    src.stop(startTime + durationSec + 0.02);
  }
}

export function createKingdomDefenseAudio(): KingdomDefenseAudioEngine {
  return new KingdomDefenseAudioEngine();
}
