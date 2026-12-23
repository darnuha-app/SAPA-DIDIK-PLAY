import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Flame,
  Flag,
  Gauge,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  type GameStagePluginProps,
} from '../../sdk';
import {
  BASKET_VISUAL_PROFILES,
  MAGNETIC_PAD_PX,
  canTriggerSortHint,
  computeConveyorTransitDurationMs,
  getActiveSortItem,
  getActiveSortRound,
  getVisibleLivingTokenCount,
  resolveMagneticSnapTarget,
  sanitizeTextForIndonesianTts,
  shouldStartDrag,
  type BasketHitBox,
  type BasketShapeId,
  type Rect2D,
  type SortGameState,
  type SortItemCard,
} from './engine';

interface SortClassifyArenaProps {
  gameState: SortGameState;
  isOnline: boolean;
  isAudioMuted: boolean;
  reducedMotion: boolean;
  onCompanionAudioDispatch?: GameStagePluginProps['onCompanionAudioDispatch'];
  onSubmitBasket: (basketId: string, explicitItemId?: string) => void;
  onSelectConveyorTarget: (itemId: string) => void;
  onConveyorItemMissed: (itemId: string) => void;
  onTriggerHint: () => void;
  onToggleAudioMute: () => void;
  onToggleReducedMotion: () => void;
  onCancelledDrag: () => void;
  onTogglePause: () => void;
  onNextRound: () => void;
  onRequestFinishEarly: () => void;
  confirmEndOpen: boolean;
  onConfirmFinishEarly: () => void;
  onCancelFinishEarly: () => void;
  onRestartGame: () => void;
}

interface DragSession {
  pointerId: number;
  itemId: string;
  startX: number;
  startY: number;
  baseRect: Rect2D;
  basketBoxes: BasketHitBox[];
  isDragging: boolean;
  fromConveyor: boolean;
  captureEl: HTMLDivElement | null;
}

interface ConveyorItemMotion {
  progress: number;
  durationMs: number;
  missedSent: boolean;
}

function formatTimerMmSs(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Distinct non-color-only geometric badge icon for baskets [1]–[4]
 */
const BasketShapeIcon: React.FC<{shape: BasketShapeId; className?: string}> = ({
  shape,
  className = 'h-3.5 w-3.5',
}) => {
  switch (shape) {
    case 'circle':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <circle cx="8" cy="8" r="6" />
        </svg>
      );
    case 'square':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
        </svg>
      );
    case 'triangle':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M8 2L14.5 13.5H1.5L8 2Z" />
        </svg>
      );
    case 'diamond':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M8 1.5L14.5 8L8 14.5L1.5 8L8 1.5Z" />
        </svg>
      );
  }
};

/**
 * Active Multi-Device Sorting Arena for Game 04: Pilah Cepat! (`sort_and_classify`) — V1.2 Complete.
 * - Relaxed (Group Sort), Conveyor Arcade 60fps (`rAF` + `translate3d`, ZERO `setState` per frame!),
 *   and Estafet Tim (Relay Tim Merah ◆ vs Tim Biru ★ with 400ms grace lock).
 * - HP Portrait (< 640px) Conveyor automatically renders 1 large active card + moving progress track bar
 *   + compact next-card preview (zero horizontal cramping).
 * - Teacher Hint (>= 3 categories only; hidden on 2 categories; eliminates 1 distractor basket or reveals `hint`).
 * - Round Timer + Neutral Timeout Overlay + Header Mute Toggle + `Kurangi Animasi` Reduced Motion support.
 */
export const SortClassifyArena: React.FC<SortClassifyArenaProps> = ({
  gameState,
  isOnline,
  isAudioMuted,
  reducedMotion,
  onCompanionAudioDispatch,
  onSubmitBasket,
  onSelectConveyorTarget,
  onConveyorItemMissed,
  onTriggerHint,
  onToggleAudioMute,
  onToggleReducedMotion,
  onCancelledDrag,
  onTogglePause,
  onNextRound,
  onRequestFinishEarly,
  confirmEndOpen,
  onConfirmFinishEarly,
  onCancelFinishEarly,
  onRestartGame,
}) => {
  const activeRound = getActiveSortRound(gameState);
  const activeItem = getActiveSortItem(gameState);
  const isConveyorMode = gameState.config.gameMode === 'conveyor';
  const isRelayMode = gameState.config.gameMode === 'relay';

  // Detect HP portrait (< 640px) via media query listener (fires only on breakpoint change, never per frame)
  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsNarrowViewport(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  // Refs for baskets, cards, drag session, and zero-re-render 60fps Conveyor belt
  const basketRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const singleCardRef = useRef<HTMLDivElement | null>(null);
  const beltTrackRef = useRef<HTMLDivElement | null>(null);
  const beltCardElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const beltCardBarElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const mobileProgressFillRef = useRef<HTMLDivElement | null>(null);

  const dragSessionRef = useRef<DragSession | null>(null);
  const conveyorMotionMapRef = useRef<Map<string, ConveyorItemMotion>>(new Map());
  const conveyorFrozenByDragRef = useRef<boolean>(false);

  // Latest callbacks & state refs for 60fps rAF loop (zero stale closures, zero React setState per frame!)
  const onConveyorMissRef = useRef(onConveyorItemMissed);
  onConveyorMissRef.current = onConveyorItemMissed;
  const phaseRef = useRef(gameState.phase);
  phaseRef.current = gameState.phase;
  const confirmEndRef = useRef(confirmEndOpen);
  confirmEndRef.current = confirmEndOpen;
  const isNarrowRef = useRef(isNarrowViewport);
  isNarrowRef.current = isNarrowViewport;
  const activeItemIdRef = useRef<string | null>(activeItem?.itemId ?? null);
  activeItemIdRef.current = activeItem?.itemId ?? null;

  const visibleConveyorItems = useMemo<SortItemCard[]>(() => {
    if (!isConveyorMode) return [];
    return gameState.roundQueue.slice(0, 3);
  }, [isConveyorMode, gameState.roundQueue]);

  const visibleConveyorItemsRef = useRef<SortItemCard[]>(visibleConveyorItems);
  visibleConveyorItemsRef.current = visibleConveyorItems;

  const [dragState, setDragState] = useState<{
    itemId: string | null;
    offsetX: number;
    offsetY: number;
    baseRect: Rect2D | null;
    fromConveyor: boolean;
  }>({
    itemId: null,
    offsetX: 0,
    offsetY: 0,
    baseRect: null,
    fromConveyor: false,
  });
  const [hoveredBasketId, setHoveredBasketId] = useState<string | null>(null);

  const isDragging = dragState.itemId !== null;

  // Clear conveyor track motion map cleanly on round change or mode change
  useEffect(() => {
    conveyorMotionMapRef.current.clear();
  }, [gameState.currentRoundIndex, isConveyorMode]);

  // Prune conveyor motion map entries that are no longer in roundQueue or got requeued after miss
  useEffect(() => {
    if (!isConveyorMode) return;
    const queueIds = new Set(gameState.roundQueue.map((i) => i.itemId));
    const map = conveyorMotionMapRef.current;
    for (const [id, entry] of map.entries()) {
      if (!queueIds.has(id)) {
        map.delete(id);
      } else if (entry.missedSent) {
        // Item was requeued cleanly -> reset its progress to 0 so it re-enters from start!
        map.delete(id);
      }
    }
  }, [isConveyorMode, gameState.roundQueue, gameState.missedConveyor]);

  // Reset drag visuals cleanly whenever round or non-playing phase changes
  useEffect(() => {
    if (gameState.phase !== 'playing') {
      dragSessionRef.current = null;
      conveyorFrozenByDragRef.current = false;
      setDragState({
        itemId: null,
        offsetX: 0,
        offsetY: 0,
        baseRect: null,
        fromConveyor: false,
      });
      setHoveredBasketId(null);
    }
  }, [gameState.currentRoundIndex, gameState.phase]);

  // 60fps RequestAnimationFrame Conveyor Engine (STRICTLY ref + DOM translate3d/scaleX, ZERO React setState!)
  useEffect(() => {
    if (!isConveyorMode) return;

    let rafId = 0;
    let lastNow = performance.now();

    const step = (now: number) => {
      const rawDt = now - lastNow;
      lastNow = now;
      // Clamp dt <= 50ms so tab switches never cause items to teleport
      const dt = Math.min(Math.max(rawDt, 0), 50);

      const running =
        phaseRef.current === 'playing' &&
        !confirmEndRef.current &&
        !conveyorFrozenByDragRef.current;

      const items = visibleConveyorItemsRef.current;
      const map = conveyorMotionMapRef.current;

      // Ensure motion record exists for each visible belt item
      for (const item of items) {
        if (!map.has(item.itemId)) {
          map.set(item.itemId, {
            progress: 0,
            durationMs: computeConveyorTransitDurationMs(item.text),
            missedSent: false,
          });
        }
      }

      if (isNarrowRef.current) {
        // HP Portrait (< 640px): single active card + smooth GPU scaleX moving track bar
        const currentId = activeItemIdRef.current ?? items[0]?.itemId ?? null;
        if (currentId) {
          const entry = map.get(currentId);
          if (entry) {
            if (running && !entry.missedSent) {
              entry.progress = Math.min(1, entry.progress + dt / entry.durationMs);
            }
            const fillEl = mobileProgressFillRef.current;
            if (fillEl) {
              const remainingRatio = Math.max(0, 1 - entry.progress);
              fillEl.style.transform = `scaleX(${remainingRatio.toFixed(4)})`;
              fillEl.style.backgroundColor =
                remainingRatio < 0.25 ? '#D97706' : '#0F766E';
            }
            if (running && entry.progress >= 1 && !entry.missedSent) {
              entry.missedSent = true;
              onConveyorMissRef.current(currentId);
            }
          }
        }
      } else {
        // Tablet / Laptop / IFP (>= 640px): up to 3 safely spaced horizontal belt cards via translate3d
        const trackEl = beltTrackRef.current;
        const trackWidth = trackEl ? trackEl.clientWidth : 640;

        for (let idx = 0; idx < items.length; idx += 1) {
          const item = items[idx];
          const entry = map.get(item.itemId);
          if (!entry) continue;

          // Stagger entry so cards never overlap horizontally on the belt
          let canAdvance = true;
          if (idx > 0) {
            const prevEntry = map.get(items[idx - 1].itemId);
            if (prevEntry && prevEntry.progress < 0.38 && entry.progress === 0) {
              canAdvance = false;
            }
          }

          if (running && canAdvance && !entry.missedSent) {
            entry.progress = Math.min(1, entry.progress + dt / entry.durationMs);
          }

          const cardEl = beltCardElsRef.current.get(item.itemId);
          if (cardEl) {
            const isThisCardDragged =
              dragSessionRef.current?.isDragging === true &&
              dragSessionRef.current.itemId === item.itemId;

            if (!isThisCardDragged) {
              const cardW = cardEl.offsetWidth || 210;
              const usableSpan = Math.max(24, trackWidth - cardW - 24);
              const xPx = 12 + entry.progress * usableSpan;
              cardEl.style.transform = `translate3d(${xPx.toFixed(1)}px, -50%, 0)`;
              cardEl.style.opacity =
                idx > 0 && entry.progress === 0 && !canAdvance ? '0' : '1';
            }
          }

          const barEl = beltCardBarElsRef.current.get(item.itemId);
          if (barEl) {
            const remainingRatio = Math.max(0, 1 - entry.progress);
            barEl.style.transform = `scaleX(${remainingRatio.toFixed(4)})`;
          }

          if (running && entry.progress >= 1 && !entry.missedSent) {
            entry.missedSent = true;
            onConveyorMissRef.current(item.itemId);
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isConveyorMode]);

  const measureActiveBasketHitBoxes = useCallback((): BasketHitBox[] => {
    const boxes: BasketHitBox[] = [];
    for (const [basketId, el] of basketRefs.current.entries()) {
      // Never snap onto hint-eliminated baskets!
      if (gameState.eliminatedBasketIds.includes(basketId)) continue;
      const r = el.getBoundingClientRect();
      boxes.push({
        basketId,
        rect: {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
        },
      });
    }
    return boxes;
  }, [gameState.eliminatedBasketIds]);

  const handleCardPointerDown = useCallback(
    (
      e: React.PointerEvent<HTMLDivElement>,
      item: SortItemCard,
      fromConveyor: boolean,
    ) => {
      if (gameState.phase !== 'playing' || confirmEndOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button')) return;

      const cardEl = e.currentTarget;
      const rect = cardEl.getBoundingClientRect();

      dragSessionRef.current = {
        pointerId: e.pointerId,
        itemId: item.itemId,
        startX: e.clientX,
        startY: e.clientY,
        baseRect: {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
        },
        basketBoxes: measureActiveBasketHitBoxes(),
        isDragging: false,
        fromConveyor,
        captureEl: cardEl,
      };

      try {
        cardEl.setPointerCapture(e.pointerId);
      } catch {
        // Safe fallback if browser declines pointer capture
      }
    },
    [confirmEndOpen, gameState.phase, measureActiveBasketHitBoxes],
  );

  const handleCardPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const session = dragSessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;

      if (!session.isDragging) {
        if (!shouldStartDrag(session.startX, session.startY, e.clientX, e.clientY)) {
          return;
        }
        // Strictly crossed > 6px threshold: freeze conveyor immediately & capture live rect for 0-jitter detach!
        session.isDragging = true;
        if (session.fromConveyor) {
          conveyorFrozenByDragRef.current = true;
        }
        if (session.captureEl) {
          const liveRect = session.captureEl.getBoundingClientRect();
          session.baseRect = {
            left: liveRect.left,
            top: liveRect.top,
            right: liveRect.right,
            bottom: liveRect.bottom,
          };
          session.startX = e.clientX;
          session.startY = e.clientY;
        }
        session.basketBoxes = measureActiveBasketHitBoxes();
        setDragState({
          itemId: session.itemId,
          offsetX: 0,
          offsetY: 0,
          baseRect: session.baseRect,
          fromConveyor: session.fromConveyor,
        });
        return;
      }

      const relDx = e.clientX - session.startX;
      const relDy = e.clientY - session.startY;

      setDragState({
        itemId: session.itemId,
        offsetX: relDx,
        offsetY: relDy,
        baseRect: session.baseRect,
        fromConveyor: session.fromConveyor,
      });

      const liveCardRect: Rect2D = {
        left: session.baseRect.left + relDx,
        top: session.baseRect.top + relDy,
        right: session.baseRect.right + relDx,
        bottom: session.baseRect.bottom + relDy,
      };
      const snapTarget = resolveMagneticSnapTarget(
        liveCardRect,
        session.basketBoxes,
        MAGNETIC_PAD_PX,
      );
      setHoveredBasketId(snapTarget);
    },
    [measureActiveBasketHitBoxes],
  );

  const finishDragSession = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const session = dragSessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      if (session.captureEl) {
        try {
          if (session.captureEl.hasPointerCapture(e.pointerId)) {
            session.captureEl.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release errors
        }
      }

      const wasDragging = session.isDragging;
      const relDx = e.clientX - session.startX;
      const relDy = e.clientY - session.startY;
      const liveCardRect: Rect2D = {
        left: session.baseRect.left + relDx,
        top: session.baseRect.top + relDy,
        right: session.baseRect.right + relDx,
        bottom: session.baseRect.bottom + relDy,
      };
      const boxes =
        session.basketBoxes.length > 0
          ? session.basketBoxes
          : measureActiveBasketHitBoxes();

      dragSessionRef.current = null;
      conveyorFrozenByDragRef.current = false;
      setDragState({
        itemId: null,
        offsetX: 0,
        offsetY: 0,
        baseRect: null,
        fromConveyor: false,
      });
      setHoveredBasketId(null);

      // Movement <= 6px -> Tap! On Conveyor, select this card as TARGET AKTIF
      if (!wasDragging) {
        if (!cancelled && session.fromConveyor) {
          onSelectConveyorTarget(session.itemId);
        }
        return;
      }

      if (cancelled) {
        onCancelledDrag();
        return;
      }

      const targetBasketId = resolveMagneticSnapTarget(
        liveCardRect,
        boxes,
        MAGNETIC_PAD_PX,
      );
      if (targetBasketId) {
        onSubmitBasket(targetBasketId, session.itemId);
      } else {
        onCancelledDrag();
      }
    },
    [
      measureActiveBasketHitBoxes,
      onCancelledDrag,
      onSelectConveyorTarget,
      onSubmitBasket,
    ],
  );

  if (!activeRound) return null;

  const basketCount = activeRound.baskets.length;
  const remainingInRound = gameState.roundQueue.length;
  const completedInRound = Math.min(
    activeRound.items.length,
    activeRound.items.length - remainingInRound,
  );
  const progressPct =
    activeRound.items.length > 0
      ? Math.round((completedInRound / activeRound.items.length) * 100)
      : 0;

  const feedback = gameState.lastFeedback;
  const isWrongLocked = gameState.phase === 'wrong_lock';
  const isCorrectLocked = gameState.phase === 'correct_lock';
  const isPaused = gameState.phase === 'paused';
  const isRoundComplete = gameState.phase === 'round_complete';
  const isRoundTimeout = gameState.phase === 'round_timeout';
  const hasNextRound = gameState.currentRoundIndex + 1 < gameState.rounds.length;

  // Hint button is strictly hidden on 2 categories; shown on >= 3 categories
  const showHintButton = basketCount >= 3;
  const canUseHint = canTriggerSortHint(gameState);

  const basketGridClass =
    basketCount === 2
      ? 'grid-cols-2'
      : basketCount === 3
        ? 'grid-cols-2 sm:grid-cols-3'
        : 'grid-cols-2 sm:grid-cols-4';

  const dragTiltDeg =
    isDragging && !reducedMotion
      ? Math.max(-7, Math.min(7, dragState.offsetX * 0.04))
      : 0;

  const timerLow =
    gameState.timerEnabled && gameState.roundRemainingMs <= 10_000;

  const sanitizedRoundPromptTts = sanitizeTextForIndonesianTts(activeRound.prompt);
  const sanitizedActiveItemTts = activeItem
    ? sanitizeTextForIndonesianTts(activeItem.text)
    : '';

  const nextMobileConveyorItem =
    isConveyorMode && isNarrowViewport && activeItem
      ? gameState.roundQueue.find((item) => item.itemId !== activeItem.itemId) ??
        null
      : null;

  const currentTeamStreak = isRelayMode
    ? gameState.teamStreaks[gameState.activeTeam]
    : gameState.streak;

  const redName = gameState.config.teamNames[0] || 'Tim Merah';
  const blueName = gameState.config.teamNames[1] || 'Tim Biru';

  return (
    <div
      data-testid="sort-arena"
      data-game-mode={gameState.config.gameMode}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#D2DAE4] bg-[#F4F6F9] select-none"
    >
      {/* 1. COMPACT SINGLE-ROW TOP HUD (Zero collision on 375px!) */}
      <header className="flex shrink-0 items-center justify-between gap-1.5 border-b border-[#D2DAE4] bg-white px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2 phone-landscape:px-2.5! phone-landscape:py-1!">
        {/* Left: Round & Progress + Optional Timer */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <span
            data-testid="sort-round-badge"
            className="inline-flex shrink-0 items-center rounded-lg bg-[#0F4C75] px-1.5 py-1 text-[10px] font-extrabold text-white tabular-nums sm:px-2.5 sm:text-xs"
          >
            R{gameState.currentRoundIndex + 1}/{gameState.rounds.length}
          </span>

          <div className="flex items-center gap-1.5">
            <span
              data-testid="sort-progress-text"
              className="text-xs font-extrabold text-[#151B26] tabular-nums sm:text-sm"
            >
              {completedInRound}/{activeRound.items.length}
            </span>
            <div className="hidden h-2 w-14 overflow-hidden rounded-full bg-[#E2E8F0] md:block lg:w-20">
              <div
                className="h-full rounded-full bg-[#0F766E] transition-[width] duration-200"
                style={{width: `${progressPct}%`}}
              />
            </div>
          </div>

          {gameState.timerEnabled && (
            <span
              data-testid="sort-timer-display"
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums sm:px-2 sm:py-1 sm:text-xs ${
                timerLow
                  ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#92400E]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#151B26]'
              }`}
            >
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{formatTimerMmSs(gameState.roundRemainingMs)}</span>
            </span>
          )}
        </div>

        {/* Right: Streak (sm+) + Score (non-relay) + Hint (>=3 cats) + Audio Mute + Pause + End */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {!isRelayMode && currentTeamStreak >= 3 && (
            <span
              data-testid="sort-streak-badge"
              className={`${
                reducedMotion ? '' : 'sac-streak-shimmer'
              } hidden items-center gap-1 rounded-lg border border-[#F59E0B] bg-[#FEF3C7] px-2 py-1 text-xs font-extrabold text-[#92400E] tabular-nums sm:inline-flex`}
            >
              <Flame
                className="h-3.5 w-3.5 shrink-0 text-[#D97706]"
                aria-hidden="true"
              />
              <span>{currentTeamStreak} Beruntun!</span>
            </span>
          )}

          {!isRelayMode && (
            <div
              data-testid="sort-score-display"
              className="flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-1.5 py-1 text-xs font-extrabold text-[#151B26] tabular-nums sm:px-2.5 sm:text-sm"
            >
              <Star
                className="h-3.5 w-3.5 shrink-0 fill-[#F59E0B] text-[#D97706]"
                aria-hidden="true"
              />
              <span>{gameState.score}</span>
            </div>
          )}

          {/* Teacher Hint Button — STRICTLY HIDDEN on 2 categories, glows softly after 2x wrong on >= 3 */}
          {showHintButton && (
            <button
              type="button"
              data-testid="sort-hint-btn"
              data-soft-glow={gameState.hintOfferSoftGlow ? 'true' : 'false'}
              disabled={!canUseHint}
              onClick={onTriggerHint}
              aria-label="Petunjuk Guru"
              title="Petunjuk Guru (tampilkan petunjuk atau eliminasi 1 keranjang salah)"
              className={`sdp-pressable inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 rounded-xl border-2 px-1.5 text-xs font-extrabold transition-colors disabled:cursor-not-allowed disabled:border-[#E2E8F0] disabled:bg-[#F8FAFC] disabled:text-[#94A3B8] sm:min-h-[40px] sm:px-2.5 ${
                gameState.hintOfferSoftGlow && canUseHint
                  ? `border-[#D97706] bg-[#FEF3C7] text-[#92400E] ring-2 ring-[#F59E0B]/50 ${
                      reducedMotion ? '' : 'animate-pulse'
                    }`
                  : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]'
              }`}
            >
              <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Petunjuk</span>
            </button>
          )}

          {/* Header Audio Mute/Unmute Toggle */}
          <button
            type="button"
            data-testid="sort-audio-mute-btn"
            aria-label={isAudioMuted ? 'Aktifkan suara baca' : 'Bisukan suara baca'}
            aria-pressed={!isAudioMuted}
            onClick={onToggleAudioMute}
            className={`sdp-pressable inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border px-1.5 text-xs font-bold sm:min-h-[40px] sm:px-2.5 ${
              isAudioMuted
                ? 'border-[#CBD5E1] bg-[#F1F5F9] text-[#64748B]'
                : 'border-[#99F6E4] bg-[#ECFAF8] text-[#0F766E]'
            }`}
          >
            {isAudioMuted ? (
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            data-testid="sort-pause-btn"
            aria-label={isPaused ? 'Lanjutkan permainan' : 'Jeda permainan'}
            onClick={onTogglePause}
            className="sdp-pressable inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-1.5 text-xs font-bold text-[#151B26] hover:bg-[#F1F5F9] sm:min-h-[40px] sm:px-2.5"
          >
            {isPaused ? (
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isPaused ? 'Lanjut' : 'Jeda'}</span>
          </button>

          <button
            type="button"
            data-testid="sort-finish-early-btn"
            aria-label="Akhiri sesi"
            onClick={onRequestFinishEarly}
            className="sdp-pressable inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-1.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] sm:min-h-[40px] sm:px-2.5"
          >
            <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Akhiri</span>
          </button>
        </div>
      </header>

      {/* 1B. ESTAFET TIM (RELAY) COMPACT 2-TEAM SCOREBOARD STRIP */}
      {isRelayMode && (
        <div
          data-testid="sort-relay-bar"
          data-active-team={gameState.activeTeam}
          className="flex shrink-0 items-center justify-between gap-1.5 border-b border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1 sm:gap-3 sm:px-4 sm:py-1.5"
        >
          {/* Tim Merah ◆ */}
          <div
            data-testid="sort-relay-team-red"
            className={`flex min-w-0 flex-1 items-center justify-between gap-1.5 rounded-xl border-2 px-2 py-1 transition-colors sm:px-3 ${
              gameState.activeTeam === 'red'
                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] shadow-2xs'
                : 'border-[#E2E8F0] bg-white text-[#64748B]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 text-xs font-extrabold text-[#DC2626]">
                ◆
              </span>
              <span className="truncate text-[11px] font-extrabold sm:text-xs">
                {redName}
              </span>
              {gameState.activeTeam === 'red' && (
                <span className="hidden rounded bg-[#DC2626] px-1.5 py-0.5 text-[9px] font-extrabold text-white sm:inline">
                  GILIRAN
                </span>
              )}
            </div>
            <span
              data-testid="sort-relay-score-red"
              className="shrink-0 text-xs font-extrabold tabular-nums sm:text-sm"
            >
              {gameState.teamScores.red}
            </span>
          </div>

          <span className="shrink-0 text-[10px] font-extrabold text-[#475569] sm:text-xs">
            {isCorrectLocked || isWrongLocked ? 'Ganti...' : 'VS'}
          </span>

          {/* Tim Biru ★ */}
          <div
            data-testid="sort-relay-team-blue"
            className={`flex min-w-0 flex-1 items-center justify-between gap-1.5 rounded-xl border-2 px-2 py-1 transition-colors sm:px-3 ${
              gameState.activeTeam === 'blue'
                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A] shadow-2xs'
                : 'border-[#E2E8F0] bg-white text-[#64748B]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 text-xs font-extrabold text-[#1D4ED8]">
                ★
              </span>
              <span className="truncate text-[11px] font-extrabold sm:text-xs">
                {blueName}
              </span>
              {gameState.activeTeam === 'blue' && (
                <span className="hidden rounded bg-[#1D4ED8] px-1.5 py-0.5 text-[9px] font-extrabold text-white sm:inline">
                  GILIRAN
                </span>
              )}
            </div>
            <span
              data-testid="sort-relay-score-blue"
              className="shrink-0 text-xs font-extrabold tabular-nums sm:text-sm"
            >
              {gameState.teamScores.blue}
            </span>
          </div>
        </div>
      )}

      {/* 2. COMPACT ROUND PROMPT STRIP + REDUCED MOTION TOGGLE */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white/95 px-2.5 py-1 sm:px-4 sm:py-1.5">
        <div className="min-w-0 flex-1 line-clamp-2 text-xs leading-snug font-bold text-[#1E293B] sm:text-sm min-[1440px]:text-base!">
          <MathTextRenderer text={activeRound.prompt} />
          {activeRound.totalBatchesInQuestion > 1 && (
            <span className="ml-1.5 inline-block rounded bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0369A1]">
              Bagian {activeRound.batchIndex + 1}/
              {activeRound.totalBatchesInQuestion}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="sort-reduced-motion-btn"
            aria-pressed={reducedMotion}
            onClick={onToggleReducedMotion}
            title="Kurangi Animasi"
            className={`hidden items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold sm:inline-flex ${
              reducedMotion
                ? 'border-[#0F766E] bg-[#CCFBF1] text-[#115E59]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{reducedMotion ? 'Animasi Ringan' : 'Kurangi Animasi'}</span>
          </button>

          {sanitizedRoundPromptTts && (
            <div className="hidden shrink-0 origin-right scale-90 md:block">
              <AudioSpeakerButton
                questionId={activeRound.sourceQuestionId}
                audioType={activeRound.audioType}
                audioContent={activeRound.audioContent}
                enableTts={true}
                textToSpeak={sanitizedRoundPromptTts}
                isOnline={isOnline}
                onCompanionDispatch={onCompanionAudioDispatch}
                label="Bacakan"
              />
            </div>
          )}
        </div>
      </div>

      {/* 3. CENTER ACTIVE STAGE (STRICTLY flex-1 min-h-0, ZERO fixed min-h 380px!) */}
      <div
        data-testid="sort-center-stage"
        className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-2.5 py-1.5 sm:px-5 sm:py-2.5 min-[1440px]:justify-end! min-[1440px]:pb-5! phone-landscape:px-2.5! phone-landscape:py-1!"
      >
        {/* Teacher Text Hint Banner (if optional hint metadata was revealed) */}
        {gameState.activeHintText && (
          <div
            data-testid="sort-hint-banner"
            className="mb-1.5 flex w-full max-w-2xl shrink-0 items-center gap-2 rounded-xl border-2 border-[#F59E0B] bg-[#FFFBEB] px-3 py-1.5 text-xs font-bold text-[#92400E] shadow-2xs sm:mb-2 sm:text-sm"
          >
            <Lightbulb className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <strong>Petunjuk:</strong>{' '}
              <MathTextRenderer text={gameState.activeHintText} />
            </span>
          </div>
        )}

        {/* Feedback Toast (Correct / Wrong) */}
        {isCorrectLocked && feedback?.kind === 'correct' && (
          <div
            data-testid="sort-correct-toast"
            className={`${
              reducedMotion ? '' : 'sac-token-pop'
            } pointer-events-none absolute top-2 z-30 inline-flex items-center gap-1.5 rounded-xl border border-[#10B981] bg-[#ECFDF5] px-3 py-1 text-xs font-extrabold text-[#065F46] shadow-xs sm:text-sm`}
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {feedback.teamId === 'red'
                ? `◆ ${redName} +${feedback.pointsAwarded}`
                : feedback.teamId === 'blue'
                  ? `★ ${blueName} +${feedback.pointsAwarded}`
                  : `+${feedback.pointsAwarded} Poin`}
            </span>
            {feedback.streakMilestone && (
              <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] text-[#92400E]">
                {feedback.streakMilestone} Beruntun!
              </span>
            )}
          </div>
        )}

        {isWrongLocked && feedback?.kind === 'wrong' && (
          <div
            data-testid="sort-wrong-toast"
            className="pointer-events-none absolute top-2 z-30 inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B] bg-[#FEF7E6] px-3 py-1 text-xs font-extrabold text-[#92400E] shadow-xs sm:text-sm"
          >
            <span>
              {isRelayMode
                ? 'Belum tepat — giliran pindah ke lawan!'
                : 'Coba keranjang lain ya!'}
            </span>
          </div>
        )}

        {/* === MODE A: CONVEYOR 60fps ON TABLET/LAPTOP/IFP (>= 640px) === */}
        {isConveyorMode && !isNarrowViewport ? (
          <div
            data-testid="sort-conveyor-track-desktop"
            className="flex w-full max-w-6xl flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-3 px-1 text-xs font-bold text-[#475569]">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Gauge className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                <span>
                  Ban Berjalan 60fps — Ketuk kartu untuk pilih{' '}
                  <strong className="text-[#0F4C75]">TARGET AKTIF</strong>, atau
                  seret (&gt;6px) untuk menjeda &amp; melempar
                </span>
              </span>
              <span className="shrink-0 tabular-nums text-[#64748B]">
                Sisa {remainingInRound} kartu
              </span>
            </div>

            {/* Conveyor Belt Track Container */}
            <div
              ref={beltTrackRef}
              className="relative h-[168px] w-full overflow-visible rounded-3xl border-2 border-[#94A3B8] bg-[#E2E8F0]/90 shadow-inner lg:h-[186px] min-[1440px]:h-[210px]!"
            >
              {/* Subtle Belt Rail Markings (Pure Static CSS, Zero Animation Cost) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#CBD5E1]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-2 right-3 rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-extrabold text-[#92400E]"
              >
                Batas Akhir →
              </div>

              {visibleConveyorItems.map((item) => {
                const isTargetActive = activeItem?.itemId === item.itemId;
                const isCardDragged = dragState.itemId === item.itemId;
                const isCardWrong =
                  isWrongLocked && feedback?.itemId === item.itemId;

                return (
                  <div
                    key={item.itemId}
                    ref={(el) => {
                      if (el) {
                        beltCardElsRef.current.set(item.itemId, el);
                      } else {
                        beltCardElsRef.current.delete(item.itemId);
                      }
                    }}
                    data-testid={
                      isTargetActive
                        ? 'sort-active-card'
                        : `sort-conveyor-card-${item.itemId}`
                    }
                    data-item-id={item.itemId}
                    data-target-active={isTargetActive ? 'true' : 'false'}
                    data-dragging={isCardDragged ? 'true' : 'false'}
                    onPointerDown={(e) => handleCardPointerDown(e, item, true)}
                    onPointerMove={handleCardPointerMove}
                    onPointerUp={(e) => finishDragSession(e, false)}
                    onPointerCancel={(e) => finishDragSession(e, true)}
                    style={
                      isCardDragged && dragState.baseRect
                        ? {
                            position: 'fixed',
                            left: `${dragState.baseRect.left}px`,
                            top: `${dragState.baseRect.top}px`,
                            width: `${dragState.baseRect.right - dragState.baseRect.left}px`,
                            transform: `translate3d(${dragState.offsetX}px, ${dragState.offsetY}px, 0) scale(1.04) rotate(${dragTiltDeg}deg)`,
                            zIndex: 50,
                          }
                        : {
                            position: 'absolute',
                            left: 0,
                            top: '50%',
                            willChange: 'transform',
                          }
                    }
                    className={`flex w-[210px] cursor-grab touch-none flex-col justify-between rounded-2xl border-2 bg-white p-3 text-center shadow-md active:cursor-grabbing lg:w-[238px] min-[1440px]:w-[270px]! min-[1440px]:p-4! ${
                      isCardDragged
                        ? 'border-[#1B4FD8] shadow-xl ring-4 ring-[#1B4FD8]/25'
                        : isCardWrong
                          ? `${
                              reducedMotion ? '' : 'sac-wrong-shake'
                            } border-[#D97706] bg-[#FFFBEB]`
                          : isTargetActive
                            ? 'z-20 border-[#0F4C75] ring-4 ring-[#0F4C75]/20'
                            : 'z-10 border-[#94A3B8] hover:border-[#0F4C75]'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                          isTargetActive
                            ? 'bg-[#0F4C75] text-white'
                            : 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        {isTargetActive ? 'TARGET AKTIF' : 'Ketuk Pilih'}
                      </span>
                      <span className="text-[10px] font-bold text-[#64748B]">
                        [1–{basketCount}]
                      </span>
                    </div>

                    <div
                      data-testid={
                        isTargetActive ? 'sort-active-card-text' : undefined
                      }
                      className="font-display my-1 line-clamp-3 break-words text-base leading-snug font-extrabold text-[#151B26] lg:text-lg min-[1440px]:text-xl!"
                    >
                      <MathTextRenderer text={item.text} />
                    </div>

                    {/* Per-Card GPU scaleX Progress Bar */}
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                      <div
                        ref={(el) => {
                          if (el) {
                            beltCardBarElsRef.current.set(item.itemId, el);
                          } else {
                            beltCardBarElsRef.current.delete(item.itemId);
                          }
                        }}
                        className="h-full w-full origin-left rounded-full bg-[#0F766E]"
                        style={{willChange: 'transform'}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* === MODE B: SINGLE CARD STAGE (Relaxed, Relay, AND Conveyor HP Portrait < 640px!) === */
          activeItem && (
            <div className="relative flex w-full max-w-md flex-col items-center sm:max-w-lg min-[1440px]:max-w-2xl!">
              {/* HP Portrait Conveyor Moving Progress Track Bar + Next Preview */}
              {isConveyorMode && isNarrowViewport && (
                <div
                  data-testid="sort-conveyor-mobile-bar"
                  className="mb-2 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold text-[#0F4C75]">
                    <span className="inline-flex items-center gap-1">
                      <Gauge
                        className="h-3.5 w-3.5 text-[#D97706]"
                        aria-hidden="true"
                      />
                      <span>TARGET AKTIF · Jalur Berjalan</span>
                    </span>
                    {nextMobileConveyorItem && (
                      <span className="max-w-[140px] truncate text-[#64748B]">
                        Berikutnya: {nextMobileConveyorItem.text}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      ref={mobileProgressFillRef}
                      data-testid="sort-conveyor-mobile-progress"
                      className="h-full w-full origin-left rounded-full bg-[#0F766E]"
                      style={{willChange: 'transform'}}
                    />
                  </div>
                </div>
              )}

              {/* Subtle deck card peek underneath when more items remain */}
              {remainingInRound > 1 && !isDragging && !isConveyorMode && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1.5 h-[88%] w-[94%] rounded-2xl border-2 border-[#CBD5E1] bg-[#E2E8F0]/75"
                />
              )}

              {/* Draggable Active Item Card */}
              <div
                ref={singleCardRef}
                key={activeItem.itemId}
                data-testid="sort-active-card"
                data-item-id={activeItem.itemId}
                data-target-active="true"
                data-dragging={isDragging ? 'true' : 'false'}
                onPointerDown={(e) =>
                  handleCardPointerDown(e, activeItem, isConveyorMode)
                }
                onPointerMove={handleCardPointerMove}
                onPointerUp={(e) => finishDragSession(e, false)}
                onPointerCancel={(e) => finishDragSession(e, true)}
                style={
                  isDragging && dragState.itemId === activeItem.itemId
                    ? {
                        transform: `translate3d(${dragState.offsetX}px, ${dragState.offsetY}px, 0) scale(1.04) rotate(${dragTiltDeg}deg)`,
                        zIndex: 40,
                      }
                    : undefined
                }
                className={`relative z-20 flex w-full cursor-grab touch-none flex-col items-center justify-center rounded-2xl border-2 bg-white px-3.5 py-2.5 text-center shadow-md active:cursor-grabbing sm:rounded-3xl sm:px-6 sm:py-5 min-[1440px]:py-7! ${
                  isDragging
                    ? 'border-[#1B4FD8] shadow-xl ring-4 ring-[#1B4FD8]/20'
                    : isWrongLocked
                      ? `${
                          reducedMotion ? '' : 'sac-wrong-shake'
                        } border-[#D97706] bg-[#FFFBEB]`
                      : isCorrectLocked
                        ? 'scale-95 border-[#059669] bg-[#ECFDF5] opacity-90 transition-all duration-200'
                        : `${
                            reducedMotion ? '' : 'sac-card-enter'
                          } ${
                            isConveyorMode
                              ? 'border-[#0F4C75] ring-2 ring-[#0F4C75]/20'
                              : isRelayMode && gameState.activeTeam === 'red'
                                ? 'border-[#DC2626]'
                                : isRelayMode && gameState.activeTeam === 'blue'
                                  ? 'border-[#1D4ED8]'
                                  : 'border-[#94A3B8] hover:border-[#0F4C75]'
                          }`
                }`}
              >
                {/* Card Top Micro-Row */}
                <div className="mb-1 flex w-full items-center justify-between gap-2 sm:mb-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-extrabold text-[#475569] tabular-nums sm:text-xs">
                      {isRelayMode
                        ? gameState.activeTeam === 'red'
                          ? `◆ Giliran ${redName}`
                          : `★ Giliran ${blueName}`
                        : `Sisa ${remainingInRound} dari ${activeRound.items.length}`}
                    </span>
                    {!isRelayMode && currentTeamStreak >= 3 && (
                      <span
                        data-testid="sort-streak-badge-mobile"
                        className={`${
                          reducedMotion ? '' : 'sac-streak-shimmer'
                        } inline-flex items-center gap-1 rounded-md border border-[#F59E0B] bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-extrabold text-[#92400E] tabular-nums sm:hidden`}
                      >
                        <Flame
                          className="h-3 w-3 shrink-0 text-[#D97706]"
                          aria-hidden="true"
                        />
                        <span>{currentTeamStreak} Beruntun!</span>
                      </span>
                    )}
                  </div>

                  {sanitizedActiveItemTts && (
                    <div className="shrink-0 origin-right scale-[0.76] sm:scale-[0.88]">
                      <AudioSpeakerButton
                        questionId={activeItem.sourceQuestionId}
                        audioType="tts"
                        audioContent=""
                        enableTts={true}
                        textToSpeak={sanitizedActiveItemTts}
                        isOnline={isOnline}
                        onCompanionDispatch={onCompanionAudioDispatch}
                        label="Dengar"
                      />
                    </div>
                  )}
                </div>

                {/* Optional Safe Visual Media */}
                {activeItem.visualType !== 'none' && activeItem.visualContent && (
                  <div className="my-0.5 flex scale-[0.82] items-center justify-center sm:my-1.5 sm:scale-100">
                    <VisualMediaRenderer
                      visualType={activeItem.visualType}
                      visualContent={activeItem.visualContent}
                      isOnline={isOnline}
                      alt={activeItem.text}
                      size="sm"
                    />
                  </div>
                )}

                {/* Active Card Content (KaTeX + High Contrast) */}
                <div
                  data-testid="sort-active-card-text"
                  className="font-display line-clamp-3 break-words text-lg leading-snug font-extrabold text-[#151B26] sm:text-2xl min-[1440px]:text-3xl!"
                >
                  <MathTextRenderer text={activeItem.text} />
                </div>

                {/* Crisp Gesture + Keyboard Cue */}
                <p className="mt-1 text-[10px] font-semibold text-[#64748B] sm:mt-2 sm:text-xs">
                  Ketuk/tekan [1–{basketCount}] atau seret kartu ke keranjang
                </p>
              </div>
            </div>
          )
        )}
      </div>

      {/* 4. BOTTOM SMART LIVING BASKETS DROP-ZONE (ZERO SCROLL!) */}
      <section
        aria-label="Keranjang Kategori"
        className="shrink-0 border-t-2 border-[#CBD5E1] bg-[#E8EEF5] px-2 pt-2.5 pb-2 sm:px-4 sm:pt-4 sm:pb-3 min-[1440px]:px-6! min-[1440px]:pt-5! min-[1440px]:pb-4!"
      >
        <div
          data-testid="sort-baskets-grid"
          data-basket-count={basketCount}
          className={`mx-auto grid w-full max-w-6xl gap-2 sm:gap-3 min-[1440px]:gap-4! ${basketGridClass}`}
        >
          {activeRound.baskets.map((basket, index) => {
            const profile =
              BASKET_VISUAL_PROFILES[
                basket.slotIndex % BASKET_VISUAL_PROFILES.length
              ];
            const sortedItems = gameState.roundSortedByBasket[basket.id] ?? [];
            const tokenCount = getVisibleLivingTokenCount(sortedItems.length);
            const isEliminated = gameState.eliminatedBasketIds.includes(
              basket.id,
            );
            const isHovered = !isEliminated && hoveredBasketId === basket.id;
            const isJustCorrect =
              isCorrectLocked &&
              feedback?.kind === 'correct' &&
              feedback.basketId === basket.id;
            const isJustWrong =
              isWrongLocked &&
              feedback?.kind === 'wrong' &&
              feedback.basketId === basket.id;

            const spanClass =
              basketCount === 3 && index === 2
                ? 'col-span-2 sm:col-span-1'
                : '';

            return (
              <div key={basket.id} className={`relative ${spanClass}`}>
                {/* LIVING BASKET RIM: max 6 lightweight abstract colored tokens */}
                {tokenCount > 0 && (
                  <div
                    aria-hidden="true"
                    data-testid={`sort-basket-tokens-${basket.slotIndex + 1}`}
                    className="pointer-events-none absolute -top-2.5 right-3 left-3 z-0 flex items-end justify-center gap-1"
                  >
                    {Array.from({length: tokenCount}).map((_, tIdx) => (
                      <span
                        key={tIdx}
                        className={`${
                          reducedMotion ? '' : 'sac-token-pop'
                        } block h-2.5 w-5 rounded-t-md border border-white/80 shadow-xs sm:h-3 sm:w-6`}
                        style={{
                          backgroundColor: profile.tokenHex,
                          opacity: 0.72 + (tIdx % 3) * 0.1,
                        }}
                      />
                    ))}
                  </div>
                )}

                <button
                  ref={(el) => {
                    if (el) {
                      basketRefs.current.set(basket.id, el);
                    } else {
                      basketRefs.current.delete(basket.id);
                    }
                  }}
                  type="button"
                  data-testid={`sort-basket-${basket.slotIndex + 1}`}
                  data-basket-id={basket.id}
                  data-basket-hovered={isHovered ? 'true' : 'false'}
                  data-eliminated={isEliminated ? 'true' : 'false'}
                  disabled={gameState.phase !== 'playing' || isEliminated}
                  onClick={() => onSubmitBasket(basket.id)}
                  style={{
                    borderColor: isEliminated
                      ? '#94A3B8'
                      : isHovered
                        ? '#151B26'
                        : isJustCorrect
                          ? '#059669'
                          : isJustWrong
                            ? '#D97706'
                            : profile.borderHex,
                    backgroundColor: isEliminated
                      ? '#E2E8F0'
                      : isHovered
                        ? profile.headerBgHex
                        : isJustCorrect
                          ? '#D1FAE5'
                          : profile.bgTintHex,
                  }}
                  className={`sdp-pressable relative z-10 flex h-[clamp(72px,11.2dvh,102px)] w-full flex-col overflow-hidden rounded-2xl border-2 border-b-[5px] text-left shadow-xs transition-transform sm:h-[110px] lg:h-[118px] min-[1440px]:h-[136px]! phone-landscape:h-[clamp(62px,22dvh,84px)]! ${
                    isEliminated
                      ? 'cursor-not-allowed opacity-50'
                      : isHovered
                        ? '-translate-y-1.5 scale-[1.02] shadow-md ring-4 ring-[#1B4FD8]/25'
                        : ''
                  } ${isJustCorrect && !reducedMotion ? 'sac-basket-sway' : ''} ${
                    isJustWrong && !reducedMotion ? 'sac-wrong-shake' : ''
                  }`}
                >
                  {/* Slim Top Header Row: [1]-[4] + Distinct Non-Color Shape on left | Counter or Eliminated on right */}
                  <div
                    className="flex shrink-0 items-center justify-between gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5"
                    style={{
                      backgroundColor: isEliminated
                        ? '#CBD5E1'
                        : profile.headerBgHex,
                    }}
                  >
                    <span
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums sm:text-xs"
                      style={{
                        backgroundColor: isEliminated
                          ? '#64748B'
                          : profile.accentHex,
                      }}
                    >
                      <BasketShapeIcon
                        shape={profile.shape}
                        className="h-3 w-3 shrink-0"
                      />
                      <span>{profile.slotNumber}</span>
                    </span>

                    {isEliminated ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#475569] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                        <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Dieliminasi</span>
                      </span>
                    ) : (
                      <span
                        data-testid={`sort-basket-count-${basket.slotIndex + 1}`}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold tabular-nums sm:text-xs"
                        style={{color: profile.textHex}}
                      >
                        {isJustCorrect && (
                          <Check
                            className="h-3.5 w-3.5 text-[#059669]"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {sortedItems.length}/{basket.expectedItemCount}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Roomy Lower Category Name Area */}
                  <div className="flex min-h-0 flex-1 items-center justify-center px-2.5 py-1 text-center sm:px-3">
                    <span
                      data-testid={`sort-basket-label-${basket.slotIndex + 1}`}
                      className={`line-clamp-3 break-words text-xs leading-tight font-extrabold sm:text-sm min-[1440px]:text-base! ${
                        isEliminated ? 'line-through text-[#64748B]' : ''
                      }`}
                      style={isEliminated ? undefined : {color: profile.textHex}}
                    >
                      <MathTextRenderer text={basket.label} />
                    </span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. INTERMEDIATE ROUND COMPLETE CELEBRATION OVERLAY */}
      {isRoundComplete && (
        <div
          data-testid="sort-round-complete-overlay"
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#0F1B2D]/60 p-4 backdrop-blur-[2px]"
        >
          <div
            className={`${
              reducedMotion ? '' : 'sac-card-enter'
            } w-full max-w-md rounded-3xl border-2 border-[#FDE68A] bg-white p-6 text-center shadow-xl`}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#D97706]">
              <Star className="h-8 w-8 fill-current" aria-hidden="true" />
            </div>
            <h3 className="font-display mt-3 text-xl font-extrabold text-[#151B26] sm:text-2xl">
              Ronde {gameState.currentRoundIndex + 1} Tuntas!
            </h3>
            <p className="mt-1.5 text-sm font-semibold text-[#475569]">
              Ronde ini selesai. Skor sementara:{' '}
              <strong className="text-[#0F4C75] tabular-nums">
                {gameState.score} Poin
              </strong>
              .
            </p>
            {activeRound.pembahasan && (
              <div className="mt-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-left text-xs leading-relaxed text-[#334155]">
                <span className="font-extrabold text-[#0F766E]">Catatan: </span>
                <MathTextRenderer text={activeRound.pembahasan} />
              </div>
            )}
            <button
              type="button"
              data-testid="sort-next-round-btn"
              onClick={onNextRound}
              className="sdp-pressable mt-5 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#B45309] border-b-[4px] bg-[#F59E0B] px-6 text-base font-extrabold text-[#151B26] hover:bg-[#FBBF24]"
            >
              <span>Lanjut Ronde Berikutnya</span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* 5B. NEUTRAL ROUND TIMEOUT OVERLAY (Zero negative points!) */}
      {isRoundTimeout && (
        <div
          data-testid="sort-timeout-overlay"
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#0F1B2D]/60 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-[#CBD5E1] bg-white p-6 text-center shadow-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
              <Clock className="h-8 w-8" aria-hidden="true" />
            </div>
            <h3 className="font-display mt-3 text-xl font-extrabold text-[#151B26] sm:text-2xl">
              Waktu Ronde Selesai!
            </h3>
            <p className="mt-1.5 text-sm font-semibold text-[#475569]">
              Kerja bagus! Semua poin yang sudah terkumpul tetap aman ({gameState.score} Poin).
            </p>
            {activeRound.pembahasan && (
              <div className="mt-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-left text-xs leading-relaxed text-[#334155]">
                <span className="font-extrabold text-[#0F766E]">Ulasan: </span>
                <MathTextRenderer text={activeRound.pembahasan} />
              </div>
            )}
            <button
              type="button"
              data-testid="sort-timeout-continue-btn"
              onClick={onNextRound}
              className="sdp-pressable mt-5 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#0F4C75] border-b-[4px] bg-[#1B4FD8] px-6 text-base font-extrabold text-white hover:bg-[#163FB0]"
            >
              <span>
                {hasNextRound ? 'Lanjut Ronde Berikutnya' : 'Lihat Podium Akhir'}
              </span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* 6. PAUSED OVERLAY (Includes `Kurangi Animasi` toggle + Keyboard Legend) */}
      {isPaused && (
        <div
          data-testid="sort-paused-overlay"
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#0F1B2D]/60 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#CBD5E1] bg-white p-6 text-center shadow-xl">
            <h3 className="font-display text-xl font-extrabold text-[#151B26]">
              Permainan Dijeda
            </h3>
            <p className="mt-1.5 text-sm font-semibold text-[#475569]">
              Timer &amp; ban berjalan berhenti sementara. Tekan{' '}
              <strong>Lanjutkan</strong> atau <strong>P / Esc</strong> bila
              sudah siap.
            </p>

            {/* Reduced Motion Switch inside Pause Overlay */}
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-left">
              <div>
                <p className="text-xs font-extrabold text-[#151B26]">
                  Kurangi Animasi
                </p>
                <p className="text-[11px] font-semibold text-[#64748B]">
                  Matikan konfeti, guncangan, &amp; kilau
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reducedMotion}
                data-testid="sort-reduced-motion-toggle"
                onClick={onToggleReducedMotion}
                className={`min-h-[36px] shrink-0 rounded-xl border-2 px-3 text-xs font-extrabold ${
                  reducedMotion
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#475569]'
                }`}
              >
                {reducedMotion ? 'Aktif' : 'Standar'}
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="sort-resume-btn"
                onClick={onTogglePause}
                className="sdp-pressable inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#1B4FD8] px-5 text-sm font-extrabold text-white hover:bg-[#163FB0]"
              >
                <Play
                  className="h-4 w-4 shrink-0 fill-current"
                  aria-hidden="true"
                />
                <span>Lanjutkan</span>
              </button>
              <button
                type="button"
                data-testid="sort-restart-from-pause-btn"
                onClick={onRestartGame}
                className="sdp-pressable inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-[#CBD5E1] bg-white px-5 text-sm font-bold text-[#151B26] hover:bg-[#F1F5F9]"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Mulai Ulang Sesi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. CONFIRM FINISH EARLY MODAL */}
      {confirmEndOpen && (
        <div
          data-testid="sort-confirm-end-modal"
          className="absolute inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/65 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#CBD5E1] bg-white p-6 text-center shadow-xl">
            <h3 className="font-display text-lg font-extrabold text-[#151B26]">
              Akhiri Sesi Sekarang?
            </h3>
            <p className="mt-1.5 text-sm font-semibold text-[#475569]">
              Skor dan ringkasan kelompok yang sudah dipilah akan ditampilkan di
              podium.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="sort-cancel-end-btn"
                onClick={onCancelFinishEarly}
                className="sdp-pressable min-h-[48px] rounded-2xl border-2 border-[#CBD5E1] bg-white px-4 text-sm font-bold text-[#151B26] hover:bg-[#F1F5F9]"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="sort-confirm-end-btn"
                onClick={onConfirmFinishEarly}
                className="sdp-pressable min-h-[48px] rounded-2xl bg-[#B91C1C] px-4 text-sm font-extrabold text-white hover:bg-[#991B1B]"
              >
                Akhiri
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
