import React, {useState} from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Flag,
  HelpCircle,
  Layers,
  Lock,
  Shield,
  Star,
  X,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  stripLatexForSpeech,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import {
  formatAltitudeMdpl,
  getCurrentQuestion,
  getCurrentRung,
  getFiftyFiftyAvailability,
  getSecuredSafeHavenAltitude,
  type MillionaireGameState,
} from './engine';
import {MountainLadderSvg} from './MountainLadderSvg';

/** Reserved render slots for Tahap 6B V1.1 controls (Timer, Ask Class, Hint/Swap, Reduced Motion) */
export interface MillionaireArenaExtensionSlots {
  headerTimerSlot?: React.ReactNode;
  extraLifelinesSlot?: React.ReactNode;
  footerControlSlot?: React.ReactNode;
}

interface MillionaireArenaProps {
  gameState: MillionaireGameState;
  isOnline: boolean;
  childTouchZone: boolean;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  onSelectOption: (optionIndex: number) => void;
  onLockAnswer: () => void;
  onAdvanceNext: () => void;
  onUseFiftyFifty: () => void;
  onConfirmWalkAway: () => void;
  /** Clean extension slots reserved for Tahap 6B without modifying 6A structure */
  v11Slots?: MillionaireArenaExtensionSlots;
}

/**
 * Multi-Device Mountain Summit Quiz Arena (`100dvh`, `clamp()`, >= 7:1 Anti-Glare Contrast).
 * - Mobile (< 640px): Compact Pos/MDPL header badge + "Tangga" drawer + stacked >= 52px options.
 * - Laptop (1024-1440px): ~72% Question/2x2 Options + ~28% Mountain SVG Ladder & Lifelines rail.
 * - IFP (>= 1440px): Jumbo classroom typography + >= 76-96px lower-zone touch options.
 */
export const MillionaireArena: React.FC<MillionaireArenaProps> = ({
  gameState,
  isOnline,
  childTouchZone,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  onSelectOption,
  onLockAnswer,
  onAdvanceNext,
  onUseFiftyFifty,
  onConfirmWalkAway,
  v11Slots,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [walkAwayDialogOpen, setWalkAwayDialogOpen] = useState(false);

  const question = getCurrentQuestion(gameState);
  const rung = getCurrentRung(gameState);
  if (!question || !rung) return null;

  const isRevealing = gameState.phase === 'revealing';
  const isCorrectWait = gameState.phase === 'correct_wait';
  const isPlaying = gameState.phase === 'playing';
  const isLockedInteraction = !isPlaying;

  const fiftyFifty = getFiftyFiftyAvailability(gameState);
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

  return (
    <div
      data-testid="mq-arena"
      data-phase={gameState.phase}
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#091224] via-[#0F1E3A] to-[#162C52] text-white"
    >
      {/* Subtle Starfield + Distant Mountain Horizon (Zero Glare, Pure Vector) */}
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
      <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#23395D] bg-[#0B152A] px-3 py-2 sm:px-4 sm:py-2.5 min-[1440px]:px-6! min-[1440px]:py-3!">
        {/* Left: Current Pos + Elevation Readout */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div
            data-testid="mq-hud-pos"
            className="inline-flex items-center gap-2 rounded-xl border border-[#3B5B8C] bg-[#132342] px-2.5 py-1.5 sm:px-3.5"
          >
            {rung.isSummit ? (
              <Flag className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
            ) : rung.isSafeHaven ? (
              <Star
                className="h-4 w-4 shrink-0 fill-[#FBBF24] text-[#FBBF24]"
                aria-hidden="true"
              />
            ) : (
              <Shield className="h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
            )}
            <span className="text-xs font-extrabold tracking-tight text-white tabular-nums sm:text-sm min-[1440px]:text-base!">
              Pos {rung.level}/{totalRungs}
            </span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span className="font-mono text-xs font-extrabold text-[#FDE68A] tabular-nums sm:text-sm min-[1440px]:text-base!">
              {formatAltitudeMdpl(rung.altitude)}
            </span>
          </div>

          <span className="hidden text-xs font-bold text-[#93C5FD] tabular-nums md:inline min-[1440px]:text-sm!">
            Aman: {formatAltitudeMdpl(securedSafeHaven)}
          </span>
        </div>

        {/* Center Optional Slot for Tahap 6B Timer */}
        {v11Slots?.headerTimerSlot}

        {/* Right: Mobile/Tablet Ladder Drawer Button + Compact Lifelines/WalkAway on <lg */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Mobile / Tablet Ladder Drawer Toggle (< lg) */}
          <button
            type="button"
            data-testid="mq-open-ladder-drawer-btn"
            onClick={() => setDrawerOpen(true)}
            className="sdp-pressable inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 border-[#3B5B8C] bg-[#15284A] px-3 text-xs font-extrabold text-white hover:bg-[#1E3A66] whitespace-nowrap lg:hidden"
          >
            <Layers className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
            <span>Tangga</span>
          </button>

          {/* Lifeline 50:50 on Mobile/Tablet header (< lg); Desktop/IFP places it in right rail too */}
          <button
            type="button"
            data-testid="mq-lifeline-5050-mobile"
            disabled={!fiftyFifty.available}
            title={fiftyFifty.reason ?? 'Kompas 50:50 — Hapus 2 opsi salah'}
            onClick={onUseFiftyFifty}
            className={`sdp-pressable inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-extrabold whitespace-nowrap lg:hidden ${
              fiftyFifty.used
                ? 'cursor-not-allowed border-[#475569] bg-[#1E293B] text-[#94A3B8] line-through'
                : !fiftyFifty.available
                  ? 'cursor-not-allowed border-[#334155] bg-[#152238] text-[#94A3B8]'
                  : 'border-[#F59E0B] bg-[#2D220D] text-[#FEF3C7] hover:bg-[#3F2F12]'
            }`}
          >
            {fiftyFifty.used ? (
              <X className="h-3.5 w-3.5 text-[#F87171]" aria-hidden="true" />
            ) : (
              <Compass className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
            )}
            <span>50:50</span>
          </button>

          {/* Safe Walk Away Button (Always accessible when playing, locked during reveal) */}
          <button
            type="button"
            data-testid="mq-walkaway-btn"
            disabled={isLockedInteraction}
            onClick={() => setWalkAwayDialogOpen(true)}
            className="sdp-pressable inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 border-[#3B5B8C] bg-[#132342] px-2.5 text-xs font-extrabold text-[#E2E8F0] hover:border-[#60A5FA] hover:bg-[#1B325C] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap sm:px-3.5 min-[1440px]:min-h-[48px]! min-[1440px]:text-sm!"
          >
            <Shield className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
            <span className="hidden sm:inline">Berhenti &amp; Simpan Pos</span>
            <span className="sm:hidden">Berhenti</span>
          </button>
        </div>
      </div>

      {/* Main Split Stage: ~72% Question & Options (Left/Center) + ~28% Mountain Ladder & Lifelines (Right on lg+) */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:gap-4 min-[1440px]:gap-6! min-[1440px]:p-6!">
        {/* LEFT / CENTER STAGE (~72% on lg+) */}
        <div
          className={`flex min-h-0 flex-1 flex-col lg:w-[72%] ${
            childTouchZone ? 'justify-end' : 'justify-between'
          } gap-3 min-[1440px]:gap-4!`}
        >
          {/* Solid High-Contrast Question Card */}
          <section
            aria-label="Kartu Pertanyaan"
            data-testid="mq-question-card"
            className="flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-y-auto rounded-2xl border-2 border-[#3B5B8C] bg-[#0F1B33] p-4 shadow-lg sm:p-5 min-[1440px]:rounded-3xl! min-[1440px]:p-7!"
          >
            {/* Question Kicker + Audio Speaker Control pinned cleanly at top */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1E3356] pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#93C5FD] min-[1440px]:text-sm!">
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

            {/* Optional Visual + High-Contrast Question Stem centered vertically */}
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-1 sm:flex-row sm:items-center sm:gap-5">
              {question.visualType !== 'none' && question.visualContent && (
                <VisualMediaRenderer
                  visualType={question.visualType}
                  visualContent={question.visualContent}
                  isOnline={isOnline}
                  alt="Ilustrasi soal"
                  size="md"
                />
              )}

              <div
                className="min-w-0 flex-1 font-display leading-snug font-extrabold text-white"
                style={{
                  fontSize: 'clamp(16px, 2.3vw, 32px)',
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
                className="mt-3.5 rounded-xl border-2 border-[#10B981] bg-[#0A2922] px-4 py-2.5 text-[#D1FAE5]"
              >
                <div className="flex items-center gap-2 text-sm font-extrabold sm:text-base">
                  <Check className="h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" />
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

            {/* Dramatic Lock-In Suspense Strip (~1.2s) */}
            {isRevealing && (
              <div
                data-testid="mq-revealing-banner"
                role="status"
                className="mt-3.5 flex items-center gap-2.5 rounded-xl border-2 border-[#F59E0B] bg-[#2D220D] px-4 py-2.5 text-sm font-extrabold text-[#FEF3C7] sm:text-base"
              >
                <Lock className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                <span>
                  Jawaban {selectedOption?.letter ?? ''} terkunci... memeriksa
                  kebenaran!
                </span>
              </div>
            )}
          </section>

          {/* Answer Options Grid: Vertical stack on HP (<640px, >=52px), 2x2 on Tablet/Laptop/IFP (>=76-96px on IFP) */}
          <div
            data-testid="mq-options-grid"
            className={`grid shrink-0 gap-2.5 sm:gap-3 min-[1440px]:gap-4! ${
              isTwoOption
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {question.options.map((opt, idx) => {
              const isEliminated =
                gameState.eliminatedOptionIndices.includes(idx);
              const isSelected = gameState.selectedOptionIndex === idx;
              const isLockedChoice = gameState.lockedOptionIndex === idx;
              const isCorrectRevealed =
                gameState.revealedCorrectIndex === idx;

              // Non-color-only state badges (✓, ✕, ?, Lock)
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
                  <X className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                );
                stateTag = 'eliminated';
              } else if (isCorrectWait && isCorrectRevealed) {
                cardClass =
                  'border-[#10B981] bg-[#064E3B] text-white ring-2 ring-[#34D399]/60';
                badgeClass = 'bg-[#10B981] text-[#052E16]';
                statusSymbol = (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[#052E16]">
                    <Check className="h-4 w-4 stroke-[3]" aria-label="Jawaban Benar" />
                  </span>
                );
                stateTag = 'correct';
              } else if (isRevealing && isLockedChoice) {
                cardClass =
                  'border-[#F59E0B] bg-[#78350F] text-[#FFFBEB] ring-2 ring-[#FBBF24]';
                badgeClass = 'bg-[#F59E0B] text-[#0B1324]';
                statusSymbol = (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#F59E0B] px-2 py-0.5 text-xs font-extrabold text-[#0B1324]">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Terkunci</span>
                  </span>
                );
                stateTag = 'locked';
              } else if (isSelected) {
                cardClass =
                  'border-[#F59E0B] bg-[#452809] text-[#FEF3C7] ring-2 ring-[#F59E0B]/70';
                badgeClass = 'bg-[#F59E0B] text-[#0B1324]';
                statusSymbol = (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#F59E0B] px-2 py-0.5 text-xs font-extrabold text-[#0B1324]">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Terpilih</span>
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
                  className={`sdp-pressable flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] sm:min-h-[64px] sm:px-4 min-[1440px]:min-h-[84px]! min-[1440px]:px-5! ${cardClass}`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold sm:h-9 sm:w-9 sm:text-base min-[1440px]:h-11! min-[1440px]:w-11! min-[1440px]:text-lg! ${badgeClass}`}
                    >
                      {opt.letter}
                    </span>
                    <span
                      className="min-w-0 flex-1 font-bold leading-snug"
                      style={{
                        fontSize: 'clamp(14px, 1.6vw, 22px)',
                      }}
                    >
                      {isEliminated ? (
                        <span className="line-through opacity-60">
                          Dihilangkan (50:50)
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

          {/* Action Bar: Kunci Jawaban (Confirm Mode) OR Lanjut (Correct Wait) OR Quiet Helper */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5">
            {isCorrectWait ? (
              <button
                type="button"
                data-testid="mq-next-pos-btn"
                onClick={onAdvanceNext}
                className="sdp-pressable inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-6 font-display text-base font-extrabold text-[#052E16] shadow-md hover:bg-[#34D399] sm:ml-auto sm:w-auto sm:min-w-[240px] min-[1440px]:min-h-[64px]! min-[1440px]:text-xl!"
              >
                <span>Lanjut ke Pos {rung.level + 1}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : isPlaying &&
              gameState.config.confirmationMode === 'confirm' &&
              selectedOption ? (
              <button
                type="button"
                data-testid="mq-lock-answer-btn"
                onClick={onLockAnswer}
                className="sdp-pressable inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F59E0B] px-6 font-display text-base font-extrabold text-[#0B1324] shadow-md hover:bg-[#FBBF24] sm:ml-auto sm:w-auto sm:min-w-[260px] min-[1440px]:min-h-[64px]! min-[1440px]:text-xl!"
              >
                <Lock className="h-5 w-5" aria-hidden="true" />
                <span>Yakin? Kunci Jawaban ({selectedOption.letter})</span>
              </button>
            ) : (
              <p className="w-full text-center text-xs font-semibold text-[#94A3B8] sm:text-left min-[1440px]:text-sm!">
                {isRevealing
                  ? 'Mengunci jawaban — harap tunggu sebentar...'
                  : gameState.config.confirmationMode === 'confirm'
                    ? 'Ketuk pilihan jawaban, lalu ketuk "Kunci Jawaban" (atau ketuk ulang pilihan yang sama).'
                    : 'Mode Langsung aktif: ketuk pilihan untuk langsung mengunci jawaban.'}
              </p>
            )}

            {v11Slots?.footerControlSlot}
          </div>
        </div>

        {/* RIGHT RAIL (~28% on lg+): Lifelines + Mountain Ladder SVG */}
        <aside
          aria-label="Tangga Pendakian dan Bantuan"
          className="hidden min-h-0 flex-col gap-3 rounded-2xl border-2 border-[#2A3F66] bg-[#0B152A] p-3 lg:flex lg:w-[28%] lg:max-w-[360px] min-[1440px]:p-4!"
        >
          {/* Lifeline Card (50:50 Kompas 2 Jalur + Extension Slot for Tahap 6B) */}
          <div className="shrink-0">
            <p className="mb-1.5 text-[11px] font-extrabold tracking-wide text-[#93C5FD]">
              BANTUAN PENDAKI
            </p>
            <button
              type="button"
              data-testid="mq-lifeline-5050-btn"
              disabled={!fiftyFifty.available}
              onClick={onUseFiftyFifty}
              className={`sdp-pressable flex min-h-[50px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left transition-colors min-[1440px]:min-h-[58px]! ${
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
                    className={`block text-xs font-extrabold min-[1440px]:text-sm! ${
                      fiftyFifty.used ? 'line-through' : ''
                    }`}
                  >
                    50:50 Kompas 2 Jalur
                  </span>
                  <span className="block truncate text-[11px] font-semibold opacity-80">
                    {fiftyFifty.used
                      ? 'Terpakai (✕)'
                      : fiftyFifty.reason ?? 'Hapus 2 opsi salah'}
                  </span>
                </div>
              </div>
            </button>

            {v11Slots?.extraLifelinesSlot}
          </div>

          {/* Mountain SVG + Climbing Ladder */}
          <MountainLadderSvg
            ladder={gameState.ladder}
            currentStepIndex={gameState.currentStepIndex}
            reachedLevel={gameState.reachedLevel}
          />
        </aside>
      </div>

      {/* Mobile / Tablet Mountain Ladder Drawer (< lg) */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tangga Pendakian Gunung"
          data-testid="mq-ladder-drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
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
                onClick={() => setDrawerOpen(false)}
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
            if (e.target === e.currentTarget) setWalkAwayDialogOpen(false);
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
                onClick={() => setWalkAwayDialogOpen(false)}
                className="sdp-pressable flex min-h-[48px] flex-1 items-center justify-center rounded-xl border-2 border-[#3B5B8C] bg-[#15284A] px-4 text-sm font-bold text-white hover:bg-[#1E3A66]"
              >
                Lanjut Mendaki
              </button>
              <button
                type="button"
                data-testid="mq-confirm-walkaway-btn"
                onClick={() => {
                  setWalkAwayDialogOpen(false);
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
