import {useEffect, useState} from 'react';
import type {TurnMode} from './engine';

export interface TugViewportMetrics {
  readonly width: number;
  readonly height: number;
  readonly isCoarsePointer: boolean;
}

export interface TugOrientationAttemptResult {
  readonly enteredFullscreen: boolean;
  readonly lockedOrientation: boolean;
  readonly note: string | null;
}

export interface TugOrientationPromptState {
  readonly visible: boolean;
  readonly urgency: 'strong' | 'soft';
  readonly headline: string;
  readonly description: string;
}

type FullscreenCapableElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type OrientationLockable = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'any') => Promise<void>;
  unlock?: () => void;
};

/**
 * Pure portrait viewport check guarded against invalid or zero dimensions.
 */
export function isTugPortraitViewport(width: number, height: number): boolean {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return false;
  }
  return height > width;
}

/**
 * Identifies phones & compact handheld devices where adaptive mobile layout
 * and fullscreen/landscape helpers should activate without affecting Desktop/IFP.
 */
export function isTugCompactPhone(metrics: TugViewportMetrics): boolean {
  const shortSide = Math.min(metrics.width, metrics.height);
  if (!Number.isFinite(shortSide) || shortSide <= 0) {
    return false;
  }
  if (shortSide < 520) {
    return true;
  }
  return metrics.isCoarsePointer && shortSide <= 560;
}

/**
 * Identifies compact mobile landscape screens (e.g. 640x360 .. 932x430).
 */
export function isTugMobileLandscape(metrics: TugViewportMetrics): boolean {
  if (
    !Number.isFinite(metrics.width) ||
    !Number.isFinite(metrics.height) ||
    metrics.width <= 0 ||
    metrics.height <= 0
  ) {
    return false;
  }
  if (metrics.height > metrics.width) {
    return false;
  }
  if (metrics.height <= 540) {
    return true;
  }
  return metrics.isCoarsePointer && metrics.width < 1024 && metrics.height <= 600;
}

/**
 * Identifies compact mobile portrait phone screens (e.g. 360x640 .. 430x932).
 */
export function isTugMobilePortrait(metrics: TugViewportMetrics): boolean {
  return (
    isTugPortraitViewport(metrics.width, metrics.height) &&
    isTugCompactPhone(metrics)
  );
}

/**
 * Adaptive Landscape-First orientation prompt decision:
 * - Never blocks Lobby or Podium (`isArenaActive === false`).
 * - Never activates on Desktop, Tablet Landscape, or IFP 65-86".
 * - On Phone Portrait during active match: shows a friendly prompt recommending Landscape
 *   (marked `strong` in Buzz 2-team mode, `soft` in Alternating / Teacher Pick),
 *   while allowing the user to dismiss and continue comfortably in Portrait.
 */
export function evaluateTugOrientationPrompt(params: {
  metrics: TugViewportMetrics;
  isArenaActive: boolean;
  turnMode: TurnMode;
  portraitDismissed: boolean;
}): TugOrientationPromptState {
  const {metrics, isArenaActive, turnMode, portraitDismissed} = params;
  if (!isArenaActive || portraitDismissed || !isTugMobilePortrait(metrics)) {
    return {
      visible: false,
      urgency: 'soft',
      headline: '',
      description: '',
    };
  }

  if (turnMode === 'buzz') {
    return {
      visible: true,
      urgency: 'strong',
      headline: 'Miringkan HP untuk Duel Rebutan Lebih Lega',
      description:
        'Pada Mode Rebutan 2 regu, layar mendatar (Landscape) menampilkan stadion 3D lebar dan tombol regu kiri-kanan jauh lebih nyaman disentuh.',
    };
  }

  return {
    visible: true,
    urgency: 'soft',
    headline: 'Lebih Seru dalam Layar Mendatar (Landscape)',
    description:
      'Putar HP ke posisi mendatar agar tarikan tali 3D dan pilihan jawaban tampil berdampingan lebih lega. Anda juga tetap bisa lanjut dalam mode tegak.',
  };
}

/**
 * Determines whether clicking "Mulai Bermain" should attempt automatic landscape fullscreen
 * strictly on phones in portrait or compact touch viewports.
 */
export function shouldAutoRequestTugFullscreenOnStart(
  metrics: TugViewportMetrics,
): boolean {
  return isTugCompactPhone(metrics);
}

export function readTugViewportMetrics(): TugViewportMetrics {
  if (typeof window === 'undefined') {
    return {width: 1280, height: 720, isCoarsePointer: false};
  }
  const width = Math.max(1, Math.round(window.innerWidth || 1280));
  const height = Math.max(1, Math.round(window.innerHeight || 720));
  const isCoarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  return {width, height, isCoarsePointer};
}

export function isTugDocumentFullscreen(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const doc = document as Document & {webkitFullscreenElement?: Element | null};
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

export function isTugFullscreenSupported(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const el = document.documentElement as FullscreenCapableElement | null;
  if (!el) return false;
  return (
    typeof el.requestFullscreen === 'function' ||
    typeof el.webkitRequestFullscreen === 'function'
  );
}

/**
 * Best-effort user-gesture Fullscreen + Landscape Orientation Lock.
 * Safely catches rejections on iOS Safari, WebViews, or OS rotation locks.
 */
export async function tryEnterTugLandscapeFullscreen(
  targetEl?: HTMLElement | null,
): Promise<TugOrientationAttemptResult> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {enteredFullscreen: false, lockedOrientation: false, note: null};
  }

  let enteredFullscreen = isTugDocumentFullscreen();
  let lockedOrientation = false;

  const element = (targetEl ??
    document.documentElement) as FullscreenCapableElement | null;
  if (!enteredFullscreen && element) {
    try {
      if (typeof element.requestFullscreen === 'function') {
        await element.requestFullscreen();
        enteredFullscreen = true;
      } else if (typeof element.webkitRequestFullscreen === 'function') {
        await Promise.resolve(element.webkitRequestFullscreen());
        enteredFullscreen = true;
      }
    } catch {
      enteredFullscreen = isTugDocumentFullscreen();
    }
  }

  try {
    const orientation = window.screen?.orientation as
      | OrientationLockable
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      lockedOrientation = true;
    }
  } catch {
    lockedOrientation = false;
  }

  const stillPortrait = isTugPortraitViewport(
    window.innerWidth,
    window.innerHeight,
  );
  const note =
    !lockedOrientation && stillPortrait
      ? 'Browser HP belum mendukung putar otomatis. Nonaktifkan kunci rotasi lalu miringkan HP, atau pilih "Tetap di Portrait".'
      : null;

  return {
    enteredFullscreen,
    lockedOrientation,
    note,
  };
}

/**
 * Safely releases orientation lock and exits fullscreen if currently active.
 */
export async function exitTugFullscreenSafely(
  shouldExitFullscreen: boolean,
): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      const orientation = window.screen?.orientation as
        | OrientationLockable
        | undefined;
      if (orientation && typeof orientation.unlock === 'function') {
        orientation.unlock();
      }
    } catch {
      // Safe no-op on browsers without orientation unlock
    }
  }

  if (shouldExitFullscreen && typeof document !== 'undefined') {
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (
        doc.webkitFullscreenElement &&
        typeof doc.webkitExitFullscreen === 'function'
      ) {
        await Promise.resolve(doc.webkitExitFullscreen());
      }
    } catch {
      // Safe no-op if already exited or blocked
    }
  }
}

export function useTugViewport(params: {
  isArenaActive: boolean;
  turnMode: TurnMode;
  portraitDismissed: boolean;
}): {
  readonly metrics: TugViewportMetrics;
  readonly isMobileLandscape: boolean;
  readonly isMobilePortrait: boolean;
  readonly isCompactPhone: boolean;
  readonly isFullscreen: boolean;
  readonly fullscreenSupported: boolean;
  readonly orientationPrompt: TugOrientationPromptState;
} {
  const {isArenaActive, turnMode, portraitDismissed} = params;
  const [metrics, setMetrics] = useState<TugViewportMetrics>(() =>
    readTugViewportMetrics(),
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    isTugDocumentFullscreen(),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncViewport = () => {
      setMetrics(readTugViewportMetrics());
      setIsFullscreen(isTugDocumentFullscreen());
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    document.addEventListener('fullscreenchange', syncViewport);
    document.addEventListener('webkitfullscreenchange', syncViewport);

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    mediaQuery?.addEventListener?.('change', syncViewport);

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      document.removeEventListener('fullscreenchange', syncViewport);
      document.removeEventListener('webkitfullscreenchange', syncViewport);
      mediaQuery?.removeEventListener?.('change', syncViewport);
    };
  }, []);

  const orientationPrompt = evaluateTugOrientationPrompt({
    metrics,
    isArenaActive,
    turnMode,
    portraitDismissed,
  });

  return {
    metrics,
    isMobileLandscape: isTugMobileLandscape(metrics),
    isMobilePortrait: isTugMobilePortrait(metrics),
    isCompactPhone: isTugCompactPhone(metrics),
    isFullscreen,
    fullscreenSupported: isTugFullscreenSupported(),
    orientationPrompt,
  };
}
