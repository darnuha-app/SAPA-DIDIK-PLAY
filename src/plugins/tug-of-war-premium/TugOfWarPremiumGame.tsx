import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  Hand,
  HelpCircle,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Shuffle,
  SkipForward,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Sunset,
  Users,
  X,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  gameMotion,
  gameSfx,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  type GameStagePluginProps,
  type QuestionItemRecord,
} from '../../sdk';
import {
  deriveArenaAnimationState,
  getVictoryCelebrationDurationMs,
} from './animationState';
import {
  STADIUM_ATMOSPHERE_PRESETS,
  nextStadiumAtmosphere,
  readStoredAtmosphere,
  writeStoredAtmosphere,
  type StadiumAtmosphereId,
} from './atmosphere';
import {
  CORRECT_ADVANCE_DELAY_MS,
  DEFAULT_LOBBY_TUG_CONFIG,
  EXTEND_TIMER_STEP_MS,
  MAX_TIMER_MS,
  TIMEOUT_ADVANCE_DELAY_MS,
  TUG_PREMIUM_GAME_ID,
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
  type TugPhase,
} from './engine';
import {TugOfWarPremiumLobby} from './TugOfWarPremiumLobby';
import {
  PremiumLeftCrest,
  PremiumRightCrest,
  TugOfWarArena,
  TugOfWarBuzzThreeColumnStage,
  TugOfWarHudBar,
} from './TugOfWarPremiumArena';
import {TugOfWarPremiumPodium} from './TugOfWarPremiumPodium';
import {tugStadiumSfx} from './tugStadiumSfx';
import {
  TugQuickGuideModal,
  TugTouchTooltipBanner,
  triggerTugHaptic,
  useTugTouchTooltip,
} from './touchTooltip';
import {
  exitTugFullscreenSafely,
  isTugDocumentFullscreen,
  shouldAutoRequestTugFullscreenOnStart,
  tryEnterTugLandscapeFullscreen,
  useTugViewport,
} from './viewportOrientation';

export interface TugOfWarPremiumGameProps extends GameStagePluginProps {
  /** Optional offline license status flag; defaults to true when launched past catalog gate */
  isLicensedOffline?: boolean;
  /** Optional callback triggered if a non-licensed user presses Start in preview lobby */
  onRequireUpgrade?: () => void;
}

const OPTION_STYLES = [
  {
    base: 'border-[#E14B4B] border-b-[#991B1B] bg-[#FEF2F2] text-[#0F1B2D] hover:bg-[#FEE2E2]',
    badge: 'bg-[#E14B4B] text-white',
  },
  {
    base: 'border-[#1D6FE8] border-b-[#1E3A8A] bg-[#EFF6FF] text-[#0F1B2D] hover:bg-[#DBEAFE]',
    badge: 'bg-[#1D6FE8] text-white',
  },
  {
    base: 'border-[#F59E0B] border-b-[#92400E] bg-[#FFFBEB] text-[#0F1B2D] hover:bg-[#FEF3C7]',
    badge: 'bg-[#F59E0B] text-[#0F1B2D]',
  },
  {
    base: 'border-[#16A34A] border-b-[#14532D] bg-[#ECFDF5] text-[#0F1B2D] hover:bg-[#D1FAE5]',
    badge: 'bg-[#16A34A] text-white',
  },
];

const TURN_MODE_LABELS: Record<TugConfig['turnMode'], string> = {
  alternating: 'Mode Bergantian',
  buzz: 'Mode Rebutan 3 Kolom',
  teacher_select: 'Mode Guru Memilih',
};

/**
 * Main Orchestrator for Tarik Tambang Premium (`tug_of_war_premium`):
 * Lobby -> Active Stage (Alternating / Guru Memilih / 3-Column Buzz) -> Victory Beat -> GameResultPodium.
 */
export const TugOfWarPremiumGame: React.FC<TugOfWarPremiumGameProps> = ({
  activePack,
  childTouchZone,
  isOnline,
  onDataMutated,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  availablePacks,
  onSelectPack,
  onExitToHub,
  isLicensedOffline = true,
  onRequireUpgrade,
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
  const [atmosphere, setAtmosphere] = useState<StadiumAtmosphereId>(() =>
    readStoredAtmosphere(),
  );
  const [questionAudioMuted, setQuestionAudioMuted] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [spotlightPopoverOpen, setSpotlightPopoverOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [quickGuideOpen, setQuickGuideOpen] = useState(false);
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const {activeTooltip, dismissTooltip, bindLongPress} = useTugTouchTooltip();
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [orientationNote, setOrientationNote] = useState<string | null>(null);
  const [savedLocally, setSavedLocally] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(
          '(max-width: 639px), ((orientation: landscape) and (max-height: 540px))',
        ).matches
      : false,
  );

  const [celebratingVictory, setCelebratingVictory] = useState(false);
  const [victoryPaused, setVictoryPaused] = useState(false);

  const stageRootRef = useRef<HTMLDivElement | null>(null);
  const managedFullscreenRef = useRef<boolean>(false);
  const savedSessionRef = useRef<boolean>(false);
  const manualEndRef = useRef<boolean>(false);
  const prevPhaseRef = useRef<TugPhase | null>(null);
  const autostartAttemptedRef = useRef<boolean>(false);

  const isArenaActive = Boolean(
    gameState && (gameState.phase !== 'finished' || celebratingVictory),
  );
  const activeTurnMode = gameState?.config.turnMode ?? config.turnMode;
  const viewport = useTugViewport({
    isArenaActive,
    turnMode: activeTurnMode,
    portraitDismissed,
  });

  useEffect(() => {
    if (!viewport.isMobilePortrait) {
      setOrientationNote(null);
    }
  }, [viewport.isMobilePortrait]);

  useEffect(() => {
    return () => {
      void exitTugFullscreenSafely(managedFullscreenRef.current);
      managedFullscreenRef.current = false;
    };
  }, []);

  const lockTimerRef = useRef<number | null>(null);
  const lockStartedAtRef = useRef<number>(0);
  const lockRemainingMsRef = useRef<number | null>(null);

  const victoryTimerRef = useRef<number | null>(null);
  const victoryStartedAtRef = useRef<number>(0);
  const victoryRemainingMsRef = useRef<number | null>(null);

  const reducedMotionRef = useRef<boolean>(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const sfxMutedRef = useRef<boolean>(sfxMuted);
  sfxMutedRef.current = sfxMuted;

  useEffect(() => {
    const unsubSfx = gameSfx.subscribeMute(setSfxMuted);
    const unsubMotion = gameMotion.subscribe(setReducedMotion);
    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia(
            '(max-width: 639px), ((orientation: landscape) and (max-height: 540px))',
          )
        : null;
    const handleViewportChange = (ev: MediaQueryListEvent) => {
      setIsCompactMobile(ev.matches);
    };
    if (mql) {
      setIsCompactMobile(mql.matches);
      mql.addEventListener?.('change', handleViewportChange);
    }
    return () => {
      unsubSfx();
      unsubMotion();
      mql?.removeEventListener?.('change', handleViewportChange);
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

  // Read-only question pack loading from IndexedDB
  useEffect(() => {
    let active = true;
    clearAllTimers();
    tugStadiumSfx.setTtsActive(false);
    setLoadingQuestions(true);
    setGameState(null);
    setCelebratingVictory(false);
    setVictoryPaused(false);
    setConfirmEndOpen(false);
    setSpotlightPopoverOpen(false);
    setQuickGuideOpen(false);
    dismissTooltip();
    savedSessionRef.current = false;
    manualEndRef.current = false;
    prevPhaseRef.current = null;
    setSavedLocally(false);

    setConfig((prev) => ({
      ...prev,
      difficulty: 'pack',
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
  }, [activePackId, activePackPhase, clearAllTimers, dismissTooltip]);

  const playableQuestions = useMemo(
    () => extractPlayableQuestions(rawRecords),
    [rawRecords],
  );
  const skippedMultiSelectCount = useMemo(
    () => countSkippedMultiSelectQuestions(rawRecords),
    [rawRecords],
  );

  // Mirror state to document.body.dataset.state for predictable QA automation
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

  useEffect(() => {
    return () => {
      clearAllTimers();
      hybridAudioPlayer.stop();
      tugStadiumSfx.setTtsActive(false);
    };
  }, [clearAllTimers]);

  // Trigger Victory Celebration Beat automatically when target ±T is reached (from correct, wrong, or timeout)
  useEffect(() => {
    const currentPhase = gameState?.phase ?? null;
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = currentPhase;

    if (
      prevPhase !== 'finished' &&
      currentPhase === 'finished' &&
      !manualEndRef.current &&
      gameState &&
      Math.abs(gameState.position) >= gameState.config.targetSteps
    ) {
      victoryRemainingMsRef.current = getVictoryCelebrationDurationMs(
        reducedMotionRef.current,
      );
      setVictoryPaused(false);
      setCelebratingVictory(true);
    }
  }, [gameState]);

  // Deterministic Question Timer loop (active unlocked `playing` phase only)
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

      setGameState((prev) => {
        if (!prev || prev.phase !== 'playing' || prev.questionLocked) {
          return prev;
        }
        const next = tickTugTimer(prev, deltaMs);
        if (next !== prev && next.lastOutcome?.isTimeout) {
          hybridAudioPlayer.stop();
          tugStadiumSfx.setTtsActive(false);
          gameSfx.playWrong();
          tugStadiumSfx.playAnswerOutcome(false);
          if (next.phase === 'finished') {
            tugStadiumSfx.playRefereeWhistle('victory');
            tugStadiumSfx.playCrowdCheer('victory');
          }
        }
        return next;
      });
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [shouldTickQuestionTimer]);

  // Pausable feedback_lock countdown (1100ms correct / 2000ms wrong / 1500ms timeout)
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

  // Pausable Victory celebration timer (2100ms normal, 950ms reducedMotion)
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

  // Persist session_scores ONCE when phase === 'finished'
  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished' || !activePack) {
      return;
    }
    if (savedSessionRef.current) {
      return;
    }
    savedSessionRef.current = true;
    hybridAudioPlayer.stop();
    tugStadiumSfx.setTtsActive(false);
    gameSfx.playPodiumFanfare();
    tugStadiumSfx.playCelebrationFanfare();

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

  const handleSelectAtmosphere = useCallback((next: StadiumAtmosphereId) => {
    gameSfx.playClick();
    writeStoredAtmosphere(next);
    setAtmosphere(next);
  }, []);

  const handleCycleAtmosphere = useCallback(() => {
    gameSfx.playClick();
    setAtmosphere((prev) => {
      const next = nextStadiumAtmosphere(prev);
      writeStoredAtmosphere(next);
      return next;
    });
  }, []);

  const handleRequestLandscapeFullscreen = useCallback(async () => {
    gameSfx.playClick();
    const wasFullscreen = isTugDocumentFullscreen();
    const result = await tryEnterTugLandscapeFullscreen(
      stageRootRef.current ?? undefined,
    );
    if (!wasFullscreen && result.enteredFullscreen) {
      managedFullscreenRef.current = true;
    }
    setOrientationNote(result.note);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    gameSfx.playClick();
    setSpotlightPopoverOpen(false);
    setMobileMoreOpen(false);
    if (isTugDocumentFullscreen()) {
      await exitTugFullscreenSafely(true);
      managedFullscreenRef.current = false;
      return;
    }
    const result = await tryEnterTugLandscapeFullscreen(
      stageRootRef.current ?? undefined,
    );
    if (result.enteredFullscreen) {
      managedFullscreenRef.current = true;
    }
  }, []);

  const handleStartGame = useCallback(() => {
    if (playableQuestions.length === 0) return;
    if (!isLicensedOffline) {
      gameSfx.playClick();
      if (onRequireUpgrade) {
        onRequireUpgrade();
      } else {
        setLicenseModalOpen(true);
      }
      return;
    }
    if (shouldAutoRequestTugFullscreenOnStart(viewport.metrics)) {
      const wasFullscreen = isTugDocumentFullscreen();
      void tryEnterTugLandscapeFullscreen().then((res) => {
        if (!wasFullscreen && res.enteredFullscreen) {
          managedFullscreenRef.current = true;
        }
      });
    }
    clearAllTimers();
    hybridAudioPlayer.stop();
    tugStadiumSfx.setTtsActive(false);
    gameSfx.playClick();
    tugStadiumSfx.playRefereeWhistle('start');
    savedSessionRef.current = false;
    manualEndRef.current = false;
    prevPhaseRef.current = null;
    setSavedLocally(false);
    setConfirmEndOpen(false);
    setSpotlightPopoverOpen(false);
    setMobileMoreOpen(false);
    setQuickGuideOpen(false);
    dismissTooltip();
    setLicenseModalOpen(false);
    setOrientationNote(null);
    setCelebratingVictory(false);
    setVictoryPaused(false);
    setGameState(createInitialTugState(config, playableQuestions, Date.now()));
  }, [
    playableQuestions,
    isLicensedOffline,
    onRequireUpgrade,
    viewport.metrics,
    clearAllTimers,
    dismissTooltip,
    config,
  ]);

  // Support ?autostart=1 directly into active match when licensed & pack ready
  useEffect(() => {
    if (autostartAttemptedRef.current) return;
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('autostart') === '1' &&
      !loadingQuestions &&
      playableQuestions.length > 0 &&
      !gameState &&
      isLicensedOffline
    ) {
      autostartAttemptedRef.current = true;
      handleStartGame();
    }
  }, [
    loadingQuestions,
    playableQuestions.length,
    gameState,
    isLicensedOffline,
    handleStartGame,
  ]);

  const handleSelectAnswer = useCallback(
    (optionValue: string, answeringTeam?: TeamSide) => {
      setSpotlightPopoverOpen(false);
      setMobileMoreOpen(false);
      dismissTooltip();
      setGameState((prev) => {
        if (!prev || prev.phase !== 'playing' || prev.questionLocked) {
          return prev;
        }
        hybridAudioPlayer.stop();
        tugStadiumSfx.setTtsActive(false);
        const res = submitTugAnswer(prev, optionValue, Date.now(), answeringTeam);
        if (!res.accepted) {
          return prev;
        }
        if (prev.config.turnMode === 'buzz') {
          tugStadiumSfx.playBuzzLock(answeringTeam ?? prev.activeTeam);
        }
        const hapticOptions = {
          reducedMotion: reducedMotionRef.current,
          muted: sfxMutedRef.current,
        };
        if (res.isCorrect) {
          gameSfx.playCorrect();
          gameSfx.playPullStep();
          tugStadiumSfx.playAnswerOutcome(true);
          tugStadiumSfx.playRopeStrain(
            Math.min(
              1,
              Math.abs(res.nextState.position) / res.nextState.config.targetSteps,
            ),
          );
          if (res.nextState.phase === 'finished') {
            tugStadiumSfx.playRefereeWhistle('victory');
            tugStadiumSfx.playCrowdCheer('victory');
            triggerTugHaptic('victory', hapticOptions);
          } else if (
            Math.abs(res.nextState.position) >=
            Math.max(1, res.nextState.config.targetSteps - 1)
          ) {
            tugStadiumSfx.playCrowdCheer('tension');
            triggerTugHaptic('match_point', hapticOptions);
          } else {
            triggerTugHaptic('pull', hapticOptions);
          }
        } else {
          gameSfx.playWrong();
          tugStadiumSfx.playAnswerOutcome(false);
          if (res.nextState.phase === 'finished') {
            tugStadiumSfx.playRefereeWhistle('victory');
            tugStadiumSfx.playCrowdCheer('victory');
            triggerTugHaptic('victory', hapticOptions);
          } else {
            triggerTugHaptic('stumble', hapticOptions);
          }
        }
        return res.nextState;
      });
    },
    [dismissTooltip],
  );

  const handleTeacherPickTeam = useCallback((side: TeamSide) => {
    gameSfx.playClick();
    setSpotlightPopoverOpen(false);
    setGameState((prev) => (prev ? selectTeacherTurnTeam(prev, side) : prev));
  }, []);

  const handleAdvanceFromExplanation = useCallback(() => {
    hybridAudioPlayer.stop();
    tugStadiumSfx.setTtsActive(false);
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
    tugStadiumSfx.setTtsActive(false);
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
    tugStadiumSfx.setTtsActive(false);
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
    tugStadiumSfx.setTtsActive(false);
    manualEndRef.current = true;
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
        manualEndRef.current = true;
        setCelebratingVictory(false);
        setVictoryPaused(false);
      }
      setGameState((prev) =>
        prev ? continueAfterPackExhausted(prev, choice, Date.now()) : prev,
      );
    },
    [clearAllTimers],
  );

  // Keyboard shortcuts: 1-6 / A-F (non-buzz), P / Space (Pause), Enter (Explanation Next), Esc (Close modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (licenseModalOpen) {
          e.preventDefault();
          setLicenseModalOpen(false);
          return;
        }
        if (confirmEndOpen) {
          e.preventDefault();
          setConfirmEndOpen(false);
          return;
        }
        if (spotlightPopoverOpen) {
          e.preventDefault();
          setSpotlightPopoverOpen(false);
          return;
        }
        if (quickGuideOpen) {
          e.preventDefault();
          setQuickGuideOpen(false);
          return;
        }
        if (mobileMoreOpen) {
          e.preventDefault();
          setMobileMoreOpen(false);
          return;
        }
        if (activeTooltip) {
          e.preventDefault();
          dismissTooltip();
          return;
        }
      }

      if (!gameState) return;

      if (
        gameState.phase === 'review_explanation' &&
        !celebratingVictory &&
        e.key === 'Enter'
      ) {
        e.preventDefault();
        handleAdvanceFromExplanation();
        return;
      }

      const canTogglePauseWithKey =
        gameState.phase !== 'finished' &&
        gameState.phase !== 'pack_exhausted' &&
        !confirmEndOpen;

      if (canTogglePauseWithKey && (e.key === 'p' || e.key === 'P' || e.key === ' ')) {
        // Avoid intercepting Space when activating a focused button natively
        if (e.key === ' ' && target?.tagName === 'BUTTON') {
          return;
        }
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (
        gameState.phase === 'playing' &&
        !gameState.questionLocked &&
        !celebratingVictory &&
        !confirmEndOpen &&
        gameState.config.turnMode !== 'buzz'
      ) {
        const currentQ = gameState.questions[gameState.currentQuestionIndex];
        if (!currentQ) return;

        let idx = -1;
        if (/^[1-6]$/.test(e.key)) {
          idx = Number(e.key) - 1;
        } else if (/^[a-fA-F]$/.test(e.key)) {
          idx = e.key.toUpperCase().charCodeAt(0) - 65;
        }

        if (idx >= 0 && idx < currentQ.options.length) {
          e.preventDefault();
          handleSelectAnswer(currentQ.options[idx].value);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    celebratingVictory,
    confirmEndOpen,
    spotlightPopoverOpen,
    mobileMoreOpen,
    quickGuideOpen,
    activeTooltip,
    dismissTooltip,
    licenseModalOpen,
    handleAdvanceFromExplanation,
    handleTogglePause,
    handleSelectAnswer,
  ]);

  // 1. LOBBY VIEW
  if (!gameState) {
    return (
      <div
        ref={stageRootRef}
        className="relative flex min-h-0 flex-1 flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]"
      >
        <TugOfWarPremiumLobby
          activePack={activePack}
          availablePacks={availablePacks}
          onSelectPack={onSelectPack}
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
          onSelectAtmosphere={handleSelectAtmosphere}
          onCycleAtmosphere={handleCycleAtmosphere}
          isLicensedOffline={isLicensedOffline}
          onStartGame={handleStartGame}
          onExitToHub={onExitToHub}
        />

        {licenseModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Informasi lisensi Tarik Tambang Premium"
            data-testid="tug-license-modal"
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#0F1B2D]/75 p-4"
          >
            <div className="w-full max-w-md rounded-3xl border-2 border-[#F59E0B] bg-white p-6 text-center shadow-xl">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFBEB] text-[#B45309]">
                <Lock className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="font-display mt-3 text-xl font-extrabold text-[#0F1B2D]">
                Fitur Khusus Paket Berbayar
              </h2>
              <p className="mt-2 text-sm text-[#3D4756]">
                Anda dapat melihat pratinjau lobi Tarik Tambang Premium kapan saja.
                Aktifkan paket langganan yang sesuai untuk memulai pertandingan di kelas.
              </p>
              <div className="mt-5 flex justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="tug-license-modal-close"
                  onClick={() => setLicenseModalOpen(false)}
                  className="sdp-pressable min-h-[48px] flex-1 touch-manipulation rounded-2xl bg-[#1D6FE8] px-5 text-sm font-extrabold text-white hover:bg-[#1658BE]"
                >
                  Tutup Pratinjau
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 2. CHAMPIONSHIP VICTORY PODIUM VIEW (Slot 7)
  if (gameState.phase === 'finished' && !celebratingVictory) {
    return (
      <TugOfWarPremiumPodium
        gameState={gameState}
        questions={gameState.questions}
        packTitle={activePack?.title ?? 'Paket Soal'}
        atmosphere={atmosphere}
        reducedMotion={reducedMotion}
        savedLocally={savedLocally}
        childTouchZone={childTouchZone}
        onPlayAgain={handleStartGame}
        onChangePack={onExitToHub}
        onBackToLobby={() => {
          clearAllTimers();
          hybridAudioPlayer.stop();
          tugStadiumSfx.setTtsActive(false);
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
    (gameState.timerRemainingMs ?? 0) < MAX_TIMER_MS &&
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

  const isNeutralBuzzTimeout =
    Boolean(gameState.lastOutcome?.isTimeout) && isBuzzMode;

  return (
    <div
      ref={stageRootRef}
      data-testid="tug-active-stage"
      data-game-id={TUG_PREMIUM_GAME_ID}
      className={`relative flex min-h-0 flex-1 flex-col gap-2 bg-[#F7F6F2] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] sm:gap-2.5 2xl:gap-3.5 phone-landscape:grid! phone-landscape:grid-cols-12! phone-landscape:gap-1.5! phone-landscape:overflow-hidden! ${
        isBuzzMode
          ? 'phone-landscape:grid-rows-[auto_auto_minmax(0,1fr)_auto]!'
          : 'phone-landscape:grid-rows-[auto_minmax(0,1fr)_auto]!'
      }`}
    >
      {/* Top HUD + Arena: Standard modes use TugOfWarArena; Buzz mode splits HUD above 3-column stage */}
      {isBuzzMode ? (
        <TugOfWarHudBar
          leftTeamName={gameState.config.leftTeamName}
          rightTeamName={gameState.config.rightTeamName}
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
        />
      ) : (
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
          compactField={false}
          celebrationBannerText={celebrationBannerText}
          atmosphere={atmosphere}
        />
      )}

      {/* Question Card (+ Answer Options in non-Buzz modes, or compact question banner + Buzz Arena below) */}
      <section
        data-testid="tug-question-area"
        className={`flex min-h-0 flex-col gap-1.5 overflow-y-auto rounded-2xl border-2 bg-white px-2.5 py-2 sm:gap-2 sm:overflow-visible sm:rounded-3xl sm:px-5 sm:py-3 2xl:gap-4 2xl:p-5 phone-landscape:min-h-0! phone-landscape:gap-1! phone-landscape:overflow-y-auto! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-1.5! ${
          isBuzzMode
            ? 'shrink-0 border-[#16A34A] phone-landscape:col-span-12! phone-landscape:max-h-[72px]!'
            : `flex-1 ${childTouchZone ? 'justify-end' : 'justify-between'} phone-landscape:h-full! phone-landscape:flex-none! phone-landscape:justify-between! phone-landscape:col-span-6! ${
                isAwaitingTeacherPick
                  ? 'border-[#93C5FD]'
                  : gameState.activeTeam === 'left'
                    ? 'border-[#FCA5A5]'
                    : 'border-[#93C5FD]'
              }`
        }`}
      >
        {currentQuestion && (
          <>
            <div className="flex shrink-0 flex-col justify-center gap-1 sm:min-h-0 sm:gap-1.5 phone-landscape:flex-none! phone-landscape:gap-0.5!">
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
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {gameState.lastOutcome.feedbackText}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-[#5F6A7B] sm:gap-2 sm:text-xs phone-landscape:text-[10px]!">
                  <span className="truncate tabular-nums">
                    Soal {gameState.currentQuestionIndex + 1}/
                    {gameState.questions.length} ·{' '}
                    {currentQuestion.tipe === 'boolean'
                      ? 'Benar / Salah'
                      : 'Pilihan Ganda'}
                  </span>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`hidden sm:inline phone-landscape:hidden! ${
                        isBuzzMode
                          ? 'text-[#16A34A]'
                          : isAwaitingTeacherPick
                            ? 'text-[#1D6FE8]'
                            : gameState.activeTeam === 'left'
                              ? 'text-[#E14B4B]'
                              : 'text-[#1D6FE8]'
                      }`}
                    >
                      {isBuzzMode
                        ? `Rebutan: ${gameState.config.leftTeamName} (#${gameState.activePlayerByTeam.left}) vs ${gameState.config.rightTeamName} (#${gameState.activePlayerByTeam.right})`
                        : isAwaitingTeacherPick
                          ? 'Menunggu guru memilih regu penjawab'
                          : `Giliran: ${activeTeamName} · Peserta #${activePlayerNumber}`}
                    </span>

                    {isCompactMobile && (
                      <div
                        className="flex shrink-0 items-center"
                        onClickCapture={() => {
                          if (!questionAudioMuted) {
                            tugStadiumSfx.notifyTtsActivity();
                          }
                        }}
                      >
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
                          muted={questionAudioMuted}
                          onToggleMute={() =>
                            setQuestionAudioMuted((prev) => {
                              const nextMuted = !prev;
                              if (nextMuted) {
                                tugStadiumSfx.setTtsActive(false);
                              }
                              return nextMuted;
                            })
                          }
                          ifpSize={false}
                          compact={true}
                          iconOnly={true}
                          companionModeActive={companionSpeakerActive}
                          onCompanionDispatch={onCompanionAudioDispatch}
                          label="Bacakan Soal"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3 phone-landscape:flex-row! phone-landscape:items-center! phone-landscape:gap-2!">
                <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 phone-landscape:gap-2!">
                  {hasVisual && (
                    <div className="shrink-0 phone-landscape:origin-left! phone-landscape:scale-[0.76]! phone-landscape:-mr-3!">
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
                    className={`font-display min-w-0 flex-1 font-extrabold leading-snug text-[#0F1B2D] phone-landscape:text-[13px]! phone-landscape:leading-snug! ${
                      isBuzzMode
                        ? 'text-[13px] sm:text-lg 2xl:text-2xl'
                        : 'text-[15px] sm:text-xl 2xl:text-3xl min-[1920px]:text-4xl'
                    }`}
                  >
                    <MathTextRenderer text={currentQuestion.pertanyaan} />
                  </div>
                </div>

                {!isCompactMobile && (
                  <div
                    className="flex shrink-0 items-center justify-end lg:self-center"
                    onClickCapture={() => {
                      if (!questionAudioMuted) {
                        tugStadiumSfx.notifyTtsActivity();
                      }
                    }}
                  >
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
                      muted={questionAudioMuted}
                      onToggleMute={() =>
                        setQuestionAudioMuted((prev) => {
                          const nextMuted = !prev;
                          if (nextMuted) {
                            tugStadiumSfx.setTtsActive(false);
                          }
                          return nextMuted;
                        })
                      }
                      ifpSize={!isBuzzMode}
                      compact={false}
                      companionModeActive={companionSpeakerActive}
                      onCompanionDispatch={onCompanionAudioDispatch}
                      label="Bacakan Soal"
                    />
                  </div>
                )}
              </div>
            </div>

            {!isBuzzMode &&
              (isAwaitingTeacherPick ? (
                <div
                  data-testid="tug-teacher-pick-zone"
                  className="flex shrink-0 flex-col gap-1.5 rounded-2xl border-2 border-[#BFDBFE] bg-[#F8FAFC] p-2 sm:gap-2.5 sm:p-4 phone-landscape:gap-1! phone-landscape:rounded-xl! phone-landscape:p-2!"
                >
                  <div className="flex items-center justify-center gap-1.5 text-center text-[11px] font-extrabold text-[#1E3A8A] sm:gap-2 sm:text-sm phone-landscape:text-[10px]!">
                    <Hand className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>
                      Pilih regu yang akan menjawab soal ini:
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:gap-3 phone-landscape:gap-1.5!">
                    <button
                      type="button"
                      data-testid="tug-pick-left-btn"
                      onClick={() => handleTeacherPickTeam('left')}
                      className="sdp-pressable flex min-h-[52px] touch-manipulation select-none items-center justify-center gap-2 rounded-2xl border-2 border-[#E14B4B] border-b-[4px] border-b-[#991B1B] bg-[#FEF2F2] px-2.5 text-left text-[#991B1B] hover:bg-[#FEE2E2] sm:min-h-[72px] sm:gap-3 sm:border-b-[5px] sm:px-5 phone-landscape:min-h-[46px]! phone-landscape:rounded-xl! phone-landscape:px-2!"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-[#FECACA] sm:h-11 sm:w-11 phone-landscape:h-7! phone-landscape:w-7!">
                        <PremiumLeftCrest className="h-6 w-6 sm:h-9 sm:w-9 phone-landscape:h-5! phone-landscape:w-5!" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-display text-xs font-extrabold sm:text-lg phone-landscape:text-[11px]!">
                          Pilih {gameState.config.leftTeamName}
                        </span>
                        <span className="block truncate text-[10px] font-bold text-[#B91C1C] tabular-nums sm:text-xs phone-landscape:text-[9px]!">
                          Peserta #{gameState.activePlayerByTeam.left}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="tug-pick-right-btn"
                      onClick={() => handleTeacherPickTeam('right')}
                      className="sdp-pressable flex min-h-[52px] touch-manipulation select-none items-center justify-center gap-2 rounded-2xl border-2 border-[#1D6FE8] border-b-[4px] border-b-[#1E3A8A] bg-[#EFF6FF] px-2.5 text-left text-[#1E3A8A] hover:bg-[#DBEAFE] sm:min-h-[72px] sm:gap-3 sm:border-b-[5px] sm:px-5 phone-landscape:min-h-[46px]! phone-landscape:rounded-xl! phone-landscape:px-2!"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-[#BFDBFE] sm:h-11 sm:w-11 phone-landscape:h-7! phone-landscape:w-7!">
                        <PremiumRightCrest className="h-6 w-6 sm:h-9 sm:w-9 phone-landscape:h-5! phone-landscape:w-5!" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-display text-xs font-extrabold sm:text-lg phone-landscape:text-[11px]!">
                          Pilih {gameState.config.rightTeamName}
                        </span>
                        <span className="block truncate text-[10px] font-bold text-[#1D6FE8] tabular-nums sm:text-xs phone-landscape:text-[9px]!">
                          Peserta #{gameState.activePlayerByTeam.right}
                        </span>
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  data-testid="tug-options-grid"
                  className="grid shrink-0 grid-cols-2 gap-2 sm:gap-3 2xl:gap-4 phone-landscape:gap-1.5!"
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
                        className={`flex w-full touch-manipulation select-none items-center gap-2 rounded-xl border-2 border-b-[4px] px-2.5 py-1.5 text-left transition-transform active:translate-y-[2px] active:border-b-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE8] sm:min-w-[64px] sm:gap-3.5 sm:rounded-2xl sm:border-b-[5px] sm:px-4 sm:py-2.5 sm:active:translate-y-[3px] phone-landscape:min-h-[46px]! phone-landscape:gap-2! phone-landscape:rounded-xl! phone-landscape:border-b-[3px]! phone-landscape:px-2.5! phone-landscape:py-1! ${
                          childTouchZone
                            ? 'min-h-[56px] sm:min-h-[72px] 2xl:min-h-[92px] min-[1920px]:min-h-[104px]'
                            : 'min-h-[52px] sm:min-h-[64px] 2xl:min-h-[80px] min-[1920px]:min-h-[92px]'
                        } ${
                          isCorrectHighlight
                            ? 'border-[#16A34A] border-b-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                            : isWrongSelected
                              ? 'border-[#F59E0B] border-b-[#92400E] bg-[#FEF3C7] text-[#78350F]'
                              : isLocked
                                ? 'cursor-not-allowed border-[#CBD5E1] border-b-[#94A3B8] bg-[#F8FAFC] text-[#64748B] opacity-75'
                                : palette.base
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold sm:h-11 sm:w-11 sm:rounded-xl sm:text-lg 2xl:h-12 2xl:w-12 2xl:text-xl phone-landscape:h-6! phone-landscape:w-6! phone-landscape:rounded-md! phone-landscape:text-[11px]! ${
                            isCorrectHighlight
                              ? 'bg-[#16A34A] text-white'
                              : isWrongSelected
                                ? 'bg-[#F59E0B] text-[#0F1B2D]'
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
              ))}
          </>
        )}
      </section>

      {/* MODE REBUTAN 3 KOLOM: Left Red Panel | Center Compact Arena (order-1 on portrait) | Right Blue Panel */}
      {isBuzzMode && currentQuestion && (
        <TugOfWarBuzzThreeColumnStage
          questionId={currentQuestion.id}
          options={currentQuestion.options}
          leftTeamName={gameState.config.leftTeamName}
          rightTeamName={gameState.config.rightTeamName}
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
          isLocked={isLocked}
          isFeedbackOrVictory={
            gameState.phase === 'feedback_lock' || celebratingVictory
          }
          lastOutcome={
            gameState.lastOutcome
              ? {
                  team: gameState.lastOutcome.team,
                  selectedValue: gameState.lastOutcome.selectedValue,
                  isCorrect: gameState.lastOutcome.isCorrect,
                }
              : null
          }
          celebrationBannerText={celebrationBannerText}
          atmosphere={atmosphere}
          onSelectAnswer={handleSelectAnswer}
        />
      )}

      {/* Bottom-Right Teacher Control Dock */}
      <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-2 px-1 phone-landscape:col-span-12! phone-landscape:px-0!">
        <p className="hidden text-xs font-semibold text-[#5F6A7B] xl:block phone-landscape:hidden!">
          Target: {gameState.config.targetSteps} langkah ·{' '}
          {TURN_MODE_LABELS[gameState.config.turnMode]} ·{' '}
          {gameState.config.teamSize}v{gameState.config.teamSize}
        </p>

        {spotlightPopoverOpen && (
          <div
            role="dialog"
            aria-label="Pengaturan sorotan peserta dan pembahasan"
            data-testid="tug-spotlight-popover"
            className="absolute right-1 bottom-16 z-20 w-full max-w-md rounded-2xl border-2 border-[#CBD5E1] bg-white p-4 shadow-xl phone-landscape:bottom-11! phone-landscape:max-h-[75dvh]! phone-landscape:overflow-y-auto! phone-landscape:p-3!"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
              <div>
                <p className="text-sm font-extrabold text-[#0F1B2D]">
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
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#B91C1C]">
                    <PremiumLeftCrest className="h-4 w-4" />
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
                            ? 'border-[#E14B4B] bg-[#E14B4B] text-white'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F1B2D] hover:border-[#FCA5A5]'
                        }`}
                      >
                        #{num}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#1D6FE8]">
                    <PremiumRightCrest className="h-4 w-4" />
                    <span>
                      {gameState.config.rightTeamName} (Aktif: #
                      {gameState.activePlayerByTeam.right})
                    </span>
                  </span>
                  <button
                    type="button"
                    data-testid="spotlight-right-skip"
                    onClick={() => handleSkipSpotlight('right')}
                    className="rounded-lg border border-[#93C5FD] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#1D6FE8] hover:bg-[#DBEAFE]"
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
                            ? 'border-[#1D6FE8] bg-[#1D6FE8] text-white'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F1B2D] hover:border-[#93C5FD]'
                        }`}
                      >
                        #{num}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[#E2E8F0] pt-2.5">
                <button
                  type="button"
                  data-testid="tug-explanation-toggle-btn"
                  aria-pressed={gameState.config.showExplanation}
                  onClick={handleToggleMidMatchExplanation}
                  className={`sdp-pressable flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3 text-xs font-extrabold ${
                    gameState.config.showExplanation
                      ? 'border-[#16A34A] bg-[#ECFDF5] text-[#15803D]'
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

        {isCompactMobile && mobileMoreOpen && (
          <div
            role="dialog"
            aria-label="Opsi lanjutan pertandingan"
            data-testid="tug-mobile-more-popover"
            className="absolute right-1 bottom-14 z-20 w-[min(19rem,calc(100%-0.5rem))] rounded-2xl border-2 border-[#CBD5E1] bg-white p-3 shadow-xl phone-landscape:bottom-11! phone-landscape:max-h-[75dvh]! phone-landscape:overflow-y-auto!"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
              <p className="text-xs font-extrabold text-[#0F1B2D]">
                Pengaturan Stadion &amp; Sesi
              </p>
              <button
                type="button"
                aria-label="Tutup pengaturan tambahan"
                onClick={() => setMobileMoreOpen(false)}
                className="sdp-pressable flex h-8 w-8 touch-manipulation items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#3D4756]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2.5 flex flex-col gap-2">
              <button
                type="button"
                data-testid="tug-atmosphere-btn"
                aria-label={`Ubah suasana stadion (saat ini ${STADIUM_ATMOSPHERE_PRESETS[atmosphere].label})`}
                onClick={handleCycleAtmosphere}
                className={`sdp-pressable flex min-h-[42px] w-full touch-manipulation items-center justify-between gap-2 rounded-xl border px-3 text-xs font-extrabold ${
                  atmosphere === 'malam'
                    ? 'border-[#1D6FE8] bg-[#0F1B2D] text-[#E0F2FE]'
                    : atmosphere === 'sore'
                      ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                      : 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0369A1]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {atmosphere === 'malam' ? (
                    <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : atmosphere === 'sore' ? (
                    <Sunset className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Suasana Stadion</span>
                </span>
                <span>{STADIUM_ATMOSPHERE_PRESETS[atmosphere].shortLabel}</span>
              </button>

              <button
                type="button"
                data-testid="tug-reduce-motion-btn"
                aria-pressed={reducedMotion}
                aria-label={reducedMotion ? 'Animasi Hemat Aktif' : 'Kurangi Animasi'}
                onClick={handleToggleReducedMotion}
                className={`sdp-pressable flex min-h-[42px] w-full touch-manipulation items-center justify-between gap-2 rounded-xl border px-3 text-xs font-extrabold ${
                  reducedMotion
                    ? 'border-[#1D6FE8] bg-[#EFF6FF] text-[#1D6FE8]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1B2D]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Mode Animasi</span>
                </span>
                <span>{reducedMotion ? 'Hemat' : 'Penuh'}</span>
              </button>

              {viewport.fullscreenSupported && (
                <button
                  type="button"
                  data-testid="tug-fullscreen-more-btn"
                  onClick={() => void handleToggleFullscreen()}
                  className="sdp-pressable flex min-h-[42px] w-full touch-manipulation items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-extrabold text-[#0F1B2D]"
                >
                  <span className="flex items-center gap-2">
                    {viewport.isFullscreen ? (
                      <Minimize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>Layar Penuh</span>
                  </span>
                  <span>{viewport.isFullscreen ? 'Keluar' : 'Aktifkan'}</span>
                </button>
              )}

              <div className="mt-0.5 border-t border-[#E2E8F0] pt-2">
                <button
                  type="button"
                  data-testid="tug-end-btn"
                  aria-label="Akhiri pertandingan"
                  onClick={() => {
                    setSpotlightPopoverOpen(false);
                    setMobileMoreOpen(false);
                    setConfirmEndOpen(true);
                  }}
                  className="sdp-pressable flex min-h-[42px] w-full touch-manipulation items-center justify-center gap-2 rounded-xl border-2 border-[#FCA5A5] bg-[#FEF2F2] px-3 text-xs font-extrabold text-[#B91C1C] hover:bg-[#FEE2E2]"
                >
                  <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Akhiri Pertandingan</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div
          data-testid="tug-teacher-controls"
          className="flex w-full items-center justify-between gap-1.5 rounded-2xl border border-[#CBD5E1] bg-white px-2 py-1 sm:ml-auto sm:w-auto sm:flex-wrap sm:justify-end sm:gap-2 sm:px-2.5 sm:py-1.5 phone-landscape:w-full! phone-landscape:flex-nowrap! phone-landscape:justify-between! phone-landscape:gap-1.5! phone-landscape:rounded-xl! phone-landscape:px-2! phone-landscape:py-1!"
        >
          <span className="hidden pr-0.5 text-[11px] font-extrabold text-[#5F6A7B] sm:inline phone-landscape:text-[10px]!">
            Kontrol Guru:
          </span>

          <button
            type="button"
            data-testid="tug-spotlight-menu-btn"
            aria-expanded={spotlightPopoverOpen}
            aria-label={`Sorotan peserta #${gameState.activePlayerByTeam.left} dan #${gameState.activePlayerByTeam.right}`}
            title="Sorotan Nomor Peserta & Pembahasan (tahan untuk info)"
            {...bindLongPress('arena_spotlight')}
            onClick={() => {
              setMobileMoreOpen(false);
              setSpotlightPopoverOpen((prev) => !prev);
            }}
            className={`sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold whitespace-nowrap sm:min-h-[48px] sm:gap-1.5 sm:px-3 sm:text-sm phone-landscape:min-h-[36px]! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:text-[11px]! ${
              spotlightPopoverOpen
                ? 'border-[#1D6FE8] bg-[#EFF6FF] text-[#1D6FE8]'
                : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1B2D] hover:bg-[#E8EEF5]'
            }`}
          >
            <Users className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            <span className="tabular-nums">
              <span className="hidden sm:inline phone-landscape:hidden!">Sorotan </span>#
              {gameState.activePlayerByTeam.left}/#
              {gameState.activePlayerByTeam.right}
            </span>
          </button>

          {gameState.config.timerSeconds > 0 && (
            <button
              type="button"
              data-testid="tug-extend-timer-btn"
              aria-label="Tambah waktu 10 detik"
              title="Tambah Waktu +10 detik (tahan untuk info)"
              disabled={!canExtendTimer}
              {...bindLongPress('arena_extend_timer')}
              onClick={handleExtendTimer}
              className="sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-0.5 rounded-xl border border-[#86EFAC] bg-[#ECFDF5] px-2.5 text-[11px] font-extrabold text-[#15803D] hover:bg-[#D1FAE5] disabled:opacity-50 whitespace-nowrap sm:min-h-[48px] sm:gap-1 sm:px-3 sm:text-sm phone-landscape:min-h-[36px]! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:text-[11px]!"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              <span>
                10<span className="hidden sm:inline phone-landscape:hidden!"> dtk</span>
                <span className="sm:hidden phone-landscape:inline!">s</span>
              </span>
            </button>
          )}

          {!isCompactMobile && (
            <>
              <button
                type="button"
                data-testid="tug-atmosphere-btn"
                aria-label={`Ubah suasana stadion (saat ini ${STADIUM_ATMOSPHERE_PRESETS[atmosphere].label})`}
                title={`Suasana Stadion: ${STADIUM_ATMOSPHERE_PRESETS[atmosphere].label}`}
                onClick={handleCycleAtmosphere}
                className={`sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-extrabold whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm ${
                  atmosphere === 'malam'
                    ? 'border-[#1D6FE8] bg-[#0F1B2D] text-[#E0F2FE]'
                    : atmosphere === 'sore'
                      ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                      : 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0369A1]'
                }`}
              >
                {atmosphere === 'malam' ? (
                  <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : atmosphere === 'sore' ? (
                  <Sunset className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {STADIUM_ATMOSPHERE_PRESETS[atmosphere].shortLabel}
                </span>
              </button>

              <button
                type="button"
                data-testid="tug-reduce-motion-btn"
                aria-pressed={reducedMotion}
                aria-label={reducedMotion ? 'Animasi Hemat Aktif' : 'Kurangi Animasi'}
                title={reducedMotion ? 'Animasi: Hemat' : 'Kurangi Animasi'}
                onClick={handleToggleReducedMotion}
                className={`sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-extrabold whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm ${
                  reducedMotion
                    ? 'border-[#1D6FE8] bg-[#EFF6FF] text-[#1D6FE8]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1B2D] hover:bg-[#E8EEF5]'
                }`}
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {reducedMotion ? 'Animasi: Hemat' : 'Animasi'}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="tug-pause-btn"
            aria-label={isPausedOverlayVisible ? 'Lanjutkan pertandingan' : 'Jeda pertandingan'}
            title={isPausedOverlayVisible ? 'Lanjutkan (P)' : 'Jeda (P) · tahan untuk info'}
            {...bindLongPress('arena_pause')}
            onClick={() => {
              setMobileMoreOpen(false);
              handleTogglePause();
            }}
            className="sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs font-extrabold text-[#0F1B2D] hover:bg-[#E8EEF5] whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm phone-landscape:min-h-[36px]! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:text-[11px]!"
          >
            {isPausedOverlayVisible ? (
              <>
                <Play className="h-4 w-4 shrink-0 text-[#16A34A] phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
                <span className="hidden sm:inline">Lanjutkan</span>
              </>
            ) : (
              <>
                <Pause className="h-4 w-4 shrink-0 text-[#1D6FE8] phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
                <span className="hidden sm:inline">Jeda</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="tug-skip-btn"
            aria-label={celebratingVictory ? 'Lihat Podium' : 'Lewati soal'}
            title={celebratingVictory ? 'Lihat Podium' : 'Lewati Soal (tahan untuk info)'}
            disabled={isPausedOverlayVisible || gameState.phase === 'pack_exhausted'}
            {...bindLongPress('arena_skip')}
            onClick={() => {
              setMobileMoreOpen(false);
              handleSkipOrNext();
            }}
            className="sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs font-extrabold text-[#0F1B2D] hover:bg-[#E8EEF5] disabled:opacity-50 whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm phone-landscape:min-h-[36px]! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:text-[11px]!"
          >
            <SkipForward className="h-4 w-4 shrink-0 text-[#16A34A] phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            <span className={celebratingVictory ? 'inline' : 'hidden sm:inline'}>
              {celebratingVictory ? 'Lihat Podium' : 'Lewati'}
            </span>
          </button>

          <button
            type="button"
            data-testid="tug-quick-guide-btn"
            aria-label="Panduan cepat permainan dan kontrol HP"
            title="Panduan Cepat (?)"
            onClick={() => {
              setSpotlightPopoverOpen(false);
              setMobileMoreOpen(false);
              dismissTooltip();
              setQuickGuideOpen(true);
            }}
            className="sdp-pressable inline-flex min-h-[40px] min-w-[40px] touch-manipulation items-center justify-center gap-1 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] px-2 text-xs font-extrabold text-[#1D6FE8] hover:bg-[#DBEAFE] whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm phone-landscape:min-h-[36px]! phone-landscape:min-w-[36px]! phone-landscape:rounded-lg! phone-landscape:px-2!"
          >
            <HelpCircle className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            <span className="hidden md:inline">Panduan</span>
          </button>

          {isCompactMobile && viewport.fullscreenSupported && (
            <button
              type="button"
              data-testid="tug-fullscreen-btn"
              aria-label={viewport.isFullscreen ? 'Keluar layar penuh' : 'Masuk layar penuh'}
              title={viewport.isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh (tahan untuk info)'}
              {...bindLongPress('arena_fullscreen')}
              onClick={() => void handleToggleFullscreen()}
              className={`sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-extrabold whitespace-nowrap phone-landscape:min-h-[36px]! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:text-[11px]! ${
                viewport.isFullscreen
                  ? 'border-[#1D6FE8] bg-[#EFF6FF] text-[#1D6FE8]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1B2D]'
              }`}
            >
              {viewport.isFullscreen ? (
                <Minimize2 className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              )}
              <span className="hidden phone-landscape:inline!">
                {viewport.isFullscreen ? 'Normal' : 'Penuh'}
              </span>
            </button>
          )}

          {isCompactMobile ? (
            <button
              type="button"
              data-testid="tug-mobile-more-btn"
              aria-expanded={mobileMoreOpen}
              aria-label="Pengaturan tambahan dan akhiri pertandingan"
              title="Opsi Stadion & Akhiri (tahan untuk info)"
              {...bindLongPress('arena_more')}
              onClick={() => {
                setSpotlightPopoverOpen(false);
                setMobileMoreOpen((prev) => !prev);
              }}
              className={`sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold whitespace-nowrap phone-landscape:min-h-[36px]! phone-landscape:rounded-lg! phone-landscape:px-2.5! phone-landscape:text-[11px]! ${
                mobileMoreOpen
                  ? 'border-[#1D6FE8] bg-[#EFF6FF] text-[#1D6FE8]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1B2D]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              <span>Opsi</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="tug-end-btn"
              aria-label="Akhiri pertandingan"
              title="Akhiri Pertandingan"
              onClick={() => {
                setSpotlightPopoverOpen(false);
                setConfirmEndOpen(true);
              }}
              className="sdp-pressable inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-2 text-xs font-extrabold text-[#B91C1C] hover:bg-[#FEE2E2] whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm"
            >
              <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Akhiri</span>
            </button>
          )}
        </div>
      </div>

      {/* OVERLAY 0: KaTeX Corrective Feedback & Explanation */}
      {isExplanationVisible && currentQuestion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pembahasan korektif soal"
          data-testid="tug-explanation-overlay"
          className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto rounded-3xl bg-[#0F1B2D]/78 p-4 phone-landscape:rounded-xl! phone-landscape:p-2!"
        >
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 border-[#86EFAC] bg-white p-5 shadow-xl sm:p-7 phone-landscape:max-w-3xl! phone-landscape:rounded-2xl! phone-landscape:p-3!">
            <div className="flex items-start gap-3.5 phone-landscape:items-center! phone-landscape:gap-2.5!">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFFBEB] text-[#B45309] phone-landscape:h-9! phone-landscape:w-9! phone-landscape:rounded-xl!">
                {gameState.lastOutcome?.isTimeout ? (
                  <Clock className="h-6 w-6 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
                ) : (
                  <BookOpen className="h-6 w-6 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-extrabold text-[#0F1B2D] sm:text-2xl phone-landscape:text-base! phone-landscape:leading-tight!">
                  {gameState.lastOutcome?.isTimeout
                    ? 'Waktu Habis — Mari Lihat Jawabannya'
                    : 'Belum Tepat — Mari Pelajari Bersama'}
                </h2>
                <p className="mt-1 text-xs font-semibold text-[#5F6A7B] sm:text-sm phone-landscape:mt-0.5! phone-landscape:text-[11px]! phone-landscape:leading-snug!">
                  {isNeutralBuzzTimeout
                    ? 'Pada Mode Rebutan, waktu habis tidak menggeser posisi tali. Simak kunci jawaban berikut sebelum melanjutkan.'
                    : 'Tali bergeser 1 langkah ke arah regu lawan. Simak kunci jawaban berikut sebelum melanjutkan.'}
                </p>
              </div>
            </div>

            <div
              className={`mt-4 flex flex-col gap-3 phone-landscape:mt-2! phone-landscape:gap-2! ${
                hasPembahasan ? 'phone-landscape:grid! phone-landscape:grid-cols-2!' : ''
              }`}
            >
              <div
                data-testid="tug-explanation-correct-answer"
                className="rounded-2xl border-2 border-[#86EFAC] bg-[#ECFDF5] p-4 phone-landscape:rounded-xl! phone-landscape:p-2.5!"
              >
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#065F46] phone-landscape:text-[10px]!">
                  Jawaban yang Benar
                </p>
                <div className="mt-1.5 flex items-center gap-3 phone-landscape:mt-1! phone-landscape:gap-2!">
                  {correctOptionMatch && (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] font-display text-base font-extrabold text-white phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg! phone-landscape:text-xs!">
                      {correctOptionMatch.letter}
                    </span>
                  )}
                  <div className="font-display min-w-0 flex-1 text-lg font-extrabold text-[#14532D] sm:text-xl phone-landscape:text-sm! phone-landscape:leading-snug!">
                    <MathTextRenderer text={correctDisplayLabel} />
                  </div>
                </div>
              </div>

              {hasPembahasan && (
                <div
                  data-testid="tug-explanation-body"
                  className="rounded-2xl border border-[#D2DAE4] bg-[#F8FAFC] p-4 phone-landscape:rounded-xl! phone-landscape:p-2.5!"
                >
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#3D4756] phone-landscape:text-[10px]!">
                    Pembahasan Singkat
                  </p>
                  <div className="mt-1.5 text-sm font-medium leading-relaxed text-[#0F1B2D] sm:text-base phone-landscape:mt-1! phone-landscape:text-xs! phone-landscape:leading-snug!">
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
                className="sdp-pressable inline-flex min-h-[54px] w-full touch-manipulation items-center justify-center gap-2.5 rounded-2xl bg-[#1D6FE8] px-6 text-base font-extrabold text-white hover:bg-[#1658BE] sm:min-h-[60px] sm:w-auto phone-landscape:min-h-[42px]! phone-landscape:rounded-xl! phone-landscape:px-5! phone-landscape:text-sm!"
              >
                <span>Lanjut ke Soal Berikutnya</span>
                <ArrowRight className="h-5 w-5 shrink-0 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY 1: Pause Overlay */}
      {isPausedOverlayVisible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Permainan dijeda"
          data-testid="tug-pause-overlay"
          className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto rounded-3xl bg-[#0F1B2D]/75 p-4 phone-landscape:rounded-xl! phone-landscape:p-2!"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[#D2DAE4] bg-white p-6 text-center shadow-lg sm:p-7 phone-landscape:rounded-2xl! phone-landscape:p-4!">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D6FE8] phone-landscape:h-10! phone-landscape:w-10! phone-landscape:rounded-xl!">
              <Pause className="h-8 w-8 phone-landscape:h-5! phone-landscape:w-5!" aria-hidden="true" />
            </div>
            <h2 className="font-display mt-4 text-2xl font-extrabold text-[#0F1B2D] phone-landscape:mt-2! phone-landscape:text-lg!">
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
                className="sdp-pressable inline-flex min-h-[54px] flex-1 touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-6 text-base font-extrabold text-white hover:bg-[#15803D] sm:min-h-[58px] phone-landscape:min-h-[42px]! phone-landscape:rounded-xl! phone-landscape:text-sm!"
              >
                <Play className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" />
                <span>Lanjutkan</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmEndOpen(true)}
                className="sdp-pressable inline-flex min-h-[54px] touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-[#FCA5A5] bg-[#FEF2F2] px-5 text-sm font-extrabold text-[#B91C1C] hover:bg-[#FEE2E2] sm:min-h-[58px] phone-landscape:min-h-[42px]! phone-landscape:rounded-xl!"
              >
                <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Akhiri</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY 2: Pack Exhausted (3 Teacher Options, NEVER silent repeat) */}
      {gameState.phase === 'pack_exhausted' && !celebratingVictory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Soal dalam paket telah habis"
          data-testid="tug-exhausted-overlay"
          className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto rounded-3xl bg-[#0F1B2D]/78 p-4 phone-landscape:items-start! phone-landscape:rounded-xl! phone-landscape:p-2!"
        >
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border-2 border-[#FDE68A] bg-white p-5 text-center shadow-lg sm:p-7 phone-landscape:rounded-2xl! phone-landscape:p-3.5!">
            <h2 className="font-display text-2xl font-extrabold text-[#0F1B2D] phone-landscape:text-lg!">
              Semua Soal di Paket Ini Sudah Ditampilkan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#3D4756] phone-landscape:mt-1! phone-landscape:text-xs!">
              Belum ada regu yang mencapai target {gameState.config.targetSteps}{' '}
              langkah (posisi tali saat ini:{' '}
              <strong className="tabular-nums text-[#0F1B2D]">
                {gameState.position > 0
                  ? `+${gameState.position}`
                  : gameState.position}
              </strong>
              ). Pilih langkah selanjutnya untuk kelas:
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2.5 phone-landscape:mt-2.5! phone-landscape:gap-1.5!">
              <button
                type="button"
                data-testid="exhausted-end-btn"
                onClick={() => handleExhaustedChoice('end_now')}
                className="sdp-pressable inline-flex min-h-[54px] touch-manipulation items-center justify-center gap-2.5 rounded-2xl bg-[#1D6FE8] px-5 text-base font-extrabold text-white hover:bg-[#1658BE] sm:min-h-[58px] phone-landscape:min-h-[42px]! phone-landscape:rounded-xl! phone-landscape:text-sm!"
              >
                <Flag className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Akhiri dengan Hasil Saat Ini</span>
              </button>

              <button
                type="button"
                data-testid="exhausted-repeat-btn"
                onClick={() => handleExhaustedChoice('repeat_order')}
                className="sdp-pressable inline-flex min-h-[52px] touch-manipulation items-center justify-center gap-2.5 rounded-2xl border-2 border-[#D2DAE4] bg-[#F8FAFC] px-5 text-sm font-extrabold text-[#0F1B2D] hover:bg-[#E8EEF5] sm:min-h-[56px] sm:text-base phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
              >
                <RefreshCw className="h-5 w-5 shrink-0 text-[#16A34A]" aria-hidden="true" />
                <span>Ulangi Paket (Urutan Sama)</span>
              </button>

              <button
                type="button"
                data-testid="exhausted-shuffle-btn"
                onClick={() => handleExhaustedChoice('shuffle_continue')}
                className="sdp-pressable inline-flex min-h-[52px] touch-manipulation items-center justify-center gap-2.5 rounded-2xl border-2 border-[#D2DAE4] bg-[#F8FAFC] px-5 text-sm font-extrabold text-[#0F1B2D] hover:bg-[#E8EEF5] sm:min-h-[56px] sm:text-base phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
              >
                <Shuffle className="h-5 w-5 shrink-0 text-[#1D6FE8]" aria-hidden="true" />
                <span>Lanjutkan dengan Pengacakan Ulang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY 3: Confirmation Modal before Ending Match Early */}
      {confirmEndOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi akhiri permainan"
          data-testid="tug-confirm-end-modal"
          className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto rounded-3xl bg-[#0F1B2D]/80 p-4 phone-landscape:rounded-xl! phone-landscape:p-2!"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-[#FCA5A5] bg-white p-6 text-center shadow-lg phone-landscape:rounded-2xl! phone-landscape:p-4!">
            <h2 className="font-display text-xl font-extrabold text-[#0F1B2D] phone-landscape:text-base!">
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
                className="sdp-pressable min-h-[54px] flex-1 touch-manipulation rounded-2xl border-2 border-[#D2DAE4] bg-[#F8FAFC] px-4 text-sm font-extrabold text-[#0F1B2D] hover:bg-[#E8EEF5] phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="tug-confirm-end-accept"
                onClick={handleConfirmEndNow}
                className="sdp-pressable min-h-[54px] flex-1 touch-manipulation rounded-2xl bg-[#E14B4B] px-4 text-sm font-extrabold text-white hover:bg-[#B91C1C] phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
              >
                Ya, Akhiri
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY 4: Adaptive Landscape-First Orientation Prompt (Phone Portrait Only, Dismissible) */}
      {viewport.orientationPrompt.visible && !confirmEndOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Saran posisi layar mendatar"
          data-testid="tug-orientation-prompt"
          className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-[#0F1B2D]/82 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#93C5FD] bg-white p-5 text-center shadow-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D6FE8]">
              <Smartphone
                className="h-7 w-7 -rotate-90"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2.5 text-[11px] font-extrabold tracking-wide text-[#1D6FE8] uppercase">
              {viewport.orientationPrompt.urgency === 'strong'
                ? 'Sangat Disarankan untuk Mode Rebutan'
                : 'Saran Kenyamanan Layar HP'}
            </p>
            <h2 className="font-display mt-1 text-lg font-extrabold leading-snug text-[#0F1B2D]">
              {viewport.orientationPrompt.headline}
            </h2>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#3D4756]">
              {viewport.orientationPrompt.description}
            </p>

            {orientationNote && (
              <p
                data-testid="tug-orientation-note"
                className="mt-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] font-semibold leading-snug text-[#92400E]"
              >
                {orientationNote}
              </p>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                data-testid="tug-orientation-fullscreen-btn"
                onClick={() => void handleRequestLandscapeFullscreen()}
                className="sdp-pressable inline-flex min-h-[48px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#1D6FE8] px-4 text-sm font-extrabold text-white hover:bg-[#1658BE]"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Putar &amp; Layar Penuh (Disarankan)</span>
              </button>

              <button
                type="button"
                data-testid="tug-orientation-portrait-btn"
                onClick={() => {
                  gameSfx.playClick();
                  setPortraitDismissed(true);
                }}
                className="sdp-pressable inline-flex min-h-[44px] w-full touch-manipulation items-center justify-center rounded-2xl border-2 border-[#D2DAE4] bg-[#F8FAFC] px-4 text-xs font-extrabold text-[#3D4756] hover:bg-[#E8EEF5]"
              >
                Tetap di Portrait
              </button>
            </div>
          </div>
        </div>
      )}
      <TugTouchTooltipBanner
        tooltip={activeTooltip}
        onDismiss={dismissTooltip}
      />

      <TugQuickGuideModal
        open={quickGuideOpen}
        onClose={() => setQuickGuideOpen(false)}
      />
    </div>
  );
};
