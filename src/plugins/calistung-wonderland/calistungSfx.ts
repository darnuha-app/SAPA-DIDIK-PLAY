import {gameSfx} from '../../sdk';

type AudioCtxCtor = typeof AudioContext;

class CalistungSfx {
  private ctx: AudioContext | null = null;

  private ensureCtx(): AudioContext | null {
    if (gameSfx.isMuted()) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const win = window as Window & {webkitAudioContext?: AudioCtxCtor};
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

  private playTone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'triangle',
    offset = 0,
    endFreq?: number,
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, endFreq),
          now + duration,
        );
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors gracefully
    }
  }

  playSyllablePop(step = 0): void {
    const scale = [523.25, 587.33, 659.25, 783.99, 880];
    const freq = scale[step % scale.length];
    this.playTone(freq, 0.14, 0.13, 'triangle', 0, freq * 1.12);
  }

  playCountChime(count: number): void {
    const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
    const idx = Math.max(0, count - 1) % scale.length;
    this.playTone(scale[idx], 0.18, 0.14, 'triangle', 0);
  }

  playGentleBoing(): void {
    this.playTone(280, 0.22, 0.11, 'sine', 0, 390);
    this.playTone(390, 0.18, 0.09, 'sine', 0.09, 260);
  }

  playStrokeSparkle(): void {
    this.playTone(659.25, 0.15, 0.11, 'triangle', 0);
    this.playTone(880, 0.18, 0.12, 'triangle', 0.07);
    this.playTone(1046.5, 0.24, 0.12, 'sine', 0.14);
  }

  playGiftOpen(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.28, 0.12, 'triangle', idx * 0.065);
    });
  }
}

export const calistungSfx = new CalistungSfx();
