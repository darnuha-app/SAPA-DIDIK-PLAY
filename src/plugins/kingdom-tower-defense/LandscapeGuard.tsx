import React from 'react';
import {Maximize2, RotateCw, Shield} from 'lucide-react';
import {getKtdAssetUrl} from './assetLoader';

export interface LandscapeGuardProps {
  readonly isPortrait: boolean;
  readonly isFullscreen: boolean;
  readonly fullscreenNote: string | null;
  readonly onRequestFullscreen: () => void;
  readonly onReturnLobby?: () => void;
  readonly onExit?: () => void;
}

/**
 * Child-friendly portrait lock screen instructing players to rotate their phone/tablet
 * to Landscape 16:9 during active battle, paired with an iOS-Safari-safe Fullscreen + Orientation helper.
 */
export const LandscapeGuard: React.FC<LandscapeGuardProps> = ({
  isPortrait,
  isFullscreen,
  fullscreenNote,
  onRequestFullscreen,
  onReturnLobby,
  onExit,
}) => {
  if (!isPortrait) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Putar layar ke posisi mendatar"
      data-testid="ktd-landscape-guard"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F1B2D]/96 py-8 pr-[max(1.5rem,env(safe-area-inset-right))] pl-[max(1.5rem,env(safe-area-inset-left))] text-center text-white backdrop-blur-md select-none"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#F59E0B]/35 bg-[#16253D] p-6 shadow-2xl">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#F59E0B]/40 bg-[#0F1B2D]">
          <img
            src={getKtdAssetUrl('icon')}
            alt="Benteng Penjaga"
            referrerPolicy="no-referrer"
            className="h-14 w-14 object-contain"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <Shield className="hidden h-9 w-9 text-[#F59E0B]" aria-hidden="true" />
        </div>

        <div className="mx-auto mb-3 inline-flex items-center gap-2 text-xs font-semibold text-[#FCD34D]">
          <RotateCw className="h-4 w-4 animate-spin" style={{animationDuration: '3.5s'}} aria-hidden="true" />
          <span>Mode Layar Mendatar (16:9)</span>
        </div>

        <h2 className="text-balance text-xl font-extrabold tracking-tight text-white">
          Putar Layar ke Posisi Tidur
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          Benteng Penjaga dimainkan dalam tampilan lanskap agar seluruh jalur musuh dan
          9 menara terlihat jelas. Permainan otomatis dijeda sampai layar diputar.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="ktd-guard-rotate-btn"
            onClick={onRequestFullscreen}
            style={{touchAction: 'manipulation'}}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#0F1B2D] transition-colors hover:bg-[#FBBF24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] whitespace-nowrap"
          >
            <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isFullscreen ? 'Coba Putar Otomatis' : 'Putar & Layar Penuh'}</span>
          </button>

          {onReturnLobby && (
            <button
              type="button"
              data-testid="ktd-guard-lobby-btn"
              onClick={onReturnLobby}
              style={{touchAction: 'manipulation'}}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-600 bg-[#0F1B2D]/70 px-4 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              Kembali ke Lobi Peta
            </button>
          )}

          {onExit && (
            <button
              type="button"
              onClick={onExit}
              style={{touchAction: 'manipulation'}}
              className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-700 bg-transparent px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              Kembali ke Menu Game
            </button>
          )}
        </div>

        {fullscreenNote && (
          <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200/95">
            {fullscreenNote}
          </p>
        )}
      </div>
    </div>
  );
};
