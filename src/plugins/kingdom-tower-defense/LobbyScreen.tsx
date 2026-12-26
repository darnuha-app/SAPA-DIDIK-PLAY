import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Maximize2,
  Minimize2,
  Play,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {getKtdAssetUrl} from './assetLoader';
import {WAVE_DIFFICULTY_OPTIONS} from './constants';
import {MAP_ORDER, MAP_THEMES} from './maps';
import type {
  KtdAssetLoadProgress,
  MapId,
  WaveDifficultyId,
} from './types';
import type {QuestionPackRecord} from '../../sdk';

export interface LobbyScreenProps {
  readonly selectedMapId: MapId;
  readonly selectedDifficulty: WaveDifficultyId;
  readonly onSelectMap: (mapId: MapId) => void;
  readonly onSelectDifficulty: (difficulty: WaveDifficultyId) => void;
  readonly onStartGame: () => void;
  readonly loadProgress: KtdAssetLoadProgress;
  readonly activePack: QuestionPackRecord | null;
  readonly availablePacks?: readonly QuestionPackRecord[];
  readonly onSelectPack?: (packId: string) => void;
  readonly questionCount: number;
  readonly usingFallbackQuestions: boolean;
  readonly isMuted: boolean;
  readonly onToggleMute: () => void;
  readonly isFullscreen: boolean;
  readonly onToggleFullscreen: () => void;
  readonly compactLandscape?: boolean;
  readonly isMobilePortrait?: boolean;
  readonly onExitToHub?: () => void;
}

/**
 * Royal Fantasy lobby allowing selection of 3 arena maps, 5/8/10 wave durations,
 * and optional question pack switching. Adapts cleanly across mobile portrait,
 * compact mobile landscape (640x360 zero-scroll 2-column split), and 86-inch 4K IFPs.
 */
export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  selectedMapId,
  selectedDifficulty,
  onSelectMap,
  onSelectDifficulty,
  onStartGame,
  loadProgress,
  activePack,
  availablePacks,
  onSelectPack,
  questionCount,
  usingFallbackQuestions,
  isMuted,
  onToggleMute,
  isFullscreen,
  onToggleFullscreen,
  compactLandscape = false,
  isMobilePortrait = false,
  onExitToHub,
}) => {
  const compatiblePacks = (availablePacks ?? []).filter((pack) =>
    pack.supportedTypes.some(
      (type) => type === 'pilihan_ganda' || type === 'boolean',
    ),
  );

  const packSummary = usingFallbackQuestions
    ? `${questionCount} Soal Bawaan Siap`
    : `${activePack?.title ?? 'Paket Soal'} (${questionCount} soal)`;

  return (
    <div
      data-testid="ktd-lobby-screen"
      className={`absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-[#0F1B2D]/94 via-[#0F1B2D]/88 to-[#0B1422]/96 text-white backdrop-blur-sm select-none overflow-y-auto ${
        compactLandscape
          ? 'pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.875rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))]'
          : 'pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6 sm:py-4 lg:px-10 lg:py-6'
      }`}
    >
      {/* Top utility row */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {onExitToHub && (
            <button
              type="button"
              onClick={onExitToHub}
              style={{touchAction: 'manipulation'}}
              className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#16253D] px-3 text-xs font-bold text-slate-100 transition-colors hover:border-[#F59E0B]/60 hover:bg-[#1D314F] whitespace-nowrap shrink-0 ${
                compactLandscape ? 'min-h-[34px] py-1' : 'min-h-[40px] py-1.5'
              }`}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 text-[11px] text-slate-300 truncate sm:gap-2 sm:text-xs">
            <span className="hidden sm:inline">Strategi Menara Edukasi</span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="truncate">{packSummary}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
            title={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
            style={{touchAction: 'manipulation'}}
            className={`inline-flex items-center justify-center rounded-xl border border-slate-700 bg-[#16253D] text-slate-100 transition-colors hover:border-[#F59E0B]/60 hover:bg-[#1D314F] ${
              compactLandscape ? 'h-8 w-8' : 'h-10 w-10'
            }`}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-amber-300" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Masuk layar penuh'}
            title={isFullscreen ? 'Keluar layar penuh' : 'Masuk layar penuh'}
            style={{touchAction: 'manipulation'}}
            className={`inline-flex items-center justify-center rounded-xl border border-slate-700 bg-[#16253D] text-slate-100 transition-colors hover:border-[#F59E0B]/60 hover:bg-[#1D314F] ${
              compactLandscape ? 'h-8 w-8' : 'h-10 w-10'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Main horizontal split: kicks in immediately on compactLandscape (640x360+) AND md+ */}
      <div
        className={`mx-auto my-auto grid w-full max-w-5xl ${
          compactLandscape
            ? 'grid-cols-12 items-center gap-3.5 py-1'
            : 'grid-cols-1 gap-4 py-2 md:grid-cols-12 md:items-center md:gap-6'
        }`}
      >
        {/* Left column: Brand Emblem, Rules Summary, Pack Selector & Play CTA */}
        <div
          className={`flex flex-col ${
            compactLandscape
              ? 'col-span-5 items-start text-left'
              : 'items-center text-center md:col-span-5 md:items-start md:text-left'
          }`}
        >
          <img
            src={getKtdAssetUrl('logo')}
            alt="Benteng Penjaga!"
            referrerPolicy="no-referrer"
            className={`w-auto object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.55)] ${
              compactLandscape
                ? 'h-14 max-w-[185px]'
                : 'h-20 max-w-[260px] sm:h-24 lg:h-28'
            }`}
          />

          <p
            className={`max-w-md leading-snug text-slate-200 ${
              compactLandscape
                ? 'mt-1.5 text-[11px]'
                : 'mt-2 text-xs leading-relaxed sm:text-sm'
            }`}
          >
            Bangun menara di 9 pad batu, jawab kuis untuk mengisi Kristal Mana dan
            Hujan Meteor, lalu lindungi kastil hingga gelombang terakhir.
          </p>

          {/* Compact Resource & Rules Summary */}
          <div
            className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-300 tabular-nums ${
              compactLandscape
                ? 'mt-1.5 justify-start text-[11px]'
                : 'mt-3 justify-center gap-x-3 gap-y-1 text-xs md:justify-start'
            }`}
          >
            <span>
              Mana Awal: <strong className="text-sky-300">150</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              HP: <strong className="text-rose-300">20</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Kuis: <strong className="text-amber-300">+60 Mana</strong>
            </span>
          </div>

          {/* Optional Pack Switcher if host passed available packs */}
          {compatiblePacks.length > 0 && onSelectPack && (
            <div
              className={`w-full max-w-sm ${compactLandscape ? 'mt-2' : 'mt-3'}`}
            >
              <label
                htmlFor="ktd-pack-select"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                <span>Paket Soal Kuis</span>
              </label>
              <select
                id="ktd-pack-select"
                value={activePack?.id ?? ''}
                onChange={(e) => onSelectPack(e.target.value)}
                className={`w-full rounded-xl border border-slate-600 bg-[#16253D] px-3 text-xs font-semibold text-white focus:border-[#F59E0B] focus:outline-none ${
                  compactLandscape ? 'min-h-[34px] py-1' : 'min-h-[40px] py-1.5'
                }`}
              >
                {compatiblePacks.map((pack) => (
                  <option key={pack.id} value={pack.id}>
                    {pack.title} ({pack.subject})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Primary Play CTA + Loading Progress */}
          <div
            className={`w-full max-w-sm ${compactLandscape ? 'mt-2.5' : 'mt-4'}`}
          >
            <button
              type="button"
              data-testid="ktd-lobby-start-btn"
              onClick={onStartGame}
              disabled={!loadProgress.ready}
              style={{touchAction: 'manipulation'}}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 font-extrabold tracking-wide shadow-lg transition-all whitespace-nowrap ${
                compactLandscape
                  ? 'min-h-[40px] py-2 text-xs sm:text-sm'
                  : 'min-h-[48px] gap-2.5 px-6 py-3 text-sm sm:text-base'
              } ${
                loadProgress.ready
                  ? 'bg-[#F59E0B] text-[#0F1B2D] hover:bg-[#FBBF24] active:scale-[0.99]'
                  : 'cursor-wait bg-slate-700 text-slate-300'
              }`}
            >
              <Play
                className={
                  compactLandscape
                    ? 'h-4 w-4 fill-current shrink-0'
                    : 'h-5 w-5 fill-current shrink-0'
                }
                aria-hidden="true"
              />
              <span>
                {loadProgress.ready
                  ? 'Mulai Pertahanan'
                  : `Memuat Aset (${loadProgress.percent}%)`}
              </span>
            </button>

            {isMobilePortrait && (
              <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-amber-200/90">
                <Smartphone className="h-3.5 w-3.5 shrink-0 rotate-90" aria-hidden="true" />
                <span>Otomatis masuk mode layar penuh lanskap saat bertempur</span>
              </p>
            )}
          </div>
        </div>

        {/* Right column: 3 Arena Map Cards + 3 Wave Duration Buttons */}
        <div
          className={`flex flex-col ${
            compactLandscape
              ? 'col-span-7 gap-2'
              : 'gap-3 md:col-span-7'
          }`}
        >
          <div>
            <div
              className={`flex items-center justify-between text-xs font-bold text-slate-200 ${
                compactLandscape ? 'mb-1' : 'mb-1.5'
              }`}
            >
              <span>1. Pilih Peta Arena</span>
              <span className="font-normal text-slate-400">
                {MAP_THEMES[selectedMapId].name}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
              {MAP_ORDER.map((mapId) => {
                const theme = MAP_THEMES[mapId];
                const isSelected = selectedMapId === mapId;
                return (
                  <button
                    key={mapId}
                    type="button"
                    onClick={() => onSelectMap(mapId)}
                    aria-pressed={isSelected}
                    style={{touchAction: 'manipulation'}}
                    className={`group relative overflow-hidden rounded-xl border-2 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] ${
                      isSelected
                        ? 'border-[#F59E0B] bg-[#1A2D4A] shadow-[0_0_20px_rgba(245,158,11,0.28)]'
                        : 'border-slate-700/80 bg-[#132238] hover:border-slate-500'
                    }`}
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#0F1B2D]">
                      <img
                        src={getKtdAssetUrl(theme.assetKey)}
                        alt={theme.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F1B2D]/90 via-transparent to-transparent" />
                      {isSelected && (
                        <span className="absolute top-1 right-1 rounded-md bg-[#F59E0B] px-1.5 py-0.5 text-[9px] font-extrabold text-[#0F1B2D] sm:top-1.5 sm:right-1.5 sm:text-[10px]">
                          Dipilih
                        </span>
                      )}
                    </div>
                    <div
                      className={
                        compactLandscape
                          ? 'px-2 py-1'
                          : 'px-2 py-1.5 sm:px-2.5 sm:py-2'
                      }
                    >
                      <div
                        className={`truncate font-extrabold text-white ${
                          compactLandscape ? 'text-[11px]' : 'text-xs sm:text-sm'
                        }`}
                      >
                        {theme.name}
                      </div>
                      {!compactLandscape && (
                        <div className="hidden truncate text-[11px] text-slate-300 sm:block">
                          {theme.subtitle}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div
              className={`flex items-center justify-between text-xs font-bold text-slate-200 ${
                compactLandscape ? 'mb-1' : 'mb-1.5'
              }`}
            >
              <span>2. Pilih Durasi Gelombang</span>
              <span className="font-normal text-slate-400">
                {compactLandscape ? 'Standar: 8 Wave' : 'Default: Standar (8 Wave)'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
              {WAVE_DIFFICULTY_OPTIONS.map((option) => {
                const isSelected = selectedDifficulty === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onSelectDifficulty(option.id)}
                    aria-pressed={isSelected}
                    style={{touchAction: 'manipulation'}}
                    className={`flex flex-col justify-center rounded-xl border-2 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] ${
                      compactLandscape
                        ? 'min-h-[44px] px-2.5 py-1.5'
                        : 'min-h-[56px] px-3 py-2'
                    } ${
                      isSelected
                        ? 'border-[#F59E0B] bg-[#1F3454] text-white'
                        : 'border-slate-700/80 bg-[#132238] text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`font-extrabold whitespace-nowrap ${
                          compactLandscape ? 'text-[11px]' : 'text-xs sm:text-sm'
                        }`}
                      >
                        {option.label}
                      </span>
                      <span
                        className={`font-bold text-[#FCD34D] tabular-nums whitespace-nowrap ${
                          compactLandscape ? 'text-[11px]' : 'text-xs'
                        }`}
                      >
                        {option.totalWaves} Wave
                      </span>
                    </div>
                    {!compactLandscape && (
                      <div className="mt-0.5 hidden truncate text-[11px] text-slate-300 sm:block">
                        {option.description.split('·')[1]?.trim() ?? option.description}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Subtle footer tip (hidden on compactLandscape so entire lobby fits cleanly without vertical scroll) */}
      {!compactLandscape && (
        <div className="text-center text-[11px] text-slate-400">
          Ketuk pad batu kosong untuk membangun menara · Jawaban kuis salah tetap memberi +10 Mana hiburan tanpa mengurangi HP
        </div>
      )}
    </div>
  );
};

