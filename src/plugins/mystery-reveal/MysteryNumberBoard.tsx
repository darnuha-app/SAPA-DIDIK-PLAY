import React from 'react';
import {CheckCircle2, Lock, Pause, Sparkles, Volume2, VolumeX} from 'lucide-react';
import {MathTextRenderer} from '../../sdk';
import type {MysteryGameState} from './engine';

export interface MysteryNumberBoardProps {
  state: MysteryGameState;
  sfxMuted: boolean;
  childTouchZone: boolean;
  reducedMotion: boolean;
  isTransitionLocked?: boolean;
  onSelectTile: (tileNumber: number) => void;
  onToggleSfxMute: () => void;
  onTogglePause: () => void;
  onToggleReducedMotion: () => void;
  onFinishEarly: () => void;
}

export const MysteryNumberBoard: React.FC<MysteryNumberBoardProps> = ({
  state,
  sfxMuted,
  childTouchZone,
  reducedMotion,
  isTransitionLocked = false,
  onSelectTile,
  onToggleSfxMute,
  onTogglePause,
  onToggleReducedMotion,
  onFinishEarly,
}) => {
  const isTeamDuel =
    state.config.gameMode === 'class_stage' &&
    state.config.classVariant === 'team_duel' &&
    state.teams.length >= 2;
  const activeTeam = isTeamDuel ? state.teams[state.activeTeamIndex] ?? null : null;
  const openedCount = state.boardTiles.filter((t) => t.opened).length;
  const totalCount = state.boardTiles.length;

  return (
    <div
      data-testid="mystery-number-board"
      className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden sm:gap-3"
    >
      {/* Compact Header HUD (ZERO duplicate Exit button — Host Shell owns Exit!) */}
      <header
        data-testid="mystery-board-hud"
        className="flex min-h-[44px] shrink-0 items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 shadow-2xs sm:min-h-[52px] sm:px-3.5"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-lg bg-[#132342] px-2.5 py-1 text-xs font-black tabular-nums text-white sm:text-sm">
            Papan {openedCount}/{totalCount}
          </span>
          {!isTeamDuel && (
            <span className="text-xs font-black tabular-nums text-[#1B4FD8] sm:text-sm">
              {state.totalScore} poin
            </span>
          )}
        </div>

        {isTeamDuel && (
          <div className="flex min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto sm:gap-1.5">
            {state.teams.map((team, idx) => {
              const isTurn = idx === state.activeTeamIndex;
              return (
                <div
                  key={team.id}
                  data-testid={`mystery-board-team-${team.id}`}
                  style={{
                    backgroundColor: isTurn ? team.accentHex : team.bgTintHex,
                    borderColor: isTurn ? '#132342' : team.borderHex,
                    color: isTurn ? '#FFFFFF' : team.textHex,
                  }}
                  className="flex shrink-0 items-center gap-1 rounded-lg border-2 px-2 py-0.5 text-[11px] font-black tabular-nums sm:px-2.5 sm:py-1 sm:text-xs"
                >
                  <span aria-hidden="true">{team.symbol}</span>
                  <span className="hidden sm:inline">{team.shortName}</span>
                  <span>{team.score}</span>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="mystery-board-sfx-btn"
            onClick={onToggleSfxMute}
            aria-label={sfxMuted ? 'Aktifkan efek suara' : 'Bisukan efek suara'}
            aria-pressed={sfxMuted}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#132342] hover:bg-slate-100 sm:h-10 sm:w-10 ${
              sfxMuted ? 'border-amber-400 bg-amber-50 text-amber-800' : ''
            }`}
          >
            {sfxMuted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            data-testid="mystery-board-pause-btn"
            onClick={onTogglePause}
            aria-label="Jeda permainan"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs font-extrabold text-[#132342] hover:bg-slate-100 sm:h-10 sm:px-3"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Jeda</span>
          </button>
        </div>
      </header>

      {/* Turn Prompt Strip */}
      <div
        style={
          activeTeam
            ? {
                backgroundColor: activeTeam.bgTintHex,
                borderColor: activeTeam.borderHex,
                color: activeTeam.textHex,
              }
            : undefined
        }
        className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold sm:px-4 sm:py-2.5 sm:text-sm ${
          activeTeam ? '' : 'border-[#1E3A5F] bg-[#132342] text-white'
        }`}
      >
        <span className="truncate">
          {activeTeam
            ? `${activeTeam.symbol} Giliran ${activeTeam.name} — Pilih 1 Nomor Kotak Misteri!`
            : 'Pilih 1 Nomor Kotak Misteri untuk dibuka bersama kelas!'}
        </span>
        <span className="hidden shrink-0 text-xs font-semibold opacity-85 lg:inline">
          Pintasan: 1–9 pilih nomor kotak · P jeda
        </span>
      </div>

      {/* Scrollable Numbered Tiles Grid (1..N) */}
      <section
        aria-label="Papan Kotak Nomor Misteri"
        className="min-h-0 flex-1 overflow-y-auto pr-0.5"
      >
        <div
          className={
            state.boardTiles.length <= 4
              ? 'grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4'
              : state.boardTiles.length <= 6
                ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3'
                : 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 sm:gap-3'
          }
        >
          {state.boardTiles.map((tile) => {
            const linkedQuestion = state.questions[tile.questionIndex];
            const tileHeight =
              state.boardTiles.length <= 4
                ? 'min-h-[116px] sm:min-h-[164px] lg:min-h-[148px]'
                : childTouchZone
                  ? 'min-h-[96px] sm:min-h-[118px]'
                  : 'min-h-[86px] sm:min-h-[112px] min-[1440px]:min-h-[132px]';

            if (tile.opened) {
              return (
                <div
                  key={tile.tileNumber}
                  data-testid={`mystery-board-tile-${tile.tileNumber}`}
                  data-opened="true"
                  className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#A7F3D0] bg-[#ECFDF5] p-3 text-center opacity-85 ${tileHeight}`}
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#047857]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Kotak #{tile.tileNumber}
                  </span>
                  {linkedQuestion && (
                    <span className="line-clamp-2 break-words text-xs font-extrabold text-[#064E3B] sm:text-sm">
                      <MathTextRenderer text={linkedQuestion.jawaban} />
                    </span>
                  )}
                </div>
              );
            }

            return (
              <button
                key={tile.tileNumber}
                type="button"
                data-testid={`mystery-board-tile-${tile.tileNumber}`}
                data-opened="false"
                disabled={isTransitionLocked}
                onClick={() => onSelectTile(tile.tileNumber)}
                className={`group flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-[#1E3A5F] bg-[#132342] p-3 text-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] disabled:cursor-wait disabled:opacity-80 ${tileHeight} ${
                  reducedMotion
                    ? 'hover:bg-[#1E3A5F]'
                    : 'transition-transform duration-150 hover:-translate-y-0.5 hover:border-amber-300 hover:bg-[#1B335C] active:scale-[0.98]'
                }`}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/40 bg-[#1E3A5F] text-amber-300 sm:h-11 sm:w-11">
                  <Lock className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </span>
                <span className="text-xl font-black tabular-nums tracking-tight text-white sm:text-2xl min-[1440px]:text-3xl">
                  #{tile.tileNumber}
                </span>
                <span className="text-[10px] font-bold tracking-wider text-amber-200/90 uppercase">
                  Buka Misteri
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pause Overlay (shared with Arena, includes Kurangi Animasi toggle) */}
      {state.phase === 'paused' && (
        <div
          data-testid="mystery-pause-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Permainan Dijeda"
          className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-[#0F172A]/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-[#1E3A5F] bg-white p-5 text-center shadow-xl">
            <h2 className="text-xl font-black text-[#132342]">Permainan Dijeda</h2>
            <p className="mt-1 text-xs text-[#475569] sm:text-sm">
              Pilih nomor kotak kapan saja saat kelas siap melanjutkan.
            </p>

            <button
              type="button"
              data-testid="mystery-reduced-motion-btn"
              aria-pressed={reducedMotion}
              onClick={onToggleReducedMotion}
              className={`mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold ${
                reducedMotion
                  ? 'border-[#1B4FD8] bg-[#EFF6FF] text-[#1E3A8A]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Kurangi Animasi
              </span>
              <span>{reducedMotion ? 'Aktif' : 'Nonaktif'}</span>
            </button>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="mystery-resume-btn"
                onClick={onTogglePause}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-5 font-black text-white hover:bg-[#163FB0]"
              >
                <span>Lanjutkan Memilih Kotak</span>
              </button>
              <button
                type="button"
                data-testid="mystery-finish-early-btn"
                onClick={onFinishEarly}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-[#CBD5E1] bg-white px-5 text-sm font-extrabold text-[#334155] hover:bg-slate-50"
              >
                Akhiri &amp; Lihat Galeri Misteri
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
