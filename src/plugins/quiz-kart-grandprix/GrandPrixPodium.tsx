import React from 'react';
import {GameConfettiCanvas, formatDurationMmSs} from '../../sdk';
import {getGrandPrixAssetUrl} from './assetLoader';
import {BIOMES, KARTS, TEAM_COLORS} from './constants';
import {computeGrandPrixResultSummary} from './engine';
import type {GrandPrixRaceState, GrandPrixRankingSummary} from './types';

interface GrandPrixPodiumProps {
  readonly state: GrandPrixRaceState;
  readonly reducedMotion: boolean;
  readonly onRestartRace: () => void;
  readonly onReturnToLobby: () => void;
  readonly onExitToHub?: () => void;
}

const PODIUM_SLOT_STYLES = [
  {
    rank: 2,
    positionClass: 'left-[10%] bottom-[38%] sm:left-[13%] sm:bottom-[41%]',
    kartSizeClass: 'h-16 sm:h-20',
    trophySizeClass: 'h-8 sm:h-10',
  },
  {
    rank: 1,
    positionClass: 'left-1/2 -translate-x-1/2 bottom-[50%] sm:bottom-[53%]',
    kartSizeClass: 'h-20 sm:h-24',
    trophySizeClass: 'h-10 sm:h-12',
  },
  {
    rank: 3,
    positionClass: 'right-[10%] bottom-[31%] sm:right-[13%] sm:bottom-[34%]',
    kartSizeClass: 'h-14 sm:h-18',
    trophySizeClass: 'h-7 sm:h-9',
  },
] as const;

export const GrandPrixPodium: React.FC<GrandPrixPodiumProps> = ({
  state,
  reducedMotion,
  onRestartRace,
  onReturnToLobby,
  onExitToHub,
}) => {
  const summary = computeGrandPrixResultSummary(state);
  const biome = BIOMES[state.config.biomeId];
  const winner = summary.rankings[0];

  const getRankEntry = (rank: number): GrandPrixRankingSummary | null =>
    summary.rankings.find((entry) => entry.rank === rank) ?? null;

  const headline =
    state.config.playMode === 'solo'
      ? summary.stars === 3
        ? 'Juara Sirkuit Sempurna!'
        : summary.stars === 2
          ? 'Finis Mantap!'
          : 'Finis Selesai — Ayo Coba Lebih Cepat!'
      : state.config.playMode === 'local_teams'
        ? `${winner?.racer.name ?? 'Juara'} Memenangkan Grand Prix!`
        : summary.playerRanking.rank === 1
          ? 'Podium #1 — Kamu Juara Grand Prix!'
          : `Finis Posisi #${summary.playerRanking.rank}!`;

  return (
    <div
      data-testid="grandprix-podium-screen"
      className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-slate-950 text-white"
    >
      {/* Biome Sky Backdrop */}
      <img
        src={getGrandPrixAssetUrl(biome.skyAsset)}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-900/65 to-slate-950/92"
      />

      {/* Official SDK Confetti Canvas */}
      <GameConfettiCanvas
        active={summary.stars >= 2 || summary.playerRanking.rank === 1}
        reducedMotion={reducedMotion}
      />

      <div className="relative z-10 flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
          {/* LEFT STAGE: 3D Podium Stand + Hero Karts + Gold/Silver/Bronze Trophies + 3 Stars */}
          <div className="flex flex-col items-center rounded-3xl border border-white/20 bg-slate-950/60 p-4 text-center shadow-2xl backdrop-blur-md lg:col-span-6">
            {/* 3 Star Rating */}
            <div
              className="flex items-center justify-center gap-2"
              aria-label={`Perolehan ${summary.stars} dari 3 bintang`}
            >
              {[1, 2, 3].map((starIdx) => {
                const earned = starIdx <= summary.stars;
                return (
                  <img
                    key={starIdx}
                    src={getGrandPrixAssetUrl('uiStarRating')}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className={`object-contain transition-transform ${
                      starIdx === 2 ? 'h-14 w-14 -translate-y-1.5 sm:h-16 sm:w-16' : 'h-11 w-11 sm:h-12 sm:w-12'
                    } ${
                      earned
                        ? 'drop-shadow-[0_6px_12px_rgba(250,204,21,0.65)]'
                        : 'opacity-30 grayscale brightness-75'
                    }`}
                  />
                );
              })}
            </div>

            <h2 className="mt-2 text-xl font-black tracking-tight text-white [text-wrap:balance] sm:text-2xl">
              {headline}
            </h2>
            <p className="mt-1 text-xs font-semibold text-sky-200">
              {biome.name} · Waktu {formatDurationMmSs(summary.durationSec)}
              {summary.isPhotoFinish ? ' · Photo-Finish!' : ''}
            </p>

            {/* Stylized 3D Podium Composite */}
            <div className="relative mt-4 flex h-60 w-full max-w-md items-end justify-center sm:h-72">
              {PODIUM_SLOT_STYLES.map((slot) => {
                const entry = getRankEntry(slot.rank);
                if (!entry) return null;
                const kart = KARTS[entry.racer.kartId];
                const color = TEAM_COLORS[entry.racer.colorId];
                return (
                  <div
                    key={slot.rank}
                    className={`absolute z-10 flex flex-col items-center ${slot.positionClass}`}
                  >
                    {entry.trophyAsset && (
                      <img
                        src={getGrandPrixAssetUrl(entry.trophyAsset)}
                        alt={`Piala Peringkat ${slot.rank}`}
                        referrerPolicy="no-referrer"
                        className={`${slot.trophySizeClass} w-auto object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]`}
                      />
                    )}
                    <img
                      src={getGrandPrixAssetUrl(kart.heroAsset)}
                      alt={entry.racer.name}
                      referrerPolicy="no-referrer"
                      className={`${slot.kartSizeClass} w-auto object-contain drop-shadow-[0_10px_14px_rgba(15,23,42,0.65)]`}
                    />
                    <span
                      className="mt-0.5 max-w-[110px] truncate rounded-lg border border-white/70 px-2 py-0.5 text-[10px] font-extrabold text-white shadow"
                      style={{backgroundColor: color.badgeBgHex}}
                    >
                      {entry.racer.opponentKind === 'bot'
                        ? `🤖 ${entry.racer.name}`
                        : entry.racer.name}
                    </span>
                  </div>
                );
              })}

              <img
                src={getGrandPrixAssetUrl('uiPodiumStand')}
                alt="Podium Juara 1 2 3"
                referrerPolicy="no-referrer"
                className="relative z-0 h-32 w-auto max-w-full object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.55)] sm:h-40"
              />
            </div>
          </div>

          {/* RIGHT STAGE: Clean Stats, Leaderboard & Action Buttons */}
          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-white/20 bg-white/95 p-4 text-slate-900 shadow-2xl sm:p-5 lg:col-span-6">
            {/* Key Metrics Strip (unboxed clean tabular numbers) */}
            <div className="grid grid-cols-3 gap-2 border-b border-slate-200 pb-3 text-center">
              <div>
                <p className="text-[11px] font-bold text-slate-500">Akurasi</p>
                <p className="text-xl font-black text-emerald-600 tabular-nums sm:text-2xl">
                  {summary.accuracyPercent}%
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {summary.totalCorrect}/{summary.totalCorrect + summary.totalWrong} benar
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-500">Koin Bintang</p>
                <div className="mt-0.5 flex items-center justify-center gap-1">
                  <img
                    src={getGrandPrixAssetUrl('itemStarCoin')}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 object-contain"
                  />
                  <p className="text-xl font-black text-amber-500 tabular-nums sm:text-2xl">
                    {summary.totalCoins}
                  </p>
                </div>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {summary.superNitroCount}x Super Nitro
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-500">Rata-Rata</p>
                <p className="text-xl font-black text-sky-600 tabular-nums sm:text-2xl">
                  {summary.avgSpeedKmh}
                </p>
                <p className="text-[11px] text-slate-500">
                  km/jam · {summary.overtakes} salip
                </p>
              </div>
            </div>

            {/* Standings Table */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-slate-700">
                Klasemen Akhir Sirkuit
              </p>
              <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                {summary.rankings.map((entry) => {
                  const color = TEAM_COLORS[entry.racer.colorId];
                  const isMe =
                    entry.racer.isLocalPlayer &&
                    state.config.playMode !== 'local_teams';
                  return (
                    <div
                      key={entry.racer.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                        isMe ? 'bg-sky-50 font-extrabold' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-5 text-center font-black text-slate-700 tabular-nums">
                          #{entry.rank}
                        </span>
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{backgroundColor: color.ringHex}}
                          aria-hidden="true"
                        />
                        <span className="truncate font-extrabold text-slate-900">
                          {entry.racer.opponentKind === 'bot'
                            ? `🤖 ${entry.racer.name}`
                            : entry.racer.name}
                        </span>
                        {entry.racer.opponentKind === 'bot' && (
                          <span className="shrink-0 text-[10px] font-bold text-slate-500">
                            · Bot AI
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-3 tabular-nums">
                        <span className="text-slate-500">
                          {Math.round(entry.racer.distanceMeters)} m
                        </span>
                        <span className="font-black text-slate-900">
                          {entry.finalScore} pts
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={onRestartRace}
                data-testid="grandprix-play-again-btn"
                className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#15803D] transition-transform hover:bg-emerald-400 active:translate-y-0.5 whitespace-nowrap"
              >
                <img
                  src={getGrandPrixAssetUrl('uiRestart')}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]"
                />
                <span>Balap Lagi</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-100 px-4 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-200 whitespace-nowrap"
                >
                  <span>Ganti Sirkuit / Kart</span>
                </button>

                {onExitToHub && (
                  <button
                    type="button"
                    onClick={onExitToHub}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <img
                      src={getGrandPrixAssetUrl('uiHome')}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 object-contain"
                    />
                    <span>Kembali ke Hub</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
