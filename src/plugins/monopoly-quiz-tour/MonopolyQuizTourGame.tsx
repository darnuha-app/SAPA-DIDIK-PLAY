import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Bot,
  Coins,
  Hammer,
  Landmark,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CHILD_SAFE_REACTIONS,
  GameConfettiCanvas,
  MathTextRenderer,
  REACTION_COOLDOWN_MS,
  createOnlineMatchSession,
  gameMotion,
  gameSfx,
  generateGenericBotDecision,
  getChildSafeReaction,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  isValidRoomCode,
  normalizeRoomCode,
  resolveOnlineMatchWinner,
  saveSessionScore,
  scheduleBotDecision,
  type ChildSafeReactionId,
  type GameStagePluginProps,
  type OnlineMatchSessionController,
  type OnlineMatchState,
} from '../../sdk';
import {
  LANDMARK_LEVEL_LABELS,
  getPawnById,
  getRegionLabelsForTheme,
  getTileByIndex,
  type MonopolyRegionId,
} from './boardCities';
import {
  DEFAULT_MONOPOLY_CONFIG,
  MONOPOLY_GAME_ID,
  advanceToNextMonopolyTurn,
  buildMonopolySessionScorePayload,
  calculatePlayerTotalScore,
  classifyMonopolyDevice,
  computeMonopolyElapsedSeconds,
  computeMonopolySummary,
  createBotAnswerSubmission,
  createMonopolyGameState,
  executeBuildMonument,
  executeMonopolyRoll,
  extractMonopolyQuestions,
  getActiveMonopolyPlayer,
  getActiveMonopolyQuestion,
  shouldBotBuildMonument,
  submitMonopolyAnswer,
  togglePauseMonopoly,
  type MonopolyAnswerSubmission,
  type MonopolyConfig,
  type MonopolyGameState,
  type MonopolyOnlineParticipantSeed,
  type MonopolyQuestion,
} from './engine';
import {
  MonopolyParticlePool,
  computeBoardGeometry,
  getTileCenter,
  renderMonopolyBoardFrame,
  type BuildPopAnimationState,
  type DiceRollAnimationState,
  type FlightAnimationState,
  type FloatingReactionBubble,
  type FloatingScorePopup,
  type MonopolyRenderSnapshot,
  type PawnHopAnimationState,
  type SurpriseFlipAnimationState,
} from './monopolyCanvasRenderer';
import {MonopolyLobby} from './MonopolyLobby';
import {MonopolyPodiumView} from './MonopolyPodiumView';
import {MonopolyQuestionPanel} from './MonopolyQuestionPanel';
import {monopolySfx} from './monopolySfx';

const DICE_ROLL_DURATION_MS = 750;
const DICE_REDUCED_DURATION_MS = 180;
const PAWN_HOP_STEP_MS = 220;
const PAWN_REDUCED_STEP_MS = 75;
const FLIGHT_DURATION_MS = 720;
const BUILD_POP_DURATION_MS = 460;
const SURPRISE_FLIP_DURATION_MS = 1250;
const REACTION_BUBBLE_DURATION_MS = 2600;
const SCORE_POPUP_DURATION_MS = 1550;
const ONLINE_TURN_TIMEOUT_SEC = 18;

function getViewportWidthSafe(): number {
  return typeof window !== 'undefined' ? window.innerWidth : 1280;
}

function hasAutostartQueryParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  } catch {
    return false;
  }
}

function makeLocalOnlinePlayerId(): string {
  return `mp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

interface BoardAnimController {
  diceAnim: DiceRollAnimationState;
  hopAnim: PawnHopAnimationState;
  flightAnim: FlightAnimationState;
  buildPop: BuildPopAnimationState | null;
  surpriseFlip: SurpriseFlipAnimationState | null;
  pendingSurpriseFlip: Omit<SurpriseFlipAnimationState, 'active' | 'elapsedMs'> | null;
  reactions: FloatingReactionBubble[];
  scorePopups: FloatingScorePopup[];
  pendingHopPath: number[];
  pendingHopPlayerId: string;
  pendingFlight: {
    playerId: string;
    fromTileIndex: number;
    toTileIndex: number;
  } | null;
  lastStepPlayed: number;
  particles: MonopolyParticlePool;
  boardCssSize: number;
}

function createIdleAnimController(): BoardAnimController {
  return {
    diceAnim: {
      active: false,
      elapsedMs: 0,
      durationMs: DICE_ROLL_DURATION_MS,
      values: [1],
      isDoubleDice: false,
      isSmallStep: false,
      settled: false,
    },
    hopAnim: {
      active: false,
      playerId: '',
      pathTiles: [],
      stepIndex: 0,
      stepElapsedMs: 0,
      stepDurationMs: PAWN_HOP_STEP_MS,
    },
    flightAnim: {
      active: false,
      playerId: '',
      fromTileIndex: 12,
      toTileIndex: 5,
      elapsedMs: 0,
      durationMs: FLIGHT_DURATION_MS,
    },
    buildPop: null,
    surpriseFlip: null,
    pendingSurpriseFlip: null,
    reactions: [],
    scorePopups: [],
    pendingHopPath: [],
    pendingHopPlayerId: '',
    pendingFlight: null,
    lastStepPlayed: -1,
    particles: new MonopolyParticlePool(),
    boardCssSize: 420,
  };
}

export const MonopolyQuizTourGame: React.FC<GameStagePluginProps> = ({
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
  initialPlayMode,
}) => {
  const [viewportWidth, setViewportWidth] = useState<number>(getViewportWidthSafe);
  const [questions, setQuestions] = useState<MonopolyQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState<boolean>(true);
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => gameSfx.isMuted());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );

  const [config, setConfig] = useState<MonopolyConfig>(() => ({
    ...DEFAULT_MONOPOLY_CONFIG,
    playMode:
      initialPlayMode === 'vs_bot' ||
      initialPlayMode === 'local_teams' ||
      (initialPlayMode === 'online_match' && isOnline)
        ? initialPlayMode
        : 'solo',
  }));

  const [gameState, setGameState] = useState<MonopolyGameState | null>(null);
  const [isAnimatingBoard, setIsAnimatingBoard] = useState<boolean>(false);
  const [savedLocally, setSavedLocally] = useState<boolean>(false);
  const [regionToast, setRegionToast] = useState<MonopolyRegionId | null>(null);

  // Bot AI thinking feedback state
  const [botStatusText, setBotStatusText] = useState<string | null>(null);

  // Online Match Session state
  const [onlineDisplayName, setOnlineDisplayName] = useState<string>('Penjelajah');
  const [onlineState, setOnlineState] = useState<OnlineMatchState | null>(null);
  const [onlineBusy, setOnlineBusy] = useState<boolean>(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [lastLocalReactionMs, setLastLocalReactionMs] = useState<number>(0);
  const [onlineTurnSecondsLeft, setOnlineTurnSecondsLeft] = useState<number>(
    ONLINE_TURN_TIMEOUT_SEC,
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<BoardAnimController>(createIdleAnimController());
  const latestStateRef = useRef<MonopolyGameState | null>(null);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const savedSessionRef = useRef<boolean>(false);
  const autostartConsumedRef = useRef<boolean>(false);
  const regionToastTimerRef = useRef<number | null>(null);

  // Online session & reaction dedupe refs
  const localOnlinePlayerIdRef = useRef<string>(makeLocalOnlinePlayerId());
  const onlineSessionRef = useRef<OnlineMatchSessionController | null>(null);
  const onlineUnsubRef = useRef<(() => void) | null>(null);
  const seenReactionAtRef = useRef<Record<string, number>>({});
  const onlineFinishedRef = useRef<boolean>(false);

  latestStateRef.current = gameState;
  reducedMotionRef.current = reducedMotion;

  const spawnReactionBubble = useCallback(
    (playerId: string, reactionId: ChildSafeReactionId) => {
      const def = getChildSafeReaction(reactionId);
      if (!def) return;
      const bubble: FloatingReactionBubble = {
        id: `${playerId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        playerId,
        emoji: def.emoji,
        label: def.label,
        elapsedMs: 0,
        durationMs: REACTION_BUBBLE_DURATION_MS,
      };
      animRef.current.reactions = [
        ...animRef.current.reactions.filter((r) => r.playerId !== playerId),
        bubble,
      ];
    },
    [],
  );

  const spawnScorePopup = useCallback(
    (tileIndex: number, text: string, accentHex: string) => {
      const popup: FloatingScorePopup = {
        id: `pop_${tileIndex}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        tileIndex,
        text,
        accentHex,
        elapsedMs: 0,
        durationMs: SCORE_POPUP_DURATION_MS,
      };
      animRef.current.scorePopups = [
        ...animRef.current.scorePopups.slice(-3),
        popup,
      ];
    },
    [],
  );

  // Guaranteed Online Session Teardown Helper
  const teardownOnlineSession = useCallback(() => {
    onlineUnsubRef.current?.();
    onlineUnsubRef.current = null;
    if (onlineSessionRef.current) {
      onlineSessionRef.current.leave();
      onlineSessionRef.current = null;
    }
    setOnlineState(null);
    setOnlineBusy(false);
    setOnlineError(null);
    onlineFinishedRef.current = false;
  }, []);

  // Ensure an Online Session controller exists
  const ensureOnlineSession = useCallback((): OnlineMatchSessionController => {
    if (onlineSessionRef.current) {
      return onlineSessionRef.current;
    }
    const controller = createOnlineMatchSession({
      gameId: MONOPOLY_GAME_ID,
      localPlayerId: localOnlinePlayerIdRef.current,
      localDisplayName: onlineDisplayName.trim() || 'Penjelajah',
      localAvatarEmoji: getPawnById(config.soloPawnId).emoji,
      packId: activePack?.id,
      defaultBotDifficulty: config.botDifficulty,
    });
    onlineSessionRef.current = controller;
    onlineUnsubRef.current = controller.subscribe((nextOnline) => {
      setOnlineState(nextOnline);
      // Surface incoming child-safe reactions as floating bubbles on the 2.5D board!
      for (const p of nextOnline.players) {
        if (
          p.lastReactionId &&
          p.lastReactionAt &&
          seenReactionAtRef.current[p.playerId] !== p.lastReactionAt
        ) {
          seenReactionAtRef.current[p.playerId] = p.lastReactionAt;
          spawnReactionBubble(p.playerId, p.lastReactionId);
        }
      }
    });
    setOnlineState(controller.getState());
    return controller;
  }, [
    onlineDisplayName,
    config.soloPawnId,
    config.botDifficulty,
    activePack?.id,
    spawnReactionBubble,
  ]);

  // Cleanup audio, timers, and online room on unmount (MANDATORY session.leave())
  useEffect(() => {
    return () => {
      if (regionToastTimerRef.current !== null) {
        window.clearTimeout(regionToastTimerRef.current);
      }
      teardownOnlineSession();
      hybridAudioPlayer.stop();
      if (typeof document !== 'undefined') {
        delete document.body.dataset.state;
      }
    };
  }, [teardownOnlineSession]);

  // Subscribe to global SFX & Motion preferences
  useEffect(() => {
    const unsubSfx = gameSfx.subscribeMute(setSfxMuted);
    const unsubMotion = gameMotion.subscribe(setReducedMotion);
    return () => {
      unsubSfx();
      unsubMotion();
    };
  }, []);

  // Track viewport width smoothly without resetting active game state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Mirror game state to document.body.dataset.state for deterministic inspection
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!gameState) {
      document.body.dataset.state = 'title';
    } else if (gameState.phase === 'finished') {
      document.body.dataset.state = 'gameover';
    } else if (gameState.paused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [gameState]);

  // Load compatible questions when activePack?.id changes
  const activePackId = activePack?.id ?? null;
  useEffect(() => {
    let cancelled = false;
    setLoadingQuestions(true);

    if (!activePackId) {
      setQuestions([]);
      setLoadingQuestions(false);
      return;
    }

    void getQuestionItemsByPack(activePackId)
      .then((records) => {
        if (cancelled) return;
        const extracted = extractMonopolyQuestions(records);
        setQuestions(extracted);
      })
      .catch(() => {
        if (!cancelled) setQuestions([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingQuestions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activePackId]);

  // Online Lobby Handlers
  const handleCreateOnlineRoom = useCallback(() => {
    if (!isOnline) {
      setOnlineError('Koneksi internet diperlukan untuk membuat ruang online.');
      return;
    }
    setOnlineError(null);
    setOnlineBusy(true);
    const session = ensureOnlineSession();
    void session
      .createPrivateRoom()
      .then((res) => {
        if (!res.ok) {
          setOnlineError(res.error ?? 'Gagal membuat ruang privat.');
        }
      })
      .finally(() => setOnlineBusy(false));
  }, [isOnline, ensureOnlineSession]);

  const handleJoinOnlineRoom = useCallback(
    (code: string) => {
      const normalized = normalizeRoomCode(code);
      if (!isValidRoomCode(normalized)) {
        setOnlineError('Kode ruang harus 6 karakter huruf/angka yang valid.');
        return;
      }
      setOnlineError(null);
      setOnlineBusy(true);
      const session = ensureOnlineSession();
      void session
        .joinPrivateRoom(normalized)
        .then((res) => {
          if (!res.ok) {
            setOnlineError(res.error ?? 'Gagal bergabung ke ruang.');
          }
        })
        .finally(() => setOnlineBusy(false));
    },
    [ensureOnlineSession],
  );

  const handleStartQuickMatch = useCallback(() => {
    setOnlineError(null);
    setOnlineBusy(true);
    const session = ensureOnlineSession();
    void session
      .startQuickMatch({
        isOnline,
        fallbackBotDifficulty: config.botDifficulty,
      })
      .then((res) => {
        if (!res.ok) {
          setOnlineError('Gagal memulai Cari Lawan Cepat.');
        }
      })
      .finally(() => setOnlineBusy(false));
  }, [isOnline, config.botDifficulty, ensureOnlineSession]);

  // Start / Restart Local Tour (Solo / Vs Bot / Local Teams)
  const handleStartGame = useCallback(() => {
    if (questions.length === 0) return;
    gameSfx.playClick();
    animRef.current = createIdleAnimController();
    setIsAnimatingBoard(false);
    setSavedLocally(false);
    setBotStatusText(null);
    savedSessionRef.current = false;
    setRegionToast(null);

    const seed = `${activePack?.id ?? 'tour'}_${Date.now().toString(36)}`;
    const nextConfig: MonopolyConfig = {
      ...config,
      roomSeed: seed,
      onlineParticipants:
        config.playMode === 'online_match'
          ? config.onlineParticipants
          : undefined,
    };
    setConfig(nextConfig);
    setGameState(createMonopolyGameState(questions, nextConfig, Date.now()));

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [questions, config, activePack?.id]);

  // Launch Online Match from active Online Room
  const handleLaunchOnlineMatch = useCallback(() => {
    if (questions.length === 0 || !onlineState || !onlineState.roomCode) return;
    const session = onlineSessionRef.current;
    if (!session) return;

    gameSfx.playClick();
    animRef.current = createIdleAnimController();
    setIsAnimatingBoard(false);
    setSavedLocally(false);
    setBotStatusText(null);
    savedSessionRef.current = false;
    onlineFinishedRef.current = false;
    setRegionToast(null);

    const questionIds = questions.map((q) => q.id);
    void session
      .startMatch({
        packId: activePack?.id ?? 'online_pack',
        questionIds,
        totalRounds: questions.length,
      })
      .catch(() => {});

    const latestOnline = session.getState();
    const participants: MonopolyOnlineParticipantSeed[] = latestOnline.players.map(
      (p) => ({
        id: p.playerId,
        name: p.displayName,
        isBot: p.isBot,
        isLocal: p.playerId === latestOnline.localPlayerId,
        botDifficulty: p.isBot ? config.botDifficulty : undefined,
      }),
    );

    const nextConfig: MonopolyConfig = {
      ...config,
      playMode: 'online_match',
      roomSeed: latestOnline.seed || latestOnline.roomCode || 'online-seed',
      onlineRoomCode: latestOnline.roomCode ?? undefined,
      onlineParticipants: participants,
    };
    setConfig(nextConfig);
    setOnlineTurnSecondsLeft(ONLINE_TURN_TIMEOUT_SEC);
    setGameState(createMonopolyGameState(questions, nextConfig, Date.now()));
  }, [questions, onlineState, activePack?.id, config]);

  // Support ?autostart=1 query param for instant start
  useEffect(() => {
    if (
      !loadingQuestions &&
      questions.length > 0 &&
      !gameState &&
      !autostartConsumedRef.current &&
      hasAutostartQueryParam()
    ) {
      autostartConsumedRef.current = true;
      handleStartGame();
    }
  }, [loadingQuestions, questions.length, gameState, handleStartGame]);

  // Persist Session Score & finish Online Match once tour completes
  useEffect(() => {
    if (
      !gameState ||
      gameState.phase !== 'finished' ||
      !activePack ||
      savedSessionRef.current
    ) {
      return;
    }
    savedSessionRef.current = true;
    gameSfx.playPodiumFanfare();

    if (
      gameState.config.playMode === 'online_match' &&
      onlineSessionRef.current &&
      !onlineFinishedRef.current
    ) {
      onlineFinishedRef.current = true;
      void onlineSessionRef.current.finishMatch('completed').catch(() => {});
    }

    const payload = buildMonopolySessionScorePayload({
      state: gameState,
      pack: activePack,
      deviceClass: classifyMonopolyDevice(viewportWidth),
    });

    void saveSessionScore(payload)
      .then(() => {
        setSavedLocally(true);
        return onDataMutated();
      })
      .catch(() => {
        setSavedLocally(false);
      });
  }, [gameState, activePack, viewportWidth, onDataMutated]);

  // Dedicated 60fps Canvas Render Loop + ResizeObserver (Zero React setState per frame!)
  const isPlayingBoardMounted = Boolean(
    gameState && gameState.phase !== 'finished',
  );
  useEffect(() => {
    if (!isPlayingBoardMounted) return;
    const canvas = canvasRef.current;
    const container = canvasBoxRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastDrawMs = 0;

    const syncCanvasSize = () => {
      const cssSize = Math.max(
        220,
        Math.floor(Math.min(container.clientWidth, container.clientHeight)),
      );
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(cssSize * dpr);
      const targetH = Math.round(cssSize * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      animRef.current.boardCssSize = cssSize;
      lastDrawMs = 0;
    };

    syncCanvasSize();
    const observer = new ResizeObserver(syncCanvasSize);
    observer.observe(container);

    let rafId = 0;
    let lastTimeMs = performance.now();

    const frame = (nowMs: number) => {
      const rawDt = (nowMs - lastTimeMs) / 1000;
      lastTimeMs = nowMs;
      const state = latestStateRef.current;
      const dtSec = state?.paused ? 0 : Math.min(Math.max(rawDt, 0), 0.05);
      const dtMs = dtSec * 1000;
      const anim = animRef.current;
      const isReduced = reducedMotionRef.current;

      const hasHighFreqMotion =
        anim.diceAnim.active ||
        anim.hopAnim.active ||
        anim.flightAnim.active ||
        anim.buildPop !== null ||
        (anim.surpriseFlip !== null && anim.surpriseFlip.active) ||
        anim.particles.hasActive();
      const hasReactionMotion =
        anim.reactions.length > 0 || anim.scorePopups.length > 0;

      if (state && !state.paused) {
        // 1. Dice tumble -> transition into Pawn Hop
        if (anim.diceAnim.active) {
          anim.diceAnim.elapsedMs += dtMs;
          if (anim.diceAnim.elapsedMs >= anim.diceAnim.durationMs) {
            anim.diceAnim.active = false;
            anim.diceAnim.settled = true;

            if (anim.diceAnim.isDoubleDice && !isReduced) {
              const cx = anim.boardCssSize * 0.5;
              anim.particles.spawnBurst(cx, cx, 16, 'spark_blue');
            }

            if (anim.pendingHopPath.length >= 2) {
              anim.hopAnim = {
                active: true,
                playerId: anim.pendingHopPlayerId,
                pathTiles: anim.pendingHopPath,
                stepIndex: 0,
                stepElapsedMs: 0,
                stepDurationMs: isReduced
                  ? PAWN_REDUCED_STEP_MS
                  : PAWN_HOP_STEP_MS,
              };
              anim.lastStepPlayed = -1;
            } else {
              setIsAnimatingBoard(false);
            }
          }
        }

        // 2. Step-by-step Parabolic Pawn Hop -> Flight / Surprise Card Flip / Unlock
        if (anim.hopAnim.active) {
          if (anim.lastStepPlayed !== anim.hopAnim.stepIndex) {
            anim.lastStepPlayed = anim.hopAnim.stepIndex;
            monopolySfx.playPawnHop(anim.hopAnim.stepIndex);
            const geo = computeBoardGeometry(anim.boardCssSize);
            const targetTile =
              anim.hopAnim.pathTiles[anim.hopAnim.stepIndex + 1] ?? 0;
            const pt = getTileCenter(targetTile, geo);
            if (!isReduced) {
              anim.particles.spawnBurst(pt.x, pt.y + 8, 5, 'dust');
              if (targetTile === 0) {
                anim.particles.spawnBurst(pt.x, pt.y, 12, 'coin');
                anim.particles.spawnHomingToHud(
                  pt.x,
                  pt.y,
                  anim.boardCssSize - 24,
                  16,
                  8,
                  'coin_fly',
                );
                monopolySfx.playCoinShower();
                anim.scorePopups = [
                  ...anim.scorePopups.slice(-3),
                  {
                    id: `start_${Date.now()}`,
                    tileIndex: 0,
                    text: '+250 🪙 START!',
                    accentHex: '#D97706',
                    elapsedMs: 0,
                    durationMs: SCORE_POPUP_DURATION_MS,
                  },
                ];
              }
            }
          }

          anim.hopAnim.stepElapsedMs += dtMs;
          if (anim.hopAnim.stepElapsedMs >= anim.hopAnim.stepDurationMs) {
            anim.hopAnim.stepElapsedMs = 0;
            anim.hopAnim.stepIndex += 1;

            if (anim.hopAnim.stepIndex >= anim.hopAnim.pathTiles.length - 1) {
              anim.hopAnim.active = false;
              if (anim.pendingFlight) {
                const fl = anim.pendingFlight;
                anim.pendingFlight = null;
                anim.flightAnim = {
                  active: true,
                  playerId: fl.playerId,
                  fromTileIndex: fl.fromTileIndex,
                  toTileIndex: fl.toTileIndex,
                  elapsedMs: 0,
                  durationMs: isReduced ? 200 : FLIGHT_DURATION_MS,
                };
                monopolySfx.playAirportFlight();
              } else {
                // Trigger Gold Surprise Card Flip in Central Plaza if landed on Surprise
                if (anim.pendingSurpriseFlip) {
                  anim.surpriseFlip = {
                    ...anim.pendingSurpriseFlip,
                    active: true,
                    elapsedMs: 0,
                  };
                  anim.pendingSurpriseFlip = null;
                  monopolySfx.playFestivalChime();
                } else if (state.lastLanding && state.lastLanding.coinsDelta > 0) {
                  const isFestival =
                    state.lastLanding.kind === 'city_max_festival';
                  if (isFestival) {
                    monopolySfx.playFestivalChime();
                  } else {
                    monopolySfx.playCoinShower();
                  }
                  if (!isReduced) {
                    const geo = computeBoardGeometry(anim.boardCssSize);
                    const pt = getTileCenter(state.lastLanding.tileIndex, geo);
                    anim.particles.spawnBurst(
                      pt.x,
                      pt.y,
                      isFestival ? 18 : 10,
                      isFestival ? 'star' : 'coin',
                    );
                    anim.particles.spawnHomingToHud(
                      pt.x,
                      pt.y,
                      anim.boardCssSize - 24,
                      16,
                      isFestival ? 9 : 6,
                      'coin_fly',
                    );
                  }
                  anim.scorePopups = [
                    ...anim.scorePopups.slice(-3),
                    {
                      id: `land_${Date.now()}`,
                      tileIndex: state.lastLanding.tileIndex,
                      text:
                        state.lastLanding.kind === 'city_max_festival'
                          ? `🎉 +${state.lastLanding.coinsDelta} 🪙 FESTIVAL!`
                          : `+${state.lastLanding.coinsDelta} 🪙`,
                      accentHex:
                        state.lastLanding.kind === 'city_max_festival'
                          ? '#D97706'
                          : '#0F766E',
                      elapsedMs: 0,
                      durationMs: SCORE_POPUP_DURATION_MS,
                    },
                  ];
                }
                setIsAnimatingBoard(false);
              }
            }
          }
        }

        // 3. Airport / Warp Flight Arc across the Central Plaza
        if (anim.flightAnim.active) {
          anim.flightAnim.elapsedMs += dtMs;
          if (!isReduced && Math.random() < 0.35) {
            const geo = computeBoardGeometry(anim.boardCssSize);
            const fromC = getTileCenter(anim.flightAnim.fromTileIndex, geo);
            const toC = getTileCenter(anim.flightAnim.toTileIndex, geo);
            const t = Math.min(
              1,
              anim.flightAnim.elapsedMs / Math.max(1, anim.flightAnim.durationMs),
            );
            const cx = fromC.x + (toC.x - fromC.x) * t;
            const cy =
              fromC.y +
              (toC.y - fromC.y) * t -
              Math.sin(t * Math.PI) * geo.size * 0.14;
            anim.particles.spawnBurst(cx, cy, 2, 'cloud');
          }
          if (anim.flightAnim.elapsedMs >= anim.flightAnim.durationMs) {
            anim.flightAnim.active = false;
            setIsAnimatingBoard(false);
          }
        }

        // 4. Gold Surprise Card Flip timer
        if (anim.surpriseFlip && anim.surpriseFlip.active) {
          anim.surpriseFlip.elapsedMs += dtMs;
          if (anim.surpriseFlip.elapsedMs >= anim.surpriseFlip.durationMs) {
            anim.surpriseFlip = null;
          }
        }

        // 5. Landmark Build Elastic Pop-in
        if (anim.buildPop) {
          anim.buildPop.elapsedMs += dtMs;
          if (anim.buildPop.elapsedMs >= anim.buildPop.durationMs) {
            anim.buildPop = null;
          }
        }

        // 6. Floating Child-Safe Reaction Bubbles & Score Popups
        if (anim.reactions.length > 0) {
          anim.reactions = anim.reactions
            .map((r) => ({...r, elapsedMs: r.elapsedMs + dtMs}))
            .filter((r) => r.elapsedMs < r.durationMs);
        }
        if (anim.scorePopups.length > 0) {
          anim.scorePopups = anim.scorePopups
            .map((p) => ({...p, elapsedMs: p.elapsedMs + dtMs}))
            .filter((p) => p.elapsedMs < p.durationMs);
        }

        anim.particles.update(dtSec);
      }

      // Render crisp 2.5D frame at full 60fps during high-freq motion, ~22fps for floating reactions, ~10fps idle
      const idleIntervalMs = hasReactionMotion
        ? 45
        : isReduced
          ? 280
          : 100;
      const shouldDraw =
        hasHighFreqMotion ||
        lastDrawMs === 0 ||
        nowMs - lastDrawMs >= idleIntervalMs;

      if (state && shouldDraw) {
        lastDrawMs = nowMs;
        const cssSize = anim.boardCssSize;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const activePlayer = getActiveMonopolyPlayer(state);
        const spotlightIndex = anim.hopAnim.active
          ? (anim.hopAnim.pathTiles[
              Math.min(
                anim.hopAnim.stepIndex + 1,
                anim.hopAnim.pathTiles.length - 1,
              )
            ] ?? activePlayer.tileIndex)
          : anim.flightAnim.active
            ? anim.flightAnim.toTileIndex
            : activePlayer.tileIndex;

        const snapshot: MonopolyRenderSnapshot = {
          themeId: state.config.boardTheme,
          players: state.players,
          activePlayerIndex: state.activePlayerIndex,
          cities: state.cities,
          spotlightTileIndex: spotlightIndex,
          reducedMotion: isReduced,
          diceAnim: anim.diceAnim,
          hopAnim: anim.hopAnim,
          flightAnim: anim.flightAnim,
          buildPop: anim.buildPop,
          surpriseFlip: anim.surpriseFlip,
          reactions: anim.reactions,
          scorePopups: anim.scorePopups,
        };

        renderMonopolyBoardFrame(
          ctx,
          cssSize,
          snapshot,
          anim.particles,
          nowMs / 1000,
        );
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [isPlayingBoardMounted]);

  // Gameplay Actions
  const handleSubmitAnswer = useCallback(
    (submission: MonopolyAnswerSubmission) => {
      setGameState((prev) => {
        if (!prev || prev.phase !== 'question' || prev.paused) return prev;
        const activePlayer = getActiveMonopolyPlayer(prev);
        const activeQuestion = getActiveMonopolyQuestion(prev);
        const next = submitMonopolyAnswer(prev, submission);

        if (next.lastAnswer?.isCorrect) {
          gameSfx.playCorrect();
        } else {
          gameSfx.playWrong();
        }

        // Sync score delta into Online Match session when in online_match mode
        if (
          prev.config.playMode === 'online_match' &&
          onlineSessionRef.current &&
          activeQuestion &&
          next.lastAnswer
        ) {
          const pts = next.lastAnswer.pointsEarned + (next.lastAnswer.isCorrect ? 50 : 0);
          if (activePlayer.isBot) {
            onlineSessionRef.current.recordBotTurnResult({
              roundIndex: prev.currentQuestionIndex,
              questionId: activeQuestion.id,
              isCorrect: next.lastAnswer.isCorrect,
              pointsDelta: pts,
            });
          } else {
            void onlineSessionRef.current
              .submitAnswer({
                roundIndex: prev.currentQuestionIndex,
                questionId: activeQuestion.id,
                isCorrect: next.lastAnswer.isCorrect,
                pointsDelta: pts,
              })
              .catch(() => {});
          }
        }

        return next;
      });
    },
    [],
  );

  const handleRollDice = useCallback(() => {
    if (isAnimatingBoard) return;
    setGameState((prev) => {
      if (!prev || prev.phase !== 'ready_to_roll' || prev.paused) return prev;
      const activePlayer = getActiveMonopolyPlayer(prev);
      const rolled = executeMonopolyRoll(prev);
      const isReduced = reducedMotionRef.current;

      monopolySfx.playDiceTumble(rolled.dice.isDoubleDice);

      const anim = animRef.current;
      anim.surpriseFlip = null;
      anim.diceAnim = {
        active: true,
        elapsedMs: 0,
        durationMs: isReduced
          ? DICE_REDUCED_DURATION_MS
          : DICE_ROLL_DURATION_MS,
        values: rolled.dice.diceValues,
        isDoubleDice: rolled.dice.isDoubleDice,
        isSmallStep: rolled.dice.isSmallStep,
        settled: false,
      };
      anim.pendingHopPlayerId = activePlayer.id;
      anim.pendingHopPath = [rolled.fromTileIndex, ...rolled.pathIndices];

      const landing = rolled.nextState.lastLanding;
      if (
        landing &&
        landing.flightFromIndex !== undefined &&
        landing.flightToIndex !== undefined
      ) {
        anim.pendingFlight = {
          playerId: activePlayer.id,
          fromTileIndex: landing.flightFromIndex,
          toTileIndex: landing.flightToIndex,
        };
      } else {
        anim.pendingFlight = null;
      }

      if (landing?.surpriseCard) {
        anim.pendingSurpriseFlip = {
          durationMs: isReduced ? 400 : SURPRISE_FLIP_DURATION_MS,
          emoji: landing.surpriseCard.emoji,
          title: landing.surpriseCard.title,
          badgeText: landing.surpriseCard.badgeText,
          accentHex: landing.surpriseCard.accentHex,
        };
      } else {
        anim.pendingSurpriseFlip = null;
      }

      setIsAnimatingBoard(true);
      return rolled.nextState;
    });
  }, [isAnimatingBoard]);

  const handleBuildMonument = useCallback(() => {
    if (isAnimatingBoard) return;
    setGameState((prev) => {
      if (!prev || prev.phase !== 'tile_action' || prev.paused) return prev;
      const landingTileIndex = prev.lastLanding?.tileIndex ?? 0;
      const built = executeBuildMonument(prev, Date.now());
      if (built.builtLevel) {
        monopolySfx.playMonumentBuild(built.builtLevel);
        const anim = animRef.current;
        anim.buildPop = {
          tileIndex: landingTileIndex,
          elapsedMs: 0,
          durationMs: BUILD_POP_DURATION_MS,
          level: built.builtLevel,
        };
        spawnScorePopup(
          landingTileIndex,
          built.builtLevel === 3
            ? '★ LV 3 EMAS!'
            : `★ LV ${built.builtLevel} BANGUN!`,
          built.builtLevel === 3 ? '#D97706' : '#0F766E',
        );
        if (!reducedMotionRef.current) {
          const geo = computeBoardGeometry(anim.boardCssSize);
          const pt = getTileCenter(landingTileIndex, geo);
          anim.particles.spawnBurst(
            pt.x,
            pt.y - 6,
            built.builtLevel === 3 ? 20 : 10,
            'star',
          );
          anim.particles.spawnHomingToHud(
            pt.x,
            pt.y - 6,
            anim.boardCssSize - 22,
            16,
            built.builtLevel === 3 ? 10 : 6,
            'star_fly',
          );
        }
      }
      if (built.completedRegion) {
        monopolySfx.playRegionSetFanfare();
        spawnScorePopup(landingTileIndex, '🌟 +300 SET!', '#B45309');
        setRegionToast(built.completedRegion);
        if (regionToastTimerRef.current !== null) {
          window.clearTimeout(regionToastTimerRef.current);
        }
        regionToastTimerRef.current = window.setTimeout(() => {
          setRegionToast(null);
        }, 3500);
      }
      return built.nextState;
    });
  }, [isAnimatingBoard, spawnScorePopup]);

  const handleContinueAfterTile = useCallback(() => {
    if (isAnimatingBoard) return;
    gameSfx.playClick();
    setGameState((prev) => {
      if (!prev || prev.phase !== 'tile_action' || prev.paused) return prev;
      return advanceToNextMonopolyTurn(prev, Date.now());
    });
  }, [isAnimatingBoard]);

  const handleTogglePause = useCallback(() => {
    gameSfx.playClick();
    setGameState((prev) => (prev ? togglePauseMonopoly(prev, Date.now()) : prev));
  }, []);

  const handleBackToLobby = useCallback(() => {
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    animRef.current = createIdleAnimController();
    setIsAnimatingBoard(false);
    setBotStatusText(null);
    if (gameState?.config.playMode === 'online_match') {
      teardownOnlineSession();
    }
    setGameState(null);
  }, [gameState?.config.playMode, teardownOnlineSession]);

  // Send Child-Safe Reaction (Online Match — 1.5s cooldown, zero free-text chat!)
  const handleSendReaction = useCallback(
    (reactionId: ChildSafeReactionId) => {
      const now = Date.now();
      if (now - lastLocalReactionMs < REACTION_COOLDOWN_MS) return;
      setLastLocalReactionMs(now);
      gameSfx.playClick();

      const localPlayer =
        gameState?.players.find((p) => p.isLocal) ?? gameState?.players[0];
      if (localPlayer) {
        spawnReactionBubble(localPlayer.id, reactionId);
      }
      if (onlineSessionRef.current) {
        void onlineSessionRef.current.sendReaction(reactionId).catch(() => {});
      }
    },
    [lastLocalReactionMs, gameState?.players, spawnReactionBubble],
  );

  // ============================================================================
  // ADAPTIVE BOT AI TURN AUTOMATION (`vs_bot` & Online Bot Fallback)
  // Guaranteed timer cancellation on pause, unmount, restart, or phase change!
  // ============================================================================
  const activePlayerForEffect = gameState
    ? getActiveMonopolyPlayer(gameState)
    : null;
  const activeQuestionForEffect = gameState
    ? getActiveMonopolyQuestion(gameState)
    : null;

  useEffect(() => {
    if (
      !gameState ||
      gameState.paused ||
      gameState.phase === 'finished' ||
      !activePlayerForEffect?.isBot
    ) {
      setBotStatusText(null);
      return;
    }

    const isReduced = reducedMotionRef.current;

    // Step 1: Bot answers the active question using adaptiveBotEngine
    if (gameState.phase === 'question' && activeQuestionForEffect) {
      const botDifficulty =
        activePlayerForEffect.botDifficulty ?? gameState.config.botDifficulty;
      const decision = generateGenericBotDecision(
        {
          prompt: activeQuestionForEffect.pertanyaan,
          questionType:
            activeQuestionForEffect.adapterKind === 'boolean'
              ? 'boolean'
              : activeQuestionForEffect.adapterKind === 'group'
                ? 'group'
                : 'pilihan_ganda',
          options:
            activeQuestionForEffect.adapterKind === 'pg_single' ||
            activeQuestionForEffect.adapterKind === 'pg_complex'
              ? activeQuestionForEffect.opsi
              : ['A', 'B'],
          correctAnswer:
            activeQuestionForEffect.adapterKind === 'pg_single'
              ? activeQuestionForEffect.kunci
              : 'A',
        },
        {
          difficulty: botDifficulty,
          roundIndex: gameState.currentQuestionIndex,
          roundTimeLimitMs: isReduced ? 1200 : 3200,
        },
      );

      // Keep pacing snappy & fun in classroom/demo mode
      const tunedDecision = {
        ...decision,
        thinkDurationMs: Math.min(
          decision.thinkDurationMs,
          isReduced ? 550 : 1800,
        ),
        readingMs: Math.min(decision.readingMs, isReduced ? 220 : 750),
      };

      const cancelBot = scheduleBotDecision(tunedDecision, {
        onPhaseChange: (step) => {
          setBotStatusText(`🤖 ${activePlayerForEffect.name}: ${step.message}`);
        },
        onAnswer: (finalDecision) => {
          setBotStatusText(
            `🤖 ${activePlayerForEffect.name} ${
              finalDecision.isCorrect ? 'menjawab tepat!' : 'mencoba menjawab!'
            }`,
          );
          const sub = createBotAnswerSubmission(
            activeQuestionForEffect,
            finalDecision.isCorrect,
          );
          handleSubmitAnswer(sub);
        },
      });

      return () => {
        cancelBot();
      };
    }

    // Step 2: Bot rolls the 3D dice automatically
    if (gameState.phase === 'ready_to_roll' && !isAnimatingBoard) {
      setBotStatusText(`🤖 ${activePlayerForEffect.name} melempar dadu...`);
      const timerId = window.setTimeout(
        () => {
          handleRollDice();
        },
        isReduced ? 260 : 620,
      );
      return () => window.clearTimeout(timerId);
    }

    // Step 3: Bot builds monument (if affordable) or continues turn cleanly
    if (gameState.phase === 'tile_action' && !isAnimatingBoard) {
      const willBuild = shouldBotBuildMonument(gameState);
      setBotStatusText(
        willBuild
          ? `🤖 ${activePlayerForEffect.name} membangun monumen!`
          : `🤖 ${activePlayerForEffect.name} melanjutkan tur...`,
      );
      const timerId = window.setTimeout(
        () => {
          if (willBuild) {
            handleBuildMonument();
          } else {
            handleContinueAfterTile();
          }
        },
        isReduced ? 320 : 880,
      );
      return () => window.clearTimeout(timerId);
    }

    return undefined;
  }, [
    gameState,
    activePlayerForEffect,
    activeQuestionForEffect,
    isAnimatingBoard,
    handleSubmitAnswer,
    handleRollDice,
    handleBuildMonument,
    handleContinueAfterTile,
  ]);

  // ============================================================================
  // ONLINE MATCH 18-SECOND ANTI-HANG TURN TIMER
  // Prevents stalled rooms if a remote player disconnects or forgets to answer
  // ============================================================================
  useEffect(() => {
    if (
      !gameState ||
      gameState.config.playMode !== 'online_match' ||
      gameState.paused ||
      gameState.phase !== 'question' ||
      activePlayerForEffect?.isBot
    ) {
      setOnlineTurnSecondsLeft(ONLINE_TURN_TIMEOUT_SEC);
      return;
    }

    setOnlineTurnSecondsLeft(ONLINE_TURN_TIMEOUT_SEC);
    const intervalId = window.setInterval(() => {
      setOnlineTurnSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          const q = activeQuestionForEffect;
          if (q) {
            const fallbackSub = createBotAnswerSubmission(q, false);
            handleSubmitAnswer(fallbackSub);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [
    gameState?.currentQuestionIndex,
    gameState?.phase,
    gameState?.paused,
    gameState?.config.playMode,
    activePlayerForEffect?.isBot,
    activeQuestionForEffect,
    handleSubmitAnswer,
  ]);

  // Keyboard shortcuts (Space/Enter, 1-4, P/Escape) — disabled during Bot turns or inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const state = latestStateRef.current;
      if (!state) {
        if (
          (e.key === 'Enter' || e.key === ' ') &&
          config.playMode !== 'online_match'
        ) {
          if (questions.length > 0 && !loadingQuestions) {
            e.preventDefault();
            handleStartGame();
          }
        }
        return;
      }

      if (state.phase === 'finished') return;

      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        gameSfx.toggleMuted();
        return;
      }

      if (state.paused) return;
      const curPlayer = getActiveMonopolyPlayer(state);
      if (curPlayer.isBot) return;

      if (state.phase === 'question') {
        const q = getActiveMonopolyQuestion(state);
        if (q && q.adapterKind === 'pg_single') {
          const digit = Number(e.key);
          if (digit >= 1 && digit <= q.opsi.length) {
            e.preventDefault();
            handleSubmitAnswer({kind: 'pg_single', value: q.opsi[digit - 1]});
          }
        }
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (state.phase === 'ready_to_roll' && !isAnimatingBoard) {
          handleRollDice();
        } else if (state.phase === 'tile_action' && !isAnimatingBoard) {
          if (state.lastLanding?.kind === 'city_buildable') {
            handleBuildMonument();
          } else {
            handleContinueAfterTile();
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    config.playMode,
    questions.length,
    loadingQuestions,
    isAnimatingBoard,
    handleStartGame,
    handleTogglePause,
    handleSubmitAnswer,
    handleRollDice,
    handleBuildMonument,
    handleContinueAfterTile,
  ]);

  const summary = useMemo(
    () => (gameState ? computeMonopolySummary(gameState) : null),
    [gameState],
  );

  // 1. LOBBY SCREEN
  if (!gameState) {
    return (
      <MonopolyLobby
        activePack={activePack}
        availablePacks={availablePacks}
        compatibleQuestionCount={questions.length}
        loadingQuestions={loadingQuestions}
        isOnline={isOnline}
        config={config}
        sfxMuted={sfxMuted}
        reducedMotion={reducedMotion}
        childTouchZone={childTouchZone}
        onlineState={onlineState}
        onlineBusy={onlineBusy}
        onlineError={onlineError}
        onlineDisplayName={onlineDisplayName}
        onChangeOnlineDisplayName={setOnlineDisplayName}
        onCreateOnlineRoom={handleCreateOnlineRoom}
        onJoinOnlineRoom={handleJoinOnlineRoom}
        onStartQuickMatch={handleStartQuickMatch}
        onLeaveOnlineRoom={teardownOnlineSession}
        onLaunchOnlineMatch={handleLaunchOnlineMatch}
        onChangeConfig={setConfig}
        onToggleSfx={() => gameSfx.toggleMuted()}
        onToggleReducedMotion={() => gameMotion.toggleReduced()}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        onExitToHub={onExitToHub}
        onStart={handleStartGame}
      />
    );
  }

  // 2. PODIUM / VICTORY SCREEN
  if (gameState.phase === 'finished' && summary) {
    const onlineOutcome =
      gameState.config.playMode === 'online_match' && onlineState
        ? resolveOnlineMatchWinner(onlineState)
        : null;
    const onlineOpponentBadge =
      gameState.config.playMode === 'online_match' &&
      onlineState?.opponentKind === 'bot'
        ? '🤖 Lawan Bot AI'
        : gameState.config.playMode === 'vs_bot'
          ? '🤖 Mode Adu Bot AI'
          : undefined;

    return (
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {!reducedMotion && <GameConfettiCanvas active />}
        <MonopolyPodiumView
          packTitle={activePack?.title ?? 'Paket Nusantara'}
          boardTheme={gameState.config.boardTheme}
          summary={summary}
          durationSeconds={computeMonopolyElapsedSeconds(gameState)}
          savedLocally={savedLocally}
          childTouchZone={childTouchZone}
          onlineWinnerHeading={onlineOutcome?.heading}
          onlineOpponentBadge={onlineOpponentBadge}
          onPlayAgain={
            gameState.config.playMode === 'online_match'
              ? handleLaunchOnlineMatch
              : handleStartGame
          }
          onChangePack={onExitToHub}
          onBackToLobby={handleBackToLobby}
        />
      </div>
    );
  }

  // 3. ACTIVE PLAYING ARENA
  const activePlayer = getActiveMonopolyPlayer(gameState);
  const activePawn = getPawnById(activePlayer.pawnId);
  const activeScore = calculatePlayerTotalScore(activePlayer, gameState.cities);
  const activeQuestion = getActiveMonopolyQuestion(gameState);
  const landing = gameState.lastLanding;
  const currentTile = getTileByIndex(
    activePlayer.tileIndex,
    gameState.config.boardTheme,
  );
  const themeRegionLabels = getRegionLabelsForTheme(gameState.config.boardTheme);
  const isLastQuestion =
    gameState.currentQuestionIndex >= gameState.questions.length - 1;
  const isOnlineMode = gameState.config.playMode === 'online_match';
  const isBotFallbackOnline =
    isOnlineMode && onlineState?.opponentKind === 'bot';

  return (
    <div
      data-testid="monopoly-playing-arena"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F5EFE3]"
    >
      {/* Compact Top HUD Strip */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-1.5 border-b border-[#DFD2BE] bg-[#FFFDF8] px-2.5 sm:h-14 sm:gap-2 sm:px-5 phone-landscape:h-9! phone-landscape:px-2.5!">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm text-white sm:h-8 sm:w-8 sm:rounded-xl sm:text-base"
            style={{backgroundColor: activePlayer.accentHex}}
            aria-hidden="true"
          >
            {activePawn.emoji}
          </span>
          <div className="flex min-w-0 items-center gap-1 text-xs font-bold text-[#475569] sm:gap-1.5 sm:text-sm">
            <span className="truncate font-extrabold text-[#0F172A]">
              {activePlayer.isBot ? '🤖 ' : ''}
              {activePlayer.name}
            </span>
            <span aria-hidden="true">·</span>
            <span
              data-testid="monopoly-hud-progress"
              className="tabular-nums whitespace-nowrap font-bold text-[#0F766E]"
            >
              {gameState.currentQuestionIndex + 1}/{gameState.questions.length}
            </span>
            {isBotFallbackOnline && (
              <span
                data-testid="monopoly-hud-bot-fallback"
                className="hidden rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-extrabold text-[#92400E] sm:inline"
              >
                🤖 Bot AI
              </span>
            )}
          </div>
        </div>

        {/* Live Timer (Online), Coins, Score & Compact Pause/Sound Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {isOnlineMode &&
            gameState.phase === 'question' &&
            !activePlayer.isBot && (
              <div
                data-testid="monopoly-online-timer"
                className={`flex items-center gap-1 text-xs font-extrabold tabular-nums sm:text-sm ${
                  onlineTurnSecondsLeft <= 5
                    ? 'text-[#DC2626]'
                    : 'text-[#6D28D9]'
                }`}
                title="Batas waktu giliran online"
              >
                <Timer className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>{onlineTurnSecondsLeft}d</span>
              </div>
            )}

          <div
            data-testid="monopoly-hud-coins"
            className="flex items-center gap-0.5 text-xs font-extrabold text-[#B45309] tabular-nums sm:gap-1 sm:text-sm"
            title="Koin Wisata"
          >
            <Coins className="h-3.5 w-3.5 shrink-0 text-[#D97706] sm:h-4 sm:w-4" aria-hidden="true" />
            <span>{activePlayer.coins}</span>
          </div>

          <div
            data-testid="monopoly-hud-score"
            className="flex items-center gap-0.5 text-xs font-extrabold text-[#0F766E] tabular-nums sm:gap-1 sm:text-sm"
            title="Skor Total"
          >
            <Trophy className="h-3.5 w-3.5 shrink-0 text-[#0F766E] sm:h-4 sm:w-4" aria-hidden="true" />
            <span>{activeScore.totalScore}</span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            data-testid="monopoly-sfx-toggle-btn"
            aria-label={sfxMuted ? 'Aktifkan suara' : 'Senyapkan suara'}
            onClick={(e) => {
              e.currentTarget.blur();
              gameSfx.toggleMuted();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFD2BE] bg-[#FAF6EE] text-[#334155] hover:bg-[#EFE7D8] sm:h-9 sm:w-9 sm:rounded-xl"
          >
            {sfxMuted ? (
              <VolumeX className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="monopoly-pause-btn"
            aria-label="Jeda permainan"
            onClick={(e) => {
              e.currentTarget.blur();
              handleTogglePause();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFD2BE] bg-[#FAF6EE] text-[#334155] hover:bg-[#EFE7D8] sm:h-9 sm:w-9 sm:rounded-xl"
          >
            <Pause className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Region Set Bonus Celebration Toast */}
      {regionToast && (
        <div
          role="status"
          className="pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2 rounded-2xl border-2 border-[#F59E0B] bg-[#FFFBEB] px-4 py-2 text-center text-xs font-extrabold text-[#92400E] shadow-md sm:text-sm"
        >
          🌟 SET {themeRegionLabels[regionToast].toUpperCase()} SEMPURNA! +300 SKOR!
        </div>
      )}

      {/* Main Responsive Split Arena (Phone Stacked / Phone Landscape & Desktop-IFP 2-Column) */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-2 sm:gap-3 sm:p-4 lg:grid lg:grid-cols-12 lg:gap-5 phone-landscape:grid! phone-landscape:grid-cols-12! phone-landscape:gap-2! phone-landscape:p-1.5!">
        {/* Left/Top: 2.5D 5x5 Board Canvas + Child-Safe Online Reaction Bar */}
        <div className="flex shrink-0 flex-col items-center justify-center gap-1.5 sm:gap-2 lg:col-span-7 lg:min-h-0 lg:flex-1 phone-landscape:col-span-5! phone-landscape:min-h-0! phone-landscape:flex-1! phone-landscape:gap-1!">
          <div
            ref={canvasBoxRef}
            className="relative aspect-square h-[min(90vw,39dvh)] w-[min(90vw,39dvh)] sm:h-[min(78vw,46dvh)] sm:w-[min(78vw,46dvh)] lg:h-[min(100%,76dvh,740px)] lg:w-[min(100%,76dvh,740px)] phone-landscape:h-[min(100%,calc(100dvh-100px),39vw)]! phone-landscape:w-[min(100%,calc(100dvh-100px),39vw)]!"
          >
            <canvas
              ref={canvasRef}
              data-testid="monopoly-board-canvas"
              aria-label={`Papan Monopoli 5x5. Lokasi aktif: ${currentTile.name}.`}
              className="block h-full w-full"
            />
          </div>

          {/* Child-Safe Reaction Bar (Online Match Only — Zero Free-Text Chat!) */}
          {isOnlineMode && (
            <div
              data-testid="monopoly-reaction-bar"
              className="flex max-w-full flex-nowrap items-center justify-start gap-1.5 overflow-x-auto px-1 sm:flex-wrap sm:justify-center sm:overflow-visible"
              aria-label="Reaksi positif ramah anak"
            >
              {CHILD_SAFE_REACTIONS.map((rx) => (
                <button
                  key={rx.id}
                  type="button"
                  data-testid={`monopoly-reaction-${rx.id}`}
                  onClick={() => handleSendReaction(rx.id)}
                  className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-xl border border-[#DFD2BE] bg-[#FFFDF8] px-2 text-[11px] font-extrabold text-[#1E293B] shadow-2xs transition-transform hover:bg-[#FFFBEB] active:scale-95 whitespace-nowrap sm:min-h-[34px] sm:px-2.5 sm:text-xs"
                >
                  <span aria-hidden="true">{rx.emoji}</span>
                  <span>{rx.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right/Bottom: Standings Strip + Active Question / Bot Thinking / Tile Action */}
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-2xl border border-[#DFD2BE] bg-[#FFFDF8] p-2.5 shadow-xs sm:gap-2.5 sm:rounded-3xl sm:p-4 lg:col-span-5 phone-landscape:col-span-7! phone-landscape:gap-1.5! phone-landscape:rounded-2xl! phone-landscape:p-2!">
          {/* Multi-Player Standings Bar (2-4 Teams / Vs Bot / Online Match) */}
          {gameState.players.length > 1 && (
            <div
              data-testid="monopoly-team-scoreboard"
              className="grid shrink-0 grid-cols-2 gap-1 border-b border-[#ECE2D0] pb-1.5 sm:grid-cols-4 sm:gap-1.5 sm:pb-2.5 lg:grid-cols-2 phone-landscape:grid-cols-2! phone-landscape:gap-1! phone-landscape:pb-1!"
            >
              {gameState.players.map((p, idx) => {
                const isTurn = idx === gameState.activePlayerIndex;
                const pawn = getPawnById(p.pawnId);
                const pScore = calculatePlayerTotalScore(p, gameState.cities);
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1 text-[11px] sm:gap-1.5 sm:rounded-xl sm:px-2.5 sm:py-1.5 sm:text-xs ${
                      isTurn
                        ? 'border-[#D97706] bg-[#FFFBEB]'
                        : 'border-[#EAE0D0] bg-white'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                      <span aria-hidden="true">{pawn.emoji}</span>
                      <span className="truncate font-extrabold text-[#1E293B]">
                        {p.isBot ? '🤖 ' : ''}
                        {p.name}
                      </span>
                    </div>
                    <span className="shrink-0 font-extrabold text-[#0F766E] tabular-nums">
                      {pScore.totalScore}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Active Bot Turn Status Banner */}
          {activePlayer.isBot ? (
            <div
              data-testid="monopoly-bot-turn-panel"
              className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB] p-5 text-center"
            >
              <span
                className="flex h-16 w-16 items-center justify-center rounded-full border-2 text-3xl"
                style={{
                  backgroundColor: activePawn.bgSoftHex,
                  borderColor: activePawn.accentHex,
                }}
                aria-hidden="true"
              >
                {activePawn.emoji}
              </span>
              <div className="flex items-center gap-2 text-base font-extrabold text-[#92400E]">
                <Bot className="h-5 w-5" aria-hidden="true" />
                <span>Giliran {activePlayer.name}</span>
              </div>
              <p
                data-testid="monopoly-bot-status-text"
                className="max-w-xs text-sm font-bold text-[#78350F]"
              >
                {botStatusText ?? `🤖 ${activePlayer.name} sedang bersiap...`}
              </p>
              {activeQuestion && gameState.phase === 'question' && (
                <div className="mt-1 line-clamp-2 max-w-sm rounded-xl border border-[#FDE68A] bg-white/80 px-3 py-2 text-xs font-semibold text-[#475569]">
                  “<MathTextRenderer text={activeQuestion.pertanyaan} />”
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Phase A & B: Human Question + Post-Answer Roll CTA */}
              {(gameState.phase === 'question' ||
                gameState.phase === 'ready_to_roll') &&
                activeQuestion && (
                  <MonopolyQuestionPanel
                    question={activeQuestion}
                    questionNumber={gameState.currentQuestionIndex + 1}
                    totalQuestions={gameState.questions.length}
                    activePlayerName={activePlayer.name}
                    activePlayerEmoji={activePawn.emoji}
                    activePlayerAccentHex={activePlayer.accentHex}
                    activePlayerStreak={activePlayer.streak}
                    feedback={gameState.lastAnswer}
                    childTouchZone={childTouchZone}
                    isOnline={isOnline}
                    isAnimatingDice={isAnimatingBoard}
                    companionSpeakerActive={companionSpeakerActive}
                    onCompanionAudioDispatch={onCompanionAudioDispatch}
                    onSubmitAnswer={handleSubmitAnswer}
                    onRollDice={handleRollDice}
                  />
                )}

              {/* Phase C: Board Rolling / Hopping -> Destination Action Card */}
              {gameState.phase === 'tile_action' && landing && (
                <div
                  data-testid="monopoly-tile-action-panel"
                  className="flex min-h-0 flex-1 flex-col justify-between gap-3"
                >
                  {isAnimatingBoard ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 rounded-2xl border border-[#EAE0D0] bg-[#FAF6EE] p-5 text-center">
                      <Sparkles
                        className="h-8 w-8 text-[#D97706]"
                        aria-hidden="true"
                      />
                      <p className="font-display text-lg font-extrabold text-[#1E293B]">
                        {gameState.lastDice?.isDoubleDice
                          ? '⚡ Dadu Ganda Meluncur!'
                          : 'Pion Melompat Menuju Tujuan...'}
                      </p>
                      <p className="text-xs font-semibold text-[#526071]">
                        Perhatikan papan 5×5 di samping!
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
                        {/* Destination Banner */}
                        <div className="overflow-hidden rounded-2xl border-2 border-[#DFD2BE] bg-white">
                          <div
                            className="flex items-center justify-between px-4 py-2 text-xs font-extrabold text-white"
                            style={{backgroundColor: currentTile.regionColorHex}}
                          >
                            <span>
                              {currentTile.regionName ?? 'Lokasi Spesial'}
                            </span>
                            <span>
                              {currentTile.kind === 'city'
                                ? LANDMARK_LEVEL_LABELS[
                                    gameState.cities[currentTile.index]?.level ??
                                      0
                                  ]
                                : currentTile.shortName}
                            </span>
                          </div>

                          <div className="p-4">
                            <div className="flex items-start gap-3">
                              <span className="text-3xl" aria-hidden="true">
                                {currentTile.emoji}
                              </span>
                              <div className="min-w-0 flex-1">
                                <h3
                                  data-testid="monopoly-landing-headline"
                                  className="font-display text-base font-extrabold text-[#0F172A] sm:text-lg"
                                >
                                  {landing.headline}
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed font-semibold text-[#475569] sm:text-sm">
                                  {landing.detail}
                                </p>
                              </div>
                            </div>

                            {landing.lapsAwardedOnMove > 0 && (
                              <div className="mt-3 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-2 text-xs font-extrabold text-[#92400E]">
                                🏁 Melewati Start! +{landing.lapsAwardedOnMove * 250} 🪙 &amp; +{landing.lapsAwardedOnMove} Bintang Putaran!
                              </div>
                            )}

                            {landing.surpriseCard && (
                              <div className="mt-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2 text-xs font-bold text-[#5B21B6]">
                                {landing.surpriseCard.emoji}{' '}
                                <span className="font-extrabold">
                                  {landing.surpriseCard.title}
                                </span>{' '}
                                — {landing.surpriseCard.badgeText}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Quick Monument Economy Summary */}
                        <div className="flex items-center justify-between rounded-2xl border border-[#EAE0D0] bg-[#FAF6EE] px-4 py-2.5 text-xs font-bold text-[#475569]">
                          <span className="flex items-center gap-1.5">
                            <Landmark
                              className="h-4 w-4 text-[#0F766E]"
                              aria-hidden="true"
                            />
                            <span>
                              Monumen {activePlayer.name}:{' '}
                              {activeScore.landmarksCount}
                            </span>
                          </span>
                          <span className="font-extrabold text-[#B45309] tabular-nums">
                            Saldo: {activePlayer.coins} 🪙
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      {landing.kind === 'city_buildable' ? (
                        <div className="flex shrink-0 flex-col gap-2">
                          <button
                            type="button"
                            data-testid="monopoly-build-btn"
                            onClick={handleBuildMonument}
                            className={`sdp-pressable inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F766E] px-5 text-base font-extrabold text-white shadow-sm hover:bg-[#0D625B] whitespace-nowrap ${
                              childTouchZone
                                ? 'min-h-[70px] sm:min-h-[80px]'
                                : 'min-h-[60px]'
                            }`}
                          >
                            <Hammer
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {landing.nextLevel === 1
                                ? `BANGUN MONUMEN! (${landing.buildCost} 🪙)`
                                : `UPGRADE LV ${landing.nextLevel}! (${landing.buildCost} 🪙)`}
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid="monopoly-skip-build-btn"
                            onClick={handleContinueAfterTile}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8C7B2] bg-white px-4 text-xs font-extrabold text-[#475569] hover:bg-[#FAF6EE]"
                          >
                            <span>Lewati &amp; Simpan Koin</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="monopoly-continue-btn"
                          onClick={handleContinueAfterTile}
                          className={`sdp-pressable inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 text-base font-extrabold text-white shadow-sm hover:bg-[#1E40AF] whitespace-nowrap ${
                            childTouchZone
                              ? 'min-h-[70px] sm:min-h-[80px]'
                              : 'min-h-[60px]'
                          }`}
                        >
                          <span>
                            {isLastQuestion
                              ? 'Lihat Podium & Koleksi Monumen!'
                              : landing.kind === 'city_insufficient_coins'
                                ? 'Lanjut Putaran + Simpan Koin'
                                : 'Lanjut ke Soal Berikutnya'}
                          </span>
                          <ArrowRight
                            className="h-5 w-5 shrink-0"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {/* Subtle Desktop Keyboard Control Hint (borderless single line) */}
          <p className="hidden shrink-0 items-center justify-center gap-1.5 pt-0.5 text-[11px] font-semibold text-[#64748B] lg:flex">
            <span>1–4 Jawab</span>
            <span aria-hidden="true">·</span>
            <span>Spasi/Enter Aksi</span>
            <span aria-hidden="true">·</span>
            <span>P Jeda</span>
            <span aria-hidden="true">·</span>
            <span>M Suara</span>
          </p>
        </div>
      </div>

      {/* Focused Pause Modal Overlay (No backdrop-blur over live canvas!) */}
      {gameState.paused && (
        <div
          data-testid="monopoly-pause-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Permainan Dijeda"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#0F172A]/70 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#DFD2BE] bg-[#FFFDF8] p-6 text-center shadow-xl">
            <h2 className="font-display text-2xl font-extrabold text-[#1E293B]">
              Tur Dijeda
            </h2>
            <p className="mt-1 text-sm font-medium text-[#526071]">
              Soal {gameState.currentQuestionIndex + 1}/{gameState.questions.length} ·{' '}
              {activePlayer.name} ({activePlayer.coins} 🪙)
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="monopoly-resume-btn"
                onClick={handleTogglePause}
                className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#0F766E] px-5 text-sm font-extrabold text-white hover:bg-[#0D625B]"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Lanjutkan Tur</span>
              </button>

              <button
                type="button"
                data-testid="monopoly-pause-motion-btn"
                aria-pressed={reducedMotion}
                onClick={() => gameMotion.toggleReduced()}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[#D8C7B2] bg-white px-5 text-xs font-extrabold text-[#334155] hover:bg-[#FAF6EE]"
              >
                <span>
                  Kurangi Animasi: {reducedMotion ? 'Aktif (Instan)' : 'Nonaktif (60fps)'}
                </span>
              </button>

              {!isOnlineMode && (
                <button
                  type="button"
                  data-testid="monopoly-restart-btn"
                  onClick={handleStartGame}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#D8C7B2] bg-white px-5 text-sm font-extrabold text-[#1E293B] hover:bg-[#FAF6EE]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Ulangi dari Awal</span>
                </button>
              )}

              <button
                type="button"
                data-testid="monopoly-pause-lobby-btn"
                onClick={handleBackToLobby}
                className="inline-flex min-h-[46px] items-center justify-center rounded-2xl border border-[#E6DAC8] bg-[#FAF6EE] px-5 text-xs font-extrabold text-[#475569] hover:bg-[#EFE7D8]"
              >
                {isOnlineMode
                  ? 'Keluar Ruangan & Kembali ke Lobby'
                  : 'Kembali ke Lobby Pengaturan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
