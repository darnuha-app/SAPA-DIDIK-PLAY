import React from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  Flame,
  Gift,
  Hand,
  Lock,
  Pause,
  Play,
  RotateCw,
  Sparkles,
  Timer,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import {
  TIMED_DETECTIVE_TOTAL_MS,
  canRevealNextClue,
  computePeekTileMask,
  getActiveMysteryQuestion,
  getMysteryPotentialTier,
  getMysteryTimerRemainingSec,
  isPeekVisualAvailable,
  isStreakEnabledForConfig,
  isTimedDetectiveEnabled,
  sanitizeMysteryTextForTts,
  shouldUsePeekTiles,
  type MysteryGameState,
} from './engine';

export interface MysteryArenaProps {
  state: MysteryGameState;
  isOnline: boolean;
  childTouchZone: boolean;
  viewportWidth: number;
  sfxMuted: boolean;
  autoReadEnabled: boolean;
  reducedMotion: boolean;
  isTransitionLocked: boolean;
  shakingOptionId: string | null;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  onToggleSfxMute: () => void;
  onToggleAutoRead: () => void;
  onToggleReducedMotion: () => void;
  onTogglePause: () => void;
  onFinishEarly: () => void;
  onUnlockNextClue: () => void;
  onHoldTimer: () => void;
  onResumeTimerFromHold: () => void;
  onPassClassTeam: () => void;
  onRevealCurtain: () => void;
  onSubmitMcqOption: (optionId: string) => void;
  onJudgeRevealed: (isCorrect: boolean) => void;
  onNextMystery: () => void;
  onDismissLuckyBanner: () => void;
}

export const MysteryArena: React.FC<MysteryArenaProps> = ({
  state,
  isOnline,
  childTouchZone,
  viewportWidth,
  sfxMuted,
  autoReadEnabled,
  reducedMotion,
  isTransitionLocked,
  shakingOptionId,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  onToggleSfxMute,
  onToggleAutoRead,
  onToggleReducedMotion,
  onTogglePause,
  onFinishEarly,
  onUnlockNextClue,
  onHoldTimer,
  onResumeTimerFromHold,
  onPassClassTeam,
  onRevealCurtain,
  onSubmitMcqOption,
  onJudgeRevealed,
  onNextMystery,
  onDismissLuckyBanner,
}) => {
  const question = getActiveMysteryQuestion(state);
  if (!question) {
    return null;
  }

  const isPhone = viewportWidth < 640;
  const isIfp = viewportWidth >= 1440;
  const isTeamDuel =
    state.config.gameMode === 'class_stage' &&
    state.config.classVariant === 'team_duel' &&
    state.teams.length >= 2;
  const streakEnabled = isStreakEnabledForConfig(state.config);
  const timedEnabled = isTimedDetectiveEnabled(state.config);
  const activeTeam = isTeamDuel ? state.teams[state.activeTeamIndex] ?? null : null;

  const potentialTier = getMysteryPotentialTier(
    state.revealedClueCount,
    state.config.gameMode === 'solo_mcq' ? state.wrongPenaltyStepsOnCurrent : 0,
  );
  const canUnlockMore = canRevealNextClue(state);
  const revealedClues = question.petunjuk.slice(0, state.revealedClueCount);
  const lockedClues = question.petunjuk.slice(state.revealedClueCount);

  const isBoardMode = state.boardTiles.length > 0;
  const openedBoardCount = isBoardMode
    ? state.boardTiles.filter((t) => t.opened).length + 1
    : state.currentIndex + 1;
  const isLastQuestion = isBoardMode
    ? state.boardTiles.filter((t) => !t.opened).length <= 1
    : state.currentIndex >= state.questions.length - 1;

  // Peek tiles 3D flip guard: auto-disabled when visual_type === 'none', offline URL, or wide text badge
  const canPeekVisual = isPeekVisualAvailable(question, isOnline);
  const usePeekTiles = shouldUsePeekTiles(
    state.config.stage8bSlots.tileRevealMode,
    canPeekVisual,
  );
  const peekTileMask = computePeekTileMask(
    state.revealedClueCount,
    state.isCurtainRevealed,
    4,
  );

  // Timed Detective progress calculation
  const totalTimerMs =
    (state.config.stage8bSlots.fastDetectiveTimerSec ?? 24) * 1000 ||
    TIMED_DETECTIVE_TOTAL_MS;
  const remainingSec = getMysteryTimerRemainingSec(state);
  const timerProgressPct = Math.max(
    0,
    Math.min(100, ((totalTimerMs - state.timerElapsedMs) / totalTimerMs) * 100),
  );

  // Anti-spoiler sanitized TTS text: reads ONLY prompt + unlocked clues before reveal
  const rawSpokenText = state.isCurtainRevealed
    ? `${question.prompt}. Jawabannya adalah ${question.jawaban}. ${question.pembahasan}`
    : `${question.prompt}. ${revealedClues
        .map((clue, idx) => `Petunjuk ${idx + 1}: ${clue}`)
        .join('. ')}`;
  const spokenCluesText = sanitizeMysteryTextForTts(rawSpokenText);

  const actionBtnHeight = isIfp
    ? 'min-h-[76px] text-lg'
    : childTouchZone
      ? 'min-h-[58px] sm:min-h-[68px] text-xs sm:text-base'
      : 'min-h-[48px] sm:min-h-[58px] text-xs sm:text-base';

  return (
    <div
      data-testid="mystery-arena"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden sm:gap-2 phone-landscape:overflow-y-auto!"
    >
      {/* 1. Compact Header HUD (NO duplicate Exit button — Host Shell owns Exit!) */}
      <header
        data-testid="mystery-hud"
        className="flex min-h-[44px] shrink-0 items-center justify-between gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 shadow-2xs sm:min-h-[50px] sm:gap-2 sm:px-3.5 phone-landscape:min-h-[36px]! phone-landscape:px-2.5! phone-landscape:py-1!"
      >
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span
            data-testid="mystery-progress-counter"
            className="shrink-0 rounded-lg bg-[#132342] px-2 py-1 text-xs font-black tabular-nums text-white sm:px-2.5 sm:text-sm"
          >
            {state.activeBoardTileNumber !== null
              ? `Kotak #${state.activeBoardTileNumber}`
              : `Misteri ${openedBoardCount}/${state.questions.length}`}
          </span>
          {!isTeamDuel && (
            <div className="flex items-center gap-1.5 text-xs font-black tabular-nums sm:gap-2 sm:text-sm">
              <span data-testid="mystery-total-score" className="text-[#1B4FD8]">
                {state.totalScore} poin
              </span>
              {streakEnabled && state.currentStreak >= 2 && (
                <span
                  data-testid="mystery-streak-indicator"
                  className="inline-flex items-center gap-0.5 text-[#D97706]"
                >
                  <Flame className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {state.currentStreak}×
                </span>
              )}
            </div>
          )}
        </div>

        {/* Compact Team Duel Score Strip (2-4 Teams with non-color symbols) */}
        {isTeamDuel && (
          <div
            data-testid="mystery-team-scores"
            className="flex min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto sm:gap-1.5"
          >
            {state.teams.map((team, idx) => {
              const isTurn = idx === state.activeTeamIndex;
              return (
                <div
                  key={team.id}
                  data-testid={`mystery-team-chip-${team.id}`}
                  data-active-turn={isTurn ? 'true' : 'false'}
                  style={{
                    backgroundColor: isTurn ? team.accentHex : team.bgTintHex,
                    borderColor: isTurn ? '#132342' : team.borderHex,
                    color: isTurn ? '#FFFFFF' : team.textHex,
                  }}
                  className={`flex shrink-0 items-center gap-1 rounded-lg border-2 px-1.5 py-0.5 text-[11px] font-black tabular-nums sm:px-2.5 sm:py-1 sm:text-xs ${
                    isTurn && !reducedMotion ? 'scale-[1.02] shadow-xs' : ''
                  }`}
                >
                  <span aria-hidden="true">{team.symbol}</span>
                  <span className="hidden sm:inline">{team.shortName}</span>
                  <span>{team.score}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Auto-Read + SFX Mute + Pause Controls ONLY */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            data-testid="mystery-autoread-btn"
            onClick={onToggleAutoRead}
            aria-label={autoReadEnabled ? 'Matikan baca otomatis' : 'Aktifkan baca otomatis'}
            aria-pressed={autoReadEnabled}
            title={autoReadEnabled ? 'Audio Otomatis Aktif' : 'Audio Otomatis Manual'}
            className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-extrabold sm:h-10 sm:px-2.5 ${
              autoReadEnabled
                ? 'border-[#047857] bg-[#ECFDF5] text-[#065F46]'
                : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569] hover:bg-slate-100'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">
              {autoReadEnabled ? 'Auto-Baca' : 'Manual'}
            </span>
          </button>

          <button
            type="button"
            data-testid="mystery-sfx-btn"
            onClick={onToggleSfxMute}
            aria-label={sfxMuted ? 'Aktifkan efek suara' : 'Bisukan efek suara'}
            aria-pressed={sfxMuted}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#132342] hover:bg-slate-100 sm:h-10 sm:w-10 ${
              sfxMuted ? 'border-amber-400 bg-amber-50 text-amber-800' : ''
            }`}
          >
            {sfxMuted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            data-testid="mystery-pause-btn"
            onClick={onTogglePause}
            aria-label="Jeda permainan"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 text-xs font-extrabold text-[#132342] hover:bg-slate-100 sm:h-10 sm:px-3"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Jeda</span>
          </button>
        </div>
      </header>

      {/* 1B. Timed Detective Bar (Only when fastDetectiveTimerSec > 0 and not yet resolved) */}
      {timedEnabled && !state.isCurrentResolved && (
        <div
          data-testid="mystery-timer-bar"
          data-frozen={state.timerFrozenByHold ? 'true' : 'false'}
          className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1 text-xs font-black tabular-nums sm:gap-2.5 sm:py-1.5 ${
            state.timerFrozenByHold
              ? 'border-[#D97706] bg-[#FFFBEB] text-[#92400E]'
              : remainingSec <= 6
                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                : 'border-[#CBD5E1] bg-white text-[#132342]'
          }`}
        >
          <span className="inline-flex shrink-0 items-center gap-1">
            {state.timerFrozenByHold ? (
              <Hand className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
            ) : (
              <Timer className="h-3.5 w-3.5 text-[#1B4FD8]" aria-hidden="true" />
            )}
            <span data-testid="mystery-timer-seconds">
              {state.timerFrozenByHold
                ? `Ditahan (${remainingSec} dtk)`
                : `${remainingSec} dtk`}
            </span>
          </span>

          <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200">
            <div
              style={{width: `${timerProgressPct}%`}}
              className={`h-full rounded-full ${
                reducedMotion ? '' : 'transition-[width] duration-100 ease-linear'
              } ${
                state.timerFrozenByHold
                  ? 'bg-[#D97706]'
                  : remainingSec <= 6
                    ? 'bg-[#DC2626]'
                    : remainingSec <= 10
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#1B4FD8]'
              }`}
            />
          </div>

          <span className="shrink-0 text-[11px] font-extrabold opacity-85">
            +{potentialTier.points}
          </span>
        </div>
      )}

      {/* 2. Prompt + Anti-Spoiler Audio Strip */}
      <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 py-1 sm:px-4 sm:py-2">
        <div className="min-w-0 flex-1 text-sm font-black leading-snug text-[#132342] sm:text-base min-[1440px]:text-xl">
          <MathTextRenderer text={question.prompt} />
        </div>
        <div className="shrink-0">
          <AudioSpeakerButton
            questionId={question.id}
            audioType={
              state.revealedClueCount === 1 && !state.isCurtainRevealed
                ? question.audioType
                : 'tts'
            }
            audioContent={
              state.revealedClueCount === 1 && !state.isCurtainRevealed
                ? question.audioContent
                : ''
            }
            enableTts={true}
            textToSpeak={spokenCluesText}
            isOnline={isOnline}
            ifpSize={false}
            companionModeActive={companionSpeakerActive}
            onCompanionDispatch={onCompanionAudioDispatch}
            label={isPhone ? 'Dengar' : 'Dengar Petunjuk'}
          />
        </div>
      </div>

      {/* 3. Adaptive Anti-Spoiler Curtain (Full Lock / 3D Peek Tiles / Thin Banner / Revealed) */}
      <section
        data-testid="mystery-curtain"
        data-revealed={state.isCurtainRevealed ? 'true' : 'false'}
        data-peek-tiles={usePeekTiles && !state.isCurtainRevealed ? 'true' : 'false'}
        data-curtain-compact={!state.isCurtainRevealed && !canPeekVisual ? 'true' : 'false'}
        className="shrink-0"
      >
        {!state.isCurtainRevealed ? (
          !canPeekVisual ? (
            /* COMPACT THIN MYSTERY BANNER (48-54px) for no-visual or non-peekable items */
            <div className="flex h-[48px] items-center justify-between gap-2 rounded-xl border-2 border-[#1E3A5F] bg-[#132342] px-3.5 text-white shadow-xs sm:h-[54px] sm:px-4">
              <div className="flex min-w-0 items-center gap-2">
                <Lock className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span className="truncate text-xs font-extrabold text-white sm:text-sm">
                  Kotak Misteri Tertutup
                </span>
              </div>
              <span
                data-testid="mystery-potential-points"
                className="shrink-0 rounded-lg border border-amber-300/60 bg-amber-400/15 px-2.5 py-0.5 text-xs font-black tabular-nums text-amber-300 sm:text-sm"
              >
                Potensi +{potentialTier.points}
              </span>
            </div>
          ) : usePeekTiles ? (
            /* TAHAP 8B: INTIP UBIN 3D FLIP (rotateY) — visual behind 4 numbered tiles, ZERO jawaban in DOM! */
            <div className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-[#1E3A5F] bg-[#132342] px-2.5 py-1.5 text-white shadow-sm sm:gap-3 sm:px-5 sm:py-2.5">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <div
                  data-testid="mystery-peek-grid"
                  className="relative h-[58px] w-fit min-w-[58px] max-w-[168px] shrink-0 overflow-hidden rounded-xl border-2 border-amber-300/50 bg-white sm:h-[96px] sm:min-w-[96px] sm:max-w-[240px] phone-landscape:h-[60px]! phone-landscape:min-w-[60px]!"
                >
                  <div className="flex h-full w-full items-center justify-center">
                    <VisualMediaRenderer
                      visualType={question.visualType}
                      visualContent={question.visualContent}
                      isOnline={isOnline}
                      alt="Cuplikan gambar misteri"
                      size={isPhone ? 'sm' : 'md'}
                      className="border-0 bg-transparent p-1"
                    />
                  </div>
                  {/* 2x2 3D Flip Cover Tiles */}
                  <div
                    className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5"
                    style={{perspective: reducedMotion ? undefined : '800px'}}
                  >
                    {peekTileMask.map((isOpen, idx) => (
                      <div
                        key={idx}
                        data-testid={`mystery-peek-tile-${idx + 1}`}
                        data-tile-open={isOpen ? 'true' : 'false'}
                        style={
                          reducedMotion
                            ? {opacity: isOpen ? 0 : 1}
                            : {
                                transform: isOpen ? 'rotateY(180deg)' : 'rotateY(0deg)',
                                transformStyle: 'preserve-3d',
                                backfaceVisibility: 'hidden',
                                transition: 'transform 350ms ease, opacity 350ms ease',
                                opacity: isOpen ? 0 : 1,
                              }
                        }
                        className="flex items-center justify-center bg-[#132342] text-[11px] font-black tabular-nums text-amber-300 ring-1 ring-amber-300/35"
                      >
                        {idx + 1}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase sm:text-[11px]">
                    Intip Ubin · {peekTileMask.filter(Boolean).length}/4 Terbuka
                  </p>
                  <p className="text-sm font-black leading-tight text-white sm:text-lg">
                    Jawaban Terkunci
                  </p>
                  <p className="mt-0.5 hidden text-xs text-slate-300 sm:block">
                    Buka petunjuk berikutnya untuk membalik 1 ubin gambar lagi.
                  </p>
                </div>
              </div>

              <div
                data-testid="mystery-potential-points"
                className="shrink-0 rounded-xl border border-amber-300/60 bg-amber-400/15 px-2.5 py-1 text-right tabular-nums sm:px-4 sm:py-2"
              >
                <p className="text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                  Potensi
                </p>
                <p className="text-base font-black leading-tight text-amber-300 sm:text-2xl">
                  +{potentialTier.points}
                </p>
              </div>
            </div>
          ) : (
            /* DEFAULT FULL LOCKED VISUAL CURTAIN (strict anti-spoiler: NEVER renders visual or jawaban!) */
            <div className="flex h-[clamp(76px,13dvh,132px)] items-center justify-between gap-2.5 rounded-2xl border-2 border-[#1E3A5F] bg-[#132342] px-3 py-2 text-white shadow-sm sm:gap-3 sm:px-6 sm:py-2.5 phone-landscape:h-[58px]!">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <div
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-[#1E3A5F] sm:h-16 sm:w-16"
                >
                  <svg
                    viewBox="0 0 48 48"
                    className="h-7 w-7 sm:h-11 sm:w-11"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <rect
                      x="8"
                      y="17"
                      width="32"
                      height="23"
                      rx="4"
                      fill="#1D4ED8"
                      stroke="#FCD34D"
                      strokeWidth="2.5"
                    />
                    <path
                      d="M16 17V13C16 8.58172 19.5817 5 24 5C28.4183 5 32 8.58172 32 13V17"
                      stroke="#FEF3C7"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle cx="24" cy="28" r="4.5" fill="#FCD34D" />
                    <path
                      d="M24 31V35"
                      stroke="#FEF3C7"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase sm:text-[11px]">
                    Kotak Misteri Tertutup
                  </p>
                  <p className="text-sm font-black leading-tight text-white sm:text-lg">
                    Jawaban Terkunci
                  </p>
                </div>
              </div>

              <div
                data-testid="mystery-potential-points"
                className="shrink-0 rounded-xl border border-amber-300/60 bg-amber-400/15 px-2.5 py-1 text-right tabular-nums sm:px-4 sm:py-2"
              >
                <p className="text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                  Potensi
                </p>
                <p className="text-base font-black leading-tight text-amber-300 sm:text-2xl">
                  +{potentialTier.points}
                </p>
              </div>
            </div>
          )
        ) : (
          /* REVEALED STATE: Shows visual (if any) + bold jawaban + optional pembahasan */
          <div
            data-testid="mystery-revealed-card"
            className={`flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 shadow-sm sm:gap-4 sm:px-5 sm:py-3 ${
              reducedMotion ? '' : 'transition-all duration-300'
            } ${
              state.isTimedOutOnCurrent
                ? 'border-[#94A3B8] bg-[#F8FAFC]'
                : 'border-[#047857] bg-[#ECFDF5]'
            }`}
          >
            {question.hasVisual && (
              <VisualMediaRenderer
                visualType={question.visualType}
                visualContent={question.visualContent}
                isOnline={isOnline}
                alt={question.jawaban}
                size={isPhone ? 'sm' : 'md'}
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-black tracking-wider uppercase ${
                    state.isTimedOutOnCurrent ? 'text-[#334155]' : 'text-[#047857]'
                  }`}
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  {state.isTimedOutOnCurrent ? 'Waktu Habis · Jawaban' : 'Jawaban Terbuka'}
                </span>
                {state.lastResolution && (
                  <span
                    data-testid="mystery-resolution-badge"
                    className={`rounded-md px-2 py-0.5 text-[11px] font-black tabular-nums ${
                      state.lastResolution.solved
                        ? 'bg-[#047857] text-white'
                        : 'bg-[#475569] text-white'
                    }`}
                  >
                    {state.lastResolution.message}
                  </span>
                )}
              </div>
              <div
                data-testid="mystery-revealed-answer"
                className="mt-0.5 break-words text-base font-black text-[#064E3B] sm:text-xl min-[1440px]:text-2xl"
              >
                <MathTextRenderer text={question.jawaban} />
              </div>
              {question.pembahasan && (
                <p className="mt-0.5 line-clamp-2 text-xs text-[#065F46] sm:text-sm">
                  <MathTextRenderer text={question.pembahasan} />
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 4. Class Stage Team Duel Turn & Pass Banner */}
      {isTeamDuel && activeTeam && (
        <div
          data-testid="mystery-team-turn-banner"
          style={{
            backgroundColor: state.allTeamsTriedOnCurrent ? '#FFFBEB' : activeTeam.bgTintHex,
            borderColor: state.allTeamsTriedOnCurrent ? '#F59E0B' : activeTeam.borderHex,
            color: state.allTeamsTriedOnCurrent ? '#92400E' : activeTeam.textHex,
          }}
          className="flex shrink-0 items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold sm:px-4 sm:py-2 sm:text-sm"
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <span aria-hidden="true">{activeTeam.symbol}</span>
            <span className="truncate">
              {state.teamPassBanner ?? `Giliran Menebak: ${activeTeam.name}`}
            </span>
          </span>
          <span className="shrink-0 text-[11px] font-bold opacity-85 sm:text-xs">
            {state.allTeamsTriedOnCurrent
              ? 'Buka Jawaban'
              : `Aktif: ${activeTeam.name}`}
          </span>
        </div>
      )}

      {/* 5. Isolated Scrollable Progressive Clues Zone */}
      <section
        aria-label="Daftar petunjuk misteri"
        data-testid="mystery-clues-list"
        className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5 sm:gap-2 phone-landscape:min-h-[84px]!"
      >
        {revealedClues.map((clueText, idx) => (
          <div
            key={`clue-open-${question.id}-${idx}`}
            data-testid={`mystery-clue-open-${idx + 1}`}
            className="flex items-start gap-2.5 rounded-xl border-2 border-[#CBD5E1] bg-white px-3 py-2 shadow-2xs sm:px-4 sm:py-2.5"
          >
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FEF3C7] text-xs font-black tabular-nums text-[#92400E] sm:h-7 sm:w-7 sm:text-sm">
              {idx + 1}
            </span>
            <div className="min-w-0 flex-1 break-words text-xs font-semibold leading-snug text-[#0F172A] sm:text-sm min-[1440px]:text-lg">
              <MathTextRenderer text={clueText} />
            </div>
          </div>
        ))}

        {!state.isCurtainRevealed &&
          lockedClues.map((_, offset) => {
            const clueNumber = state.revealedClueCount + offset + 1;
            const isImmediateNext = offset === 0;
            const nextPotential = getMysteryPotentialTier(
              clueNumber,
              state.config.gameMode === 'solo_mcq' ? state.wrongPenaltyStepsOnCurrent : 0,
            ).points;
            const pulseNext = isImmediateNext && state.suggestNextCluePulse;

            return (
              <button
                key={`clue-locked-${question.id}-${clueNumber}`}
                type="button"
                data-testid={`mystery-unlock-clue-${clueNumber}`}
                disabled={!isImmediateNext || isTransitionLocked}
                onClick={isImmediateNext ? onUnlockNextClue : undefined}
                className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border-2 border-dashed px-3 py-2 text-left sm:min-h-[48px] sm:px-4 ${
                  reducedMotion ? '' : 'transition-all'
                } ${
                  pulseNext
                    ? 'border-[#D97706] bg-[#FFFBEB] text-[#92400E] shadow-xs ring-2 ring-amber-300'
                    : isImmediateNext
                      ? 'border-[#94A3B8] bg-[#F8FAFC] text-[#132342] hover:border-[#1B4FD8] hover:bg-[#EFF6FF]'
                      : 'cursor-not-allowed border-[#E2E8F0] bg-[#F8FAFC]/60 text-[#94A3B8]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2 text-xs font-extrabold sm:text-sm">
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isImmediateNext
                      ? pulseNext
                        ? `Butuh bantuan? Buka Petunjuk ${clueNumber}`
                        : `Buka Petunjuk ${clueNumber}`
                      : `Petunjuk ${clueNumber} (Terkunci)`}
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-black tabular-nums opacity-80 sm:text-xs">
                  Potensi +{nextPotential}
                </span>
              </button>
            );
          })}
      </section>

      {/* 6. Bottom Control Zone (Adaptive by Mode, Timed Detective, & Viewport) */}
      <footer
        data-testid="mystery-controls"
        className="shrink-0 border-t border-[#CBD5E1] pt-1.5 sm:pt-2"
      >
        {/* TIMED OUT GENTLE LEARNING NEXT BUTTON (Applies to all modes when 24s reached) */}
        {state.isTimedOutOnCurrent ? (
          <button
            type="button"
            data-testid="mystery-next-btn"
            disabled={isTransitionLocked}
            onClick={onNextMystery}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#132342] px-6 font-black text-white shadow-sm hover:bg-[#1E3A5F] ${actionBtnHeight}`}
          >
            <span>
              {isLastQuestion
                ? 'Lihat Podium & Galeri Misteri'
                : isBoardMode
                  ? 'Kembali ke Papan Kotak Nomor'
                  : 'Lanjut ke Misteri Berikutnya'}
            </span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : state.config.gameMode === 'solo_mcq' ? (
          /* MODE A: SOLO MCQ */
          !state.isCurrentResolved ? (
            <div
              data-testid="mystery-mcq-grid"
              data-grid-layout={state.currentGridLayout}
              className={
                state.currentGridLayout === 'stack_1x4'
                  ? 'grid grid-cols-1 gap-1.5 sm:gap-2 phone-landscape:grid-cols-2!'
                  : 'grid grid-cols-2 gap-1.5 sm:gap-2.5'
              }
            >
              {state.currentOptions.map((opt, idx) => {
                const isEliminated = state.eliminatedOptionIds.includes(opt.id);
                const isShaking = !reducedMotion && shakingOptionId === opt.id;
                const optionHeight =
                  state.currentGridLayout === 'stack_1x4'
                    ? isPhone
                      ? 'min-h-[42px] py-1.5'
                      : 'min-h-[50px] py-2'
                    : isIfp
                      ? 'min-h-[76px] py-3'
                      : childTouchZone
                        ? 'min-h-[56px] sm:min-h-[68px] py-2'
                        : 'min-h-[50px] sm:min-h-[60px] py-2';

                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`mystery-mcq-option-${idx}`}
                    data-option-eliminated={isEliminated ? 'true' : 'false'}
                    disabled={isEliminated || isTransitionLocked}
                    onClick={() => onSubmitMcqOption(opt.id)}
                    className={`flex w-full min-w-0 items-center gap-2 rounded-xl border-2 px-2.5 text-left font-bold sm:gap-3 sm:px-3.5 ${optionHeight} ${
                      reducedMotion ? '' : 'transition-all'
                    } ${
                      isShaking
                        ? 'translate-x-1 border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                        : isEliminated
                          ? 'cursor-not-allowed border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] line-through opacity-65'
                          : 'border-[#CBD5E1] bg-white text-[#0F172A] shadow-2xs hover:border-[#1B4FD8] hover:bg-[#EFF6FF]'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black sm:h-8 sm:w-8 sm:text-sm ${
                        isEliminated
                          ? 'bg-[#E2E8F0] text-[#94A3B8]'
                          : 'bg-[#132342] text-white'
                      }`}
                    >
                      {opt.letter}
                    </span>
                    <span className="min-w-0 flex-1 break-words whitespace-normal text-xs leading-snug sm:text-sm min-[1440px]:text-lg">
                      <MathTextRenderer text={opt.label} />
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              data-testid="mystery-next-btn"
              disabled={isTransitionLocked}
              onClick={onNextMystery}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4FD8] px-6 font-black text-white shadow-sm hover:bg-[#163FB0] ${actionBtnHeight}`}
            >
              <span>{isLastQuestion ? 'Lihat Podium & Galeri Misteri' : 'Misteri Berikutnya'}</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          )
        ) : state.config.gameMode === 'solo_selfcheck' ? (
          /* MODE B: SOLO SELF-CHECK (KARTU JUJUR) */
          !state.isCurtainRevealed ? (
            <div className="flex items-stretch gap-2">
              {canUnlockMore && (
                <button
                  type="button"
                  data-testid="mystery-clue-btn"
                  disabled={isTransitionLocked}
                  onClick={onUnlockNextClue}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-[#CBD5E1] bg-white px-3 font-extrabold text-[#132342] hover:bg-slate-50 ${actionBtnHeight}`}
                >
                  <Unlock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Buka Petunjuk</span>
                </button>
              )}
              <button
                type="button"
                data-testid="mystery-reveal-btn"
                disabled={isTransitionLocked}
                onClick={onRevealCurtain}
                className={`inline-flex flex-[1.5] items-center justify-center gap-2 rounded-2xl bg-[#1B4FD8] px-4 font-black text-white shadow-sm hover:bg-[#163FB0] ${actionBtnHeight}`}
              >
                <Eye className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Buka Jawaban!</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <button
                type="button"
                data-testid="mystery-judge-correct-btn"
                disabled={isTransitionLocked}
                onClick={() => onJudgeRevealed(true)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#047857] px-3 font-black text-white shadow-sm hover:bg-[#065F46] ${actionBtnHeight}`}
              >
                <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Tebakanku Benar! (+{potentialTier.points})
                </span>
              </button>
              <button
                type="button"
                data-testid="mystery-judge-wrong-btn"
                disabled={isTransitionLocked}
                onClick={() => onJudgeRevealed(false)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#CBD5E1] bg-white px-3 font-black text-[#334155] hover:bg-slate-50 ${actionBtnHeight}`}
              >
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">Masih Belajar (Lanjut)</span>
              </button>
            </div>
          )
        ) : (
          /* MODE C: CLASS STAGE (1 KELAS KOMPAK & DUEL 2-4 REGU + DETEKTIF CEPAT TAHAN WAKTU) */
          !state.isCurtainRevealed ? (
            <div className="flex flex-col gap-1.5 sm:gap-2">
              {timedEnabled && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="mystery-hold-timer-btn"
                    disabled={isTransitionLocked}
                    onClick={state.timerFrozenByHold ? onResumeTimerFromHold : onHoldTimer}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 px-3 font-black ${actionBtnHeight} ${
                      state.timerFrozenByHold
                        ? 'border-[#047857] bg-[#ECFDF5] text-[#065F46] hover:bg-emerald-100'
                        : 'border-[#D97706] bg-[#D97706] text-white shadow-sm hover:bg-[#B45309]'
                    }`}
                  >
                    <Hand className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="truncate">
                      {state.timerFrozenByHold
                        ? 'Lanjutkan Timer'
                        : 'Jawab Sekarang! (Tahan Waktu)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="mystery-reveal-btn"
                    disabled={isTransitionLocked}
                    onClick={onRevealCurtain}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#1B4FD8] px-3 font-black text-white shadow-sm hover:bg-[#163FB0] ${actionBtnHeight}`}
                  >
                    <Eye className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="truncate">Buka Jawaban!</span>
                  </button>
                </div>
              )}

              <div
                className={`grid gap-2 ${
                  timedEnabled
                    ? isTeamDuel
                      ? 'grid-cols-2'
                      : 'grid-cols-1'
                    : isTeamDuel
                      ? 'grid-cols-3'
                      : 'grid-cols-2'
                }`}
              >
                <button
                  type="button"
                  data-testid="mystery-clue-btn"
                  disabled={!canUnlockMore || isTransitionLocked}
                  onClick={onUnlockNextClue}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 px-2.5 font-extrabold ${
                    timedEnabled ? 'min-h-[44px] sm:min-h-[50px] text-xs sm:text-sm' : actionBtnHeight
                  } ${
                    canUnlockMore
                      ? 'border-[#CBD5E1] bg-white text-[#132342] hover:bg-slate-50'
                      : 'cursor-not-allowed border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8]'
                  }`}
                >
                  <Unlock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {canUnlockMore ? 'Buka Petunjuk' : 'Semua Terbuka'}
                  </span>
                </button>

                {isTeamDuel && (
                  <button
                    type="button"
                    data-testid="mystery-pass-team-btn"
                    disabled={isTransitionLocked}
                    onClick={onPassClassTeam}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] px-2.5 font-black text-[#92400E] hover:bg-amber-100 ${
                      timedEnabled ? 'min-h-[44px] sm:min-h-[50px] text-xs sm:text-sm' : actionBtnHeight
                    }`}
                  >
                    <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">Salah → Lempar Regu</span>
                  </button>
                )}

                {!timedEnabled && (
                  <button
                    type="button"
                    data-testid="mystery-reveal-btn"
                    disabled={isTransitionLocked}
                    onClick={onRevealCurtain}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#1B4FD8] px-3 font-black text-white shadow-sm hover:bg-[#163FB0] ${actionBtnHeight}`}
                  >
                    <Eye className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="truncate">Buka Jawaban!</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <button
                type="button"
                data-testid="mystery-judge-correct-btn"
                disabled={isTransitionLocked}
                onClick={() => onJudgeRevealed(true)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#047857] px-3 font-black text-white shadow-sm hover:bg-[#065F46] ${actionBtnHeight}`}
              >
                <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {isTeamDuel && activeTeam
                    ? `Benar · ${activeTeam.shortName} (+${potentialTier.points})`
                    : `Benar! (+${potentialTier.points})`}
                </span>
              </button>
              <button
                type="button"
                data-testid="mystery-judge-wrong-btn"
                disabled={isTransitionLocked}
                onClick={() => onJudgeRevealed(false)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#CBD5E1] bg-white px-3 font-black text-[#334155] hover:bg-slate-50 ${actionBtnHeight}`}
              >
                <X className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">Belum Tepat → Lanjut</span>
              </button>
            </div>
          )
        )}

        {/* Quiet Desktop Keyboard Hint */}
        <p className="mt-1 hidden text-center text-[11px] font-semibold text-[#64748B] lg:block">
          {state.config.gameMode === 'solo_mcq'
            ? 'Keyboard: 1–4 Pilih Jawaban · Space/Enter/C Petunjuk/Lanjut · P Jeda'
            : timedEnabled
              ? 'Keyboard: Space Tahan/Lanjut Waktu · C Petunjuk · R Buka Jawaban · B Benar · L Lempar/Lanjut · P Jeda'
              : 'Keyboard: Space/Enter/C Petunjuk · R Buka Jawaban · B Benar · L Lempar/Lanjut · P Jeda'}
        </p>
      </footer>

      {/* 7. Kotak Berkah (+50 Bonus) Non-Destructive Announcement Overlay */}
      {state.activeLuckyBoxBanner && (
        <div
          data-testid="mystery-lucky-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Kotak Berkah"
          className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-[#0F172A]/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-400 bg-white p-5 text-center shadow-xl sm:p-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#D97706]">
              <Gift className="h-8 w-8" aria-hidden="true" />
            </div>
            <p className="mt-2 text-xs font-black tracking-wider text-[#B45309] uppercase">
              Kotak #{state.activeLuckyBoxBanner.tileNumber} · Bonus Keberuntungan
            </p>
            <h2 className="mt-1 text-xl font-black text-[#132342] sm:text-2xl">
              Kotak Berkah! +{state.activeLuckyBoxBanner.bonusPoints} Poin
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
              {state.activeLuckyBoxBanner.message}
            </p>
            <button
              type="button"
              data-testid="mystery-lucky-continue-btn"
              onClick={onDismissLuckyBanner}
              className="mt-4 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-5 font-black text-white hover:bg-[#B45309]"
            >
              <span>Lanjut Pecahkan Misterinya!</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* 8. Pause Overlay (includes Kurangi Animasi toggle) */}
      {state.phase === 'paused' && (
        <div
          data-testid="mystery-pause-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Permainan Dijeda"
          className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-[#0F172A]/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-[#1E3A5F] bg-white p-5 text-center shadow-xl">
            <h2 className="text-xl font-black text-[#132342]">Permainan Dijeda</h2>
            <p className="mt-1 text-xs text-[#475569] sm:text-sm">
              Waktu sesi dan timer Detektif Cepat dihentikan presisi hingga Anda melanjutkan.
            </p>

            <button
              type="button"
              data-testid="mystery-reduced-motion-btn"
              aria-pressed={reducedMotion}
              onClick={onToggleReducedMotion}
              className={`mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold ${
                reducedMotion
                  ? 'border-[#1B4FD8] bg-[#EFF6FF] text-[#1E3A8A]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Kurangi Animasi
              </span>
              <span>{reducedMotion ? 'Aktif' : 'Nonaktif'}</span>
            </button>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="mystery-resume-btn"
                onClick={onTogglePause}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-5 font-black text-white hover:bg-[#163FB0]"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Lanjutkan Bermain</span>
              </button>
              <button
                type="button"
                data-testid="mystery-finish-early-btn"
                onClick={onFinishEarly}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-[#CBD5E1] bg-white px-5 text-sm font-extrabold text-[#334155] hover:bg-slate-50"
              >
                Akhiri &amp; Lihat Galeri Misteri
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
