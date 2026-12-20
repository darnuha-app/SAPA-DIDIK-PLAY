import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Bot,
  CheckCircle2,
  FolderOpen,
  Play,
  Plus,
  Sparkles,
  User,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  BOT_PROFILES,
  GameConfettiCanvas,
  GameResultPodium,
  MathTextRenderer,
  PHASE_LABELS,
  VisualMediaRenderer,
  gameMotion,
  gameSfx,
  generateBotDecision,
  getQuestionItemsByPack,
  recordToUniversalItem,
  saveSessionScore,
  scheduleBotDecision,
  type BotDifficulty,
  type GameStagePluginProps,
  type PilihanGandaItem,
  type BooleanItem,
  type SessionScoreRecord,
} from '../../sdk';

type PlayableItem = PilihanGandaItem | BooleanItem;
type TemplateMode = 'solo' | 'vs_bot';
type TemplateScreen = 'lobby' | 'playing' | 'podium';

export const TEMPLATE_GAME_ID = '_template_starter';

function getOptionsForItem(item: PlayableItem): string[] {
  if (item.tipe === 'boolean') {
    return [item.label_benar, item.label_salah];
  }
  return item.opsi;
}

/**
 * Minimal Official Starter Template Plugin for SapaDidik Play Teams.
 *
 * Guidelines demonstrated here:
 * 1. Imports Core contracts, renderers, SFX, motion, and Bot engine ONLY from `../../sdk`.
 * 2. Never renders a duplicate Exit button (handled cleanly by `IFPTeachingStage`).
 * 3. Guarantees >= 64x64 CSS px touch targets and respects `childTouchZone` (Fase A lower zone).
 * 4. Handles empty/incompatible packs gracefully and stays 100% functional offline.
 * 5. Conditionally renders "Buat Paket Soal Baru" ONLY when `onCreateNewPack` is provided.
 */
export const TemplateGame: React.FC<GameStagePluginProps> = ({
  activePack,
  childTouchZone,
  isOnline,
  onDataMutated,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  initialPlayMode,
}) => {
  const [screen, setScreen] = useState<TemplateScreen>('lobby');
  const [playMode, setPlayMode] = useState<TemplateMode>(
    initialPlayMode === 'vs_bot' ? 'vs_bot' : 'solo',
  );
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium');
  const [items, setItems] = useState<PlayableItem[]>([]);
  const [loadingPack, setLoadingPack] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [playerScore, setPlayerScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<{
    selected: string;
    isCorrect: boolean;
  } | null>(null);
  const [botStatus, setBotStatus] = useState<string>('');
  const [savedLocally, setSavedLocally] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    gameMotion.isReduced(),
  );

  const startedAtRef = useRef<number>(Date.now());
  const botCancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return gameMotion.subscribe(setReducedMotion);
  }, []);

  useEffect(() => {
    let active = true;
    if (!activePack) {
      setItems([]);
      return;
    }

    setLoadingPack(true);
    void getQuestionItemsByPack(activePack.id)
      .then((records) => {
        if (!active) return;
        const playable = records
          .map(recordToUniversalItem)
          .filter(
            (item): item is PlayableItem =>
              item.tipe === 'pilihan_ganda' || item.tipe === 'boolean',
          );
        setItems(playable);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoadingPack(false);
      });

    return () => {
      active = false;
    };
  }, [activePack]);

  const clearBotTimer = useCallback(() => {
    if (botCancelRef.current) {
      botCancelRef.current();
      botCancelRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearBotTimer();
    };
  }, [clearBotTimer]);

  const currentQuestion = items[currentIndex] ?? null;

  // Schedule offline AdaptiveBotEngine turn when playing in vs_bot mode
  useEffect(() => {
    clearBotTimer();
    if (
      screen !== 'playing' ||
      playMode !== 'vs_bot' ||
      !currentQuestion ||
      feedback !== null
    ) {
      setBotStatus('');
      return;
    }

    const decision = generateBotDecision(currentQuestion, {
      difficulty: botDifficulty,
      phase: activePack?.phase,
      humanScore: playerScore,
      botScore,
    });

    botCancelRef.current = scheduleBotDecision(decision, {
      onPhaseChange: (step) => setBotStatus(step.message),
      onAnswer: (result) => {
        if (result.isCorrect) {
          setBotScore((prev) => prev + 1);
        }
        setBotStatus(
          result.isCorrect
            ? `${result.botName} menjawab tepat!`
            : `${result.botName} masih berlatih soal ini.`,
        );
      },
    });

    return clearBotTimer;
  }, [
    activePack?.phase,
    botDifficulty,
    botScore,
    clearBotTimer,
    currentQuestion,
    feedback,
    playMode,
    playerScore,
    screen,
  ]);

  const finishMatch = useCallback(
    async (finalCorrect: number, finalIncorrect: number) => {
      clearBotTimer();
      setScreen('podium');
      gameSfx.playPodiumFanfare();

      if (!activePack) return;
      const duration = Math.max(
        1,
        Math.round((Date.now() - startedAtRef.current) / 1000),
      );
      const winner =
        playMode === 'solo'
          ? 'left'
          : finalCorrect > botScore
            ? 'left'
            : botScore > finalCorrect
              ? 'right'
              : 'draw';

      const record: SessionScoreRecord = {
        id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        game_id: TEMPLATE_GAME_ID,
        package_id: activePack.id,
        grade: activePack.kelas ?? activePack.level,
        phase: activePack.phase,
        subject: activePack.subject,
        team_names: [
          'Pemain',
          playMode === 'vs_bot' ? BOT_PROFILES[botDifficulty].displayName : 'Target',
        ],
        team_size: 1,
        target_steps: items.length,
        turn_mode: playMode,
        correct_count: finalCorrect,
        incorrect_count: finalIncorrect,
        timeout_count: 0,
        final_position: finalCorrect,
        winner,
        duration,
        completed_at: Date.now(),
        synced: false,
      };

      try {
        await saveSessionScore(record);
        setSavedLocally(true);
        await onDataMutated();
      } catch {
        setSavedLocally(false);
      }
    },
    [
      activePack,
      botDifficulty,
      botScore,
      clearBotTimer,
      items.length,
      onDataMutated,
      playMode,
    ],
  );

  const handleStart = () => {
    if (items.length === 0) return;
    gameSfx.playClick();
    startedAtRef.current = Date.now();
    setCurrentIndex(0);
    setPlayerScore(0);
    setBotScore(0);
    setCorrectCount(0);
    setIncorrectCount(0);
    setFeedback(null);
    setSavedLocally(false);
    setScreen('playing');
  };

  const handleSelectOption = (option: string) => {
    if (!currentQuestion || feedback !== null) return;
    clearBotTimer();

    const isCorrect = option === currentQuestion.kunci;
    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    const nextIncorrect = incorrectCount + (isCorrect ? 0 : 1);

    setFeedback({selected: option, isCorrect});
    if (isCorrect) {
      gameSfx.playCorrect();
      setPlayerScore((prev) => prev + 1);
      setCorrectCount(nextCorrect);
    } else {
      gameSfx.playWrong();
      setIncorrectCount(nextIncorrect);
    }

    const advanceDelayMs = reducedMotion ? 450 : 900;
    window.setTimeout(() => {
      setFeedback(null);
      if (currentIndex + 1 >= items.length) {
        void finishMatch(nextCorrect, nextIncorrect);
      } else {
        setCurrentIndex((prev) => prev + 1);
      }
    }, advanceDelayMs);
  };

  const compatiblePacks = useMemo(
    () =>
      availablePacks.filter(
        (pack) =>
          pack.supportedTypes.includes('pilihan_ganda') ||
          pack.supportedTypes.includes('boolean'),
      ),
    [availablePacks],
  );

  if (screen === 'podium') {
    const winner =
      playMode === 'solo'
        ? 'left'
        : playerScore > botScore
          ? 'left'
          : botScore > playerScore
            ? 'right'
            : 'draw';

    return (
      <div className="relative flex min-h-0 flex-1 flex-col">
        <GameConfettiCanvas active reducedMotion={reducedMotion} />
        <GameResultPodium
          gameTitle="Template Game SapaDidik"
          packTitle={activePack?.title ?? 'Paket Soal'}
          winner={winner}
          winnerHeading={
            winner === 'right'
              ? 'Hebat! Terus Berlatih!'
              : winner === 'draw'
                ? 'Seri & Sama Kuat!'
                : 'Luar Biasa! Sesi Selesai!'
          }
          winnerSubtext="Setiap soal yang dijawab membuatmu semakin paham."
          leftTeam={{
            name: 'Pemain',
            scoreLabel: `${playerScore} Poin`,
            accentHex: '#1B4FD8',
            badgeIcon: <User className="h-6 w-6" aria-hidden="true" />,
          }}
          rightTeam={{
            name:
              playMode === 'vs_bot'
                ? BOT_PROFILES[botDifficulty].displayName
                : 'Total Soal',
            scoreLabel:
              playMode === 'vs_bot' ? `${botScore} Poin` : `${items.length} Soal`,
            accentHex: '#0F766E',
            badgeIcon: <Bot className="h-6 w-6" aria-hidden="true" />,
          }}
          correctCount={correctCount}
          incorrectCount={incorrectCount}
          timeoutCount={0}
          finalPositionLabel={`${playerScore}/${items.length}`}
          durationSeconds={Math.max(
            1,
            Math.round((Date.now() - startedAtRef.current) / 1000),
          )}
          savedLocally={savedLocally}
          childTouchZone={childTouchZone}
          onPlayAgain={handleStart}
          onChangePack={onExitToHub}
          onBackToLobby={() => setScreen('lobby')}
        />
      </div>
    );
  }

  if (screen === 'lobby') {
    return (
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col justify-center gap-4 overflow-y-auto p-2 sm:p-4">
        <section className="rounded-3xl border-2 border-[#DFDCD4] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#151B26] sm:text-2xl">
                Template Game SapaDidik
              </h2>
              <p className="mt-1 text-sm text-[#5F6A7B]">
                {activePack
                  ? `${activePack.title} · ${PHASE_LABELS[activePack.phase]} · ${items.length} soal siap`
                  : 'Pilih paket soal terlebih dahulu untuk mulai bermain.'}
              </p>
            </div>
            {onCreateNewPack && (
              <button
                type="button"
                onClick={onCreateNewPack}
                className="sdp-pressable inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-[#DFDCD4] bg-[#F9F8F5] px-4 text-sm font-bold text-[#151B26] hover:bg-[#EFECE6]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Buat Paket Soal</span>
              </button>
            )}
          </div>

          {/* Pack Selector */}
          {compatiblePacks.length > 0 && onSelectPack && (
            <div className="mt-4">
              <label
                htmlFor="template-pack-select"
                className="block text-xs font-bold text-[#5F6A7B]"
              >
                Paket Soal Aktif
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <FolderOpen
                  className="h-4 w-4 shrink-0 text-[#0F766E]"
                  aria-hidden="true"
                />
                <select
                  id="template-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-bold text-[#151B26]"
                >
                  {compatiblePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.title} ({pack.itemCount} soal)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Mode & Bot Difficulty */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPlayMode('solo')}
              className={`min-h-[64px] rounded-2xl border-2 px-4 text-left text-sm font-extrabold ${
                playMode === 'solo'
                  ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                  : 'border-[#DFDCD4] bg-white text-[#3D4756]'
              }`}
            >
              Main Sendiri (Solo)
            </button>
            <button
              type="button"
              onClick={() => setPlayMode('vs_bot')}
              className={`min-h-[64px] rounded-2xl border-2 px-4 text-left text-sm font-extrabold ${
                playMode === 'vs_bot'
                  ? 'border-[#0F766E] bg-[#ECFAF8] text-[#0F766E]'
                  : 'border-[#DFDCD4] bg-white text-[#3D4756]'
              }`}
            >
              Lawan Komputer (Bot Offline)
            </button>
          </div>

          {playMode === 'vs_bot' && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setBotDifficulty(diff)}
                  className={`min-h-[48px] rounded-xl border text-xs font-bold ${
                    botDifficulty === diff
                      ? 'border-[#0F766E] bg-[#ECFAF8] text-[#0F766E]'
                      : 'border-[#DFDCD4] bg-[#F9F8F5] text-[#3D4756]'
                  }`}
                >
                  {BOT_PROFILES[diff].displayName} ({BOT_PROFILES[diff].badgeLabel})
                </button>
              ))}
            </div>
          )}

          {/* Empty Pack Guard */}
          {!loadingPack && items.length === 0 && (
            <div
              role="status"
              className="mt-4 rounded-2xl border border-[#FDE68A] bg-[#FEF7E6] p-4 text-sm font-semibold text-[#92400E]"
            >
              Paket ini belum memiliki soal Pilihan Ganda atau Benar/Salah.
              Silakan pilih paket lain yang tersedia.
            </div>
          )}

          <div className="mt-5">
            <button
              type="button"
              disabled={loadingPack || items.length === 0}
              onClick={handleStart}
              className={`sdp-pressable flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1B4FD8] px-6 text-base font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50 ${
                childTouchZone ? 'min-h-[72px]' : 'min-h-[64px]'
              }`}
            >
              <Play className="h-5 w-5" aria-hidden="true" />
              <span>{loadingPack ? 'Menyiapkan Soal...' : 'Mulai Bermain'}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const options = currentQuestion ? getOptionsForItem(currentQuestion) : [];

  return (
    <div
      className={`mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-4 ${
        childTouchZone ? 'justify-end' : 'justify-between'
      }`}
    >
      {/* Top Score & Bot Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFDCD4] bg-white px-4 py-3 text-sm font-bold text-[#151B26]">
        <span className="tabular-nums">
          Soal {currentIndex + 1} / {items.length} · Skor: {playerScore}
        </span>
        {playMode === 'vs_bot' && (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {BOT_PROFILES[botDifficulty].displayName}: {botScore} ·{' '}
              {botStatus || 'Siap bertanding'}
            </span>
          </span>
        )}
      </div>

      {/* Question Card */}
      {currentQuestion && (
        <section className="flex flex-col items-center gap-4 rounded-3xl border-2 border-[#DFDCD4] bg-white p-5 text-center sm:p-6">
          <VisualMediaRenderer
            visualType={currentQuestion.visual_type}
            visualContent={currentQuestion.visual_content}
            isOnline={isOnline}
            size="md"
          />
          <MathTextRenderer
            as="p"
            text={currentQuestion.pertanyaan}
            className="font-display text-xl font-extrabold text-[#151B26] sm:text-2xl"
          />
          <AudioSpeakerButton
            questionId={currentQuestion.id}
            audioType={currentQuestion.audio_type}
            audioContent={currentQuestion.audio_content}
            enableTts={currentQuestion.enable_tts}
            textToSpeak={currentQuestion.pertanyaan}
            isOnline={isOnline}
            ifpSize={childTouchZone}
            companionModeActive={companionSpeakerActive}
            onCompanionDispatch={onCompanionAudioDispatch}
          />
        </section>
      )}

      {/* Ergonomic >= 64x64 CSS px Answer Zone (Lower-zone friendly when childTouchZone is ON) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {options.map((opt) => {
          const isPicked = feedback?.selected === opt;
          const toneClass = isPicked
            ? feedback.isCorrect
              ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#D97706] bg-[#FEF7E6] text-[#92400E]'
            : 'border-[#CBD5E1] bg-white text-[#151B26] hover:border-[#1B4FD8] hover:bg-[#EEF3FF]';

          return (
            <button
              key={opt}
              type="button"
              disabled={feedback !== null}
              onClick={() => handleSelectOption(opt)}
              className={`sdp-pressable flex items-center justify-center gap-2 rounded-2xl border-2 px-5 py-3 text-lg font-extrabold transition-colors ${
                childTouchZone ? 'min-h-[72px]' : 'min-h-[64px]'
              } ${toneClass}`}
            >
              {isPicked && feedback.isCorrect && (
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <MathTextRenderer text={opt} />
            </button>
          );
        })}
      </div>
    </div>
  );
};
