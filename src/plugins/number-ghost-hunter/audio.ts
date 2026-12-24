import {gameSfx} from '../../sdk';
import type {GhostHunterSfxEventType} from './types';

type AudioContextCtor = typeof AudioContext;

function getAudioCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {webkitAudioContext?: AudioContextCtor};
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Dedicated Web Audio API procedural synthesizer for Pemburu Hantu Angka (Spec §9).
 * - Syncs with SapaDidik Play global mute (`gameSfx.isMuted()`) + local toggle.
 * - Zero audio asset download; auto-resumes on first user touch/pointer interaction.
 * - Gentle, non-jumpscare acoustic design safe for SD Friendly Mode.
 */
class GhostHunterAudioSynth {
  private ctx: AudioContext | null = null;
  private localEnabled = true;

  public setLocalEnabled(enabled: boolean): void {
    this.localEnabled = enabled;
  }

  public isAudioActive(): boolean {
    return this.localEnabled && !gameSfx.isMuted();
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.isAudioActive()) return null;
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

  private tone(
    ctx: AudioContext,
    opts: {
      freq: number;
      endFreq?: number;
      offset?: number;
      dur: number;
      vol: number;
      type: OscillatorType;
    },
  ): void {
    try {
      const now = ctx.currentTime + (opts.offset ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = opts.type;
      osc.frequency.setValueAtTime(opts.freq, now);
      if (opts.endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(24, opts.endFreq),
          now + opts.dur,
        );
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(opts.vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + opts.dur + 0.02);
    } catch {
      // Never throw on Web Audio scheduling edge cases
    }
  }

  /** sfx_tap — crisp tactile keypad tap */
  public playTap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, {
      freq: 560,
      endFreq: 420,
      dur: 0.055,
      vol: 0.08,
      type: 'triangle',
    });
  }

  /** sfx_seal — radiant crystalline Light Seal chime scaling subtly with combo */
  public playSeal(combo = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const pitchBoost = 1 + Math.min(6, Math.max(0, combo - 1)) * 0.045;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((base, idx) => {
      this.tone(ctx, {
        freq: base * pitchBoost,
        offset: idx * 0.055,
        dur: 0.22,
        vol: idx === 3 ? 0.13 : 0.1,
        type: 'triangle',
      });
    });
  }

  /** sfx_armor_crack — resonant wooden-stone armor break for Genderuwo / Boss */
  public playArmorCrack(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, {
      freq: 260,
      endFreq: 130,
      dur: 0.14,
      vol: 0.14,
      type: 'square',
    });
    this.tone(ctx, {
      freq: 620,
      endFreq: 880,
      offset: 0.04,
      dur: 0.16,
      vol: 0.09,
      type: 'triangle',
    });
  }

  /** sfx_warn — soft nocturnal woodblock pulse (never harsh jumpscare) */
  public playWarn(sdFriendly = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, {
      freq: sdFriendly ? 392 : 440,
      endFreq: sdFriendly ? 349.23 : 392,
      dur: 0.14,
      vol: sdFriendly ? 0.07 : 0.1,
      type: 'sine',
    });
  }

  /** sfx_miss — gentle warm wooden marimba descending tap (non-shaming) */
  public playMiss(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, {
      freq: 311.13,
      endFreq: 233.08,
      dur: 0.22,
      vol: 0.1,
      type: 'sine',
    });
  }

  /** sfx_beacon — Nusantara pentatonic Lampu Suar luminous swell */
  public playBeacon(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const pelogNotes = [440, 523.25, 587.33, 659.25, 880];
    pelogNotes.forEach((freq, idx) => {
      this.tone(ctx, {
        freq,
        offset: idx * 0.065,
        dur: 0.36,
        vol: 0.11,
        type: 'sine',
      });
    });
  }

  /** sfx_wave_clear — uplifting 3-note lantern chime between waves */
  public playWaveClear(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [587.33, 739.99, 880];
    notes.forEach((freq, idx) => {
      this.tone(ctx, {
        freq,
        offset: idx * 0.08,
        dur: 0.28,
        vol: 0.12,
        type: 'triangle',
      });
    });
  }

  /** sfx_victory / sfx_defeat — warm finale chord */
  public playFinale(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (victory) {
      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((freq, idx) => {
        this.tone(ctx, {
          freq,
          offset: idx * 0.11,
          dur: idx === 3 ? 0.55 : 0.2,
          vol: 0.13,
          type: 'triangle',
        });
      });
    } else {
      const gentleClose = [392, 349.23, 329.63];
      gentleClose.forEach((freq, idx) => {
        this.tone(ctx, {
          freq,
          offset: idx * 0.14,
          dur: 0.3,
          vol: 0.1,
          type: 'sine',
        });
      });
    }
  }

  public dispatchEvent(
    type: GhostHunterSfxEventType,
    opts?: {combo?: number; sdFriendly?: boolean},
  ): void {
    switch (type) {
      case 'sfx_tap':
        this.playTap();
        break;
      case 'sfx_seal':
        this.playSeal(opts?.combo ?? 1);
        break;
      case 'sfx_armor_crack':
        this.playArmorCrack();
        break;
      case 'sfx_warn':
        this.playWarn(opts?.sdFriendly ?? false);
        break;
      case 'sfx_miss':
        this.playMiss();
        break;
      case 'sfx_beacon':
        this.playBeacon();
        break;
      case 'sfx_wave_clear':
        this.playWaveClear();
        break;
      case 'sfx_victory':
        this.playFinale(true);
        break;
      case 'sfx_defeat':
        this.playFinale(false);
        break;
    }
  }
}

export const ghostHunterAudio = new GhostHunterAudioSynth();
