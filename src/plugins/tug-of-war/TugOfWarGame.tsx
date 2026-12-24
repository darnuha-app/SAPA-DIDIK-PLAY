import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  EyeOff,
  Flag,
  Hand,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Shuffle,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  Users,
  X,
} from 'lucide-react';
import {GameResultPodium} from '../../core/games/GameResultPodium';
import {gameMotion} from '../../core/games/motionPreference';
import {gameSfx} from '../../core/games/sfxSynth';
import {AudioSpeakerButton} from '../../core/media/AudioSpeakerButton';
import {MathTextRenderer} from '../../core/media/MathTextRenderer';
import {VisualMediaRenderer} from '../../core/media/VisualMediaRenderer';
import {hybridAudioPlayer} from '../../core/media/audioEngine';
import type {GameStagePluginProps} from '../../core/registry/types';
import {
  getQuestionItemsByPack,
  saveSessionScore,
} from '../../core/storage/indexedDb';
import type {QuestionItemRecord} from '../../core/storage/schema';
import {
  deriveArenaAnimationState,
  getVictoryCelebrationDurationMs,
} from './animationState';
import {
  CORRECT_ADVANCE_DELAY_MS,
  DEFAULT_LOBBY_TUG_CONFIG,
  EXTEND_TIMER_STEP_MS,
  TIMEOUT_ADVANCE_DELAY_MS,
  WRONG_LOCK_DURATION_MS,
  advanceAfterFeedback,
  advanceFromExplanation,
  advanceTeamSpotlight,
  buildSessionScorePayload,
  continueAfterPackExhausted,
  countSkippedMultiSelectQuestions,
  createInitialTugState,
  extendTugTimer,
  extractPlayableQuestions,
  finishEarlyWithCurrentResult,
  getRecommendedTimerForPhase,
  selectTeacherTurnTeam,
  selectTeamSpotlight,
  skipOrAdvanceQuestion,
  submitTugAnswer,
  tickTugTimer,
  togglePauseTug,
  toggleShowExplanation,
  type TeamSide,
  type TugConfig,
  type TugGameState,
} from './engine';
import {LeftTeamCrest, RightTeamCrest} from './TeamCrests';
import {
  STADIUM_ATMOSPHERE_PRESETS,
  nextStadiumAtmosphere,
  type StadiumAtmosphereId,
} from './stadium3dCamera';
import {
  TugOfWarArena,
  TugOfWarFieldArena,
  TugOfWarHudBar,
} from './TugOfWarArena';
import {TugOfWarLobby} from './TugOfWarLobby';
import {tugStadiumSfx} from './tugStadiumSfx';

const TUG_ATMOSPHERE_STORAGE_KEY = 'sapadidik_tug_atmosphere_v1';

function readStoredAtmosphere(): StadiumAtmosphereId {
  try {
    const raw =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(TUG_ATMOSPHERE_STORAGE_KEY)
        : null;
    if (raw === 'siang' || raw === 'sore' || raw === 'malam') {
      return raw;
    }
  } catch {
    // Ignore storage restriction
  }
  return 'siang';
}

/** Chunky 3D tactile answer button palette (color + letter badge, never hue-only) */
const OPTION_STYLES = [
  {
    base: 'border-[#DC2626] border-b-[#991B1B] bg-[#FEF2F2] text-[#151B26] hover:bg-[#FEE2E2]',
    badge: 'bg-[#DC2626] text-white',
  },
  {
    base: 'border-[#1D4ED8] border-b-[#1E3A8A] bg-[#EFF6FF] text-[#151B26] hover:bg-[#DBEAFE]',
    badge: 'bg-[#1D4ED8] text-white',
  },
  {
    base: 'border-[#D97706] border-b-[#92400E] bg-[#FFFBEB] text-[#151B26] hover:bg-[#FEF3C7]',
    badge: 'bg-[#D97706] text-white',
  },
  {
    base: 'border-[#059669] border-b-[#065F46] bg-[#ECFDF5] text-[#151B26] hover:bg-[#D1FAE5]',
    badge: 'bg-[#059669] text-white',
  },
];

const TURN_MODE_LABELS: Record<TugConfig['turnMode'], string> = {
  alternating: 'Mode Bergantian',
  buzz: 'Mode Rebutan',
  teacher_select: 'Mode Guru Memilih',
};

interface TeacherIconTooltipButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  tooltip: string;
  tooltipAlign?: 'center' | 'right' | 'left';
  tooltipPlacement?: 'top' | 'bottom';
}

const TeacherIconTooltipButton: React.FC<TeacherIconTooltipButtonProps> = ({
  tooltip,
  tooltipAlign = 'center',
  tooltipPlacement = 'top',
  className = '',
  children,
  ...props
}) => {
  const alignClass =
    tooltipAlign === 'right'
      ? 'right-0'
      : tooltipAlign === 'left'
        ? 'left-0'
        : 'left-1/2 -translate-x-1/2';

  const arrowAlignClass =
    tooltipAlign === 'right'
      ? 'right-3'
      : tooltipAlign === 'left'
        ? 'left-3'
        : 'left-1/2 -translate-x-1/2';

  const placementClass =
    tooltipPlacement === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';

  const arrowPlacementClass =
    tooltipPlacement === 'bottom'
      ? 'bottom-full border-x-4 border-b-4 border-x-transparent border-b-[#0F1B2D]'
      : 'top-full border-x-4 border-t-4 border-x-transparent border-t-[#0F1B2D]';

  return (
    <div className="group/tip relative inline-flex shrink-0">
      <button type="button" className={className} {...props}>
        {children}
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute z-40 whitespace-nowrap rounded-lg bg-[#0F1B2D] px-2.5 py-1 text-[11px] font-bold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 ${placementClass} ${alignClass}`}
      >
        {tooltip}
        <span
          aria-hidden="true"
          className={`absolute h-0 w-0 ${arrowPlacementClass} ${arrowAlignClass}`}
        />
      </span>
    </div>
  );
};

export const TugOfWarGame: React.FC<GameStagePluginProps> = ({
  activePack,
  childTouchZone,
  isOnline,
  onDataMutated,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  availablePacks,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
}) => {
  const [rawRecords, setRawRecords] = useState<QuestionItemRecord[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [config, setConfig] = useState<TugConfig>(() => ({
    ...DEFAULT_LOBBY_TUG_CONFIG,
    timerSeconds: getRecommendedTimerForPhase(activePack?.phase),
  }));
  const [gameState, setGameState] = useState<TugGameState | null>(null);
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => gameSfx.isMuted());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );
  const [atmosphere, setAtmosphere] = useState<StadiumAtmosphereId>(
    readStoredAtmosphere,
  );
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [spotlightPopoverOpen, setSpotlightPopoverOpen] = useState(false);
  const [teacherControlsVisible, setTeacherControlsVisible] = useState(true);
  const [savedLocally, setSavedLocally] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(
          '(max-width: 639px), ((orientation: landscape) and (max-height: 540px))',
        ).matches
      : false,
  );

  const [isShortViewport, setIsShortViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-height: 740px)').matches
      : false,
  );

  // Victory celebration beat (1.5-2.5s) before revealing GameResultPodium, with full Pause/Resume safety
  const [celebratingVictory, setCelebratingVictory] = useState(false);
  const [victoryPaused, setVictoryPaused] = useState(false);

  const savedSessionRef = useRef<boolean>(false);

  // Pausable countdown refs for feedback_lock (Pulling/Stumble/Timeout) and Victory celebration
  const lockTimerRef = useRef<number | null>(null);
  const lockStartedAtRef = useRef<number>(0);
  const lockRemainingMsRef = useRef<number | null>(null);

  const victoryTimerRef = useRef<number | null>(null);
  const victoryStartedAtRef = useRef<number>(0);
  const victoryRemainingMsRef = useRef<number | null>(null);

  const reducedMotionRef = useRef<boolean>(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const gameStateRef = useRef<TugGameState | null>(gameState);
  gameStateRef.current = gameState;

  const atmosphereRef = useRef<StadiumAtmosphereId>(atmosphere);
  atmosphereRef.current = atmosphere;

  useEffect(() => {
    const unsubSfx = gameSfx.subscribeMute(setSfxMuted);
    const unsubMotion = gameMotion.subscribe(setReducedMotion);
    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia(
            '(max-width: 639px), ((orientation: landscape) and (max-height: 540px))',
          )
        : null;
    const shortMql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(max-height: 740px)')
        : null;
    const handleViewportChange = (ev: MediaQueryListEvent) => {
      setIsCompactMobile(ev.matches);
    };
    const handleShortViewportChange = (ev: MediaQueryListEvent) => {
      setIsShortViewport(ev.matches);
    };
    if (mql) {
      setIsCompactMobile(mql.matches);
      mql.addEventListener?.('change', handleViewportChange);
    }
    if (shortMql) {
      setIsShortViewport(shortMql.matches);
      shortMql.addEventListener?.('change', handleShortViewportChange);
    }
    return () => {
      unsubSfx();
      unsubMotion();
      mql?.removeEventListener?.('change', handleViewportChange);
      shortMql?.removeEventListener?.('change', handleShortViewportChange);
    };
  }, []);

  const clearAllTimers = useCallback(() => {
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }
    if (victoryTimerRef.current !== null) {
      window.clearTimeout(victoryTimerRef.current);
      victoryTimerRef.current = null;
    }
    lockRemainingMsRef.current = null;
    victoryRemainingMsRef.current = null;
  }, []);

  const activePackId = activePack?.id ?? null;
  const activePackPhase = activePack?.phase ?? null;

  // Load questions for the selected pack strictly from IndexedDB (Universal Question Schema)
  // Keyed on primitive activePackId so background pack refreshes never reset mid-match state
  useEffect(() => {
    let active = true;
    clearAllTimers();
    setLoadingQuestions(true);
    setGameState(null);
    setCelebratingVictory(false);
    setVictoryPaused(false);
    setConfirmEndOpen(false);
    setSpotlightPopoverOpen(false);
    savedSessionRef.current = false;
    setSavedLocally(false);

    // Apply Blueprint 4.0 phase-aware timer recommendation (Fase A = Nonaktif, Fase B-F = 15s)
    setConfig((prev) => ({
      ...prev,
      timerSeconds: getRecommendedTimerForPhase(activePackPhase),
    }));

    if (!activePackId) {
      setRawRecords([]);
      setLoadingQuestions(false);
      return;
    }

    void getQuestionItemsByPack(activePackId)
      .then((items) => {
        if (active) {
          setRawRecords(items);
        }
      })
      .catch(() => {
        if (active) {
          setRawRecords([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoadingQuestions(false);
        }
      });

    return () => {
      active = false;
    };
  }, [activePackId, activePackPhase, clearAllTimers]);

  const playableQuestions = useMemo(
    () => extractPlayableQuestions(rawRecords, config.difficulty),
    [rawRecords, config.difficulty],
  );
  const skippedMultiSelectCount = useMemo(
    () => countSkippedMultiSelectQuestions(rawRecords),
    [rawRecords],
  );

  // Mirror state to document.body.dataset.state for predictable testability
  useEffect(() => {
    const phase = gameState?.phase ?? 'lobby';
    const mapped =
      phase === 'lobby'
        ? 'title'
        : phase === 'paused' || (celebratingVictory && victoryPaused)
          ? 'paused'
          : phase === 'finished' && !celebratingVictory
            ? 'gameover'
            : 'playing';
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [gameState?.phase, celebratingVictory, victoryPaused]);

  // Clear pending timers & audio on unmount
  useEffect(() => {
    return () => {
      clearAllTimers();
      hybridAudioPlayer.stop();
    };
  }, [clearAllTimers]);

  // Deterministic Question Timer loop (ONLY runs during active unlocked `playing` phase)
  const shouldTickQuestionTimer =
    Boolean(gameState) &&
    gameState?.phase === 'playing' &&
    !gameState.questionLocked &&
    (gameState?.config.timerSeconds ?? 0) > 0 &&
    !celebratingVictory &&
    !confirmEndOpen;

  useEffect(() => {
    if (!shouldTickQuestionTimer) {
      return;
    }

    let lastTickMs = performance.now();
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const deltaMs = Math.max(0, now - lastTickMs);
      lastTickMs = now;

      const current = gameStateRef.current;
      if (!current || current.phase !== 'playing' || current.questionLocked) {
        return;
      }
      const next = tickTugTimer(current, deltaMs, Date.now());
      if (next === current) {
        return;
      }
      gameStateRef.current = next;
      setGameState(next);
      if (next.lastOutcome?.isTimeout) {
        hybridAudioPlayer.stop();
        gameSfx.playWrong();
        const targetSteps = Math.max(1, next.config.targetSteps);
        const absPos = Math.abs(next.position);
        if (next.position !== current.position) {
          gameSfx.playPullStep();
          tugStadiumSfx.playRopeStrain(Math.min(1, absPos / targetSteps));
        }
        if (next.phase === 'finished') {
          tugStadiumSfx.playRefereeWhistle('victory');
          tugStadiumSfx.playCrowdCheer('victory');
          victoryRemainingMsRef.current = getVictoryCelebrationDurationMs(
            reducedMotionRef.current,
          );
          setVictoryPaused(false);
          setCelebratingVictory(true);
        } else if (
          next.position !== current.position &&
          absPos >= targetSteps - 1
        ) {
          tugStadiumSfx.playCrowdCheer('tension');
        }
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [shouldTickQuestionTimer]);

  // Pausable auto-advance timer for feedback_lock (Pulling ~1.1s / Stumble 2.0s / Timeout 1.5s)
  useEffect(() => {
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }

    if (
      gameState?.phase === 'paused' &&
      gameState.phaseBeforePause === 'feedback_lock'
    ) {
      if (lockStartedAtRef.current > 0 && lockRemainingMsRef.current !== null) {
        const elapsed = Date.now() - lockStartedAtRef.current;
        lockRemainingMsRef.current = Math.max(
          120,
          lockRemainingMsRef.current - elapsed,
        );
        lockStartedAtRef.current = 0;
      }
      return;
    }

    if (gameState?.phase !== 'feedback_lock') {
      lockRemainingMsRef.current = null;
      lockStartedAtRef.current = 0;
      return;
    }

    const defaultDelay = gameState.lastOutcome?.isCorrect
      ? CORRECT_ADVANCE_DELAY_MS
      : gameState.lastOutcome?.isTimeout
        ? TIMEOUT_ADVANCE_DELAY_MS
        : WRONG_LOCK_DURATION_MS;
    const delayMs =
      lockRemainingMsRef.current !== null
        ? lockRemainingMsRef.current
        : defaultDelay;

    lockRemainingMsRef.current = delayMs;
    lockStartedAtRef.current = Date.now();

    lockTimerRef.current = window.setTimeout(() => {
      lockTimerRef.current = null;
      lockRemainingMsRef.current = null;
      lockStartedAtRef.current = 0;
      setGameState((prev) => (prev ? advanceAfterFeedback(prev) : prev));
    }, delayMs);

    return () => {
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
    };
  }, [gameState?.phase, gameState?.phaseBeforePause, gameState?.lastOutcome]);

  // Pausable Victory celebration timer (1.5-2.5s beat before showing GameResultPodium)
  useEffect(() => {
    if (victoryTimerRef.current !== null) {
      window.clearTimeout(victoryTimerRef.current);
      victoryTimerRef.current = null;
    }

    if (!celebratingVictory) {
      victoryRemainingMsRef.current = null;
      victoryStartedAtRef.current = 0;
      return;
    }

    if (victoryPaused) {
      if (
        victoryStartedAtRef.current > 0 &&
        victoryRemainingMsRef.current !== null
      ) {
        const elapsed = Date.now() - victoryStartedAtRef.current;
        victoryRemainingMsRef.current = Math.max(
          200,
          victoryRemainingMsRef.current - elapsed,
        );
        victoryStartedAtRef.current = 0;
      }
      return;
    }

    const delayMs =
      victoryRemainingMsRef.current !== null
        ? victoryRemainingMsRef.current
        : getVictoryCelebrationDurationMs(reducedMotionRef.current);

    victoryRemainingMsRef.current = delayMs;
    victoryStartedAtRef.current = Date.now();

    victoryTimerRef.current = window.setTimeout(() => {
      victoryTimerRef.current = null;
      victoryRemainingMsRef.current = null;
      victoryStartedAtRef.current = 0;
      setCelebratingVictory(false);
      setVictoryPaused(false);
    }, delayMs);

    return () => {
      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
        victoryTimerRef.current = null;
      }
    };
  }, [celebratingVictory, victoryPaused]);

  // Persist session_scores offline to IndexedDB & play fanfare once when round finishes
  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished' || !activePack) {
      return;
    }
    if (savedSessionRef.current) {
      return;
    }
    savedSessionRef.current = true;
    hybridAudioPlayer.stop();
    gameSfx.playPodiumFanfare();

    const payload = buildSessionScorePayload(gameState, activePack, Date.now());
    void saveSessionScore(payload)
      .then(async () => {
        setSavedLocally(true);
        await onDataMutated();
      })
      .catch(() => {
        setSavedLocally(false);
      });
  }, [gameState, activePack, onDataMutated]);

  const handleToggleSfxMute = useCallback(() => {
    gameSfx.toggleMuted();
  }, []);

  const handleToggleReducedMotion = useCallback(() => {
    gameMotion.toggleReduced();
  }, []);

  const handleCycleAtmosphere = useCallback(() => {
    gameSfx.playClick();
    const next = nextStadiumAtmosphere(atmosphereRef.current);
    atmosphereRef.current = next;
    try {
      window.localStorage.setItem(TUG_ATMOSPHERE_STORAGE_KEY, next);
    } catch {
      // Safe no-op
    }
    setAtmosphere(next);
  }, []);

  const handleStartGame = useCallback(() => {
    if (playableQuestions.length === 0) return;
    clearAllTimers();
    hybridAudioPlayer.stop();
    gameSfx.playClick();
    tugStadiumSfx.playRefereeWhistle('start');
    savedSessionRef.current = false;
    setSavedLocally(false);
    setConfirmEndOpen(false);
    setSpotlightPopoverOpen(false);
    setCelebratingVictory(false);
    setVictoryPaused(false);
    setGameState(createInitialTugState(config, playableQuestions, Date.now()));
  }, [config, playableQuestions, clearAllTimers]);

  const handleSelectAnswer = useCallback(
    (optionValue: string, answeringTeam?: TeamSide) => {
      setSpotlightPopoverOpen(false);
      const current = gameStateRef.current;
      if (!current || current.phase !== 'playing' || current.questionLocked) {
        return;
      }
      const res = submitTugAnswer(current, optionValue, Date.now(), answeringTeam);
      if (!res.accepted) {
        return;
      }
      gameStateRef.current = res.nextState;
      setGameState(res.nextState);
      hybridAudioPlayer.stop();
      const targetSteps = Math.max(1, res.nextState.config.targetSteps);
      const absPos = Math.abs(res.nextState.position);
      if (res.isCorrect) {
        gameSfx.playCorrect();
      } else {
        gameSfx.playWrong();
      }
      gameSfx.playPullStep();
      tugStadiumSfx.playRopeStrain(Math.min(1, absPos / targetSteps));
      if (res.reachedTarget) {
        tugStadiumSfx.playRefereeWhistle('victory');
        tugStadiumSfx.playCrowdCheer('victory');
        victoryRemainingMsRef.current = getVictoryCelebrationDurationMs(
          reducedMotionRef.current,
        );
        setVictoryPaused(false);
        setCelebratingVictory(true);
      } else if (absPos >= targetSteps - 1) {
        tugStadiumSfx.playCrowdCheer('tension');
      }
    },
    [],
  );

  const handleTeacherPickTeam = useCallback((side: TeamSide) => {
    gameSfx.playClick();
    setSpotlightPopoverOpen(false);
    setGameState((prev) => (prev ? selectTeacherTurnTeam(prev, side) : prev));
  }, []);

  const handleAdvanceFromExplanation = useCallback(() => {
    hybridAudioPlayer.stop();
    gameSfx.playClick();
    setGameState((prev) => (prev ? advanceFromExplanation(prev) : prev));
  }, []);

  const handleExtendTimer = useCallback(() => {
    gameSfx.playClick();
    setGameState((prev) =>
      prev ? extendTugTimer(prev, EXTEND_TIMER_STEP_MS) : prev,
    );
  }, []);

  const handleSkipSpotlight = useCallback((side: TeamSide) => {
    gameSfx.playClick();
    setGameState((prev) => (prev ? advanceTeamSpotlight(prev, side) : prev));
  }, []);

  const handlePickSpotlight = useCallback((side: TeamSide, slot: number) => {
    gameSfx.playClick();
    setGameState((prev) =>
      prev ? selectTeamSpotlight(prev, side, slot) : prev,
    );
  }, []);

  const handleToggleMidMatchExplanation = useCallback(() => {
    gameSfx.playClick();
    setGameState((prev) => (prev ? toggleShowExplanation(prev) : prev));
  }, []);

  const handleTogglePause = useCallback(() => {
    hybridAudioPlayer.stop();
    gameSfx.playClick();
    setConfirmEndOpen(false);
    setSpotlightPopoverOpen(false);

    if (celebratingVictory) {
      setVictoryPaused((prev) => !prev);
      return;
    }
    setGameState((prev) => (prev ? togglePauseTug(prev, Date.now()) : prev));
  }, [celebratingVictory]);

  const handleSkipOrNext = useCallback(() => {
    hybridAudioPlayer.stop();
    gameSfx.playClick();
    setConfirmEndOpen(false);
    setSpotlightPopoverOpen(false);

    if (celebratingVictory) {
      clearAllTimers();
      setCelebratingVictory(false);
      setVictoryPaused(false);
      return;
    }

    lockRemainingMsRef.current = null;
    setGameState((prev) => (prev ? skipOrAdvanceQuestion(prev) : prev));
  }, [celebratingVictory, clearAllTimers]);

  const handleConfirmEndNow = useCallback(() => {
    clearAllTimers();
    hybridAudioPlayer.stop();
    setConfirmEndOpen(false);
    setSpotlightPopoverOpen(false);
    setCelebratingVictory(false);
    setVictoryPaused(false);
    setGameState((prev) =>
      prev ? finishEarlyWithCurrentResult(prev, Date.now()) : prev,
    );
  }, [clearAllTimers]);

  const handleExhaustedChoice = useCallback(
    (choice: 'end_now' | 'repeat_order' | 'shuffle_continue') => {
      gameSfx.playClick();
      setSpotlightPopoverOpen(false);
      if (choice === 'end_now') {
        clearAllTimers();
        setCelebratingVictory(false);
        setVictoryPaused(false);
      }
      setGameState((prev) =>
        prev ? continueAfterPackExhausted(prev, choice, Date.now()) : prev,
      );
    },
    [clearAllTimers],
  );

  // Safe classroom keyboard shortcuts during active match (A-D/1-4, P/Space Pause, Enter on Explanation, Esc)
  useEffect(() => {
    if (!gameState || gameState.phase === 'finished') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key === 'Escape') {
        if (confirmEndOpen) {
          event.preventDefault();
          setConfirmEndOpen(false);
          return;
        }
        if (spotlightPopoverOpen) {
          event.preventDefault();
          setSpotlightPopoverOpen(false);
        }
        return;
      }

      if (confirmEndOpen) return;

      if (gameState.phase === 'review_explanation' && !celebratingVictory) {
        if (event.key === 'Enter') {
          event.preventDefault();
          handleAdvanceFromExplanation();
        }
        return;
      }

      if (
        event.key === 'p' ||
        event.key === 'P' ||
        (event.key === ' ' && tag !== 'BUTTON')
      ) {
        if (
          gameState.phase === 'playing' ||
          gameState.phase === 'paused' ||
          gameState.phase === 'awaiting_teacher_pick' ||
          celebratingVictory
        ) {
          event.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (
        gameState.phase !== 'playing' ||
        gameState.questionLocked ||
        celebratingVictory ||
        gameState.config.turnMode === 'buzz'
      ) {
        return;
      }

      const activeQ = gameState.questions[gameState.currentQuestionIndex];
      if (!activeQ) return;

      const lowerKey = event.key.toLowerCase();
      const idxMap: Record<string, number> = {
        '1': 0,
        a: 0,
        '2': 1,
        b: 1,
        '3': 2,
        c: 2,
        '4': 3,
        d: 3,
      };
      const optIdx = idxMap[lowerKey];
      if (optIdx !== undefined && activeQ.options[optIdx]) {
        event.preventDefault();
        handleSelectAnswer(activeQ.options[optIdx].value);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    gameState,
    confirmEndOpen,
    spotlightPopoverOpen,
    celebratingVictory,
    handleAdvanceFromExplanation,
    handleTogglePause,
    handleSelectAnswer,
  ]);

  // 1. LOBBY VIEW
  if (!gameState) {
    return (
      <TugOfWarLobby
        activePack={activePack}
        availablePacks={availablePacks}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        playableCount={playableQuestions.length}
        skippedMultiSelectCount={skippedMultiSelectCount}
        loadingQuestions={loadingQuestions}
        config={config}
        onChangeConfig={setConfig}
        sfxMuted={sfxMuted}
        onToggleSfxMute={handleToggleSfxMute}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={handleToggleReducedMotion}
        childTouchZone={childTouchZone}
        atmosphere={atmosphere}
        onCycleAtmosphere={handleCycleAtmosphere}
        onStartGame={handleStartGame}
        onExitToHub={onExitToHub}
      />
    );
  }

  // 2. RESULT PODIUM VIEW (revealed cleanly AFTER Victory celebration beat finishes)
  if (gameState.phase === 'finished' && !celebratingVictory) {
    const winner = gameState.winner ?? 'draw';
    const winnerHeading =
      winner === 'left'
        ? `${gameState.config.leftTeamName} Menang!`
        : winner === 'right'
          ? `${gameState.config.rightTeamName} Menang!`
          : 'Hasil Seri — Kedua Tim Sama Kuat!';

    const winnerSubtext =
      winner === 'draw'
        ? 'Kerja sama dan semangat belajar seluruh siswa hari ini luar biasa!'
        : 'Selamat untuk tim pemenang, dan tepuk tangan hangat untuk kerja keras kedua regu!';

    const finalPosLabel =
      gameState.position === 0
        ? '0 (Tengah)'
        : gameState.position < 0
          ? `${gameState.position} (${gameState.config.leftTeamName})`
          : `+${gameState.position} (${gameState.config.rightTeamName})`;

    return (
      <GameResultPodium
        gameTitle="Tarik Tambang Edukasi"
        packTitle={activePack?.title ?? 'Paket Soal'}
        winner={winner}
        winnerHeading={winnerHeading}
        winnerSubtext={winnerSubtext}
        leftTeam={{
          name: gameState.config.leftTeamName,
          scoreLabel: `${gameState.stats.leftCorrect} benar`,
          accentHex: '#DC2626',
          badgeIcon: <LeftTeamCrest className="h-7 w-7" />,
        }}
        rightTeam={{
          name: gameState.config.rightTeamName,
          scoreLabel: `${gameState.stats.rightCorrect} benar`,
          accentHex: '#1D4ED8',
          badgeIcon: <RightTeamCrest className="h-7 w-7" />,
        }}
        correctCount={gameState.stats.correctCount}
        incorrectCount={gameState.stats.incorrectCount}
        timeoutCount={gameState.stats.timeoutCount}
        finalPositionLabel={finalPosLabel}
        durationSeconds={Math.max(1, Math.round(gameState.elapsedMs / 1000))}
        savedLocally={savedLocally}
        childTouchZone={childTouchZone}
        onPlayAgain={handleStartGame}
        onChangePack={onExitToHub}
        onBackToLobby={() => {
          clearAllTimers();
          hybridAudioPlayer.stop();
          setCelebratingVictory(false);
          setVictoryPaused(false);
          setGameState(null);
        }}
      />
    );
  }

  const currentQuestion = gameState.questions[gameState.currentQuestionIndex];
  const isBuzzMode = gameState.config.turnMode === 'buzz';
  const isAwaitingTeacherPick =
    gameState.phase === 'awaiting_teacher_pick' && !celebratingVictory;
  const isExplanationVisible =
    gameState.phase === 'review_explanation' && !celebratingVictory;
  const isPausedOverlayVisible =
    gameState.phase === 'paused' || (celebratingVictory && victoryPaused);
  const isLocked =
    celebratingVictory ||
    gameState.phase !== 'playing' ||
    gameState.questionLocked ||
    confirmEndOpen;
  const hasVisual =
    Boolean(currentQuestion) &&
    currentQuestion.visualType !== 'none' &&
    currentQuestion.visualContent.trim().length > 0;

  const activeTeamName =
    gameState.activeTeam === 'left'
      ? gameState.config.leftTeamName
      : gameState.config.rightTeamName;
  const activePlayerNumber =
    gameState.activePlayerByTeam[gameState.activeTeam];

  const arenaState = deriveArenaAnimationState(gameState, {
    celebratingVictory,
    victoryPaused,
  });
  const actingTeam = gameState.lastOutcome?.team ?? gameState.activeTeam;
  const winnerName =
    gameState.winner === 'left'
      ? gameState.config.leftTeamName
      : gameState.winner === 'right'
        ? gameState.config.rightTeamName
        : null;
  const celebrationBannerText = celebratingVictory
    ? winnerName
      ? `Hore! ${winnerName} Menang! Tepuk tangan sportif untuk kedua tim...`
      : 'Pertandingan selesai! Menyiapkan Podium...'
    : null;

  const canExtendTimer =
    gameState.config.timerSeconds > 0 &&
    !celebratingVictory &&
    (gameState.phase === 'playing' ||
      gameState.phase === 'paused' ||
      gameState.phase === 'awaiting_teacher_pick');

  const correctOptionMatch = currentQuestion?.options.find(
    (opt) => opt.value.trim() === currentQuestion.correctValue.trim(),
  );
  const correctDisplayLabel =
    correctOptionMatch?.label ?? currentQuestion?.correctValue ?? '';
  const hasPembahasan = Boolean(
    currentQuestion && currentQuestion.pembahasan.trim().length > 0,
  );

  const playerSlotNumbers = Array.from(
    {length: gameState.config.teamSize},
    (_, idx) => idx + 1,
  );

  // 3. ACTIVE GAMEPLAY STAGE (HUD + Timer + 3D Stadium Arena + Child-Zone Question/Dual Panels + Teacher Controls)
  return (
    <div
      data-testid="tug-active-stage"
      className={
        isBuzzMode
          ? 'relative flex min-h-0 flex-1 flex-col gap-2 sm:gap-2.5 2xl:gap-3.5 phone-landscape:gap-1! phone-landscape:overflow-hidden!'
          : 'relative flex min-h-0 flex-1 flex-col gap-2 sm:gap-2.5 2xl:gap-3.5 phone-landscape:grid! phone-landscape:grid-cols-12! phone-landscape:grid-rows-[auto_minmax(0,1fr)_auto]! phone-landscape:gap-1.5! phone-landscape:overflow-hidden!'
      }
    >
      {isBuzzMode ? (
        <>
          {/* Top Full-Width Tug-Meter HUD + Timer + SFX Mute */}
          <TugOfWarHudBar
            leftTeamName={gameState.config.leftTeamName}
            rightTeamName={gameState.config.rightTeamName}
            teamSize={gameState.config.teamSize}
            targetSteps={gameState.config.targetSteps}
            position={gameState.position}
            activeTeam={gameState.activeTeam}
            arenaState={arenaState}
            winnerSide={celebratingVictory ? gameState.winner : null}
            leftCorrect={gameState.stats.leftCorrect}
            rightCorrect={gameState.stats.rightCorrect}
            sfxMuted={sfxMuted}
            onToggleSfxMute={handleToggleSfxMute}
            reducedMotion={reducedMotion}
            turnMode={gameState.config.turnMode}
            awaitingTeacherPick={isAwaitingTeacherPick}
            leftHighlightedPlayer={gameState.activePlayerByTeam.left}
            rightHighlightedPlayer={gameState.activePlayerByTeam.right}
            timerSeconds={gameState.config.timerSeconds}
            timerRemainingMs={gameState.timerRemainingMs}
            compactField={true}
          />

          {/* MODE REBUTAN 3-COLUMN ARENA: Left Red (Question+Options) | Center Arena | Right Blue (Question+Options) */}
          {currentQuestion && (
            <div
              data-testid="tug-buzz-dual-panels"
              className="grid min-h-0 flex-1 grid-cols-1 gap-2 md:grid-cols-[minmax(0,1.05fr)_minmax(240px,0.92fr)_minmax(0,1.05fr)] md:gap-2.5 2xl:grid-cols-[minmax(0,1.05fr)_minmax(340px,1fr)_minmax(0,1.05fr)] 2xl:gap-3.5 phone-landscape:grid-cols-[minmax(0,1.08fr)_minmax(180px,0.84fr)_minmax(0,1.08fr)]! phone-landscape:gap-1.5!"
            >
              {/* LEFT RED TEAM PANEL (Soal + Pilihan Tim Merah) */}
              <section
                data-testid="tug-buzz-panel-left"
                className="order-2 flex min-h-0 flex-col justify-between gap-2 overflow-y-auto rounded-2xl border-2 border-[#FCA5A5] bg-[#FEF2F2]/85 p-2.5 sm:p-3 2xl:p-4 md:order-1 phone-landscape:order-1! phone-landscape:gap-1! phone-landscape:rounded-xl! phone-landscape:p-1.5!"
              >
                <div className="flex shrink-0 items-center justify-between gap-1.5 px-0.5">
                  <div className="flex min-w-0 items-center gap-1.5 phone-landscape:gap-1!">
                    <LeftTeamCrest className="h-5 w-5 shrink-0 phone-landscape:h-4! phone-landscape:w-4!" />
                    <span className="font-display truncate text-xs font-extrabold text-[#991B1B] sm:text-sm 2xl:text-base phone-landscape:text-[11px]!">
                      {gameState.config.leftTeamName}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#B91C1C] ring-1 ring-[#FECACA] tabular-nums phone-landscape:px-1.5! phone-landscape:text-[10px]!">
                    <span className="phone-landscape:hidden!">Peserta </span>#
                    {gameState.activePlayerByTeam.left}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2 rounded-xl border border-[#FECACA] bg-white px-2.5 py-2 sm:px-3 sm:py-2.5 phone-landscape:gap-1.5! phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-1!">
                  {hasVisual && (
                    <div className="shrink-0 phone-landscape:origin-left! phone-landscape:scale-[0.72]! phone-landscape:-mr-4!">
                      <VisualMediaRenderer
                        visualType={currentQuestion.visualType}
                        visualContent={currentQuestion.visualContent}
                        isOnline={isOnline}
                        size="sm"
                      />
                    </div>
                  )}
                  <div
                    data-testid="tug-question-prompt"
                    className="font-display min-w-0 flex-1 break-words text-xs font-extrabold leading-snug text-[#151B26] sm:text-sm xl:text-base 2xl:text-xl phone-landscape:text-[11px]! phone-landscape:leading-tight!"
                  >
                    <MathTextRenderer text={currentQuestion.pertanyaan} />
                  </div>
                </div>

                <div className="grid shrink-0 grid-cols-2 gap-1.5 sm:gap-2 phone-landscape:gap-1!">
                  {currentQuestion.options.map((opt, idx) => {
                    const isThisTeamSelected =
                      gameState.lastOutcome?.team === 'left' &&
                      gameState.lastOutcome.selectedValue === opt.value;
                    const isCorrectHighlight =
                      (gameState.phase === 'feedback_lock' || celebratingVictory) &&
                      gameState.lastOutcome?.isCorrect &&
                      isThisTeamSelected;
                    const isWrongSelected =
                      gameState.phase === 'feedback_lock' &&
                      gameState.lastOutcome &&
                      !gameState.lastOutcome.isCorrect &&
                      isThisTeamSelected;

                    return (
                      <button
                        key={`buzz-left-${currentQuestion.id}-${opt.letter}-${idx}`}
                        type="button"
                        data-testid={`tug-buzz-left-${opt.letter}`}
                        data-option-value={opt.value}
                        disabled={isLocked}
                        onClick={() => handleSelectAnswer(opt.value, 'left')}
                        className={`flex min-h-[44px] w-full min-w-0 items-center gap-1.5 rounded-xl border-2 border-b-[4px] px-2 py-1.5 text-left transition-transform active:translate-y-[2px] active:border-b-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] sm:min-h-[56px] sm:gap-2 sm:px-2.5 2xl:min-h-[72px] 2xl:px-3.5 phone-landscape:min-h-[36px]! phone-landscape:gap-1! phone-landscape:rounded-lg! phone-landscape:border-b-[3px]! phone-landscape:px-1.5! phone-landscape:py-1! ${
                          isCorrectHighlight
                            ? 'border-[#15803D] border-b-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                            : isWrongSelected
                              ? 'border-[#D97706] border-b-[#92400E] bg-[#FEF3C7] text-[#78350F]'
                              : isLocked
                                ? 'cursor-not-allowed border-[#CBD5E1] border-b-[#94A3B8] bg-white/85 text-[#64748B] opacity-75'
                                : 'border-[#DC2626] border-b-[#991B1B] bg-white text-[#151B26] hover:bg-[#FEE2E2]'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-display text-[11px] font-extrabold sm:h-8 sm:w-8 sm:text-xs 2xl:h-10 2xl:w-10 2xl:text-sm phone-landscape:h-5! phone-landscape:w-5! phone-landscape:rounded-md! phone-landscape:text-[10px]! ${
                            isCorrectHighlight
                              ? 'bg-[#15803D] text-white'
                              : isWrongSelected
                                ? 'bg-[#D97706] text-white'
                                : 'bg-[#DC2626] text-white'
                          }`}
                        >
                          {opt.letter}
                        </span>
                        <span className="font-display min-w-0 flex-1 break-words text-[11px] font-extrabold leading-tight sm:text-sm 2xl:text-base phone-landscape:text-[10px]! phone-landscape:leading-tight!">
                          <MathTextRenderer text={opt.label} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* CENTER COLUMN: Shared Question Meta + Centered Tarik Tambang 3D/2D Arena + Feedback */}
              <div className="order-1 flex min-h-0 flex-col gap-1.5 md:order-2 phone-landscape:order-2! phone-landscape:gap-1!">
                <div className="flex shrink-0 items-center justify-between gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#5F6A7B] phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-0.5! phone-landscape:text-[10px]!">
                  <span className="truncate tabular-nums">
                    Soal {gameState.currentQuestionIndex + 1}/
                    {gameState.questions.length} ·{' '}
                    {currentQuestion.tipe === 'boolean' ? 'B/S' : 'PG'}
                  </span>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <AudioSpeakerButton
                      questionId={currentQuestion.id}
                      audioType={
                        currentQuestion.audioType === 'none'
                          ? 'tts'
                          : currentQuestion.audioType
                      }
                      audioContent={currentQuestion.audioContent}
                      enableTts={true}
                      textToSpeak={currentQuestion.pertanyaan}
                      lang={activePack?.bahasa || 'id-ID'}
                      isOnline={isOnline}
                      compact={true}
                      iconOnly={true}
                      companionModeActive={companionSpeakerActive}
                      onCompanionDispatch={onCompanionAudioDispatch}
                      label="Bacakan Soal"
                    />

                    {!teacherControlsVisible && (
                      <TeacherIconTooltipButton
                        data-testid="tug-controls-toggle-btn"
                        aria-label="Tampilkan Kontrol Guru"
                        tooltip="Tampilkan Kontrol Guru"
                        tooltipAlign="right"
                        tooltipPlacement="bottom"
                        onClick={() => setTeacherControlsVisible(true)}
                        className="sdp-pressable inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#3D4756] hover:bg-[#E8EEF5] hover:text-[#151B26] phone-landscape:h-7! phone-landscape:w-7!"
                      >
                        <SlidersHorizontal
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </TeacherIconTooltipButton>
                    )}
                  </div>
                </div>

                <TugOfWarFieldArena
                  teamSize={gameState.config.teamSize}
                  targetSteps={gameState.config.targetSteps}
                  position={gameState.position}
                  activeTeam={gameState.activeTeam}
                  actingTeam={actingTeam}
                  arenaState={arenaState}
                  winnerSide={celebratingVictory ? gameState.winner : null}
                  reducedMotion={reducedMotion}
                  turnMode={gameState.config.turnMode}
                  awaitingTeacherPick={isAwaitingTeacherPick}
                  leftHighlightedPlayer={gameState.activePlayerByTeam.left}
                  rightHighlightedPlayer={gameState.activePlayerByTeam.right}
                  compactField={true}
                  celebrationBannerText={celebrationBannerText}
                  atmosphere={atmosphere}
                  compactOverlay={true}
                  fieldClassName="h-[clamp(132px,22dvh,190px)] flex-1 md:h-full md:min-h-0 phone-landscape:h-full! phone-landscape:min-h-0!"
                />

                {gameState.phase === 'feedback_lock' && gameState.lastOutcome && (
                  <div
                    role="status"
                    data-testid="tug-feedback-banner"
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl border-2 px-2.5 py-1 text-[11px] font-extrabold sm:text-xs phone-landscape:px-2! phone-landscape:py-0.5! phone-landscape:text-[10px]! ${
                      gameState.lastOutcome.isCorrect
                        ? 'border-[#86EFAC] bg-[#ECFDF5] text-[#065F46]'
                        : 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                    }`}
                  >
                    {gameState.lastOutcome.isCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">
                      {gameState.lastOutcome.feedbackText}
                    </span>
                  </div>
                )}
              </div>

              {/* RIGHT BLUE TEAM PANEL (Soal + Pilihan Tim Biru) */}
              <section
                data-testid="tug-buzz-panel-right"
                className="order-3 flex min-h-0 flex-col justify-between gap-2 overflow-y-auto rounded-2xl border-2 border-[#93C5FD] bg-[#EFF6FF]/85 p-2.5 sm:p-3 2xl:p-4 phone-landscape:gap-1! phone-landscape:rounded-xl! phone-landscape:p-1.5!"
              >
                <div className="flex shrink-0 items-center justify-between gap-1.5 px-0.5">
                  <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#1D4ED8] ring-1 ring-[#BFDBFE] tabular-nums phone-landscape:px-1.5! phone-landscape:text-[10px]!">
                    <span className="phone-landscape:hidden!">Peserta </span>#
                    {gameState.activePlayerByTeam.right}
                  </span>
                  <div className="flex min-w-0 items-center gap-1.5 phone-landscape:gap-1!">
                    <span className="font-display truncate text-xs font-extrabold text-[#1E3A8A] sm:text-sm 2xl:text-base phone-landscape:text-[11px]!">
                      {gameState.config.rightTeamName}
                    </span>
                    <RightTeamCrest className="h-5 w-5 shrink-0 phone-landscape:h-4! phone-landscape:w-4!" />
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 rounded-xl border border-[#BFDBFE] bg-white px-2.5 py-2 sm:px-3 sm:py-2.5 phone-landscape:gap-1.5! phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-1!">
                  {hasVisual && (
                    <div className="shrink-0 phone-landscape:origin-left! phone-landscape:scale-[0.72]! phone-landscape:-mr-4!">
                      <VisualMediaRenderer
                        visualType={currentQuestion.visualType}
                        visualContent={currentQuestion.visualContent}
                        isOnline={isOnline}
                        size="sm"
                      />
                    </div>
                  )}
                  <div className="font-display min-w-0 flex-1 break-words text-xs font-extrabold leading-snug text-[#151B26] sm:text-sm xl:text-base 2xl:text-xl phone-landscape:text-[11px]! phone-landscape:leading-tight!">
                    <MathTextRenderer text={currentQuestion.pertanyaan} />
                  </div>
                </div>

                <div className="grid shrink-0 grid-cols-2 gap-1.5 sm:gap-2 phone-landscape:gap-1!">
                  {currentQuestion.options.map((opt, idx) => {
                    const isThisTeamSelected =
                      gameState.lastOutcome?.team === 'right' &&
                      gameState.lastOutcome.selectedValue === opt.value;
                    const isCorrectHighlight =
                      (gameState.phase === 'feedback_lock' || celebratingVictory) &&
                      gameState.lastOutcome?.isCorrect &&
                      isThisTeamSelected;
                    const isWrongSelected =
                      gameState.phase === 'feedback_lock' &&
                      gameState.lastOutcome &&
                      !gameState.lastOutcome.isCorrect &&
                      isThisTeamSelected;

                    return (
                      <button
                        key={`buzz-right-${currentQuestion.id}-${opt.letter}-${idx}`}
                        type="button"
                        data-testid={`tug-buzz-right-${opt.letter}`}
                        data-option-value={opt.value}
                        disabled={isLocked}
                        onClick={() => handleSelectAnswer(opt.value, 'right')}
                        className={`flex min-h-[44px] w-full min-w-0 items-center gap-1.5 rounded-xl border-2 border-b-[4px] px-2 py-1.5 text-left transition-transform active:translate-y-[2px] active:border-b-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] sm:min-h-[56px] sm:gap-2 sm:px-2.5 2xl:min-h-[72px] 2xl:px-3.5 phone-landscape:min-h-[36px]! phone-landscape:gap-1! phone-landscape:rounded-lg! phone-landscape:border-b-[3px]! phone-landscape:px-1.5! phone-landscape:py-1! ${
                          isCorrectHighlight
                            ? 'border-[#15803D] border-b-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                            : isWrongSelected
                              ? 'border-[#D97706] border-b-[#92400E] bg-[#FEF3C7] text-[#78350F]'
                              : isLocked
                                ? 'cursor-not-allowed border-[#CBD5E1] border-b-[#94A3B8] bg-white/85 text-[#64748B] opacity-75'
                                : 'border-[#1D4ED8] border-b-[#1E3A8A] bg-white text-[#151B26] hover:bg-[#DBEAFE]'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-display text-[11px] font-extrabold sm:h-8 sm:w-8 sm:text-xs 2xl:h-10 2xl:w-10 2xl:text-sm phone-landscape:h-5! phone-landscape:w-5! phone-landscape:rounded-md! phone-landscape:text-[10px]! ${
                            isCorrectHighlight
                              ? 'bg-[#15803D] text-white'
                              : isWrongSelected
                                ? 'bg-[#D97706] text-white'
                                : 'bg-[#1D4ED8] text-white'
                          }`}
                        >
                          {opt.letter}
                        </span>
                        <span className="font-display min-w-0 flex-1 break-words text-[11px] font-extrabold leading-tight sm:text-sm 2xl:text-base phone-landscape:text-[10px]! phone-landscape:leading-tight!">
                          <MathTextRenderer text={opt.label} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Top Tug-Meter HUD + Circular Countdown Timer + 3D Nusantara School Stadium Arena */}
          <TugOfWarArena
            leftTeamName={gameState.config.leftTeamName}
            rightTeamName={gameState.config.rightTeamName}
            teamSize={gameState.config.teamSize}
            targetSteps={gameState.config.targetSteps}
            position={gameState.position}
            activeTeam={gameState.activeTeam}
            actingTeam={actingTeam}
            arenaState={arenaState}
            winnerSide={celebratingVictory ? gameState.winner : null}
            leftCorrect={gameState.stats.leftCorrect}
            rightCorrect={gameState.stats.rightCorrect}
            sfxMuted={sfxMuted}
            onToggleSfxMute={handleToggleSfxMute}
            reducedMotion={reducedMotion}
            turnMode={gameState.config.turnMode}
            awaitingTeacherPick={isAwaitingTeacherPick}
            leftHighlightedPlayer={gameState.activePlayerByTeam.left}
            rightHighlightedPlayer={gameState.activePlayerByTeam.right}
            timerSeconds={gameState.config.timerSeconds}
            timerRemainingMs={gameState.timerRemainingMs}
            compactField={isShortViewport}
            celebrationBannerText={celebrationBannerText}
            atmosphere={atmosphere}
          />

          {/* Middle-Bottom Child Touch Zone (Right Broadcast Column in HP Landscape): Question Card + Answer Panels */}
          <section
            data-testid="tug-question-area"
            className={`flex min-h-0 flex-1 flex-col justify-between gap-2 overflow-y-auto rounded-2xl border-2 bg-white px-3 py-2 sm:rounded-3xl sm:px-5 sm:py-2.5 2xl:gap-4 2xl:p-5 phone-landscape:h-full! phone-landscape:min-h-0! phone-landscape:flex-none! phone-landscape:justify-between! phone-landscape:gap-1.5! phone-landscape:overflow-y-auto! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-2! ${
              isAwaitingTeacherPick
                ? 'border-[#93C5FD] phone-landscape:col-span-6!'
                : gameState.activeTeam === 'left'
                  ? 'border-[#FCA5A5] phone-landscape:col-span-6!'
                  : 'border-[#93C5FD] phone-landscape:col-span-6!'
            }`}
          >
            {currentQuestion && (
              <>
                {/* Question Header + Prompt + Compact Icon-Only Audio Speaker */}
                <div className="flex shrink-0 flex-col justify-center gap-1.5 sm:min-h-0 phone-landscape:flex-none! phone-landscape:gap-1!">
                  {gameState.phase === 'feedback_lock' && gameState.lastOutcome ? (
                    <div
                      role="status"
                      data-testid="tug-feedback-banner"
                      className={`flex items-center gap-2 rounded-xl border-2 px-3 py-1 text-xs font-extrabold sm:px-3.5 sm:text-sm phone-landscape:px-2! phone-landscape:py-0.5! phone-landscape:text-[11px]! ${
                        gameState.lastOutcome.isCorrect
                          ? 'border-[#86EFAC] bg-[#ECFDF5] text-[#065F46]'
                          : 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                      }`}
                    >
                      {gameState.lastOutcome.isCorrect ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Sparkles
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">
                        {gameState.lastOutcome.feedbackText}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold text-[#5F6A7B] sm:gap-2 sm:text-xs phone-landscape:text-[10px]!">
                      <span className="tabular-nums">
                        Soal {gameState.currentQuestionIndex + 1} dari{' '}
                        {gameState.questions.length} ·{' '}
                        {currentQuestion.tipe === 'boolean'
                          ? 'Benar / Salah'
                          : 'Pilihan Ganda'}
                      </span>

                      <div className="flex items-center gap-2">
                        <span
                          className={`hidden sm:inline phone-landscape:hidden! ${
                            isAwaitingTeacherPick
                              ? 'text-[#1B4FD8]'
                              : gameState.activeTeam === 'left'
                                ? 'text-[#B91C1C]'
                                : 'text-[#1D4ED8]'
                          }`}
                        >
                          {isAwaitingTeacherPick
                            ? 'Menunggu guru memilih regu penjawab'
                            : `Giliran: ${activeTeamName} · Peserta #${activePlayerNumber}`}
                        </span>

                        {!teacherControlsVisible && (
                          <TeacherIconTooltipButton
                            data-testid="tug-controls-toggle-btn"
                            aria-label="Tampilkan Kontrol Guru"
                            tooltip="Tampilkan Kontrol Guru"
                            tooltipAlign="right"
                            tooltipPlacement="bottom"
                            onClick={() => setTeacherControlsVisible(true)}
                            className="sdp-pressable inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#3D4756] hover:bg-[#E8EEF5] hover:text-[#151B26] phone-landscape:h-6! phone-landscape:w-6!"
                          >
                            <SlidersHorizontal
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </TeacherIconTooltipButton>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2.5 phone-landscape:gap-1.5!">
                    <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 phone-landscape:gap-2!">
                      {hasVisual && (
                        <div className="shrink-0 phone-landscape:origin-left! phone-landscape:scale-[0.78]! phone-landscape:-mr-3!">
                          <VisualMediaRenderer
                            visualType={currentQuestion.visualType}
                            visualContent={currentQuestion.visualContent}
                            isOnline={isOnline}
                            size="sm"
                          />
                        </div>
                      )}

                      <div
                        data-testid="tug-question-prompt"
                        className={`font-display min-w-0 flex-1 font-extrabold leading-snug text-[#151B26] phone-landscape:text-[13px]! phone-landscape:leading-snug! ${
                          isShortViewport
                            ? 'text-[15px] sm:text-lg 2xl:text-2xl'
                            : 'text-[15px] sm:text-xl 2xl:text-3xl min-[1920px]:text-4xl'
                        }`}
                      >
                        <MathTextRenderer text={currentQuestion.pertanyaan} />
                      </div>
                    </div>

                    {/* Clean Single Icon-Only Audio Button + Tooltip (keeps question spacious & uncluttered) */}
                    <div className="flex shrink-0 items-center justify-end self-center">
                      <AudioSpeakerButton
                        questionId={currentQuestion.id}
                        audioType={
                          currentQuestion.audioType === 'none'
                            ? 'tts'
                            : currentQuestion.audioType
                        }
                        audioContent={currentQuestion.audioContent}
                        enableTts={true}
                        textToSpeak={currentQuestion.pertanyaan}
                        lang={activePack?.bahasa || 'id-ID'}
                        isOnline={isOnline}
                        ifpSize={!isCompactMobile && !isShortViewport}
                        compact={isCompactMobile}
                        iconOnly={true}
                        companionModeActive={companionSpeakerActive}
                        onCompanionDispatch={onCompanionAudioDispatch}
                        label="Bacakan Soal"
                      />
                    </div>
                  </div>
                </div>

                {/* INTERACTION ZONE: (A) Mode Guru Memilih Picker | (B) Standard Single Grid */}
                {isAwaitingTeacherPick ? (
                  <div
                    data-testid="tug-teacher-pick-zone"
                    className={`flex shrink-0 flex-col gap-2 rounded-2xl border-2 border-[#BFDBFE] bg-[#F8FAFC] p-2.5 sm:gap-2.5 sm:p-4 ${
                      childTouchZone ? 'mt-auto' : ''
                    }`}
                  >
                    <div className="flex items-center justify-center gap-2 text-center text-xs font-extrabold text-[#1E3A8A] sm:text-sm">
                      <Hand className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Pilih regu yang akan menjawab soal ini (opsi jawaban &amp;
                        timer aktif setelah dipilih):
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <button
                        type="button"
                        data-testid="tug-pick-left-btn"
                        onClick={() => handleTeacherPickTeam('left')}
                        className="sdp-pressable flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-[#DC2626] border-b-[4px] border-b-[#991B1B] bg-[#FEF2F2] px-2.5 text-left text-[#991B1B] hover:bg-[#FEE2E2] sm:min-h-[72px] sm:gap-3 sm:border-b-[5px] sm:px-5"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-[#FECACA] sm:h-11 sm:w-11">
                          <LeftTeamCrest className="h-6 w-6 sm:h-9 sm:w-9" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-display text-xs font-extrabold sm:text-lg">
                            Pilih {gameState.config.leftTeamName}
                          </span>
                          <span className="block truncate text-[10px] font-bold text-[#B91C1C] tabular-nums sm:text-xs">
                            Peserta #{gameState.activePlayerByTeam.left}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="tug-pick-right-btn"
                        onClick={() => handleTeacherPickTeam('right')}
                        className="sdp-pressable flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-[#1D4ED8] border-b-[4px] border-b-[#1E3A8A] bg-[#EFF6FF] px-2.5 text-left text-[#1E3A8A] hover:bg-[#DBEAFE] sm:min-h-[72px] sm:gap-3 sm:border-b-[5px] sm:px-5"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-[#BFDBFE] sm:h-11 sm:w-11">
                          <RightTeamCrest className="h-6 w-6 sm:h-9 sm:w-9" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-display text-xs font-extrabold sm:text-lg">
                            Pilih {gameState.config.rightTeamName}
                          </span>
                          <span className="block truncate text-[10px] font-bold text-[#1D4ED8] tabular-nums sm:text-xs">
                            Peserta #{gameState.activePlayerByTeam.right}
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
              /* STANDARD SINGLE ANSWER GRID (Bergantian & Guru Memilih after pick) */
              <div
                data-testid="tug-options-grid"
                className={`grid shrink-0 grid-cols-2 gap-2 sm:gap-2.5 2xl:gap-4 phone-landscape:gap-1.5! ${
                  childTouchZone ? 'mt-auto' : ''
                }`}
              >
                {currentQuestion.options.map((opt, idx) => {
                  const palette = OPTION_STYLES[idx % OPTION_STYLES.length];
                  const isSelected =
                    gameState.lastOutcome?.selectedValue === opt.value;
                  const isCorrectHighlight =
                    (gameState.phase === 'feedback_lock' || celebratingVictory) &&
                    gameState.lastOutcome?.isCorrect &&
                    isSelected;
                  const isWrongSelected =
                    gameState.phase === 'feedback_lock' &&
                    gameState.lastOutcome &&
                    !gameState.lastOutcome.isCorrect &&
                    isSelected;

                  return (
                    <button
                      key={`${currentQuestion.id}-${opt.letter}-${idx}`}
                      type="button"
                      data-testid={`tug-option-${opt.letter}`}
                      data-option-value={opt.value}
                      disabled={isLocked}
                      onClick={() => handleSelectAnswer(opt.value)}
                      className={`flex w-full items-center gap-2 rounded-xl border-2 border-b-[4px] px-2.5 py-2 text-left transition-transform active:translate-y-[2px] active:border-b-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] sm:min-w-[64px] sm:gap-3 sm:rounded-2xl sm:border-b-[5px] sm:px-3.5 sm:py-2 sm:active:translate-y-[3px] phone-landscape:min-h-[44px]! phone-landscape:gap-1.5! phone-landscape:rounded-xl! phone-landscape:border-b-[3px]! phone-landscape:px-2! phone-landscape:py-1! ${
                        isShortViewport
                          ? childTouchZone
                            ? 'min-h-[50px] sm:min-h-[54px]'
                            : 'min-h-[48px] sm:min-h-[52px]'
                          : childTouchZone
                            ? 'min-h-[56px] sm:min-h-[68px] 2xl:min-h-[92px] min-[1920px]:min-h-[104px]'
                            : 'min-h-[52px] sm:min-h-[60px] 2xl:min-h-[80px] min-[1920px]:min-h-[92px]'
                      } ${
                        isCorrectHighlight
                          ? 'border-[#15803D] border-b-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                          : isWrongSelected
                            ? 'border-[#D97706] border-b-[#92400E] bg-[#FEF3C7] text-[#78350F]'
                            : isLocked
                              ? 'cursor-not-allowed border-[#CBD5E1] border-b-[#94A3B8] bg-[#F8FAFC] text-[#64748B] opacity-75'
                              : palette.base
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold sm:h-11 sm:w-11 sm:rounded-xl sm:text-lg 2xl:h-12 2xl:w-12 2xl:text-xl phone-landscape:h-6! phone-landscape:w-6! phone-landscape:rounded-md! phone-landscape:text-[11px]! ${
                          isCorrectHighlight
                            ? 'bg-[#15803D] text-white'
                            : isWrongSelected
                              ? 'bg-[#D97706] text-white'
                              : palette.badge
                        }`}
                      >
                        {opt.letter}
                      </span>
                      <span className="font-display min-w-0 flex-1 break-words text-sm font-extrabold leading-tight sm:text-lg sm:leading-snug xl:text-xl 2xl:text-2xl phone-landscape:text-xs! phone-landscape:leading-tight!">
                        <MathTextRenderer text={opt.label} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
          </section>
        </>
      )}

      {/* Separate Bottom-Right Compact Icon+Tooltip Teacher Control Dock (Shown by default, hideable so question stays spacious) */}
      {teacherControlsVisible && (
        <div className="relative flex shrink-0 items-center justify-between gap-2 px-1 phone-landscape:col-span-12! phone-landscape:px-0!">
          <p className="hidden text-xs font-semibold text-[#5F6A7B] xl:block phone-landscape:hidden!">
            Target: {gameState.config.targetSteps} langkah ·{' '}
            {TURN_MODE_LABELS[gameState.config.turnMode]} ·{' '}
            {gameState.config.teamSize}v{gameState.config.teamSize}
          </p>

          {/* Upward Popover for Participant Spotlight (#1..#N) & Mid-Match Explanation Toggle */}
          {spotlightPopoverOpen && (
            <div
              role="dialog"
              aria-label="Pengaturan sorotan peserta dan pembahasan"
              data-testid="tug-spotlight-popover"
              className="absolute right-1 bottom-12 z-30 w-full max-w-md rounded-2xl border-2 border-[#CBD5E1] bg-white p-4 shadow-xl phone-landscape:bottom-10! phone-landscape:max-h-[75dvh]! phone-landscape:overflow-y-auto! phone-landscape:p-3!"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                <div>
                  <p className="text-sm font-extrabold text-[#151B26]">
                    Sorotan Nomor Peserta
                  </p>
                  <p className="text-[11px] font-semibold text-[#5F6A7B]">
                    Penanda giliran siswa di layar (bukan pencatat absensi)
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Tutup panel sorotan peserta"
                  onClick={() => setSpotlightPopoverOpen(false)}
                  className="sdp-pressable flex h-9 w-9 items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#3D4756] hover:bg-[#E8EEF5]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 flex flex-col gap-3">
                {/* Left Team Spotlight Picker */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#B91C1C]">
                      <LeftTeamCrest className="h-4 w-4" />
                      <span>
                        {gameState.config.leftTeamName} (Aktif: #
                        {gameState.activePlayerByTeam.left})
                      </span>
                    </span>
                    <button
                      type="button"
                      data-testid="spotlight-left-skip"
                      onClick={() => handleSkipSpotlight('left')}
                      className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-extrabold text-[#B91C1C] hover:bg-[#FEE2E2]"
                    >
                      Lewati # →
                    </button>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {playerSlotNumbers.map((num) => {
                      const active = gameState.activePlayerByTeam.left === num;
                      return (
                        <button
                          key={`spot-left-${num}`}
                          type="button"
                          data-testid={`spotlight-left-${num}`}
                          aria-pressed={active}
                          onClick={() => handlePickSpotlight('left', num)}
                          className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 text-xs font-extrabold tabular-nums ${
                            active
                              ? 'border-[#DC2626] bg-[#DC2626] text-white'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#151B26] hover:border-[#FCA5A5]'
                          }`}
                        >
                          #{num}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Team Spotlight Picker */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#1D4ED8]">
                      <RightTeamCrest className="h-4 w-4" />
                      <span>
                        {gameState.config.rightTeamName} (Aktif: #
                        {gameState.activePlayerByTeam.right})
                      </span>
                    </span>
                    <button
                      type="button"
                      data-testid="spotlight-right-skip"
                      onClick={() => handleSkipSpotlight('right')}
                      className="rounded-lg border border-[#93C5FD] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                    >
                      Lewati # →
                    </button>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {playerSlotNumbers.map((num) => {
                      const active = gameState.activePlayerByTeam.right === num;
                      return (
                        <button
                          key={`spot-right-${num}`}
                          type="button"
                          data-testid={`spotlight-right-${num}`}
                          aria-pressed={active}
                          onClick={() => handlePickSpotlight('right', num)}
                          className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 text-xs font-extrabold tabular-nums ${
                            active
                              ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#151B26] hover:border-[#93C5FD]'
                          }`}
                        >
                          #{num}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mid-Match Toggle for Corrective Explanation */}
                <div className="border-t border-[#E2E8F0] pt-2.5">
                  <button
                    type="button"
                    data-testid="tug-explanation-toggle-btn"
                    aria-pressed={gameState.config.showExplanation}
                    onClick={handleToggleMidMatchExplanation}
                    className={`sdp-pressable flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3 text-xs font-extrabold ${
                      gameState.config.showExplanation
                        ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#5F6A7B]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Tampilkan Pembahasan Korektif</span>
                    </span>
                    <span>
                      {gameState.config.showExplanation ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div
            data-testid="tug-teacher-controls"
            className="ml-auto flex w-full items-center justify-between gap-1 rounded-2xl border border-[#CBD5E1] bg-white px-1.5 py-1 sm:w-auto sm:justify-end sm:gap-1.5 sm:px-2 phone-landscape:w-full! phone-landscape:justify-between! phone-landscape:gap-1! phone-landscape:rounded-xl! phone-landscape:px-1.5! phone-landscape:py-0.5!"
          >
            {/* Participant Spotlight & Explanation Menu */}
            <TeacherIconTooltipButton
              data-testid="tug-spotlight-menu-btn"
              aria-expanded={spotlightPopoverOpen}
              aria-label={`Sorotan peserta #${gameState.activePlayerByTeam.left} dan #${gameState.activePlayerByTeam.right}`}
              tooltip={`Sorotan Peserta (#${gameState.activePlayerByTeam.left}/#${gameState.activePlayerByTeam.right}) & Pembahasan`}
              tooltipAlign="left"
              onClick={() => setSpotlightPopoverOpen((prev) => !prev)}
              className={`sdp-pressable inline-flex h-8 items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-extrabold tabular-nums sm:h-9 sm:px-2.5 phone-landscape:h-7! phone-landscape:rounded-lg! phone-landscape:px-1.5! phone-landscape:text-[10px]! ${
                spotlightPopoverOpen
                  ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#151B26] hover:bg-[#E8EEF5]'
              }`}
            >
              <Users className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              <span>
                #{gameState.activePlayerByTeam.left}/#
                {gameState.activePlayerByTeam.right}
              </span>
            </TeacherIconTooltipButton>

            {/* Extend Question Timer (+10 dtk) */}
            {gameState.config.timerSeconds > 0 && (
              <TeacherIconTooltipButton
                data-testid="tug-extend-timer-btn"
                aria-label="Tambah waktu 10 detik"
                tooltip="Tambah Waktu +10 Detik"
                disabled={!canExtendTimer}
                onClick={handleExtendTimer}
                className="sdp-pressable inline-flex h-8 items-center justify-center gap-0.5 rounded-xl border border-[#5EEAD4] bg-[#F0FDFA] px-2 text-[11px] font-extrabold text-[#0F766E] hover:bg-[#CCFBF1] disabled:opacity-50 sm:h-9 sm:px-2.5 phone-landscape:h-7! phone-landscape:rounded-lg! phone-landscape:px-1.5! phone-landscape:text-[10px]!"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>10s</span>
              </TeacherIconTooltipButton>
            )}

            {/* Mid-Match Stadium Atmosphere Theme Switch (Siang -> Sore -> Malam) */}
            <TeacherIconTooltipButton
              data-testid="tug-atmosphere-btn"
              aria-label={`Ubah suasana stadion (saat ini ${STADIUM_ATMOSPHERE_PRESETS[atmosphere].label})`}
              tooltip={`Suasana: ${STADIUM_ATMOSPHERE_PRESETS[atmosphere].label}`}
              onClick={handleCycleAtmosphere}
              className={`sdp-pressable inline-flex h-8 w-8 items-center justify-center rounded-xl border sm:h-9 sm:w-9 phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg! ${
                atmosphere === 'malam'
                  ? 'border-[#1E3A8A] bg-[#0F172A] text-[#E0F2FE]'
                  : atmosphere === 'sore'
                    ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                    : 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0369A1]'
              }`}
            >
              {atmosphere === 'malam' ? (
                <Moon className="h-4 w-4 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              ) : atmosphere === 'sore' ? (
                <Sunset className="h-4 w-4 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              )}
            </TeacherIconTooltipButton>

            {/* Mid-Match Reduced Motion Toggle */}
            <TeacherIconTooltipButton
              data-testid="tug-reduce-motion-btn"
              aria-pressed={reducedMotion}
              aria-label={reducedMotion ? 'Animasi Hemat Aktif' : 'Kurangi Animasi'}
              tooltip={reducedMotion ? 'Animasi: Hemat' : 'Animasi: Normal'}
              onClick={handleToggleReducedMotion}
              className={`sdp-pressable inline-flex h-8 w-8 items-center justify-center rounded-xl border sm:h-9 sm:w-9 phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg! ${
                reducedMotion
                  ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#151B26] hover:bg-[#E8EEF5]'
              }`}
            >
              <Sparkles className="h-4 w-4 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            </TeacherIconTooltipButton>

            <TeacherIconTooltipButton
              data-testid="tug-pause-btn"
              aria-label={isPausedOverlayVisible ? 'Lanjutkan pertandingan' : 'Jeda pertandingan'}
              tooltip={isPausedOverlayVisible ? 'Lanjutkan (P)' : 'Jeda (P)'}
              onClick={handleTogglePause}
              className="sdp-pressable inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#151B26] hover:bg-[#E8EEF5] sm:h-9 sm:w-9 phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg!"
            >
              {isPausedOverlayVisible ? (
                <Play className="h-4 w-4 text-[#0F766E] phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4 text-[#1B4FD8] phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              )}
            </TeacherIconTooltipButton>

            <TeacherIconTooltipButton
              data-testid="tug-skip-btn"
              aria-label={celebratingVictory ? 'Lihat Podium' : 'Lewati soal'}
              tooltip={celebratingVictory ? 'Lihat Podium' : 'Lewati Soal'}
              tooltipAlign="right"
              disabled={isPausedOverlayVisible || gameState.phase === 'pack_exhausted'}
              onClick={handleSkipOrNext}
              className={`sdp-pressable inline-flex h-8 items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-extrabold text-[#151B26] hover:bg-[#E8EEF5] disabled:opacity-50 sm:h-9 phone-landscape:h-7! phone-landscape:rounded-lg! ${
                celebratingVictory
                  ? 'px-2.5'
                  : 'w-8 sm:w-9 phone-landscape:w-7!'
              }`}
            >
              <SkipForward className="h-4 w-4 shrink-0 text-[#0F766E] phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              {celebratingVictory && <span>Lihat Podium</span>}
            </TeacherIconTooltipButton>

            <TeacherIconTooltipButton
              data-testid="tug-end-btn"
              aria-label="Akhiri pertandingan"
              tooltip="Akhiri Pertandingan"
              tooltipAlign="right"
              onClick={() => {
                setSpotlightPopoverOpen(false);
                setConfirmEndOpen(true);
              }}
              className="sdp-pressable inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2] sm:h-9 sm:w-9 phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg!"
            >
              <Flag className="h-4 w-4 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            </TeacherIconTooltipButton>

            <div aria-hidden="true" className="mx-0.5 h-5 w-px bg-[#E2E8F0]" />

            <TeacherIconTooltipButton
              data-testid="tug-controls-toggle-btn"
              aria-label="Sembunyikan Kontrol Guru"
              tooltip="Sembunyikan Kontrol Guru"
              tooltipAlign="right"
              onClick={() => {
                setSpotlightPopoverOpen(false);
                setTeacherControlsVisible(false);
              }}
              className="sdp-pressable inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#5F6A7B] hover:bg-[#E8EEF5] hover:text-[#151B26] sm:h-9 sm:w-9 phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg!"
            >
              <EyeOff className="h-4 w-4 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            </TeacherIconTooltipButton>
          </div>
        </div>
      )}

      {/* OVERLAY 0: Neutral Corrective Feedback & KaTeX Explanation Card (after wrong answer / timeout) */}
      {isExplanationVisible && currentQuestion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pembahasan korektif soal"
          data-testid="tug-explanation-overlay"
          className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto rounded-3xl bg-[#0F1B2D]/78 p-4 phone-landscape:rounded-xl! phone-landscape:p-2!"
        >
          <div className="w-full max-w-2xl rounded-3xl border-2 border-[#5EEAD4] bg-white p-6 shadow-xl sm:p-7 phone-landscape:max-w-3xl! phone-landscape:rounded-2xl! phone-landscape:p-3!">
            <div className="flex items-start gap-3.5 phone-landscape:items-center! phone-landscape:gap-2.5!">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FEF7E6] text-[#B45309] phone-landscape:h-9! phone-landscape:w-9! phone-landscape:rounded-xl!">
                {gameState.lastOutcome?.isTimeout ? (
                  <Clock className="h-6 w-6 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
                ) : (
                  <BookOpen className="h-6 w-6 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-extrabold text-[#151B26] sm:text-2xl phone-landscape:text-base! phone-landscape:leading-tight!">
                  {gameState.lastOutcome?.isTimeout
                    ? 'Waktu Habis — Mari Lihat Jawabannya'
                    : 'Belum Tepat — Mari Pelajari Bersama'}
                </h2>
                <p className="mt-1 text-xs font-semibold text-[#5F6A7B] sm:text-sm phone-landscape:mt-0.5! phone-landscape:text-[11px]! phone-landscape:leading-snug!">
                  {gameState.config.turnMode === 'buzz' &&
                  gameState.lastOutcome?.isTimeout
                    ? 'Tali tetap di posisi semula karena belum ada regu yang menekan jawaban. Simak kunci jawaban berikut sebelum melanjutkan.'
                    : `Tali tertarik 1 langkah ke arah ${
                        gameState.lastOutcome?.team === 'left'
                          ? gameState.config.rightTeamName
                          : gameState.config.leftTeamName
                      }. Simak kunci jawaban berikut sebelum melanjutkan.`}
                </p>
              </div>
            </div>

            <div
              className={`mt-4 flex flex-col gap-3 phone-landscape:mt-2! phone-landscape:gap-2! ${
                hasPembahasan ? 'phone-landscape:grid! phone-landscape:grid-cols-2!' : ''
              }`}
            >
              {/* Correct Answer Box (KaTeX rendered) */}
              <div
                data-testid="tug-explanation-correct-answer"
                className="rounded-2xl border-2 border-[#86EFAC] bg-[#ECFDF5] p-4 phone-landscape:rounded-xl! phone-landscape:p-2.5!"
              >
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#065F46] phone-landscape:text-[10px]!">
                  Jawaban yang Benar
                </p>
                <div className="mt-1.5 flex items-center gap-3 phone-landscape:mt-1! phone-landscape:gap-2!">
                  {correctOptionMatch && (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] font-display text-base font-extrabold text-white phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg! phone-landscape:text-xs!">
                      {correctOptionMatch.letter}
                    </span>
                  )}
                  <div className="font-display min-w-0 flex-1 text-lg font-extrabold text-[#14532D] sm:text-xl phone-landscape:text-sm! phone-landscape:leading-snug!">
                    <MathTextRenderer text={correctDisplayLabel} />
                  </div>
                </div>
              </div>

              {/* Optional Pembahasan Box (rendered ONLY if non-empty — never shows awkward blank box) */}
              {hasPembahasan && (
                <div
                  data-testid="tug-explanation-body"
                  className="rounded-2xl border border-[#D2DAE4] bg-[#F8FAFC] p-4 phone-landscape:rounded-xl! phone-landscape:p-2.5!"
                >
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#3D4756] phone-landscape:text-[10px]!">
                    Pembahasan Singkat
                  </p>
                  <div className="mt-1.5 text-sm font-medium leading-relaxed text-[#151B26] sm:text-base phone-landscape:mt-1! phone-landscape:text-xs! phone-landscape:leading-snug!">
                    <MathTextRenderer text={currentQuestion.pembahasan} />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end phone-landscape:mt-2.5!">
              <button
                type="button"
                data-testid="tug-explanation-next-btn"
                onClick={handleAdvanceFromExplanation}
                className="sdp-pressable inline-flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1B4FD8] px-6 text-base font-extrabold text-white hover:bg-[#163FB0] sm:w-auto phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:px-5! phone-landscape:text-sm!"
              >
                <span>Lanjut ke Soal Berikutnya</span>
                <ArrowRight className="h-5 w-5 shrink-0 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY 1: Pause Overlay (Freezes all answer inputs, timer, animations, & victory beat safely) */}
      {isPausedOverlayVisible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Permainan dijeda"
          data-testid="tug-pause-overlay"
          className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto rounded-3xl bg-[#0F1B2D]/75 p-4 phone-landscape:rounded-xl! phone-landscape:p-2!"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-[#D2DAE4] bg-white p-7 text-center shadow-lg phone-landscape:rounded-2xl! phone-landscape:p-4!">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#1B4FD8] phone-landscape:h-10! phone-landscape:w-10! phone-landscape:rounded-xl!">
              <Pause className="h-8 w-8 phone-landscape:h-5! phone-landscape:w-5!" aria-hidden="true" />
            </div>
            <h2 className="font-display mt-4 text-2xl font-extrabold text-[#151B26] phone-landscape:mt-2! phone-landscape:text-lg!">
              Permainan Dijeda
            </h2>
            <p className="mt-2 text-sm text-[#3D4756] phone-landscape:mt-1! phone-landscape:text-xs!">
              Seluruh gerakan animasi, timer, dan tombol jawaban dikunci
              sementara agar guru dapat berdiskusi dengan kelas dengan tenang.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center phone-landscape:mt-3! phone-landscape:flex-row!">
              <button
                type="button"
                data-testid="tug-resume-btn"
                onClick={handleTogglePause}
                className="sdp-pressable inline-flex min-h-[58px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-6 text-base font-extrabold text-white hover:bg-[#166534] phone-landscape:min-h-[42px]! phone-landscape:rounded-xl! phone-landscape:text-sm!"
              >
                <Play className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" />
                <span>Lanjutkan</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmEndOpen(true)}
                className="sdp-pressable inline-flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-2 border-[#FCA5A5] bg-[#FEF2F2] px-5 text-sm font-extrabold text-[#B91C1C] hover:bg-[#FEE2E2] phone-landscape:min-h-[42px]! phone-landscape:rounded-xl!"
              >
                <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Akhiri</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY 2: Pack Exhausted Before Target Reached (NEVER silently loops!) */}
      {gameState.phase === 'pack_exhausted' && !celebratingVictory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Soal dalam paket telah habis"
          data-testid="tug-exhausted-overlay"
          className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto rounded-3xl bg-[#0F1B2D]/78 p-4 phone-landscape:items-start! phone-landscape:rounded-xl! phone-landscape:p-2!"
        >
          <div className="w-full max-w-xl rounded-3xl border-2 border-[#FDE68A] bg-white p-6 text-center shadow-lg sm:p-7 phone-landscape:rounded-2xl! phone-landscape:p-4!">
            <h2 className="font-display text-2xl font-extrabold text-[#151B26] phone-landscape:text-lg!">
              Semua Soal di Paket Ini Sudah Ditampilkan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#3D4756] phone-landscape:mt-1! phone-landscape:text-xs!">
              Belum ada regu yang mencapai target {gameState.config.targetSteps}{' '}
              langkah (posisi tali saat ini:{' '}
              <strong className="tabular-nums text-[#151B26]">
                {gameState.position > 0
                  ? `+${gameState.position}`
                  : gameState.position}
              </strong>
              ). Pilih langkah selanjutnya untuk kelas:
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2.5 phone-landscape:mt-3! phone-landscape:gap-1.5!">
              <button
                type="button"
                data-testid="exhausted-end-btn"
                onClick={() => handleExhaustedChoice('end_now')}
                className="sdp-pressable inline-flex min-h-[58px] items-center justify-center gap-2.5 rounded-2xl bg-[#1B4FD8] px-5 text-base font-extrabold text-white hover:bg-[#163FB0] phone-landscape:min-h-[42px]! phone-landscape:rounded-xl! phone-landscape:text-sm!"
              >
                <Flag className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Akhiri dengan Hasil Saat Ini</span>
              </button>

              <button
                type="button"
                data-testid="exhausted-repeat-btn"
                onClick={() => handleExhaustedChoice('repeat_order')}
                className="sdp-pressable inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-2xl border-2 border-[#D2DAE4] bg-[#F8FAFC] px-5 text-sm font-extrabold text-[#151B26] hover:bg-[#E8EEF5] sm:text-base phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
              >
                <RefreshCw className="h-5 w-5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                <span>Ulangi Paket (Urutan Sama)</span>
              </button>

              <button
                type="button"
                data-testid="exhausted-shuffle-btn"
                onClick={() => handleExhaustedChoice('shuffle_continue')}
                className="sdp-pressable inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-2xl border-2 border-[#D2DAE4] bg-[#F8FAFC] px-5 text-sm font-extrabold text-[#151B26] hover:bg-[#E8EEF5] sm:text-base phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
              >
                <Shuffle className="h-5 w-5 shrink-0 text-[#1B4FD8]" aria-hidden="true" />
                <span>Lanjutkan dengan Pengacakan Ulang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY 3: Confirmation Modal before Ending Match Early (Anti-Accidental Tap) */}
      {confirmEndOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi akhiri permainan"
          data-testid="tug-confirm-end-modal"
          className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto rounded-3xl bg-[#0F1B2D]/80 p-4 phone-landscape:rounded-xl! phone-landscape:p-2!"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-[#FCA5A5] bg-white p-6 text-center shadow-lg phone-landscape:rounded-2xl! phone-landscape:p-4!">
            <h2 className="font-display text-xl font-extrabold text-[#151B26] phone-landscape:text-base!">
              Akhiri Permainan Sekarang?
            </h2>
            <p className="mt-2 text-sm text-[#3D4756] phone-landscape:mt-1! phone-landscape:text-xs!">
              Hasil sementara akan ditampilkan di Layar Podium dan disimpan ke
              riwayat lokal perangkat ini.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3 phone-landscape:mt-3! phone-landscape:gap-2!">
              <button
                type="button"
                data-testid="tug-confirm-end-cancel"
                onClick={() => setConfirmEndOpen(false)}
                className="sdp-pressable min-h-[54px] flex-1 rounded-2xl border-2 border-[#D2DAE4] bg-[#F8FAFC] px-4 text-sm font-extrabold text-[#151B26] hover:bg-[#E8EEF5] phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="tug-confirm-end-accept"
                onClick={handleConfirmEndNow}
                className="sdp-pressable min-h-[54px] flex-1 rounded-2xl bg-[#B91C1C] px-4 text-sm font-extrabold text-white hover:bg-[#991B1B] phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
              >
                Ya, Akhiri
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
