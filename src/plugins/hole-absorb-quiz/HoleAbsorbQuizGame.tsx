import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Droplets,
  Gamepad2,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GameConfettiCanvas,
  GameResultPodium,
  gameMotion,
  gameSfx,
  generateGenericBotDecision,
  getQuestionItemsByPack,
  saveSessionScore,
  scheduleBotDecision,
  type BotDecision,
  type GameStagePluginProps,
  type PlayMode,
} from '../../sdk';
import type {HoleTierLevel} from './cityObjects';
import {
  DEFAULT_HOLE_CONFIG,
  HOLE_SUPPORTED_PLAY_MODES,
  HOLE_TIERS,
  advanceAfterHoleQuestion,
  applyBotQuestionDecision,
  buildHoleSessionScorePayload,
  classifyHoleDevice,
  computeBotTotalScore,
  computeHoleElapsedSeconds,
  computeHoleMetricsFromMass,
  computeHoleResultSummary,
  computePlayerTotalScore,
  computeTeamTotalScore,
  createFpsMonitorState,
  createHoleGameState,
  evaluateHoleQuestionAnswer,
  extractHoleQuestions,
  getActiveHoleQuestion,
  getActiveHoleTeam,
  getCurrentQuestionOrderNumber,
  getTierSpec,
  getTotalScheduledQuestions,
  startHoleSessionFromLobby,
  stepFpsMonitor,
  stepHoleSimulationInPlace,
  toggleHolePause,
  type HoleAnswerOutcome,
  type HoleGameState,
  type HoleQuestion,
  type HoleQuizConfig,
  type HoleTeamEntry,
} from './engine';
import {
  HoleEffectsController,
  renderHoleArenaFrame,
  screenToWorldPoint,
  type FloatingJoystickVisual,
} from './holeCanvasRenderer';
import {holeSfx} from './holeSfx';
import {HoleLobby} from './HoleLobby';
import {
  HoleQuestionModal,
  type HoleBotQuestionBadge,
} from './HoleQuestionModal';

const JOYSTICK_DRAG_THRESHOLD_PX = 12;
const JOYSTICK_MAX_RADIUS_PX = 52;

type DpadDir = 'up' | 'down' | 'left' | 'right';

interface HudSnapshot {
  phase: HoleGameState['phase'];
  playMode: PlayMode;
  waveIndex: number;
  totalWaves: number;
  questionOrder: number;
  totalQuestions: number;
  isLastQuestionInWave: boolean;
  tier: HoleTierLevel;
  sizeMeters: number;
  progressToNextTier: number;
  nextTierLabel: string | null;
  actionRemainingSec: number;
  magnetRemainingSec: number;
  mudSlowRemainingSec: number;
  totalScore: number;
  objectsSwallowed: number;
  isPaused: boolean;
  tierBannerText: string | null;
  botScore: number | null;
  botName: string | null;
  botEmoji: string | null;
  botSizeMeters: number | null;
  activeTeam: HoleTeamEntry | null;
  teams: HoleTeamEntry[];
}

function buildHudSnapshot(state: HoleGameState): HudSnapshot {
  const metrics = computeHoleMetricsFromMass(state.hole.mass);
  const wave = state.waves[state.currentWaveIndex];
  const isLastQuestionInWave = wave
    ? state.currentWaveQuestionSlot >= wave.questionIndices.length - 1
    : true;
  const nextTier =
    state.hole.tier < 4
      ? getTierSpec((state.hole.tier + 1) as HoleTierLevel).label
      : null;

  return {
    phase: state.phase,
    playMode: state.config.playMode,
    waveIndex: state.currentWaveIndex,
    totalWaves: Math.max(1, state.waves.length),
    questionOrder: getCurrentQuestionOrderNumber(state),
    totalQuestions: Math.max(1, getTotalScheduledQuestions(state)),
    isLastQuestionInWave,
    tier: state.hole.tier,
    sizeMeters: Math.round(state.hole.sizeMeters),
    progressToNextTier: metrics.progressToNextTier,
    nextTierLabel: nextTier,
    actionRemainingSec: state.actionRemainingSec,
    magnetRemainingSec: state.hole.magnetRemainingSec,
    mudSlowRemainingSec: state.hole.mudSlowRemainingSec,
    totalScore: computePlayerTotalScore(state),
    objectsSwallowed: state.objectsSwallowed,
    isPaused: state.isPaused,
    tierBannerText: state.tierBannerText,
    botScore: state.bot ? computeBotTotalScore(state.bot) : null,
    botName: state.bot ? state.bot.profile.displayName : null,
    botEmoji: state.bot ? state.bot.profile.avatarEmoji : null,
    botSizeMeters: state.bot ? Math.round(state.bot.hole.sizeMeters) : null,
    activeTeam: getActiveHoleTeam(state),
    teams: state.teams.map((t) => ({...t})),
  };
}

function hasAutostartParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  } catch {
    return false;
  }
}

export const HoleAbsorbQuizGame: React.FC<GameStagePluginProps> = ({
  activePack,
  availablePacks = [],
  childTouchZone = false,
  isOnline = true,
  initialPlayMode,
  onSelectPack,
  onCreateNewPack,
  onDataMutated,
  companionSpeakerActive,
  onCompanionAudioDispatch,
}) => {
  const [questions, setQuestions] = useState<HoleQuestion[]>([]);
  const [loadingPack, setLoadingPack] = useState(true);
  const [soundMuted, setSoundMuted] = useState(() => gameSfx.isMuted());
  const [reducedMotion, setReducedMotion] = useState(() =>
    gameMotion.isReduced(),
  );
  const [savedLocally, setSavedLocally] = useState(false);
  const [manualDpadVisible, setManualDpadVisible] = useState(false);

  const [config, setConfig] = useState<HoleQuizConfig>(() => {
    const resolvedMode: PlayMode =
      initialPlayMode && HOLE_SUPPORTED_PLAY_MODES.includes(initialPlayMode)
        ? initialPlayMode
        : DEFAULT_HOLE_CONFIG.playMode;
    return {
      ...DEFAULT_HOLE_CONFIG,
      playMode: resolvedMode,
    };
  });
  const configRef = useRef<HoleQuizConfig>(config);
  configRef.current = config;

  // Authoritative simulation state lives in a ref so 60fps loop runs with ZERO React churn!
  const gameRef = useRef<HoleGameState>(
    createHoleGameState({questions: [], config, startInLobby: true}),
  );
  const effectsRef = useRef<HoleEffectsController>(new HoleEffectsController());
  const fpsMonitorRef = useRef(createFpsMonitorState());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  // Input refs (keyboard, floating joystick, IFP bottom D-Pad, tap-to-glide)
  const keysHeldRef = useRef<Set<string>>(new Set());
  const dpadHeldRef = useRef<Set<DpadDir>>(new Set());
  const joystickRef = useRef<FloatingJoystickVisual>({
    active: false,
    originX: 0,
    originY: 0,
    currentX: 0,
    currentY: 0,
    maxRadius: JOYSTICK_MAX_RADIUS_PX,
  });
  const activePointerIdRef = useRef<number | null>(null);
  const pointerDownPosRef = useRef<{x: number; y: number} | null>(null);
  const draggedBeyondTapRef = useRef<boolean>(false);
  const pendingWaypointRef = useRef<{x: number; y: number} | null | undefined>(
    undefined,
  );
  const savedSessionForRunRef = useRef<boolean>(false);
  const autostartConsumedRef = useRef<boolean>(false);

  // SDK Bot AI scheduled timer cleanup & pending-commit guard
  const botCancelRef = useRef<(() => void) | null>(null);
  const pendingBotDecisionRef = useRef<{
    questionId: string;
    decision: BotDecision;
    applied: boolean;
  } | null>(null);
  const [botQuestionStatus, setBotQuestionStatus] =
    useState<HoleBotQuestionBadge | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() =>
    buildHudSnapshot(gameRef.current),
  );
  const [activeQuestion, setActiveQuestion] = useState<HoleQuestion | null>(
    null,
  );

  const cancelBotSchedule = useCallback(() => {
    if (botCancelRef.current) {
      botCancelRef.current();
      botCancelRef.current = null;
    }
  }, []);

  const syncUiFromEngine = useCallback(() => {
    const s = gameRef.current;
    setHud(buildHudSnapshot(s));
    setActiveQuestion(s.phase === 'question' ? getActiveHoleQuestion(s) : null);
  }, []);

  const activePackId = activePack?.id ?? null;

  // Load pack questions from IndexedDB via SDK ONLY when activePackId actually changes
  // (NEVER depend on activePack object identity, because onDataMutated() refreshes pack references!)
  useEffect(() => {
    let cancelled = false;
    cancelBotSchedule();
    pendingBotDecisionRef.current = null;
    setBotQuestionStatus(null);
    setLoadingPack(true);
    setSavedLocally(false);
    savedSessionForRunRef.current = false;

    if (!activePackId) {
      setQuestions([]);
      gameRef.current = createHoleGameState({
        questions: [],
        config: configRef.current,
        startInLobby: true,
      });
      effectsRef.current.clear();
      syncUiFromEngine();
      setLoadingPack(false);
      return;
    }

    getQuestionItemsByPack(activePackId)
      .then((records) => {
        if (cancelled) return;
        const adapted = extractHoleQuestions(records);
        setQuestions(adapted);
        const startDirectly =
          !autostartConsumedRef.current &&
          hasAutostartParam() &&
          adapted.length > 0;
        if (startDirectly) {
          autostartConsumedRef.current = true;
        }
        gameRef.current = createHoleGameState({
          questions: adapted,
          config: {
            ...configRef.current,
            seed: Date.now() % 1_000_000,
          },
          startInLobby: !startDirectly,
        });
        effectsRef.current.clear();
        syncUiFromEngine();
        setLoadingPack(false);
      })
      .catch(() => {
        if (cancelled) return;
        setQuestions([]);
        setLoadingPack(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activePackId, cancelBotSchedule, syncUiFromEngine]);

  // Cleanup Bot timers safely on unmount
  useEffect(() => {
    return () => {
      cancelBotSchedule();
    };
  }, [cancelBotSchedule]);

  // Schedule SDK Bot AI decision during Question Phase in `vs_bot` mode (with guaranteed cancel!)
  useEffect(() => {
    cancelBotSchedule();
    pendingBotDecisionRef.current = null;

    const state = gameRef.current;
    if (
      hud.phase !== 'question' ||
      !activeQuestion ||
      state.config.playMode !== 'vs_bot' ||
      !state.bot ||
      hud.isPaused
    ) {
      setBotQuestionStatus(null);
      return;
    }

    const botProfile = state.bot.profile;
    const correctOpt = activeQuestion.options.find((o) =>
      activeQuestion.correctOptionIds.includes(o.id),
    );
    const decision = generateGenericBotDecision(
      {
        prompt: activeQuestion.prompt,
        questionType: activeQuestion.sourceType,
        options: activeQuestion.options.map((o) => o.text),
        correctAnswer: correctOpt?.text,
      },
      {
        difficulty: state.config.botDifficulty,
        phase: activePack?.phase,
        roundIndex: state.currentWaveIndex,
        humanScore: computePlayerTotalScore(state),
        botScore: computeBotTotalScore(state.bot),
        humanStreak: state.currentStreak,
        roundTimeLimitMs: 5500,
      },
    );

    pendingBotDecisionRef.current = {
      questionId: activeQuestion.id,
      decision,
      applied: false,
    };

    const cancel = scheduleBotDecision(decision, {
      onPhaseChange: (step) => {
        setBotQuestionStatus({
          displayName: botProfile.displayName,
          avatarEmoji: botProfile.avatarEmoji,
          label: `${botProfile.displayName}: ${step.message}`,
          isThinking: step.phase !== 'ready',
        });
      },
      onAnswer: (resolved) => {
        const pending = pendingBotDecisionRef.current;
        if (!pending || pending.applied || pending.questionId !== activeQuestion.id) {
          return;
        }
        pending.applied = true;
        gameRef.current = applyBotQuestionDecision(gameRef.current, resolved);
        setBotQuestionStatus({
          displayName: botProfile.displayName,
          avatarEmoji: botProfile.avatarEmoji,
          label: resolved.isCorrect
            ? `${botProfile.displayName} tepat (+150)`
            : `${botProfile.displayName} siap serap!`,
          isThinking: false,
        });
        setHud(buildHudSnapshot(gameRef.current));
      },
    });
    botCancelRef.current = cancel;

    return () => {
      cancel();
      if (botCancelRef.current === cancel) {
        botCancelRef.current = null;
      }
    };
  }, [
    activePack?.phase,
    activeQuestion,
    cancelBotSchedule,
    hud.isPaused,
    hud.phase,
  ]);

  // Persist session score once when finishing
  useEffect(() => {
    if (hud.phase !== 'finished' || savedSessionForRunRef.current || !activePack) {
      return;
    }
    savedSessionForRunRef.current = true;
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const payload = buildHoleSessionScorePayload({
      state: gameRef.current,
      pack: activePack,
      deviceClass: classifyHoleDevice(viewportW),
    });

    if (!soundMuted) {
      gameSfx.playPodiumFanfare();
    }

    saveSessionScore(payload)
      .then(() => {
        setSavedLocally(true);
        void onDataMutated?.();
      })
      .catch(() => {
        setSavedLocally(false);
      });
  }, [activePack, hud.phase, onDataMutated, soundMuted]);

  const handleChangeConfig = useCallback((patch: Partial<HoleQuizConfig>) => {
    setConfig((prev) => ({...prev, ...patch}));
  }, []);

  const handleToggleSound = useCallback(() => {
    const next = !soundMuted;
    setSoundMuted(next);
    gameSfx.setMuted(next);
  }, [soundMuted]);

  const handleToggleReducedMotion = useCallback(() => {
    const next = !reducedMotion;
    setReducedMotion(next);
    gameMotion.setReduced(next);
  }, [reducedMotion]);

  const handleStartGame = useCallback(() => {
    if (questions.length === 0) return;
    cancelBotSchedule();
    pendingBotDecisionRef.current = null;
    setBotQuestionStatus(null);
    savedSessionForRunRef.current = false;
    setSavedLocally(false);
    const fresh = createHoleGameState({
      questions,
      config: {
        ...configRef.current,
        seed: (Date.now() % 900_000) + 17,
      },
      startInLobby: false,
    });
    gameRef.current = startHoleSessionFromLobby(fresh, Date.now());
    effectsRef.current.clear();
    keysHeldRef.current.clear();
    dpadHeldRef.current.clear();
    joystickRef.current.active = false;
    syncUiFromEngine();
  }, [cancelBotSchedule, questions, syncUiFromEngine]);

  const handleBackToLobby = useCallback(() => {
    cancelBotSchedule();
    pendingBotDecisionRef.current = null;
    setBotQuestionStatus(null);
    savedSessionForRunRef.current = false;
    setSavedLocally(false);
    gameRef.current = createHoleGameState({
      questions,
      config: configRef.current,
      startInLobby: true,
    });
    effectsRef.current.clear();
    keysHeldRef.current.clear();
    dpadHeldRef.current.clear();
    joystickRef.current.active = false;
    syncUiFromEngine();
  }, [cancelBotSchedule, questions, syncUiFromEngine]);

  const handleTogglePause = useCallback(() => {
    cancelBotSchedule();
    gameRef.current = toggleHolePause(gameRef.current, Date.now());
    keysHeldRef.current.clear();
    dpadHeldRef.current.clear();
    joystickRef.current.active = false;
    syncUiFromEngine();
  }, [cancelBotSchedule, syncUiFromEngine]);

  const handleSubmitQuestionAnswer = useCallback(
    (selectedIds: string[]): HoleAnswerOutcome => {
      const {nextState, outcome} = evaluateHoleQuestionAnswer(
        gameRef.current,
        selectedIds,
      );
      gameRef.current = nextState;
      if (!soundMuted) {
        if (outcome.isCorrect) {
          gameSfx.playCorrect();
        } else {
          gameSfx.playWrong();
        }
      }
      syncUiFromEngine();
      return outcome;
    },
    [soundMuted, syncUiFromEngine],
  );

  const handleAdvanceQuestion = useCallback(() => {
    cancelBotSchedule();
    // If human finished before Bot's scheduled timer elapsed, commit Bot's precomputed decision cleanly
    const pending = pendingBotDecisionRef.current;
    if (pending && !pending.applied && gameRef.current.bot) {
      pending.applied = true;
      gameRef.current = applyBotQuestionDecision(gameRef.current, pending.decision);
    }
    pendingBotDecisionRef.current = null;
    setBotQuestionStatus(null);

    const prevTier = gameRef.current.hole.tier;
    const prevPhase = gameRef.current.phase;
    gameRef.current = advanceAfterHoleQuestion(gameRef.current);

    if (gameRef.current.hole.tier > prevTier) {
      effectsRef.current.spawnTierUpShockwave(
        gameRef.current.hole.x,
        gameRef.current.hole.y,
        gameRef.current.hole.radiusPx,
        reducedMotion,
        fpsMonitorRef.current.particleScale,
      );
      if (!soundMuted) {
        holeSfx.playTierUpFanfare(gameRef.current.hole.tier);
      }
    } else if (
      prevPhase === 'question' &&
      gameRef.current.phase === 'action' &&
      gameRef.current.hole.magnetRemainingSec > 0 &&
      !soundMuted
    ) {
      holeSfx.playMagnetActivate();
    }

    syncUiFromEngine();
  }, [cancelBotSchedule, reducedMotion, soundMuted, syncUiFromEngine]);

  // Keyboard Controls (WASD / Arrows + P Pause + clear on blur/visibilitychange)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = gameRef.current;
      if (state.phase === 'lobby' || state.phase === 'finished') return;

      const key = e.key.toLowerCase();
      if ((key === 'p' || e.key === 'Escape') && state.phase === 'action') {
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (state.phase === 'action' && !state.isPaused) {
        if (
          key === 'w' ||
          key === 'a' ||
          key === 's' ||
          key === 'd' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight'
        ) {
          e.preventDefault();
          keysHeldRef.current.add(e.key.toLowerCase());
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.key.toLowerCase());
    };

    const clearHeld = () => {
      keysHeldRef.current.clear();
      dpadHeldRef.current.clear();
      joystickRef.current.active = false;
      activePointerIdRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', clearHeld);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', clearHeld);
    };
  }, [handleTogglePause]);

  // IFP Bottom D-Pad Continuous Hold Handlers
  const handleDpadPress = useCallback((dir: DpadDir) => {
    dpadHeldRef.current.add(dir);
  }, []);

  const handleDpadRelease = useCallback((dir: DpadDir) => {
    dpadHeldRef.current.delete(dir);
  }, []);

  // Dual Touch/Mouse Controls on Canvas: Floating Virtual Joystick (drag) + Tap-to-Glide (tap)
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const state = gameRef.current;
      if (state.phase !== 'action' || state.isPaused) return;
      if (activePointerIdRef.current !== null) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      activePointerIdRef.current = e.pointerId;
      pointerDownPosRef.current = {x, y};
      draggedBeyondTapRef.current = false;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    },
    [],
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      const down = pointerDownPosRef.current;
      if (!down) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const dx = x - down.x;
      const dy = y - down.y;
      const dist = Math.hypot(dx, dy);

      if (dist > JOYSTICK_DRAG_THRESHOLD_PX) {
        draggedBeyondTapRef.current = true;
        const clamped = Math.min(dist, JOYSTICK_MAX_RADIUS_PX);
        joystickRef.current = {
          active: true,
          originX: down.x,
          originY: down.y,
          currentX: down.x + (dx / dist) * clamped,
          currentY: down.y + (dy / dist) * clamped,
          maxRadius: JOYSTICK_MAX_RADIUS_PX,
        };
      }
    },
    [],
  );

  const handleCanvasPointerEnd = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>, cancelled = false) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      const down = pointerDownPosRef.current;
      const wasDrag = draggedBeyondTapRef.current;

      activePointerIdRef.current = null;
      pointerDownPosRef.current = null;
      draggedBeyondTapRef.current = false;
      joystickRef.current.active = false;

      if (!cancelled && !wasDrag && down && gameRef.current.phase === 'action') {
        const rect = e.currentTarget.getBoundingClientRect();
        const worldPt = screenToWorldPoint({
          screenX: down.x,
          screenY: down.y,
          viewportWidth: rect.width,
          viewportHeight: rect.height,
          cameraX: gameRef.current.camera.x,
          cameraY: gameRef.current.camera.y,
          cameraZoom: gameRef.current.camera.zoom,
        });
        pendingWaypointRef.current = worldPt;
      }
    },
    [],
  );

  // 60fps Decoupled Simulation & Canvas Rendering Loop (Zero per-frame layout thrash + idle-zero CPU on modals!)
  useEffect(() => {
    if (hud.phase === 'lobby' || hud.phase === 'finished') {
      return;
    }

    let rafId = 0;
    let lastTimestamp = performance.now();
    let lastHudSyncMs = 0;
    let lastHudKey = '';
    let cachedW = 800;
    let cachedH = 500;
    let cachedDpr = 1;
    let needsStaticRedraw = true;

    const drawCurrentFrame = (nowMs: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(cachedDpr, 0, 0, cachedDpr, 0, 0);
      renderHoleArenaFrame({
        ctx,
        viewportWidth: cachedW,
        viewportHeight: cachedH,
        state: gameRef.current,
        effects: effectsRef.current,
        joystick: joystickRef.current,
        nowMs,
        reducedMotion,
      });
    };

    const syncCanvasDimensions = () => {
      const canvas = canvasRef.current;
      const wrap = canvasWrapRef.current;
      if (!canvas || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(180, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, fpsMonitorRef.current.dprCap);
      cachedW = w;
      cachedH = h;
      cachedDpr = dpr;
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      needsStaticRedraw = true;
      drawCurrentFrame(performance.now());
    };

    syncCanvasDimensions();
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvasWrapRef.current) {
      resizeObserver = new ResizeObserver(() => {
        syncCanvasDimensions();
      });
      resizeObserver.observe(canvasWrapRef.current);
    }
    window.addEventListener('resize', syncCanvasDimensions);

    const tick = (nowMs: number) => {
      const rawDt = Math.max(0, (nowMs - lastTimestamp) / 1000);
      lastTimestamp = nowMs;

      const w = cachedW;
      const h = cachedH;
      const state = gameRef.current;

      if (state.phase === 'action' && !state.isPaused) {
        // Auto-DPR < 40fps monitor for smooth classroom & mobile performance
        const fpsCheck = stepFpsMonitor(fpsMonitorRef.current, rawDt);
        if (fpsCheck.dprChanged) {
          syncCanvasDimensions();
        }

        // Priority: Keyboard + IFP Bottom D-Pad + Floating Virtual Joystick
        let moveX = 0;
        let moveY = 0;
        const held = keysHeldRef.current;
        const dpad = dpadHeldRef.current;
        if (held.has('arrowleft') || held.has('a') || dpad.has('left')) moveX -= 1;
        if (held.has('arrowright') || held.has('d') || dpad.has('right')) moveX += 1;
        if (held.has('arrowup') || held.has('w') || dpad.has('up')) moveY -= 1;
        if (held.has('arrowdown') || held.has('s') || dpad.has('down')) moveY += 1;

        if (moveX === 0 && moveY === 0 && joystickRef.current.active) {
          const j = joystickRef.current;
          moveX = (j.currentX - j.originX) / j.maxRadius;
          moveY = (j.currentY - j.originY) / j.maxRadius;
        }

        const newWaypoint = pendingWaypointRef.current;
        pendingWaypointRef.current = undefined;

        const stepEv = stepHoleSimulationInPlace(
          state,
          rawDt,
          {moveX, moveY, newWaypoint},
          {viewportWidth: w, viewportHeight: h, reducedMotion},
        );
        effectsRef.current.stepEffects(Math.min(rawDt, 0.05));

        if (stepEv.swallowedCount > 0) {
          effectsRef.current.spawnSwallowBurst(
            state.hole.x,
            state.hole.y,
            (stepEv.highestSwallowedTier || 1) as HoleTierLevel,
            reducedMotion,
            fpsMonitorRef.current.particleScale,
          );
          if (!soundMuted) {
            holeSfx.playSwallowBloop(
              (stepEv.highestSwallowedTier || 1) as HoleTierLevel,
              nowMs,
            );
          }
        }

        if (stepEv.leveledUpToTier) {
          effectsRef.current.spawnTierUpShockwave(
            state.hole.x,
            state.hole.y,
            state.hole.radiusPx,
            reducedMotion,
            fpsMonitorRef.current.particleScale,
          );
          if (!soundMuted) {
            holeSfx.playTierUpFanfare(stepEv.leveledUpToTier);
          }
        }

        if (stepEv.hitMudPuddle && !soundMuted) {
          holeSfx.playMudSquelch();
        }
        if (stepEv.bumpedBotHole && !soundMuted) {
          holeSfx.playPoliteBump();
        }

        if (stepEv.waveEnded || stepEv.leveledUpToTier) {
          if (stepEv.waveEnded) {
            dpadHeldRef.current.clear();
          }
          syncUiFromEngine();
          lastHudSyncMs = nowMs;
        } else if (nowMs - lastHudSyncMs >= 120) {
          const nextSnap = buildHudSnapshot(state);
          const hudKey = `${nextSnap.tier}|${nextSnap.sizeMeters}|${Math.ceil(nextSnap.actionRemainingSec)}|${Math.ceil(nextSnap.magnetRemainingSec)}|${Math.ceil(nextSnap.mudSlowRemainingSec)}|${nextSnap.totalScore}|${nextSnap.botScore ?? ''}|${nextSnap.objectsSwallowed}|${Math.round(nextSnap.progressToNextTier * 50)}|${nextSnap.tierBannerText ?? ''}`;
          if (hudKey !== lastHudKey) {
            lastHudKey = hudKey;
            setHud(nextSnap);
          }
          lastHudSyncMs = nowMs;
        }

        drawCurrentFrame(nowMs);
        needsStaticRedraw = true;
      } else if (needsStaticRedraw) {
        drawCurrentFrame(nowMs);
        needsStaticRedraw = false;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncCanvasDimensions);
    };
  }, [hud.isPaused, hud.phase, reducedMotion, soundMuted, syncUiFromEngine]);

  const waveCountPreview = useMemo(() => {
    const temp = createHoleGameState({questions, config, startInLobby: true});
    return temp.waves.length;
  }, [config, questions]);

  if (loadingPack) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#F8FAFC] text-sm font-bold text-[#475569]">
        Menyiapkan peta kota 2.5D...
      </div>
    );
  }

  // 1. Lobby Phase
  if (hud.phase === 'lobby') {
    return (
      <HoleLobby
        activePack={activePack}
        availablePacks={availablePacks}
        compatibleQuestionCount={questions.length}
        waveCount={waveCountPreview}
        config={config}
        soundMuted={soundMuted}
        reducedMotion={reducedMotion}
        childTouchZone={childTouchZone}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        onChangeConfig={handleChangeConfig}
        onToggleSound={handleToggleSound}
        onToggleReducedMotion={handleToggleReducedMotion}
        onStartGame={handleStartGame}
      />
    );
  }

  // 2. Finished Phase -> Shared SDK Podium + City Swallowed Report (Solo / vs_bot / local_teams)
  if (hud.phase === 'finished') {
    const engineState = gameRef.current;
    const summary = computeHoleResultSummary(engineState);
    const durationSec = computeHoleElapsedSeconds(engineState);
    const tierSpec = getTierSpec(summary.maxHoleTier);
    const isVsBot = engineState.config.playMode === 'vs_bot' && Boolean(engineState.bot);
    const isTeams =
      engineState.config.playMode === 'local_teams' && summary.rankedTeams.length >= 2;

    let winnerHeading =
      summary.stars === 3
        ? 'Kota Berhasil Ditelan Raksasa!'
        : summary.stars === 2
          ? 'Lubang Tumbuh Luar Biasa!'
          : 'Petualangan Serap Kota Selesai!';
    let winnerSubtext = `Total ${summary.objectsSwallowed} benda ditelan hingga ukuran ${summary.finalHoleSizeMeters}m (Tier ${summary.maxHoleTier} • ${tierSpec.label}).`;

    let leftTeamCard = {
      name: 'Skor Total',
      scoreLabel: `${summary.totalScore.toLocaleString('id-ID')} pts`,
      accentHex: '#0284C7',
      badgeIcon: <Trophy className="h-5 w-5" />,
    };
    let rightTeamCard = {
      name: 'Skor Benda + Ukuran',
      scoreLabel: `${(summary.swallowedObjectScore + summary.sizeBonusScore).toLocaleString('id-ID')} pts`,
      accentHex: '#0D9488',
      badgeIcon: <Sparkles className="h-5 w-5" />,
    };

    if (isVsBot && engineState.bot) {
      const botName = engineState.bot.profile.displayName;
      winnerHeading =
        summary.winner === 'left'
          ? 'Kamu Menang Balap Serap Kota!'
          : summary.winner === 'right'
            ? `${botName} Lebih Cepat Kali Ini!`
            : 'Balap Serap Kota Seri!';
      winnerSubtext = `Kamu menelan ${summary.objectsSwallowed} benda (${summary.finalHoleSizeMeters}m) vs ${botName} menelan ${summary.botObjectsSwallowed ?? 0} benda (${summary.botFinalSizeMeters ?? 22}m).`;
      leftTeamCard = {
        name: 'Pemain',
        scoreLabel: `${summary.totalScore.toLocaleString('id-ID')} pts`,
        accentHex: '#0284C7',
        badgeIcon: <Trophy className="h-5 w-5" />,
      };
      rightTeamCard = {
        name: `${engineState.bot.profile.avatarEmoji} ${botName}`,
        scoreLabel: `${(summary.botTotalScore ?? 0).toLocaleString('id-ID')} pts`,
        accentHex: '#E11D48',
        badgeIcon: <Sparkles className="h-5 w-5" />,
      };
    } else if (isTeams) {
      const first = summary.rankedTeams[0];
      const second = summary.rankedTeams[1];
      winnerHeading =
        summary.winner === 'draw'
          ? 'Estafet Regu Kelas Seri!'
          : `${first.emoji} ${first.name} Juara Serap Kota!`;
      winnerSubtext = `Kerja sama hebat! Total ${summary.objectsSwallowed} benda kota ditelan hingga ukuran ${summary.finalHoleSizeMeters}m.`;
      leftTeamCard = {
        name: `${first.emoji} ${first.name}`,
        scoreLabel: `${computeTeamTotalScore(first).toLocaleString('id-ID')} pts`,
        accentHex: first.accentHex,
        badgeIcon: <Trophy className="h-5 w-5" />,
      };
      rightTeamCard = {
        name: `${second.emoji} ${second.name}`,
        scoreLabel: `${computeTeamTotalScore(second).toLocaleString('id-ID')} pts`,
        accentHex: second.accentHex,
        badgeIcon: <Sparkles className="h-5 w-5" />,
      };
    }

    return (
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F8FAFC]">
        {!reducedMotion && <GameConfettiCanvas active={true} />}
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-2 pt-3 sm:px-4 phone-landscape:gap-1.5! phone-landscape:pt-1.5!">
          {/* City Swallowed Star & Tier Report Card */}
          <div
            data-testid="hole-city-report"
            className="grid grid-cols-2 gap-2.5 rounded-2xl border-2 border-[#BAE6FD] bg-white p-3.5 shadow-2xs sm:grid-cols-4 phone-landscape:grid-cols-4! phone-landscape:gap-1.5! phone-landscape:p-2!"
          >
            <div className="flex flex-col items-center justify-center rounded-xl bg-[#FEF9C3] p-2.5 text-center phone-landscape:p-1.5!">
              <div className="flex items-center gap-0.5 text-[#D97706]">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-5 w-5 phone-landscape:h-4! phone-landscape:w-4! ${
                      s <= summary.stars
                        ? 'fill-[#F59E0B] text-[#D97706]'
                        : 'text-[#CBD5E1]'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-1 text-xs font-extrabold text-[#92400E] phone-landscape:mt-0.5! phone-landscape:text-[11px]!">
                {summary.stars} Bintang
              </div>
            </div>
            <div className="rounded-xl bg-[#F0F9FF] p-2.5 text-center phone-landscape:p-1.5!">
              <div className="text-lg font-black text-[#0369A1] phone-landscape:text-base!">
                {summary.objectsSwallowed}
              </div>
              <div className="text-[11px] font-bold text-[#475569]">
                Benda Ditelan
              </div>
            </div>
            <div className="rounded-xl bg-[#ECFDF5] p-2.5 text-center phone-landscape:p-1.5!">
              <div className="text-lg font-black text-[#047857] phone-landscape:text-base!">
                {summary.finalHoleSizeMeters}m
              </div>
              <div className="text-[11px] font-bold text-[#475569]">
                Ukuran Akhir
              </div>
            </div>
            <div className="rounded-xl bg-[#EEF2FF] p-2.5 text-center phone-landscape:p-1.5!">
              <div className="text-lg font-black text-[#4338CA] phone-landscape:text-base!">
                Tier {summary.maxHoleTier}
              </div>
              <div className="text-[11px] font-bold text-[#475569]">
                {tierSpec.label}
              </div>
            </div>
          </div>

          {/* Full 2-4 Classroom Team Standings Strip (`local_teams`) */}
          {isTeams && (
            <div
              data-testid="hole-teams-standings"
              className="grid grid-cols-2 gap-2 rounded-2xl border border-[#CBD5E1] bg-white p-3 sm:grid-cols-4 phone-landscape:grid-cols-4! phone-landscape:gap-1.5! phone-landscape:p-2!"
            >
              {summary.rankedTeams.map((team, idx) => (
                <div
                  key={team.id}
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                  style={{
                    backgroundColor: team.badgeBgHex,
                    borderColor: team.accentHex,
                  }}
                >
                  <div className="min-w-0">
                    <div
                      className="truncate text-xs font-black"
                      style={{color: team.accentHex}}
                    >
                      #{idx + 1} {team.emoji} {team.name}
                    </div>
                    <div className="text-[10px] font-semibold text-[#475569]">
                      {team.objectsSwallowed} benda
                    </div>
                  </div>
                  <div
                    className="text-sm font-black tabular-nums"
                    style={{color: team.accentHex}}
                  >
                    {computeTeamTotalScore(team)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <GameResultPodium
          gameTitle="Lubang Penyerap Raksasa!"
          packTitle={activePack?.title ?? 'Paket Soal'}
          winner={summary.winner}
          winnerHeading={winnerHeading}
          winnerSubtext={winnerSubtext}
          leftTeam={leftTeamCard}
          rightTeam={rightTeamCard}
          correctCount={summary.correctFirstTry}
          incorrectCount={summary.wrongAttempts}
          timeoutCount={0}
          finalPositionLabel={`Tier ${summary.maxHoleTier} • ${summary.finalHoleSizeMeters}m`}
          durationSeconds={durationSec}
          savedLocally={savedLocally}
          childTouchZone={childTouchZone}
          onPlayAgain={handleStartGame}
          onBackToLobby={handleBackToLobby}
        />
      </div>
    );
  }

  // 3. Active Stage (Full-Bleed 60fps Canvas + Compact 48px HUD + Question Modal + IFP D-Pad)
  const timerUrgent = hud.phase === 'action' && hud.actionRemainingSec <= 3.5;
  const currentTierSpec = HOLE_TIERS[hud.tier - 1] ?? HOLE_TIERS[0];
  const showBottomDpad =
    hud.phase === 'action' && !hud.isPaused && (childTouchZone || manualDpadVisible);

  return (
    <div
      data-testid="hole-playing-stage"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0F172A] select-none"
    >
      {/* Compact 48px Top Action HUD (Zero duplicate Exit button — Host owns Exit!) */}
      <header className="z-10 flex h-12 shrink-0 items-center justify-between gap-1.5 border-b border-[#1E293B] bg-[#0F172A] px-2.5 text-white sm:px-4 phone-landscape:h-10!">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="rounded-lg bg-[#0284C7] px-2 py-0.5 text-xs font-black whitespace-nowrap">
            Gel. {hud.waveIndex + 1}/{hud.totalWaves}
          </span>
          <span className="truncate rounded-lg bg-[#1E293B] px-2 py-0.5 text-xs font-extrabold text-[#7DD3FC]">
            T{hud.tier} • {hud.sizeMeters}m
          </span>
          {hud.activeTeam && (
            <span
              data-testid="hole-hud-active-team"
              className="hidden truncate rounded-lg border px-2 py-0.5 text-xs font-black sm:inline-flex"
              style={{
                backgroundColor: hud.activeTeam.badgeBgHex,
                borderColor: hud.activeTeam.accentHex,
                color: hud.activeTeam.accentHex,
              }}
            >
              {hud.activeTeam.emoji} {hud.activeTeam.name}
            </span>
          )}
        </div>

        {/* Center Countdown, Golden Magnet & Mud Slow Indicator */}
        <div className="flex items-center gap-1.5">
          {hud.phase === 'action' && (
            <div
              data-testid="hole-action-timer"
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black tabular-nums ${
                timerUrgent
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#1E293B] text-[#FDE047]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              <span>{Math.ceil(hud.actionRemainingSec)} dtk</span>
            </div>
          )}
          {hud.magnetRemainingSec > 0 && hud.phase === 'action' && (
            <div className="hidden items-center gap-1 rounded-lg bg-[#FEF08A] px-2 py-1 text-xs font-black text-[#92400E] sm:inline-flex">
              <Magnet className="h-3.5 w-3.5" />
              <span>{Math.ceil(hud.magnetRemainingSec)}d</span>
            </div>
          )}
          {hud.mudSlowRemainingSec > 0 && hud.phase === 'action' && (
            <div
              data-testid="hole-mud-slow-badge"
              className="inline-flex items-center gap-1 rounded-lg bg-[#92400E] px-2 py-1 text-xs font-black text-[#FEF3C7]"
            >
              <Droplets className="h-3.5 w-3.5" />
              <span>Lumpur!</span>
            </div>
          )}
        </div>

        {/* Right Score, Bot Rival Score & Utility Controls */}
        <div className="flex items-center gap-1.5">
          <div
            data-testid="hole-hud-score"
            className="inline-flex items-center gap-1 rounded-lg bg-[#1E293B] px-2 py-1 text-xs font-black text-[#F8FAFC] tabular-nums"
          >
            <Trophy className="h-3.5 w-3.5 text-[#FBBF24]" />
            <span>{hud.totalScore}</span>
          </div>

          {hud.botScore !== null && (
            <div
              data-testid="hole-hud-bot-score"
              className="inline-flex items-center gap-1 rounded-lg border border-[#FDA4AF]/40 bg-[#881337] px-2 py-1 text-xs font-black text-[#FFE4E6] tabular-nums"
              title={`${hud.botName ?? 'Bot'} (${hud.botSizeMeters ?? 22}m)`}
            >
              <span>{hud.botEmoji ?? '🤖'}</span>
              <span>{hud.botScore}</span>
            </div>
          )}

          {hud.phase === 'action' && (
            <button
              type="button"
              data-testid="hole-dpad-toggle"
              onClick={() => setManualDpadVisible((prev) => !prev)}
              aria-label={
                showBottomDpad ? 'Sembunyikan Tombol Arah' : 'Tampilkan Tombol Arah'
              }
              title="Tombol Arah D-Pad"
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                showBottomDpad
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#1E293B] text-[#E2E8F0] hover:bg-[#334155]'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundMuted ? 'Aktifkan Suara' : 'Senyapkan Suara'}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E293B] text-[#E2E8F0] hover:bg-[#334155]"
          >
            {soundMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          {hud.phase === 'action' && (
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={hud.isPaused ? 'Lanjutkan' : 'Jeda'}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E293B] text-[#E2E8F0] hover:bg-[#334155]"
            >
              {hud.isPaused ? (
                <Play className="h-4 w-4" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* Full-Bleed Live 60fps 2.5D City Canvas Container */}
      <div
        ref={canvasWrapRef}
        className="relative min-h-0 flex-1 overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          data-testid="hole-arena-canvas"
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={(e) => handleCanvasPointerEnd(e, false)}
          onPointerCancel={(e) => handleCanvasPointerEnd(e, true)}
          className="block h-full w-full touch-none"
        />

        {/* Celebratory Tier-Up Golden Banner */}
        {hud.tierBannerText && hud.phase === 'action' && (
          <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-2xl border-2 border-[#FEF08A] bg-[#B45309]/95 px-4 py-1.5 text-center text-xs font-black tracking-wide text-white shadow-lg sm:text-sm phone-landscape:top-1.5! phone-landscape:px-3! phone-landscape:py-1! phone-landscape:text-[11px]!">
            {hud.tierBannerText}
          </div>
        )}

        {/* Compact Live Classroom Team Scoreboard Strip (Action Phase in `local_teams`) */}
        {hud.phase === 'action' && hud.teams.length > 0 && (
          <div
            data-testid="hole-live-team-strip"
            className="pointer-events-none absolute top-2.5 right-2.5 z-10 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/20 bg-[#0F172A]/82 px-2.5 py-1.5 text-xs font-black text-white shadow-md phone-landscape:top-1.5! phone-landscape:right-1.5! phone-landscape:px-2! phone-landscape:py-1!"
          >
            {hud.teams.map((t) => {
              const isActive = hud.activeTeam?.id === t.id;
              return (
                <span
                  key={t.id}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 tabular-nums phone-landscape:px-1.5! phone-landscape:text-[11px]! ${
                    isActive
                      ? 'bg-white text-[#0F172A] ring-2 ring-[#38BDF8]'
                      : 'bg-white/10 text-white/85'
                  }`}
                >
                  <span>{t.emoji}</span>
                  <span>{computeTeamTotalScore(t)}</span>
                </span>
              );
            })}
          </div>
        )}

        {/* Bottom-Left Compact Tier Mass Progress Bar (Action Phase Only) */}
        {hud.phase === 'action' && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex w-44 flex-col gap-1 rounded-xl border border-white/25 bg-[#0F172A]/82 px-3 py-2 text-white shadow-md sm:w-56 phone-landscape:bottom-1.5! phone-landscape:left-1.5! phone-landscape:w-40! phone-landscape:px-2.5! phone-landscape:py-1!">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="text-[#7DD3FC]">
                Tier {hud.tier}: {currentTierSpec.label}
              </span>
              <span className="text-[#FDE047]">
                {hud.objectsSwallowed} ditelan
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/20 phone-landscape:h-1.5!">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#FACC15]"
                style={{
                  width: `${Math.max(8, Math.round(hud.progressToNextTier * 100))}%`,
                }}
              />
            </div>
            <div className="truncate text-[10px] font-semibold text-[#CBD5E1] phone-landscape:hidden!">
              {hud.nextTierLabel
                ? `Menuju Tier ${hud.tier + 1} (${hud.nextTierLabel})`
                : 'Ukuran Maksimal Raksasa!'}
            </div>
          </div>
        )}

        {/* IFP `childTouchZone` Ergonomic Bottom D-Pad (`68px` touch targets, continuous hold) */}
        {showBottomDpad && (
          <div
            data-testid="hole-ifp-dpad"
            className="absolute right-3 bottom-3 z-15 flex items-center gap-2 rounded-2xl border-2 border-white/25 bg-[#0F172A]/84 p-2 shadow-xl touch-none select-none phone-landscape:right-2! phone-landscape:bottom-1.5! phone-landscape:gap-1.5! phone-landscape:p-1.5!"
          >
            {(
              [
                {dir: 'left' as const, label: 'Gerak Kiri', icon: ArrowLeft},
                {dir: 'up' as const, label: 'Gerak Atas', icon: ArrowUp},
                {dir: 'down' as const, label: 'Gerak Bawah', icon: ArrowDown},
                {dir: 'right' as const, label: 'Gerak Kanan', icon: ArrowRight},
              ] as const
            ).map(({dir, label, icon: Icon}) => (
              <button
                key={dir}
                type="button"
                data-testid={`hole-dpad-${dir}`}
                aria-label={label}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleDpadPress(dir);
                }}
                onPointerUp={() => handleDpadRelease(dir)}
                onPointerLeave={() => handleDpadRelease(dir)}
                onPointerCancel={() => handleDpadRelease(dir)}
                className="flex h-[68px] w-[68px] items-center justify-center rounded-2xl border-2 border-[#38BDF8]/70 bg-[#1E293B] text-white shadow-md active:scale-95 active:bg-[#0284C7] phone-landscape:h-[52px]! phone-landscape:w-[52px]! phone-landscape:rounded-xl!"
              >
                <Icon className="h-7 w-7 phone-landscape:h-5! phone-landscape:w-5!" />
              </button>
            ))}
          </div>
        )}

        {/* Subtle Bottom-Right Control Hint Pill (when D-Pad is hidden on desktop) */}
        {hud.phase === 'action' && !showBottomDpad && (
          <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 hidden rounded-xl bg-[#0F172A]/78 px-3 py-1.5 text-[11px] font-bold text-[#E2E8F0] sm:block phone-landscape:hidden!">
            Geser / Ketuk target / WASD • P Jeda
          </div>
        )}

        {/* Question Modal Overlay (Between Waves — Live City Canvas stays visible behind!) */}
        {hud.phase === 'question' && activeQuestion && (
          <HoleQuestionModal
            question={activeQuestion}
            waveNumber={hud.waveIndex + 1}
            totalWaves={hud.totalWaves}
            questionNumber={hud.questionOrder}
            totalQuestions={hud.totalQuestions}
            holeTier={hud.tier}
            holeSizeMeters={hud.sizeMeters}
            isLastQuestionInWave={hud.isLastQuestionInWave}
            activeTeam={hud.activeTeam}
            botStatus={botQuestionStatus}
            childTouchZone={childTouchZone}
            isOnline={isOnline}
            companionSpeakerActive={companionSpeakerActive}
            onCompanionAudioDispatch={onCompanionAudioDispatch}
            onSubmitAnswer={handleSubmitQuestionAnswer}
            onAdvance={handleAdvanceQuestion}
          />
        )}

        {/* Pause Modal Overlay */}
        {hud.isPaused && hud.phase === 'action' && (
          <div
            data-testid="hole-pause-modal"
            className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0F172A]/82 p-4 phone-landscape:p-2!"
          >
            <div className="my-auto flex max-h-full w-full max-w-sm flex-col gap-3 overflow-y-auto rounded-3xl border-2 border-[#38BDF8]/50 bg-white p-5 text-center shadow-2xl phone-landscape:max-w-md! phone-landscape:gap-1.5! phone-landscape:rounded-2xl! phone-landscape:p-3!">
              <h2 className="text-xl font-black text-[#0F172A] phone-landscape:text-base!">
                Permainan Dijeda
              </h2>
              <p className="text-xs font-semibold text-[#475569]">
                Gelombang {hud.waveIndex + 1}/{hud.totalWaves} • Tier {hud.tier}{' '}
                ({hud.sizeMeters}m)
              </p>
              <button
                type="button"
                onClick={handleTogglePause}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0284C7] py-3 text-sm font-black text-white hover:bg-[#0369A1] phone-landscape:py-2!"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Lanjutkan Menyerap</span>
              </button>
              <button
                type="button"
                onClick={handleStartGame}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2.5 text-sm font-bold text-[#0F172A] hover:bg-[#F1F5F9] phone-landscape:py-1.5!"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Mulai Ulang Sesi</span>
              </button>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="w-full rounded-xl py-2 text-xs font-bold text-[#64748B] hover:text-[#0F172A] phone-landscape:py-1!"
              >
                Kembali ke Lobby
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
