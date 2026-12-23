import {gameSfx} from '../../sdk';
import type {HoleTierLevel} from './cityObjects';

const SWALLOW_RATE_LIMIT_MS = 65;
const PENTATONIC_RATIOS = [1, 1.125, 1.25, 1.5, 1.667, 2.0, 2.25, 2.5];

type AudioContextCtor = typeof AudioContext;

function getAudioCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {webkitAudioContext?: AudioContextCtor};
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Dedicated 0 KB Web Audio Synthesizer for Game 19: Lubang Penyerap Raksasa!
 * - 65ms rate-limited rising-pitch bloop/gulp on consecutive swallows
 * - Celebratory Tier-Up arpeggio fanfare
 * - Playful mud squelch & polite Bot-bump boing
 * Respects global `gameSfx.isMuted()` automatically.
 */
class HoleAbsorbSfxSynth {
  private ctx: AudioContext | null = null;
  private lastSwallowMs = 0;
  private swallowComboPitch = 0;

  private ensureCtx(): AudioContext | null {
    if (gameSfx.isMuted()) return null;
    try {
      if (!this.ctx) {
        const Ctor = getAudioCtor();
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
    startFreq: number;
    endFreq: number;
    offsetSec: number;
    durationSec: number;
    volume: number;
    type: OscillatorType;
  }): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + params.offsetSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = params.type;
      osc.frequency.setValueAtTime(Math.max(40, params.startFreq), now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, params.endFreq),
        now + params.durationSec,
      );

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(params.volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + params.durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + params.durationSec + 0.02);
    } catch {
      // Never interrupt gameplay on audio failure
    }
  }

  /** Rising-pitch joyful gulp/bloop rate-limited to >= 65ms */
  public playSwallowBloop(tier: HoleTierLevel, nowMs = performance.now()): void {
    if (nowMs - this.lastSwallowMs < SWALLOW_RATE_LIMIT_MS) return;

    // Reset rising combo pitch if > 1.2s passed since last swallow
    if (nowMs - this.lastSwallowMs > 1200) {
      this.swallowComboPitch = 0;
    } else {
      this.swallowComboPitch = (this.swallowComboPitch + 1) % PENTATONIC_RATIOS.length;
    }
    this.lastSwallowMs = nowMs;

    const ratio = PENTATONIC_RATIOS[this.swallowComboPitch];
    const baseHz = tier === 4 ? 190 : tier === 3 ? 235 : tier === 2 ? 290 : 340;
    const startHz = baseHz * ratio;
    const endHz = startHz * 1.48;

    this.playTone({
      startFreq: startHz,
      endFreq: endHz,
      offsetSec: 0,
      durationSec: tier >= 3 ? 0.14 : 0.095,
      volume: tier >= 3 ? 0.14 : 0.11,
      type: 'sine',
    });
    if (tier >= 3) {
      // Extra satisfying deep bass thump when gulping buses/houses/skyscrapers!
      this.playTone({
        startFreq: 135,
        endFreq: 72,
        offsetSec: 0.02,
        durationSec: 0.14,
        volume: 0.12,
        type: 'triangle',
      });
    }
  }

  /** Celebratory Tier-Up evolution fanfare */
  public playTierUpFanfare(newTier: HoleTierLevel): void {
    const shift = 1 + (newTier - 2) * 0.12;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((hz, idx) => {
      this.playTone({
        startFreq: hz * shift,
        endFreq: hz * shift * 1.03,
        offsetSec: idx * 0.065,
        durationSec: idx === notes.length - 1 ? 0.34 : 0.14,
        volume: 0.13,
        type: 'triangle',
      });
    });
  }

  /** Shimmering Golden Magnet activation chime */
  public playMagnetActivate(): void {
    this.playTone({
      startFreq: 523.25,
      endFreq: 783.99,
      offsetSec: 0,
      durationSec: 0.18,
      volume: 0.1,
      type: 'sine',
    });
    this.playTone({
      startFreq: 783.99,
      endFreq: 1046.5,
      offsetSec: 0.08,
      durationSec: 0.22,
      volume: 0.1,
      type: 'triangle',
    });
  }

  /** Playful, non-harsh mud puddle slow squelch */
  public playMudSquelch(): void {
    this.playTone({
      startFreq: 210,
      endFreq: 105,
      offsetSec: 0,
      durationSec: 0.15,
      volume: 0.11,
      type: 'sine',
    });
    this.playTone({
      startFreq: 150,
      endFreq: 230,
      offsetSec: 0.05,
      durationSec: 0.11,
      volume: 0.07,
      type: 'triangle',
    });
  }

  /** Polite rubbery bounce when bumping Bot Rival hole */
  public playPoliteBump(): void {
    this.playTone({
      startFreq: 240,
      endFreq: 360,
      offsetSec: 0,
      durationSec: 0.11,
      volume: 0.1,
      type: 'sine',
    });
  }
}

export const holeSfx = new HoleAbsorbSfxSynth();
