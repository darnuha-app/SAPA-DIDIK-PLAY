/**
 * Shared 0 KB Web Audio API Synthesizer for ALL SapaDidik Play games (20+ plugins).
 * Runs 100% offline with zero audio asset downloads, separate SFX mute toggle,
 * and graceful fallback whenever browser autoplay policies block AudioContext.
 */

const SFX_MUTE_STORAGE_KEY = 'sapadidik_sfx_muted_v1';

type AudioContextConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {webkitAudioContext?: AudioContextConstructor};
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

class GameSfxSynth {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private listeners = new Set<(muted: boolean) => void>();

  constructor() {
    this.muted = this.readPersistedMute();
  }

  private readPersistedMute(): boolean {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(SFX_MUTE_STORAGE_KEY) === '1';
      }
    } catch {
      // Ignore restricted storage contexts
    }
    return false;
  }

  private writePersistedMute(next: boolean): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SFX_MUTE_STORAGE_KEY, next ? '1' : '0');
      }
    } catch {
      // Ignore restricted storage contexts
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    if (this.muted === next) return;
    this.muted = next;
    this.writePersistedMute(next);
    for (const listener of this.listeners) {
      listener(this.muted);
    }
  }

  public toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public subscribeMute(listener: (muted: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const Ctor = getAudioContextConstructor();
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

  private scheduleTone(
    ctx: AudioContext,
    params: {
      frequency: number;
      endFrequency?: number;
      startOffset: number;
      duration: number;
      volume: number;
      type: OscillatorType;
    },
  ): void {
    try {
      const now = ctx.currentTime + params.startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = params.type;
      osc.frequency.setValueAtTime(params.frequency, now);
      if (params.endFrequency !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, params.endFrequency),
          now + params.duration,
        );
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(params.volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + params.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + params.duration + 0.02);
    } catch {
      // Never crash gameplay on audio scheduling errors
    }
  }

  /** Soft tactile tap sound for UI buttons */
  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleTone(ctx, {
      frequency: 520,
      endFrequency: 440,
      startOffset: 0,
      duration: 0.05,
      volume: 0.08,
      type: 'triangle',
    });
  }

  /** Cheerful ascending school chime for a correct answer */
  public playCorrect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    notes.forEach((freq, idx) => {
      this.scheduleTone(ctx, {
        frequency: freq,
        startOffset: idx * 0.075,
        duration: 0.22,
        volume: 0.14,
        type: 'triangle',
      });
    });
  }

  /** Gentle, warm, non-shaming wooden marimba tap for an incorrect answer (never harsh buzzer) */
  public playWrong(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleTone(ctx, {
      frequency: 311.13, // Eb4 soft tone
      endFrequency: 261.63, // C4 gentle landing
      startOffset: 0,
      duration: 0.24,
      volume: 0.11,
      type: 'sine',
    });
  }

  /** Rhythmic low tug/step pulse when rope or game piece advances */
  public playPullStep(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleTone(ctx, {
      frequency: 165,
      endFrequency: 92,
      startOffset: 0,
      duration: 0.13,
      volume: 0.16,
      type: 'sine',
    });
    this.scheduleTone(ctx, {
      frequency: 330,
      endFrequency: 240,
      startOffset: 0.04,
      duration: 0.1,
      volume: 0.06,
      type: 'triangle',
    });
  }

  /** Joyful 4-note school celebration fanfare for the Podium screen */
  public playPodiumFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const melody = [
      {freq: 523.25, offset: 0, dur: 0.16, vol: 0.13}, // C5
      {freq: 659.25, offset: 0.13, dur: 0.16, vol: 0.13}, // E5
      {freq: 783.99, offset: 0.26, dur: 0.18, vol: 0.14}, // G5
      {freq: 1046.5, offset: 0.42, dur: 0.55, vol: 0.16}, // C6
      {freq: 783.99, offset: 0.42, dur: 0.55, vol: 0.09}, // G5 harmony
      {freq: 659.25, offset: 0.42, dur: 0.55, vol: 0.08}, // E5 harmony
    ];
    for (const note of melody) {
      this.scheduleTone(ctx, {
        frequency: note.freq,
        startOffset: note.offset,
        duration: note.dur,
        volume: note.vol,
        type: 'triangle',
      });
    }
  }
}

export const gameSfx = new GameSfxSynth();
