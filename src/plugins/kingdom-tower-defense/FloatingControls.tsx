import React from 'react';
import {BookOpenCheck, Play} from 'lucide-react';
import {getKtdAssetUrl} from './assetLoader';
import {
  MAX_METEOR_CHARGE,
  QUIZ_REWARD_MANA_CORRECT,
  QUIZ_REWARD_METEOR_CORRECT,
} from './constants';
import {canCastMeteor, canOpenQuiz, canStartNextWave} from './engine';
import {
  formatKtdDisabledMeteorFeedback,
  formatKtdDisabledQuizFeedback,
  KtdTouchTipButton,
} from './TouchTooltip';
import type {KingdomDefenseGameState} from './types';

export interface FloatingControlsProps {
  readonly state: KingdomDefenseGameState;
  readonly actionLocked: boolean;
  readonly onOpenQuiz: () => void;
  readonly onCastMeteor: () => void;
  readonly onStartNextWave: () => void;
  readonly onTouchTip?: (message: string) => void;
}

/**
 * Compact floating action cluster anchored in the safe bottom-right pond zone,
 * leaving the entire bottom-center completely clear so pads #4 and #5 (y≈85–88%)
 * remain 100% accessible on mobile landscape (640x360) and IFPs.
 * Uses hybrid touch tooltips so tapping a disabled button (e.g. Meteor 100% with 0 enemies
 * or Quiz on cooldown) instantly explains WHY on touch screens.
 */
export const FloatingControls: React.FC<FloatingControlsProps> = ({
  state,
  actionLocked,
  onOpenQuiz,
  onCastMeteor,
  onStartNextWave,
  onTouchTip,
}) => {
  const quizReady = canOpenQuiz(state) && !actionLocked;
  const meteorReady = canCastMeteor(state) && !actionLocked;
  const waveReady = canStartNextWave(state) && !actionLocked;

  const cooldownDisplay = Math.ceil(state.quizCooldownSec);
  const meteorPct = Math.max(
    0,
    Math.min(100, Math.round((state.meteorCharge / MAX_METEOR_CHARGE) * 100)),
  );
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - meteorPct / 100);

  const quizDisabledReason = formatKtdDisabledQuizFeedback(state);
  const meteorDisabledReason = formatKtdDisabledMeteorFeedback(state);

  return (
    <div
      className="pointer-events-none absolute right-[max(0.625rem,env(safe-area-inset-right))] bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-10 flex flex-col items-end gap-2 sm:right-[max(1rem,env(safe-area-inset-right))] sm:bottom-[max(0.875rem,env(safe-area-inset-bottom))] select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Next Wave Launch Button (visible cleanly during prep between waves) */}
      {state.phase === 'prep' && (
        <KtdTouchTipButton
          testId="ktd-start-wave-btn"
          available={waveReady}
          disabledReason="Tunggu sejenak sebelum memulai gelombang berikutnya."
          longPressDescription={`Mulai Wave ${state.currentWave + 1} — Pasukan musuh segera memasuki arena dari kiri.`}
          title={`Mulai Wave ${state.currentWave + 1}`}
          onAction={onStartNextWave}
          onTouchTip={onTouchTip}
          className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-[#FDE047] bg-[#F59E0B] px-3.5 py-2 text-xs font-extrabold text-[#0F1B2D] shadow-xl transition-all hover:bg-[#FBBF24] active:scale-95 whitespace-nowrap sm:min-h-[48px] sm:px-4 sm:text-sm"
        >
          <Play className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
          <span>Mulai Wave {state.currentWave + 1}</span>
        </KtdTouchTipButton>
      )}

      {/* Horizontal Pair: Isi Mana (Kuis) + Hujan Meteor (Progress Ring) */}
      <div className="pointer-events-auto flex items-end gap-2">
        {/* Quiz Button */}
        <KtdTouchTipButton
          testId="ktd-quiz-btn"
          available={quizReady}
          disabledReason={quizDisabledReason}
          longPressDescription={`Isi Mana (Kuis) — Jawab soal untuk +${QUIZ_REWARD_MANA_CORRECT} Mana & +${QUIZ_REWARD_METEOR_CORRECT}% Meteor. Permainan otomatis jeda saat kuis.`}
          title={
            quizReady
              ? `Jawab kuis untuk +${QUIZ_REWARD_MANA_CORRECT} Mana & +${QUIZ_REWARD_METEOR_CORRECT}% Meteor`
              : quizDisabledReason
          }
          onAction={onOpenQuiz}
          onTouchTip={onTouchTip}
          className={`flex min-h-[48px] items-center gap-2 rounded-2xl border-2 px-3 py-2 text-left shadow-xl transition-all whitespace-nowrap sm:min-h-[54px] sm:px-3.5 ${
            quizReady
              ? 'border-sky-400/80 bg-[#0F1B2D]/92 text-white hover:border-[#F59E0B] hover:bg-[#16253D] active:scale-95'
              : 'cursor-not-allowed border-slate-700 bg-[#0F1B2D]/78 text-slate-400'
          }`}
        >
          <BookOpenCheck
            className={`h-5 w-5 shrink-0 ${
              quizReady ? 'text-sky-300' : 'text-slate-500'
            }`}
            aria-hidden="true"
          />
          <div className="leading-tight">
            <div className="text-xs font-extrabold sm:text-sm">
              {quizReady ? 'Isi Mana' : `Kuis ${cooldownDisplay}d`}
            </div>
            <div className="text-[10px] font-semibold text-sky-200/90 tabular-nums">
              {quizReady ? '+60 Mana · Kuis' : 'Menunggu jeda'}
            </div>
          </div>
        </KtdTouchTipButton>

        {/* Meteor Ultimate Button with SVG Circular Progress Ring */}
        <KtdTouchTipButton
          testId="ktd-meteor-btn"
          available={meteorReady}
          disabledReason={meteorDisabledReason}
          longPressDescription="Hujan Meteor Cahaya — Saat charge 100% dan ada musuh di arena, melibas seluruh musuh aktif sekaligus!"
          ariaLabel={
            meteorReady
              ? 'Aktifkan Hujan Meteor Cahaya'
              : `Hujan Meteor ${meteorPct}%`
          }
          title={meteorReady ? 'Aktifkan Hujan Meteor Cahaya!' : meteorDisabledReason}
          onAction={onCastMeteor}
          onTouchTip={onTouchTip}
          className={`relative flex h-14 w-14 items-center justify-center rounded-full border-2 bg-[#0F1B2D]/94 shadow-xl transition-all sm:h-16 sm:w-16 ${
            meteorReady
              ? 'border-[#FDE047] shadow-[0_0_24px_rgba(245,158,11,0.65)] hover:scale-105 active:scale-95'
              : 'cursor-not-allowed border-slate-700 opacity-85'
          }`}
        >
          <svg
            viewBox="0 0 56 56"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="28"
              cy="28"
              r={ringRadius}
              fill="none"
              stroke="rgba(148, 163, 184, 0.25)"
              strokeWidth="4"
            />
            <circle
              cx="28"
              cy="28"
              r={ringRadius}
              fill="none"
              stroke={meteorPct >= 100 ? '#FDE047' : '#F97316'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
            />
          </svg>

          <img
            src={getKtdAssetUrl('pwrMeteor')}
            alt="Hujan Meteor"
            referrerPolicy="no-referrer"
            className={`h-9 w-9 object-contain sm:h-10 sm:w-10 ${
              meteorReady ? 'brightness-110' : 'grayscale-[35%]'
            }`}
          />

          <span
            className={`absolute -bottom-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold leading-none tabular-nums ${
              meteorReady
                ? 'bg-[#F59E0B] text-[#0F1B2D]'
                : 'bg-[#16253D] text-amber-200 border border-slate-600'
            }`}
          >
            {meteorPct}%
          </span>
        </KtdTouchTipButton>
      </div>
    </div>
  );
};

