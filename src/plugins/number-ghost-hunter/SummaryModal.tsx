import React from 'react';
import {GameConfettiCanvas, formatDurationMmSs} from '../../sdk';
import {GHOST_ROSTER} from './ghostRoster';
import {getHunterAvatar} from './playersRoster';
import type {GameSummarySnapshot} from './types';

export interface SummaryModalProps {
  summary: GameSummarySnapshot;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
  onExitToHub?: () => void;
}

export const SummaryModal: React.FC<SummaryModalProps> = ({
  summary,
  onPlayAgain,
  onBackToLobby,
  onExitToHub,
}) => {
  const durationLabel = formatDurationMmSs(
    Math.max(1, Math.round(summary.durationMs / 1000)),
  );

  return (
    <div
      data-testid="ghost-hunter-summary"
      className="relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-[#061326] text-slate-100 shadow-2xl"
    >
      {summary.victory ? <GameConfettiCanvas active={true} /> : null}

      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-5">
        {/* Outcome Banner */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-300/20 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {summary.victory ? 'Misi Cahaya Berhasil' : 'Misi Berakhir'}
            </p>
            <h2 className="font-display mt-1 text-2xl font-black text-amber-100 sm:text-3xl">
              {summary.victory
                ? 'Hutan Nusantara Kembali Terang!'
                : 'Hampir Berhasil — Coba Lagi!'}
            </h2>
            <p className="mt-1 text-xs text-sky-200/85 sm:text-sm tabular-nums">
              Gelombang selesai: {summary.wavesCleared}
              {summary.totalWavesPlanned ? `/${summary.totalWavesPlanned}` : ''} ·
              Total tersegel: {summary.totalGhostsSealed} hantu · Durasi{' '}
              {durationLabel}
            </p>
          </div>

          <div className="rounded-xl border border-amber-300/35 bg-[#0A1E38] px-4 py-2.5 text-right tabular-nums">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80">
              Total Skor
            </span>
            <span className="font-display text-2xl font-black text-amber-300">
              {summary.totalTeamScore}
            </span>
          </div>
        </header>

        {/* Peringkat Pemain 1–4 */}
        <div>
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-200/90">
            Peringkat Pemburu Pengetahuan
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {summary.rankings.map((row) => {
              const avatar = getHunterAvatar(row.avatarId);
              const avgSec =
                row.avgResponseMs > 0
                  ? `${(row.avgResponseMs / 1000).toFixed(1)} dtk`
                  : '—';
              return (
                <div
                  key={`rank-${row.slotIndex}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border bg-[#0A1B32] px-4 py-3"
                  style={{borderColor: `${avatar.glowHex}55`}}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black text-white shadow"
                      style={{backgroundColor: avatar.pedestalMidHex}}
                    >
                      #{row.rank}
                    </span>
                    <img
                      src={avatar.sprite.src}
                      alt={row.name}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 shrink-0 object-contain"
                    />
                    <div>
                      <p className="font-display text-base font-black text-amber-100">
                        {row.name}
                      </p>
                      <p className="text-xs text-slate-300 tabular-nums">
                        Akurasi {row.accuracyPct}% · Rata-rata {avgSec} · Streak{' '}
                        {row.bestStreak}x
                      </p>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="block font-display text-xl font-black text-amber-300">
                      {row.score}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {row.totalSealed} tersegel
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Rekap Hantu Tersegel per Jenis (7 Folklore Ghosts) */}
        <div>
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-200/90">
            Rekap Hantu Tersegel
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {GHOST_ROSTER.map((ghost) => {
              const count = summary.sealedByGhost[ghost.id] ?? 0;
              return (
                <div
                  key={ghost.id}
                  className={`flex flex-col items-center rounded-xl border px-2 py-2.5 text-center ${
                    count > 0
                      ? 'border-amber-300/35 bg-[#0B1E38]'
                      : 'border-slate-800 bg-[#071324]/80 opacity-65'
                  }`}
                >
                  <img
                    src={ghost.sprite.src}
                    alt={ghost.displayLabel}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 object-contain"
                  />
                  <span className="mt-1 truncate text-[11px] font-bold text-slate-200">
                    {ghost.displayLabel.split(' ')[0]}
                  </span>
                  <span className="font-display text-sm font-black tabular-nums text-amber-300">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 1 Rekomendasi Topik Belajar */}
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-3.5">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Rekomendasi Latihan Berikutnya · {summary.recommendedTopicLabel}
          </p>
          <p className="mt-1 text-sm text-emerald-50/95">
            {summary.recommendationReason}
          </p>
        </div>
        </div>
      </div>

      {/* Fixed Bottom Action Buttons */}
      <div className="relative z-20 shrink-0 border-t border-amber-300/20 bg-[#081930]/95 px-4 py-3 backdrop-blur-sm sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-end gap-2">
          {onExitToHub ? (
            <button
              type="button"
              onClick={onExitToHub}
              className="min-h-[42px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-slate-200 whitespace-nowrap ring-1 ring-slate-600/80 transition-colors hover:bg-slate-800 sm:text-sm"
            >
              Ke Etalase
            </button>
          ) : null}
          <button
            type="button"
            onClick={onBackToLobby}
            className="min-h-[42px] rounded-xl bg-[#0E2440] px-4 py-2 text-xs font-bold text-amber-100 whitespace-nowrap ring-1 ring-amber-300/40 transition-colors hover:bg-[#143054] sm:text-sm"
          >
            Ubah Pengaturan
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="min-h-[44px] rounded-xl bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 whitespace-nowrap shadow-lg transition-colors hover:bg-amber-300 sm:text-sm"
          >
            Main Lagi
          </button>
        </div>
      </div>
    </div>
  );
};
