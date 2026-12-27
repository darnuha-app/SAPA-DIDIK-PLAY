import React, {useEffect, useState} from 'react';
import {RotateCw, Maximize2} from 'lucide-react';
import {getGrandPrixAssetUrl} from './assetLoader';

interface OrientationGuardProps {
  readonly active: boolean;
  readonly onRequestLandscapeFullscreen: () => void;
}

/**
 * Non-blocking landscape recommendation overlay for narrow portrait phones during active racing.
 * Allows tapping "Putar & Layar Penuh" (with safe try/catch) or "Lanjut Mode Potret"
 * so iOS Safari and vertical classroom tablets are never hard-locked.
 */
export const OrientationGuard: React.FC<OrientationGuardProps> = ({
  active,
  onRequestLandscapeFullscreen,
}) => {
  const [isNarrowPortrait, setIsNarrowPortrait] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const evaluate = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const coarse =
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(pointer: coarse)').matches
          : false;
      const narrowPortrait = h > w && w < 640 && (coarse || w < 520);
      setIsNarrowPortrait(narrowPortrait);
      if (!narrowPortrait) {
        setDismissed(false);
      }
    };

    evaluate();
    window.addEventListener('resize', evaluate);
    window.addEventListener('orientationchange', evaluate);
    return () => {
      window.removeEventListener('resize', evaluate);
      window.removeEventListener('orientationchange', evaluate);
    };
  }, []);

  if (!active || !isNarrowPortrait || dismissed) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Saran orientasi layar mendatar"
      className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-slate-950/90 p-6 text-center text-white backdrop-blur-md"
    >
      <img
        src={getGrandPrixAssetUrl('logoGrandprix')}
        alt="Quiz Kart Grand Prix"
        referrerPolicy="no-referrer"
        className="h-16 w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
      />

      <div className="relative mt-4 flex items-center justify-center">
        <img
          src={getGrandPrixAssetUrl('kartFormulaHero')}
          alt="Kart Formula"
          referrerPolicy="no-referrer"
          className="h-28 w-28 object-contain drop-shadow-[0_12px_16px_rgba(15,23,42,0.6)]"
        />
        <span className="absolute -right-2 -bottom-1 inline-flex h-10 w-10 items-center justify-center rounded-full bg-sky-500 text-white shadow-lg">
          <RotateCw className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>

      <h2 className="mt-4 max-w-xs text-lg font-extrabold tracking-tight text-white">
        Putar Layar Mendatar (Landscape)
      </h2>
      <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-300">
        Lintasan balap 3 lajur dan kartu kuis terasa jauh lebih lega dan nyaman dimainkan saat HP diputar miring.
      </p>

      <div className="mt-5 flex w-full max-w-xs flex-col gap-2.5">
        <button
          type="button"
          onClick={onRequestLandscapeFullscreen}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-5 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#0284C7] transition-transform hover:bg-sky-400 active:translate-y-0.5 whitespace-nowrap"
        >
          <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Layar Penuh Mendatar</span>
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[44px] w-full rounded-2xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/20 whitespace-nowrap"
        >
          Tetap Lanjut Mode Potret
        </button>
      </div>
    </div>
  );
};
