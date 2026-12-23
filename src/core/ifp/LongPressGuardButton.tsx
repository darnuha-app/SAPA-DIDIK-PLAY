import React, {useCallback, useEffect, useRef, useState} from 'react';
import {LogOut} from 'lucide-react';
import {
  EXIT_LONG_PRESS_MS,
  computeHoldProgress,
  exceededSwipeTolerance,
  isHoldCompleted,
  type Point2D,
} from './longPressMath';

interface LongPressGuardButtonProps {
  label?: string;
  durationMs?: number;
  onConfirmExit: () => void;
  ariaLabel?: string;
  testId?: string;
}

export const LongPressGuardButton: React.FC<LongPressGuardButtonProps> = ({
  label = 'Selesai Mengajar & Keluar',
  durationMs = EXIT_LONG_PRESS_MS,
  onConfirmExit,
  ariaLabel,
  testId = 'long-press-exit-button',
}) => {
  const [isHolding, setIsHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState<string | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const startPointRef = useRef<Point2D | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const hintTimeoutRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const stopAnimation = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const showTransientHint = useCallback((message: string) => {
    setHint(message);
    if (hintTimeoutRef.current !== null) {
      window.clearTimeout(hintTimeoutRef.current);
    }
    hintTimeoutRef.current = window.setTimeout(() => {
      setHint(null);
    }, 2200);
  }, []);

  const cancelHold = useCallback(
    (reason?: 'early_release' | 'swiped') => {
      stopAnimation();
      const wasHolding = startTimeRef.current !== null && !completedRef.current;
      startTimeRef.current = null;
      startPointRef.current = null;
      activePointerIdRef.current = null;
      setIsHolding(false);
      setProgress(0);

      if (wasHolding && reason === 'early_release') {
        showTransientHint('Tahan penuh 2 detik untuk keluar');
      } else if (wasHolding && reason === 'swiped') {
        showTransientHint('Sentuhan bergeser — tahan diam 2 detik');
      }
    },
    [showTransientHint, stopAnimation],
  );

  const tick = useCallback(() => {
    if (startTimeRef.current === null) {
      return;
    }
    const elapsed = performance.now() - startTimeRef.current;
    const nextProgress = computeHoldProgress(elapsed, durationMs);
    setProgress(nextProgress);

    if (isHoldCompleted(elapsed, durationMs)) {
      completedRef.current = true;
      stopAnimation();
      startTimeRef.current = null;
      startPointRef.current = null;
      activePointerIdRef.current = null;
      setIsHolding(false);
      setProgress(1);
      onConfirmExit();
      return;
    }

    rafIdRef.current = requestAnimationFrame(tick);
  }, [durationMs, onConfirmExit, stopAnimation]);

  const startHold = useCallback(
    (point: Point2D | null, pointerId: number | null) => {
      if (startTimeRef.current !== null) {
        return;
      }
      completedRef.current = false;
      setHint(null);
      startTimeRef.current = performance.now();
      startPointRef.current = point;
      activePointerIdRef.current = pointerId;
      setIsHolding(true);
      setProgress(0);
      rafIdRef.current = requestAnimationFrame(tick);
    },
    [tick],
  );

  useEffect(() => {
    return () => {
      stopAnimation();
      if (hintTimeoutRef.current !== null) {
        window.clearTimeout(hintTimeoutRef.current);
      }
    };
  }, [stopAnimation]);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture support
    }
    startHold({x: event.clientX, y: event.clientY}, event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (
      activePointerIdRef.current !== null &&
      event.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    if (startPointRef.current) {
      if (
        exceededSwipeTolerance(startPointRef.current, {
          x: event.clientX,
          y: event.clientY,
        })
      ) {
        cancelHold('swiped');
      }
    }
  };

  const handlePointerUpOrCancel = (
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (
      activePointerIdRef.current !== null &&
      event.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    if (!completedRef.current) {
      cancelHold('early_release');
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
      event.preventDefault();
      startHold(null, null);
    }
  };

  const handleKeyUp = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!completedRef.current) {
        cancelHold('early_release');
      }
    }
  };

  const remainingSeconds = Math.max(
    0,
    ((1 - progress) * durationMs) / 1000,
  ).toFixed(1);

  return (
    <div className="relative flex flex-col items-end">
      <button
        type="button"
        data-testid={testId}
        data-holding={isHolding ? 'true' : 'false'}
        aria-label={ariaLabel ?? `${label} (tekan dan tahan 2 detik)`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onPointerLeave={() => {
          if (isHolding && !completedRef.current) {
            cancelHold('early_release');
          }
        }}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onContextMenu={(event) => event.preventDefault()}
        className={`relative inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 overflow-hidden rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold select-none touch-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] whitespace-nowrap shrink-0 sm:px-4 sm:text-sm phone-landscape:min-h-[34px]! phone-landscape:min-w-[34px]! phone-landscape:gap-1.5! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:py-1! phone-landscape:text-xs! ${
          isHolding
            ? 'border-[#991B1B] bg-[#FEF2F2] text-[#7F1D1D] ring-2 ring-[#DC2626]/30'
            : 'border-[#B91C1C] bg-white text-[#991B1B] hover:bg-[#FEF2F2]'
        }`}
      >
        {/* Compositor-only progress fill */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 origin-left bg-[#DC2626]/22"
          style={{transform: `scaleX(${progress})`}}
        />
        {/* Crisp bottom safety progress bar */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1 origin-left bg-[#B91C1C]"
          style={{transform: `scaleX(${progress})`}}
        />
        <LogOut className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="relative z-10 tabular-nums">
          {isHolding ? `Tahan ${remainingSeconds} dtk` : label}
        </span>
      </button>

      {hint && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute right-0 top-[calc(100%+6px)] z-50 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2 text-xs font-bold text-[#991B1B] shadow-md whitespace-nowrap"
        >
          {hint}
        </div>
      )}
    </div>
  );
};
