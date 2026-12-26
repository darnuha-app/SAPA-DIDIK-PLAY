import {useEffect, useState} from 'react';

export interface KtdViewportMetrics {
  readonly width: number;
  readonly height: number;
  readonly isCoarsePointer: boolean;
}

export interface KtdLandscapeAttemptResult {
  readonly enteredFullscreen: boolean;
  readonly lockedOrientation: boolean;
  readonly note: string | null;
}

type FullscreenCapableElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type OrientationLockable = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'any') => Promise<void>;
  unlock?: () => void;
};

/**
 * Pure portrait check safe against invalid or zero dimensions.
 */
export function isKtdPortraitViewport(width: number, height: number): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return false;
  }
  return height > width;
}

/**
 * Identifies phones & compact handheld devices where active gameplay should
 * request fullscreen + landscape orientation without hijacking desktop/IFP screens.
 */
export function isKtdCompactTouchViewport(metrics: KtdViewportMetrics): boolean {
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
 * Identifies compact mobile landscape screens (e.g. 640x360 .. 932x430)
 * where compact HUD, popovers, and modal geometry should apply.
 */
export function isKtdMobileLandscape(metrics: KtdViewportMetrics): boolean {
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
  if (metrics.height <= 500) {
    return true;
  }
  return metrics.isCoarsePointer && metrics.width < 1024 && metrics.height <= 600;
}

/**
 * Identifies compact mobile portrait phone screens (e.g. 360x640 .. 430x932)
 * where Lobby stays freely usable with a subtle auto-landscape battle hint.
 */
export function isKtdMobilePortrait(metrics: KtdViewportMetrics): boolean {
  return (
    isKtdPortraitViewport(metrics.width, metrics.height) &&
    isKtdCompactTouchViewport(metrics)
  );
}

/**
 * Determines whether `LandscapeGuard` should protect the active battle arena.
 * Per Option 1: Lobby & Victory/Defeat remain freely usable in both Portrait & Landscape
 * (`isArenaActive === false`), while active Prep/Wave battle locks to Landscape on phones.
 */
export function shouldActivateKtdLandscapeGuard(
  metrics: KtdViewportMetrics,
  isArenaActive: boolean,
): boolean {
  if (!isArenaActive) {
    return false;
  }
  if (!isKtdPortraitViewport(metrics.width, metrics.height)) {
    return false;
  }
  return metrics.width < 900;
}

/**
 * Returns true when clicking "Mulai Pertahanan" / "Main Lagi" should automatically
 * request fullscreen + landscape orientation lock (strictly on phones / compact portrait devices).
 */
export function shouldAutoRequestKtdLandscapeOnStart(
  metrics: KtdViewportMetrics,
): boolean {
  return (
    isKtdCompactTouchViewport(metrics) ||
    (isKtdPortraitViewport(metrics.width, metrics.height) && metrics.width < 900)
  );
}

export function readKtdViewportMetrics(): KtdViewportMetrics {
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

export function isKtdDocumentFullscreen(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const doc = document as Document & {webkitFullscreenElement?: Element | null};
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

/**
 * Best-effort user-gesture Fullscreen + Landscape Orientation Lock.
 * Safely catches rejections on iOS Safari, WebViews, or OS rotation lock
 * so there is NEVER an unhandled promise rejection.
 */
export async function tryEnterKtdLandscapeFullscreen(
  targetEl?: HTMLElement | null,
): Promise<KtdLandscapeAttemptResult> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {enteredFullscreen: false, lockedOrientation: false, note: null};
  }

  let enteredFullscreen = isKtdDocumentFullscreen();
  let lockedOrientation = false;

  const element = (targetEl ?? document.documentElement) as FullscreenCapableElement | null;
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
      enteredFullscreen = isKtdDocumentFullscreen();
    }
  }

  try {
    const orientation = window.screen?.orientation as OrientationLockable | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      lockedOrientation = true;
    }
  } catch {
    lockedOrientation = false;
  }

  const stillPortrait = isKtdPortraitViewport(window.innerWidth, window.innerHeight);
  const note =
    !lockedOrientation && stillPortrait
      ? 'Browser ini belum mendukung putar otomatis. Nonaktifkan kunci rotasi di HP lalu miringkan perangkat ke posisi mendatar.'
      : null;

  return {
    enteredFullscreen,
    lockedOrientation,
    note,
  };
}

/**
 * Safely releases orientation lock and exits fullscreen (only if managed by Benteng Penjaga).
 */
export async function exitKtdLandscapeFullscreenSafely(
  shouldExitFullscreen: boolean,
): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      const orientation = window.screen?.orientation as OrientationLockable | undefined;
      if (orientation && typeof orientation.unlock === 'function') {
        orientation.unlock();
      }
    } catch {
      // Safe no-op on browsers without orientation unlock support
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

export function useKtdViewport(isArenaActive: boolean): {
  readonly metrics: KtdViewportMetrics;
  readonly isPortraitGuardActive: boolean;
  readonly isMobileLandscape: boolean;
  readonly isMobilePortrait: boolean;
  readonly isCompactPhone: boolean;
  readonly isFullscreen: boolean;
} {
  const [metrics, setMetrics] = useState<KtdViewportMetrics>(() =>
    readKtdViewportMetrics(),
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    isKtdDocumentFullscreen(),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncViewport = () => {
      setMetrics(readKtdViewportMetrics());
      setIsFullscreen(isKtdDocumentFullscreen());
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

  return {
    metrics,
    isPortraitGuardActive: shouldActivateKtdLandscapeGuard(metrics, isArenaActive),
    isMobileLandscape: isKtdMobileLandscape(metrics),
    isMobilePortrait: isKtdMobilePortrait(metrics),
    isCompactPhone: isKtdCompactTouchViewport(metrics),
    isFullscreen,
  };
}
