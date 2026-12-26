import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {LogOut, Play} from 'lucide-react';
import {
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  type GameStagePluginProps,
} from '../../sdk';
import {loadKtdAssets} from './assetLoader';
import {createKingdomDefenseAudio, type KingdomDefenseAudioEngine} from './audio';
import {BuildActionMenu} from './BuildActionMenu';
import {
  clientToVirtualPoint,
  computeCanvasViewport,
  type CanvasViewportTransform,
} from './canvasRenderer';
import {
  ACTION_RAPID_TAP_LOCK_MS,
  DEFAULT_WAVE_DIFFICULTY,
  extractKtdQuizQuestions,
  FALLBACK_QUIZ_QUESTIONS,
  KTD_PLUGIN_ID,
  QUIZ_MAX_CHAIN_QUESTIONS,
} from './constants';
import {DebugCalibrationToolbar} from './DebugCalibrationToolbar';
import {
  addPauseReason,
  applyQuizAnswerResult,
  buildTower,
  canOpenQuiz,
  castMeteorShower,
  computeKingdomDefenseScore,
  createInitialGameState,
  getTowerOnPad,
  markQuizSessionClosed,
  removePauseReason,
  restartMatch,
  returnToLobby,
  selectPad,
  sellTower,
  startNewMatch,
  startNextWave,
  toggleGameSpeed,
  toggleManualPause,
  upgradeTower,
  type EngineAudioCue,
} from './engine';
import {FloatingControls} from './FloatingControls';
import {HudOverlay} from './HudOverlay';
import {LandscapeGuard} from './LandscapeGuard';
import {LobbyScreen} from './LobbyScreen';
import {
  computeAdaptivePadHitPadding,
  DEFAULT_MAP_ID,
  findPadAtPoint,
  getMapTheme,
  SHARED_BUILD_PADS,
  SHARED_CASTLE_ANCHOR,
  SHARED_S_CURVE_WAYPOINTS,
} from './maps';
import {QuizModal} from './QuizModal';
import type {
  DebugCalibrationMode,
  DebugCalibrationState,
  KingdomDefenseGameState,
  KtdAssetLoadProgress,
  KtdLoadedAssets,
  MapId,
  QuizFeedbackState,
  QuizQuestionItem,
  TowerTypeId,
  WaveDifficultyId,
} from './types';
import {
  FloatingKtdTouchToast,
  KTD_TOUCH_TOAST_DURATION_MS,
  KtdQuickGuideModal,
} from './TouchTooltip';
import {isDebugMapModeEnabled, useGameLoop} from './useGameLoop';
import {VictoryDefeatModal} from './VictoryDefeatModal';
import {
  exitKtdLandscapeFullscreenSafely,
  shouldActivateKtdLandscapeGuard,
  shouldAutoRequestKtdLandscapeOnStart,
  tryEnterKtdLandscapeFullscreen,
  useKtdViewport,
} from './viewportOrientation';

function readViewportTransform(): CanvasViewportTransform {
  if (typeof window === 'undefined') {
    return computeCanvasViewport(1280, 720, 1);
  }
  return computeCanvasViewport(
    window.innerWidth,
    window.innerHeight,
    window.devicePixelRatio || 1,
  );
}

function shuffleQuestions(
  items: readonly QuizQuestionItem[],
): QuizQuestionItem[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Main stage component for "Benteng Penjaga!" (`kingdom_tower_defense`).
 * Enforces Landscape 16:9 viewport (`100dvw x 100dvh`), Pointer Events with `touch-action: none`,
 * Web Audio first-gesture unlock, multi-reason auto-pause, anti-rapid-tap 300ms lock,
 * KaTeX quiz integration, and hidden `?debugMap=1` calibration tools.
 */
export const KingdomDefenseGame: React.FC<GameStagePluginProps> = ({
  activePack,
  isOnline,
  teacherProfile,
  onDataMutated,
  companionSpeakerActive,
  onCompanionAudioDispatch,
  availablePacks,
  onSelectPack,
  onExitToHub,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedMapId, setSelectedMapId] = useState<MapId>(DEFAULT_MAP_ID);
  const [selectedDifficulty, setSelectedDifficulty] = useState<WaveDifficultyId>(
    DEFAULT_WAVE_DIFFICULTY,
  );

  const initialGameState = useMemo(
    () =>
      createInitialGameState({
        mapId: DEFAULT_MAP_ID,
        difficulty: DEFAULT_WAVE_DIFFICULTY,
      }),
    [],
  );

  const stateRef = useRef<KingdomDefenseGameState>(initialGameState);
  const [uiState, setUiState] = useState<KingdomDefenseGameState>(initialGameState);

  const assetsRef = useRef<KtdLoadedAssets | null>(null);
  const [loadProgress, setLoadProgress] = useState<KtdAssetLoadProgress>({
    loaded: 0,
    total: 19,
    percent: 0,
    ready: false,
    failedKeys: [],
  });

  const viewportRef = useRef<CanvasViewportTransform>(readViewportTransform());
  const [viewport, setViewport] = useState<CanvasViewportTransform>(() =>
    readViewportTransform(),
  );
  const hoveredPadIdRef = useRef<string | null>(null);
  const previewTowerTypeRef = useRef<TowerTypeId | null>(null);

  const isPlayingArena = uiState.phase === 'prep' || uiState.phase === 'wave';
  const {
    metrics: viewportMetrics,
    isPortraitGuardActive,
    isMobileLandscape,
    isMobilePortrait,
    isFullscreen,
  } = useKtdViewport(isPlayingArena);
  const [fullscreenNote, setFullscreenNote] = useState<string | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState<boolean>(false);
  const [quickGuideOpen, setQuickGuideOpen] = useState<boolean>(false);
  const [touchToastMessage, setTouchToastMessage] = useState<string | null>(null);
  const touchToastTimerRef = useRef<number | null>(null);
  const managedFullscreenRef = useRef<boolean>(false);

  // Audio synthesizer lifecycle (disposed cleanly on unmount)
  const audioRef = useRef<KingdomDefenseAudioEngine | null>(null);
  if (!audioRef.current) {
    audioRef.current = createKingdomDefenseAudio();
  }
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Anti-rapid-tap 300ms lock
  const [actionLocked, setActionLocked] = useState<boolean>(false);
  const rapidTapTimerRef = useRef<number | null>(null);

  // Question bank & Quiz modal state
  const [quizPool, setQuizPool] = useState<readonly QuizQuestionItem[]>(
    FALLBACK_QUIZ_QUESTIONS,
  );
  const [usingFallbackQuestions, setUsingFallbackQuestions] = useState<boolean>(true);
  const deckRef = useRef<QuizQuestionItem[]>(shuffleQuestions(FALLBACK_QUIZ_QUESTIONS));
  const deckCursorRef = useRef<number>(0);

  const [quizOpen, setQuizOpen] = useState<boolean>(false);
  const [currentQuestion, setCurrentQuestion] = useState<QuizQuestionItem | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<QuizFeedbackState | null>(null);
  const [quizAnsweredInSession, setQuizAnsweredInSession] = useState<number>(0);

  // Hidden ?debugMap=1 calibration state
  const debugEnabled = useMemo(() => isDebugMapModeEnabled(), []);
  const [debugState, setDebugState] = useState<DebugCalibrationState>(() => ({
    enabled: debugEnabled,
    mode: 'waypoints',
    waypoints: SHARED_S_CURVE_WAYPOINTS.map((p) => ({...p})),
    pads: SHARED_BUILD_PADS.map((p) => ({x: p.x, y: p.y})),
    castle: {x: SHARED_CASTLE_ANCHOR.x, y: SHARED_CASTLE_ANCHOR.y},
    hoverPoint: null,
  }));
  const debugStateRef = useRef<DebugCalibrationState | null>(
    debugEnabled ? debugState : null,
  );
  debugStateRef.current = debugEnabled ? debugState : null;

  // Score persistence guard (save once per completed match)
  const savedScoreForStartMsRef = useRef<number | null>(null);

  const commitState = useCallback((next: KingdomDefenseGameState) => {
    stateRef.current = next;
    setUiState(next);
  }, []);

  const triggerRapidTapLock = useCallback(() => {
    setActionLocked(true);
    if (rapidTapTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(rapidTapTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      rapidTapTimerRef.current = window.setTimeout(() => {
        setActionLocked(false);
        rapidTapTimerRef.current = null;
      }, ACTION_RAPID_TAP_LOCK_MS);
    }
  }, []);

  const dismissTouchToast = useCallback(() => {
    if (touchToastTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(touchToastTimerRef.current);
      touchToastTimerRef.current = null;
    }
    setTouchToastMessage(null);
  }, []);

  const showTouchToast = useCallback((message: string) => {
    setTouchToastMessage(message);
    if (touchToastTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(touchToastTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      touchToastTimerRef.current = window.setTimeout(() => {
        setTouchToastMessage(null);
        touchToastTimerRef.current = null;
      }, KTD_TOUCH_TOAST_DURATION_MS);
    }
  }, []);

  const handleAudioCues = useCallback((cues: readonly EngineAudioCue[]) => {
    audioRef.current?.playMany(cues);
  }, []);

  const unlockAudioOnGesture = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

  // Preload all 19 local .webp assets on mount
  useEffect(() => {
    let mounted = true;
    void loadKtdAssets((progress) => {
      if (mounted) setLoadProgress(progress);
    }).then((loaded) => {
      if (mounted) {
        assetsRef.current = loaded;
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Load questions from active SapaDidik Play pack (with guaranteed 16-question offline fallback)
  useEffect(() => {
    let cancelled = false;

    const loadPackQuestions = async () => {
      if (!activePack) {
        if (!cancelled) {
          setQuizPool(FALLBACK_QUIZ_QUESTIONS);
          setUsingFallbackQuestions(true);
          deckRef.current = shuffleQuestions(FALLBACK_QUIZ_QUESTIONS);
          deckCursorRef.current = 0;
        }
        return;
      }

      try {
        const records = await getQuestionItemsByPack(activePack.id);
        const extracted = extractKtdQuizQuestions(
          records,
          activePack.subject || 'Pengetahuan Umum',
        );
        if (!cancelled) {
          const isFallback = extracted.every((item) => item.isFallback);
          setQuizPool(extracted);
          setUsingFallbackQuestions(isFallback);
          deckRef.current = shuffleQuestions(extracted);
          deckCursorRef.current = 0;
        }
      } catch {
        if (!cancelled) {
          setQuizPool(FALLBACK_QUIZ_QUESTIONS);
          setUsingFallbackQuestions(true);
          deckRef.current = shuffleQuestions(FALLBACK_QUIZ_QUESTIONS);
          deckCursorRef.current = 0;
        }
      }
    };

    void loadPackQuestions();
    return () => {
      cancelled = true;
    };
  }, [activePack]);

  // Responsive canvas viewport transform resize
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateViewportMetrics = () => {
      const nextViewport = computeCanvasViewport(
        window.innerWidth,
        window.innerHeight,
        window.devicePixelRatio || 1,
      );
      viewportRef.current = nextViewport;
      setViewport(nextViewport);
    };

    updateViewportMetrics();
    window.addEventListener('resize', updateViewportMetrics);
    window.addEventListener('orientationchange', updateViewportMetrics);

    return () => {
      window.removeEventListener('resize', updateViewportMetrics);
      window.removeEventListener('orientationchange', updateViewportMetrics);
    };
  }, []);

  // Sync engine 'portrait' pause reason strictly with active battle LandscapeGuard
  useEffect(() => {
    if (!isPortraitGuardActive) {
      setFullscreenNote(null);
    }
    const current = stateRef.current;
    const updated = isPortraitGuardActive
      ? addPauseReason(current, 'portrait')
      : removePauseReason(current, 'portrait');
    if (updated !== current) {
      stateRef.current = updated;
      setUiState(updated);
    }
  }, [isPortraitGuardActive]);

  // Dispose Web Audio, timers, and orientation/fullscreen lock on unmount (zero memory leaks)
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (rapidTapTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(rapidTapTimerRef.current);
      }
      if (touchToastTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(touchToastTimerRef.current);
      }
      hybridAudioPlayer.stop();
      audio?.dispose();
      const shouldExitFs = managedFullscreenRef.current;
      managedFullscreenRef.current = false;
      void exitKtdLandscapeFullscreenSafely(shouldExitFs);
    };
  }, []);

  // Persist offline classroom session score when a match reaches Victory or Defeat
  useEffect(() => {
    if (uiState.phase !== 'victory' && uiState.phase !== 'defeat') return;
    if (savedScoreForStartMsRef.current === uiState.startedAtMs) return;
    savedScoreForStartMsRef.current = uiState.startedAtMs;

    const durationSec = Math.max(
      1,
      Math.round(((uiState.completedAtMs ?? Date.now()) - uiState.startedAtMs) / 1000),
    );
    const finalScore = computeKingdomDefenseScore(uiState);

    void saveSessionScore({
      id: `ktd-${uiState.startedAtMs}-${Math.random().toString(36).slice(2, 7)}`,
      game_id: KTD_PLUGIN_ID,
      package_id: activePack?.id ?? 'ktd-fallback-pack',
      grade: activePack?.kelas ?? teacherProfile.activeClassName ?? 'Umum',
      phase: activePack?.phase ?? 'C',
      subject: activePack?.subject ?? 'Pengetahuan Umum',
      team_names: ['Penjaga Benteng', `Peta ${getMapTheme(uiState.mapId).name}`],
      team_size: 1,
      target_steps: uiState.totalWaves,
      turn_mode: uiState.difficulty,
      correct_count: uiState.quizCorrectCount,
      incorrect_count: uiState.quizWrongCount,
      timeout_count: 0,
      final_position: finalScore,
      winner: uiState.phase === 'victory' ? 'left' : 'right',
      duration: durationSec,
      completed_at: uiState.completedAtMs ?? Date.now(),
      synced: false,
    })
      .then(() => onDataMutated())
      .catch(() => {
        // Offline storage errors must never disrupt victory/defeat flow
      });
  }, [activePack, onDataMutated, teacherProfile.activeClassName, uiState]);

  const handleTabHiddenChange = useCallback((hidden: boolean) => {
    const current = stateRef.current;
    const next = hidden
      ? addPauseReason(current, 'hidden')
      : removePauseReason(current, 'hidden');
    if (next !== current) {
      stateRef.current = next;
      setUiState(next);
    }
  }, []);

  // Main 60fps Game Loop + Canvas Renderer
  useGameLoop({
    canvasRef,
    stateRef,
    assetsRef,
    viewportRef,
    hoveredPadIdRef,
    previewTowerTypeRef,
    debugStateRef,
    onUiSnapshot: setUiState,
    onAudioCues: handleAudioCues,
    onTabHiddenChange: handleTabHiddenChange,
    active: true,
  });

  const handlePreviewTowerChange = useCallback((towerType: TowerTypeId | null) => {
    previewTowerTypeRef.current = towerType;
  }, []);

  const handleRequestLandscape = useCallback(() => {
    unlockAudioOnGesture();
    void tryEnterKtdLandscapeFullscreen(containerRef.current).then((result) => {
      if (result.enteredFullscreen) {
        managedFullscreenRef.current = true;
      }
      setFullscreenNote(result.note);
    });
  }, [unlockAudioOnGesture]);

  const releaseManagedLandscape = useCallback((exitFullscreen: boolean) => {
    const shouldExitFs = exitFullscreen && managedFullscreenRef.current;
    if (shouldExitFs) {
      managedFullscreenRef.current = false;
    }
    setFullscreenNote(null);
    void exitKtdLandscapeFullscreenSafely(shouldExitFs);
  }, []);

  // Safe Fullscreen + Orientation toggle (handles iOS Safari gracefully without unhandled Promise rejection)
  const handleToggleFullscreen = useCallback(() => {
    unlockAudioOnGesture();
    if (isFullscreen) {
      managedFullscreenRef.current = false;
      setFullscreenNote(null);
      void exitKtdLandscapeFullscreenSafely(true);
      return;
    }
    handleRequestLandscape();
  }, [handleRequestLandscape, isFullscreen, unlockAudioOnGesture]);

  const handleToggleMute = useCallback(() => {
    unlockAudioOnGesture();
    const nextMuted = audioRef.current?.toggleMuted() ?? !isMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      hybridAudioPlayer.stop();
    }
  }, [isMuted, unlockAudioOnGesture]);

  const handleSelectMap = useCallback(
    (mapId: MapId) => {
      unlockAudioOnGesture();
      audioRef.current?.play('ui_click');
      setSelectedMapId(mapId);
      if (stateRef.current.phase === 'lobby') {
        commitState({...stateRef.current, mapId});
      }
    },
    [commitState, unlockAudioOnGesture],
  );

  const handleSelectDifficulty = useCallback(
    (difficulty: WaveDifficultyId) => {
      unlockAudioOnGesture();
      audioRef.current?.play('ui_click');
      setSelectedDifficulty(difficulty);
    },
    [unlockAudioOnGesture],
  );

  const handleStartGame = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('wave_start');
    if (shouldAutoRequestKtdLandscapeOnStart(viewportMetrics)) {
      handleRequestLandscape();
    }
    let next = startNewMatch(selectedMapId, selectedDifficulty, Date.now());
    if (shouldActivateKtdLandscapeGuard(viewportMetrics, true)) {
      next = addPauseReason(next, 'portrait');
    }
    savedScoreForStartMsRef.current = null;
    dismissTouchToast();
    setQuickGuideOpen(false);
    setExitConfirmOpen(false);
    setQuizOpen(false);
    setQuizFeedback(null);
    commitState(next);
  }, [
    commitState,
    dismissTouchToast,
    handleRequestLandscape,
    selectedDifficulty,
    selectedMapId,
    unlockAudioOnGesture,
    viewportMetrics,
  ]);

  const handlePlayAgain = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('wave_start');
    if (shouldAutoRequestKtdLandscapeOnStart(viewportMetrics)) {
      handleRequestLandscape();
    }
    let next = restartMatch(stateRef.current, Date.now());
    if (shouldActivateKtdLandscapeGuard(viewportMetrics, true)) {
      next = addPauseReason(next, 'portrait');
    }
    savedScoreForStartMsRef.current = null;
    dismissTouchToast();
    setQuickGuideOpen(false);
    setExitConfirmOpen(false);
    setQuizOpen(false);
    setQuizFeedback(null);
    commitState(next);
  }, [
    commitState,
    dismissTouchToast,
    handleRequestLandscape,
    unlockAudioOnGesture,
    viewportMetrics,
  ]);

  const handleReturnLobby = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('ui_click');
    hybridAudioPlayer.stop();
    dismissTouchToast();
    setQuickGuideOpen(false);
    setExitConfirmOpen(false);
    setQuizOpen(false);
    setQuizFeedback(null);
    releaseManagedLandscape(false);
    commitState(returnToLobby(stateRef.current, Date.now()));
  }, [commitState, dismissTouchToast, releaseManagedLandscape, unlockAudioOnGesture]);

  const handleRequestExitMatch = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('ui_click');
    dismissTouchToast();
    setQuickGuideOpen(false);
    setExitConfirmOpen(true);
    commitState(addPauseReason({...stateRef.current, selectedPadId: null}, 'dialog'));
  }, [commitState, dismissTouchToast, unlockAudioOnGesture]);

  const handleCancelExitMatch = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('ui_click');
    setExitConfirmOpen(false);
    commitState(removePauseReason(stateRef.current, 'dialog'));
  }, [commitState, unlockAudioOnGesture]);

  const handleOpenGuide = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('ui_click');
    dismissTouchToast();
    setExitConfirmOpen(false);
    setQuickGuideOpen(true);
    commitState(addPauseReason({...stateRef.current, selectedPadId: null}, 'dialog'));
  }, [commitState, dismissTouchToast, unlockAudioOnGesture]);

  const handleCloseGuide = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('ui_click');
    setQuickGuideOpen(false);
    commitState(removePauseReason(stateRef.current, 'dialog'));
  }, [commitState, unlockAudioOnGesture]);

  const handleExitToHubSafe = useCallback(() => {
    hybridAudioPlayer.stop();
    dismissTouchToast();
    releaseManagedLandscape(true);
    onExitToHub?.();
  }, [dismissTouchToast, onExitToHub, releaseManagedLandscape]);

  const drawNextQuestion = useCallback((): QuizQuestionItem => {
    if (deckRef.current.length === 0) {
      deckRef.current = shuffleQuestions(
        quizPool.length > 0 ? quizPool : FALLBACK_QUIZ_QUESTIONS,
      );
      deckCursorRef.current = 0;
    }
    if (deckCursorRef.current >= deckRef.current.length) {
      deckRef.current = shuffleQuestions(
        quizPool.length > 0 ? quizPool : FALLBACK_QUIZ_QUESTIONS,
      );
      deckCursorRef.current = 0;
    }
    const q = deckRef.current[deckCursorRef.current];
    deckCursorRef.current += 1;
    return q;
  }, [quizPool]);

  const handleOpenQuiz = useCallback(() => {
    if (actionLocked) return;
    unlockAudioOnGesture();
    const cur = stateRef.current;
    if (!canOpenQuiz(cur)) return;

    triggerRapidTapLock();
    dismissTouchToast();
    audioRef.current?.play('ui_click');
    commitState(addPauseReason({...cur, selectedPadId: null}, 'quiz'));
    setCurrentQuestion(drawNextQuestion());
    setQuizFeedback(null);
    setQuizAnsweredInSession(0);
    setQuizOpen(true);
  }, [
    actionLocked,
    commitState,
    dismissTouchToast,
    drawNextQuestion,
    triggerRapidTapLock,
    unlockAudioOnGesture,
  ]);

  const handleSelectQuizOption = useCallback(
    (optionIndex: number) => {
      if (!currentQuestion || quizFeedback !== null) return;
      unlockAudioOnGesture();
      const isCorrect = optionIndex === currentQuestion.correctIndex;
      const result = applyQuizAnswerResult(stateRef.current, optionIndex, isCorrect);
      commitState(result.state);
      handleAudioCues(result.cues);
      setQuizFeedback(result.feedback);
      setQuizAnsweredInSession((prev) => prev + 1);
    },
    [commitState, currentQuestion, handleAudioCues, quizFeedback, unlockAudioOnGesture],
  );

  const handleNextQuizQuestion = useCallback(() => {
    unlockAudioOnGesture();
    hybridAudioPlayer.stop();
    audioRef.current?.play('ui_click');
    setCurrentQuestion(drawNextQuestion());
    setQuizFeedback(null);
  }, [drawNextQuestion, unlockAudioOnGesture]);

  const handleCloseQuiz = useCallback(() => {
    unlockAudioOnGesture();
    hybridAudioPlayer.stop();
    audioRef.current?.play('ui_click');
    setQuizOpen(false);
    setQuizFeedback(null);
    commitState(markQuizSessionClosed(stateRef.current));
  }, [commitState, unlockAudioOnGesture]);

  const handleBuildTower = useCallback(
    (padId: string, towerType: TowerTypeId) => {
      if (actionLocked) return;
      unlockAudioOnGesture();
      const result = buildTower(stateRef.current, padId, towerType);
      if (!result.ok) return;
      triggerRapidTapLock();
      commitState(result.state);
      handleAudioCues(result.cues);
    },
    [actionLocked, commitState, handleAudioCues, triggerRapidTapLock, unlockAudioOnGesture],
  );

  const handleUpgradeTower = useCallback(
    (padId: string) => {
      if (actionLocked) return;
      unlockAudioOnGesture();
      const result = upgradeTower(stateRef.current, padId);
      if (!result.ok) return;
      triggerRapidTapLock();
      commitState(result.state);
      handleAudioCues(result.cues);
    },
    [actionLocked, commitState, handleAudioCues, triggerRapidTapLock, unlockAudioOnGesture],
  );

  const handleSellTower = useCallback(
    (padId: string) => {
      if (actionLocked) return;
      unlockAudioOnGesture();
      const result = sellTower(stateRef.current, padId);
      if (!result.ok) return;
      triggerRapidTapLock();
      commitState(result.state);
      handleAudioCues(result.cues);
    },
    [actionLocked, commitState, handleAudioCues, triggerRapidTapLock, unlockAudioOnGesture],
  );

  const handleStartNextWave = useCallback(() => {
    if (actionLocked) return;
    unlockAudioOnGesture();
    const result = startNextWave(stateRef.current);
    if (!result.ok) return;
    triggerRapidTapLock();
    commitState(result.state);
    handleAudioCues(result.cues);
  }, [actionLocked, commitState, handleAudioCues, triggerRapidTapLock, unlockAudioOnGesture]);

  const handleCastMeteor = useCallback(() => {
    if (actionLocked) return;
    unlockAudioOnGesture();
    const result = castMeteorShower(stateRef.current);
    if (!result.ok) return;
    triggerRapidTapLock();
    commitState(result.state);
    handleAudioCues(result.cues);
  }, [actionLocked, commitState, handleAudioCues, triggerRapidTapLock, unlockAudioOnGesture]);

  const handleToggleSpeed = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('ui_click');
    commitState(toggleGameSpeed(stateRef.current));
  }, [commitState, unlockAudioOnGesture]);

  const handleTogglePause = useCallback(() => {
    unlockAudioOnGesture();
    audioRef.current?.play('ui_click');
    commitState(toggleManualPause(stateRef.current));
  }, [commitState, unlockAudioOnGesture]);

  // Unified Pointer Events on Canvas (mobile touch, mouse & IFP multi-touch safe)
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      unlockAudioOnGesture();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const pt = clientToVirtualPoint(
        e.clientX,
        e.clientY,
        rect,
        viewportRef.current,
        false,
      );
      if (!pt) {
        if (stateRef.current.selectedPadId !== null) {
          commitState(selectPad(stateRef.current, null));
        }
        return;
      }

      // Hidden ?debugMap=1 calibration click capture
      if (debugEnabled) {
        setDebugState((prev) => {
          const rounded = {x: Math.round(pt.x), y: Math.round(pt.y)};
          if (prev.mode === 'waypoints') {
            return {...prev, waypoints: [...prev.waypoints, rounded]};
          }
          if (prev.mode === 'pads') {
            if (prev.pads.length >= 9) return prev;
            return {...prev, pads: [...prev.pads, rounded]};
          }
          return {...prev, castle: rounded};
        });
        return;
      }

      const current = stateRef.current;
      if (current.phase !== 'prep' && current.phase !== 'wave') return;

      const theme = getMapTheme(current.mapId);
      const hitPadding = computeAdaptivePadHitPadding(
        viewportRef.current.scale,
        e.pointerType === 'touch' || viewportMetrics.isCoarsePointer,
      );
      const tappedPad = findPadAtPoint(pt.x, pt.y, theme.pads, hitPadding);
      if (tappedPad) {
        audioRef.current?.play('ui_click');
        const nextPadId = current.selectedPadId === tappedPad.id ? null : tappedPad.id;
        commitState(selectPad(current, nextPadId));
      } else if (current.selectedPadId !== null) {
        commitState(selectPad(current, null));
      }
    },
    [commitState, debugEnabled, unlockAudioOnGesture, viewportMetrics.isCoarsePointer],
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const pt = clientToVirtualPoint(
        e.clientX,
        e.clientY,
        rect,
        viewportRef.current,
        false,
      );

      if (debugEnabled) {
        setDebugState((prev) => ({
          ...prev,
          hoverPoint: pt ? {x: Math.round(pt.x), y: Math.round(pt.y)} : null,
        }));
      }

      if (!pt) {
        hoveredPadIdRef.current = null;
        return;
      }

      const theme = getMapTheme(stateRef.current.mapId);
      const hovered = findPadAtPoint(pt.x, pt.y, theme.pads, 12);
      hoveredPadIdRef.current = hovered?.id ?? null;
    },
    [debugEnabled],
  );

  const handleCanvasPointerUp = useCallback(() => {
    // Reserved for pointer release symmetry (prevents stuck hover on touch devices)
    if (typeof window !== 'undefined' && 'ontouchstart' in window) {
      hoveredPadIdRef.current = null;
    }
  }, []);

  // Debug toolbar handlers (?debugMap=1 only)
  const handleDebugModeChange = useCallback((mode: DebugCalibrationMode) => {
    setDebugState((prev) => ({...prev, mode}));
  }, []);

  const handleDebugUndo = useCallback(() => {
    setDebugState((prev) => {
      if (prev.mode === 'waypoints') {
        return {...prev, waypoints: prev.waypoints.slice(0, -1)};
      }
      if (prev.mode === 'pads') {
        return {...prev, pads: prev.pads.slice(0, -1)};
      }
      return {
        ...prev,
        castle: {x: SHARED_CASTLE_ANCHOR.x, y: SHARED_CASTLE_ANCHOR.y},
      };
    });
  }, []);

  const handleDebugClearMode = useCallback(() => {
    setDebugState((prev) => {
      if (prev.mode === 'waypoints') return {...prev, waypoints: []};
      if (prev.mode === 'pads') return {...prev, pads: []};
      return {
        ...prev,
        castle: {x: SHARED_CASTLE_ANCHOR.x, y: SHARED_CASTLE_ANCHOR.y},
      };
    });
  }, []);

  const currentTheme = getMapTheme(uiState.mapId);
  const selectedPad = uiState.selectedPadId
    ? currentTheme.pads.find((p) => p.id === uiState.selectedPadId) ?? null
    : null;
  const selectedPadTower = selectedPad
    ? getTowerOnPad(uiState, selectedPad.id)
    : undefined;

  const isManuallyPaused = uiState.pauseReasons.includes('manual');
  const canAnswerAnotherQuiz =
    uiState.phase === 'prep' && quizAnsweredInSession < QUIZ_MAX_CHAIN_QUESTIONS;

  return (
    <div
      ref={containerRef}
      data-testid="kingdom-tower-defense-root"
      className="fixed inset-0 z-40 h-[100dvh] w-[100dvw] overflow-hidden bg-[#0F1B2D] select-none"
    >
      {/* Main 60fps Hybrid 2.5D Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        className="block h-full w-full touch-none select-none cursor-pointer"
      />

      {/* Lobby Screen */}
      {uiState.phase === 'lobby' && (
        <LobbyScreen
          selectedMapId={selectedMapId}
          selectedDifficulty={selectedDifficulty}
          onSelectMap={handleSelectMap}
          onSelectDifficulty={handleSelectDifficulty}
          onStartGame={handleStartGame}
          loadProgress={loadProgress}
          activePack={activePack}
          availablePacks={availablePacks}
          onSelectPack={onSelectPack}
          questionCount={quizPool.length}
          usingFallbackQuestions={usingFallbackQuestions}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          compactLandscape={isMobileLandscape}
          isMobilePortrait={isMobilePortrait}
          onExitToHub={onExitToHub ? handleExitToHubSafe : undefined}
        />
      )}

      {/* Active Arena HUD & Controls */}
      {isPlayingArena && (
        <>
          <HudOverlay
            state={uiState}
            isManuallyPaused={isManuallyPaused}
            isMuted={isMuted}
            isFullscreen={isFullscreen}
            onToggleSpeed={handleToggleSpeed}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onOpenGuide={handleOpenGuide}
            onExitMatch={handleRequestExitMatch}
            onTouchTip={showTouchToast}
          />

          <BuildActionMenu
            pad={selectedPad}
            existingTower={selectedPadTower}
            mana={uiState.mana}
            viewport={viewport}
            actionLocked={actionLocked}
            compactLandscape={isMobileLandscape}
            isTouchDevice={viewportMetrics.isCoarsePointer}
            isPrepPhase={uiState.phase === 'prep'}
            onPreviewTowerChange={handlePreviewTowerChange}
            onTouchTip={showTouchToast}
            onBuild={handleBuildTower}
            onUpgrade={handleUpgradeTower}
            onSell={handleSellTower}
            onClose={() => commitState(selectPad(stateRef.current, null))}
          />

          <FloatingControls
            state={uiState}
            actionLocked={actionLocked}
            onOpenQuiz={handleOpenQuiz}
            onCastMeteor={handleCastMeteor}
            onStartNextWave={handleStartNextWave}
            onTouchTip={showTouchToast}
          />

          <FloatingKtdTouchToast
            message={touchToastMessage}
            onDismiss={dismissTouchToast}
          />
        </>
      )}

      {/* Manual Pause Overlay */}
      {isPlayingArena &&
        isManuallyPaused &&
        !quizOpen &&
        !exitConfirmOpen &&
        !quickGuideOpen &&
        !isPortraitGuardActive && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Permainan Dijeda"
            className="fixed inset-0 z-30 flex items-center justify-center bg-[#0F1B2D]/78 p-3 backdrop-blur-sm"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="max-h-[92dvh] w-full max-w-xs overflow-y-auto rounded-2xl border border-[#F59E0B]/50 bg-[#132238] p-4 text-center text-white shadow-2xl sm:p-5">
              <h2 className="text-lg font-extrabold text-white">Permainan Dijeda</h2>
              <p className="mt-1 text-xs text-slate-300">
                Seluruh musuh dan menara berhenti sementara.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  style={{touchAction: 'manipulation'}}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2 text-sm font-extrabold text-[#0F1B2D] hover:bg-[#FBBF24] whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
                  <span>Lanjutkan</span>
                </button>
                <button
                  type="button"
                  onClick={handleReturnLobby}
                  style={{touchAction: 'manipulation'}}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-600 bg-[#16253D] px-4 py-2 text-xs font-bold text-slate-200 hover:bg-[#1E3354] whitespace-nowrap"
                >
                  Kembali ke Pilihan Peta
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Exit Match Confirmation Dialog (Prevents accidental Wave loss on mobile taps) */}
      {isPlayingArena && exitConfirmOpen && !isPortraitGuardActive && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi keluar pertandingan"
          data-testid="ktd-exit-confirm-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F1B2D]/82 p-3 backdrop-blur-sm"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-2xl border-2 border-rose-400/55 bg-[#132238] p-4 text-center text-white shadow-2xl sm:p-5">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/15 text-rose-300">
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-2.5 text-base font-extrabold text-white sm:text-lg">
              Keluar ke Pilihan Peta?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Progres pertahanan saat ini (Wave{' '}
              <strong className="text-[#FCD34D]">
                {Math.max(1, uiState.currentWave || 1)}/{uiState.totalWaves}
              </strong>{' '}
              · HP{' '}
              <strong className="text-emerald-300">
                {uiState.hp}/{uiState.maxHp}
              </strong>
              ) akan dihentikan dan permainan otomatis dijeda sementara.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="ktd-exit-cancel-btn"
                onClick={handleCancelExitMatch}
                style={{touchAction: 'manipulation'}}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-600 bg-[#16253D] px-3 text-xs font-extrabold text-slate-100 hover:bg-[#1E3354]"
              >
                Lanjut Main
              </button>
              <button
                type="button"
                data-testid="ktd-exit-confirm-btn"
                onClick={handleReturnLobby}
                style={{touchAction: 'manipulation'}}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-rose-600 px-3 text-xs font-extrabold text-white hover:bg-rose-500"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Guide Modal (4 Towers, 4 Enemies, Mana & Meteor — Auto-Pauses via 'dialog') */}
      <KtdQuickGuideModal
        open={isPlayingArena && quickGuideOpen && !isPortraitGuardActive}
        compactLandscape={isMobileLandscape}
        onClose={handleCloseGuide}
      />

      {/* Educational Quiz Modal (KaTeX + Auto-Pause) */}
      <QuizModal
        open={quizOpen}
        question={currentQuestion}
        feedback={quizFeedback}
        questionsAnsweredInSession={quizAnsweredInSession}
        canAnswerAnother={canAnswerAnotherQuiz}
        isOnline={isOnline}
        isMuted={isMuted}
        compactLandscape={isMobileLandscape}
        companionSpeakerActive={companionSpeakerActive}
        onCompanionAudioDispatch={onCompanionAudioDispatch}
        onSelectOption={handleSelectQuizOption}
        onNextQuestion={handleNextQuizQuestion}
        onClose={handleCloseQuiz}
      />

      {/* Victory / Defeat Modal */}
      <VictoryDefeatModal
        state={uiState}
        compactLandscape={isMobileLandscape}
        onPlayAgain={handlePlayAgain}
        onReturnLobby={handleReturnLobby}
      />

      {/* Hidden ?debugMap=1 Calibration Toolbar (0 DOM in normal mode) */}
      <DebugCalibrationToolbar
        debugState={debugState}
        onChangeMode={handleDebugModeChange}
        onUndo={handleDebugUndo}
        onClearMode={handleDebugClearMode}
      />

      {/* Child-friendly Portrait Lock Screen (Active Battle Only — Lobby & Victory stay Portrait-friendly) */}
      <LandscapeGuard
        isPortrait={isPortraitGuardActive}
        isFullscreen={isFullscreen}
        fullscreenNote={fullscreenNote}
        onRequestFullscreen={handleRequestLandscape}
        onReturnLobby={handleReturnLobby}
        onExit={onExitToHub ? handleExitToHubSafe : undefined}
      />
    </div>
  );
};
