import {useEffect, useState} from 'react';

export interface ViewportMetrics {
  readonly width: number;
  readonly height: number;
  readonly isCoarsePointer: boolean;
}

export interface LandscapeAttemptResult {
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
export function isPortraitViewport(width: number, height: number): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return false;
  }
  return height > width;
}

/**
 * Identifies phones & compact handheld devices where arena should lock to landscape
 * without interfering with laptop/desktop/IFP browsers.
 */
export function isCompactTouchViewport(metrics: ViewportMetrics): boolean {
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
 * Determines whether the LandscapeGuard overlay should protect the active game arena.
 * Lobby remains comfortably usable in both portrait and landscape (`isArenaActive === false`).
 */
export function shouldActivateLandscapeGuard(
  metrics: ViewportMetrics,
  isArenaActive: boolean,
): boolean {
  if (!isArenaActive) {
    return false;
  }
  if (!isPortraitViewport(metrics.width, metrics.height)) {
    return false;
  }
  return metrics.width < 900;
}

/**
 * Identifies active mobile/compact landscape screens (e.g. 640x360 .. 932x430)
 * where compact landscape arena geometry should be applied.
 */
export function isMobileLandscapeArena(metrics: ViewportMetrics): boolean {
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
 * Returns true when clicking "Mulai Ekspedisi" should automatically request
 * fullscreen + landscape orientation lock (strictly on phones / compact portrait devices,
 * never hijacking desktop monitors or IFP screens).
 */
export function shouldAutoRequestLandscapeOnStart(metrics: ViewportMetrics): boolean {
  return (
    isCompactTouchViewport(metrics) ||
    (isPortraitViewport(metrics.width, metrics.height) && metrics.width < 900)
  );
}

/**
 * Pure timer-pause guard ensuring timers freeze whenever LandscapeGuard is blocking.
 */
export function shouldFreezeArenaTimers(params: {
  readonly phase: string;
  readonly askClassOpen: boolean;
  readonly walkAwayDialogOpen: boolean;
  readonly portraitGuardActive: boolean;
}): boolean {
  return (
    params.phase !== 'playing' ||
    params.askClassOpen ||
    params.walkAwayDialogOpen ||
    params.portraitGuardActive
  );
}

export function readCurrentViewportMetrics(): ViewportMetrics {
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

export function isDocumentFullscreen(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const doc = document as Document & {webkitFullscreenElement?: Element | null};
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

/**
 * Best-effort user-gesture Fullscreen + Landscape Orientation Lock.
 * Safely swallows rejections on iOS Safari, embedded WebViews, or OS rotation lock
 * so there is NEVER an unhandled promise rejection.
 */
export async function tryEnterLandscapeFullscreen(
  targetEl?: HTMLElement | null,
): Promise<LandscapeAttemptResult> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {enteredFullscreen: false, lockedOrientation: false, note: null};
  }

  let enteredFullscreen = isDocumentFullscreen();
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
      enteredFullscreen = isDocumentFullscreen();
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

  const stillPortrait = isPortraitViewport(window.innerWidth, window.innerHeight);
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
 * Safely releases orientation lock and exits fullscreen (only if managed by the arena).
 */
export async function exitLandscapeFullscreenSafely(
  shouldExitFullscreen: boolean,
): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      const orientation = window.screen?.orientation as OrientationLockable | undefined;
      if (orientation && typeof orientation.unlock === 'function') {
        orientation.unlock();
      }
    } catch {
      // Ignore on browsers without orientation unlock support
    }
  }

  if (shouldExitFullscreen && typeof document !== 'undefined') {
    try {
      const doc = document as Document & {
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (
        (doc as Document & {webkitFullscreenElement?: Element | null})
          .webkitFullscreenElement &&
        typeof doc.webkitExitFullscreen === 'function'
      ) {
        await Promise.resolve(doc.webkitExitFullscreen());
      }
    } catch {
      // Safe no-op if already exited or blocked
    }
  }
}

export function useMillionaireViewport(isArenaActive: boolean): {
  readonly metrics: ViewportMetrics;
  readonly isPortraitGuardActive: boolean;
  readonly isMobileLandscape: boolean;
  readonly isFullscreen: boolean;
} {
  const [metrics, setMetrics] = useState<ViewportMetrics>(() =>
    readCurrentViewportMetrics(),
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    isDocumentFullscreen(),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncViewport = () => {
      setMetrics(readCurrentViewportMetrics());
      setIsFullscreen(isDocumentFullscreen());
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    document.addEventListener('fullscreenchange', syncViewport);

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    mediaQuery?.addEventListener?.('change', syncViewport);

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      document.removeEventListener('fullscreenchange', syncViewport);
      mediaQuery?.removeEventListener?.('change', syncViewport);
    };
  }, []);

  return {
    metrics,
    isPortraitGuardActive: shouldActivateLandscapeGuard(metrics, isArenaActive),
    isMobileLandscape: isMobileLandscapeArena(metrics),
    isFullscreen,
  };
}
