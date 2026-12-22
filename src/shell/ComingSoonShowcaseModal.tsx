import React, {useEffect} from 'react';
import {Clock, Sparkles, X} from 'lucide-react';
import {EDUCATION_LEVEL_LABELS} from '../core/config/tierLogic';
import {AnimatedGameSceneThumbnail} from './AnimatedGameSceneThumbnail';
import type {ShowcaseRoadmapGame} from './showcaseGamesCatalog';

interface ComingSoonShowcaseModalProps {
  game: ShowcaseRoadmapGame | null;
  onClose: () => void;
}

/**
 * Compact, accessible Info Modal shown when clicking any "Segera Hadir" roadmap card
 * in the Public Showcase or IFP Game Hub.
 */
export const ComingSoonShowcaseModal: React.FC<
  ComingSoonShowcaseModalProps
> = ({game, onClose}) => {
  useEffect(() => {
    if (!game) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game, onClose]);

  if (!game) return null;

  const levelsText = game.educationLevels
    .map((lvl) => EDUCATION_LEVEL_LABELS[lvl])
    .join(', ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="coming-soon-modal-title"
      data-testid="showcase-coming-soon-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/60 p-4"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white shadow-xl">
        {/* Enlarged 16:9 Animated Scene Preview */}
        <div className="relative aspect-video w-full border-b border-[#EFECE6] bg-[#F7F6F2]">
          <AnimatedGameSceneThumbnail gameId={game.gameId} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup informasi permainan"
            data-testid="coming-soon-modal-x"
            className="sdp-pressable absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFDCD4] bg-white/95 text-[#151B26] shadow-xs hover:bg-[#EFECE6]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {/* Status & Category Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center rounded-lg px-2.5 py-1 text-[11px] font-bold"
              style={{
                backgroundColor: game.badgeBgHex,
                color: game.badgeTextHex,
              }}
            >
              {game.categoryLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF7E6] px-2.5 py-1 text-[11px] font-bold text-[#B45309]">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Segera Hadir</span>
            </span>
            {!game.needsQuestionPack && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#ECFAF8] px-2.5 py-1 text-[11px] font-bold text-[#0F766E]">
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Tanpa Paket Soal</span>
              </span>
            )}
          </div>

          <h2
            id="coming-soon-modal-title"
            className="mt-3 font-display text-xl font-extrabold leading-tight text-[#151B26]"
          >
            {game.title}
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-[#3D4756]">
            {game.tagline}
          </p>

          <div className="mt-4 space-y-2 rounded-xl border border-[#EFECE6] bg-[#F9F8F5] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#5F6A7B]">
                Jenjang Cocok
              </span>
              <span className="font-bold text-[#151B26]">{levelsText}</span>
            </div>
            <div className="flex items-start justify-between gap-3 border-t border-[#EFECE6] pt-2">
              <span className="shrink-0 font-semibold text-[#5F6A7B]">
                Kebutuhan Materi
              </span>
              <span className="text-right font-semibold text-[#151B26]">
                {game.needsQuestionPack
                  ? game.questionFormatHint
                    ? `Membutuhkan paket soal (${game.questionFormatHint})`
                    : 'Membutuhkan paket soal dari Bank Soal'
                  : 'Tanpa paket soal — langsung siap dimainkan untuk hiburan & pemantik kelas'}
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="coming-soon-modal-close-btn"
            onClick={onClose}
            className="sdp-pressable mt-5 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#151B26] px-4 text-sm font-extrabold text-white hover:bg-[#1E293B]"
          >
            Mengerti / Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
