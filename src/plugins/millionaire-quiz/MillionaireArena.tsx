import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Compass,
  Flag,
  HelpCircle,
  Layers,
  Lightbulb,
  Lock,
  Pause,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  stripLatexForSpeech,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import {AskClassModal} from './AskClassModal';
import {
  formatAltitudeMdpl,
  getAskClassAvailability,
  getCurrentQuestion,
  getCurrentRung,
  getFiftyFiftyAvailability,
  getHintOrSwapAvailability,
  getSecuredSafeHavenAltitude,
  type MillionaireGameState,
} from './engine';
import {MountainLadderSvg} from './MountainLadderSvg';

interface MillionaireArenaProps {
  gameState: MillionaireGameState;
  isOnline: boolean;
  childTouchZone: boolean;
  sfxEnabled: boolean;
  reducedMotion: boolean;
  drawerOpen: boolean;
  walkAwayDialogOpen: boolean;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  onDrawerOpenChange: (open: boolean) => void;
  onWalkAwayDialogOpenChange: (open: boolean) => void;
  onSelectOption: (optionIndex: number) => void;
  onLockAnswer: () => void;
  onAdvanceNext: () => void;
  onUseFiftyFifty: () => void;
  onOpenAskClass: () => void;
  onAdjustAskClassVote: (optionIndex: number, delta: number) => void;
  onSimulateAskClass: () => void;
  onCloseAskClass: () => void;
  onUseHintOrSwap: () => void;
  onTogglePause: () => void;
  onToggleSfx: () => void;
  onToggleReducedMotion: () => void;
  onConfirmWalkAway: () => void;
}

/**
 * Multi-Device Mountain Summit Quiz Arena (Tahap 6B V1.1 Lengkap).
 * - Mobile (< 640px): Compact Pos/MDPL + Timer + 3-Lifeline strip + "Tangga" drawer + stacked >= 54px options.
 * - Tablet (640-1023px): 2x2 options + compact 3-Lifeline strip + "Tangga" drawer.
 * - Laptop (1024-1439px): ~72% Question/2x2 Options + ~28% 3 Lifelines & Mountain SVG Ladder rail.
 * - IFP (>= 1440px): Jumbo classroom typography + >= 84px lower-zone touch options.
 */
export const MillionaireArena: React.FC<MillionaireArenaProps> = ({
  gameState,
  isOnline,
  childTouchZone,
  sfxEnabled,
  reducedMotion,
  drawerOpen,
  walkAwayDialogOpen,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  onDrawerOpenChange,
  onWalkAwayDialogOpenChange,
  onSelectOption,
  onLockAnswer,
  onAdvanceNext,
  onUseFiftyFifty,
  onOpenAskClass,
  onAdjustAskClassVote,
  onSimulateAskClass,
  onCloseAskClass,
  onUseHintOrSwap,
  onTogglePause,
  onToggleSfx,
  onToggleReducedMotion,
  onConfirmWalkAway,
}) => {
  const question = getCurrentQuestion(gameState);
  const rung = getCurrentRung(gameState);
  if (!question || !rung) return null;

  const isRevealing = gameState.phase === 'revealing';
  const isCorrectWait = gameState.phase === 'correct_wait';
  const isPaused = gameState.phase === 'paused';
  const isPlaying = gameState.phase === 'playing';
  const isLockedInteraction = !isPlaying || gameState.askClassOpen;

  const fiftyFifty = getFiftyFiftyAvailability(gameState);
  const askClass = getAskClassAvailability(gameState);
  const hintOrSwap = getHintOrSwapAvailability(gameState);

  const securedSafeHaven = getSecuredSafeHavenAltitude(
    gameState.ladder,
    gameState.reachedLevel,
  );
  const totalRungs = gameState.ladder.length;
  const isTwoOption = question.options.length <= 2;

  const spokenPrompt = stripLatexForSpeech(question.pertanyaan);
  const selectedOption =
    gameState.selectedOptionIndex !== null
      ? question.options[gameState.selectedOptionIndex] ?? null
      : null;

  const hasTimer = gameState.remainingTimerMs !== null;
  const remainingSec = hasTimer
    ? Math.ceil((gameState.remainingTimerMs ?? 0) / 1000)
    : 0;
  const timerPausedByState =
    isPaused || gameState.askClassOpen || walkAwayDialogOpen;
  const isTimerDanger = hasTimer && remainingSec <= 5 && !timerPausedByState;
  const isTimerWarning =
    hasTimer && remainingSec <= 10 && remainingSec > 5 && !timerPausedByState;

  const hintButtonTitle = hintOrSwap.used
    ? 'Petunjuk / Ganti'
    : hintOrSwap.mode === 'hint'
      ? 'Petunjuk Soal'
      : hintOrSwap.mode === 'swap'
        ? 'Ganti Soal'
        : 'Petunjuk / Ganti';

  const hintButtonSubtitle = hintOrSwap.used
    ? 'Terpakai (✕)'
    : hintOrSwap.mode === 'hint'
      ? 'Tampilkan petunjuk singkat'
      : hintOrSwap.mode === 'swap'
        ? `Tukar soal (${gameState.reserveQuestions.length} cadangan)`
        : hintOrSwap.reason ?? '(Habis)';

  const canTogglePause =
    (isPlaying || isPaused) && !gameState.askClassOpen && !walkAwayDialogOpen;

  return (
    <div
      data-testid="mq-arena"
      data-phase={gameState.phase}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#091224] via-[#0F1E3A] to-[#162C52] text-white phone-landscape:rounded-2xl!"
    >
      {/* Subtle Mountain Horizon Vector Backdrop (Zero Glare) */}
      <svg
        viewBox="0 0 1200 180"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-25 sm:h-36"
      >
        <polygon points="0,180 210,64 430,180" fill="#070E1D" />
        <polygon points="340,180 620,28 910,180" fill="#0A152B" />
        <polygon points="790,180 1040,70 1200,180" fill="#070E1D" />
      </svg>

      {/* Compact Top HUD Strip */}
      <div className="relative z-10 flex shrink-0 flex-nowrap items-center justify-between gap-1 border-b border-[#23395D] bg-[#0B152A] px-1.5 py-1.5 sm:flex-wrap sm:gap-2 sm:px-4 sm:py-2.5 min-[1440px]:px-6! min-[1440px]:py-3! phone-landscape:px-2.5! phone-landscape:py-1!">
        {/* Left: Current Pos + Elevation Readout */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <div
            data-testid="mq-hud-pos"
            className="inline-flex min-w-0 items-center gap-1 rounded-xl border border-[#3B5B8C] bg-[#132342] px-1.5 py-1 sm:gap-2 sm:px-3.5 sm:py-1.5"
          >
            {rung.isSummit ? (
              <Flag className="h-3.5 w-3.5 shrink-0 text-[#FBBF24] sm:h-4 sm:w-4" aria-hidden="true" />
            ) : rung.isSafeHaven ? (
              <Star
                className="h-3.5 w-3.5 shrink-0 fill-[#FBBF24] text-[#FBBF24] sm:h-4 sm:w-4"
                aria-hidden="true"
              />
            ) : (
              <Shield className="h-3.5 w-3.5 shrink-0 text-[#60A5FA] sm:h-4 sm:w-4" aria-hidden="true" />
            )}
            <span className="whitespace-nowrap text-[11px] font-extrabold tracking-tight text-white tabular-nums sm:text-sm min-[1440px]:text-base!">
              Pos {rung.level}/{totalRungs}
            </span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span className="whitespace-nowrap font-mono text-[11px] font-extrabold text-[#FDE68A] tabular-nums sm:text-sm min-[1440px]:text-base!">
              {formatAltitudeMdpl(rung.altitude)}
            </span>
          </div>

          <span className="hidden text-xs font-bold text-[#93C5FD] tabular-nums md:inline min-[1440px]:text-sm!">
            Aman: {formatAltitudeMdpl(securedSafeHaven)}
          </span>
        </div>

        {/* Center: Optional Deterministic Countdown Timer */}
        {hasTimer && (
          <div
            data-testid="mq-hud-timer"
            data-paused={timerPausedByState ? 'true' : 'false'}
            role="timer"
            aria-label={`Sisa waktu ${remainingSec} detik`}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border-2 px-1.5 py-1 font-mono text-[11px] font-extrabold tabular-nums sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-sm min-[1440px]:text-base! ${
              timerPausedByState
                ? 'border-[#64748B] bg-[#1E293B] text-[#CBD5E1]'
                : isTimerDanger
                  ? `border-[#EF4444] bg-[#450A0A] text-[#FECACA] ${reducedMotion ? '' : 'animate-pulse'}`
                  : isTimerWarning
                    ? 'border-[#F59E0B] bg-[#452809] text-[#FEF3C7]'
                    : 'border-[#38BDF8] bg-[#0C2547] text-[#E0F2FE]'
            }`}
          >
            {isTimerDanger ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#F87171] sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
            )}
            <span>
              {remainingSec}
              <span className="hidden sm:inline"> dtk</span>
              <span className="sm:hidden">s</span>
            </span>
            {timerPausedByState && (
              <span className="hidden font-sans text-[10px] font-bold uppercase tracking-wide text-[#94A3B8] sm:inline">
                (Jeda)
              </span>
            )}
          </div>
        )}

        {/* Right: Pause + Mobile Ladder Drawer + Walk Away */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* Pause Button */}
          <button
            type="button"
            data-testid="mq-pause-btn"
            aria-label={isPaused ? 'Lanjutkan permainan' : 'Jeda permainan'}
            title={isPaused ? 'Lanjutkan permainan' : 'Jeda permainan'}
            disabled={!canTogglePause}
            onClick={onTogglePause}
            className="sdp-pressable inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#3B5B8C] bg-[#132342] px-1.5 text-xs font-extrabold text-white hover:bg-[#1E3A66] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap sm:min-h-[42px] sm:px-3 min-[1440px]:min-h-[48px]! min-[1440px]:text-sm!"
          >
            {isPaused ? (
              <Play className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4 text-[#93C5FD]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isPaused ? 'Lanjut' : 'Jeda'}</span>
          </button>

          {/* Mobile / Tablet Ladder Drawer Toggle (< lg) */}
          <button
            type="button"
            data-testid="mq-open-ladder-drawer-btn"
            aria-label="Buka tangga pendakian"
            title="Tangga Pendakian"
            onClick={() => onDrawerOpenChange(true)}
            className="sdp-pressable inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border-2 border-[#3B5B8C] bg-[#15284A] px-1.5 text-[11px] font-extrabold text-white hover:bg-[#1E3A66] whitespace-nowrap sm:min-h-[42px] sm:gap-1.5 sm:px-3 sm:text-xs lg:hidden"
          >
            <Layers className="h-3.5 w-3.5 text-[#FBBF24] sm:h-4 sm:w-4" aria-hidden="true" />
            <span className={hasTimer ? 'hidden sm:inline' : 'inline'}>Tangga</span>
          </button>

          {/* Safe Walk Away Button */}
          <button
            type="button"
            data-testid="mq-walkaway-btn"
            aria-label="Berhenti dan simpan pos"
            disabled={isLockedInteraction}
            onClick={() => onWalkAwayDialogOpenChange(true)}
            className="sdp-pressable inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border-2 border-[#3B5B8C] bg-[#132342] px-1.5 text-[11px] font-extrabold text-[#E2E8F0] hover:border-[#60A5FA] hover:bg-[#1B325C] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap sm:min-h-[42px] sm:gap-1.5 sm:px-3.5 sm:text-xs min-[1440px]:min-h-[48px]! min-[1440px]:text-sm!"
          >
            <Shield className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
            <span className="hidden sm:inline">Berhenti &amp; Simpan Pos</span>
            <span className="sm:hidden">Berhenti</span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Compact 3-Lifeline Bar (< lg) — zero overflow & zero truncation on 375px */}
      <div
        data-testid="mq-mobile-lifelines"
        className="relative z-10 grid shrink-0 grid-cols-3 gap-1.5 border-b border-[#1E3356] bg-[#0D1930] px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2 lg:hidden phone-landscape:px-2.5! phone-landscape:py-1!"
      >
        <button
          type="button"
          data-testid="mq-lifeline-5050-mobile"
          disabled={!fiftyFifty.available}
          title={fiftyFifty.reason ?? 'Kompas 50:50 — Hapus 2 opsi salah'}
          onClick={onUseFiftyFifty}
          className={`sdp-pressable flex min-h-[36px] items-center justify-center gap-1 rounded-xl border-2 px-1.5 text-[11px] font-extrabold sm:min-h-[42px] sm:gap-1.5 sm:px-2 sm:text-xs phone-landscape:min-h-[30px]! phone-landscape:rounded-lg! phone-landscape:py-0.5! ${
            fiftyFifty.used
              ? 'cursor-not-allowed border-[#475569] bg-[#1E293B] text-[#94A3B8] line-through'
              : !fiftyFifty.available
                ? 'cursor-not-allowed border-[#334155] bg-[#152238] text-[#94A3B8]'
                : 'border-[#F59E0B] bg-[#2D220D] text-[#FEF3C7] hover:bg-[#3F2F12]'
          }`}
        >
          {fiftyFifty.used ? (
            <X className="h-3.5 w-3.5 shrink-0 text-[#F87171]" aria-hidden="true" />
          ) : (
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]" aria-hidden="true" />
          )}
          <span className="truncate">50:50</span>
        </button>

        <button
          type="button"
          data-testid="mq-lifeline-ask-mobile"
          disabled={!askClass.available}
          title={askClass.reason ?? 'Tanya Kelas — Diskusi Regu'}
          onClick={onOpenAskClass}
          className={`sdp-pressable flex min-h-[36px] items-center justify-center gap-1 rounded-xl border-2 px-1.5 text-[11px] font-extrabold sm:min-h-[42px] sm:gap-1.5 sm:px-2 sm:text-xs phone-landscape:min-h-[30px]! phone-landscape:rounded-lg! phone-landscape:py-0.5! ${
            askClass.used
              ? 'cursor-not-allowed border-[#475569] bg-[#1E293B] text-[#94A3B8] line-through'
              : !askClass.available
                ? 'cursor-not-allowed border-[#334155] bg-[#152238] text-[#94A3B8]'
                : 'border-[#38BDF8] bg-[#0C2547] text-[#E0F2FE] hover:bg-[#133666]'
          }`}
        >
          {askClass.used ? (
            <X className="h-3.5 w-3.5 shrink-0 text-[#F87171]" aria-hidden="true" />
          ) : (
            <Users className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
          )}
          <span className="truncate sm:hidden">Kelas</span>
          <span className="hidden truncate sm:inline">Tanya Kelas</span>
        </button>

        <button
          type="button"
          data-testid="mq-lifeline-hint-mobile"
          disabled={!hintOrSwap.available}
          title={hintButtonSubtitle}
          onClick={onUseHintOrSwap}
          className={`sdp-pressable flex min-h-[36px] items-center justify-center gap-1 rounded-xl border-2 px-1.5 text-[11px] font-extrabold sm:min-h-[42px] sm:px-2 sm:text-xs phone-landscape:min-h-[30px]! phone-landscape:rounded-lg! phone-landscape:py-0.5! ${
            hintOrSwap.used
              ? 'cursor-not-allowed border-[#475569] bg-[#1E293B] text-[#94A3B8] line-through'
              : !hintOrSwap.available
                ? 'cursor-not-allowed border-[#334155] bg-[#152238] text-[#94A3B8]'
                : 'border-[#34D399] bg-[#0A2922] text-[#D1FAE5] hover:bg-[#113D33]'
          }`}
        >
          {hintOrSwap.used ? (
            <X className="h-3.5 w-3.5 shrink-0 text-[#F87171]" aria-hidden="true" />
          ) : hintOrSwap.mode === 'swap' ? (
            <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#34D399]" aria-hidden="true" />
          ) : (
            <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#34D399]" aria-hidden="true" />
          )}
          <span className="truncate">
            {hintOrSwap.mode === 'exhausted' ? (
              <>
                <span className="sm:hidden">Habis</span>
                <span className="hidden sm:inline">Ganti (Habis)</span>
              </>
            ) : hintOrSwap.mode === 'swap' ? (
              <>
                <span className="sm:hidden">Ganti</span>
                <span className="hidden sm:inline">Ganti Soal</span>
              </>
            ) : (
              'Petunjuk'
            )}
          </span>
        </button>
      </div>

      {/* Main Split Stage: ~72% Question & Options (Left/Center) + ~28% 3 Lifelines & Mountain Ladder (Right on lg+) */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 sm:gap-3 sm:overflow-hidden sm:p-4 lg:flex-row lg:gap-4 min-[1440px]:gap-6! min-[1440px]:p-6! phone-landscape:gap-1.5! phone-landscape:overflow-y-auto! phone-landscape:p-2!">
        {/* LEFT / CENTER STAGE (~72% on lg+) */}
        <div
          className={`flex min-h-0 flex-1 flex-col lg:w-[72%] ${
            childTouchZone ? 'justify-between sm:justify-end' : 'justify-between'
          } gap-2 sm:gap-3 min-[1440px]:gap-4! phone-landscape:flex-none! phone-landscape:justify-start! phone-landscape:gap-1.5!`}
        >
          {/* Solid High-Contrast Question Card */}
          <section
            aria-label="Kartu Pertanyaan"
            data-testid="mq-question-card"
            className="flex min-h-[144px] flex-1 flex-col justify-between gap-2 overflow-y-auto rounded-2xl border-2 border-[#3B5B8C] bg-[#0F1B33] p-2.5 shadow-lg sm:min-h-0 sm:gap-3 sm:p-5 min-[1440px]:rounded-3xl! min-[1440px]:p-7! phone-landscape:min-h-0! phone-landscape:flex-none! phone-landscape:gap-1.5! phone-landscape:overflow-visible! phone-landscape:p-2.5!"
          >
            {/* Question Kicker + Audio Speaker Control */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[#1E3356] pb-1.5 sm:gap-2 sm:pb-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#93C5FD] sm:gap-2 sm:text-xs min-[1440px]:text-sm!">
                <span>
                  {rung.isSummit
                    ? 'SOAL PUNCAK ★'
                    : rung.isSafeHaven
                      ? `TITIK AMAN ★ · POS ${rung.level}`
                      : `POS ${rung.level} DARI ${totalRungs}`}
                </span>
                {question.tipe === 'boolean' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#FDE68A]">Benar / Salah</span>
                  </>
                )}
              </div>

              <AudioSpeakerButton
                questionId={question.id}
                audioType={question.audioType}
                audioContent={question.audioContent}
                enableTts={true}
                textToSpeak={spokenPrompt}
                lang="id-ID"
                isOnline={isOnline}
                ifpSize={false}
                companionModeActive={companionSpeakerActive}
                onCompanionDispatch={onCompanionAudioDispatch}
                label="Bacakan Soal"
              />
            </div>

            {/* Swapped Question Notice (Lifeline 3 — Ganti Soal) */}
            {gameState.swappedQuestionNotice && (
              <div
                data-testid="mq-swapped-banner"
                role="status"
                className="flex shrink-0 items-center gap-2 rounded-xl border border-[#34D399]/70 bg-[#0A2922] px-3 py-1.5 text-xs font-bold text-[#D1FAE5] sm:py-2 sm:text-sm"
              >
                <RefreshCw className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
                <span>
                  Jalur Cadangan aktif: soal berhasil diganti tanpa mengubah Pos{' '}
                  {rung.level}.
                </span>
              </div>
            )}

            {/* Active Hint Banner (Lifeline 3 — Petunjuk) */}
            {gameState.activeHintText && (
              <div
                data-testid="mq-hint-banner"
                role="status"
                className="flex shrink-0 items-start gap-2 rounded-xl border-2 border-[#38BDF8] bg-[#0C2547] px-3 py-2 text-xs text-[#E0F2FE] sm:px-3.5 sm:py-2.5 sm:text-sm"
              >
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                <p className="leading-snug">
                  <strong className="font-extrabold text-[#FDE68A]">
                    Petunjuk:
                  </strong>{' '}
                  <MathTextRenderer text={gameState.activeHintText} />
                </p>
              </div>
            )}

            {/* Optional Visual + High-Contrast Question Stem */}
            <div className="flex min-h-[64px] flex-1 flex-col items-center justify-center gap-2 py-1 sm:flex-row sm:items-center sm:gap-5">
              {question.visualType !== 'none' && question.visualContent && (
                <VisualMediaRenderer
                  visualType={question.visualType}
                  visualContent={question.visualContent}
                  isOnline={isOnline}
                  alt="Ilustrasi soal"
                  size="sm"
                />
              )}

              <div
                data-testid="mq-question-stem"
                className="w-full min-w-0 font-display leading-snug font-extrabold text-white sm:flex-1"
                style={{
                  fontSize: 'clamp(15px, 2.2vw, 32px)',
                }}
              >
                <MathTextRenderer text={question.pertanyaan} />
              </div>
            </div>

            {/* Post-Correct Celebration & Optional Explanation Strip */}
            {isCorrectWait && (
              <div
                data-testid="mq-correct-banner"
                role="status"
                className="shrink-0 rounded-xl border-2 border-[#10B981] bg-[#0A2922] px-3 py-2 text-[#D1FAE5] sm:px-4 sm:py-2.5"
              >
                <div className="flex items-center gap-2 text-xs font-extrabold sm:text-base">
                  <Check className="h-4 w-4 shrink-0 text-[#34D399] sm:h-5 sm:w-5" aria-hidden="true" />
                  <span>
                    Benar! Berhasil naik ke Pos {rung.level} (
                    {formatAltitudeMdpl(rung.altitude)})
                    {rung.isSafeHaven ? ' — Titik Aman ★ tercapai!' : ''}
                  </span>
                </div>
                {question.pembahasan && (
                  <p className="mt-1 text-xs leading-relaxed text-[#A7F3D0] sm:text-sm">
                    <MathTextRenderer text={question.pembahasan} />
                  </p>
                )}
              </div>
            )}

            {/* Dramatic Lock-In Suspense Strip */}
            {isRevealing && (
              <div
                data-testid="mq-revealing-banner"
                role="status"
                className="flex shrink-0 items-center gap-2 rounded-xl border-2 border-[#F59E0B] bg-[#2D220D] px-3 py-2 text-xs font-extrabold text-[#FEF3C7] sm:gap-2.5 sm:px-4 sm:py-2.5 sm:text-base"
              >
                <Lock className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                <span>
                  Jawaban {selectedOption?.letter ?? ''} terkunci... memeriksa
                  kebenaran!
                </span>
              </div>
            )}
          </section>

          {/* Answer Options Grid: Compact 2x2 on HP (<640px) & spacious 2x2 on Tablet/Laptop/IFP */}
          <div
            data-testid="mq-options-grid"
            className={`grid shrink-0 grid-cols-2 gap-1.5 sm:gap-3 min-[1440px]:gap-4! phone-landscape:gap-1.5! ${
              isTwoOption ? 'grid-cols-2' : 'grid-cols-2'
            }`}
          >
            {question.options.map((opt, idx) => {
              const isEliminated =
                gameState.eliminatedOptionIndices.includes(idx);
              const isSelected = gameState.selectedOptionIndex === idx;
              const isLockedChoice = gameState.lockedOptionIndex === idx;
              const isCorrectRevealed =
                gameState.revealedCorrectIndex === idx;

              let cardClass =
                'border-[#3B5B8C] bg-[#132342] text-white hover:border-[#60A5FA] hover:bg-[#1A315A]';
              let badgeClass = 'bg-[#1E3A66] text-[#BAE6FD]';
              let statusSymbol: React.ReactNode = null;
              let stateTag = 'idle';

              if (isEliminated) {
                cardClass =
                  'cursor-not-allowed border-[#1E293B] bg-[#0B1324]/70 text-[#475569] opacity-40';
                badgeClass = 'bg-[#1E293B] text-[#64748B]';
                statusSymbol = (
                  <X className="h-3.5 w-3.5 shrink-0 text-[#64748B] sm:h-4 sm:w-4" aria-hidden="true" />
                );
                stateTag = 'eliminated';
              } else if (isCorrectWait && isCorrectRevealed) {
                cardClass =
                  'border-[#10B981] bg-[#064E3B] text-white ring-2 ring-[#34D399]/60';
                badgeClass = 'bg-[#10B981] text-[#052E16]';
                statusSymbol = (
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[#052E16] sm:h-7 sm:w-7">
                    <Check className="h-3.5 w-3.5 stroke-[3] sm:h-4 sm:w-4" aria-label="Jawaban Benar" />
                  </span>
                );
                stateTag = 'correct';
              } else if (isRevealing && isLockedChoice) {
                cardClass =
                  'border-[#F59E0B] bg-[#78350F] text-[#FFFBEB] ring-2 ring-[#FBBF24]';
                badgeClass = 'bg-[#F59E0B] text-[#0B1324]';
                statusSymbol = (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F59E0B] px-1.5 py-0.5 text-[11px] font-extrabold text-[#0B1324] sm:px-2 sm:text-xs">
                    <Lock className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Terkunci</span>
                  </span>
                );
                stateTag = 'locked';
              } else if (isSelected) {
                cardClass =
                  'border-[#F59E0B] bg-[#452809] text-[#FEF3C7] ring-2 ring-[#F59E0B]/70';
                badgeClass = 'bg-[#F59E0B] text-[#0B1324]';
                statusSymbol = (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F59E0B] px-1.5 py-0.5 text-[11px] font-extrabold text-[#0B1324] sm:px-2 sm:text-xs">
                    <HelpCircle className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Terpilih</span>
                  </span>
                );
                stateTag = 'selected';
              }

              return (
                <button
                  key={`${question.id}-opt-${idx}`}
                  type="button"
                  data-testid={`mq-option-${idx}`}
                  data-state={stateTag}
                  disabled={isEliminated || isLockedInteraction}
                  onClick={() => onSelectOption(idx)}
                  className={`${reducedMotion ? '' : 'sdp-pressable'} flex min-h-[52px] w-full items-center justify-between gap-1.5 rounded-xl border-2 px-2 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] sm:min-h-[64px] sm:gap-3 sm:rounded-2xl sm:px-4 sm:py-2.5 min-[1440px]:min-h-[84px]! min-[1440px]:px-5! phone-landscape:min-h-[42px]! phone-landscape:gap-2! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-1.5! ${cardClass}`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold sm:h-9 sm:w-9 sm:rounded-xl sm:text-base min-[1440px]:h-11! min-[1440px]:w-11! min-[1440px]:text-lg! ${badgeClass}`}
                    >
                      {opt.letter}
                    </span>
                    <span
                      className="min-w-0 flex-1 break-words font-bold leading-snug"
                      style={{
                        fontSize: 'clamp(13px, 1.55vw, 22px)',
                      }}
                    >
                      {isEliminated ? (
                        <span className="line-through opacity-60">
                          <span className="sm:hidden">50:50</span>
                          <span className="hidden sm:inline">
                            Dihilangkan (50:50)
                          </span>
                        </span>
                      ) : (
                        <MathTextRenderer text={opt.label} />
                      )}
                    </span>
                  </div>

                  {statusSymbol}
                </button>
              );
            })}
          </div>

          {/* Action Bar + Quick Teacher Controls (Efek Suara & Kurangi Animasi) */}
          <div className="flex shrink-0 flex-nowrap items-center justify-between gap-1.5 sm:flex-wrap sm:gap-2">
            {/* Compact Teacher Quick Controls */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                data-testid="mq-arena-sfx-btn"
                aria-pressed={sfxEnabled}
                aria-label={sfxEnabled ? 'Matikan efek suara' : 'Aktifkan efek suara'}
                title={sfxEnabled ? 'Efek Suara Aktif' : 'Efek Suara Bisu'}
                onClick={onToggleSfx}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors sm:min-h-[40px] ${
                  sfxEnabled
                    ? 'border-[#334E7B] bg-[#132342] text-[#CBD5E1] hover:border-[#60A5FA] hover:text-white'
                    : 'border-[#475569] bg-[#0B152A] text-[#94A3B8]'
                }`}
              >
                {sfxEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {sfxEnabled ? 'Suara' : 'Bisu'}
                </span>
              </button>

              <button
                type="button"
                data-testid="mq-arena-motion-btn"
                aria-pressed={reducedMotion}
                aria-label="Kurangi Animasi"
                title={reducedMotion ? 'Animasi Ringan Aktif' : 'Kurangi Animasi'}
                onClick={onToggleReducedMotion}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors sm:min-h-[40px] ${
                  reducedMotion
                    ? 'border-[#F59E0B] bg-[#2D220D] text-[#FEF3C7]'
                    : 'border-[#334E7B] bg-[#132342] text-[#CBD5E1] hover:border-[#60A5FA] hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {reducedMotion ? 'Animasi Ringan' : 'Kurangi Animasi'}
                </span>
              </button>

              <span className="hidden pl-1 text-[11px] font-semibold text-[#64748B] xl:inline">
                [A–D] Pilih · [Enter] Kunci · [1–3] Bantuan · [P] Jeda
              </span>
            </div>

            {/* Primary Lock / Next CTA */}
            {isCorrectWait ? (
              <button
                type="button"
                data-testid="mq-next-pos-btn"
                onClick={onAdvanceNext}
                className="sdp-pressable inline-flex min-h-[42px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#10B981] px-3 font-display text-xs font-extrabold text-[#052E16] shadow-md hover:bg-[#34D399] sm:min-h-[50px] sm:flex-none sm:min-w-[220px] sm:gap-2 sm:rounded-2xl sm:px-6 sm:text-base min-[1440px]:min-h-[60px]! min-[1440px]:text-xl!"
              >
                <span className="truncate">Lanjut ke Pos {rung.level + 1}</span>
                <ArrowRight className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
              </button>
            ) : isPlaying &&
              gameState.config.confirmationMode === 'confirm' &&
              selectedOption ? (
              <button
                type="button"
                data-testid="mq-lock-answer-btn"
                onClick={onLockAnswer}
                className="sdp-pressable inline-flex min-h-[42px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] px-3 font-display text-xs font-extrabold text-[#0B1324] shadow-md hover:bg-[#FBBF24] sm:min-h-[50px] sm:flex-none sm:min-w-[240px] sm:gap-2 sm:rounded-2xl sm:px-6 sm:text-base min-[1440px]:min-h-[60px]! min-[1440px]:text-xl!"
              >
                <Lock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="truncate">
                  Yakin? Kunci ({selectedOption.letter})
                </span>
              </button>
            ) : null}
          </div>
        </div>

        {/* RIGHT RAIL (~28% on lg+): All 3 Lifelines + Mountain Ladder SVG */}
        <aside
          aria-label="Tangga Pendakian dan Bantuan"
          className="hidden min-h-0 flex-col gap-2.5 rounded-2xl border-2 border-[#2A3F66] bg-[#0B152A] p-3 lg:flex lg:w-[28%] lg:max-w-[360px] min-[1440px]:gap-3! min-[1440px]:p-4!"
        >
          {/* All 3 Classroom Lifelines */}
          <div className="shrink-0 space-y-2">
            <p className="text-[11px] font-extrabold tracking-wide text-[#93C5FD]">
              BANTUAN PENDAKI (1× PAKAI)
            </p>

            {/* Lifeline 1: 50:50 */}
            <button
              type="button"
              data-testid="mq-lifeline-5050-btn"
              disabled={!fiftyFifty.available}
              onClick={onUseFiftyFifty}
              className={`sdp-pressable flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1.5 text-left transition-colors min-[1440px]:min-h-[54px]! min-[1440px]:px-3! ${
                fiftyFifty.used
                  ? 'cursor-not-allowed border-[#334155] bg-[#131E33] text-[#94A3B8]'
                  : !fiftyFifty.available
                    ? 'cursor-not-allowed border-[#334155] bg-[#131E33] text-[#94A3B8]'
                    : 'border-[#F59E0B] bg-[#2D220D] text-[#FEF3C7] hover:bg-[#3F2F12]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                {fiftyFifty.used ? (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#7F1D1D] text-[#FCA5A5]">
                    <X className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                  </span>
                ) : (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F59E0B] text-[#0B1324]">
                    <Compass className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <span
                    className={`block truncate text-xs font-extrabold min-[1440px]:text-sm! ${
                      fiftyFifty.used ? 'line-through' : ''
                    }`}
                  >
                    50:50 Kompas
                  </span>
                  <span className="block truncate text-[11px] font-semibold opacity-80">
                    {fiftyFifty.used
                      ? 'Terpakai (✕)'
                      : fiftyFifty.reason ?? 'Hapus 2 opsi salah'}
                  </span>
                </div>
              </div>
              <span className="shrink-0 rounded bg-[#0B152A]/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#94A3B8]">
                1
              </span>
            </button>

            {/* Lifeline 2: Tanya Kelas */}
            <button
              type="button"
              data-testid="mq-lifeline-ask-btn"
              disabled={!askClass.available}
              onClick={onOpenAskClass}
              className={`sdp-pressable flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1.5 text-left transition-colors min-[1440px]:min-h-[54px]! min-[1440px]:px-3! ${
                askClass.used
                  ? 'cursor-not-allowed border-[#334155] bg-[#131E33] text-[#94A3B8]'
                  : !askClass.available
                    ? 'cursor-not-allowed border-[#334155] bg-[#131E33] text-[#94A3B8]'
                    : 'border-[#38BDF8] bg-[#0C2547] text-[#E0F2FE] hover:bg-[#133666]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                {askClass.used ? (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#7F1D1D] text-[#FCA5A5]">
                    <X className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                  </span>
                ) : (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#38BDF8] text-[#0B1324]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <span
                    className={`block truncate text-xs font-extrabold min-[1440px]:text-sm! ${
                      askClass.used ? 'line-through' : ''
                    }`}
                  >
                    Tanya Kelas
                  </span>
                  <span className="block truncate text-[11px] font-semibold opacity-80">
                    {askClass.used
                      ? 'Terpakai (✕)'
                      : askClass.reason ?? 'Polling diskusi regu'}
                  </span>
                </div>
              </div>
              <span className="shrink-0 rounded bg-[#0B152A]/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#94A3B8]">
                2
              </span>
            </button>

            {/* Lifeline 3: Petunjuk / Ganti Soal */}
            <button
              type="button"
              data-testid="mq-lifeline-hint-btn"
              disabled={!hintOrSwap.available}
              onClick={onUseHintOrSwap}
              className={`sdp-pressable flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1.5 text-left transition-colors min-[1440px]:min-h-[54px]! min-[1440px]:px-3! ${
                hintOrSwap.used
                  ? 'cursor-not-allowed border-[#334155] bg-[#131E33] text-[#94A3B8]'
                  : !hintOrSwap.available
                    ? 'cursor-not-allowed border-[#334155] bg-[#131E33] text-[#94A3B8]'
                    : 'border-[#34D399] bg-[#0A2922] text-[#D1FAE5] hover:bg-[#113D33]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                {hintOrSwap.used ? (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#7F1D1D] text-[#FCA5A5]">
                    <X className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                  </span>
                ) : hintOrSwap.mode === 'swap' ? (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#34D399] text-[#052E16]">
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  </span>
                ) : (
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      hintOrSwap.available
                        ? 'bg-[#34D399] text-[#052E16]'
                        : 'bg-[#1E293B] text-[#64748B]'
                    }`}
                  >
                    <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <span
                    className={`block truncate text-xs font-extrabold min-[1440px]:text-sm! ${
                      hintOrSwap.used ? 'line-through' : ''
                    }`}
                  >
                    {hintButtonTitle}
                    {hintOrSwap.mode === 'exhausted' ? ' (Habis)' : ''}
                  </span>
                  <span className="block truncate text-[11px] font-semibold opacity-80">
                    {hintButtonSubtitle}
                  </span>
                </div>
              </div>
              <span className="shrink-0 rounded bg-[#0B152A]/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#94A3B8]">
                3
              </span>
            </button>
          </div>

          {/* Mountain SVG + Climbing Ladder */}
          <MountainLadderSvg
            ladder={gameState.ladder}
            currentStepIndex={gameState.currentStepIndex}
            reachedLevel={gameState.reachedLevel}
          />
        </aside>
      </div>

      {/* Lifeline 2: Tanya Kelas Modal Overlay */}
      {gameState.askClassOpen && (
        <AskClassModal
          question={question}
          votes={gameState.askClassVotes}
          eliminatedOptionIndices={gameState.eliminatedOptionIndices}
          isSimulated={gameState.askClassSimulated}
          timerActive={hasTimer}
          reducedMotion={reducedMotion}
          onAdjustVote={onAdjustAskClassVote}
          onSimulatePoll={onSimulateAskClass}
          onClose={onCloseAskClass}
        />
      )}

      {/* Pause Modal Overlay */}
      {isPaused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Permainan Dijeda"
          data-testid="mq-pause-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-[#3B5B8C] bg-[#0F1B33] p-5 text-white shadow-2xl sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#172D54] text-[#60A5FA]">
                <Pause className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-lg font-extrabold text-white">
                  Pendakian Dijeda
                </h3>
                <p className="text-xs font-semibold text-[#93C5FD]">
                  {hasTimer
                    ? `Timer dibekukan tepat di ${remainingSec} detik`
                    : `Sedang berada di Pos ${rung.level} (${formatAltitudeMdpl(rung.altitude)})`}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                data-testid="mq-sfx-toggle-btn"
                aria-pressed={sfxEnabled}
                onClick={onToggleSfx}
                className="sdp-pressable flex min-h-[48px] w-full items-center justify-between rounded-xl border-2 border-[#2A3F66] bg-[#132342] px-4 text-sm font-bold text-white hover:border-[#60A5FA]"
              >
                <span className="inline-flex items-center gap-2">
                  {sfxEnabled ? (
                    <Volume2 className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                  )}
                  <span>Efek Suara Studio</span>
                </span>
                <span
                  className={`rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${
                    sfxEnabled
                      ? 'bg-[#0A2922] text-[#34D399]'
                      : 'bg-[#1E293B] text-[#94A3B8]'
                  }`}
                >
                  {sfxEnabled ? 'Aktif' : 'Bisu'}
                </span>
              </button>

              <button
                type="button"
                data-testid="mq-reduced-motion-toggle"
                aria-pressed={reducedMotion}
                onClick={onToggleReducedMotion}
                className="sdp-pressable flex min-h-[48px] w-full items-center justify-between rounded-xl border-2 border-[#2A3F66] bg-[#132342] px-4 text-sm font-bold text-white hover:border-[#60A5FA]"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
                  <span>Kurangi Animasi</span>
                </span>
                <span
                  className={`rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${
                    reducedMotion
                      ? 'bg-[#2D220D] text-[#FDE68A]'
                      : 'bg-[#1E293B] text-[#94A3B8]'
                  }`}
                >
                  {reducedMotion ? 'Aktif' : 'Normal'}
                </span>
              </button>
            </div>

            <button
              type="button"
              data-testid="mq-resume-btn"
              onClick={onTogglePause}
              className="sdp-pressable mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F59E0B] px-5 font-display text-base font-extrabold text-[#0B1324] hover:bg-[#FBBF24]"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>Lanjutkan Pendakian</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile / Tablet Mountain Ladder Drawer (< lg) */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tangga Pendakian Gunung"
          data-testid="mq-ladder-drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) onDrawerOpenChange(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center lg:hidden"
        >
          <div className="flex max-h-[82dvh] w-full max-w-md flex-col gap-3 rounded-3xl border-2 border-[#3B5B8C] bg-[#0B152A] p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-extrabold text-white">
                  Tangga Pendakian MDPL
                </h3>
                <p className="text-xs font-semibold text-[#93C5FD]">
                  Titik Aman tersimpan: {formatAltitudeMdpl(securedSafeHaven)}
                </p>
              </div>
              <button
                type="button"
                data-testid="mq-close-ladder-drawer-btn"
                aria-label="Tutup tangga pendakian"
                onClick={() => onDrawerOpenChange(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#3B5B8C] bg-[#132342] text-white hover:bg-[#1E3A66]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <MountainLadderSvg
              ladder={gameState.ladder}
              currentStepIndex={gameState.currentStepIndex}
              reachedLevel={gameState.reachedLevel}
              compact
            />
          </div>
        </div>
      )}

      {/* Safe Walk-Away Confirmation Dialog */}
      {walkAwayDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Berhenti Aman"
          data-testid="mq-walkaway-dialog"
          onClick={(e) => {
            if (e.target === e.currentTarget) onWalkAwayDialogOpenChange(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-[#3B5B8C] bg-[#0F1B33] p-5 text-white shadow-2xl sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0A2922] text-[#34D399]">
                <Shield className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-lg font-extrabold text-white">
                  Berhenti &amp; Simpan Pos?
                </h3>
                <p className="text-xs font-semibold text-[#93C5FD]">
                  Amankan poin ketinggian yang sudah dicapai
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#CBD5E1]">
              {gameState.reachedLevel > 0 ? (
                <>
                  Kamu sudah menaklukkan{' '}
                  <strong className="text-white">
                    Pos {gameState.reachedLevel}
                  </strong>
                  . Jika berhenti sekarang, kamu langsung mengamankan{' '}
                  <strong className="text-[#FDE68A]">
                    {formatAltitudeMdpl(gameState.currentAltitude)}
                  </strong>
                  .
                </>
              ) : (
                <>
                  Kamu masih berada di <strong className="text-white">Pos 1</strong>{' '}
                  (0 MDPL). Yakin ingin mengakhiri pendakian sekarang?
                </>
              )}
            </p>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                data-testid="mq-cancel-walkaway-btn"
                onClick={() => onWalkAwayDialogOpenChange(false)}
                className="sdp-pressable flex min-h-[48px] flex-1 items-center justify-center rounded-xl border-2 border-[#3B5B8C] bg-[#15284A] px-4 text-sm font-bold text-white hover:bg-[#1E3A66]"
              >
                Lanjut Mendaki
              </button>
              <button
                type="button"
                data-testid="mq-confirm-walkaway-btn"
                onClick={() => {
                  onWalkAwayDialogOpenChange(false);
                  onConfirmWalkAway();
                }}
                className="sdp-pressable flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[#10B981] px-4 text-sm font-extrabold text-[#052E16] hover:bg-[#34D399]"
              >
                Ya, Simpan Pos
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
