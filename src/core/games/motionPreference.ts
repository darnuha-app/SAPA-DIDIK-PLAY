/**
 * Shared Reduced-Motion preference utility for SapaDidik Play (Core Game Utilities).
 * Reusable across all 20+ games: respects OS/browser `prefers-reduced-motion: reduce`
 * by default, while allowing teachers to toggle "Kurangi Animasi" per device
 * (especially useful on older Android IFP boards) with instant reactivity.
 */

const STORAGE_KEY = 'sapadidik_reduce_motion';

type MotionListener = (reduced: boolean) => void;

class SharedMotionPreference {
  private reduced: boolean;
  private listeners: Set<MotionListener> = new Set();

  constructor() {
    this.reduced = this.readInitialPreference();
  }

  private readInitialPreference(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === '1') return true;
      if (stored === '0') return false;
    } catch {
      // Ignore storage access restriction
    }

    try {
      if (typeof window.matchMedia === 'function') {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }
    } catch {
      // Ignore matchMedia failure
    }

    return false;
  }

  isReduced(): boolean {
    return this.reduced;
  }

  setReduced(next: boolean): void {
    if (this.reduced === next) return;
    this.reduced = next;
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      }
    } catch {
      // Ignore storage failure
    }
    this.listeners.forEach((cb) => cb(this.reduced));
  }

  toggleReduced(): boolean {
    this.setReduced(!this.reduced);
    return this.reduced;
  }

  subscribe(listener: MotionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const gameMotion = new SharedMotionPreference();
