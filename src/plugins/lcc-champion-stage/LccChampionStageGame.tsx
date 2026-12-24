import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  createOnlineMatchSession,
  gameMotion,
  gameSfx,
  getChildSafeReaction,
  getPackWithUniversalItems,
  saveSessionScore,
  type ChildSafeReactionId,
  type GameStagePluginProps,
  type OnlineMatchSessionController,
  type OnlineMatchState,
  type UniversalQuestionItem,
} from '../../sdk';
import {
  buildAutoSplitDecks,
  buildOfficialEnvelopeDecks,
  buildSmartMultiPackAssignment,
  isPackCompatibleWithLcc,
  isValidLccQuestionItem,
  loadEnvelopePackSourcesFromDb,
  loadLccPackValidCountMap,
  type BuiltLccMatchDecks,
  type EnvelopePackSource,
} from './multiPackLoader';
import {
  buildLccSessionScorePayload,
  createDefaultLccConfig,
  createLccMatchState,
  getRankedTeams,
  type LccMatchConfig,
  type LccMatchState,
} from './engine';
import {syncOnlineOpponentIntoLccState} from './lccBotAndOnline';
import {LccArena} from './LccArena';
import {LccChampionPodium} from './LccChampionPodium';
import {LccLobby} from './LccLobby';

type LccScreenView = 'lobby' | 'arena' | 'podium';

interface OnlineReactionToastState {
  emoji: string;
  label: string;
  senderName: string;
}

/**
 * Main Plugin Entry for Game 28 (Platinum Stage):
 * Panggung Juara Cerdas Cermat 3D! (`lcc_champion_stage`).
 *
 * Orchestrates:
 * - Committee & Player Broadcast Lobby (Auto-Split + Official Multi-Envelope Configurator + Presets)
 * - Full 6-Digit Online Duel & Quick Match + Honest Bot AI Fallback + Child-Safe Reactions
 * - Live Three.js 3D TV Studio Arena (3 Rounds + 3D Envelope Picker + Real-Time Bot AI + Tie-Breaker + Jury Controls)
 * - Custom 1–7 Team Champion Podium + Sanitized `saveSessionScore` persistence
 */
export const LccChampionStageGame: React.FC<GameStagePluginProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  onDataMutated,
  childTouchZone = false,
  isOnline = true,
  initialPlayMode,
  teacherProfile,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
}) => {
  const [view, setView] = useState<LccScreenView>('lobby');
  const [config, setConfig] = useState<LccMatchConfig>(() =>
    createDefaultLccConfig(initialPlayMode ?? 'local_teams'),
  );
  const [sourceMode, setSourceMode] = useState<
    'auto_split' | 'official_envelopes'
  >('auto_split');

  // Official Multi-Envelope selected pack IDs
  const [wajibPackIds, setWajibPackIds] = useState<string[]>([]);
  const [lemparanPackIds, setLemparanPackIds] = useState<string[]>([]);
  const [rebutanPackId, setRebutanPackId] = useState<string | null>(null);
  const [shuffleNonce, setShuffleNonce] = useState<number>(0);
  const [packValidCounts, setPackValidCounts] = useState<Record<string, number>>(
    {},
  );
  const [packValidCountsReady, setPackValidCountsReady] =
    useState<boolean>(false);
  const hasAutoSelectedSourceModeRef = useRef<boolean>(false);

  // Loaded pack items
  const [activePackItems, setActivePackItems] = useState<
    UniversalQuestionItem[]
  >([]);
  const [envelopeSources, setEnvelopeSources] = useState<{
    wajib: EnvelopePackSource[];
    lemparan: EnvelopePackSource[];
    rebutan: EnvelopePackSource | null;
  }>({wajib: [], lemparan: [], rebutan: null});
  const [loadingPacks, setLoadingPacks] = useState<boolean>(true);

  // Live Match State
  const [matchState, setMatchState] = useState<LccMatchState | null>(null);
  const savedMatchKeyRef = useRef<string | null>(null);

  // Online Match Controller State (6-digit room, Quick Match, honest Bot fallback, child-safe reactions)
  const localPlayerIdRef = useRef<string>(
    `lcc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  );
  const onlineSessionRef = useRef<OnlineMatchSessionController | null>(null);
  const lastReactionAtRef = useRef<Record<string, number>>({});
  const reactionToastTimerRef = useRef<number | null>(null);
  const onlineRoundIdxRef = useRef<number>(0);

  const [onlineDisplayName, setOnlineDisplayName] = useState<string>(() => {
    const raw = teacherProfile?.activeClassName?.trim() || 'Regu Garuda';
    return raw.slice(0, 16);
  });
  const [onlineState, setOnlineState] = useState<OnlineMatchState | null>(null);
  const [onlineBusy, setOnlineBusy] = useState<boolean>(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineReactionToast, setOnlineReactionToast] =
    useState<OnlineReactionToastState | null>(null);

  // Shared SDK SFX & Motion preferences
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => gameSfx.isMuted());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );

  // Latest refs for async OnlineMatchSession callbacks
  const configRef = useRef<LccMatchConfig>(config);
  configRef.current = config;
  const viewRef = useRef<LccScreenView>(view);
  viewRef.current = view;

  useEffect(() => {
    const unsubSfx = gameSfx.subscribeMute(setSfxMuted);
    const unsubMotion = gameMotion.subscribe(setReducedMotion);
    return () => {
      unsubSfx();
      unsubMotion();
    };
  }, []);

  // Guaranteed cleanup on unmount: leave any active Online Match channel & clear toast timers
  useEffect(() => {
    return () => {
      if (onlineSessionRef.current) {
        onlineSessionRef.current.leave();
        onlineSessionRef.current = null;
      }
      if (reactionToastTimerRef.current !== null) {
        window.clearTimeout(reactionToastTimerRef.current);
        reactionToastTimerRef.current = null;
      }
    };
  }, []);

  // Leave active online room if user switches playMode away from online_match
  useEffect(() => {
    if (config.playMode !== 'online_match' && onlineSessionRef.current) {
      onlineSessionRef.current.leave();
      onlineSessionRef.current = null;
      setOnlineState(null);
      setOnlineError(null);
      setOnlineBusy(false);
    }
  }, [config.playMode]);

  // Load exact LCC-valid item counts for every pack in Bank Soal
  useEffect(() => {
    if (availablePacks.length === 0) {
      setPackValidCounts({});
      setPackValidCountsReady(true);
      return;
    }
    let active = true;
    setPackValidCountsReady(false);
    void loadLccPackValidCountMap(availablePacks).then((counts) => {
      if (!active) return;
      setPackValidCounts(counts);
      setPackValidCountsReady(true);
    });
    return () => {
      active = false;
    };
  }, [availablePacks]);

  // Auto-enable Official Multi-Envelope mode once when >= 2 compatible packs exist in Lomba Panggung
  useEffect(() => {
    if (
      hasAutoSelectedSourceModeRef.current ||
      !packValidCountsReady ||
      availablePacks.length === 0
    ) {
      return;
    }
    hasAutoSelectedSourceModeRef.current = true;
    const compatibleCount = availablePacks.filter((p) =>
      isPackCompatibleWithLcc(p, packValidCounts[p.id]),
    ).length;
    if (config.playMode === 'local_teams' && compatibleCount >= 2) {
      setSourceMode('official_envelopes');
    }
  }, [availablePacks, config.playMode, packValidCounts, packValidCountsReady]);

  // Ensure multi-envelope pack defaults stay filled cleanly with distinct LCC-compatible packs
  useEffect(() => {
    if (!packValidCountsReady) return;
    const fallbackId = activePack?.id ?? availablePacks[0]?.id ?? '';
    if (!fallbackId) return;
    const existingPackIds = new Set(availablePacks.map((p) => p.id));
    const smart = buildSmartMultiPackAssignment({
      availablePacks,
      teamCount: config.teamCount,
      strategy: 'distinct_auto',
      activePackId: activePack?.id,
      packValidCounts,
      maxSlots: 7,
    });
    const isUsableExisting = (id: string | null | undefined): id is string =>
      Boolean(id && existingPackIds.has(id) && (packValidCounts[id] ?? 1) > 0);

    setWajibPackIds((prev) =>
      Array.from({length: 7}).map((_, i) =>
        isUsableExisting(prev[i])
          ? prev[i]
          : (smart.wajibPackIds[i] || fallbackId),
      ),
    );
    setLemparanPackIds((prev) =>
      Array.from({length: 7}).map((_, i) =>
        isUsableExisting(prev[i])
          ? prev[i]
          : (smart.lemparanPackIds[i] || fallbackId),
      ),
    );
    setRebutanPackId((prev) =>
      isUsableExisting(prev) ? prev : (smart.rebutanPackId || fallbackId),
    );
  }, [
    activePack?.id,
    availablePacks,
    config.teamCount,
    packValidCounts,
    packValidCountsReady,
  ]);

  // Load active pack items for Auto-Split mode
  useEffect(() => {
    let active = true;
    if (!activePack) {
      setActivePackItems([]);
      setLoadingPacks(false);
      return;
    }
    setLoadingPacks(true);
    void getPackWithUniversalItems(activePack.id)
      .then((res) => {
        if (!active) return;
        setActivePackItems((res?.items ?? []).filter(isValidLccQuestionItem));
        setLoadingPacks(false);
      })
      .catch(() => {
        if (!active) return;
        setActivePackItems([]);
        setLoadingPacks(false);
      });
    return () => {
      active = false;
    };
  }, [activePack]);

  // Load multi-pack sources when in Official Envelopes mode
  useEffect(() => {
    if (sourceMode !== 'official_envelopes') return;
    let active = true;
    const count = Math.max(3, Math.min(7, config.teamCount));
    const wIds = wajibPackIds.slice(0, count);
    const lIds = lemparanPackIds.slice(0, count);
    const rId = rebutanPackId ?? activePack?.id ?? '';

    setLoadingPacks(true);
    void Promise.all([
      loadEnvelopePackSourcesFromDb(wIds, availablePacks),
      loadEnvelopePackSourcesFromDb(lIds, availablePacks),
      rId
        ? loadEnvelopePackSourcesFromDb([rId], availablePacks)
        : Promise.resolve([]),
    ])
      .then(([wajib, lemparan, rebArr]) => {
        if (!active) return;
        setEnvelopeSources({
          wajib,
          lemparan,
          rebutan: rebArr[0] ?? null,
        });
        setLoadingPacks(false);
      })
      .catch(() => {
        if (!active) return;
        setEnvelopeSources({wajib: [], lemparan: [], rebutan: null});
        setLoadingPacks(false);
      });

    return () => {
      active = false;
    };
  }, [
    sourceMode,
    config.teamCount,
    wajibPackIds,
    lemparanPackIds,
    rebutanPackId,
    activePack?.id,
    availablePacks,
  ]);

  // Build preview decks deterministically for Lobby warnings & launch
  const supportsOfficialEnvelopes =
    config.playMode === 'local_teams' || config.playMode === 'vs_bot';

  const previewDecks: BuiltLccMatchDecks | null = useMemo(() => {
    if (sourceMode === 'official_envelopes' && supportsOfficialEnvelopes) {
      return buildOfficialEnvelopeDecks({
        wajibSources: envelopeSources.wajib,
        lemparanSources: envelopeSources.lemparan,
        rebutanSource: envelopeSources.rebutan,
        teamCount: config.teamCount,
        scaleId: config.scaleId,
        answerMethod: config.answerMethod,
        shuffleOrder: shuffleNonce > 0,
        seed: `lcc-official-${shuffleNonce}`,
      });
    }

    if (!activePack) return null;
    return buildAutoSplitDecks({
      packId: activePack.id,
      packTitle: activePack.title,
      items: activePackItems,
      teamCount: config.teamCount,
      scaleId: config.scaleId,
      answerMethod: config.answerMethod,
      seed: `lcc-auto-${activePack.id}-${shuffleNonce}`,
    });
  }, [
    sourceMode,
    supportsOfficialEnvelopes,
    config.teamCount,
    config.scaleId,
    config.answerMethod,
    envelopeSources,
    activePack,
    activePackItems,
    shuffleNonce,
  ]);

  const previewDecksRef = useRef<BuiltLccMatchDecks | null>(previewDecks);
  previewDecksRef.current = previewDecks;

  // Launch helper shared by local, vs_bot, solo, and online_match
  const launchMatchWithConfig = useCallback(
    (overrideConfig?: LccMatchConfig, seedOverride?: string) => {
      const targetCfg = overrideConfig ?? configRef.current;
      let targetDecks = previewDecksRef.current;

      if (seedOverride && activePack) {
        targetDecks = buildAutoSplitDecks({
          packId: activePack.id,
          packTitle: activePack.title,
          items: activePackItems,
          teamCount: targetCfg.teamCount,
          scaleId: targetCfg.scaleId,
          answerMethod: targetCfg.answerMethod,
          seed: seedOverride,
        });
      }

      if (!targetDecks || targetDecks.totalQuestionsPrepared === 0) return;
      const fresh = createLccMatchState(targetCfg, targetDecks, Date.now());
      savedMatchKeyRef.current = null;
      onlineRoundIdxRef.current = 0;
      setMatchState(fresh);
      setView('arena');
    },
    [activePack, activePackItems],
  );

  const handleStartMatch = useCallback(() => {
    launchMatchWithConfig();
  }, [launchMatchWithConfig]);

  // Show temporary Child-Safe Reaction toast on top-right of 3D stage
  const triggerReactionToast = useCallback(
    (toast: OnlineReactionToastState) => {
      setOnlineReactionToast(toast);
      if (reactionToastTimerRef.current !== null) {
        window.clearTimeout(reactionToastTimerRef.current);
      }
      reactionToastTimerRef.current = window.setTimeout(() => {
        setOnlineReactionToast(null);
        reactionToastTimerRef.current = null;
      }, 2600);
    },
    [],
  );

  // Create & subscribe to SDK OnlineMatchSessionController
  const ensureOnlineSession = useCallback((): OnlineMatchSessionController => {
    if (onlineSessionRef.current) {
      onlineSessionRef.current.leave();
      onlineSessionRef.current = null;
    }
    lastReactionAtRef.current = {};

    const session = createOnlineMatchSession({
      gameId: 'lcc_champion_stage',
      localPlayerId: localPlayerIdRef.current,
      localDisplayName: onlineDisplayName.trim().slice(0, 16) || 'Regu Garuda',
      localAvatarEmoji: '🎙️',
      packId: activePack?.id ?? null,
      defaultBotDifficulty: configRef.current.botDifficulty,
      quickMatchBucket: activePack?.phase ?? 'general',
    });

    session.subscribe((next) => {
      setOnlineState(next);

      // 1. Display incoming/outgoing Child-Safe Preset Reactions (zero free-text)
      for (const p of next.players) {
        if (
          p.lastReactionId &&
          p.lastReactionAt &&
          p.lastReactionAt > (lastReactionAtRef.current[p.playerId] ?? 0)
        ) {
          lastReactionAtRef.current[p.playerId] = p.lastReactionAt;
          const reaction = getChildSafeReaction(p.lastReactionId);
          triggerReactionToast({
            emoji: reaction.emoji,
            label: reaction.label,
            senderName: p.displayName,
          });
        }
      }

      // 2. Auto-launch synced 2-podium match when room transitions to playing
      if (
        next.status === 'playing' &&
        configRef.current.playMode === 'online_match' &&
        viewRef.current === 'lobby'
      ) {
        const localP = next.players.find(
          (p) => p.playerId === localPlayerIdRef.current,
        );
        const oppP = next.players.find(
          (p) => p.playerId !== localPlayerIdRef.current,
        );
        const isBotOpp = next.opponentKind === 'bot';
        const mergedCfg: LccMatchConfig = {
          ...configRef.current,
          playMode: 'online_match',
          teamCount: 2,
          scaleId: 'online_mini',
          buzzerOpenMode: 'auto_500ms',
          enableStageEnvelopePick: false,
          onlineOpponentIsBot: isBotOpp,
          teamNames: [
            (localP?.displayName ?? onlineDisplayName.trim()) || 'Tim Kamu',
            oppP?.displayName ?? (isBotOpp ? 'SapaBot AI' : 'Tim Lawan'),
          ],
        };
        setConfig(mergedCfg);
        configRef.current = mergedCfg;
        launchMatchWithConfig(mergedCfg, `lcc-online-${next.seed || next.roomCode}`);
      }

      // 3. Sync real human online opponent score into Podium #2 live
      if (
        next.status === 'playing' &&
        next.opponentKind === 'human' &&
        viewRef.current === 'arena'
      ) {
        const oppP = next.players.find(
          (p) => p.playerId !== localPlayerIdRef.current,
        );
        if (oppP) {
          setMatchState((prev) =>
            prev
              ? syncOnlineOpponentIntoLccState(prev, {
                  displayName: oppP.displayName,
                  score: oppP.score,
                  correctCount: oppP.correctCount,
                  wrongCount: oppP.incorrectCount,
                })
              : prev,
          );
        }
      }
    });

    onlineSessionRef.current = session;
    return session;
  }, [
    activePack?.id,
    activePack?.phase,
    launchMatchWithConfig,
    onlineDisplayName,
    triggerReactionToast,
  ]);

  const handleLeaveOnlineRoom = useCallback(() => {
    if (onlineSessionRef.current) {
      onlineSessionRef.current.leave();
      onlineSessionRef.current = null;
    }
    setOnlineState(null);
    setOnlineError(null);
    setOnlineBusy(false);
  }, []);

  const handleCreateOnlineRoom = useCallback(async () => {
    if (!isOnline) {
      setOnlineError('Perangkat sedang offline. Gunakan tombol Duel Lawan Bot.');
      return;
    }
    setOnlineBusy(true);
    setOnlineError(null);
    try {
      const session = ensureOnlineSession();
      const res = await session.createPrivateRoom();
      if (!res.ok) {
        setOnlineError(res.error ?? 'Gagal membuat ruang duel.');
      }
    } finally {
      setOnlineBusy(false);
    }
  }, [ensureOnlineSession, isOnline]);

  const handleJoinOnlineRoom = useCallback(
    async (rawCode: string) => {
      if (!isOnline) {
        setOnlineError('Perangkat sedang offline.');
        return;
      }
      setOnlineBusy(true);
      setOnlineError(null);
      try {
        const session = ensureOnlineSession();
        const res = await session.joinPrivateRoom(rawCode);
        if (!res.ok) {
          setOnlineError(res.error ?? 'Kode ruang tidak ditemukan atau tidak valid.');
        }
      } finally {
        setOnlineBusy(false);
      }
    },
    [ensureOnlineSession, isOnline],
  );

  const handleQuickMatchOnline = useCallback(async () => {
    setOnlineBusy(true);
    setOnlineError(null);
    try {
      const session = ensureOnlineSession();
      await session.startQuickMatch({
        timeoutMs: 8000,
        fallbackBotDifficulty: configRef.current.botDifficulty,
        isOnline,
      });
    } finally {
      setOnlineBusy(false);
    }
  }, [ensureOnlineSession, isOnline]);

  const handleToggleOnlineReady = useCallback((ready: boolean) => {
    void onlineSessionRef.current?.setReady(ready);
  }, []);

  const handleHostStartOnlineMatch = useCallback(() => {
    const session = onlineSessionRef.current;
    const decks = previewDecksRef.current;
    if (!session || !decks) return;

    const qIds = [
      ...decks.wajibEnvelopes.flatMap((e) => e.questions.map((q) => q.id)),
      ...decks.lemparanEnvelopes.flatMap((e) => e.questions.map((q) => q.id)),
      ...decks.rebutanQuestions.map((q) => q.id),
    ];

    void session.startMatch({
      packId: activePack?.id ?? 'lcc_online_pack',
      questionIds: qIds,
      totalRounds: Math.max(1, qIds.length),
    });
  }, [activePack?.id]);

  const handlePlayOfflineBotFallback = useCallback(() => {
    handleLeaveOnlineRoom();
    const fallbackCfg: LccMatchConfig = {
      ...configRef.current,
      playMode: 'online_match',
      teamCount: 2,
      scaleId: 'online_mini',
      buzzerOpenMode: 'auto_500ms',
      enableStageEnvelopePick: false,
      onlineOpponentIsBot: true,
      teamNames: [
        onlineDisplayName.trim().slice(0, 16) || 'Tim Kamu',
        'SapaBot AI',
      ],
    };
    setConfig(fallbackCfg);
    configRef.current = fallbackCfg;
    launchMatchWithConfig(fallbackCfg, `lcc-offline-duel-${Date.now()}`);
  }, [handleLeaveOnlineRoom, launchMatchWithConfig, onlineDisplayName]);

  const handleSendOnlineReaction = useCallback(
    (reactionId: ChildSafeReactionId) => {
      if (onlineSessionRef.current) {
        void onlineSessionRef.current.sendReaction(reactionId);
      } else {
        // Offline Bot fallback duel still allows local safe cheer reaction!
        const r = getChildSafeReaction(reactionId);
        triggerReactionToast({
          emoji: r.emoji,
          label: r.label,
          senderName: onlineDisplayName.trim() || 'Tim Kamu',
        });
      }
    },
    [onlineDisplayName, triggerReactionToast],
  );

  const handleLocalOnlineAnswer = useCallback(
    (params: {
      questionId: string;
      isCorrect: boolean;
      pointsDelta: number;
      elapsedMs: number;
    }) => {
      const session = onlineSessionRef.current;
      if (!session) return;
      const idx = onlineRoundIdxRef.current;
      onlineRoundIdxRef.current += 1;
      void session.submitAnswer({
        roundIndex: idx,
        questionId: params.questionId,
        isCorrect: params.isCorrect,
        pointsDelta: params.pointsDelta,
        elapsedMs: params.elapsedMs,
      });
    },
    [],
  );

  // Transition to Podium & persist sanitized score once when match finishes
  useEffect(() => {
    if (!matchState || matchState.phase !== 'finished') return;
    if (view !== 'podium') {
      setView('podium');
    }

    if (onlineSessionRef.current) {
      void onlineSessionRef.current.finishMatch('completed');
    }

    const matchKey = String(matchState.startedAtMs);
    if (savedMatchKeyRef.current === matchKey) return;
    savedMatchKeyRef.current = matchKey;

    const payload = buildLccSessionScorePayload(matchState, {
      packageId: activePack?.id ?? 'lcc_multi_envelope',
      grade: activePack?.kelas ?? 'Kelas 4-6',
      phase: activePack?.phase ?? 'C',
      subject: activePack?.subject ?? 'Cerdas Cermat',
    });

    void saveSessionScore({
      ...payload.record,
      id: `lcc_${matchState.startedAtMs}`,
      completed_at: matchState.finishedAtMs ?? Date.now(),
      synced: false,
    })
      .then(() => {
        onDataMutated?.();
      })
      .catch(() => {
        // Non-blocking in restricted storage contexts
      });
  }, [matchState, view, activePack, onDataMutated]);

  const handleFinishEarly = useCallback(() => {
    setMatchState((prev) => {
      if (!prev) return prev;
      const ranked = getRankedTeams(prev);
      const top = ranked[0] ?? null;
      return {
        ...prev,
        phase: 'finished',
        activeQuestion: null,
        lastFeedback: null,
        winnerTeamId: top?.id ?? null,
        finishedAtMs: Date.now(),
        teams: prev.teams.map((t) => ({
          ...t,
          status: t.id === top?.id ? 'winner' : 'idle',
        })),
      };
    });
  }, []);

  const handleBackToLobbyClean = useCallback(() => {
    handleLeaveOnlineRoom();
    setView('lobby');
  }, [handleLeaveOnlineRoom]);

  const handleExitToHubClean = useCallback(() => {
    handleLeaveOnlineRoom();
    onExitToHub?.();
  }, [handleLeaveOnlineRoom, onExitToHub]);

  return (
    <div
      data-testid="lcc-champion-stage-root"
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#060E20]"
    >
      {view === 'lobby' && (
        <LccLobby
          config={config}
          sourceMode={sourceMode}
          wajibPackIds={wajibPackIds}
          lemparanPackIds={lemparanPackIds}
          rebutanPackId={rebutanPackId}
          packValidCounts={packValidCounts}
          envelopesShuffled={shuffleNonce > 0}
          activePack={activePack}
          availablePacks={availablePacks}
          previewDecks={previewDecks}
          loadingPacks={loadingPacks}
          isOnline={isOnline}
          sfxMuted={sfxMuted}
          reducedMotion={reducedMotion}
          onConfigChange={setConfig}
          onSourceModeChange={(nextMode) => {
            hasAutoSelectedSourceModeRef.current = true;
            setSourceMode(nextMode);
          }}
          onEnvelopePacksChange={(next) => {
            if (next.wajibPackIds) setWajibPackIds(next.wajibPackIds);
            if (next.lemparanPackIds) setLemparanPackIds(next.lemparanPackIds);
            if (next.rebutanPackId !== undefined)
              setRebutanPackId(next.rebutanPackId);
          }}
          onAutoFillDistinctPacks={() => {
            const smart = buildSmartMultiPackAssignment({
              availablePacks,
              teamCount: config.teamCount,
              strategy: 'distinct_auto',
              activePackId: activePack?.id,
              packValidCounts,
              maxSlots: 7,
            });
            setWajibPackIds(smart.wajibPackIds);
            setLemparanPackIds(smart.lemparanPackIds);
            setRebutanPackId(smart.rebutanPackId);
            setShuffleNonce(0);
            gameSfx.playClick();
          }}
          onUniformActivePack={() => {
            const smart = buildSmartMultiPackAssignment({
              availablePacks,
              teamCount: config.teamCount,
              strategy: 'uniform_active',
              activePackId: activePack?.id,
              packValidCounts,
              maxSlots: 7,
            });
            setWajibPackIds(smart.wajibPackIds);
            setLemparanPackIds(smart.lemparanPackIds);
            setRebutanPackId(smart.rebutanPackId);
            setShuffleNonce(0);
            gameSfx.playClick();
          }}
          onShuffleEnvelopes={() => {
            setShuffleNonce((n) => n + 1);
            gameSfx.playClick();
          }}
          onSelectActivePack={onSelectPack}
          onCreateNewPack={onCreateNewPack}
          onToggleSfx={() => gameSfx.toggleMuted()}
          onToggleReducedMotion={() => gameMotion.toggleReduced()}
          onStartMatch={handleStartMatch}
          onExitToHub={handleExitToHubClean}
          onlineDisplayName={onlineDisplayName}
          onlineState={onlineState}
          onlineBusy={onlineBusy}
          onlineError={onlineError}
          onOnlineDisplayNameChange={setOnlineDisplayName}
          onCreateOnlineRoom={() => void handleCreateOnlineRoom()}
          onJoinOnlineRoom={(code) => void handleJoinOnlineRoom(code)}
          onQuickMatchOnline={() => void handleQuickMatchOnline()}
          onToggleOnlineReady={handleToggleOnlineReady}
          onHostStartOnlineMatch={handleHostStartOnlineMatch}
          onLeaveOnlineRoom={handleLeaveOnlineRoom}
          onPlayOfflineBotFallback={handlePlayOfflineBotFallback}
        />
      )}

      {view === 'arena' && matchState && (
        <LccArena
          state={matchState}
          childTouchZone={childTouchZone}
          isOnline={isOnline}
          sfxMuted={sfxMuted}
          reducedMotion={reducedMotion}
          companionSpeakerActive={companionSpeakerActive}
          onCompanionAudioDispatch={onCompanionAudioDispatch}
          onlineMatchActive={matchState.config.playMode === 'online_match'}
          onlineReactionToast={onlineReactionToast}
          onSendOnlineReaction={handleSendOnlineReaction}
          onLocalOnlineAnswer={handleLocalOnlineAnswer}
          onStateChange={(updater) =>
            setMatchState((prev) => (prev ? updater(prev) : prev))
          }
          onToggleSfx={() => gameSfx.toggleMuted()}
          onToggleReducedMotion={() => gameMotion.toggleReduced()}
          onBackToLobby={handleBackToLobbyClean}
          onFinishEarly={handleFinishEarly}
        />
      )}

      {view === 'podium' && matchState && (
        <LccChampionPodium
          state={matchState}
          reducedMotion={reducedMotion}
          onPlayAgainSameRules={() => {
            if (matchState.config.playMode === 'online_match') {
              handleBackToLobbyClean();
            } else {
              handleStartMatch();
            }
          }}
          onBackToLobby={handleBackToLobbyClean}
          onExitToHub={handleExitToHubClean}
        />
      )}
    </div>
  );
};
