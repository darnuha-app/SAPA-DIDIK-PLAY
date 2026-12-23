import {gameSfx} from '../../sdk';
import type {LccRoundId} from './engine';

/**
 * Dedicated 0 KB Web Audio API Broadcast TV Show SFX Synthesizer
 * for Game 28 (Platinum Stage): Panggung Juara Cerdas Cermat 3D!
 *
 * - 100% procedural Web Audio oscillators & filtered noise (zero external audio files / zero 404s)
 * - Automatically respects the global `gameSfx.isMuted()` mute state
 * - Enforces Principle #3: Zero harsh buzzer & zero shaming sounds
 */
class LccStageSfxEngine {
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

  private playTone(
    ctx: AudioContext,
    params: {
      freq: number;
      endFreq?: number;
      offset: number;
      dur: number;
      vol: number;
      type: OscillatorType;
      attack?: number;
    },
  ): void {
    try {
      const now = ctx.currentTime + params.offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const attack = params.attack ?? 0.012;

      osc.type = params.type;
      osc.frequency.setValueAtTime(params.freq, now);
      if (params.endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, params.endFreq),
          now + params.dur,
        );
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(params.vol, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + params.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + params.dur + 0.03);
    } catch {
      // Safe no-op on restricted audio contexts
    }
  }

  /** Distinct crystal-harmonic TV quiz desk bell per team (Teams 1..7) */
  public playBuzzerPress(teamIndex: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Pentatonic-bright broadcast bell pitches for Teams 1..7
    const basePitches = [587.33, 659.25, 739.99, 783.99, 880.0, 987.77, 1046.5];
    const idx = Math.max(0, Math.min(basePitches.length - 1, teamIndex));
    const root = basePitches[idx];

    this.playTone(ctx, {
      freq: root,
      offset: 0,
      dur: 0.34,
      vol: 0.14,
      type: 'triangle',
      attack: 0.006,
    });
    this.playTone(ctx, {
      freq: root * 1.5,
      offset: 0.01,
      dur: 0.24,
      vol: 0.075,
      type: 'sine',
      attack: 0.006,
    });
    this.playTone(ctx, {
      freq: root * 2,
      offset: 0,
      dur: 0.16,
      vol: 0.045,
      type: 'sine',
      attack: 0.004,
    });
  }

  /** Luminous broadcast "Bel Terbuka!" chime when MC or timer opens buzzers */
  public playMcOpenBuzzer(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, {
      freq: 523.25,
      offset: 0,
      dur: 0.15,
      vol: 0.11,
      type: 'triangle',
    });
    this.playTone(ctx, {
      freq: 783.99,
      offset: 0.09,
      dur: 0.26,
      vol: 0.13,
      type: 'triangle',
    });
  }

  /** Soft mechanical release click for zero-penalty Reset Bel Teknis */
  public playResetBuzzer(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, {
      freq: 420,
      endFreq: 540,
      offset: 0,
      dur: 0.11,
      vol: 0.08,
      type: 'sine',
    });
  }

  /** Rich TV quiz show major-9th celebration chord on correct answer */
  public playCorrectReveal(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [
      {freq: 523.25, offset: 0, dur: 0.24, vol: 0.12}, // C5
      {freq: 659.25, offset: 0.06, dur: 0.28, vol: 0.12}, // E5
      {freq: 783.99, offset: 0.12, dur: 0.32, vol: 0.13}, // G5
      {freq: 1046.5, offset: 0.19, dur: 0.45, vol: 0.14}, // C6
      {freq: 1174.66, offset: 0.23, dur: 0.42, vol: 0.07}, // D6 shimmer
    ];
    for (const n of notes) {
      this.playTone(ctx, {
        freq: n.freq,
        offset: n.offset,
        dur: n.dur,
        vol: n.vol,
        type: 'triangle',
      });
    }
  }

  /** Warm, non-shaming studio marimba cue on wrong answer (ZERO harsh buzzer) */
  public playWrongGentle(hasPenalty: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, {
      freq: 349.23, // F4
      endFreq: 311.13, // Eb4
      offset: 0,
      dur: 0.2,
      vol: 0.1,
      type: 'sine',
    });
    this.playTone(ctx, {
      freq: hasPenalty ? 261.63 : 293.66, // C4 or D4 soft landing
      endFreq: hasPenalty ? 233.08 : 261.63,
      offset: 0.14,
      dur: 0.28,
      vol: 0.09,
      type: 'sine',
    });
  }

  /** Relay swoosh & pitch lift for "🔁 SOAL DILEMPAR!" */
  public playLemparanThrow(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, {
      freq: 320,
      endFreq: 680,
      offset: 0,
      dur: 0.22,
      vol: 0.1,
      type: 'sine',
    });
    this.playTone(ctx, {
      freq: 680,
      offset: 0.18,
      dur: 0.24,
      vol: 0.1,
      type: 'triangle',
    });
  }

  /** Broadcast TV show brass-synth stinger for Round Bumpers (Wajib / Lemparan / Rebutan / Sudden Death) */
  public playRoundBumper(roundId: LccRoundId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Low timpani pulse
    this.playTone(ctx, {
      freq: 130.81,
      endFreq: 72,
      offset: 0,
      dur: 0.34,
      vol: 0.16,
      type: 'sine',
      attack: 0.008,
    });

    const fanfares: Record<LccRoundId, number[]> = {
      wajib: [392.0, 523.25, 659.25, 783.99],
      lemparan: [440.0, 554.37, 659.25, 880.0],
      rebutan: [523.25, 659.25, 783.99, 1046.5],
      tiebreaker: [587.33, 739.99, 880.0, 1174.66],
    };
    const chord = fanfares[roundId];
    chord.forEach((freq, idx) => {
      this.playTone(ctx, {
        freq,
        offset: 0.06 + idx * 0.08,
        dur: idx === chord.length - 1 ? 0.55 : 0.22,
        vol: idx === chord.length - 1 ? 0.13 : 0.1,
        type: 'triangle',
      });
    });
  }

  /** Tactile shimmering sweep when picking a 3D Envelope A..G */
  public playEnvelopeOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const arpeggio = [587.33, 739.99, 880.0, 1174.66];
    arpeggio.forEach((freq, idx) => {
      this.playTone(ctx, {
        freq,
        offset: idx * 0.055,
        dur: 0.26,
        vol: 0.095,
        type: 'sine',
      });
    });
  }

  /** Subtle TV studio countdown clock pulse */
  public playCountdownTick(urgent: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, {
      freq: urgent ? 880 : 620,
      endFreq: urgent ? 740 : 560,
      offset: 0,
      dur: urgent ? 0.075 : 0.05,
      vol: urgent ? 0.095 : 0.055,
      type: urgent ? 'triangle' : 'sine',
      attack: 0.004,
    });
  }

  /** Grand championship TV gala fanfare for the final Podium ceremony */
  public playChampionFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sequence = [
      {freq: 523.25, offset: 0.0, dur: 0.18, vol: 0.13}, // C5
      {freq: 659.25, offset: 0.14, dur: 0.18, vol: 0.13}, // E5
      {freq: 783.99, offset: 0.28, dur: 0.2, vol: 0.14}, // G5
      {freq: 1046.5, offset: 0.44, dur: 0.72, vol: 0.16}, // C6
      {freq: 783.99, offset: 0.44, dur: 0.72, vol: 0.09}, // G5
      {freq: 659.25, offset: 0.44, dur: 0.72, vol: 0.08}, // E5
      {freq: 1318.51, offset: 0.62, dur: 0.56, vol: 0.085}, // E6 sparkle
      {freq: 1567.98, offset: 0.76, dur: 0.52, vol: 0.07}, // G6 sparkle
    ];
    for (const note of sequence) {
      this.playTone(ctx, {
        freq: note.freq,
        offset: note.offset,
        dur: note.dur,
        vol: note.vol,
        type: 'triangle',
      });
    }
  }
}

export const lccStageSfx = new LccStageSfxEngine();
