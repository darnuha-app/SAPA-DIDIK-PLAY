import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Flag,
  Flame,
  HelpCircle,
  Lightbulb,
  Lock,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  GameConfettiCanvas,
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
  MILLIONAIRE_PRO_ASSETS,
  MILLIONAIRE_PRO_ATMOSPHERE_CROSSFADE_MS,
  MILLIONAIRE_PRO_ATMOSPHERES,
  getAssetSrcWithFallback,
  preloadMillionaireProAssets,
  type AtmospherePreference,
  type MillionaireProAssetKey,
} from './assets';
import {
  DEFAULT_MILLIONAIRE_PRO_CONFIG,
  SUMMIT_ALTITUDE_MDPL,
  adjustAskClassVote,
  advanceToNextTurn,
  applyFiftyFifty,
  applyHintOrSwap,
  buildMillionaireProSessionScorePayload,
  closeAskClass,
  createInitialMillionaireProState,
  detectDeviceClass,
  formatAltitudeMdpl,
  formatPointsPts,
  getAskClassAvailability,
  getCurrentQuestion,
  getFiftyFiftyAvailability,
  getHintOrSwapAvailability,
  getSharedPromptSnapshot,
  getTeamActiveHint,
  getTeamCurrentQuestion,
  getTeamEliminatedOptions,
  getTeamTurnStatus,
  inspectAndExtractPlayableMountainQuestions,
  isIndependentRaceMode,
  lockSelectedAnswer,
  normalizeWrongPenaltySeconds,
  openAskClass,
  resolveAnswerReveal,
  resolveMillionaireProKeyboardAction,
  resolveRevealDelayMs,
  selectOption,
  setAtmospherePreference,
  simulateAskClassPoll,
  tickIndependentRacePenalties,
  tickQuestionTimer,
  togglePauseMillionairePro,
  walkAwaySafe,
  type MillionaireProConfig,
  type MillionaireProGameState,
  type SharedPromptSnapshot,
  type TeamExpeditionState,
  type TeamId,
} from './engine';
import {AskClassModal} from './AskClassModal';
import {MillionaireProLobby} from './MillionaireProLobby';
import {MountainProgressTrack} from './MountainProgressTrack';

const ATMOSPHERE_SHORT_TABS: ReadonlyArray<{
  id: AtmospherePreference;
  label: string;
}> = [
  {id: 'auto', label: 'Auto'},
  {id: 'pagi', label: 'Pagi'},
  {id: 'siang', label: 'Siang'},
  {id: 'senja', label: 'Senja'},
];

function formatTimerClock(remainingMs: number | null): string {
  if (remainingMs === null) return '--:--';
  const totalSec = Math.ceil(Math.max(0, remainingMs) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface TeamArenaPanelProps {
  team: TeamExpeditionState;
  gameState: MillionaireProGameState;
  sharedPrompt: SharedPromptSnapshot;
  packSubject: string;
  isSolo: boolean;
  isOnline: boolean;
  childTouchZone?: boolean;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: GameStagePluginProps['onCompanionAudioDispatch'];
  failedAssets: ReadonlySet<MillionaireProAssetKey>;
  onAssetError: (key: MillionaireProAssetKey) => void;
  onSelectOption: (optionIndex: number, teamId: TeamId) => void;
  onLockAnswer: (teamId: TeamId) => void;
  onUseFiftyFifty: (teamId: TeamId) => void;
  onOpenAskClass: (teamId: TeamId) => void;
  onUseHintOrSwap: (teamId: TeamId) => void;
  onRequestWalkAway: (teamId: TeamId) => void;
  onAdvanceNext: () => void;
}

const TeamArenaPanel: React.FC<TeamArenaPanelProps> = ({
  team,
  gameState,
  sharedPrompt,
  packSubject,
  isSolo,
  isOnline,
  childTouchZone = false,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  failedAssets,
  onAssetError,
  onSelectOption,
  onLockAnswer,
  onUseFiftyFifty,
  onOpenAskClass,
  onUseHintOrSwap,
  onRequestWalkAway,
  onAdvanceNext,
}) => {
  const isRed = team.id === 'red';
  const isFastRace = sharedPrompt.isFastRace;
  const isIndependentRace = sharedPrompt.isIndependentRace;
  const lane = isIndependentRace ? (gameState.teamRace?.[team.id] ?? null) : null;
  const penaltyRemainingMs = lane?.penaltyRemainingMs ?? 0;
  const penaltyDurationMs = lane?.penaltyDurationMs ?? 3000;
  const isInPenalty = isIndependentRace && penaltyRemainingMs > 0;
  const turnStatus = getTeamTurnStatus(gameState, team.id);
  const isMyTurn =
    isSolo ||
    turnStatus === 'GILIRAN' ||
    turnStatus === 'ADU CEPAT' ||
    turnStatus === 'REBUT' ||
    turnStatus === 'BALAP';
  const isClaimedByMe = isSolo || gameState.activeTeam === team.id;
  const isPlaying = gameState.phase === 'playing';
  const isRevealing = gameState.phase === 'revealing';
  const isFeedback = gameState.phase === 'round_feedback';
  const canInteract = isMyTurn && isPlaying && !gameState.askClassOpen;

  const question = isIndependentRace
    ? getTeamCurrentQuestion(gameState, team.id)
    : sharedPrompt.question;
  const eliminatedOptions = isIndependentRace
    ? getTeamEliminatedOptions(gameState, team.id)
    : sharedPrompt.eliminatedOptionIndices;
  const activeHintText = isIndependentRace
    ? getTeamActiveHint(gameState, team.id)
    : sharedPrompt.activeHintText;
  const swappedQuestionNotice = isIndependentRace
    ? Boolean(lane?.swappedQuestionNotice)
    : sharedPrompt.swappedQuestionNotice;

  const fiftyAvail = getFiftyFiftyAvailability(gameState, team.id);
  const askAvail = getAskClassAvailability(gameState, team.id);
  const hintAvail = getHintOrSwapAvailability(gameState, team.id);

  const crestKey: MillionaireProAssetKey = isRed ? 'crestRed' : 'crestBlue';
  const accentBorder = isInPenalty
    ? 'border-rose-500 ring-2 ring-rose-400/70'
    : isRed
      ? isMyTurn
        ? 'border-red-500 ring-2 ring-red-400/70'
        : 'border-red-300/60'
      : isMyTurn
        ? 'border-blue-500 ring-2 ring-blue-400/70'
        : 'border-blue-300/60';

  const headerGradient = isRed
    ? 'from-red-700 via-red-600 to-rose-700'
    : 'from-blue-700 via-blue-600 to-indigo-700';

  const optionDefaultTone = isRed
    ? 'border-red-300 bg-gradient-to-b from-red-500 to-red-600 text-white hover:from-red-400 hover:to-red-500'
    : 'border-blue-300 bg-gradient-to-b from-blue-500 to-blue-600 text-white hover:from-blue-400 hover:to-blue-500';

  const showLastOutcomeHere =
    !isIndependentRace &&
    isFeedback &&
    (gameState.lastOutcome?.teamId === team.id ||
      (isFastRace &&
        gameState.lastOutcome?.result === 'timeout' &&
        sharedPrompt.fastRaceLockedTeams.length === 0));

  return (
    <article
      data-testid={`mp-team-panel-${team.id}`}
      data-turn-status={turnStatus}
      className={`flex h-full min-h-0 flex-col overflow-hidden rounded-3xl border-2 bg-[#FFFBF0]/95 text-slate-900 shadow-xl backdrop-blur-md transition-opacity duration-200 ${accentBorder} ${
        !isMyTurn && !isFeedback ? 'opacity-80' : 'opacity-100'
      }`}
    >
      {/* Team HUD Header (Crest + Score + Explicit Turn Status Badge) */}
      <header
        className={`flex shrink-0 items-center justify-between gap-2 bg-gradient-to-r px-3 py-2.5 text-white ${headerGradient}`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={getAssetSrcWithFallback(crestKey, failedAssets)}
            alt={MILLIONAIRE_PRO_ASSETS[crestKey].alt}
            referrerPolicy="no-referrer"
            onError={() => onAssetError(crestKey)}
            className="h-12 w-12 shrink-0 object-contain drop-shadow sm:h-14 sm:w-14"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate font-display text-sm font-extrabold tracking-tight sm:text-base">
                {team.name}
              </h3>
            </div>
            <p className="font-mono text-lg font-black leading-tight text-amber-200 tabular-nums sm:text-xl">
              {formatPointsPts(team.score)}
            </p>
            <p className="text-[11px] font-bold text-white/90 tabular-nums">
              Pos {team.reachedLevel}/{gameState.ladder.length} ·{' '}
              {formatAltitudeMdpl(team.currentAltitude)}
            </p>
          </div>
        </div>

        {/* Explicit Turn Guard / Fast-Race / Balap Puncak Badge */}
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            data-testid={`mp-turn-badge-${team.id}`}
            className={`inline-flex min-h-[28px] items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-black tracking-wide whitespace-nowrap tabular-nums ${
              turnStatus === 'BALAP'
                ? 'bg-orange-400 text-slate-950 shadow-sm'
                : turnStatus === 'PENALTI'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : turnStatus === 'GILIRAN' || turnStatus === 'ADU CEPAT'
                    ? 'bg-amber-300 text-slate-950 shadow-sm'
                    : turnStatus === 'REBUT'
                      ? 'bg-emerald-300 text-emerald-950 shadow-sm'
                      : turnStatus === 'TERKUNCI'
                        ? 'bg-rose-950/60 text-rose-200'
                        : turnStatus === 'AMAN'
                          ? 'bg-emerald-200 text-emerald-950'
                          : 'bg-slate-950/45 text-white/90'
            }`}
          >
            {turnStatus === 'ADU CEPAT' && (
              <Zap className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
            )}
            {turnStatus === 'BALAP' && (
              <Flame className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
            )}
            {turnStatus === 'PENALTI' && (
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
            <span>
              {turnStatus === 'PENALTI'
                ? `PENALTI ${(penaltyRemainingMs / 1000).toFixed(1)}d`
                : turnStatus}
            </span>
          </span>
          {team.streak >= 2 && (
            <span className="font-mono text-[11px] font-extrabold text-amber-200 tabular-nums">
              Streak ×{team.streak}
            </span>
          )}
        </div>
      </header>

      {/* Shared / Per-Team Prompt & Options Body */}
      <div
        className={`flex min-h-0 flex-1 flex-col justify-between overflow-y-auto p-3 sm:p-4 ${
          childTouchZone ? 'pt-4' : ''
        }`}
      >
        <div>
          {/* Question Header Metadata (Unboxed Clean Text) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/90 pb-2 text-xs font-extrabold text-amber-900">
            <span>
              {isIndependentRace
                ? `MENUJU POS ${Math.min(gameState.ladder.length, team.reachedLevel + 1)} / ${gameState.ladder.length}`
                : `SOAL ${sharedPrompt.questionNumber} / ${sharedPrompt.totalQuestions}`}
              {question?.tipe === 'boolean' ? ' · Benar / Salah' : ''}
            </span>
            <span className="truncate max-w-[160px] text-slate-600">
              {packSubject}
            </span>
          </div>

          {/* Prompt Text (Single Shared Prompt Source) */}
          {question ? (
            <div className="mt-3">
              <div
                data-testid={`mp-prompt-text-${team.id}`}
                className="text-center font-display text-sm font-extrabold leading-snug text-slate-900 sm:text-base xl:text-lg min-[1440px]:text-xl"
              >
                <MathTextRenderer text={question.pertanyaan} />
              </div>

              {/* Optional Visual Media & Audio Speaker (Active Panel) */}
              {question.visualType !== 'none' && question.visualContent && (
                <div className="mt-2.5 flex justify-center">
                  <VisualMediaRenderer
                    visualType={question.visualType}
                    visualContent={question.visualContent}
                    isOnline={isOnline}
                    size="sm"
                  />
                </div>
              )}

              {isMyTurn && (question.audioType !== 'none' || question.enableTts) && (
                <div className="mt-2 flex justify-center">
                  <AudioSpeakerButton
                    questionId={question.id}
                    audioType={question.audioType}
                    audioContent={question.audioContent}
                    enableTts={question.enableTts}
                    textToSpeak={question.pertanyaan}
                    isOnline={isOnline}
                    companionModeActive={companionSpeakerActive}
                    onCompanionDispatch={onCompanionAudioDispatch}
                    compact
                  />
                </div>
              )}

              {/* Lifeline 3 Hint / Swap Notice */}
              {activeHintText && isMyTurn && (
                <div
                  role="status"
                  data-testid="mp-active-hint-banner"
                  className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950"
                >
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>{activeHintText}</span>
                </div>
              )}

              {swappedQuestionNotice && isMyTurn && (
                <div
                  role="status"
                  className="mt-2 flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-900"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                  <span>Soal cadangan aktif (Jalur Cadangan)</span>
                </div>
              )}
            </div>
          ) : null}

          {/* Round Feedback Banner on Acting Team */}
          {showLastOutcomeHere && gameState.lastOutcome && (
            <div
              role="status"
              data-testid="mp-round-feedback-banner"
              className={`mt-3 rounded-2xl border-2 px-3 py-2.5 text-xs font-bold ${
                gameState.lastOutcome.result === 'correct'
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                  : 'border-rose-400 bg-rose-50 text-rose-950'
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold">
                {gameState.lastOutcome.result === 'correct' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                )}
                <span>
                  {gameState.lastOutcome.result === 'correct'
                    ? `Benar! Naik ke Pos ${gameState.lastOutcome.toLevel} (+${gameState.lastOutcome.pointsDelta} PTS)`
                    : gameState.lastOutcome.result === 'timeout'
                      ? isFastRace && sharedPrompt.fastRaceLockedTeams.length === 0
                        ? 'Waktu habis! Belum ada tim yang menjawab soal ini.'
                        : gameState.lastOutcome.fellToSafeHaven
                          ? `Waktu habis! Kembali ke Titik Aman Pos ${gameState.lastOutcome.toLevel}.`
                          : 'Waktu habis! Lanjut ke soal berikutnya.'
                      : gameState.lastOutcome.fellToSafeHaven
                        ? `Belum tepat! Posisi turun ke Titik Aman Pos ${gameState.lastOutcome.toLevel}.`
                        : isFastRace
                          ? 'Belum tepat! Lanjut ke soal berikutnya.'
                          : 'Belum tepat! Giliran berpindah ke tim lawan.'}
                </span>
              </div>
              {question?.pembahasan && (
                <p className="mt-1 leading-snug font-medium text-slate-700">
                  {question.pembahasan}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Interactive A-D Option Grid + Confirm / Next CTA + Lifelines */}
        <div className="mt-3 space-y-2.5">
          {/* Balap Puncak: Per-team wrong-answer lockout countdown */}
          {isInPenalty && (
            <div
              role="status"
              data-testid={`mp-penalty-banner-${team.id}`}
              className="overflow-hidden rounded-xl border-2 border-rose-400 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-950"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  <span>Belum tepat! Panel terkunci sementara</span>
                </span>
                <span className="font-mono text-sm font-black text-rose-700 tabular-nums">
                  {(penaltyRemainingMs / 1000).toFixed(1)}d
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-rose-200">
                <div
                  className="h-full rounded-full bg-rose-600 transition-[width] duration-100 ease-linear"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (penaltyRemainingMs / Math.max(1, penaltyDurationMs)) * 100),
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Balap Puncak: Non-blocking celebratory climb micro-banner */}
          {isIndependentRace &&
            !isInPenalty &&
            isPlaying &&
            lane?.lastFeedback?.result === 'correct' && (
              <div
                role="status"
                data-testid={`mp-race-flash-${team.id}`}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-900"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  Benar! Naik ke Pos {lane.lastFeedback.toLevel} (+
                  {lane.lastFeedback.pointsDelta} PTS) — lanjut!
                </span>
              </div>
            )}

          {isIndependentRace && !isInPenalty && isPlaying && turnStatus === 'BALAP' && (
            <p className="text-center text-[11px] font-extrabold text-orange-800">
              Balap Puncak! Langsung jawab secepat mungkin · Tombol{' '}
              {isRed ? '1–4 / Q–R' : '7–0 / U–P'}
            </p>
          )}

          {isFastRace && isPlaying && turnStatus === 'REBUT' && (
            <div
              role="status"
              data-testid={`mp-rebound-banner-${team.id}`}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-center text-xs font-extrabold text-emerald-900"
            >
              <Zap className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>Kesempatan Rebut! Lawan belum tepat — langsung jawab!</span>
            </div>
          )}

          {isFastRace && isPlaying && turnStatus === 'ADU CEPAT' && (
            <p className="text-center text-[11px] font-extrabold text-amber-800">
              Adu Rebutan! Sentuh jawaban tercepat · Tombol {isRed ? '1–4 / Q–R' : '7–0 / U–P'}
            </p>
          )}

          {!isMyTurn && !isFeedback && !isInPenalty && (
            <p className="text-center text-xs font-extrabold text-slate-500">
              {turnStatus === 'AMAN'
                ? 'Skor sudah diamankan — menunggu lawan selesai.'
                : turnStatus === 'TERKUNCI'
                  ? 'Jawaban belum tepat — tim lawan mendapat kesempatan rebut.'
                  : 'Mode Siaga — menunggu giliran tim lawan menjawab.'}
            </p>
          )}

          {question && (
            <div
              className={`grid gap-2 ${
                question.options.length <= 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {question.options.map((opt, idx) => {
                const isEliminated = eliminatedOptions.includes(idx);
                const isSelected =
                  !isIndependentRace &&
                  isClaimedByMe &&
                  sharedPrompt.selectedOptionIndex === idx;
                const isLocked =
                  !isIndependentRace &&
                  isClaimedByMe &&
                  sharedPrompt.lockedOptionIndex === idx;
                const isCorrectRevealed =
                  !isIndependentRace &&
                  sharedPrompt.revealedCorrectIndex === idx &&
                  (isFeedback || gameState.phase === 'finished');
                const isWrongLocked =
                  (isInPenalty && lane?.wrongOptionIndex === idx) ||
                  (isLocked &&
                    sharedPrompt.revealedCorrectIndex !== null &&
                    sharedPrompt.revealedCorrectIndex !== idx &&
                    isFeedback);

                let stateClasses = optionDefaultTone;
                if (isEliminated) {
                  stateClasses =
                    'border-slate-200 bg-slate-100 text-slate-400 line-through opacity-45';
                } else if (isCorrectRevealed) {
                  stateClasses =
                    'border-emerald-300 bg-emerald-600 text-white ring-2 ring-emerald-300';
                } else if (isWrongLocked) {
                  stateClasses =
                    'border-rose-300 bg-rose-700 text-white ring-2 ring-rose-300';
                } else if (isLocked || (isSelected && isRevealing)) {
                  stateClasses =
                    'border-amber-200 bg-amber-500 text-slate-950 ring-2 ring-amber-300';
                } else if (isSelected) {
                  stateClasses =
                    'border-amber-300 bg-amber-400 text-slate-950 ring-2 ring-amber-200';
                } else if (!canInteract) {
                  stateClasses = isRed
                    ? 'border-red-200 bg-red-100/80 text-red-950/75'
                    : 'border-blue-200 bg-blue-100/80 text-blue-950/75';
                }

                return (
                  <button
                    key={`${team.id}-opt-${question.id}-${idx}`}
                    type="button"
                    data-testid={`mp-opt-${team.id}-${idx}`}
                    disabled={!canInteract || isEliminated}
                    onClick={() => onSelectOption(idx, team.id)}
                    className={`flex min-h-[50px] min-[1440px]:min-h-[60px] items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-xs font-extrabold shadow-xs transition-transform active:scale-[0.99] disabled:cursor-not-allowed sm:text-sm min-[1440px]:text-base ${stateClasses}`}
                  >
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/15 font-display text-xs font-black">
                      {opt.letter}
                    </span>
                    <span className="min-w-0 flex-1 leading-snug">
                      <MathTextRenderer text={opt.label} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Confirm Lock Button (when confirm mode & option selected, non-fast-race & non-independent-race) */}
          {canInteract &&
            !isFastRace &&
            !isIndependentRace &&
            gameState.config.confirmationMode === 'confirm' &&
            sharedPrompt.selectedOptionIndex !== null && (
              <button
                type="button"
                data-testid={`mp-lock-btn-${team.id}`}
                onClick={() => onLockAnswer(team.id)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 font-display text-sm font-black text-slate-950 shadow hover:bg-amber-400"
              >
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Kunci Jawaban ({question?.options[sharedPrompt.selectedOptionIndex]?.letter})
                </span>
              </button>
            )}

          {/* Revealing Indicator */}
          {isRevealing && isClaimedByMe && (
            <div
              role="status"
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-100 px-3 text-xs font-extrabold text-amber-950"
            >
              <Compass className="h-4 w-4 animate-spin text-amber-700" aria-hidden="true" />
              <span>Memeriksa jawaban...</span>
            </div>
          )}

          {/* Advance to Next Turn Button (during round_feedback) */}
          {showLastOutcomeHere && (
            <button
              type="button"
              data-testid="mp-next-turn-btn"
              onClick={onAdvanceNext}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 font-display text-sm font-extrabold text-white shadow hover:bg-emerald-700"
            >
              <span>Lanjut ke Soal Berikutnya</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          )}

          {/* Team Lifelines & Walk Away Bar */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-amber-200/80 pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid={`mp-ll-5050-${team.id}`}
                disabled={!fiftyAvail.available}
                title={fiftyAvail.reason ?? 'Hilangkan 2 opsi salah (50:50)'}
                onClick={() => onUseFiftyFifty(team.id)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-extrabold text-slate-800 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>50:50</span>
              </button>

              <button
                type="button"
                data-testid={`mp-ll-ask-${team.id}`}
                disabled={!askAvail.available}
                title={askAvail.reason ?? 'Tanya Kelas (Timer dijeda)'}
                onClick={() => onOpenAskClass(team.id)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-extrabold text-slate-800 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Users className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                <span>Tanya</span>
              </button>

              <button
                type="button"
                data-testid={`mp-ll-hint-${team.id}`}
                disabled={!hintAvail.available}
                title={hintAvail.reason ?? 'Petunjuk atau Ganti Soal Cadangan'}
                onClick={() => onUseHintOrSwap(team.id)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-extrabold text-slate-800 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  {hintAvail.mode === 'swap'
                    ? 'Ganti'
                    : hintAvail.mode === 'exhausted'
                      ? 'Habis'
                      : 'Petunjuk'}
                </span>
              </button>
            </div>

            <button
              type="button"
              data-testid={`mp-walkaway-${team.id}`}
              disabled={!canInteract}
              onClick={() => onRequestWalkAway(team.id)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Amankan</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

/**
 * Main Orchestrator for Puncak Juara Ilmu Pro (`millionaire_quiz_premium`).
 */
export const MillionaireProGame: React.FC<GameStagePluginProps> = ({
  activePack,
  initialPlayMode,
  childTouchZone,
  isOnline,
  onDataMutated,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  availablePacks,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  isLicensedOffline = true,
  onRequireUpgrade,
}) => {
  const [rawRecords, setRawRecords] = useState<QuestionItemRecord[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [config, setConfig] = useState<MillionaireProConfig>(() => ({
    ...DEFAULT_MILLIONAIRE_PRO_CONFIG,
    playMode: initialPlayMode === 'solo' ? 'solo' : 'local_teams',
  }));
  const [gameState, setGameState] = useState<MillionaireProGameState | null>(null);
  const [savedLocally, setSavedLocally] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [walkAwayTeamPending, setWalkAwayTeamPending] = useState<TeamId | null>(null);
  const [mobileRaceTeam, setMobileRaceTeam] = useState<TeamId>('red');
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );
  const [failedAssets, setFailedAssets] = useState<Set<MillionaireProAssetKey>>(
    () => new Set(),
  );

  const revealTimerRef = useRef<number | null>(null);
  const savedSessionRef = useRef(false);
  const gameStateRef = useRef<MillionaireProGameState | null>(gameState);
  gameStateRef.current = gameState;
  const sfxEnabledRef = useRef(config.sfxEnabled);
  sfxEnabledRef.current = config.sfxEnabled;

  const handleAssetError = useCallback((key: MillionaireProAssetKey) => {
    setFailedAssets((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  const playSfx = useCallback((fn: () => void) => {
    if (!sfxEnabledRef.current) return;
    try {
      fn();
    } catch {
      // Safe fallback when Web Audio API is blocked
    }
  }, []);

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  // Preload canonical WebP assets once on mount (never throws offline)
  useEffect(() => {
    void preloadMillionaireProAssets();
  }, []);

  // Subscribe to SDK reduced motion preference
  useEffect(() => {
    return gameMotion.subscribe((next) => setReducedMotion(next));
  }, []);

  // Sync playMode if parent gateway changes initialPlayMode while in lobby
  useEffect(() => {
    if (gameState !== null) return;
    if (initialPlayMode === 'solo' || initialPlayMode === 'local_teams') {
      setConfig((prev) =>
        prev.playMode === initialPlayMode ? prev : {...prev, playMode: initialPlayMode},
      );
    }
  }, [initialPlayMode, gameState]);

  const activePackId = activePack?.id ?? null;

  // Load pack questions & clean up audio/state whenever pack changes
  useEffect(() => {
    let active = true;
    clearRevealTimer();
    hybridAudioPlayer.stop();
    setLoadingQuestions(true);
    setGameState(null);
    setDrawerOpen(false);
    setWalkAwayTeamPending(null);
    savedSessionRef.current = false;
    setSavedLocally(false);

    if (!activePackId) {
      setRawRecords([]);
      setLoadingQuestions(false);
      return;
    }

    void getQuestionItemsByPack(activePackId)
      .then((records) => {
        if (active) setRawRecords(records);
      })
      .catch(() => {
        if (active) setRawRecords([]);
      })
      .finally(() => {
        if (active) setLoadingQuestions(false);
      });

    return () => {
      active = false;
    };
  }, [activePackId, clearRevealTimer]);

  // Guaranteed cleanup on unmount
  useEffect(() => {
    return () => {
      clearRevealTimer();
      hybridAudioPlayer.stop();
    };
  }, [clearRevealTimer]);

  const extractionReport = useMemo(
    () => inspectAndExtractPlayableMountainQuestions(rawRecords),
    [rawRecords],
  );
  const playableQuestions = extractionReport.questions;

  // Sync body.dataset.state cleanly
  useEffect(() => {
    const mapped = !gameState
      ? 'title'
      : gameState.phase === 'finished'
        ? 'gameover'
        : gameState.phase === 'paused'
          ? 'paused'
          : 'playing';
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [gameState?.phase]);

  // Reveal beat timer
  useEffect(() => {
    clearRevealTimer();
    if (gameState?.phase !== 'revealing') return;

    const delayMs = resolveRevealDelayMs(reducedMotion);
    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      const current = gameStateRef.current;
      if (!current || current.phase !== 'revealing') return;
      const res = resolveAnswerReveal(current, Date.now());
      gameStateRef.current = res.nextState;
      setGameState(res.nextState);
      if (res.outcome === 'winner' || res.outcome === 'completed') {
        playSfx(() => gameSfx.playPodiumFanfare());
      } else if (res.outcome === 'correct') {
        playSfx(() => gameSfx.playCorrect());
      } else if (res.outcome === 'wrong') {
        playSfx(() => gameSfx.playWrong());
      }
    }, delayMs);

    return () => {
      clearRevealTimer();
    };
  }, [gameState?.phase, reducedMotion, clearRevealTimer, playSfx]);

  // Deterministic timer: freezes strictly when paused, AskClassModal open, or WalkAway dialog open
  const walkAwayDialogOpen = walkAwayTeamPending !== null;
  const shouldTickTimer =
    gameState?.phase === 'playing' &&
    !gameState.askClassOpen &&
    !walkAwayDialogOpen &&
    gameState.remainingTimerMs !== null;

  useEffect(() => {
    if (!shouldTickTimer) return;

    let lastTick = Date.now();
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const deltaMs = Math.min(Math.max(now - lastTick, 0), 1000);
      lastTick = now;

      const current = gameStateRef.current;
      if (
        !current ||
        current.phase !== 'playing' ||
        current.askClassOpen ||
        current.remainingTimerMs === null
      ) {
        return;
      }

      const res = tickQuestionTimer(current, deltaMs, now);
      if (res.nextState !== current) {
        gameStateRef.current = res.nextState;
        setGameState(res.nextState);
      }
      if (res.timedOut) {
        hybridAudioPlayer.stop();
        playSfx(() => gameSfx.playWrong());
      }
    }, 200);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [shouldTickTimer, playSfx]);

  // Independent Race (Balap Puncak) per-team wrong-answer lockout countdown ticker
  const shouldTickRacePenalties =
    gameState !== null &&
    isIndependentRaceMode(gameState) &&
    gameState.phase === 'playing' &&
    !gameState.askClassOpen &&
    !walkAwayDialogOpen &&
    ((gameState.teamRace?.red.penaltyRemainingMs ?? 0) > 0 ||
      (gameState.teamRace?.blue.penaltyRemainingMs ?? 0) > 0);

  useEffect(() => {
    if (!shouldTickRacePenalties) return;

    let lastTick = Date.now();
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const deltaMs = Math.min(Math.max(now - lastTick, 0), 500);
      lastTick = now;

      const current = gameStateRef.current;
      if (
        !current ||
        !isIndependentRaceMode(current) ||
        current.phase !== 'playing' ||
        current.askClassOpen
      ) {
        return;
      }
      const next = tickIndependentRacePenalties(current, deltaMs);
      if (next !== current) {
        gameStateRef.current = next;
        setGameState(next);
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [shouldTickRacePenalties]);

  // Save EXACTLY 1 SessionScoreRecord per finished session
  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished' || !activePack) {
      return;
    }
    if (savedSessionRef.current) return;
    savedSessionRef.current = true;
    hybridAudioPlayer.stop();
    setDrawerOpen(false);
    setWalkAwayTeamPending(null);

    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const deviceClass = detectDeviceClass(viewportW);
    const payload = buildMillionaireProSessionScorePayload(
      gameState,
      activePack,
      deviceClass,
      Date.now(),
    );

    void saveSessionScore(payload)
      .then(async () => {
        setSavedLocally(true);
        await onDataMutated();
      })
      .catch(() => {
        setSavedLocally(false);
      });
  }, [gameState, activePack, onDataMutated]);

  const handleStartGame = useCallback(() => {
    if (!isLicensedOffline) {
      onRequireUpgrade?.();
      return;
    }
    if (playableQuestions.length === 0) return;
    clearRevealTimer();
    hybridAudioPlayer.stop();
    playSfx(() => gameSfx.playClick());
    savedSessionRef.current = false;
    setSavedLocally(false);
    setDrawerOpen(false);
    setWalkAwayTeamPending(null);
    setGameState(
      createInitialMillionaireProState(config, playableQuestions, Date.now()),
    );
  }, [
    isLicensedOffline,
    onRequireUpgrade,
    clearRevealTimer,
    config,
    playableQuestions,
    playSfx,
  ]);

  const handleBackToLobby = useCallback(() => {
    clearRevealTimer();
    hybridAudioPlayer.stop();
    setDrawerOpen(false);
    setWalkAwayTeamPending(null);
    setGameState(null);
  }, [clearRevealTimer]);

  const handleSelectOption = useCallback(
    (optionIndex: number, actingTeam?: TeamId) => {
      const current = gameStateRef.current;
      if (!current) return;
      const res = selectOption(current, optionIndex, actingTeam, Date.now());
      if (res.nextState !== current) {
        gameStateRef.current = res.nextState;
        setGameState(res.nextState);
      }
      if (res.action === 'selected') {
        playSfx(() => gameSfx.playClick());
      } else if (res.action === 'locked') {
        hybridAudioPlayer.stop();
        if (isIndependentRaceMode(res.nextState)) {
          const teamKey = actingTeam ?? current.activeTeam;
          if (res.nextState.phase === 'finished') {
            playSfx(() => gameSfx.playPodiumFanfare());
          } else if (
            res.nextState.teamRace?.[teamKey]?.lastFeedback?.result === 'correct'
          ) {
            playSfx(() => gameSfx.playCorrect());
          } else {
            playSfx(() => gameSfx.playWrong());
          }
        } else {
          playSfx(() => gameSfx.playPullStep());
        }
      }
    },
    [playSfx],
  );

  const handleLockAnswer = useCallback(
    (actingTeam?: TeamId) => {
      const current = gameStateRef.current;
      if (!current) return;
      const res = lockSelectedAnswer(current, actingTeam);
      if (res.nextState !== current) {
        gameStateRef.current = res.nextState;
        setGameState(res.nextState);
      }
      if (res.locked) {
        hybridAudioPlayer.stop();
        playSfx(() => gameSfx.playPullStep());
      }
    },
    [playSfx],
  );

  const handleAdvanceNext = useCallback(() => {
    hybridAudioPlayer.stop();
    playSfx(() => gameSfx.playClick());
    setGameState((prev) => (prev ? advanceToNextTurn(prev) : prev));
  }, [playSfx]);

  const handleUseFiftyFifty = useCallback(
    (actingTeam?: TeamId) => {
      const current = gameStateRef.current;
      if (!current) return;
      const res = applyFiftyFifty(current, Math.random, actingTeam);
      if (res.nextState !== current) {
        gameStateRef.current = res.nextState;
        setGameState(res.nextState);
      }
      if (res.applied) {
        playSfx(() => gameSfx.playClick());
      }
    },
    [playSfx],
  );

  const handleOpenAskClass = useCallback(
    (actingTeam?: TeamId) => {
      const current = gameStateRef.current;
      if (!current) return;
      const res = openAskClass(current, actingTeam);
      if (res.nextState !== current) {
        gameStateRef.current = res.nextState;
        setGameState(res.nextState);
      }
      if (res.opened) {
        hybridAudioPlayer.stop();
        playSfx(() => gameSfx.playClick());
      }
    },
    [playSfx],
  );

  const handleAdjustAskClassVote = useCallback(
    (optionIndex: number, delta: number) => {
      setGameState((prev) =>
        prev ? adjustAskClassVote(prev, optionIndex, delta) : prev,
      );
    },
    [],
  );

  const handleSimulateAskClass = useCallback(() => {
    playSfx(() => gameSfx.playClick());
    setGameState((prev) => (prev ? simulateAskClassPoll(prev) : prev));
  }, [playSfx]);

  const handleCloseAskClass = useCallback(() => {
    playSfx(() => gameSfx.playClick());
    setGameState((prev) => (prev ? closeAskClass(prev) : prev));
  }, [playSfx]);

  const handleUseHintOrSwap = useCallback(
    (actingTeam?: TeamId) => {
      const current = gameStateRef.current;
      if (!current) return;
      const res = applyHintOrSwap(current, actingTeam);
      if (res.nextState !== current) {
        gameStateRef.current = res.nextState;
        setGameState(res.nextState);
      }
      if (res.applied) {
        if (res.mode === 'swap') {
          hybridAudioPlayer.stop();
        }
        playSfx(() => gameSfx.playClick());
      }
    },
    [playSfx],
  );

  const handleTogglePause = useCallback(() => {
    const current = gameStateRef.current;
    if (!current) return;
    const next = togglePauseMillionairePro(current);
    if (next !== current) {
      gameStateRef.current = next;
      setGameState(next);
      playSfx(() => gameSfx.playClick());
    }
  }, [playSfx]);

  const handleConfirmWalkAway = useCallback(() => {
    const targetTeam = walkAwayTeamPending;
    setWalkAwayTeamPending(null);
    if (!targetTeam) return;
    clearRevealTimer();
    hybridAudioPlayer.stop();
    playSfx(() => gameSfx.playClick());
    setGameState((prev) =>
      prev ? walkAwaySafe(prev, Date.now(), targetTeam).nextState : prev,
    );
  }, [walkAwayTeamPending, clearRevealTimer, playSfx]);

  const handleAtmosphereSwitch = useCallback(
    (pref: AtmospherePreference) => {
      setConfig((prev) => ({...prev, atmospherePreference: pref}));
      setGameState((prev) => (prev ? setAtmospherePreference(prev, pref) : prev));
    },
    [],
  );

  // Global keyboard shortcuts (A-D, Enter, 1-3, P/Space, Esc)
  useEffect(() => {
    if (!gameState || gameState.phase === 'finished') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const isInteractiveTarget =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        tag === 'A' ||
        Boolean(target?.isContentEditable);

      const action = resolveMillionaireProKeyboardAction({
        key: e.key,
        state: gameState,
        walkAwayDialogOpen,
        ladderDrawerOpen: drawerOpen,
        isInteractiveTarget,
      });

      if (action.type === 'none') return;
      e.preventDefault();

      switch (action.type) {
        case 'select_option':
          handleSelectOption(action.optionIndex, action.teamId ?? gameState.activeTeam);
          break;
        case 'lock_answer':
          handleLockAnswer(gameState.activeTeam);
          break;
        case 'advance_next':
          handleAdvanceNext();
          break;
        case 'use_fifty_fifty':
          handleUseFiftyFifty(gameState.activeTeam);
          break;
        case 'open_ask_class':
          handleOpenAskClass(gameState.activeTeam);
          break;
        case 'use_hint_or_swap':
          handleUseHintOrSwap(gameState.activeTeam);
          break;
        case 'toggle_pause':
          handleTogglePause();
          break;
        case 'close_ask_class':
          handleCloseAskClass();
          break;
        case 'close_walkaway':
          setWalkAwayTeamPending(null);
          break;
        case 'close_drawer':
          setDrawerOpen(false);
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    walkAwayDialogOpen,
    drawerOpen,
    handleSelectOption,
    handleLockAnswer,
    handleAdvanceNext,
    handleUseFiftyFifty,
    handleOpenAskClass,
    handleUseHintOrSwap,
    handleTogglePause,
    handleCloseAskClass,
  ]);

  // 1. LOBBY SCREEN
  if (!gameState) {
    return (
      <MillionaireProLobby
        activePack={activePack}
        availablePacks={availablePacks}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        playableQuestionCount={playableQuestions.length}
        skippedMultiSelectCount={extractionReport.skippedMultiSelectCount}
        loadingQuestions={loadingQuestions}
        config={config}
        failedAssets={failedAssets}
        onAssetError={handleAssetError}
        onChangeConfig={setConfig}
        onStartGame={handleStartGame}
        isLicensedOffline={isLicensedOffline}
        onRequireUpgrade={onRequireUpgrade}
        onExitToHub={() => {
          hybridAudioPlayer.stop();
          onExitToHub?.();
        }}
      />
    );
  }

  const atmosphere = MILLIONAIRE_PRO_ATMOSPHERES[gameState.activeAtmosphere];
  const isSenja = gameState.activeAtmosphere === 'senja';
  const isSiang = gameState.activeAtmosphere === 'siang';
  const crossfadeStyle = reducedMotion
    ? undefined
    : {transitionDuration: `${MILLIONAIRE_PRO_ATMOSPHERE_CROSSFADE_MS}ms`};

  const isSolo = gameState.config.playMode === 'solo';
  const sharedPrompt = getSharedPromptSnapshot(gameState);
  const currentQuestion = getCurrentQuestion(gameState);
  const activeTeamState = gameState.teams[gameState.activeTeam];
  const packSubject = activePack?.subject ?? 'Pengetahuan Umum';

  // 2. FINISHED / PODIUM SCREEN
  if (gameState.phase === 'finished') {
    const red = gameState.teams.red;
    const blue = gameState.teams.blue;
    const isVictoryCelebration =
      gameState.endStatus === 'WINNER' ||
      (!isSolo && gameState.winnerSide !== 'draw');

    const headline = isSolo
      ? gameState.endStatus === 'WINNER'
        ? 'Puncak Mahameru 3.676 MDPL Takluk!'
        : gameState.endStatus === 'WALK_AWAY'
          ? 'Skor Ekspedisi Berhasil Diamankan'
          : gameState.endStatus === 'TIMEOUT'
            ? 'Waktu Ekspedisi Habis'
            : 'Ekspedisi Selesai di Jalur Aman'
      : gameState.winnerSide === 'left'
        ? `${red.name} Juara Ekspedisi Mahameru!`
        : gameState.winnerSide === 'right'
          ? `${blue.name} Juara Ekspedisi Mahameru!`
          : 'Hasil Seri — Kedua Tim Hebat!';

    return (
      <div
        data-testid="mp-finish-podium"
        className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto rounded-3xl p-4 sm:p-6"
        style={{background: atmosphere.fallbackGradient}}
      >
        <img
          src={getAssetSrcWithFallback(atmosphere.assetKey, failedAssets)}
          alt={MILLIONAIRE_PRO_ASSETS[atmosphere.assetKey].alt}
          referrerPolicy="no-referrer"
          onError={() => handleAssetError(atmosphere.assetKey)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          style={{filter: atmosphere.imageFilter}}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-slate-950/60"
        />

        {isVictoryCelebration && !reducedMotion && (
          <GameConfettiCanvas active={!reducedMotion} />
        )}

        <section className="relative z-10 w-full max-w-3xl rounded-3xl border-2 border-amber-300 bg-[#FFFDF7]/96 p-5 text-slate-900 shadow-2xl sm:p-7">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-sm">
              {gameState.endStatus === 'WINNER' ? (
                <Crown className="h-9 w-9" aria-hidden="true" />
              ) : (
                <Trophy className="h-9 w-9" aria-hidden="true" />
              )}
            </div>
            <h2 className="font-display mt-3 text-xl font-black text-slate-900 sm:text-3xl">
              {headline}
            </h2>
            <p className="mt-1 text-xs font-bold text-slate-600 sm:text-sm">
              {activePack?.title ?? 'Paket Soal'} · {gameState.ladder.length} Pos ·{' '}
              {savedLocally ? 'Skor tersimpan offline' : 'Menyimpan skor...'}
            </p>
          </div>

          {/* Score Summary Cards */}
          <div
            className={`mt-5 grid gap-3 ${
              isSolo ? 'grid-cols-1 max-w-md mx-auto' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {[red, ...(isSolo ? [] : [blue])].map((teamItem) => {
              const isWinner =
                (!isSolo &&
                  ((teamItem.id === 'red' && gameState.winnerSide === 'left') ||
                    (teamItem.id === 'blue' && gameState.winnerSide === 'right'))) ||
                (isSolo && gameState.endStatus === 'WINNER');
              const crestKey: MillionaireProAssetKey =
                teamItem.id === 'red' ? 'crestRed' : 'crestBlue';

              return (
                <div
                  key={teamItem.id}
                  className={`flex items-center gap-3 rounded-2xl border-2 p-4 ${
                    isWinner
                      ? 'border-amber-400 bg-amber-50/90'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <img
                    src={getAssetSrcWithFallback(crestKey, failedAssets)}
                    alt={MILLIONAIRE_PRO_ASSETS[crestKey].alt}
                    referrerPolicy="no-referrer"
                    onError={() => handleAssetError(crestKey)}
                    className="h-14 w-14 shrink-0 object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-base font-extrabold text-slate-900">
                        {teamItem.name}
                      </span>
                      {isWinner && (
                        <span className="font-mono text-xs font-black text-amber-700">
                          JUARA
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-2xl font-black text-slate-950 tabular-nums">
                      {formatPointsPts(teamItem.score)}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                      Pos {teamItem.reachedLevel}/{gameState.ladder.length} ·{' '}
                      {formatAltitudeMdpl(teamItem.currentAltitude)} · Benar{' '}
                      {teamItem.correctCount}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              data-testid="mp-play-again-btn"
              onClick={handleStartGame}
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 font-display text-sm font-black text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Main Lagi</span>
            </button>
            <button
              type="button"
              data-testid="mp-back-lobby-btn"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 bg-white px-5 text-sm font-extrabold text-slate-800 hover:bg-slate-50"
            >
              <span>Pengaturan Lobi</span>
            </button>
            {onExitToHub && (
              <button
                type="button"
                data-testid="mp-exit-hub-btn"
                onClick={() => {
                  hybridAudioPlayer.stop();
                  onExitToHub();
                }}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 bg-slate-100 px-5 text-sm font-extrabold text-slate-700 hover:bg-slate-200"
              >
                <span>Kembali ke Beranda</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  // 3. ACTIVE EXPEDITION ARENA (Desktop Kiri-Tengah-Kanan / Tablet Split / Mobile Compact)
  return (
    <div
      data-testid="mp-arena"
      data-atmosphere={gameState.activeAtmosphere}
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl"
      style={{background: atmosphere.fallbackGradient}}
    >
      {/* Crossfade Dual-Layer Atmospheric Backdrops (Pagi/Siang <-> Senja) + SVG Fallbacks */}
      <img
        src={getAssetSrcWithFallback('bgPagi', failedAssets)}
        alt={MILLIONAIRE_PRO_ASSETS.bgPagi.alt}
        referrerPolicy="no-referrer"
        onError={() => handleAssetError('bgPagi')}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity ${
          isSenja ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          ...crossfadeStyle,
          filter: isSiang
            ? MILLIONAIRE_PRO_ATMOSPHERES.siang.imageFilter
            : MILLIONAIRE_PRO_ATMOSPHERES.pagi.imageFilter,
        }}
      />
      <img
        src={getAssetSrcWithFallback('bgSenja', failedAssets)}
        alt={MILLIONAIRE_PRO_ASSETS.bgSenja.alt}
        referrerPolicy="no-referrer"
        onError={() => handleAssetError('bgSenja')}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity ${
          isSenja ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          ...crossfadeStyle,
          filter: MILLIONAIRE_PRO_ATMOSPHERES.senja.imageFilter,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity"
        style={{...crossfadeStyle, background: atmosphere.skyScrimGradient}}
      />

      {/* Foreground Arena Shell */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-2.5 p-2.5 sm:p-3.5">
        {/* Compact Top HUD Strip */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/80 bg-slate-950/78 px-3 py-2 text-white shadow-md backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src={getAssetSrcWithFallback('logoPro', failedAssets)}
              alt={MILLIONAIRE_PRO_ASSETS.logoPro.alt}
              referrerPolicy="no-referrer"
              onError={() => handleAssetError('logoPro')}
              className="h-9 w-9 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate font-display text-sm font-black tracking-tight text-amber-200 sm:text-base">
                  Puncak Juara Ilmu Pro
                </p>
                {sharedPrompt.isIndependentRace && (
                  <span
                    data-testid="mp-hud-independent-race-badge"
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-orange-500 px-1.5 py-0.5 text-[10px] font-black text-white"
                  >
                    <Flame className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>BALAP PUNCAK</span>
                  </span>
                )}
                {sharedPrompt.isFastRace && (
                  <span
                    data-testid="mp-hud-fast-race-badge"
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950"
                  >
                    <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>ADU REBUTAN</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] font-semibold text-sky-100 tabular-nums">
                {sharedPrompt.isIndependentRace
                  ? `Balap ${gameState.ladder.length} Pos · Penalti ${normalizeWrongPenaltySeconds(gameState.config.wrongPenaltySeconds)}d · ${formatAltitudeMdpl(SUMMIT_ALTITUDE_MDPL)}`
                  : `Soal ${sharedPrompt.questionNumber}/${sharedPrompt.totalQuestions} · ${formatAltitudeMdpl(SUMMIT_ALTITUDE_MDPL)}`}
              </p>
            </div>
          </div>

          {/* Right Controls: Timer, Atmosphere Tabs, Pause, SFX, Track Drawer (< lg) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {sharedPrompt.remainingTimerMs !== null && (
              <div
                data-testid="mp-timer-display"
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 font-mono text-xs font-black tabular-nums sm:text-sm ${
                  sharedPrompt.remainingTimerMs <= 10000
                    ? 'bg-red-600 text-white'
                    : 'bg-white/15 text-amber-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{formatTimerClock(sharedPrompt.remainingTimerMs)}</span>
                {gameState.askClassOpen && (
                  <span className="text-[10px] font-bold text-amber-100">
                    (Jeda)
                  </span>
                )}
              </div>
            )}

            {/* Segmented Atmosphere Switcher (Desktop/Tablet) */}
            <div
              role="group"
              aria-label="Pilih suasana arena"
              className="hidden items-center gap-0.5 rounded-xl bg-white/10 p-0.5 md:flex"
            >
              {ATMOSPHERE_SHORT_TABS.map((tab) => {
                const selected = gameState.config.atmospherePreference === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`mp-hud-atmo-${tab.id}`}
                    aria-pressed={selected}
                    onClick={() => handleAtmosphereSwitch(tab.id)}
                    className={`min-h-[34px] rounded-lg px-2 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="mp-pause-btn"
              aria-label={gameState.phase === 'paused' ? 'Lanjutkan' : 'Jeda permainan'}
              onClick={handleTogglePause}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/12 text-white hover:bg-white/20"
            >
              {gameState.phase === 'paused' ? (
                <Play className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-testid="mp-sfx-toggle-btn"
              aria-label={config.sfxEnabled ? 'Matikan suara' : 'Aktifkan suara'}
              onClick={() =>
                setConfig((prev) => ({...prev, sfxEnabled: !prev.sfxEnabled}))
              }
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/12 text-white hover:bg-white/20"
            >
              {config.sfxEnabled ? (
                <Volume2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-300" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-testid="mp-drawer-trigger-btn"
              aria-label="Lihat tangga pendakian"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-amber-400 px-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 lg:hidden"
            >
              <Mountain className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Tangga</span>
            </button>

            <button
              type="button"
              data-testid="mp-exit-lobby-btn"
              aria-label="Kembali ke lobi"
              onClick={handleBackToLobby}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/12 text-white hover:bg-rose-600/80"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Compact Progress Strip + Dual-Team Sub-Strip for Mobile & Tablet (< 1024px) */}
        <div className="shrink-0 space-y-2 lg:hidden">
          {!isSolo && (
            <div
              data-testid="mp-mobile-team-strip"
              className="grid grid-cols-2 gap-2 sm:hidden"
            >
              {(['red', 'blue'] as TeamId[]).map((tid) => {
                const t = gameState.teams[tid];
                const badge = getTeamTurnStatus(gameState, tid);
                const active =
                  badge === 'GILIRAN' ||
                  badge === 'ADU CEPAT' ||
                  badge === 'REBUT' ||
                  badge === 'BALAP';
                const isSelectedMobile =
                  sharedPrompt.isIndependentRace && mobileRaceTeam === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => {
                      if (sharedPrompt.isIndependentRace) {
                        setMobileRaceTeam(tid);
                      }
                    }}
                    className={`flex items-center justify-between gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-left text-white ${
                      tid === 'red'
                        ? active || isSelectedMobile
                          ? 'border-amber-300 bg-red-600'
                          : 'border-red-400/50 bg-red-900/75 opacity-80'
                        : active || isSelectedMobile
                          ? 'border-amber-300 bg-blue-600'
                          : 'border-blue-400/50 bg-blue-900/75 opacity-80'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">{t.name}</p>
                      <p className="font-mono text-xs font-black text-amber-200 tabular-nums">
                        {formatPointsPts(t.score)} · P{t.reachedLevel}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                        badge === 'PENALTI'
                          ? 'bg-rose-600 text-white'
                          : active
                            ? 'bg-amber-300 text-slate-950'
                            : 'bg-black/30 text-white/85'
                      }`}
                    >
                      {badge}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <MountainProgressTrack
            ladder={gameState.ladder}
            playMode={gameState.config.playMode}
            isFastRace={sharedPrompt.isFastRace || sharedPrompt.isIndependentRace}
            redLevel={gameState.teams.red.reachedLevel}
            blueLevel={gameState.teams.blue.reachedLevel}
            redName={gameState.teams.red.name}
            blueName={gameState.teams.blue.name}
            activeTeam={gameState.activeTeam}
            reducedMotion={reducedMotion}
            variant="compact"
            onOpenFullTrack={() => setDrawerOpen(true)}
          />
        </div>

        {/* MAIN STAGE GRID */}
        {isSolo ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="min-h-0 lg:col-span-7">
              <TeamArenaPanel
                team={gameState.teams.red}
                gameState={gameState}
                sharedPrompt={sharedPrompt}
                packSubject={packSubject}
                isSolo
                isOnline={isOnline}
                childTouchZone={childTouchZone}
                companionSpeakerActive={companionSpeakerActive}
                onCompanionAudioDispatch={onCompanionAudioDispatch}
                failedAssets={failedAssets}
                onAssetError={handleAssetError}
                onSelectOption={handleSelectOption}
                onLockAnswer={handleLockAnswer}
                onUseFiftyFifty={handleUseFiftyFifty}
                onOpenAskClass={handleOpenAskClass}
                onUseHintOrSwap={handleUseHintOrSwap}
                onRequestWalkAway={setWalkAwayTeamPending}
                onAdvanceNext={handleAdvanceNext}
              />
            </div>

            <div className="hidden min-h-0 lg:block lg:col-span-5">
              <MountainProgressTrack
                ladder={gameState.ladder}
                playMode="solo"
                redLevel={gameState.teams.red.reachedLevel}
                blueLevel={0}
                redName={gameState.teams.red.name}
                blueName={gameState.teams.blue.name}
                activeTeam="red"
                reducedMotion={reducedMotion}
                variant="full"
              />
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Portrait (< 640px): Single Full-Width Active Team Card (>=44px tap targets) */}
            <div className="min-h-0 flex-1 sm:hidden">
              <TeamArenaPanel
                team={
                  sharedPrompt.isIndependentRace
                    ? gameState.teams[mobileRaceTeam]
                    : activeTeamState
                }
                gameState={gameState}
                sharedPrompt={sharedPrompt}
                packSubject={packSubject}
                isSolo={false}
                isOnline={isOnline}
                childTouchZone={childTouchZone}
                companionSpeakerActive={companionSpeakerActive}
                onCompanionAudioDispatch={onCompanionAudioDispatch}
                failedAssets={failedAssets}
                onAssetError={handleAssetError}
                onSelectOption={handleSelectOption}
                onLockAnswer={handleLockAnswer}
                onUseFiftyFifty={handleUseFiftyFifty}
                onOpenAskClass={handleOpenAskClass}
                onUseHintOrSwap={handleUseHintOrSwap}
                onRequestWalkAway={setWalkAwayTeamPending}
                onAdvanceNext={handleAdvanceNext}
              />
            </div>

            {/* Tablet Landscape (640..1023px: 50/50 split) & Desktop/IFP (>= 1024px: Kiri-Tengah-Kanan) */}
            <div
              data-testid="mp-two-team-grid"
              className="hidden min-h-0 flex-1 gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-12"
            >
              {/* LEFT: Tim Merah */}
              <div className="min-h-0 lg:col-span-4">
                <TeamArenaPanel
                  team={gameState.teams.red}
                  gameState={gameState}
                  sharedPrompt={sharedPrompt}
                  packSubject={packSubject}
                  isSolo={false}
                  isOnline={isOnline}
                  childTouchZone={childTouchZone}
                  companionSpeakerActive={companionSpeakerActive}
                  onCompanionAudioDispatch={onCompanionAudioDispatch}
                  failedAssets={failedAssets}
                  onAssetError={handleAssetError}
                  onSelectOption={handleSelectOption}
                  onLockAnswer={handleLockAnswer}
                  onUseFiftyFifty={handleUseFiftyFifty}
                  onOpenAskClass={handleOpenAskClass}
                  onUseHintOrSwap={handleUseHintOrSwap}
                  onRequestWalkAway={setWalkAwayTeamPending}
                  onAdvanceNext={handleAdvanceNext}
                />
              </div>

              {/* CENTER (Desktop/IFP >= 1024px): Dynamic Mountain Progress Track 1..N */}
              <div className="hidden min-h-0 lg:block lg:col-span-4">
                <MountainProgressTrack
                  ladder={gameState.ladder}
                  playMode="local_teams"
                  isFastRace={sharedPrompt.isFastRace || sharedPrompt.isIndependentRace}
                  redLevel={gameState.teams.red.reachedLevel}
                  blueLevel={gameState.teams.blue.reachedLevel}
                  redName={gameState.teams.red.name}
                  blueName={gameState.teams.blue.name}
                  activeTeam={gameState.activeTeam}
                  reducedMotion={reducedMotion}
                  variant="full"
                />
              </div>

              {/* RIGHT: Tim Biru */}
              <div className="min-h-0 lg:col-span-4">
                <TeamArenaPanel
                  team={gameState.teams.blue}
                  gameState={gameState}
                  sharedPrompt={sharedPrompt}
                  packSubject={packSubject}
                  isSolo={false}
                  isOnline={isOnline}
                  childTouchZone={childTouchZone}
                  companionSpeakerActive={companionSpeakerActive}
                  onCompanionAudioDispatch={onCompanionAudioDispatch}
                  failedAssets={failedAssets}
                  onAssetError={handleAssetError}
                  onSelectOption={handleSelectOption}
                  onLockAnswer={handleLockAnswer}
                  onUseFiftyFifty={handleUseFiftyFifty}
                  onOpenAskClass={handleOpenAskClass}
                  onUseHintOrSwap={handleUseHintOrSwap}
                  onRequestWalkAway={setWalkAwayTeamPending}
                  onAdvanceNext={handleAdvanceNext}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Lifeline 2: AskClassModal (Freezes countdown timer automatically) */}
      {gameState.askClassOpen && currentQuestion && (
        <AskClassModal
          question={currentQuestion}
          teamLabel={activeTeamState.name}
          votes={gameState.askClassVotes}
          eliminatedOptionIndices={getTeamEliminatedOptions(
            gameState,
            gameState.activeTeam,
          )}
          isSimulated={gameState.askClassSimulated}
          timerActive={gameState.remainingTimerMs !== null}
          reducedMotion={reducedMotion}
          onAdjustVote={handleAdjustAskClassVote}
          onSimulatePoll={handleSimulateAskClass}
          onClose={handleCloseAskClass}
        />
      )}

      {/* Pause Modal */}
      {gameState.phase === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Permainan Dijeda"
          data-testid="mp-pause-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-300 bg-[#FFFDF7] p-6 text-center text-slate-900 shadow-2xl">
            <h3 className="font-display text-xl font-black text-slate-900">
              Ekspedisi Dijeda
            </h3>
            <p className="mt-1.5 text-sm font-medium text-slate-600">
              Timer berhenti sementara. Pilih lanjut untuk meneruskan pendakian.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="mp-resume-btn"
                onClick={handleTogglePause}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 font-display text-sm font-black text-slate-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Lanjutkan Ekspedisi</span>
              </button>
              <button
                type="button"
                onClick={() => gameMotion.toggleReduced()}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-50"
              >
                <span>
                  Kurangi Animasi: {reducedMotion ? 'Aktif' : 'Nonaktif'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-xs font-extrabold text-rose-800 hover:bg-rose-100"
              >
                <span>Kembali ke Lobi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Walk Away Confirmation Dialog (Freezes timer while open) */}
      {walkAwayTeamPending && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Amankan Skor"
          data-testid="mp-walkaway-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-emerald-400 bg-[#FFFDF7] p-6 text-center text-slate-900 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <ShieldCheck className="h-8 w-8" aria-hidden="true" />
            </div>
            <h3 className="font-display mt-3 text-lg font-black text-slate-900">
              Amankan Skor {gameState.teams[walkAwayTeamPending].name}?
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Skor saat ini sebesar{' '}
              <strong className="font-mono text-slate-950">
                {formatPointsPts(gameState.teams[walkAwayTeamPending].score)}
              </strong>{' '}
              (Pos {gameState.teams[walkAwayTeamPending].reachedLevel}) akan
              dikunci aman dan tidak bisa turun lagi.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setWalkAwayTeamPending(null)}
                className="min-h-[46px] rounded-xl border-2 border-slate-300 bg-white text-sm font-extrabold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="mp-confirm-walkaway-btn"
                onClick={handleConfirmWalkAway}
                className="min-h-[46px] rounded-xl bg-emerald-600 text-sm font-extrabold text-white hover:bg-emerald-700"
              >
                Ya, Amankan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Mountain Progress Drawer for Tablet / Mobile */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tangga Ekspedisi Gunung Mahameru"
          data-testid="mp-ladder-drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-xs"
        >
          <div className="relative flex h-[86dvh] w-full max-w-sm flex-col">
            <button
              type="button"
              aria-label="Tutup tangga pendakian"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-2.5 right-2.5 z-20 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/90 text-white hover:bg-slate-800"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <MountainProgressTrack
              ladder={gameState.ladder}
              playMode={gameState.config.playMode}
              isFastRace={sharedPrompt.isFastRace || sharedPrompt.isIndependentRace}
              redLevel={gameState.teams.red.reachedLevel}
              blueLevel={gameState.teams.blue.reachedLevel}
              redName={gameState.teams.red.name}
              blueName={gameState.teams.blue.name}
              activeTeam={gameState.activeTeam}
              reducedMotion={reducedMotion}
              variant="full"
            />
          </div>
        </div>
      )}
    </div>
  );
};
