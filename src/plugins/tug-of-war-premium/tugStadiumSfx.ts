import {gameSfx} from '../../sdk';
import type {TeamSide} from './engine';

export const DEFAULT_TTS_DUCK_FACTOR = 0.25;
export const DEFAULT_TTS_DUCK_WINDOW_MS = 5500;

export interface SfxGainOptions {
  muted: boolean;
  ttsActive: boolean;
  duckFactor?: number;
}

/**
 * Pure deterministic gain resolver for Web Audio stadium SFX.
 * - Returns `0` when muted or invalid.
 * - Scales smoothly by `duckFactor` (default 0.25) while TTS / question audio is active.
 */
export function resolveEffectiveSfxGain(
  baseGain: number,
  options: SfxGainOptions,
): number {
  if (options.muted || !Number.isFinite(baseGain) || baseGain <= 0) {
    return 0;
  }
  const rawFactor = options.duckFactor ?? DEFAULT_TTS_DUCK_FACTOR;
  const safeFactor = Number.isFinite(rawFactor)
    ? Math.max(0.05, Math.min(1, rawFactor))
    : DEFAULT_TTS_DUCK_FACTOR;
  return options.ttsActive
    ? Number((baseGain * safeFactor).toFixed(6))
    : baseGain;
}

/**
 * Safe browser SpeechSynthesis activity probe (returns false in SSR/Node).
 */
export function detectBrowserTtsSpeaking(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const synth = (
      window as Window & {
        speechSynthesis?: {speaking?: boolean; pending?: boolean};
      }
    ).speechSynthesis;
    return Boolean(synth && (synth.speaking || synth.pending));
  } catch {
    return false;
  }
}

/**
 * Dedicated 0 KB Web Audio Stadion SFX Synthesizer for Tarik Tambang Premium.
 * - Synthesizes referee whistle, braided rope tension, Mode Rebutan buzz lock,
 *   answer feedback, stadium crowd swell, and victory celebration fanfare.
 * - Auto-ducks when TTS (`speechSynthesis` / `AudioSpeakerButton`) is active.
 * - Respects shared `gameSfx.isMuted()` and safe local mute override with zero external MP3s.
 */
export class TugStadiumSfxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private localMuted = false;
  private manualTtsActive = false;
  private ttsDuckUntilMs = 0;
  private duckReleaseTimer: ReturnType<typeof setTimeout> | null = null;
  private duckFactor = DEFAULT_TTS_DUCK_FACTOR;

  public isMuted(): boolean {
    let sdkMuted = false;
    try {
      sdkMuted = gameSfx.isMuted();
    } catch {
      sdkMuted = false;
    }
    return this.localMuted || sdkMuted;
  }

  public setMuted(muted: boolean): void {
    this.localMuted = muted;
    this.syncMasterBusGain();
  }

  public isTtsDuckingActive(nowMs: number = Date.now()): boolean {
    return (
      this.manualTtsActive ||
      this.ttsDuckUntilMs > nowMs ||
      detectBrowserTtsSpeaking()
    );
  }

  public setDuckFactor(factor: number): void {
    if (Number.isFinite(factor)) {
      this.duckFactor = Math.max(0.05, Math.min(1, factor));
      this.syncMasterBusGain();
    }
  }

  public getDuckFactor(): number {
    return this.duckFactor;
  }

  public setTtsActive(active: boolean): void {
    this.manualTtsActive = active;
    if (!active) {
      this.ttsDuckUntilMs = 0;
      if (this.duckReleaseTimer !== null) {
        clearTimeout(this.duckReleaseTimer);
        this.duckReleaseTimer = null;
      }
    }
    this.syncMasterBusGain();
  }

  public notifyTtsActivity(durationMs: number = DEFAULT_TTS_DUCK_WINDOW_MS): void {
    const safeMs = Math.max(300, Math.min(15000, durationMs));
    this.ttsDuckUntilMs = Date.now() + safeMs;
    if (this.duckReleaseTimer !== null) {
      clearTimeout(this.duckReleaseTimer);
    }
    this.duckReleaseTimer = setTimeout(() => {
      this.duckReleaseTimer = null;
      if (Date.now() >= this.ttsDuckUntilMs) {
        this.ttsDuckUntilMs = 0;
        this.syncMasterBusGain();
      }
    }, safeMs + 25);
    this.syncMasterBusGain();
  }

  private getEffectiveGain(baseGain: number): number {
    return resolveEffectiveSfxGain(baseGain, {
      muted: this.isMuted(),
      ttsActive: this.isTtsDuckingActive(),
      duckFactor: this.duckFactor,
    });
  }

  private syncMasterBusGain(): void {
    if (!this.ctx || !this.masterGain) return;
    try {
      const target = this.isMuted()
        ? 0
        : this.isTtsDuckingActive()
          ? this.duckFactor
          : 1;
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(target, now, 0.04);
    } catch {
      // Safe no-op
    }
  }

  private ensureOutputBus(): {ctx: AudioContext; destination: AudioNode} | null {
    if (this.isMuted() || typeof window === 'undefined') return null;
    try {
      const win = window as Window & {
        webkitAudioContext?: typeof AudioContext;
      };
      const Ctor = window.AudioContext ?? win.webkitAudioContext;
      if (!Ctor) return null;
      if (!this.ctx) {
        this.ctx = new Ctor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.isTtsDuckingActive()
          ? this.duckFactor
          : 1;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.syncMasterBusGain();
      return {
        ctx: this.ctx,
        destination: this.masterGain ?? this.ctx.destination,
      };
    } catch {
      return null;
    }
  }

  /** Referee sports whistle (pea-trilled dual oscillator) on Match Start or Victory */
  public playRefereeWhistle(kind: 'start' | 'victory'): void {
    const bus = this.ensureOutputBus();
    if (!bus) return;
    const peak = this.getEffectiveGain(0.075);
    if (peak <= 0) return;

    try {
      const {ctx, destination} = bus;
      const now = ctx.currentTime;
      const bursts =
        kind === 'victory'
          ? [
              {offset: 0, dur: 0.14},
              {offset: 0.19, dur: 0.14},
              {offset: 0.38, dur: 0.42},
            ]
          : [{offset: 0, dur: 0.32}];

      for (const b of bursts) {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const master = ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(2680, now + b.offset);
        osc2.frequency.setValueAtTime(2745, now + b.offset);

        lfo.frequency.setValueAtTime(38, now + b.offset);
        lfoGain.gain.setValueAtTime(95, now + b.offset);
        lfo.connect(lfoGain);
        lfoGain.connect(osc1.frequency);

        master.gain.setValueAtTime(0.0001, now + b.offset);
        master.gain.linearRampToValueAtTime(peak, now + b.offset + 0.02);
        master.gain.setValueAtTime(peak * 0.92, now + b.offset + b.dur - 0.04);
        master.gain.exponentialRampToValueAtTime(0.0001, now + b.offset + b.dur);

        osc1.connect(master);
        osc2.connect(master);
        master.connect(destination);

        lfo.start(now + b.offset);
        osc1.start(now + b.offset);
        osc2.start(now + b.offset);

        const stopAt = now + b.offset + b.dur + 0.03;
        lfo.stop(stopAt);
        osc1.stop(stopAt);
        osc2.stop(stopAt);
      }
    } catch {
      // Safe no-op on restricted audio contexts
    }
  }

  /** Tactile braided hemp rope tension creak & turf scuff on a strong pull */
  public playRopeStrain(tensionRatio: number): void {
    const bus = this.ensureOutputBus();
    if (!bus) return;
    const peak = this.getEffectiveGain(0.085);
    if (peak <= 0) return;

    try {
      const {ctx, destination} = bus;
      const clampedTension = Math.max(0, Math.min(1, tensionRatio));
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const startHz = 115 + clampedTension * 55;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(startHz * 0.62, now + 0.19);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360 + clampedTension * 220, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(destination);

      osc.start(now);
      osc.stop(now + 0.24);
    } catch {
      // Safe no-op
    }
  }

  /** Snappy buzzer chime when a team locks an answer in Mode Rebutan (buzz) */
  public playBuzzLock(team: TeamSide): void {
    const bus = this.ensureOutputBus();
    if (!bus) return;
    const peak = this.getEffectiveGain(0.09);
    if (peak <= 0) return;

    try {
      const {ctx, destination} = bus;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      const baseHz = team === 'left' ? 520 : 620;
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.26, now + 0.09);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc.connect(gain);
      gain.connect(destination);

      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // Safe no-op
    }
  }

  /** Crisp stadium feedback chime (correct ascending triad or soft wrong thud) */
  public playAnswerOutcome(isCorrect: boolean): void {
    const bus = this.ensureOutputBus();
    if (!bus) return;
    const peak = this.getEffectiveGain(isCorrect ? 0.08 : 0.065);
    if (peak <= 0) return;

    try {
      const {ctx, destination} = bus;
      const now = ctx.currentTime;
      if (isCorrect) {
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((hz, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t0 = now + idx * 0.055;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(hz, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(peak, t0 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
          osc.connect(gain);
          gain.connect(destination);
          osc.start(t0);
          osc.stop(t0 + 0.18);
        });
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(155, now + 0.18);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
        osc.connect(gain);
        gain.connect(destination);
        osc.start(now);
        osc.stop(now + 0.23);
      }
    } catch {
      // Safe no-op
    }
  }

  /** Filtered procedural stadium crowd cheer swell when near victory or winning */
  public playCrowdCheer(intensity: 'tension' | 'victory'): void {
    const bus = this.ensureOutputBus();
    if (!bus) return;
    const peak = this.getEffectiveGain(intensity === 'victory' ? 0.13 : 0.075);
    if (peak <= 0) return;

    try {
      const {ctx, destination} = bus;
      const duration = intensity === 'victory' ? 1.15 : 0.62;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.06 * white) / 1.06;
        data[i] = lastOut * 2.4;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(
        intensity === 'victory' ? 920 : 720,
        ctx.currentTime,
      );
      bandpass.Q.setValueAtTime(0.9, ctx.currentTime);

      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + duration * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      source.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(destination);

      source.start(now);
      source.stop(now + duration + 0.02);
    } catch {
      // Safe no-op
    }
  }

  /** Warm victory celebration brass-like arpeggio */
  public playCelebrationFanfare(): void {
    const bus = this.ensureOutputBus();
    if (!bus) return;
    const peak = this.getEffectiveGain(0.085);
    if (peak <= 0) return;

    try {
      const {ctx, destination} = bus;
      const now = ctx.currentTime;
      const fanfare = [
        {hz: 523.25, t: 0, dur: 0.16},
        {hz: 659.25, t: 0.11, dur: 0.16},
        {hz: 783.99, t: 0.22, dur: 0.18},
        {hz: 1046.5, t: 0.34, dur: 0.42},
      ];
      for (const note of fanfare) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note.hz, now + note.t);
        gain.gain.setValueAtTime(0.0001, now + note.t);
        gain.gain.linearRampToValueAtTime(peak, now + note.t + 0.02);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + note.t + note.dur,
        );
        osc.connect(gain);
        gain.connect(destination);
        osc.start(now + note.t);
        osc.stop(now + note.t + note.dur + 0.02);
      }
    } catch {
      // Safe no-op
    }
  }

  public dispose(): void {
    if (this.duckReleaseTimer !== null) {
      clearTimeout(this.duckReleaseTimer);
      this.duckReleaseTimer = null;
    }
    this.manualTtsActive = false;
    this.ttsDuckUntilMs = 0;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const tugStadiumSfx = new TugStadiumSfxEngine();
