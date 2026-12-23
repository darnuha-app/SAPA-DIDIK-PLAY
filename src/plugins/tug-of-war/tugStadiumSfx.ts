import {gameSfx} from '../../core/games/sfxSynth';

/**
 * Dedicated 0 KB Web Audio Stadion SFX Synthesizer for Tarik Tambang 3D.
 * Respects shared `gameSfx.isMuted()` seamlessly with zero external audio downloads.
 */
class TugStadiumSfxEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (gameSfx.isMuted() || typeof window === 'undefined') return null;
    try {
      const win = window as Window & {
        webkitAudioContext?: typeof AudioContext;
      };
      const Ctor = window.AudioContext ?? win.webkitAudioContext;
      if (!Ctor) return null;
      if (!this.ctx) {
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** Referee sports whistle (pea-trilled dual-oscillator) on Match Start or Victory */
  public playRefereeWhistle(kind: 'start' | 'victory'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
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

        // Classic pea whistle flutter
        lfo.frequency.setValueAtTime(38, now + b.offset);
        lfoGain.gain.setValueAtTime(95, now + b.offset);
        lfo.connect(lfoGain);
        lfoGain.connect(osc1.frequency);

        master.gain.setValueAtTime(0.0001, now + b.offset);
        master.gain.linearRampToValueAtTime(0.075, now + b.offset + 0.02);
        master.gain.setValueAtTime(0.07, now + b.offset + b.dur - 0.04);
        master.gain.exponentialRampToValueAtTime(0.0001, now + b.offset + b.dur);

        osc1.connect(master);
        osc2.connect(master);
        master.connect(ctx.destination);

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
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const startHz = 115 + tensionRatio * 55;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(startHz * 0.62, now + 0.19);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360 + tensionRatio * 220, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.24);
    } catch {
      // Safe no-op
    }
  }

  /** Filtered procedural stadium crowd cheer swell when near victory or winning */
  public playCrowdCheer(intensity: 'tension' | 'victory'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const duration = intensity === 'victory' ? 1.15 : 0.62;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish crowd wash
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
      const peak = intensity === 'victory' ? 0.14 : 0.08;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + duration * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      source.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(ctx.destination);

      source.start(now);
      source.stop(now + duration + 0.02);
    } catch {
      // Safe no-op
    }
  }
}

export const tugStadiumSfx = new TugStadiumSfxEngine();
