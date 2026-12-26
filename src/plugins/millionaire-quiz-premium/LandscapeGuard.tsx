import React from 'react';
import {ArrowLeft, Maximize2, Mountain, RotateCw} from 'lucide-react';
import {
  MILLIONAIRE_PRO_ASSETS,
  getAssetSrcWithFallback,
  type MillionaireProAssetKey,
} from './assets';

export interface MillionaireLandscapeGuardProps {
  readonly active: boolean;
  readonly isFullscreen: boolean;
  readonly orientationNote: string | null;
  readonly failedAssets: ReadonlySet<MillionaireProAssetKey>;
  readonly onAssetError: (key: MillionaireProAssetKey) => void;
  readonly onRequestLandscape: () => void;
  readonly onBackToLobby: () => void;
}

/**
 * Child-friendly portrait lock overlay for Puncak Juara Ilmu Pro active arena.
 * Pauses timers automatically until the player rotates their phone to landscape.
 */
export const MillionaireLandscapeGuard: React.FC<MillionaireLandscapeGuardProps> = ({
  active,
  isFullscreen,
  orientationNote,
  failedAssets,
  onAssetError,
  onRequestLandscape,
  onBackToLobby,
}) => {
  if (!active) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Putar HP ke posisi mendatar untuk bermain"
      data-testid="mp-landscape-guard"
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-slate-950/94 px-5 py-6 text-center text-white backdrop-blur-md select-none"
    >
      <div className="w-full max-w-sm rounded-3xl border-2 border-amber-300/60 bg-slate-900/95 p-6 shadow-2xl">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-amber-300/40 bg-slate-950/90 shadow-inner">
          <img
            src={getAssetSrcWithFallback('logoPro', failedAssets)}
            alt={MILLIONAIRE_PRO_ASSETS.logoPro.alt}
            referrerPolicy="no-referrer"
            onError={() => onAssetError('logoPro')}
            className="h-14 w-14 object-contain"
          />
        </div>

        <div className="mx-auto mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-200">
          <RotateCw
            className="h-3.5 w-3.5 animate-spin"
            style={{animationDuration: '3.6s'}}
            aria-hidden="true"
          />
          <span>Mode Ekspedisi Lanskap</span>
        </div>

        <h2 className="font-display text-xl font-black tracking-tight text-white">
          Putar HP ke Posisi Mendatar
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-200">
          Puncak Juara Ilmu Pro dimainkan mendatar agar jalur pendakian Gunung Mahameru
          dan soal tampil bersamaan tanpa terpotong. Timer otomatis dijeda sampai layar
          diputar.
        </p>

        <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-sky-400/25 bg-sky-950/50 px-3 py-2 text-xs font-semibold text-sky-100">
          <Mountain className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>Soal + Pendakian Mahameru tampil bersamaan di Lanskap</span>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="mp-landscape-request-btn"
            onClick={onRequestLandscape}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-4 py-2.5 font-display text-sm font-black text-slate-950 shadow-sm transition-colors hover:bg-amber-300 active:scale-[0.99]"
            style={{touchAction: 'manipulation'}}
          >
            <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isFullscreen ? 'Coba Kunci Lanskap' : 'Layar Penuh & Putar Lanskap'}
            </span>
          </button>

          <button
            type="button"
            data-testid="mp-landscape-back-lobby-btn"
            onClick={onBackToLobby}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-600 bg-slate-800/70 px-4 py-2 text-sm font-bold text-slate-100 transition-colors hover:bg-slate-800"
            style={{touchAction: 'manipulation'}}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kembali ke Lobi</span>
          </button>
        </div>

        {orientationNote && (
          <p
            data-testid="mp-landscape-note"
            className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100"
          >
            {orientationNote}
          </p>
        )}
      </div>
    </div>
  );
};
