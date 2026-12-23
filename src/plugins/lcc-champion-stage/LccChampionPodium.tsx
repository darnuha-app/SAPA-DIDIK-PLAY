import React, {useEffect} from 'react';
import {Award, Home, RotateCcw, Settings2, Star, Trophy} from 'lucide-react';
import {GameConfettiCanvas, formatDurationMmSs} from '../../sdk';
import {
  computeLccStars,
  getRankedTeams,
  type LccMatchState,
} from './engine';
import {STUDIO_THEME_PALETTES} from './lccStageMath';
import {lccStageSfx} from './lccStageSfx';

export interface LccChampionPodiumProps {
  state: LccMatchState;
  reducedMotion: boolean;
  onPlayAgainSameRules: () => void;
  onBackToLobby: () => void;
  onExitToHub?: () => void;
}

/**
 * Custom 1–7 Team Broadcast Champion Podium for Game 28 (`lcc_champion_stage`).
 * Displays top-3 championship podium steps, celebration stars, and complete
 * round-by-round breakdown (Wajib / Lemparan / Rebutan / Koreksi Juri).
 */
export const LccChampionPodium: React.FC<LccChampionPodiumProps> = ({
  state,
  reducedMotion,
  onPlayAgainSameRules,
  onBackToLobby,
  onExitToHub,
}) => {
  const ranked = getRankedTeams(state);
  const stars = computeLccStars(state);
  const theme = STUDIO_THEME_PALETTES[state.config.studioTheme];
  const durationSec = Math.max(
    1,
    Math.round(((state.finishedAtMs ?? Date.now()) - state.startedAtMs) / 1000),
  );

  useEffect(() => {
    lccStageSfx.playChampionFanfare();
  }, []);

  const champion = ranked[0];
  const runnerUp = ranked[1];
  const thirdPlace = ranked[2];

  return (
    <div
      data-testid="lcc-champion-podium"
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-5 text-white sm:px-6 sm:py-7"
      style={{
        background: `radial-gradient(ellipse at 50% 0%, ${theme.ledBgTopHex} 0%, ${theme.backgroundHex} 72%)`,
      }}
    >
      {!reducedMotion && <GameConfettiCanvas active />}

      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col gap-5">
        {/* Top Trophy Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FBBF24]/50 bg-[#F59E0B]/20 text-[#FDE047] shadow-lg">
            <Trophy className="h-7 w-7" />
          </div>
          <p className="mt-2.5 text-xs font-extrabold tracking-widest text-[#FBBF24] uppercase">
            SEREMONI JUARA PANGGUNG CERDAS CERMAT 3D
          </p>
          <h1 className="font-display mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">
            {champion ? `Selamat, ${champion.name}!` : 'Pertandingan Selesai!'}
          </h1>
          <div className="mt-2 flex items-center gap-1.5" aria-label={`${stars} bintang`}>
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                className={`h-6 w-6 ${
                  idx <= stars
                    ? 'fill-[#FBBF24] text-[#FBBF24]'
                    : 'text-slate-600'
                }`}
              />
            ))}
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-300">
            Durasi {formatDurationMmSs(durationSec)} ·{' '}
            {state.totalQuestionsAnswered} soal diselesaikan ·{' '}
            {state.config.playMode === 'local_teams'
              ? '3 Bintang Kebanggaan Lomba untuk Seluruh Finalis'
              : `${stars}/3 Bintang Penguasaan`}
          </p>
        </div>

        {/* Visual Top-3 Championship Podium Steps */}
        {ranked.length >= 2 && (
          <div className="mx-auto grid w-full max-w-2xl grid-cols-3 items-end gap-2.5 pt-2 sm:gap-4">
            {/* 2nd Place (Left) */}
            <div className="flex flex-col items-center">
              {runnerUp && (
                <>
                  <span className="mb-1 text-center text-xs font-extrabold text-slate-200 sm:text-sm">
                    {runnerUp.name}
                  </span>
                  <div className="flex w-full flex-col items-center rounded-t-2xl border border-slate-300/35 bg-[#1E293B] px-2 py-4 text-center shadow-lg">
                    <span className="text-[11px] font-extrabold text-slate-300">
                      JUARA 2
                    </span>
                    <span className="mt-1 font-mono text-xl font-black tabular-nums text-white sm:text-2xl">
                      {runnerUp.score}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* 1st Place (Center Hero) */}
            <div className="flex flex-col items-center">
              {champion && (
                <>
                  <span className="mb-1 text-center text-sm font-black text-[#FDE047] sm:text-base">
                    {champion.name}
                  </span>
                  <div className="flex w-full flex-col items-center rounded-t-2xl border-2 border-[#FBBF24] bg-[#2D1F08] px-2 py-7 text-center shadow-xl">
                    <Award className="h-5 w-5 text-[#FDE047]" />
                    <span className="mt-1 text-xs font-black text-[#FDE047]">
                      JUARA 1
                    </span>
                    <span className="mt-1 font-mono text-2xl font-black tabular-nums text-white sm:text-3xl">
                      {champion.score}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* 3rd Place (Right) */}
            <div className="flex flex-col items-center">
              {thirdPlace ? (
                <>
                  <span className="mb-1 text-center text-xs font-extrabold text-amber-200 sm:text-sm">
                    {thirdPlace.name}
                  </span>
                  <div className="flex w-full flex-col items-center rounded-t-2xl border border-amber-500/40 bg-[#271911] px-2 py-3 text-center shadow-lg">
                    <span className="text-[11px] font-extrabold text-amber-300">
                      JUARA 3
                    </span>
                    <span className="mt-1 font-mono text-lg font-black tabular-nums text-white sm:text-xl">
                      {thirdPlace.score}
                    </span>
                  </div>
                </>
              ) : (
                <div className="h-12" />
              )}
            </div>
          </div>
        )}

        {/* Complete 1–7 Team Standings Table */}
        <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#081328]/95">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-white/10 bg-white/5 text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                <tr>
                  <th className="px-3.5 py-2.5">Peringkat</th>
                  <th className="px-3.5 py-2.5">Tim</th>
                  <th className="px-3 py-2.5 text-right">Wajib</th>
                  <th className="px-3 py-2.5 text-right">Lemparan</th>
                  <th className="px-3 py-2.5 text-right">Rebutan</th>
                  <th className="px-3.5 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {ranked.map((team, idx) => (
                  <tr
                    key={team.id}
                    className={idx === 0 ? 'bg-[#F59E0B]/10' : ''}
                  >
                    <td className="px-3.5 py-2.5 font-mono font-black tabular-nums text-[#FDE68A]">
                      #{idx + 1}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-black text-white"
                          style={{backgroundColor: team.accentHex}}
                        >
                          {team.slotIndex}
                        </span>
                        <span className="font-bold text-white">{team.name}</span>
                        <span className="text-[11px] text-slate-400">
                          ({team.correctCount}✓/{team.wrongCount}✕)
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                      {team.wajibScore}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                      {team.lemparanScore}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                      {team.rebutanScore}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-base font-black tabular-nums text-white">
                      {team.score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pb-4">
          <button
            type="button"
            onClick={onPlayAgainSameRules}
            className="flex min-h-[48px] items-center gap-2 rounded-xl bg-[#22D3EE] px-5 text-sm font-black text-[#051020] hover:bg-[#67E8F9]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Main Lagi</span>
          </button>
          <button
            type="button"
            onClick={onBackToLobby}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-sm font-bold text-white hover:bg-white/20"
          >
            <Settings2 className="h-4 w-4" />
            <span>Ubah Pengaturan Lobby</span>
          </button>
          {onExitToHub && (
            <button
              type="button"
              onClick={onExitToHub}
              className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-bold text-slate-200 hover:bg-white/15"
            >
              <Home className="h-4 w-4" />
              <span>Kembali ke Hub</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
