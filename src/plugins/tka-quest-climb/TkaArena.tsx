import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Flame,
  Grid,
  Lock,
  Mountain,
  Pause,
  PenTool,
  Play,
  Send,
  X,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import {
  TKA_ADAPTER_LABELS,
  createEmptyDraft,
  formatCountdownMmSs,
  getActiveTkaQuestion,
  getTryoutStatusCounts,
  isDraftComplete,
  resolveActivePlayMode,
  resolveTkaKeyboardAction,
  type TkaDraftAnswer,
  type TkaGameState,
} from './engine';
import {TkaQuestionInputs} from './TkaQuestionInputs';

/**
 * Clean render slots reserved for Stage 10B (Kanvas Coretan Hitung, 3 Kartu Taktik + Pos Cadangan,
 * Opponent HUD for vs_bot & local_teams) without cluttering Stage 10A.
 */
export interface TkaStage10BRenderSlots {
  scratchpadSlot?: React.ReactNode;
  tacticsSlot?: React.ReactNode;
  opponentHudSlot?: React.ReactNode;
}

interface TkaArenaProps {
  state: TkaGameState;
  isOnline: boolean;
  childTouchZone: boolean;
  reducedMotion: boolean;
  companionSpeakerActive: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  isScratchpadOpen: boolean;
  onToggleScratchpad: () => void;
  onCloseScratchpad: () => void;
  mobileScratchpadDrawer?: React.ReactNode;
  onChangeDraft: (questionId: string, draft: TkaDraftAnswer) => void;
  onLockExpedition: () => void;
  onAdvanceExpedition: () => void;
  onJumpTryout: (index: number) => void;
  onToggleRagu: () => void;
  onUsePosCadangan?: () => void;
  onTogglePause: () => void;
  onSubmitTryout: () => void;
  stage10bRenderSlots?: TkaStage10BRenderSlots;
}

export const TkaArena: React.FC<TkaArenaProps> = ({
  state,
  isOnline,
  childTouchZone,
  reducedMotion,
  companionSpeakerActive,
  onCompanionAudioDispatch,
  isScratchpadOpen,
  onToggleScratchpad,
  onCloseScratchpad,
  mobileScratchpadDrawer,
  onChangeDraft,
  onLockExpedition,
  onAdvanceExpedition,
  onJumpTryout,
  onToggleRagu,
  onUsePosCadangan,
  onTogglePause,
  onSubmitTryout,
  stage10bRenderSlots,
}) => {
  const [stimulusExpanded, setStimulusExpanded] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const activeQuestion = getActiveTkaQuestion(state);

  // Collapse mobile stimulus cleanly when advancing to a new question
  useEffect(() => {
    setStimulusExpanded(false);
  }, [activeQuestion?.id]);

  const isTryout = state.config.gameMode === 'tryout_sim';
  const playMode = resolveActivePlayMode(state.config);
  const activeDraft = activeQuestion
    ? state.drafts[activeQuestion.id] ?? createEmptyDraft(activeQuestion)
    : null;
  const isLocked = !isTryout && state.isCurrentLocked;
  const draftComplete =
    activeQuestion && activeDraft
      ? isDraftComplete(activeQuestion, activeDraft)
      : false;
  const totalQuestions = state.questions.length;
  const isLastQuestion = state.currentIndex >= totalQuestions - 1;
  const eliminatedForCurrent = activeQuestion
    ? state.eliminatedOptionsByQ[activeQuestion.id] ?? []
    : [];

  // Desktop/Laptop Keyboard Shortcuts via pure resolver (`1-4`, `Enter`, `C`, `R`, `P`, `Esc`)
  useEffect(() => {
    if (typeof window === 'undefined' || !activeQuestion || !activeDraft) return;
    const optionTexts =
      activeQuestion.adapterKind === 'pg_single' ||
      activeQuestion.adapterKind === 'pg_complex'
        ? activeQuestion.opsi
        : activeQuestion.adapterKind === 'boolean'
          ? [activeQuestion.labelBenar, activeQuestion.labelSalah]
          : [];

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName ?? '';
      const isInputFocused =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(activeEl?.isContentEditable);

      const action = resolveTkaKeyboardAction({
        key: e.key,
        phase: state.phase,
        gameMode: state.config.gameMode,
        playModeExtension: playMode,
        isPaused: state.isPaused,
        isCurrentLocked: isLocked,
        isLastQuestion,
        canLockExpedition: draftComplete,
        isScratchpadOpen,
        isConfirmModalOpen: confirmSubmitOpen,
        isMobileNavOpen: mobileNavOpen,
        isInputFocused,
        adapterKind: activeQuestion.adapterKind,
        optionCount: optionTexts.length,
        eliminatedOptions: eliminatedForCurrent,
        optionTexts,
      });

      if (!action) return;
      e.preventDefault();

      switch (action.type) {
        case 'CLOSE_CONFIRM_MODAL':
          setConfirmSubmitOpen(false);
          break;
        case 'CLOSE_MOBILE_NAV':
          setMobileNavOpen(false);
          break;
        case 'CLOSE_SCRATCHPAD':
          onCloseScratchpad();
          break;
        case 'TOGGLE_SCRATCHPAD':
          onToggleScratchpad();
          break;
        case 'TOGGLE_PAUSE':
          onTogglePause();
          break;
        case 'TOGGLE_RAGU':
          onToggleRagu();
          break;
        case 'USE_POS_CADANGAN':
          onUsePosCadangan?.();
          break;
        case 'LOCK_EXPEDITION':
          onLockExpedition();
          break;
        case 'ADVANCE_EXPEDITION':
          onAdvanceExpedition();
          break;
        case 'TRYOUT_NEXT':
          onJumpTryout(state.currentIndex + 1);
          break;
        case 'SELECT_OPTION_INDEX': {
          const pickedOpt = optionTexts[action.index];
          if (!pickedOpt) break;
          if (activeQuestion.adapterKind === 'pg_single') {
            onChangeDraft(activeQuestion.id, {
              kind: 'pg_single',
              selectedOption: pickedOpt,
            });
          } else if (activeQuestion.adapterKind === 'boolean') {
            onChangeDraft(activeQuestion.id, {
              kind: 'boolean',
              selectedOption: pickedOpt,
            });
          } else if (activeQuestion.adapterKind === 'pg_complex') {
            const cur =
              activeDraft.kind === 'pg_complex' ? activeDraft.selectedOptions : [];
            const exists = cur.includes(pickedOpt);
            onChangeDraft(activeQuestion.id, {
              kind: 'pg_complex',
              selectedOptions: exists
                ? cur.filter((x) => x !== pickedOpt)
                : [...cur, pickedOpt],
            });
          }
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeQuestion,
    activeDraft,
    state.phase,
    state.config.gameMode,
    playMode,
    state.isPaused,
    state.currentIndex,
    isLocked,
    isLastQuestion,
    draftComplete,
    isScratchpadOpen,
    confirmSubmitOpen,
    mobileNavOpen,
    eliminatedForCurrent,
    onCloseScratchpad,
    onToggleScratchpad,
    onTogglePause,
    onToggleRagu,
    onUsePosCadangan,
    onLockExpedition,
    onAdvanceExpedition,
    onJumpTryout,
    onChangeDraft,
  ]);

  if (!activeQuestion || !activeDraft) return null;

  const activeEval = state.evaluations[activeQuestion.id];
  const isCurrentRagu = state.raguIds.includes(activeQuestion.id);
  const tryoutCounts = getTryoutStatusCounts(state);
  const lockedSubItems = state.lockedSubItemsByQ[activeQuestion.id];

  const isTimerLow =
    state.remainingSeconds !== null && state.remainingSeconds <= 30;

  // Live Expedition points
  const expeditionPoints = Object.values(state.evaluations).reduce(
    (sum, ev) => sum + ev.basePoints + ev.comboBonus,
    0,
  );
  const botEvalForCurrent = state.botState?.evaluations[activeQuestion.id];

  const handleRequestSubmitTryout = () => {
    if (tryoutCounts.unansweredCount > 0 || tryoutCounts.raguCount > 0) {
      setConfirmSubmitOpen(true);
    } else {
      onSubmitTryout();
    }
  };

  const hasVisual =
    activeQuestion.visualType !== 'none' &&
    Boolean(activeQuestion.visualContent.trim());
  const hasAudio =
    activeQuestion.enableTts ||
    (activeQuestion.audioType !== 'none' &&
      Boolean(activeQuestion.audioContent.trim()));

  const transitionCls = reducedMotion ? 'transition-none' : 'transition-colors';

  return (
    <div
      data-testid="tka-arena"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A]"
    >
      {/* =================================================================== */}
      {/* ALPINE TRAIL & SESSION BAR (ZERO DUPLICATE EXIT BUTTON!)            */}
      {/* =================================================================== */}
      <div className="shrink-0 border-b border-[#E2E8F0] bg-white px-3 py-2 sm:px-5 phone-landscape:px-2.5! phone-landscape:py-1!">
        <div className="flex items-center justify-between gap-2">
          {/* Left: Trail Progress Basecamp -> Pos 1..N -> Puncak TKA! */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#1D4ED8] whitespace-nowrap">
              <Mountain className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Basecamp</span>
            </span>

            {/* Compact Trail Strip on Desktop / Progress Bar on Mobile */}
            <div className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:flex">
              {state.questions.map((q, idx) => {
                const isCurrent = idx === state.currentIndex;
                const ev = state.evaluations[q.id];
                const isAnswered = isDraftComplete(q, state.drafts[q.id]);
                const isRagu = state.raguIds.includes(q.id);
                const isParked = state.parkedQuestionIds.includes(q.id);

                let dotClass = 'border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]';
                if (!isTryout && ev) {
                  dotClass = ev.isPerfect
                    ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                    : ev.isPartial
                      ? 'border-[#0284C7] bg-[#E0F2FE] text-[#075985]'
                      : 'border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]';
                } else if (isTryout) {
                  if (isRagu) {
                    dotClass = 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]';
                  } else if (isAnswered) {
                    dotClass = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                  }
                } else if (isParked && !isCurrent) {
                  dotClass = 'border-[#0284C7] bg-[#F0F9FF] text-[#0369A1]';
                }
                if (isCurrent) {
                  dotClass = 'border-[#1D4ED8] bg-[#1D4ED8] text-white';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={!isTryout}
                    onClick={() => isTryout && onJumpTryout(idx)}
                    aria-label={`Pos ${idx + 1}${isRagu ? ' (Ragu-Ragu)' : ''}`}
                    className={`flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-md border text-xs font-bold tabular-nums ${transitionCls} disabled:cursor-default ${dotClass}`}
                  >
                    {!isTryout && ev?.isPerfect && !isCurrent ? '★' : idx + 1}
                  </button>
                );
              })}
              <span className="ml-1 shrink-0 text-xs font-bold text-[#0F172A] whitespace-nowrap">
                → Puncak TKA!
              </span>
            </div>

            {/* Mobile Compact Trail Counter */}
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:hidden">
              <span className="shrink-0 text-xs font-bold tabular-nums text-[#0F172A] whitespace-nowrap">
                Pos {state.currentIndex + 1}/{totalQuestions}
              </span>
              <div className="h-2 min-w-[48px] flex-1 overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className={`h-full rounded-full bg-[#1D4ED8] ${
                    reducedMotion ? '' : 'transition-all'
                  }`}
                  style={{
                    width: `${Math.round(
                      ((state.currentIndex + 1) / Math.max(1, totalQuestions)) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right: Score/Combo (Ekspedisi), Timer, Navigator (Mobile Tryout), Pause */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!isTryout && playMode === 'solo' && (
              <div className="hidden items-center gap-2 text-xs font-bold tabular-nums text-[#334155] md:flex">
                <span>{expeditionPoints} poin</span>
                {state.currentStreak >= 2 && (
                  <span className="inline-flex items-center gap-0.5 text-[#D97706]">
                    <Flame className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    {state.currentStreak}×
                  </span>
                )}
              </div>
            )}

            {state.remainingSeconds !== null && (
              <div
                data-testid="tka-timer"
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold tabular-nums whitespace-nowrap ${
                  isTimerLow
                    ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A]'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{formatCountdownMmSs(state.remainingSeconds)}</span>
              </div>
            )}

            {isTryout && (
              <button
                type="button"
                data-testid="tka-mobile-nav-btn"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC] whitespace-nowrap lg:hidden"
              >
                <Grid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nomor</span>
              </button>
            )}

            <button
              type="button"
              data-testid="tka-pause-btn"
              onClick={onTogglePause}
              aria-label={state.isPaused ? 'Lanjutkan sesi' : 'Jeda sesi'}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Jeda</span>
            </button>
          </div>
        </div>

        {/* Stage 10B Slot: Opponent HUD (vs_bot / local_teams) */}
        {stage10bRenderSlots?.opponentHudSlot}
      </div>

      {/* =================================================================== */}
      {/* MAIN CONTENT: MOBILE COLLAPSIBLE (<1024px) | SPLIT 2-COL (>=1024px) */}
      {/* =================================================================== */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row phone-landscape:flex-row!">
        {/* LEFT COLUMN (48% on lg+) / TOP COLLAPSIBLE STIMULUS (Mobile < lg) */}
        <section
          data-testid="tka-stimulus-panel"
          className={`flex shrink-0 flex-col border-b border-[#E2E8F0] bg-white lg:w-[48%] lg:max-h-none lg:shrink-0 lg:border-r lg:border-b-0 phone-landscape:h-full! phone-landscape:max-h-none! phone-landscape:w-[46%]! phone-landscape:border-r! phone-landscape:border-b-0! ${
            stimulusExpanded
              ? 'max-h-[min(75dvh,calc(100%-74px))]'
              : 'max-h-[32dvh]'
          } lg:h-full`}
        >
          {/* Stimulus Meta Header + Coretan Toggle + Mobile Expand Button */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F1F5F9] px-3.5 py-2 sm:px-5 phone-landscape:px-2.5! phone-landscape:py-1!">
            <div className="flex min-w-0 items-center gap-2 text-xs text-[#475569]">
              <span className="font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                Pos {state.currentIndex + 1}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate font-semibold text-[#1D4ED8]">
                {TKA_ADAPTER_LABELS[activeQuestion.adapterKind]}
              </span>
              {isTryout && isCurrentRagu && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#B45309] whitespace-nowrap">
                    Ragu-Ragu
                  </span>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Stage 10B: Toggle Kanvas Coretan Hitung */}
              <button
                type="button"
                data-testid="tka-scratchpad-toggle"
                onClick={onToggleScratchpad}
                aria-pressed={isScratchpadOpen}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold ${transitionCls} whitespace-nowrap ${
                  isScratchpadOpen
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#1E293B] hover:bg-[#F1F5F9]'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Coretan</span>
              </button>

              {hasAudio && (
                <AudioSpeakerButton
                  questionId={activeQuestion.id}
                  textToSpeak={activeQuestion.pertanyaan}
                  audioType={activeQuestion.audioType}
                  audioContent={activeQuestion.audioContent}
                  enableTts={activeQuestion.enableTts}
                  isOnline={isOnline}
                  ifpSize={false}
                  companionModeActive={companionSpeakerActive}
                  onCompanionDispatch={onCompanionAudioDispatch}
                  label="Baca"
                />
              )}

              <button
                type="button"
                data-testid="tka-expand-stimulus"
                onClick={() => setStimulusExpanded((prev) => !prev)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9] whitespace-nowrap lg:hidden phone-landscape:hidden!"
              >
                {stimulusExpanded ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ringkas Bacaan</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Perluas Bacaan</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Scrollable Stimulus Body with Stage 10B Desktop Scratchpad Overlay Slot */}
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <div
              className={`h-full overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-5 ${
                isScratchpadOpen ? 'lg:pt-16' : ''
              }`}
            >
              <div className="prose-sm max-w-none break-words text-[15px] leading-relaxed font-medium text-[#0F172A] sm:text-base lg:text-[17px]">
                <MathTextRenderer text={activeQuestion.pertanyaan} />
              </div>

              {hasVisual && (
                <div className="mt-4 flex justify-center">
                  <VisualMediaRenderer
                    visualType={activeQuestion.visualType}
                    visualContent={activeQuestion.visualContent}
                    isOnline={isOnline}
                    alt={`Ilustrasi soal nomor ${state.currentIndex + 1}`}
                    size="lg"
                  />
                </div>
              )}
            </div>

            {/* Stage 10B Slot: Desktop/IFP Transparent Scratchpad Layer inside Left Stimulus Column */}
            {stage10bRenderSlots?.scratchpadSlot && (
              <div className="hidden lg:block">{stage10bRenderSlots.scratchpadSlot}</div>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN (52% on lg+) / BOTTOM INTERACTION + STICKY ACTION BAR */}
        <section
          data-testid="tka-interaction-panel"
          className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F8FAFC] lg:w-[52%] phone-landscape:w-[54%]!"
        >
          {/* Desktop Tryout Navigator Strip (Inside Right Column on lg+) */}
          {isTryout && (
            <div
              data-testid="tka-desktop-navigator"
              className="hidden shrink-0 border-b border-[#E2E8F0] bg-white px-5 py-3 lg:block"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                <span className="font-bold text-[#0F172A]">
                  Navigator Soal ({tryoutCounts.answeredCount}/{totalQuestions} dijawab)
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-[#047857]">
                    Sudah: {tryoutCounts.answeredCount}
                  </span>
                  <span className="font-semibold text-[#B45309]">
                    Ragu: {tryoutCounts.raguCount}
                  </span>
                  <span className="font-semibold text-[#64748B]">
                    Belum: {tryoutCounts.unansweredCount}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {state.questions.map((q, idx) => {
                  const isCurrent = idx === state.currentIndex;
                  const isAnswered = isDraftComplete(q, state.drafts[q.id]);
                  const isRagu = state.raguIds.includes(q.id);

                  let btnClass =
                    'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#94A3B8]';
                  if (isRagu) {
                    btnClass = 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]';
                  } else if (isAnswered) {
                    btnClass = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                  }
                  if (isCurrent) {
                    btnClass = 'border-[#1D4ED8] bg-[#1D4ED8] text-white';
                  }

                  return (
                    <button
                      key={`nav-${q.id}`}
                      type="button"
                      data-testid={`tka-nav-item-${idx}`}
                      onClick={() => onJumpTryout(idx)}
                      className={`h-8 min-w-[34px] rounded-lg border px-2 text-xs font-bold tabular-nums ${transitionCls} ${btnClass}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scrollable Interaction Area */}
          <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3.5 sm:px-5 sm:py-5">
            {/* Stage 10B Slot: 3 Kartu Taktik + Pos Cadangan (Ekspedisi Solo) */}
            {stage10bRenderSlots?.tacticsSlot && (
              <div className="mb-3">{stage10bRenderSlots.tacticsSlot}</div>
            )}

            <TkaQuestionInputs
              question={activeQuestion}
              draft={activeDraft}
              disabled={state.isPaused || isLocked}
              showFeedback={isLocked}
              childTouchZone={childTouchZone}
              eliminatedOptions={eliminatedForCurrent}
              lockedSubItems={lockedSubItems}
              onChangeDraft={(nextDraft) =>
                onChangeDraft(activeQuestion.id, nextDraft)
              }
            />

            {/* Expedition Immediate Warm Feedback + KaTeX Pembahasan + Bot/Team Recap */}
            {!isTryout && isLocked && activeEval && (
              <div
                data-testid="tka-expedition-feedback"
                className={`mt-4 rounded-2xl border p-4 ${
                  activeEval.isPerfect
                    ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]'
                    : activeEval.isPartial
                      ? 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0C4A6E]'
                      : 'border-[#FECDD3] bg-[#FFF1F2] text-[#881337]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    {activeEval.isPerfect ? (
                      <CheckCircle2
                        className="h-5 w-5 text-[#059669]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Award className="h-5 w-5 text-[#0284C7]" aria-hidden="true" />
                    )}
                    <span>
                      {state.timedOut
                        ? 'Waktu Pos Habis — Mari Tinjau Pembahasannya'
                        : activeEval.isPerfect
                          ? 'Mantap! Jawaban Tepat Sempurna'
                          : activeEval.isPartial
                            ? `Sebagian Tepat (${Math.round(
                                activeEval.itemAccuracy * 100,
                              )}%)`
                            : 'Belum Tepat — Pelajari Langkahnya'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
                    <span>+{activeEval.basePoints} poin</span>
                    {activeEval.comboBonus > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[#B45309]">
                        <Flame
                          className="h-3.5 w-3.5 fill-current"
                          aria-hidden="true"
                        />
                        Combo Fokus +{activeEval.comboBonus}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bot Rival Comparison Note */}
                {playMode === 'vs_bot' && state.botState && botEvalForCurrent && (
                  <div className="mt-2 flex items-center gap-2 rounded-lg bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#1E293B]">
                    <Bot className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                    <span>
                      {state.botState.botName}:{' '}
                      {botEvalForCurrent.isCorrect
                        ? `Tepat (+${botEvalForCurrent.points} poin)`
                        : 'Kurang tepat (+0 poin)'}
                    </span>
                  </div>
                )}

                {activeQuestion.pembahasan && (
                  <div className="mt-2.5 border-t border-black/10 pt-2.5 text-sm leading-relaxed text-[#0F172A]">
                    <div className="text-xs font-bold text-[#334155]">
                      Pembahasan:
                    </div>
                    <div className="mt-1 break-words">
                      <MathTextRenderer text={activeQuestion.pembahasan} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* =============================================================== */}
          {/* FIXED BOTTOM ACTION BAR (Mobile >=56px, Desktop >=64px, Child >=76px) */}
          {/* =============================================================== */}
          <div className="shrink-0 border-t border-[#E2E8F0] bg-white px-2.5 py-2 sm:px-5 sm:py-3">
            {!isTryout ? (
              <div className="flex items-center justify-between gap-3">
                <div className="hidden text-xs text-[#475569] sm:block">
                  <div>
                    {isLocked
                      ? 'Lanjut mendaki ke pos berikutnya.'
                      : draftComplete
                        ? 'Jawaban siap dikunci.'
                        : 'Lengkapi pilihanmu untuk mengunci jawaban.'}
                  </div>
                  <div className="mt-0.5 hidden text-[11px] text-[#64748B] lg:block">
                    Pintasan: 1–4 Pilih · Enter Kunci/Lanjut · C Coretan ·{' '}
                    {playMode === 'solo' ? 'R Cadangan · ' : ''}P Jeda · Esc Tutup
                  </div>
                </div>

                {!isLocked ? (
                  <button
                    type="button"
                    data-testid="tka-lock-answer-btn"
                    disabled={!draftComplete || state.isPaused}
                    onClick={onLockExpedition}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 font-bold text-white ${transitionCls} hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:text-[#64748B] sm:w-auto sm:min-w-[220px] ${
                      childTouchZone
                        ? 'min-h-[56px] text-sm sm:min-h-[68px] lg:min-h-[76px] lg:text-base'
                        : 'min-h-[56px] text-sm sm:text-base lg:min-h-[64px]'
                    }`}
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Kunci Jawaban</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="tka-next-post-btn"
                    onClick={onAdvanceExpedition}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-5 font-bold text-white ${transitionCls} hover:bg-[#047857] sm:w-auto sm:min-w-[240px] ${
                      childTouchZone
                        ? 'min-h-[56px] text-sm sm:min-h-[68px] lg:min-h-[76px] lg:text-base'
                        : 'min-h-[56px] text-sm sm:text-base lg:min-h-[64px]'
                    }`}
                  >
                    <span>
                      {isLastQuestion
                        ? 'Lihat Rapor Puncak TKA'
                        : 'Lanjut ke Pos Berikutnya'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              /* TRYOUT RESMI BOTTOM CONTROLS */
              <div>
                <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      data-testid="tka-tryout-prev"
                      aria-label="Soal sebelumnya"
                      disabled={state.currentIndex === 0 || state.isPaused}
                      onClick={() => onJumpTryout(state.currentIndex - 1)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 font-semibold text-[#1E293B] hover:bg-[#F1F5F9] disabled:opacity-40 whitespace-nowrap sm:px-3.5 ${
                        childTouchZone
                          ? 'min-h-[48px] text-xs sm:min-h-[64px] sm:text-sm lg:min-h-[76px]'
                          : 'min-h-[48px] text-xs sm:text-sm lg:min-h-[64px]'
                      }`}
                    >
                      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="hidden sm:inline">Sebelumnya</span>
                    </button>

                    <button
                      type="button"
                      data-testid="tka-tryout-ragu"
                      disabled={state.isPaused}
                      onClick={onToggleRagu}
                      aria-pressed={isCurrentRagu}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border-2 px-2.5 font-bold ${transitionCls} whitespace-nowrap sm:gap-1.5 sm:px-3.5 ${
                        childTouchZone
                          ? 'min-h-[48px] text-xs sm:min-h-[64px] sm:text-sm lg:min-h-[76px]'
                          : 'min-h-[48px] text-xs sm:text-sm lg:min-h-[64px]'
                      } ${
                        isCurrentRagu
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                          : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <Flag
                        className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                        aria-hidden="true"
                      />
                      <span>Ragu</span>
                      <span className="hidden sm:inline">-Ragu</span>
                    </button>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    {!isLastQuestion && (
                      <button
                        type="button"
                        data-testid="tka-tryout-next"
                        aria-label="Soal berikutnya"
                        disabled={state.isPaused}
                        onClick={() => onJumpTryout(state.currentIndex + 1)}
                        className={`inline-flex items-center justify-center gap-1 rounded-xl bg-[#1D4ED8] px-3 font-bold text-white hover:bg-[#1E40AF] whitespace-nowrap sm:gap-1.5 sm:px-4 ${
                          childTouchZone
                            ? 'min-h-[48px] text-xs sm:min-h-[64px] sm:text-sm lg:min-h-[76px]'
                            : 'min-h-[48px] text-xs sm:text-sm lg:min-h-[64px]'
                        }`}
                      >
                        <span>Lanjut</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                          aria-hidden="true"
                        />
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="tka-tryout-submit-btn"
                      disabled={state.isPaused}
                      onClick={handleRequestSubmitTryout}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 font-bold ${transitionCls} whitespace-nowrap sm:gap-1.5 sm:px-4 ${
                        childTouchZone
                          ? 'min-h-[48px] text-xs sm:min-h-[64px] sm:text-sm lg:min-h-[76px]'
                          : 'min-h-[48px] text-xs sm:text-sm lg:min-h-[64px]'
                      } ${
                        isLastQuestion
                          ? 'bg-[#059669] text-white hover:bg-[#047857]'
                          : 'border border-[#059669] bg-[#ECFDF5] text-[#065F46] hover:bg-[#D1FAE5]'
                      }`}
                    >
                      <Send
                        className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                        aria-hidden="true"
                      />
                      <span className="sm:hidden">Kumpul</span>
                      <span className="hidden sm:inline">Selesai &amp; Kumpulkan</span>
                    </button>
                  </div>
                </div>
                <div className="mt-1 hidden text-[11px] text-[#64748B] lg:block">
                  Pintasan: 1–4 Pilih · Enter Lanjut · C Coretan · R Ragu-Ragu · P
                  Jeda · Esc Tutup
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Stage 10B Mobile / Tablet Scratchpad Overlay Drawer */}
      {mobileScratchpadDrawer}

      {/* =================================================================== */}
      {/* MOBILE / TABLET TRYOUT NAVIGATOR DRAWER                             */}
      {/* =================================================================== */}
      {isTryout && mobileNavOpen && (
        <div
          data-testid="tka-mobile-nav-drawer"
          className="absolute inset-0 z-20 flex items-end justify-center bg-black/40 p-3 sm:items-center lg:hidden"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Navigator Soal Tryout
              </h3>
              <button
                type="button"
                aria-label="Tutup navigator soal"
                onClick={() => setMobileNavOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
              <span className="text-[#047857]">Sudah: {tryoutCounts.answeredCount}</span>
              <span className="text-[#B45309]">Ragu-Ragu: {tryoutCounts.raguCount}</span>
              <span className="text-[#64748B]">Belum: {tryoutCounts.unansweredCount}</span>
            </div>

            <div className="mt-3 grid grid-cols-5 gap-2">
              {state.questions.map((q, idx) => {
                const isCurrent = idx === state.currentIndex;
                const isAnswered = isDraftComplete(q, state.drafts[q.id]);
                const isRagu = state.raguIds.includes(q.id);

                let btnClass = 'border-[#CBD5E1] bg-white text-[#475569]';
                if (isRagu) {
                  btnClass = 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]';
                } else if (isAnswered) {
                  btnClass = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                }
                if (isCurrent) {
                  btnClass = 'border-[#1D4ED8] bg-[#1D4ED8] text-white';
                }

                return (
                  <button
                    key={`mnav-${q.id}`}
                    type="button"
                    onClick={() => {
                      onJumpTryout(idx);
                      setMobileNavOpen(false);
                    }}
                    className={`min-h-[44px] rounded-lg border text-sm font-bold tabular-nums ${btnClass}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TRYOUT SUBMIT CONFIRMATION MODAL (UNANSWERED / RAGU-RAGU)           */}
      {/* =================================================================== */}
      {isTryout && confirmSubmitOpen && (
        <div
          data-testid="tka-submit-confirm-modal"
          role="dialog"
          aria-modal="true"
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Kumpulkan Jawaban Tryout Sekarang?
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                  Masih ada catatan sebelum ujian selesai:
                </p>
                <ul className="mt-2 space-y-1 text-sm font-semibold text-[#0F172A]">
                  {tryoutCounts.unansweredCount > 0 && (
                    <li>
                      • {tryoutCounts.unansweredCount} soal belum dijawab lengkap
                    </li>
                  )}
                  {tryoutCounts.raguCount > 0 && (
                    <li>
                      • {tryoutCounts.raguCount} soal masih ditandai Ragu-Ragu
                    </li>
                  )}
                </ul>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                data-testid="tka-confirm-cancel-btn"
                onClick={() => setConfirmSubmitOpen(false)}
                className="min-h-[46px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                data-testid="tka-confirm-submit-btn"
                onClick={() => {
                  setConfirmSubmitOpen(false);
                  onSubmitTryout();
                }}
                className="min-h-[46px] rounded-xl bg-[#059669] px-5 text-sm font-bold text-white hover:bg-[#047857]"
              >
                Ya, Kumpulkan Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* PAUSE OVERLAY (FREEZES TIMER & HIDES QUESTION SAFELY)               */}
      {/* =================================================================== */}
      {state.isPaused && (
        <div
          data-testid="tka-pause-overlay"
          role="dialog"
          aria-modal="true"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#0F172A]/85 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D4ED8]">
              <Pause className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="font-display mt-3 text-xl font-bold text-[#0F172A]">
              Sesi Dijeda
            </h3>
            <p className="mt-1.5 text-sm text-[#475569]">
              Waktu berhenti sementara. Seluruh jawaban sementara dan tanda
              Ragu-Ragu tersimpan aman.
            </p>
            <button
              type="button"
              data-testid="tka-resume-btn"
              onClick={onTogglePause}
              className="mt-5 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-sm font-bold text-white hover:bg-[#1E40AF]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Lanjutkan Sesi</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
