import React, {useEffect, useRef, useState} from 'react';
import {HelpCircle, Info, X} from 'lucide-react';
import {getGrandPrixAssetUrl} from './assetLoader';
import {
  GRAND_PRIX_QUICK_GUIDE_STEPS,
  GRAND_PRIX_TOOLTIPS,
  ITEM_EFFECT_CONFIG,
  OBSTACLE_EFFECT_CONFIG,
} from './constants';
import type {GrandPrixTooltipId} from './types';

interface GrandPrixTooltipTriggerProps {
  readonly tooltipId: GrandPrixTooltipId;
  readonly align?: 'left' | 'right' | 'center';
  readonly size?: 'sm' | 'md';
  readonly darkSurface?: boolean;
}

/**
 * Hybrid Hover + Touch Tooltip trigger.
 * - Desktop: hover or keyboard focus displays the concise tooltip card.
 * - Mobile/Tablet/IFP: tap toggles the tooltip open; tapping outside or pressing Escape closes it.
 */
export const GrandPrixTooltipTrigger: React.FC<GrandPrixTooltipTriggerProps> = ({
  tooltipId,
  align = 'center',
  size = 'sm',
  darkSurface = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const info = GRAND_PRIX_TOOLTIPS[tooltipId];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  const buttonSizeClass =
    size === 'md' ? 'h-8 w-8 rounded-full' : 'h-6 w-6 rounded-full';

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`Info: ${info.title}`}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${buttonSizeClass} ${
          darkSurface
            ? 'bg-white/15 text-white hover:bg-white/25'
            : 'bg-slate-200/80 text-slate-600 hover:bg-sky-100 hover:text-sky-700'
        }`}
      >
        <Info className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="tooltip"
          className={`absolute top-full z-50 mt-2 w-64 max-w-[82vw] rounded-2xl border border-slate-700 bg-slate-900/95 p-3 text-left text-white shadow-xl backdrop-blur-md ${alignClass}`}
        >
          <p className="text-xs font-extrabold tracking-tight text-sky-300">
            {info.title}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-100">
            {info.body}
          </p>
        </div>
      )}
    </div>
  );
};

interface QuickGuideModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * Child-friendly visual quick guide accessible from both Lobby Garasi and Race HUD.
 * Showcases the 3-step loop + real `.webp` item and obstacle legends.
 */
export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({
  open,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const itemEntries = Object.values(ITEM_EFFECT_CONFIG);
  const obstacleEntries = Object.values(OBSTACLE_EFFECT_CONFIG);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Cepat Grand Prix Sirkuit Pintar"
      className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92%] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-white/80 bg-white text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-sky-50 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 shrink-0 text-sky-600" aria-hidden="true" />
            <h2 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
              Cara Main Grand Prix Sirkuit Pintar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {GRAND_PRIX_QUICK_GUIDE_STEPS.map((step) => (
              <div
                key={step.badge}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <p className="text-xs font-extrabold text-sky-700">
                  {step.badge}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900">
                  {step.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {step.description}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <h3 className="text-xs font-extrabold text-emerald-900">
                Item Bonus di Lintasan (Ambil Saat Sprint)
              </h3>
              <ul className="mt-2.5 space-y-2">
                {itemEntries.map((item) => (
                  <li key={item.assetKey} className="flex items-center gap-2.5">
                    <img
                      src={getGrandPrixAssetUrl(item.assetKey)}
                      alt={item.label}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 shrink-0 object-contain drop-shadow-[0_3px_4px_rgba(15,23,42,0.28)]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        +{item.bonusMeters} m · +{item.bonusPoints} poin
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
              <h3 className="text-xs font-extrabold text-amber-900">
                Rintangan Lintasan (Hindari atau Tangkis Perisai)
              </h3>
              <ul className="mt-2.5 space-y-2">
                {obstacleEntries.map((obs) => (
                  <li key={obs.assetKey} className="flex items-center gap-2.5">
                    <img
                      src={getGrandPrixAssetUrl(obs.assetKey)}
                      alt={obs.label}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 shrink-0 object-contain drop-shadow-[0_3px_4px_rgba(15,23,42,0.28)]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900">
                        {obs.label}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {obs.losesHeart
                          ? 'Memperlambat & kurangi 1 hati (tetap lanjut)'
                          : 'Membuat ban sedikit goyang tanpa mengurangi hati'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Pintasan Keyboard Laptop: tombol angka 1–4 untuk menjawab, panah ← / → untuk berpindah lajur saat Sprint, dan tombol P untuk jeda (mode offline).
          </p>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-2xl bg-sky-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_0_#0369A1] transition-transform hover:bg-sky-500 active:translate-y-0.5 whitespace-nowrap"
          >
            Siap Melaju!
          </button>
        </div>
      </div>
    </div>
  );
};
