import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  Flag,
  Lightbulb,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {MathTextRenderer} from '../../sdk';
import {
  resolveArrowNavigationTarget,
  type MatchGameState,
  type SelectedCardRef,
} from './engine';

interface AnchorPoint {
  x: number;
  y: number;
}

interface ActiveDragState {
  source: SelectedCardRef;
  pointerX: number;
  pointerY: number;
  hoveredTarget: SelectedCardRef | null;
}

export interface MatchConnectArenaProps {
  gameState: MatchGameState;
  childTouchZone: boolean;
  canTriggerHint: boolean;
  isMuted: boolean;
  reducedMotion: boolean;
  onTapCard: (card: SelectedCardRef) => void;
  onDragConnect: (
    source: SelectedCardRef,
    target: SelectedCardRef | null,
  ) => void;
  onTriggerHint: () => void;
  onToggleMute: () => void;
  onToggleReducedMotion: () => void;
  onTogglePause: () => void;
  onRequestFinishEarly: () => void;
  onConfirmFinishEarly: () => void;
  onCancelFinishEarly: () => void;
  confirmEndOpen: boolean;
  onNextRound: () => void;
  headerRightSlot?: React.ReactNode;
  bottomToolbarSlot?: React.ReactNode;
}

function getCardKey(side: 'left' | 'right', pairId: string): string {
  return `${side}:${pairId}`;
}

function buildBezierPath(p1: AnchorPoint, p2: AnchorPoint): string {
  const dx = p2.x - p1.x;
  const pull = Math.max(28, Math.abs(dx) * 0.48);
  const c1x = dx >= 0 ? p1.x + pull : p1.x - pull;
  const c2x = dx >= 0 ? p2.x - pull : p2.x + pull;
  return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${c1x.toFixed(1)} ${p1.y.toFixed(1)}, ${c2x.toFixed(1)} ${p2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
}

function formatRemainingTime(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Responsive Multi-Device Arena for Game 02: Match & Connect (Tahap 5A + 5B V1.1).
 * - Preserves 5A Tap-to-Pair, Pointer Drag-to-Connect, and ResizeObserver SVG accuracy.
 * - Adds Keyboard Nav (Tab/Arrows + Enter/Space), Petunjuk Guru (with 2x wrong soft pulse),
 *   Audio Mute/Speaker control, Countdown Timer + Neutral Discussion Lines, Kurangi Animasi toggle,
 *   and Estafet Tim scoreboard.
 */
export const MatchConnectArena: React.FC<MatchConnectArenaProps> = ({
  gameState,
  childTouchZone,
  canTriggerHint,
  isMuted,
  reducedMotion,
  onTapCard,
  onDragConnect,
  onTriggerHint,
  onToggleMute,
  onToggleReducedMotion,
  onTogglePause,
  onRequestFinishEarly,
  onConfirmFinishEarly,
  onCancelFinishEarly,
  confirmEndOpen,
  onNextRound,
  headerRightSlot,
  bottomToolbarSlot,
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const anchorRefs = useRef<Map<string, HTMLElement>>(new Map());
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());

  const [boardSize, setBoardSize] = useState<{width: number; height: number}>({
    width: 800,
    height: 460,
  });
  const [anchorCoords, setAnchorCoords] = useState<Record<string, AnchorPoint>>(
    {},
  );
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const [discussionVisibleOverride, setDiscussionVisibleOverride] = useState<
    boolean | null
  >(null);

  const suppressNextClickUntilRef = useRef<number>(0);

  const currentRound = gameState.rounds[gameState.currentRoundIndex];
  const isLastRound =
    gameState.currentRoundIndex + 1 >= gameState.rounds.length;
  const isPaused = gameState.phase === 'paused';
  const isRoundClear = gameState.phase === 'round_clear';
  const isRoundTimeout = gameState.phase === 'round_timeout';
  const isMismatchLocked = gameState.phase === 'mismatch_lock';
  const isEstafet = gameState.config.playMode === 'estafet';

  const showDiscussionLines =
    isRoundTimeout &&
    (discussionVisibleOverride ?? gameState.config.showDiscussionOnTimeout);

  const interactionDisabled =
    isPaused ||
    isRoundClear ||
    isRoundTimeout ||
    isMismatchLocked ||
    confirmEndOpen;

  // Reset local discussion override on round change
  useEffect(() => {
    setDiscussionVisibleOverride(null);
  }, [gameState.currentRoundIndex, gameState.phase]);

  // Global Esc shortcut for Pause / Closing Confirm Modal
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmEndOpen) {
        e.preventDefault();
        onCancelFinishEarly();
        return;
      }
      if (
        gameState.phase === 'playing' ||
        gameState.phase === 'paused' ||
        gameState.phase === 'mismatch_lock'
      ) {
        e.preventDefault();
        onTogglePause();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [confirmEndOpen, gameState.phase, onCancelFinishEarly, onTogglePause]);

  const pairMarkerMap = useMemo(() => {
    const map = new Map<string, string>();
    if (currentRound) {
      for (const pair of currentRound.pairs) {
        map.set(pair.pairId, pair.markerLabel);
      }
    }
    return map;
  }, [currentRound]);

  const unmatchedRoundPairs = useMemo(() => {
    if (!currentRound) return [];
    return currentRound.pairs.filter(
      (pair) => !gameState.matchedPairIds.includes(pair.pairId),
    );
  }, [currentRound, gameState.matchedPairIds]);

  const recomputeCoords = useCallback(() => {
    const boardEl = boardRef.current;
    if (!boardEl) return;
    const boardRect = boardEl.getBoundingClientRect();
    if (boardRect.width <= 0 || boardRect.height <= 0) return;

    const nextCoords: Record<string, AnchorPoint> = {};
    anchorRefs.current.forEach((anchorEl, key) => {
      const rect = anchorEl.getBoundingClientRect();
      if (rect.width <= 0 && rect.height <= 0) return;
      nextCoords[key] = {
        x: rect.left - boardRect.left + rect.width / 2,
        y: rect.top - boardRect.top + rect.height / 2,
      };
    });

    setBoardSize({
      width: Math.round(boardRect.width),
      height: Math.round(boardRect.height),
    });
    setAnchorCoords(nextCoords);
  }, []);

  useLayoutEffect(() => {
    recomputeCoords();
    const rafId = window.requestAnimationFrame(recomputeCoords);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    recomputeCoords,
    gameState.currentRoundIndex,
    gameState.matchedPairIds.length,
    gameState.phase,
    currentRound?.pairs.length,
    childTouchZone,
    showDiscussionLines,
  ]);

  // Dynamic ResizeObserver + resize/orientation listener for zero coordinate drift
  useEffect(() => {
    const boardEl = boardRef.current;
    if (!boardEl) return;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        recomputeCoords();
      });
      observer.observe(boardEl);
      cardRefs.current.forEach((cardEl) => {
        observer?.observe(cardEl);
      });
    }

    const onWindowResize = () => {
      recomputeCoords();
      window.requestAnimationFrame(recomputeCoords);
    };

    window.addEventListener('resize', onWindowResize);
    window.addEventListener('orientationchange', onWindowResize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('orientationchange', onWindowResize);
    };
  }, [recomputeCoords, gameState.currentRoundIndex, gameState.phase]);

  const findDropTargetCard = useCallback(
    (
      clientX: number,
      clientY: number,
      sourceSide: 'left' | 'right',
    ): SelectedCardRef | null => {
      const targetSide = sourceSide === 'left' ? 'right' : 'left';

      const el = document.elementFromPoint(clientX, clientY);
      const cardAttrEl = el?.closest?.('[data-card-side][data-pair-id]') as
        | HTMLElement
        | null;
      if (cardAttrEl) {
        const hitSide = cardAttrEl.dataset.cardSide;
        const hitPairId = cardAttrEl.dataset.pairId;
        if (
          hitSide === targetSide &&
          hitPairId &&
          !gameState.matchedPairIds.includes(hitPairId)
        ) {
          return {side: targetSide, pairId: hitPairId};
        }
      }

      const pad = 10;
      for (const [key, cardEl] of cardRefs.current.entries()) {
        if (!key.startsWith(`${targetSide}:`)) continue;
        const pairId = key.slice(targetSide.length + 1);
        if (gameState.matchedPairIds.includes(pairId)) continue;

        const rect = cardEl.getBoundingClientRect();
        if (
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad
        ) {
          return {side: targetSide, pairId};
        }
      }

      return null;
    },
    [gameState.matchedPairIds],
  );

  const handleCardPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>, card: SelectedCardRef) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
        return;
      }
      if (interactionDisabled) return;
      if (gameState.matchedPairIds.includes(card.pairId)) return;

      const boardEl = boardRef.current;
      if (!boardEl) return;

      recomputeCoords();
      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      let isDragging = false;

      const updateDrag = (clientX: number, clientY: number) => {
        const rect = boardEl.getBoundingClientRect();
        const hoveredTarget = findDropTargetCard(clientX, clientY, card.side);
        setDragState({
          source: card,
          pointerX: clientX - rect.left,
          pointerY: clientY - rect.top,
          hoveredTarget,
        });
      };

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        const dist = Math.hypot(
          moveEvent.clientX - startX,
          moveEvent.clientY - startY,
        );
        if (!isDragging && dist > 8) {
          isDragging = true;
        }
        if (isDragging) {
          moveEvent.preventDefault();
          updateDrag(moveEvent.clientX, moveEvent.clientY);
        }
      };

      const cleanupListeners = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
      };

      const onPointerUp = (upEvent: PointerEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        cleanupListeners();

        if (isDragging) {
          suppressNextClickUntilRef.current = Date.now() + 180;
          const target = findDropTargetCard(
            upEvent.clientX,
            upEvent.clientY,
            card.side,
          );
          setDragState(null);
          onDragConnect(card, target);
        } else {
          suppressNextClickUntilRef.current = Date.now() + 180;
          setDragState(null);
          onTapCard(card);
        }
      };

      const onPointerCancel = (cancelEvent: PointerEvent) => {
        if (cancelEvent.pointerId !== pointerId) return;
        cleanupListeners();
        setDragState(null);
      };

      window.addEventListener('pointermove', onPointerMove, {passive: false});
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);
    },
    [
      interactionDisabled,
      gameState.matchedPairIds,
      recomputeCoords,
      findDropTargetCard,
      onDragConnect,
      onTapCard,
    ],
  );

  const handleCardClick = useCallback(
    (card: SelectedCardRef) => {
      if (Date.now() < suppressNextClickUntilRef.current) return;
      if (interactionDisabled) return;
      onTapCard(card);
    },
    [interactionDisabled, onTapCard],
  );

  const handleCardKeyDown = useCallback(
    (
      e: React.KeyboardEvent<HTMLButtonElement>,
      side: 'left' | 'right',
      slotIndex: number,
    ) => {
      if (!currentRound || interactionDisabled) return;
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        const nextTarget = resolveArrowNavigationTarget(
          currentRound,
          gameState.matchedPairIds,
          side,
          slotIndex,
          e.key,
        );
        if (nextTarget) {
          const targetEl = cardRefs.current.get(
            getCardKey(nextTarget.side, nextTarget.pairId),
          );
          targetEl?.focus();
        }
      }
    },
    [currentRound, gameState.matchedPairIds, interactionDisabled],
  );

  const registerCardRef = useCallback(
    (side: 'left' | 'right', pairId: string) => (el: HTMLElement | null) => {
      const key = getCardKey(side, pairId);
      if (el) {
        cardRefs.current.set(key, el);
      } else {
        cardRefs.current.delete(key);
      }
    },
    [],
  );

  const registerAnchorRef = useCallback(
    (side: 'left' | 'right', pairId: string) => (el: HTMLElement | null) => {
      const key = getCardKey(side, pairId);
      if (el) {
        anchorRefs.current.set(key, el);
      } else {
        anchorRefs.current.delete(key);
      }
    },
    [],
  );

  if (!currentRound) {
    return null;
  }

  const matchedThisRound = gameState.matchedPairIds.length;
  const totalInRound = currentRound.pairs.length;
  const isTimerLow =
    gameState.timerEnabled &&
    gameState.roundRemainingMs > 0 &&
    gameState.roundRemainingMs <= 10_000;

  const setSelectedDragStart = dragState
    ? anchorCoords[getCardKey(dragState.source.side, dragState.source.pairId)]
    : null;

  const hintActiveAndUnmatched =
    gameState.activeHintPairId &&
    !gameState.matchedPairIds.includes(gameState.activeHintPairId)
      ? gameState.activeHintPairId
      : null;

  return (
    <div
      data-testid="match-active-stage"
      className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-3xl border-2 border-[#1E3A5F] bg-[#0B1E36] p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-white shadow-sm sm:gap-3 sm:p-4 min-[1440px]:p-6! phone-landscape:gap-1.5! phone-landscape:rounded-2xl! phone-landscape:p-2!"
    >
      {/* TOP COMPACT ARENA HUD (Responsive across HP 390px -> Tablet 768px -> Laptop 1280px -> IFP 1920px) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-[#234876] bg-[#102B4E] px-2 py-2 sm:gap-2 sm:px-4 phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-1!">
        {/* Left: Pause & End Early */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="match-pause-btn"
            aria-pressed={isPaused}
            title="Jeda Permainan (Esc)"
            onClick={onTogglePause}
            className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#3B6699] bg-[#163861] px-2.5 text-xs font-extrabold text-white hover:bg-[#1E487A] sm:min-h-[48px] sm:px-3.5 sm:text-sm phone-landscape:min-h-[34px]! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:text-xs!"
          >
            {isPaused ? (
              <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isPaused ? 'Lanjut' : 'Jeda'}</span>
          </button>

          <button
            type="button"
            data-testid="match-end-btn"
            title="Akhiri Sesi"
            aria-label="Akhiri Sesi"
            onClick={onRequestFinishEarly}
            className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#3B6699] bg-[#102B4E] px-2.5 text-xs font-bold text-[#CBD5E1] hover:bg-[#163861] hover:text-white sm:min-h-[48px] sm:px-3.5 sm:text-sm phone-landscape:min-h-[34px]! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:text-xs!"
          >
            <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Akhiri</span>
          </button>
        </div>

        {/* Center Metrics Strip: Ronde + Pasangan + Optional Timer */}
        <div className="flex items-center gap-2.5 sm:gap-5">
          <div className="text-center">
            <p className="text-[10px] font-bold tracking-wider text-[#93C5FD] uppercase sm:text-xs">
              Ronde
            </p>
            <p
              data-testid="match-hud-round"
              className="font-display text-sm font-extrabold text-white tabular-nums sm:text-lg min-[1440px]:text-2xl!"
            >
              {gameState.currentRoundIndex + 1} / {gameState.rounds.length}
            </p>
          </div>

          <div className="h-6 w-px bg-[#234876] sm:h-7" aria-hidden="true" />

          <div className="text-center">
            <p className="text-[10px] font-bold tracking-wider text-[#86EFAC] uppercase sm:text-xs">
              Pasangan
            </p>
            <p
              data-testid="match-hud-pairs"
              className="font-display text-sm font-extrabold text-[#4ADE80] tabular-nums sm:text-lg min-[1440px]:text-2xl!"
            >
              {matchedThisRound} / {totalInRound}
            </p>
          </div>

          {gameState.timerEnabled && (
            <>
              <div className="h-6 w-px bg-[#234876] sm:h-7" aria-hidden="true" />
              <div
                data-testid="match-hud-timer"
                className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 sm:px-3 sm:py-1.5 ${
                  isRoundTimeout
                    ? 'border-[#94A3B8] bg-[#1E293B] text-[#E2E8F0]'
                    : isTimerLow
                      ? 'border-[#FBBF24] bg-[#78350F]/80 text-[#FEF3C7]'
                      : 'border-[#3B6699] bg-[#0B1E36] text-[#F8FAFC]'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="font-mono-data text-sm font-extrabold tabular-nums sm:text-lg min-[1440px]:text-2xl!">
                  {formatRemainingTime(gameState.roundRemainingMs)}
                </span>
              </div>
            </>
          )}

          {!gameState.timerEnabled && (
            <>
              <div className="hidden h-7 w-px bg-[#234876] md:block" aria-hidden="true" />
              <div className="hidden text-center md:block">
                <p className="text-[10px] font-bold tracking-wider text-[#FDE68A] uppercase sm:text-xs">
                  Tepat Pertama
                </p>
                <p
                  data-testid="match-hud-first-try"
                  className="font-display text-sm font-extrabold text-[#FBBF24] tabular-nums sm:text-lg min-[1440px]:text-2xl!"
                >
                  {gameState.correctFirstTryCount}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Right Controls: Petunjuk Guru + Audio Speaker/Mute (+ optional extension slot) */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="match-hint-btn"
            aria-label="Petunjuk Guru"
            title={
              gameState.hintOfferSoftPulse
                ? 'Siswa 2x belum cocok — ketuk untuk sorot 1 petunjuk'
                : 'Sorot satu pasangan sebagai petunjuk (tanpa penalti)'
            }
            disabled={!canTriggerHint || interactionDisabled}
            onClick={onTriggerHint}
            className={`sdp-pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[48px] sm:px-3.5 sm:text-sm min-[1440px]:px-4! ${
              gameState.hintOfferSoftPulse && canTriggerHint
                ? `border-[#FBBF24] bg-[#B45309] text-white shadow-[0_0_0_3px_rgba(251,191,36,0.4)] ${
                    reducedMotion ? '' : 'animate-pulse'
                  }`
                : 'border-[#3B6699] bg-[#163861] text-[#FDE68A] hover:bg-[#1E487A]'
            }`}
          >
            <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Petunjuk</span>
          </button>

          <button
            type="button"
            data-testid="match-audio-toggle-btn"
            aria-pressed={!isMuted}
            aria-label={
              isMuted
                ? 'Aktifkan suara pelafalan'
                : 'Bisukan suara pelafalan'
            }
            title={isMuted ? 'Suara dibisukan' : 'Suara aktif'}
            onClick={onToggleMute}
            className={`sdp-pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border px-2.5 text-xs font-extrabold transition-colors sm:min-h-[48px] sm:min-w-[48px] ${
              isMuted
                ? 'border-[#475569] bg-[#0F172A] text-[#94A3B8] hover:text-white'
                : 'border-[#0E7490] bg-[#155E75] text-white hover:bg-[#0E7490]'
            }`}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {headerRightSlot}
        </div>
      </div>

      {/* ESTAFET TIM SCOREBOARD STRIP (Only visible when playMode === 'estafet') */}
      {isEstafet && (
        <div
          data-testid="match-estafet-scoreboard"
          className="mx-auto grid w-full max-w-4xl shrink-0 grid-cols-2 gap-2 sm:gap-4"
        >
          <div
            data-testid="match-team-left-card"
            data-active-turn={gameState.activeTeam === 'left' ? 'true' : 'false'}
            className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-1.5 transition-colors sm:px-4 sm:py-2 ${
              gameState.activeTeam === 'left'
                ? 'border-[#38BDF8] bg-[#0C4A6E] text-white shadow-xs'
                : 'border-[#1E3A5F] bg-[#102B4E]/60 text-[#CBD5E1]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                  gameState.activeTeam === 'left'
                    ? 'bg-[#38BDF8] text-[#082F49]'
                    : 'bg-[#1E3A5F] text-[#93C5FD]'
                }`}
                aria-hidden="true"
              >
                ◆
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold sm:text-sm">
                  {gameState.config.teamLeftName}
                </p>
                {gameState.activeTeam === 'left' && (
                  <p className="text-[10px] font-bold text-[#BAE6FD]">
                    ● Giliran Aktif
                  </p>
                )}
              </div>
            </div>
            <span
              data-testid="match-team-left-score"
              className="font-display shrink-0 text-lg font-extrabold tabular-nums sm:text-xl min-[1440px]:text-2xl!"
            >
              {gameState.teamLeftScore}
            </span>
          </div>

          <div
            data-testid="match-team-right-card"
            data-active-turn={gameState.activeTeam === 'right' ? 'true' : 'false'}
            className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-1.5 transition-colors sm:px-4 sm:py-2 ${
              gameState.activeTeam === 'right'
                ? 'border-[#FBBF24] bg-[#78350F]/80 text-white shadow-xs'
                : 'border-[#1E3A5F] bg-[#102B4E]/60 text-[#CBD5E1]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                  gameState.activeTeam === 'right'
                    ? 'bg-[#FBBF24] text-[#451A03]'
                    : 'bg-[#1E3A5F] text-[#FDE68A]'
                }`}
                aria-hidden="true"
              >
                ★
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold sm:text-sm">
                  {gameState.config.teamRightName}
                </p>
                {gameState.activeTeam === 'right' && (
                  <p className="text-[10px] font-bold text-[#FDE68A]">
                    ● Giliran Aktif
                  </p>
                )}
              </div>
            </div>
            <span
              data-testid="match-team-right-score"
              className="font-display shrink-0 text-lg font-extrabold tabular-nums sm:text-xl min-[1440px]:text-2xl!"
            >
              {gameState.teamRightScore}
            </span>
          </div>
        </div>
      )}

      {/* Instruction Prompt Line */}
      <div className="shrink-0 px-1 pt-0.5 text-center sm:pt-1">
        <p
          data-testid="match-round-prompt"
          className="font-display text-[clamp(14px,2.5vw,19px)] leading-snug font-extrabold text-[#F8FAFC] min-[1440px]:text-3xl!"
        >
          <MathTextRenderer text={currentRound.prompt} />
        </p>
      </div>

      {/* NON-BLOCKING TIMEOUT DISCUSSION BANNER (Top of board, keeps all cards & dashed lines visible!) */}
      {isRoundTimeout && (
        <div
          data-testid="match-timeout-banner"
          role="region"
          aria-label="Waktu ronde selesai"
          className="mx-auto flex w-full max-w-4xl shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#94A3B8] bg-[#1E293B] px-3 py-2 shadow-sm sm:px-4"
        >
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold text-white sm:text-base">
              Waktu Ronde Selesai — {matchedThisRound} / {totalInRound} pasangan cocok
            </p>
            <p className="text-[11px] font-medium text-[#CBD5E1] sm:text-xs">
              {showDiscussionLines
                ? 'Garis putus-putus netral menunjukkan pembahasan pasangan yang tersisa.'
                : 'Tekan Tampilkan Pembahasan untuk mengulas jawaban bersama.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unmatchedRoundPairs.length > 0 && (
              <button
                type="button"
                data-testid="match-toggle-discussion-btn"
                onClick={() => setDiscussionVisibleOverride(!showDiscussionLines)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#64748B] bg-[#0F172A] px-3 text-xs font-bold text-[#E2E8F0] hover:bg-[#334155]"
              >
                {showDiscussionLines ? (
                  <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {showDiscussionLines ? 'Sembunyikan' : 'Pembahasan'}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="match-timeout-next-btn"
              onClick={onNextRound}
              className="sdp-pressable inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#F59E0B] px-4 text-xs font-extrabold text-[#151B26] hover:bg-[#FBBF24] sm:text-sm"
            >
              {isLastRound ? 'Lihat Hasil Akhir' : 'Lanjut Ronde Berikutnya'}
            </button>
          </div>
        </div>
      )}

      {/* TWO-COLUMN MATCHING BOARD + PRECISION SVG OVERLAY */}
      <div
        ref={boardRef}
        data-testid="match-board"
        className={`relative flex min-h-0 flex-1 flex-col justify-center phone-landscape:justify-start! phone-landscape:overflow-y-auto! phone-landscape:pt-0! ${
          childTouchZone && !isRoundTimeout
            ? 'sm:pt-[4vh] min-[1440px]:pt-[6vh]!'
            : ''
        }`}
      >
        {/* Live SVG Curve Layer (Pointer-Events-None, Auto-Synced via ResizeObserver) */}
        <svg
          data-testid="match-svg-layer"
          width={boardSize.width}
          height={boardSize.height}
          viewBox={`0 0 ${Math.max(1, boardSize.width)} ${Math.max(1, boardSize.height)}`}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {/* 1. Locked Matched Green Bezier Lines + Color-Blind Friendly Checkmark + Marker */}
          {gameState.matchedPairIds.map((pairId) => {
            const leftPt = anchorCoords[getCardKey('left', pairId)];
            const rightPt = anchorCoords[getCardKey('right', pairId)];
            if (!leftPt || !rightPt) return null;

            const pathD = buildBezierPath(leftPt, rightPt);
            const midX = (leftPt.x + rightPt.x) / 2;
            const midY = (leftPt.y + rightPt.y) / 2;
            const marker = pairMarkerMap.get(pairId) ?? '✓';

            return (
              <g
                key={`matched-line-${pairId}`}
                data-testid={`matched-svg-line-${pairId}`}
              >
                <path
                  d={pathD}
                  fill="none"
                  stroke="#15803D"
                  strokeOpacity={0.35}
                  strokeWidth={11}
                  strokeLinecap="round"
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth={5}
                  strokeLinecap="round"
                />
                <circle
                  cx={midX}
                  cy={midY}
                  r={boardSize.width < 460 ? 11 : 14}
                  fill="#15803D"
                  stroke="#DCFCE7"
                  strokeWidth={2}
                />
                <text
                  x={midX}
                  y={midY + 3.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={boardSize.width < 460 ? '10' : '11'}
                  fontWeight="800"
                >
                  ✓{marker}
                </text>
              </g>
            );
          })}

          {/* 2. Neutral Dashed Discussion Lines on Timeout (ResizeObserver synced) */}
          {showDiscussionLines &&
            unmatchedRoundPairs.map((pair) => {
              const leftPt = anchorCoords[getCardKey('left', pair.pairId)];
              const rightPt = anchorCoords[getCardKey('right', pair.pairId)];
              if (!leftPt || !rightPt) return null;

              const pathD = buildBezierPath(leftPt, rightPt);
              const midX = (leftPt.x + rightPt.x) / 2;
              const midY = (leftPt.y + rightPt.y) / 2;

              return (
                <g
                  key={`discussion-line-${pair.pairId}`}
                  data-testid={`discussion-svg-line-${pair.pairId}`}
                >
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth={4}
                    strokeDasharray="10 7"
                    strokeLinecap="round"
                    strokeOpacity={0.9}
                  />
                  <circle
                    cx={midX}
                    cy={midY}
                    r={boardSize.width < 460 ? 11 : 14}
                    fill="#334155"
                    stroke="#E2E8F0"
                    strokeWidth={2}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize={boardSize.width < 460 ? '10' : '11'}
                    fontWeight="800"
                  >
                    •{pair.markerLabel}
                  </text>
                </g>
              );
            })}

          {/* 3. Active Teacher Hint Guide Arc */}
          {hintActiveAndUnmatched &&
            (() => {
              const leftPt =
                anchorCoords[getCardKey('left', hintActiveAndUnmatched)];
              const rightPt =
                anchorCoords[getCardKey('right', hintActiveAndUnmatched)];
              if (!leftPt || !rightPt) return null;
              const pathD = buildBezierPath(leftPt, rightPt);
              const midX = (leftPt.x + rightPt.x) / 2;
              const midY = (leftPt.y + rightPt.y) / 2;
              const marker = pairMarkerMap.get(hintActiveAndUnmatched) ?? '?';

              return (
                <g data-testid="hint-svg-line">
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth={4.5}
                    strokeDasharray="8 6"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={midX}
                    cy={midY}
                    r={boardSize.width < 460 ? 11 : 14}
                    fill="#0369A1"
                    stroke="#BAE6FD"
                    strokeWidth={2}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={boardSize.width < 460 ? '9' : '11'}
                    fontWeight="800"
                  >
                    ★{marker}
                  </text>
                </g>
              );
            })()}

          {/* 4. Mismatch Soft Red Curve (~320ms, zero negative score) */}
          {gameState.mismatchFlash &&
            (() => {
              const leftPt =
                anchorCoords[
                  getCardKey('left', gameState.mismatchFlash.leftPairId)
                ];
              const rightPt =
                anchorCoords[
                  getCardKey('right', gameState.mismatchFlash.rightPairId)
                ];
              if (!leftPt || !rightPt) return null;
              const pathD = buildBezierPath(leftPt, rightPt);
              const midX = (leftPt.x + rightPt.x) / 2;
              const midY = (leftPt.y + rightPt.y) / 2;

              return (
                <g
                  data-testid="mismatch-svg-line"
                  className={
                    reducedMotion ? '' : 'translate-x-1 transition-transform'
                  }
                >
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#F87171"
                    strokeWidth={5}
                    strokeDasharray="8 6"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={midX}
                    cy={midY}
                    r={13}
                    fill="#B91C1C"
                    stroke="#FECACA"
                    strokeWidth={2}
                  />
                  <text
                    x={midX}
                    y={midY + 4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="12"
                    fontWeight="800"
                  >
                    ✕
                  </text>
                </g>
              );
            })()}

          {/* 5. Active Pointer Drag Bezier Line */}
          {dragState &&
            setSelectedDragStart &&
            (() => {
              const targetAnchor = dragState.hoveredTarget
                ? anchorCoords[
                    getCardKey(
                      dragState.hoveredTarget.side,
                      dragState.hoveredTarget.pairId,
                    )
                  ]
                : null;
              const endPt = targetAnchor ?? {
                x: dragState.pointerX,
                y: dragState.pointerY,
              };
              const pathD =
                dragState.source.side === 'left'
                  ? buildBezierPath(setSelectedDragStart, endPt)
                  : buildBezierPath(endPt, setSelectedDragStart);

              return (
                <g data-testid="active-drag-svg-line">
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#F59E0B"
                    strokeOpacity={0.38}
                    strokeWidth={10}
                    strokeLinecap="round"
                  />
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#FBBF24"
                    strokeWidth={4.5}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={endPt.x}
                    cy={endPt.y}
                    r={7}
                    fill="#FBBF24"
                    stroke="#FEF3C7"
                    strokeWidth={2}
                  />
                </g>
              );
            })()}
        </svg>

        {/* Responsive 2-Column Grid across 4 Breakpoints (<640px | 640-1024px | 1024-1440px | >=1440px) */}
        <div
          className="relative z-20 mx-auto grid w-full max-w-[1680px] touch-none grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-x-9 sm:gap-x-16 md:gap-x-24 lg:gap-x-32 xl:gap-x-40 min-[1440px]:gap-x-48!"
        >
          {/* LEFT COLUMN */}
          <div
            data-testid="match-column-left"
            className="flex flex-col justify-center gap-2.5 sm:gap-3.5 min-[1440px]:gap-5! phone-landscape:gap-1.5!"
          >
            {currentRound.leftCards.map((card) => {
              const isMatched = gameState.matchedPairIds.includes(card.pairId);
              const isHinted =
                !isMatched && hintActiveAndUnmatched === card.pairId;
              const isDiscussionHighlight =
                !isMatched && showDiscussionLines;
              const isSelected =
                (gameState.selectedCard?.side === 'left' &&
                  gameState.selectedCard.pairId === card.pairId) ||
                (dragState?.source.side === 'left' &&
                  dragState.source.pairId === card.pairId) ||
                (dragState?.hoveredTarget?.side === 'left' &&
                  dragState.hoveredTarget.pairId === card.pairId);
              const isMismatching =
                gameState.mismatchFlash?.leftPairId === card.pairId;
              const marker = pairMarkerMap.get(card.pairId);

              return (
                <button
                  key={getCardKey('left', card.pairId)}
                  ref={registerCardRef('left', card.pairId)}
                  type="button"
                  tabIndex={isMatched || interactionDisabled ? -1 : 0}
                  data-testid={`match-card-left-${card.slotIndex}`}
                  data-card-side="left"
                  data-pair-id={card.pairId}
                  data-matched={isMatched ? 'true' : 'false'}
                  data-hinted={isHinted ? 'true' : 'false'}
                  disabled={interactionDisabled || isMatched}
                  aria-pressed={isSelected}
                  onPointerDown={(e) =>
                    handleCardPointerDown(e, {
                      side: 'left',
                      pairId: card.pairId,
                    })
                  }
                  onClick={() =>
                    handleCardClick({side: 'left', pairId: card.pairId})
                  }
                  onKeyDown={(e) =>
                    handleCardKeyDown(e, 'left', card.slotIndex)
                  }
                  className={`group relative flex min-h-[58px] w-full items-center justify-between gap-1.5 rounded-2xl border-2 px-2.5 py-2 text-left select-none focus-visible:ring-4 focus-visible:ring-[#FDE047] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-[76px] sm:gap-3 sm:px-4 sm:py-3 min-[1440px]:min-h-[106px]! min-[1440px]:px-6! min-[1440px]:py-4! phone-landscape:min-h-[44px]! phone-landscape:gap-2! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-1.5! ${
                    reducedMotion ? '' : 'transition-all'
                  } ${
                    isMatched
                      ? 'border-[#22C55E] bg-[#14532D]/70 text-[#DCFCE7] opacity-85'
                      : isMismatching
                        ? `${reducedMotion ? '' : 'translate-x-1'} border-[#F87171] bg-[#7F1D1D]/75 text-white`
                        : isSelected
                          ? `${reducedMotion ? '' : 'scale-[1.02]'} border-[#FBBF24] bg-[#1E487A] text-white shadow-[0_0_0_3px_rgba(251,191,36,0.35)]`
                          : isHinted
                            ? 'border-dashed border-[#38BDF8] bg-[#0C4A6E] text-white shadow-[0_0_0_3px_rgba(56,189,248,0.3)]'
                            : isDiscussionHighlight
                              ? 'border-dashed border-[#CBD5E1] bg-[#1E293B] text-[#F1F5F9]'
                              : 'border-[#3B6699] bg-[#16385E] text-white hover:border-[#60A5FA] hover:bg-[#1B4573]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold sm:h-7 sm:w-7 sm:text-xs min-[1440px]:h-10! min-[1440px]:w-10! min-[1440px]:text-lg! ${
                        isMatched
                          ? 'bg-[#22C55E] text-[#052E16]'
                          : isSelected
                            ? 'bg-[#FBBF24] text-[#151B26]'
                            : isHinted
                              ? 'bg-[#38BDF8] text-[#082F49]'
                              : isDiscussionHighlight
                                ? 'bg-[#475569] text-white'
                                : 'bg-[#0B1E36] text-[#93C5FD]'
                      }`}
                    >
                      {isMatched ? (
                        <Check
                          className="h-3.5 w-3.5 sm:h-4 sm:w-4 min-[1440px]:h-5! min-[1440px]:w-5!"
                          aria-hidden="true"
                        />
                      ) : isHinted ? (
                        `★${marker ?? ''}`
                      ) : (
                        marker ?? card.slotIndex + 1
                      )}
                    </span>

                    <span className="font-display line-clamp-3 min-w-0 flex-1 break-words text-[clamp(12px,3.2vw,15px)] leading-snug font-extrabold sm:text-[clamp(14px,1.7vw,19px)] min-[1440px]:text-[clamp(22px,1.6vw,30px)]!">
                      <MathTextRenderer text={card.text} />
                    </span>
                  </div>

                  {/* Inner-Edge Anchor Dot (>= 48x48 px on IFP >=1440px) */}
                  <span
                    ref={registerAnchorRef('left', card.pairId)}
                    data-anchor-key={getCardKey('left', card.pairId)}
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 sm:h-9 sm:w-9 min-[1440px]:h-12! min-[1440px]:w-12! ${
                      reducedMotion ? '' : 'transition-transform'
                    } ${
                      isMatched
                        ? 'border-[#DCFCE7] bg-[#22C55E] text-[#052E16]'
                        : isSelected
                          ? `${reducedMotion ? '' : 'animate-pulse'} border-[#FEF3C7] bg-[#FBBF24] text-[#151B26]`
                          : isHinted
                            ? 'border-[#BAE6FD] bg-[#38BDF8] text-[#082F49]'
                            : 'border-[#60A5FA] bg-[#0B1E36] group-hover:scale-110'
                    }`}
                  >
                    {isMatched ? (
                      <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 min-[1440px]:h-6! min-[1440px]:w-6!" />
                    ) : (
                      <span
                        className={`h-2.5 w-2.5 rounded-full sm:h-3 sm:w-3 min-[1440px]:h-4! min-[1440px]:w-4! ${
                          isSelected || isHinted ? 'bg-[#151B26]' : 'bg-[#60A5FA]'
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* RIGHT COLUMN */}
          <div
            data-testid="match-column-right"
            className="flex flex-col justify-center gap-2.5 sm:gap-3.5 min-[1440px]:gap-5! phone-landscape:gap-1.5!"
          >
            {currentRound.rightCards.map((card) => {
              const isMatched = gameState.matchedPairIds.includes(card.pairId);
              const isHinted =
                !isMatched && hintActiveAndUnmatched === card.pairId;
              const isDiscussionHighlight =
                !isMatched && showDiscussionLines;
              const isSelected =
                (gameState.selectedCard?.side === 'right' &&
                  gameState.selectedCard.pairId === card.pairId) ||
                (dragState?.source.side === 'right' &&
                  dragState.source.pairId === card.pairId) ||
                (dragState?.hoveredTarget?.side === 'right' &&
                  dragState.hoveredTarget.pairId === card.pairId);
              const isMismatching =
                gameState.mismatchFlash?.rightPairId === card.pairId;
              const marker = pairMarkerMap.get(card.pairId);

              return (
                <button
                  key={getCardKey('right', card.pairId)}
                  ref={registerCardRef('right', card.pairId)}
                  type="button"
                  tabIndex={isMatched || interactionDisabled ? -1 : 0}
                  data-testid={`match-card-right-${card.slotIndex}`}
                  data-card-side="right"
                  data-pair-id={card.pairId}
                  data-matched={isMatched ? 'true' : 'false'}
                  data-hinted={isHinted ? 'true' : 'false'}
                  disabled={interactionDisabled || isMatched}
                  aria-pressed={isSelected}
                  onPointerDown={(e) =>
                    handleCardPointerDown(e, {
                      side: 'right',
                      pairId: card.pairId,
                    })
                  }
                  onClick={() =>
                    handleCardClick({side: 'right', pairId: card.pairId})
                  }
                  onKeyDown={(e) =>
                    handleCardKeyDown(e, 'right', card.slotIndex)
                  }
                  className={`group relative flex min-h-[58px] w-full items-center justify-between gap-1.5 rounded-2xl border-2 px-2.5 py-2 text-left select-none focus-visible:ring-4 focus-visible:ring-[#FDE047] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-[76px] sm:gap-3 sm:px-4 sm:py-3 min-[1440px]:min-h-[106px]! min-[1440px]:px-6! min-[1440px]:py-4! phone-landscape:min-h-[44px]! phone-landscape:gap-2! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-1.5! ${
                    reducedMotion ? '' : 'transition-all'
                  } ${
                    isMatched
                      ? 'border-[#22C55E] bg-[#14532D]/70 text-[#DCFCE7] opacity-85'
                      : isMismatching
                        ? `${reducedMotion ? '' : 'translate-x-1'} border-[#F87171] bg-[#7F1D1D]/75 text-white`
                        : isSelected
                          ? `${reducedMotion ? '' : 'scale-[1.02]'} border-[#FBBF24] bg-[#1E487A] text-white shadow-[0_0_0_3px_rgba(251,191,36,0.35)]`
                          : isHinted
                            ? 'border-dashed border-[#38BDF8] bg-[#0C4A6E] text-white shadow-[0_0_0_3px_rgba(56,189,248,0.3)]'
                            : isDiscussionHighlight
                              ? 'border-dashed border-[#CBD5E1] bg-[#1E293B] text-[#F1F5F9]'
                              : 'border-[#3B6699] bg-[#16385E] text-white hover:border-[#60A5FA] hover:bg-[#1B4573]'
                  }`}
                >
                  {/* Inner-Edge Anchor Dot (>= 48x48 px on IFP >=1440px) */}
                  <span
                    ref={registerAnchorRef('right', card.pairId)}
                    data-anchor-key={getCardKey('right', card.pairId)}
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 sm:h-9 sm:w-9 min-[1440px]:h-12! min-[1440px]:w-12! ${
                      reducedMotion ? '' : 'transition-transform'
                    } ${
                      isMatched
                        ? 'border-[#DCFCE7] bg-[#22C55E] text-[#052E16]'
                        : isSelected
                          ? `${reducedMotion ? '' : 'animate-pulse'} border-[#FEF3C7] bg-[#FBBF24] text-[#151B26]`
                          : isHinted
                            ? 'border-[#BAE6FD] bg-[#38BDF8] text-[#082F49]'
                            : 'border-[#60A5FA] bg-[#0B1E36] group-hover:scale-110'
                    }`}
                  >
                    {isMatched ? (
                      <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 min-[1440px]:h-6! min-[1440px]:w-6!" />
                    ) : (
                      <span
                        className={`h-2.5 w-2.5 rounded-full sm:h-3 sm:w-3 min-[1440px]:h-4! min-[1440px]:w-4! ${
                          isSelected || isHinted ? 'bg-[#151B26]' : 'bg-[#60A5FA]'
                        }`}
                      />
                    )}
                  </span>

                  <span className="font-display line-clamp-3 min-w-0 flex-1 break-words text-[clamp(12px,3.2vw,15px)] leading-snug font-extrabold sm:text-[clamp(14px,1.7vw,19px)] min-[1440px]:text-[clamp(22px,1.6vw,30px)]!">
                    <MathTextRenderer text={card.text} />
                  </span>

                  {isMatched && marker && (
                    <span className="hidden shrink-0 rounded-lg bg-[#22C55E] px-2 py-0.5 text-xs font-extrabold text-[#052E16] sm:inline-block min-[1440px]:px-2.5! min-[1440px]:py-1! min-[1440px]:text-sm!">
                      ✓{marker}
                    </span>
                  )}

                  {isHinted && marker && (
                    <span className="hidden shrink-0 rounded-lg bg-[#38BDF8] px-2 py-0.5 text-xs font-extrabold text-[#082F49] sm:inline-block">
                      ★{marker}
                    </span>
                  )}

                  {isDiscussionHighlight && marker && (
                    <span className="shrink-0 rounded-lg bg-[#475569] px-1.5 py-0.5 text-[10px] font-extrabold text-white sm:px-2 sm:text-xs">
                      •{marker}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Utility Strip: Instructions + Kurangi Animasi Toggle */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#234876] pt-2 text-xs text-[#93C5FD] min-[1440px]:text-sm!">
        <span className="font-semibold">
          <span className="sm:hidden">Ketuk atau seret garis</span>
          <span className="hidden sm:inline">
            Cara Main: Ketuk, seret garis, atau pakai Keyboard (Tab / Panah + Enter)
          </span>
        </span>

        <div className="flex items-center gap-2">
          {bottomToolbarSlot}
          <button
            type="button"
            data-testid="match-reduce-motion-btn"
            aria-pressed={reducedMotion}
            onClick={onToggleReducedMotion}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors sm:min-h-[40px] sm:px-3 ${
              reducedMotion
                ? 'border-[#38BDF8] bg-[#0C4A6E] text-white'
                : 'border-[#3B6699] bg-[#102B4E] text-[#BAE6FD] hover:bg-[#163861]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Kurangi Animasi{reducedMotion ? ': Aktif' : ''}</span>
          </button>
        </div>
      </div>

      {/* ROUND CLEAR CELEBRATION OVERLAY */}
      {isRoundClear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ronde selesai"
          data-testid="match-round-clear-overlay"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#081526]/80 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-[#4ADE80] bg-[#102B4E] p-6 text-center shadow-xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#16A34A] text-white">
              {isLastRound ? (
                <Trophy className="h-9 w-9" aria-hidden="true" />
              ) : (
                <Sparkles className="h-9 w-9" aria-hidden="true" />
              )}
            </div>
            <h3 className="font-display mt-4 text-2xl font-extrabold text-white">
              {isLastRound
                ? 'Hebat! Semua Pasangan Tuntas!'
                : `Ronde ${gameState.currentRoundIndex + 1} Tuntas!`}
            </h3>
            <p className="mt-1.5 text-sm font-medium text-[#BAE6FD]">
              Seluruh {totalInRound} pasangan berhasil dijodohkan dengan baik.
            </p>
            <button
              type="button"
              data-testid="match-next-round-btn"
              onClick={onNextRound}
              className="sdp-pressable mt-5 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] px-6 text-base font-extrabold text-[#052E16] hover:bg-[#4ADE80]"
            >
              <span>
                {isLastRound
                  ? 'Lihat Hasil Akhir'
                  : 'Lanjut Ronde Berikutnya'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY (Includes Kurangi Animasi toggle) */}
      {isPaused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Permainan dijeda"
          data-testid="match-pause-overlay"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#081526]/85 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#3B6699] bg-[#102B4E] p-6 text-center shadow-xl">
            <h3 className="font-display text-2xl font-extrabold text-white">
              Permainan Dijeda
            </h3>
            <p className="mt-2 text-sm text-[#BAE6FD]">
              {gameState.timerEnabled
                ? `Timer membeku di ${formatRemainingTime(gameState.roundRemainingMs)}. Tekan Lanjutkan untuk bermain kembali.`
                : 'Input kartu dibekukan sementara. Tekan Lanjutkan untuk bermain kembali.'}
            </p>

            <button
              type="button"
              onClick={onToggleReducedMotion}
              aria-pressed={reducedMotion}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#3B6699] bg-[#163861] px-4 text-xs font-bold text-[#BAE6FD] hover:bg-[#1E487A]"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Kurangi Animasi: {reducedMotion ? 'Aktif' : 'Normal'}
              </span>
            </button>

            <button
              type="button"
              data-testid="match-resume-btn"
              onClick={onTogglePause}
              className="sdp-pressable mt-3 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F59E0B] px-6 text-base font-extrabold text-[#151B26] hover:bg-[#FBBF24]"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>Lanjutkan</span>
            </button>
          </div>
        </div>
      )}

      {/* END EARLY CONFIRMATION MODAL */}
      {confirmEndOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi akhiri permainan"
          data-testid="match-confirm-end-modal"
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#081526]/85 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#FDE68A] bg-[#102B4E] p-6 text-center shadow-xl">
            <h3 className="font-display text-xl font-extrabold text-white">
              Akhiri Sesi Sekarang?
            </h3>
            <p className="mt-2 text-sm text-[#BAE6FD]">
              Progres {gameState.totalMatchedCount} pasangan cocok yang sudah didapat tetap dicatat ke layar hasil.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="match-cancel-end-btn"
                onClick={onCancelFinishEarly}
                className="min-h-[48px] rounded-2xl border border-[#3B6699] bg-[#163861] px-4 text-sm font-bold text-white hover:bg-[#1E487A]"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="match-confirm-end-btn"
                onClick={onConfirmFinishEarly}
                className="min-h-[48px] rounded-2xl bg-[#F59E0B] px-4 text-sm font-extrabold text-[#151B26] hover:bg-[#FBBF24]"
              >
                Lihat Hasil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
