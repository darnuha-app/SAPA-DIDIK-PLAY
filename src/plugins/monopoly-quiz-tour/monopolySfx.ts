import {gameSfx} from '../../sdk';

/**
 * Tactile 0 KB Web Audio API Synthesizer tailored for Monopoli Keliling Nusantara!
 * Automatically respects global `gameSfx.isMuted()` and fails safely offline.
 */

type AudioContextCtor = typeof AudioContext;

class MonopolySfxSynth {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (gameSfx.isMuted()) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const win = window as Window & {webkitAudioContext?: AudioContextCtor};
        const Ctor = window.AudioContext ?? win.webkitAudioContext;
        if (!Ctor) return null;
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

  private playTone(params: {
    freq: number;
    endFreq?: number;
    delay?: number;
    duration: number;
    volume: number;
    type?: OscillatorType;
  }): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + (params.delay ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = params.type ?? 'triangle';
      osc.frequency.setValueAtTime(params.freq, now);
      if (params.endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(30, params.endFreq),
          now + params.duration,
        );
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(params.volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + params.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + params.duration + 0.02);
    } catch {
      // Never interrupt gameplay on audio scheduling error
    }
  }

  /** Wooden dice tumble ticks over ~600ms with organic pitch micro-variation */
  public playDiceTumble(isDoubleDice: boolean): void {
    const hits = isDoubleDice ? 7 : 5;
    for (let i = 0; i < hits; i += 1) {
      const jitter = 0.96 + ((i * 37) % 9) * 0.01;
      const baseFreq = (isDoubleDice ? 360 + i * 38 : 280 + i * 26) * jitter;
      this.playTone({
        freq: baseFreq,
        endFreq: baseFreq * 0.65,
        delay: i * 0.085,
        duration: 0.055,
        volume: 0.09,
        type: 'triangle',
      });
    }
    // Crisp final settle click
    this.playTone({
      freq: isDoubleDice ? 660 : 520,
      endFreq: isDoubleDice ? 880 : 640,
      delay: hits * 0.085 + 0.05,
      duration: 0.14,
      volume: 0.12,
      type: 'sine',
    });
    if (isDoubleDice) {
      this.playDoubleDiceSpark();
    }
  }

  /** Bright electric-blue shimmer arpeggio when 3x Combo Double Dice activates */
  public playDoubleDiceSpark(): void {
    [587.33, 880.0, 1174.66, 1567.98].forEach((freq, idx) => {
      this.playTone({
        freq,
        endFreq: freq * 1.03,
        delay: 0.06 + idx * 0.05,
        duration: 0.16,
        volume: 0.08,
        type: 'sine',
      });
    });
  }

  /** Ascending pentatonic kalimba/marimba hop note per tile step */
  public playPawnHop(stepIndex: number): void {
    const pentatonic = [
      392.0, // G4
      440.0, // A4
      523.25, // C5
      587.33, // D5
      659.25, // E5
      783.99, // G5
      880.0, // A5
      1046.5, // C6
    ];
    const freq = pentatonic[stepIndex % pentatonic.length];
    this.playTone({
      freq,
      endFreq: freq * 1.04,
      duration: 0.11,
      volume: 0.11,
      type: 'sine',
    });
    this.playTone({
      freq: freq * 2,
      delay: 0.01,
      duration: 0.06,
      volume: 0.035,
      type: 'triangle',
    });
  }

  /** Joyful monument construction chime scaled to Level 1, 2, or 3 */
  public playMonumentBuild(level: 1 | 2 | 3): void {
    const chords: Record<1 | 2 | 3, number[]> = {
      1: [523.25, 659.25, 783.99],
      2: [523.25, 659.25, 783.99, 987.77],
      3: [523.25, 659.25, 783.99, 1046.5, 1318.5],
    };
    chords[level].forEach((freq, idx) => {
      this.playTone({
        freq,
        delay: idx * 0.07,
        duration: idx === chords[level].length - 1 ? 0.36 : 0.18,
        volume: 0.12,
        type: 'triangle',
      });
    });
  }

  /** Majestic 5-note golden fanfare when completing a 3-city Region Set (+300 Skor) */
  public playRegionSetFanfare(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
      this.playTone({
        freq,
        delay: idx * 0.075,
        duration: idx === 4 ? 0.48 : 0.22,
        volume: 0.13,
        type: idx === 4 ? 'sine' : 'triangle',
      });
    });
  }

  /** Twinkling celebration chime on Lv 3 Festival bonus or Surprise Card flip */
  public playFestivalChime(): void {
    [783.99, 1046.5, 1318.51, 1567.98].forEach((freq, idx) => {
      this.playTone({
        freq,
        delay: idx * 0.055,
        duration: 0.18,
        volume: 0.09,
        type: 'sine',
      });
    });
  }

  /** Coin clink burst on START crossing, surprise bonus, or friendly visit */
  public playCoinShower(): void {
    [987.77, 1318.51, 1567.98].forEach((freq, idx) => {
      this.playTone({
        freq,
        delay: idx * 0.055,
        duration: 0.14,
        volume: 0.09,
        type: 'sine',
      });
    });
  }

  /** Gentle swoosh for Airport cross-board flight */
  public playAirportFlight(): void {
    this.playTone({
      freq: 320,
      endFreq: 760,
      duration: 0.35,
      volume: 0.1,
      type: 'sine',
    });
    this.playTone({
      freq: 760,
      endFreq: 480,
      delay: 0.32,
      duration: 0.28,
      volume: 0.08,
      type: 'triangle',
    });
  }
}

export const monopolySfx = new MonopolySfxSynth();
