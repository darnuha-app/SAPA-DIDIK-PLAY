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
  exitLabel = 'Selesai Mengajar & Keluar',
  companionSpeakerEnabled = false,
  onToggleCompanionSpeaker,
  children,
}) => {
  useViewportLock(true);
  const {isFullscreen, feedbackMessage, toggleFullscreen} = useFullscreen();

  return (
    <div
      data-testid="ifp-teaching-stage"
      data-child-zone={childTouchZone ? 'true' : 'false'}
      className="fixed inset-0 z-30 flex h-dvh w-screen flex-col overflow-hidden bg-[#F2F4F7] text-[#151B26] select-none"
    >
      {/* Executive Slim Top Stage Header — Positioned in Hard-Reach Zone to maximize central game canvas */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#D2DAE4] bg-white px-4 py-2.5 sm:px-5">
        {/* Official School & Teacher Identity + Active Stage Title */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F1B2D] font-display text-sm font-extrabold text-white sm:flex">
            {teacherProfile.schoolName === 'Layar Kelas Siap Dihubungkan' ||
            teacherProfile.schoolName === 'Belum Masuk Akun'
              ? 'LK'
              : teacherProfile.schoolName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#5F6A7B]">
              <span className="truncate">{teacherProfile.teacherName}</span>
              <span aria-hidden="true" className="shrink-0">
                ·
              </span>
              <span className="truncate">{teacherProfile.schoolName}</span>
              <span aria-hidden="true" className="hidden shrink-0 sm:inline">
                ·
              </span>
              <span className="hidden shrink-0 font-bold text-[#151B26] sm:inline">
                {teacherProfile.activeClassName}
              </span>
            </div>
            <div className="mt-0.5 flex min-w-0 items-baseline gap-2.5">
              <h1 className="font-display truncate text-base font-extrabold tracking-tight text-[#151B26] sm:text-lg md:text-xl">
                {stageTitle}
              </h1>
              {stageSubtitle && (
                <span className="hidden truncate text-xs font-semibold text-[#5F6A7B] 2xl:inline">
                  {stageSubtitle}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Ergonomic Stage Controls (All >= 48x48px, single-line, rapid-tap safe) */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Connectivity State (Icon + Text, never hue-only) */}
          <div
            className={`hidden items-center gap-1.5 pr-1 text-xs font-bold lg:flex ${
              isOnline ? 'text-[#0F766E]' : 'text-[#B45309]'
            }`}
          >
            {isOnline ? (
              <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="whitespace-nowrap">
              {isOnline ? 'Terhubung' : 'Tanpa Internet'}
            </span>
          </div>

          {/* Toggle Zona Jangkauan Bawah Fase A */}
          <button
            type="button"
            data-testid="toggle-child-zone"
            aria-pressed={childTouchZone}
            onClick={onToggleChildTouchZone}
            className={`sdp-pressable inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap shrink-0 sm:px-3.5 sm:text-sm ${
              childTouchZone
                ? 'border-[#1B4FD8] bg-[#1B4FD8] text-white hover:bg-[#163FB0]'
                : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:bg-[#E8EEF5]'
            }`}
          >
            <ArrowDownToLine className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">
              {childTouchZone ? 'Zona Anak Fase A: Aktif' : 'Zona Anak Fase A'}
            </span>
            <span className="md:hidden">Fase A</span>
          </button>

          {/* Optional Companion Speaker Mode Toggle (Zero-cost audio trigger to Teacher's HP) */}
          {onToggleCompanionSpeaker && (
            <button
              type="button"
              data-testid="toggle-companion-speaker"
              aria-pressed={companionSpeakerEnabled}
              onClick={onToggleCompanionSpeaker}
              className={`sdp-pressable inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap shrink-0 sm:px-3.5 sm:text-sm ${
                companionSpeakerEnabled
                  ? 'border-[#0F766E] bg-[#0F766E] text-white hover:bg-[#115E59]'
                  : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:bg-[#E8EEF5]'
              }`}
            >
              <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">
                {companionSpeakerEnabled
                  ? 'Speaker HP Guru: Aktif'
                  : 'Audio HP Guru'}
              </span>
            </button>
          )}

          {/* Fullscreen Control */}
          <button
            type="button"
            data-testid="toggle-fullscreen"
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Aktifkan layar penuh'}
            onClick={() => void toggleFullscreen()}
            className="sdp-pressable inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border border-[#D2DAE4] bg-white px-3 py-2 text-sm font-bold text-[#151B26] hover:bg-[#E8EEF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden 2xl:inline">
              {isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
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
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4 md:p-5">
        {children}
      </main>
    </div>
  );
};
