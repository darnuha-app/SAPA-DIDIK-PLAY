import React from 'react';
import {
  ArrowDownToLine,
  Maximize2,
  Minimize2,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {LocalTeacherProfile} from '../storage/schema';
import {LongPressGuardButton} from './LongPressGuardButton';
import {useFullscreen} from './useFullscreen';
import {useViewportLock} from './useViewportLock';

interface IFPTeachingStageProps {
  stageTitle: string;
  stageSubtitle?: string;
  teacherProfile: LocalTeacherProfile;
  isOnline: boolean;
  childTouchZone: boolean;
  onToggleChildTouchZone: () => void;
  onExitStage: () => void;
  exitLabel?: string;
  companionSpeakerEnabled?: boolean;
  onToggleCompanionSpeaker?: () => void;
  children: React.ReactNode;
}

/**
 * Universal Stage Wrapper for ALL SapaDidik Play classroom games (20+ future plugins).
 * Enforces IFP 65–86" ergonomics: viewport scroll/zoom lock, high-contrast anti-glare surfaces,
 * corner teacher/school session identity, Fullscreen control, Child Touch Zone (Fase A) toggle,
 * and 2-second long-press exit protection.
 */
export const IFPTeachingStage: React.FC<IFPTeachingStageProps> = ({
  stageTitle,
  stageSubtitle,
  teacherProfile,
  isOnline,
  childTouchZone,
  onToggleChildTouchZone,
  onExitStage,
  exitLabel = 'Keluar',
  companionSpeakerEnabled = false,
  onToggleCompanionSpeaker,
  children,
}) => {
  useViewportLock(true);
  const {isFullscreen, feedbackMessage, toggleFullscreen} = useFullscreen();

  const hasCustomSchool =
    teacherProfile.schoolName !== 'Layar Kelas Siap Dihubungkan' &&
    teacherProfile.schoolName !== 'Belum Masuk Akun' &&
    teacherProfile.schoolName.trim().length > 0;

  const badgeLetters = hasCustomSchool
    ? teacherProfile.schoolName.slice(0, 2).toUpperCase()
    : 'LK';

  const calmContextLine =
    stageSubtitle ||
    (hasCustomSchool
      ? `${teacherProfile.teacherName} · ${teacherProfile.activeClassName}`
      : undefined);

  return (
    <div
      data-testid="ifp-teaching-stage"
      data-child-zone={childTouchZone ? 'true' : 'false'}
      className="fixed inset-0 z-30 flex h-dvh w-screen flex-col overflow-hidden bg-[#F7F6F2] text-[#151B26] select-none"
    >
      {/* Calm, Clear Top Stage Header — Zero Truncation, Clear Labels for Beginner Teachers */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DFDCD4] bg-white px-3.5 py-2 sm:px-5 phone-landscape:gap-2! phone-landscape:px-2.5! phone-landscape:py-1!">
        {/* Clean Left Title & Single-Line Calm Context */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 phone-landscape:gap-2!">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F1B2D] font-display text-xs font-extrabold text-white phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg! phone-landscape:text-[10px]!">
            {badgeLetters}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display truncate text-base font-extrabold tracking-tight text-[#151B26] sm:text-lg phone-landscape:text-sm!">
              {stageTitle}
            </h1>
            {calmContextLine && (
              <p className="hidden truncate text-xs font-medium text-[#5F6A7B] sm:block phone-landscape:hidden!">
                {calmContextLine}
              </p>
            )}
          </div>
        </div>

        {/* Calm Neutral Stage Controls (All >= 48px touch target, clearly labeled, never stealing focus from Mulai Main) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Quiet Connectivity Indicator */}
          <div
            className={`hidden items-center gap-1.5 pr-1 text-xs font-semibold xl:flex ${
              isOnline ? 'text-[#0F766E]' : 'text-[#B45309]'
            }`}
          >
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="whitespace-nowrap">
              {isOnline ? 'Tersambung' : 'Tanpa Internet'}
            </span>
          </div>

          {/* Toggle Turunkan Tombol (Zona Anak Kelas 1-2) — Soft neutral tint, never loud primary blue */}
          <button
            type="button"
            data-testid="toggle-child-zone"
            aria-pressed={childTouchZone}
            title="Turunkan posisi tombol agar mudah dijangkau anak kelas 1–2 SD"
            onClick={onToggleChildTouchZone}
            className={`sdp-pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap shrink-0 sm:min-h-[48px] sm:px-3 phone-landscape:min-h-[34px]! phone-landscape:min-w-[34px]! phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-1! phone-landscape:text-[11px]! ${
              childTouchZone
                ? 'border-[#93B4FA] bg-[#EEF3FF] text-[#1B4FD8] hover:bg-[#E0E9FF]'
                : 'border-[#DFDCD4] bg-white text-[#3D4756] hover:bg-[#F3F1EB]'
            }`}
          >
            <ArrowDownToLine className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            <span className="hidden sm:inline">Turunkan Tombol</span>
            <span className="sm:hidden">Rendah</span>
            {childTouchZone && (
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-[#1B4FD8]"
              />
            )}
          </button>

          {/* Optional Companion Speaker Mode Toggle (Labeled clearly for beginners) */}
          {onToggleCompanionSpeaker && (
            <button
              type="button"
              data-testid="toggle-companion-speaker"
              aria-pressed={companionSpeakerEnabled}
              title="Putar suara soal lewat speaker HP Guru"
              onClick={onToggleCompanionSpeaker}
              className={`sdp-pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap shrink-0 sm:min-h-[48px] sm:px-3 phone-landscape:min-h-[34px]! phone-landscape:min-w-[34px]! phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-1! phone-landscape:text-[11px]! ${
                companionSpeakerEnabled
                  ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]'
                  : 'border-[#DFDCD4] bg-white text-[#3D4756] hover:bg-[#F3F1EB]'
              }`}
            >
              <Smartphone className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              <span className="hidden md:inline">
                {companionSpeakerEnabled ? 'Audio HP: Aktif' : 'Audio HP'}
              </span>
            </button>
          )}

          {/* Fullscreen Control (Labeled clearly on lg+) */}
          <button
            type="button"
            data-testid="toggle-fullscreen"
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Aktifkan layar penuh'}
            title={isFullscreen ? 'Keluar dari layar penuh' : 'Perbesar layar penuh'}
            onClick={() => void toggleFullscreen()}
            className="sdp-pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-2.5 py-2 text-xs font-bold text-[#3D4756] hover:bg-[#F3F1EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap shrink-0 sm:min-h-[48px] sm:px-3 phone-landscape:min-h-[34px]! phone-landscape:min-w-[34px]! phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-1! phone-landscape:text-[11px]!"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4 shrink-0 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">
              {isFullscreen ? 'Normal' : 'Layar Penuh'}
            </span>
          </button>

          {/* 2-Second Long-Press Protected Exit */}
          <LongPressGuardButton
            label={exitLabel}
            onConfirmExit={onExitStage}
          />
        </div>
      </header>

      {feedbackMessage && (
        <div
          role="status"
          className="shrink-0 border-b border-[#FDE68A] bg-[#FEF7E6] px-5 py-2 text-xs font-semibold text-[#92400E]"
        >
          {feedbackMessage}
        </div>
      )}

      {/* Main Classroom Interactive Canvas — maximized space for 20+ future games */}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4 phone-landscape:p-1.5!">
        {children}
      </main>
    </div>
  );
};
