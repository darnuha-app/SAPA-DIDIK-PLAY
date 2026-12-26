import React from 'react';
import {Home, RotateCcw, ShieldAlert, Star} from 'lucide-react';
import {getKtdAssetUrl} from './assetLoader';
import {computeKingdomDefenseScore, computeVictoryStars} from './engine';
import type {KingdomDefenseGameState} from './types';

export interface VictoryDefeatModalProps {
  readonly state: KingdomDefenseGameState;
  readonly compactLandscape?: boolean;
  readonly onPlayAgain: () => void;
  readonly onReturnLobby: () => void;
}

/**
 * End-of-match celebration / reflection modal showcasing `badge-victory.webp` exclusively
 * on the Victory podium, paired with clear numeric stats and instant replay without reload.
 * Switches to a crisp 2-column horizontal podium on compact mobile landscape (640x360+) so
 * all badges, stars, stats, and replay buttons remain 100% visible without clipping.
 */
export const VictoryDefeatModal: React.FC<VictoryDefeatModalProps> = ({
  state,
  compactLandscape = false,
  onPlayAgain,
  onReturnLobby,
}) => {
  if (state.phase !== 'victory' && state.phase !== 'defeat') return null;

  const isVictory = state.phase === 'victory';
  const stars = computeVictoryStars(state);
  const score = computeKingdomDefenseScore(state);
  const totalQuiz = state.quizCorrectCount + state.quizWrongCount;

  const heading = isVictory
    ? 'Benteng Berhasil Dijaga!'
    : 'Benteng Membutuhkan Strategi Baru';
  const subtitle = isVictory
    ? `Seluruh ${state.totalWaves} gelombang berhasil dipukul mundur dengan gemilang.`
    : `Bertahan hingga Wave ${state.currentWave}/${state.totalWaves}. Kombinasikan Menara Es dan kuis Mana untuk menaklukkan gelombang berikutnya!`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Kemenangan Benteng Penjaga' : 'Pertahanan Runtuh'}
      data-testid="ktd-victory-defeat-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F1B2D]/85 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] backdrop-blur-md select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {compactLandscape ? (
        <div
          data-testid="ktd-victory-compact-landscape"
          className="grid max-h-[94dvh] w-full max-w-2xl grid-cols-12 items-center gap-4 overflow-y-auto rounded-2xl border-2 border-[#F59E0B]/65 bg-[#132238] p-4 text-white shadow-2xl"
        >
          {/* Left Column: Crest + Stars + Title */}
          <div className="col-span-5 flex flex-col items-center text-center">
            {isVictory ? (
              <img
                src={getKtdAssetUrl('badgeVictory')}
                alt="Lencana Kemenangan Benteng Penjaga"
                referrerPolicy="no-referrer"
                className="h-20 w-20 object-contain drop-shadow-[0_8px_20px_rgba(245,158,11,0.45)]"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/15">
                <ShieldAlert className="h-9 w-9 text-rose-300" aria-hidden="true" />
              </div>
            )}

            {isVictory && (
              <div
                className="mt-1.5 flex items-center gap-1"
                aria-label={`${stars} dari 3 bintang`}
              >
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    className={`h-5 w-5 ${
                      idx <= stars
                        ? 'fill-[#FACC15] text-[#FACC15]'
                        : 'text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
            )}

            <h2 className="mt-1.5 text-balance text-base font-extrabold tracking-tight text-white">
              {heading}
            </h2>
          </div>

          {/* Right Column: Reflection + 4 Stats + Actions */}
          <div className="col-span-7 flex flex-col gap-3 text-left">
            <p className="text-xs leading-snug text-slate-300">{subtitle}</p>

            <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-700/80 bg-[#0F1B2D] p-2.5 text-center tabular-nums">
              <div>
                <div className="text-[10px] font-semibold text-slate-400">Skor</div>
                <div className="mt-0.5 text-sm font-extrabold text-[#FCD34D]">
                  {score}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-400">HP Sisa</div>
                <div className="mt-0.5 text-sm font-extrabold text-emerald-300">
                  {state.hp}/{state.maxHp}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-400">Musuh</div>
                <div className="mt-0.5 text-sm font-extrabold text-sky-300">
                  {state.enemiesDefeated}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-400">Kuis</div>
                <div className="mt-0.5 text-sm font-extrabold text-white">
                  {state.quizCorrectCount}/{totalQuiz}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onPlayAgain}
                style={{touchAction: 'manipulation'}}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] px-3 py-2 text-xs font-extrabold text-[#0F1B2D] transition-colors hover:bg-[#FBBF24] whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Main Lagi</span>
              </button>

              <button
                type="button"
                onClick={onReturnLobby}
                style={{touchAction: 'manipulation'}}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-600 bg-[#16253D] px-3 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-[#F59E0B]/60 hover:bg-[#1E3354] whitespace-nowrap"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Pilih Peta</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-[#F59E0B]/65 bg-[#132238] p-5 text-center text-white shadow-2xl sm:p-6">
          {/* Hero Crest: badge-victory.webp ONLY on Victory screen */}
          <div className="mx-auto flex flex-col items-center">
            {isVictory ? (
              <img
                src={getKtdAssetUrl('badgeVictory')}
                alt="Lencana Kemenangan Benteng Penjaga"
                referrerPolicy="no-referrer"
                className="h-24 w-24 object-contain drop-shadow-[0_8px_24px_rgba(245,158,11,0.45)] sm:h-28 sm:w-28"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/15">
                <ShieldAlert className="h-11 w-11 text-rose-300" aria-hidden="true" />
              </div>
            )}

            {isVictory && (
              <div className="mt-2 flex items-center gap-1.5" aria-label={`${stars} dari 3 bintang`}>
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    className={`h-6 w-6 ${
                      idx <= stars
                        ? 'fill-[#FACC15] text-[#FACC15]'
                        : 'text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
            )}

            <h2 className="mt-2 text-balance text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {heading}
            </h2>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">{subtitle}</p>
          </div>

          {/* Clean Tabular Match Summary */}
          <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl border border-slate-700/80 bg-[#0F1B2D] p-3 text-center tabular-nums">
            <div>
              <div className="text-[10px] font-semibold text-slate-400">Skor</div>
              <div className="mt-0.5 text-sm font-extrabold text-[#FCD34D] sm:text-base">
                {score}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-400">HP Sisa</div>
              <div className="mt-0.5 text-sm font-extrabold text-emerald-300 sm:text-base">
                {state.hp}/{state.maxHp}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-400">Musuh</div>
              <div className="mt-0.5 text-sm font-extrabold text-sky-300 sm:text-base">
                {state.enemiesDefeated}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-400">Kuis Benar</div>
              <div className="mt-0.5 text-sm font-extrabold text-white sm:text-base">
                {state.quizCorrectCount}/{totalQuiz}
              </div>
            </div>
          </div>

          {/* Primary Replay & Secondary Lobby Actions */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onPlayAgain}
              style={{touchAction: 'manipulation'}}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-extrabold text-[#0F1B2D] transition-colors hover:bg-[#FBBF24] whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Main Lagi</span>
            </button>

            <button
              type="button"
              onClick={onReturnLobby}
              style={{touchAction: 'manipulation'}}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-600 bg-[#16253D] px-4 py-2.5 text-sm font-bold text-slate-100 transition-colors hover:border-[#F59E0B]/60 hover:bg-[#1E3354] whitespace-nowrap"
            >
              <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Pilih Peta</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

