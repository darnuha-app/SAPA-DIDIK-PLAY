import React from 'react';
import {Award, Landmark, Star, Trophy} from 'lucide-react';
import {GameResultPodium, type SessionWinnerSide} from '../../sdk';
import {
  BOARD_THEMES,
  getPawnById,
  type MonopolyBoardThemeId,
} from './boardCities';
import type {MonopolySummary} from './engine';

export interface MonopolyPodiumViewProps {
  packTitle: string;
  boardTheme: MonopolyBoardThemeId;
  summary: MonopolySummary;
  durationSeconds: number;
  savedLocally: boolean;
  childTouchZone: boolean;
  onlineWinnerHeading?: string;
  onlineOpponentBadge?: string;
  onPlayAgain: () => void;
  onChangePack?: () => void;
  onBackToLobby: () => void;
}

export const MonopolyPodiumView: React.FC<MonopolyPodiumViewProps> = ({
  packTitle,
  boardTheme,
  summary,
  durationSeconds,
  savedLocally,
  childTouchZone,
  onlineWinnerHeading,
  onlineOpponentBadge,
  onPlayAgain,
  onChangePack,
  onBackToLobby,
}) => {
  const first = summary.rankedPlayers[0];
  const second = summary.rankedPlayers[1];
  const themeMeta =
    BOARD_THEMES.find((t) => t.id === boardTheme) ?? BOARD_THEMES[0];

  const isMultiPlayer = summary.rankedPlayers.length > 1;
  let winner: SessionWinnerSide = 'left';
  if (isMultiPlayer && second && first.totalScore === second.totalScore) {
    winner = 'draw';
  }

  const firstPawn = getPawnById(first?.player.pawnId ?? 'komodo');
  const secondPawn = second ? getPawnById(second.player.pawnId) : null;

  const winnerHeading =
    onlineWinnerHeading ??
    (!isMultiPlayer
      ? summary.stars === 3
        ? `Arsitek Emas ${themeMeta.name}!`
        : summary.stars === 2
          ? `Penjelajah ${themeMeta.name} Hebat!`
          : `Tur ${themeMeta.name} Tuntas!`
      : winner === 'draw'
        ? 'Seri Gemilang — Sama-Sama Hebat!'
        : `${first.player.name} Juara ${themeMeta.name}!`);

  const winnerSubtext = [
    `${'★'.repeat(summary.stars)}${'☆'.repeat(3 - summary.stars)}`,
    `${summary.totalLandmarksBuilt} Monumen Terbangun`,
    `${summary.totalLapsCompleted} Putaran Start`,
    onlineOpponentBadge,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      data-testid="monopoly-podium-screen"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F7F3EA] pb-6"
    >
      {/* Shared Official SapaDidik Result Podium (shrink-0 prevents top-edge clip) */}
      <div className="shrink-0">
        <GameResultPodium
        gameTitle={`Monopoli · ${themeMeta.name}`}
        packTitle={packTitle}
        winner={winner}
        winnerHeading={winnerHeading}
        winnerSubtext={winnerSubtext}
        leftTeam={{
          name: first?.player.isBot
            ? `🤖 ${first.player.name}`
            : (first?.player.name ?? 'Penjelajah'),
          scoreLabel: `${first?.totalScore ?? 0} poin`,
          accentHex: first?.player.accentHex ?? '#0F766E',
          badgeIcon: <span className="text-2xl">{firstPawn.emoji}</span>,
        }}
        rightTeam={
          second && secondPawn
            ? {
                name: second.player.isBot
                  ? `🤖 ${second.player.name}`
                  : second.player.name,
                scoreLabel: `${second.totalScore} poin`,
                accentHex: second.player.accentHex,
                badgeIcon: <span className="text-2xl">{secondPawn.emoji}</span>,
              }
            : {
                name: 'Koleksi Monumen',
                scoreLabel: `${summary.totalLandmarksBuilt} kota`,
                accentHex: '#D97706',
                badgeIcon: <Landmark className="h-6 w-6" aria-hidden="true" />,
              }
        }
        correctCount={summary.correctFirstTry}
        incorrectCount={summary.wrongAttempts}
        timeoutCount={0}
        finalPositionLabel={`${summary.stars}/3 Bintang`}
        durationSeconds={durationSeconds}
        savedLocally={savedLocally}
        childTouchZone={childTouchZone}
        onPlayAgain={onPlayAgain}
        onChangePack={onChangePack}
        onBackToLobby={onBackToLobby}
      />
      </div>

      {/* Full 3-4 Player/Bot Standings */}
      {summary.rankedPlayers.length > 2 && (
        <section className="mx-auto mt-2 w-full max-w-4xl px-3 sm:px-5">
          <div className="rounded-3xl border border-[#DFD2BE] bg-white p-4 shadow-xs sm:p-5">
            <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
              <Trophy className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
              <span>Klasemen Lengkap Semua Penjelajah</span>
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {summary.rankedPlayers.map((entry, idx) => {
                const pawn = getPawnById(entry.player.pawnId);
                return (
                  <div
                    key={entry.player.id}
                    className="flex items-center justify-between rounded-2xl border border-[#E6DAC8] bg-[#FFFDF8] px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="font-display text-sm font-extrabold text-[#64748B] tabular-nums">
                        #{idx + 1}
                      </span>
                      <span className="text-xl" aria-hidden="true">
                        {pawn.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[#1E293B]">
                          {entry.player.isBot ? '🤖 ' : ''}
                          {entry.player.name}
                        </p>
                        <p className="text-xs font-medium text-[#64748B]">
                          {entry.landmarksCount} kota · {entry.player.coins} 🪙
                        </p>
                      </div>
                    </div>
                    <p className="font-display text-base font-extrabold text-[#0F766E] tabular-nums">
                      {entry.totalScore}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Kartu Koleksi Monumen */}
      <section
        data-testid="monopoly-monument-collection"
        className="mx-auto mt-3 w-full max-w-4xl px-3 sm:px-5"
      >
        <div className="rounded-3xl border border-[#DFD2BE] bg-[#FFFDF8] p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-[#1E293B] sm:text-lg">
                <Award className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
                <span>Kartu Koleksi {themeMeta.name}</span>
              </h3>
              <p className="mt-0.5 text-xs font-medium text-[#526071]">
                Monumen yang berhasil dibangun selama tur ini
              </p>
            </div>
            <div
              className="flex items-center gap-1"
              aria-label={`Peringkat ${summary.stars} dari 3 bintang`}
            >
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-6 w-6 ${
                    n <= summary.stars
                      ? 'fill-[#F59E0B] text-[#D97706]'
                      : 'text-[#CBD5E1]'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
          </div>

          {summary.builtMonuments.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-[#EAE0D0] bg-white p-4 text-center text-sm font-semibold text-[#64748B]">
              Belum ada monumen yang dibangun pada tur ini. Kumpulkan koin lebih
              banyak di tur berikutnya!
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {summary.builtMonuments.map((m) => (
                <article
                  key={m.tileIndex}
                  className="overflow-hidden rounded-2xl border border-[#E2D6C3] bg-white"
                >
                  <div
                    className="flex items-center justify-between px-3 py-1.5 text-xs font-extrabold text-white"
                    style={{backgroundColor: m.regionColorHex}}
                  >
                    <span>{m.regionName}</span>
                    <span>{'★'.repeat(m.level)}</span>
                  </div>
                  <div className="p-3">
                    <p className="font-display text-sm font-extrabold text-[#1E293B]">
                      {m.tileName}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#64748B]">
                      {m.landmarkLabel}
                    </p>
                    <p className="mt-2 text-xs font-bold text-[#0F766E]">
                      Lv {m.level} · {m.ownerEmoji} {m.ownerName}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
