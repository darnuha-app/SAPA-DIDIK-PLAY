import React from 'react';
import {ChevronLeft, ChevronRight, HelpCircle, Sparkles} from 'lucide-react';
import {
  CHILD_SAFE_REACTIONS,
  type ChildSafeReactionId,
} from '../../sdk';
import {getGrandPrixAssetUrl} from './assetLoader';
import {NITRO_REWARDS, TEAM_COLORS} from './constants';
import {getActingRacer} from './engine';
import type {GrandPrixRaceState, TeamColorId} from './types';

interface RaceHUDProps {
  readonly state: GrandPrixRaceState;
  readonly muted: boolean;
  readonly reducedMotion: boolean;
  readonly onToggleMute: () => void;
  readonly onTogglePause: () => void;
  readonly onToggleReducedMotion: () => void;
  readonly onOpenQuickGuide: () => void;
  readonly onSteerLeft: () => void;
  readonly onSteerRight: () => void;
  readonly onRestartRace: () => void;
  readonly onReturnToLobby: () => void;
  readonly onExitToHub?: () => void;
  readonly onlineRoomCode?: string;
  readonly onlineOpponentIsBot?: boolean;
  readonly onSendReaction?: (reactionId: ChildSafeReactionId) => void;
  readonly reactionOnCooldown?: boolean;
}

const TEAM_DOT_BG: Record<TeamColorId, string> = {
  crimson: 'bg-red-500',
  azure: 'bg-blue-600',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
};

const TEAM_RING_BORDER: Record<TeamColorId, string> = {
  crimson: 'border-red-400',
  azure: 'border-blue-400',
  amber: 'border-amber-400',
  emerald: 'border-emerald-400',
};

export const RaceHUD: React.FC<RaceHUDProps> = ({
  state,
  muted,
  reducedMotion,
  onToggleMute,
  onTogglePause,
  onToggleReducedMotion,
  onOpenQuickGuide,
  onSteerLeft,
  onSteerRight,
  onRestartRace,
  onReturnToLobby,
  onExitToHub,
  onlineRoomCode,
  onlineOpponentIsBot = false,
  onSendReaction,
  reactionOnCooldown = false,
}) => {
  const acting = getActingRacer(state);
  const canPause = state.config.playMode !== 'online_match';
  const maxTrackMeters = Math.max(
    state.totalSectors * 220,
    ...state.racers.map((r) => Math.max(r.distanceMeters, r.targetDistanceMeters) + 120),
  );
  const lastOutcome = state.lastOutcome;
  const activeTierReward = lastOutcome ? NITRO_REWARDS[lastOutcome.nitroTier] : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2 sm:p-3">
      {/* TOP HUD BAR (<= 15% mobile landscape height) */}
      <div className="flex items-start justify-between gap-2">
        {/* LEFT CLUSTER: Position, Hearts, Active Power-Ups */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/25 bg-slate-950/75 px-2.5 py-1.5 text-white shadow-lg backdrop-blur-md sm:gap-2.5 sm:px-3">
          {state.racers.length > 1 && (
            <div className="flex items-baseline gap-0.5 pr-1">
              <span className="text-sm font-black tracking-tight text-amber-300 tabular-nums sm:text-base">
                P{acting.rank}
              </span>
              <span className="text-[11px] font-bold text-slate-300 tabular-nums">
                /{state.racers.length}
              </span>
            </div>
          )}

          {/* 3 Hearts (lost hearts dimmed grayscale, never disappeared) */}
          <div
            className="flex items-center gap-1"
            aria-label={`Perisai hati tersisa ${acting.hearts} dari ${acting.maxHearts}`}
          >
            {Array.from({length: acting.maxHearts}).map((_, idx) => {
              const alive = idx < acting.hearts;
              return (
                <img
                  key={idx}
                  src={getGrandPrixAssetUrl('uiHeartLife')}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className={`h-5 w-5 object-contain transition-all sm:h-6 sm:w-6 ${
                    alive
                      ? 'drop-shadow-[0_2px_4px_rgba(239,68,68,0.55)]'
                      : 'opacity-35 grayscale brightness-75'
                  }`}
                />
              );
            })}
          </div>

          {/* Active Shield / Magnet Indicators */}
          {(acting.shieldActive || acting.magnetActive) && (
            <div className="flex items-center gap-1 border-l border-white/20 pl-1.5">
              {acting.shieldActive && (
                <img
                  src={getGrandPrixAssetUrl('itemShield')}
                  alt="Perisai Aktif"
                  title="Perisai Zamrud Aktif"
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 object-contain drop-shadow-[0_2px_4px_rgba(16,185,129,0.7)] sm:h-6 sm:w-6"
                />
              )}
              {acting.magnetActive && (
                <img
                  src={getGrandPrixAssetUrl('itemMagnet')}
                  alt="Magnet Koin Aktif"
                  title="Magnet Koin Aktif"
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 object-contain drop-shadow-[0_2px_4px_rgba(239,68,68,0.7)] sm:h-6 sm:w-6"
                />
              )}
            </div>
          )}
        </div>

        {/* CENTER CLUSTER: Mini Race Progress Track & Sector Counter */}
        <div className="hidden max-w-md flex-1 flex-col items-center rounded-2xl border border-white/20 bg-slate-950/70 px-3 py-1.5 text-white shadow-lg backdrop-blur-md md:flex">
          <div className="flex w-full items-center justify-between gap-2 text-[11px] font-extrabold">
            <span className="truncate text-sky-200">
              {state.config.playMode === 'local_teams'
                ? `Giliran: ${acting.name}`
                : state.config.playMode === 'online_match'
                  ? onlineOpponentIsBot
                    ? `🤖 Lawan Bot AI · ${onlineRoomCode || 'ONLINE'}`
                    : `Room ${onlineRoomCode || 'ONLINE'}`
                  : acting.name}
            </span>
            <span className="shrink-0 tabular-nums text-white">
              Sektor {Math.min(state.currentSectorIndex + 1, state.totalSectors)} / {state.totalSectors}
            </span>
          </div>

          <div className="relative mt-1.5 h-2.5 w-full rounded-full bg-white/15">
            {state.racers.map((racer) => {
              const pct = Math.max(
                3,
                Math.min(97, (racer.distanceMeters / maxTrackMeters) * 100),
              );
              const isAct = racer.id === acting.id;
              return (
                <span
                  key={racer.id}
                  title={`${racer.name}: ${Math.round(racer.distanceMeters)} m`}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white transition-all duration-150 ${
                    TEAM_DOT_BG[racer.colorId]
                  } ${isAct ? 'z-10 h-4 w-4 ring-2 ring-amber-300' : 'h-3 w-3 opacity-85'}`}
                  style={{left: `${pct}%`}}
                />
              );
            })}
          </div>
        </div>

        {/* RIGHT CLUSTER: Coins, Score, Guide, Audio, Pause */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="flex items-center gap-2 rounded-2xl border border-white/25 bg-slate-950/75 px-2.5 py-1.5 text-white shadow-lg backdrop-blur-md sm:px-3">
            <div className="flex items-center gap-1">
              <img
                src={getGrandPrixAssetUrl('itemStarCoin')}
                alt="Koin Bintang"
                referrerPolicy="no-referrer"
                className="h-5 w-5 object-contain drop-shadow-[0_2px_4px_rgba(250,204,21,0.55)]"
              />
              <span className="text-xs font-black text-amber-300 tabular-nums sm:text-sm">
                {acting.coins}
              </span>
            </div>
            <span className="text-xs text-white/30" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-black text-white tabular-nums sm:text-sm">
              {acting.score}
            </span>
            <span className="text-[10px] font-bold text-slate-300 md:hidden tabular-nums">
              S{Math.min(state.currentSectorIndex + 1, state.totalSectors)}/{state.totalSectors}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenQuickGuide}
            aria-label="Panduan Cepat"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-slate-950/75 text-amber-300 shadow-lg backdrop-blur-md hover:bg-slate-900"
          >
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
            aria-pressed={muted}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-slate-950/75 shadow-lg backdrop-blur-md hover:bg-slate-900"
          >
            <img
              src={getGrandPrixAssetUrl(muted ? 'uiSoundOff' : 'uiSoundOn')}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="h-6 w-6 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
            />
          </button>

          {canPause && (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={state.phase === 'paused' ? 'Lanjutkan balapan' : 'Jeda balapan'}
              data-testid="grandprix-pause-btn"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-slate-950/75 shadow-lg backdrop-blur-md hover:bg-slate-900"
            >
              <img
                src={getGrandPrixAssetUrl(
                  state.phase === 'paused' ? 'uiPlay' : 'uiPause',
                )}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className={`h-6 w-6 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${
                  state.phase === 'paused' ? 'translate-x-[2px]' : ''
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* SPRINT FEEDBACK TOAST (Brief positive reinforcement + explanation if wrong) */}
      {state.phase === 'sprint' && lastOutcome && activeTierReward && (
        <div className="mx-auto mt-1 max-w-xl px-2 text-center">
          <div className="inline-flex flex-col items-center rounded-2xl border border-white/30 bg-slate-950/80 px-4 py-2 text-white shadow-xl backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold sm:text-sm">
              <span className="text-amber-300">{activeTierReward.label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-sky-300">
                +{lastOutcome.deltaMeters} m
              </span>
              {lastOutcome.deltaPoints > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-emerald-300">
                    +{lastOutcome.deltaPoints} poin
                  </span>
                </>
              )}
              {lastOutcome.didOvertake && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-pink-300">Berhasil Menyalip!</span>
                </>
              )}
            </div>
            {!lastOutcome.isCorrect && (
              <p className="mt-1 max-w-md text-[11px] leading-snug text-slate-200">
                Jawaban benar: <strong className="text-emerald-300">{lastOutcome.correctValue}</strong>
                {lastOutcome.explanation ? ` — ${lastOutcome.explanation}` : ''}
              </p>
            )}
          </div>
        </div>
      )}

      {/* COUNTDOWN OVERLAY (3 -> 2 -> 1 -> GAS!) */}
      {state.phase === 'countdown' && (
        <div className="flex flex-1 flex-col items-center justify-center">
          <div
            className={`flex flex-col items-center rounded-3xl border-4 bg-slate-950/85 px-8 py-5 text-center text-white shadow-2xl backdrop-blur-md ${
              TEAM_RING_BORDER[acting.colorId]
            }`}
          >
            <p className="text-xs font-extrabold tracking-wide text-sky-300">
              {state.config.playMode === 'local_teams'
                ? `Siapkan ${acting.name}`
                : 'Bersiap di Garis Start'}
            </p>
            <p
              data-testid="grandprix-countdown-value"
              className={`mt-1 text-6xl font-black tracking-tight tabular-nums sm:text-7xl ${
                state.countdownStep === 0
                  ? 'text-emerald-400'
                  : state.countdownStep === 1
                    ? 'text-amber-400'
                    : 'text-white'
              }`}
            >
              {state.countdownStep > 0 ? state.countdownStep : 'GAS!'}
            </p>
            <p className="mt-2 text-xs font-semibold text-slate-300">
              Jawab cepat untuk ledakan Super Nitro!
            </p>
          </div>
        </div>
      )}

      {/* INTERACTIVE 3-LANE STEERING CONTROLS (ONLY DURING SPRINT) */}
      {state.phase === 'sprint' && (
        <div className="mt-auto flex items-end justify-between gap-3 pb-1">
          <button
            type="button"
            onClick={onSteerLeft}
            aria-label="Belok ke lajur kiri"
            data-testid="grandprix-steer-left"
            className="pointer-events-auto inline-flex min-h-[56px] min-w-[84px] items-center justify-center gap-1 rounded-2xl border-2 border-white/40 bg-slate-950/65 px-4 py-3 text-sm font-extrabold text-white shadow-xl backdrop-blur-sm transition-transform hover:bg-slate-900/80 active:scale-95 sm:min-h-[64px] sm:min-w-[116px]"
          >
            <ChevronLeft className="h-6 w-6 shrink-0 text-sky-300" aria-hidden="true" />
            <span>Kiri</span>
          </button>

          <div className="hidden rounded-2xl border border-white/25 bg-slate-950/65 px-3.5 py-2 text-center text-xs font-bold text-slate-100 backdrop-blur-sm sm:block">
            <span>Belok 3 lajur: ketuk Kiri/Kanan atau panah ← / →</span>
          </div>

          <button
            type="button"
            onClick={onSteerRight}
            aria-label="Belok ke lajur kanan"
            data-testid="grandprix-steer-right"
            className="pointer-events-auto inline-flex min-h-[56px] min-w-[84px] items-center justify-center gap-1 rounded-2xl border-2 border-white/40 bg-slate-950/65 px-4 py-3 text-sm font-extrabold text-white shadow-xl backdrop-blur-sm transition-transform hover:bg-slate-900/80 active:scale-95 sm:min-h-[64px] sm:min-w-[116px]"
          >
            <span>Kanan</span>
            <ChevronRight className="h-6 w-6 shrink-0 text-sky-300" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* CHILD-SAFE ONLINE REACTION STRIP (ZERO FREE-TEXT CHAT, 1.5s COOLDOWN) */}
      {state.config.playMode === 'online_match' &&
        onSendReaction &&
        (state.phase === 'waiting_opponent' || state.phase === 'sprint') && (
          <div className="pointer-events-none mx-auto mb-1 flex items-center justify-center">
            <div
              data-testid="grandprix-online-reactions"
              className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-white/25 bg-slate-950/75 px-2 py-1 shadow-lg backdrop-blur-md"
            >
              {CHILD_SAFE_REACTIONS.map((rx) => (
                <button
                  key={rx.id}
                  type="button"
                  disabled={reactionOnCooldown}
                  title={rx.label}
                  aria-label={`Kirim reaksi ${rx.label}`}
                  onClick={() => onSendReaction(rx.id)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-base transition-transform hover:scale-110 hover:bg-white/15 active:scale-95 disabled:opacity-40"
                >
                  <span aria-hidden="true">{rx.emoji}</span>
                </button>
              ))}
            </div>
          </div>
        )}

      {/* PAUSE MODAL OVERLAY (OFFLINE MODES ONLY) */}
      {state.phase === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Balapan dijeda"
          className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-white/80 bg-white p-5 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
                Balapan Dijeda
              </h2>
              <span className="text-xs font-bold text-slate-500">
                {TEAM_COLORS[acting.colorId].label}
              </span>
            </div>

            <p className="mt-1 text-xs text-slate-600">
              Sektor {Math.min(state.currentSectorIndex + 1, state.totalSectors)} dari {state.totalSectors} · Skor {acting.score}
            </p>

            {/* Reduced Motion Accessibility Toggle */}
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-600" aria-hidden="true" />
                <span className="text-xs font-extrabold text-slate-800">
                  Kurangi Efek Gerak (Hemat Baterai)
                </span>
              </div>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={onToggleReducedMotion}
                className="h-5 w-5 accent-sky-600"
              />
            </label>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_0_#15803D] hover:bg-emerald-400 active:translate-y-0.5 whitespace-nowrap"
              >
                <img
                  src={getGrandPrixAssetUrl('uiPlay')}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 translate-x-[2px] object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]"
                />
                <span>Lanjutkan Balapan</span>
              </button>

              <button
                type="button"
                onClick={onRestartRace}
                className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-slate-200 bg-slate-100 px-5 py-2 text-sm font-extrabold text-slate-800 hover:bg-slate-200 whitespace-nowrap"
              >
                <img
                  src={getGrandPrixAssetUrl('uiRestart')}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]"
                />
                <span>Ulangi dari Start</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <span>Ke Garasi</span>
                </button>
                {onExitToHub && (
                  <button
                    type="button"
                    onClick={onExitToHub}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <img
                      src={getGrandPrixAssetUrl('uiHome')}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="h-4 w-4 object-contain"
                    />
                    <span>Ke Hub</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
