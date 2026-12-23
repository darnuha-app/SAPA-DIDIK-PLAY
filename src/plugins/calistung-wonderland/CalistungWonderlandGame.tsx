import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Pause,
  Play,
  Sparkles,
  Star,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GameConfettiCanvas,
  GameResultPodium,
  gameMotion,
  gameSfx,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  type GameStagePluginProps,
} from '../../sdk';
import {BacaStation} from './BacaStation';
import {
  CALISTUNG_GAME_ID,
  CALISTUNG_STICKERS,
  sanitizeForIndonesianTts,
  type CalistungStationId,
  type CalistungSticker,
} from './calistungBank';
import {CalistungLobby} from './CalistungLobby';
import {
  DEFAULT_CALISTUNG_CONFIG,
  buildCalistungSessionDeck,
  buildCalistungSessionScorePayload,
  computeCalistungStars,
  filterCompatiblePacksForCalistung,
  pickNextStickerReward,
  type CalistungChallenge,
  type CalistungConfig,
} from './engine';
import {HitungStation} from './HitungStation';
import {StickerGiftModal} from './StickerGiftModal';
import {TulisStation} from './TulisStation';
import {WonderlandBackdrop} from './WonderlandBackdrop';

const STICKER_ALBUM_STORAGE_KEY = 'sapadidik_calistung_stickers_v1';

function loadUnlockedStickers(): string[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STICKER_ALBUM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((x): x is string => typeof x === 'string');
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function saveUnlockedStickers(ids: string[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STICKER_ALBUM_STORAGE_KEY, JSON.stringify(ids));
    }
  } catch {
    // Ignore storage errors
  }
}

type CalistungPhase = 'lobby' | 'playing' | 'paused' | 'finished';

export const CalistungWonderlandGame: React.FC<GameStagePluginProps> = ({
  activePack,
  availablePacks = [],
  childTouchZone = true,
  isOnline,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  onDataMutated,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  initialPlayMode,
}) => {
  const [phase, setPhase] = useState<CalistungPhase>('lobby');
  const [config, setConfig] = useState<CalistungConfig>(() => ({
    ...DEFAULT_CALISTUNG_CONFIG,
    playMode: initialPlayMode === 'local_teams' ? 'local_teams' : 'solo',
  }));
  const [reducedMotion, setReducedMotion] = useState(() => gameMotion.isReduced());
  const [soundMuted, setSoundMuted] = useState(() => gameSfx.isMuted());
  const [unlockedStickerIds, setUnlockedStickerIds] = useState<string[]>(() =>
    loadUnlockedStickers(),
  );

  // Active session state
  const [deck, setDeck] = useState<CalistungChallenge[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [teamScores, setTeamScores] = useState<[number, number]>([0, 0]);
  const [activeTeamIdx, setActiveTeamIdx] = useState<0 | 1>(0);
  const [firstTryCount, setFirstTryCount] = useState(0);
  const [gentleRetries, setGentleRetries] = useState(0);
  const [stickersEarnedThisRun, setStickersEarnedThisRun] = useState<
    CalistungSticker[]
  >([]);
  const [pendingGiftSticker, setPendingGiftSticker] =
    useState<CalistungSticker | null>(null);
  const [savedLocally, setSavedLocally] = useState(false);

  const sessionStartMsRef = useRef<number>(Date.now());
  const speakTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubMotion = gameMotion.subscribe(setReducedMotion);
    const unsubSound = gameSfx.subscribeMute(setSoundMuted);
    return () => {
      unsubMotion();
      unsubSound();
    };
  }, []);

  // Mirror state machine to document.body.dataset.state for E2E auditability
  useEffect(() => {
    const bodyState =
      phase === 'lobby'
        ? 'title'
        : phase === 'finished'
          ? 'gameover'
          : phase === 'paused'
            ? 'paused'
            : 'playing';
    document.body.dataset.state = bodyState;
    return () => {
      delete document.body.dataset.state;
    };
  }, [phase]);

  // Compatible Bank Soal packs (Fase A prioritized + any compatible pack)
  const compatiblePacks = useMemo(
    () => filterCompatiblePacksForCalistung(availablePacks),
    [availablePacks],
  );
  const compatiblePackCount = compatiblePacks.length;
  const resolvedSelectedPack = useMemo(
    () =>
      compatiblePacks.find((p) => p.id === activePack?.id) ??
      compatiblePacks[0] ??
      activePack ??
      null,
    [activePack, compatiblePacks],
  );

  const speakIndonesian = useCallback(
    (rawText: string) => {
      if (!config.audioEnabled || soundMuted) return;
      const clean = sanitizeForIndonesianTts(rawText);
      if (!clean) return;

      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
      }
      hybridAudioPlayer.stop();
      speakTimerRef.current = window.setTimeout(() => {
        void hybridAudioPlayer.play({
          textToSpeak: clean,
          enableTts: true,
          lang: 'id-ID',
          isOnline,
          muted: soundMuted || !config.audioEnabled,
          companionDispatch:
            companionSpeakerActive && onCompanionAudioDispatch
              ? onCompanionAudioDispatch
              : undefined,
        });
      }, 90);
    },
    [
      companionSpeakerActive,
      config.audioEnabled,
      isOnline,
      onCompanionAudioDispatch,
      soundMuted,
    ],
  );

  useEffect(() => {
    return () => {
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
      }
      hybridAudioPlayer.stop();
    };
  }, []);

  const handleChangeConfig = useCallback((patch: Partial<CalistungConfig>) => {
    setConfig((prev) => ({...prev, ...patch}));
  }, []);

  const startSessionWithStation = useCallback(
    async (stationOverride?: CalistungStationId) => {
      const nextConfig: CalistungConfig = {
        ...config,
        station: stationOverride ?? config.station,
        seed: Date.now() % 1000000,
      };
      setConfig(nextConfig);

      let packItems: Awaited<ReturnType<typeof getQuestionItemsByPack>> = [];
      if (nextConfig.contentSource === 'pack' && resolvedSelectedPack) {
        try {
          packItems = await getQuestionItemsByPack(resolvedSelectedPack.id);
        } catch {
          packItems = [];
        }
      }

      const generatedDeck = buildCalistungSessionDeck({
        config: nextConfig,
        packItems,
      });

      setDeck(generatedDeck);
      setCurrentIdx(0);
      setScore(0);
      setTeamScores([0, 0]);
      setActiveTeamIdx(0);
      setFirstTryCount(0);
      setGentleRetries(0);
      setStickersEarnedThisRun([]);
      setPendingGiftSticker(null);
      setSavedLocally(false);
      sessionStartMsRef.current = Date.now();
      setPhase('playing');
    },
    [config, resolvedSelectedPack],
  );

  const finalizeSession = useCallback(
    async (
      finalFirstTry: number,
      finalRetries: number,
      finalTeamScores: [number, number],
      totalItems: number,
    ) => {
      setPhase('finished');
      gameSfx.playPodiumFanfare();
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - sessionStartMsRef.current) / 1000),
      );
      const payload = buildCalistungSessionScorePayload({
        activePack: config.contentSource === 'pack' ? resolvedSelectedPack : null,
        config,
        totalItems,
        correctFirstTry: finalFirstTry,
        gentleRetries: finalRetries,
        teamScores: finalTeamScores,
        durationSeconds,
      });

      try {
        await saveSessionScore(payload);
        setSavedLocally(true);
        await onDataMutated();
      } catch {
        setSavedLocally(false);
      }
    },
    [config, onDataMutated, resolvedSelectedPack],
  );

  const advanceAfterGiftOrChallenge = useCallback(
    (
      nextIdx: number,
      nextFirstTry: number,
      nextRetries: number,
      nextTeamScores: [number, number],
    ) => {
      if (nextIdx >= deck.length) {
        void finalizeSession(
          nextFirstTry,
          nextRetries,
          nextTeamScores,
          deck.length,
        );
        return;
      }
      setCurrentIdx(nextIdx);
      if (config.playMode === 'local_teams') {
        setActiveTeamIdx((prev) => (prev === 0 ? 1 : 0));
      }
    },
    [config.playMode, deck.length, finalizeSession],
  );

  const handleChallengeCompleted = useCallback(
    (hadGentleRetry: boolean) => {
      const nextScore = score + 100;
      const nextFirstTry = firstTryCount + (hadGentleRetry ? 0 : 1);
      const nextRetries = gentleRetries + (hadGentleRetry ? 1 : 0);
      const nextTeamScores: [number, number] = [...teamScores] as [number, number];
      if (config.playMode === 'local_teams') {
        nextTeamScores[activeTeamIdx] += 100;
      } else {
        nextTeamScores[0] = nextScore;
      }

      setScore(nextScore);
      setFirstTryCount(nextFirstTry);
      setGentleRetries(nextRetries);
      setTeamScores(nextTeamScores);

      const completedCount = currentIdx + 1;
      // Every 5th challenge opens the Surprise Sticker Gift Box!
      if (completedCount % 5 === 0) {
        const reward = pickNextStickerReward(
          unlockedStickerIds,
          Date.now() + completedCount,
        );
        setPendingGiftSticker(reward);
        return;
      }

      advanceAfterGiftOrChallenge(
        completedCount,
        nextFirstTry,
        nextRetries,
        nextTeamScores,
      );
    },
    [
      activeTeamIdx,
      advanceAfterGiftOrChallenge,
      config.playMode,
      currentIdx,
      firstTryCount,
      gentleRetries,
      score,
      teamScores,
      unlockedStickerIds,
    ],
  );

  const handleClaimSticker = () => {
    if (!pendingGiftSticker) return;
    const reward = pendingGiftSticker;
    setStickersEarnedThisRun((prev) => [...prev, reward]);
    setUnlockedStickerIds((prev) => {
      const next = prev.includes(reward.id) ? prev : [...prev, reward.id];
      saveUnlockedStickers(next);
      return next;
    });
    setPendingGiftSticker(null);
    advanceAfterGiftOrChallenge(
      currentIdx + 1,
      firstTryCount,
      gentleRetries,
      teamScores,
    );
  };

  if (phase === 'lobby') {
    return (
      <CalistungLobby
        config={config}
        activePack={activePack}
        availablePacks={availablePacks}
        compatiblePackCount={compatiblePackCount}
        unlockedStickerIds={unlockedStickerIds}
        reducedMotion={reducedMotion}
        childTouchZone={childTouchZone}
        onChangeConfig={handleChangeConfig}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        onToggleSound={() => {
          const muted = gameSfx.toggleMuted();
          handleChangeConfig({audioEnabled: !muted});
        }}
        onToggleReducedMotion={() => gameMotion.toggleReduced()}
        onLaunchStation={(station) => void startSessionWithStation(station)}
        onSpeakSample={speakIndonesian}
      />
    );
  }

  if (phase === 'finished') {
    const stars = computeCalistungStars(firstTryCount, deck.length);
    const totalStickersNow =
      stickersEarnedThisRun.length > 0
        ? stickersEarnedThisRun
        : [CALISTUNG_STICKERS[0]];
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - sessionStartMsRef.current) / 1000),
    );
    const winner =
      config.playMode === 'local_teams'
        ? teamScores[0] > teamScores[1]
          ? 'left'
          : teamScores[1] > teamScores[0]
            ? 'right'
            : 'draw'
        : 'left';

    return (
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-[#DFDCD4] bg-[#FFFDF5]">
        <WonderlandBackdrop reducedMotion={reducedMotion} />
        <GameConfettiCanvas
          active={true}
          reducedMotion={reducedMotion}
        />

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          {/* Collected Stickers Trophy Strip */}
          <div className="mx-auto mt-2 flex max-w-4xl flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-[#FDE047] bg-white/95 px-4 py-2 shadow-xs">
            <span className="inline-flex items-center gap-1.5 text-sm font-black text-[#B45309]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{stars} Bintang Semangat &amp; Stiker Baru:</span>
            </span>
            {totalStickersNow.map((st, idx) => (
              <span
                key={`${st.id}-${idx}`}
                className="inline-flex items-center gap-1 rounded-xl border border-[#F59E0B] bg-[#FEF3C7] px-2.5 py-1 text-xs font-extrabold text-[#92400E]"
              >
                <span>{st.emoji}</span>
                <span>{st.name}</span>
              </span>
            ))}
          </div>

          <GameResultPodium
            gameTitle="Taman Pintar Calistung!"
            packTitle={
              config.contentSource === 'pack' && resolvedSelectedPack
                ? resolvedSelectedPack.title
                : 'Kurikulum Calistung'
            }
            winner={winner}
            winnerHeading={
              config.playMode === 'local_teams'
                ? winner === 'draw'
                  ? 'Kedua Regu Sama Hebat!'
                  : `${config.teamNames[winner === 'left' ? 0 : 1]} Menang Ceria!`
                : `Luar Biasa! ${stars} Bintang Semangat!`
            }
            winnerSubtext={`Kamu menyelesaikan ${deck.length} tantangan Calistung dengan penuh semangat!`}
            leftTeam={{
              name:
                config.playMode === 'local_teams'
                  ? config.teamNames[0]
                  : 'Pemain Ceria',
              scoreLabel: `${
                config.playMode === 'local_teams' ? teamScores[0] : score
              } Poin`,
              accentHex: '#1B4FD8',
              badgeIcon: <Star className="h-6 w-6 fill-current" />,
            }}
            rightTeam={{
              name:
                config.playMode === 'local_teams'
                  ? config.teamNames[1]
                  : 'Koleksi Stiker',
              scoreLabel:
                config.playMode === 'local_teams'
                  ? `${teamScores[1]} Poin`
                  : `${unlockedStickerIds.length}/${CALISTUNG_STICKERS.length} Stiker`,
              accentHex: '#0F766E',
              badgeIcon: <Sparkles className="h-6 w-6" />,
            }}
            correctCount={firstTryCount}
            incorrectCount={gentleRetries}
            timeoutCount={0}
            finalPositionLabel={`${deck.length}/${deck.length} Selesai`}
            durationSeconds={durationSec}
            savedLocally={savedLocally}
            childTouchZone={childTouchZone}
            onPlayAgain={() => void startSessionWithStation()}
            onChangePack={onExitToHub}
            onBackToLobby={() => setPhase('lobby')}
          />
        </div>
      </div>
    );
  }

  const currentChallenge = deck[currentIdx];

  return (
    <div
      data-testid="calistung-stage-arena"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-[#DFDCD4] bg-[#FFFDF5] p-2.5 sm:p-4 phone-landscape:p-1.5!"
    >
      <WonderlandBackdrop reducedMotion={reducedMotion} />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-2.5 phone-landscape:gap-1.5!">
        {/* Compact 48px Child Progress & Audio Header (Zero duplicate Exit buttons!) */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 rounded-2xl border border-[#DFDCD4] bg-white/94 px-3 shadow-xs backdrop-blur-xs phone-landscape:h-10! phone-landscape:px-2.5!">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="calistung-back-lobby-btn"
              onClick={() => {
                hybridAudioPlayer.stop();
                setPhase('lobby');
              }}
              aria-label="Kembali ke menu wahana"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#3D4756] hover:bg-[#F1F5F9] phone-landscape:h-8! phone-landscape:w-8!"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            {/* Star Progress Bar */}
            <div className="flex items-center gap-1.5">
              <Star className="h-5 w-5 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
              <span
                data-testid="calistung-progress-label"
                className="font-display text-sm font-black text-[#151B26] tabular-nums sm:text-base"
              >
                {currentIdx + 1}/{deck.length}
              </span>
            </div>

            {/* Active Team Pill when in 2-team relay mode */}
            {config.playMode === 'local_teams' && (
              <span
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                  activeTeamIdx === 0
                    ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                    : 'bg-[#FFF7ED] text-[#EA580C]'
                }`}
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Giliran: {config.teamNames[activeTeamIdx]}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="hidden rounded-xl bg-[#FEF3C7] px-2.5 py-1 font-display text-xs font-black text-[#B45309] tabular-nums sm:inline">
              {score} Poin
            </span>

            <button
              type="button"
              data-testid="calistung-mute-btn"
              onClick={() => {
                const muted = gameSfx.toggleMuted();
                handleChangeConfig({audioEnabled: !muted});
                if (muted) hybridAudioPlayer.stop();
              }}
              aria-label={soundMuted ? 'Aktifkan suara' : 'Matikan suara'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#CBD5E1] bg-white text-[#3D4756] hover:bg-[#F8FAFC] phone-landscape:h-8! phone-landscape:w-8!"
            >
              {soundMuted || !config.audioEnabled ? (
                <VolumeX className="h-4 w-4 text-[#64748B]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#1B4FD8]" />
              )}
            </button>

            <button
              type="button"
              data-testid="calistung-pause-btn"
              onClick={() =>
                setPhase((p) => (p === 'paused' ? 'playing' : 'paused'))
              }
              aria-label={phase === 'paused' ? 'Lanjutkan bermain' : 'Jeda sebentar'}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-xs font-extrabold text-[#3D4756] hover:bg-[#F8FAFC] phone-landscape:h-8!"
            >
              {phase === 'paused' ? (
                <Play className="h-4 w-4 text-[#0F766E]" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {phase === 'paused' ? 'Lanjut' : 'Jeda'}
              </span>
            </button>
          </div>
        </div>

        {/* Active Station View */}
        {currentChallenge?.station === 'baca' && (
          <BacaStation
            challenge={currentChallenge}
            isOnline={isOnline}
            childTouchZone={childTouchZone}
            reducedMotion={reducedMotion}
            onSpeakText={speakIndonesian}
            onChallengeCompleted={handleChallengeCompleted}
          />
        )}

        {currentChallenge?.station === 'tulis' && (
          <TulisStation
            challenge={currentChallenge}
            childTouchZone={childTouchZone}
            reducedMotion={reducedMotion}
            onSpeakText={speakIndonesian}
            onChallengeCompleted={handleChallengeCompleted}
          />
        )}

        {currentChallenge?.station === 'hitung' && (
          <HitungStation
            challenge={currentChallenge}
            childTouchZone={childTouchZone}
            reducedMotion={reducedMotion}
            onSpeakText={speakIndonesian}
            onChallengeCompleted={handleChallengeCompleted}
          />
        )}
      </div>

      {/* Pause Overlay */}
      {phase === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F1B2D]/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[92dvh] w-full max-w-sm space-y-4 overflow-y-auto rounded-3xl border-2 border-[#DFDCD4] bg-white p-6 text-center shadow-xl phone-landscape:p-4!">
            <h3 className="font-display text-2xl font-black text-[#151B26]">
              Istirahat Sebentar
            </h3>
            <p className="text-sm font-semibold text-[#5F6A7B]">
              Permainan dijeda. Ayo lanjutkan saat sudah siap!
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="sdp-pressable min-h-[56px] rounded-2xl bg-[#1B4FD8] px-5 text-base font-black text-white hover:bg-[#163FB0]"
              >
                Lanjutkan Bermain
              </button>
              <button
                type="button"
                onClick={() => setPhase('lobby')}
                className="sdp-pressable min-h-[52px] rounded-2xl border-2 border-[#CBD5E1] bg-white px-5 text-sm font-extrabold text-[#3D4756]"
              >
                Ganti Wahana
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D Surprise Sticker Gift Box every 5 challenges */}
      {pendingGiftSticker && (
        <StickerGiftModal
          sticker={pendingGiftSticker}
          reducedMotion={reducedMotion}
          onClaimed={handleClaimSticker}
        />
      )}
    </div>
  );
};
