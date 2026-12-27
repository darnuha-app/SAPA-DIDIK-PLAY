import React from 'react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import {NITRO_THRESHOLDS_MS} from './constants';
import {getActingRacer} from './engine';
import type {GrandPrixQuestion, GrandPrixRaceState, TeamColorId} from './types';

interface FloatingQuizPanelProps {
  readonly state: GrandPrixRaceState;
  readonly question: GrandPrixQuestion | null;
  readonly isOnline: boolean;
  readonly muted: boolean;
  readonly childTouchZone: boolean;
  readonly botStatusText: string | null;
  readonly companionSpeakerActive?: boolean;
  readonly onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  readonly onSelectAnswer: (value: string) => void;
}

const TEAM_ACCENT_BADGE: Record<TeamColorId, string> = {
  crimson: 'bg-red-600 text-white',
  azure: 'bg-blue-600 text-white',
  amber: 'bg-amber-500 text-slate-950',
  emerald: 'bg-emerald-600 text-white',
};

const OPTION_LETTER_STYLES = [
  'bg-sky-600 text-white',
  'bg-amber-500 text-slate-950',
  'bg-emerald-600 text-white',
  'bg-rose-600 text-white',
  'bg-indigo-600 text-white',
  'bg-teal-600 text-white',
] as const;

export const FloatingQuizPanel: React.FC<FloatingQuizPanelProps> = ({
  state,
  question,
  isOnline,
  muted,
  childTouchZone,
  botStatusText,
  companionSpeakerActive,
  onCompanionAudioDispatch,
  onSelectAnswer,
}) => {
  if (state.phase === 'waiting_opponent') {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center px-3 sm:top-20">
        <div className="pointer-events-auto flex max-w-md flex-col items-center rounded-3xl border-2 border-white/80 bg-white/95 px-6 py-4 text-center text-slate-900 shadow-2xl backdrop-blur-md">
          <p className="text-sm font-extrabold text-sky-700">
            Jawaban Terkunci!
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Menunggu lawan menyelesaikan sektor ini untuk melaju Sprint Nitro bersama...
          </p>
        </div>
      </div>
    );
  }

  if (state.phase !== 'question' || !question) {
    return null;
  }

  const acting = getActingRacer(state);
  const thresholds = NITRO_THRESHOLDS_MS[state.config.tempo];
  const remainingMs = Math.max(0, state.sectorTimeLimitMs - state.sectorElapsedMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressPct = Math.max(
    0,
    Math.min(100, (remainingMs / Math.max(1, state.sectorTimeLimitMs)) * 100),
  );

  // Determine live Nitro window label (paired with explicit text, never hue-only)
  const isSuperWindow = state.sectorElapsedMs <= thresholds.superNitroMaxMs;
  const isTurboWindow =
    !isSuperWindow && state.sectorElapsedMs <= thresholds.turboMaxMs;

  const meterLabel = isSuperWindow
    ? 'Zona Super Nitro (+200m)'
    : isTurboWindow
      ? 'Zona Turbo (+150m)'
      : 'Zona Melaju (+110m)';
  const meterBarClass = isSuperWindow
    ? 'bg-cyan-500'
    : isTurboWindow
      ? 'bg-orange-500'
      : 'bg-emerald-500';
  const meterTextClass = isSuperWindow
    ? 'text-cyan-700'
    : isTurboWindow
      ? 'text-orange-700'
      : 'text-emerald-700';

  const hasVisual =
    question.visualType !== 'none' && question.visualContent.trim().length > 0;
  const isLongOptions = question.options.some((o) => o.label.length > 34);
  const gridColsClass =
    question.options.length === 2
      ? 'grid-cols-2'
      : isLongOptions
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-2';

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center px-2.5 sm:px-4 ${
        childTouchZone
          ? 'bottom-3 top-14 items-end sm:bottom-5'
          : 'top-14 bottom-3 items-center sm:top-16'
      }`}
    >
      <div
        data-testid="grandprix-quiz-panel"
        className="pointer-events-auto flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-white/90 bg-white/95 text-slate-900 shadow-[0_20px_50px_rgba(15,23,42,0.45)] backdrop-blur-md"
      >
        {/* Top Quiz Header + Live Nitro Speed Bar */}
        <div className="shrink-0 border-b border-slate-200 bg-slate-50/90 px-3.5 pt-2.5 pb-2 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${
                  TEAM_ACCENT_BADGE[acting.colorId]
                }`}
              >
                {state.config.playMode === 'local_teams'
                  ? `Giliran ${acting.name}`
                  : `Sektor ${state.currentSectorIndex + 1}/${state.totalSectors}`}
              </span>
              <span className={`truncate text-xs font-extrabold ${meterTextClass}`}>
                {meterLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-700 tabular-nums">
                {remainingSec} dtk
              </span>
              <AudioSpeakerButton
                questionId={question.id}
                audioType={question.audioType}
                audioContent={question.audioContent}
                enableTts={question.enableTts}
                textToSpeak={question.prompt}
                isOnline={isOnline}
                muted={muted}
                iconOnly
                compact={!childTouchZone}
                ifpSize={childTouchZone}
                companionModeActive={companionSpeakerActive}
                onCompanionDispatch={onCompanionAudioDispatch}
              />
            </div>
          </div>

          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all duration-100 ${meterBarClass}`}
              style={{width: `${progressPct}%`}}
            />
          </div>
        </div>

        {/* Scrollable Question Body + Options */}
        <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3 sm:px-5 sm:py-4">
          {hasVisual && (
            <div className="flex justify-center">
              <VisualMediaRenderer
                visualType={question.visualType}
                visualContent={question.visualContent}
                isOnline={isOnline}
                size={childTouchZone ? 'md' : 'sm'}
              />
            </div>
          )}

          <div className="text-center">
            <MathTextRenderer
              text={question.prompt}
              as="p"
              className={`font-extrabold leading-snug text-slate-900 [text-wrap:balance] ${
                childTouchZone
                  ? 'text-lg sm:text-xl'
                  : 'text-base sm:text-lg'
              }`}
            />
          </div>

          <div className={`grid gap-2 sm:gap-2.5 ${gridColsClass}`}>
            {question.options.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                disabled={state.answerLocked}
                data-testid={`grandprix-option-${idx}`}
                onClick={() => onSelectAnswer(opt.value)}
                className={`group flex w-full items-center gap-2.5 rounded-2xl border-2 border-slate-200 bg-white px-3 text-left shadow-[0_4px_0_#CBD5E1] transition-all hover:border-sky-500 hover:bg-sky-50 active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-60 ${
                  childTouchZone
                    ? 'min-h-[60px] py-3 sm:min-h-[68px]'
                    : 'min-h-[48px] py-2.5 sm:min-h-[54px]'
                }`}
              >
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-black shadow-sm sm:h-9 sm:w-9 ${
                    OPTION_LETTER_STYLES[idx % OPTION_LETTER_STYLES.length]
                  }`}
                >
                  {opt.letter}
                </span>
                <span className="min-w-0 flex-1 text-sm font-extrabold leading-snug text-slate-900 sm:text-base">
                  <MathTextRenderer text={opt.label} />
                </span>
              </button>
            ))}
          </div>

          {botStatusText && (
            <p className="text-center text-[11px] font-bold text-slate-500">
              {botStatusText}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
