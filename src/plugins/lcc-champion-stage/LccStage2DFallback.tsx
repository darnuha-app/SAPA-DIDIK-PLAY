import React from 'react';
import {ROUND_DISPLAY_META} from './engine';
import {STUDIO_THEME_PALETTES} from './lccStageMath';
import type {LccStagePropsSnapshot} from './lccStageScene';

/**
 * Graceful broadcast-grade 2D fallback whenever WebGL is unavailable or context is lost.
 * Preserves all 1–7 podiums (4+3 wrap on narrow screens), 1–3 contestant silhouettes,
 * LED scores, and theme palette cleanly.
 */
export const LccStage2DFallback: React.FC<LccStagePropsSnapshot> = ({
  themeId,
  roundId,
  phase,
  membersPerTeam,
  teams,
  activeTeamIndex,
  winnerTeamIndex,
}) => {
  const theme = STUDIO_THEME_PALETTES[themeId];
  const roundMeta = ROUND_DISPLAY_META[roundId];

  return (
    <div
      data-testid="lcc-2d-stage-fallback"
      className="relative flex h-full w-full flex-col justify-between overflow-hidden px-3 py-2.5 text-white"
      style={{
        background: `radial-gradient(ellipse at 50% 25%, ${theme.ledBgTopHex} 0%, ${theme.backgroundHex} 76%)`,
      }}
    >
      {/* Top Broadcast LED Banner */}
      <div
        className="mx-auto flex w-full max-w-2xl flex-col items-center rounded-xl border px-4 py-1.5 text-center"
        style={{
          borderColor: `${theme.ledBorderHex}66`,
          backgroundColor: `${theme.ledBgBottomHex}E6`,
        }}
      >
        <span
          className="text-[10px] font-bold tracking-widest uppercase"
          style={{color: theme.secondaryGoldHex}}
        >
          PANGGUNG JUARA CERDAS CERMAT
        </span>
        <span className="text-sm font-extrabold tracking-tight text-white sm:text-base">
          {phase === 'envelope_select'
            ? 'PILIH AMPLOP SOAL A – G'
            : phase === 'finished'
              ? 'JUARA PANGGUNG LCC!'
              : roundMeta.title}
        </span>
      </div>

      {/* Podium Arc Row / 4+3 Responsive Grid */}
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-end justify-center gap-2 py-2">
        {teams.map((team, idx) => {
          const isFocused =
            activeTeamIndex === idx ||
            winnerTeamIndex === idx ||
            team.status === 'buzzed' ||
            team.status === 'winner';
          return (
            <div
              key={team.id}
              className="flex min-w-[82px] flex-col items-center transition-transform duration-200 sm:min-w-[108px]"
              style={{
                transform: isFocused ? 'scale(1.06)' : 'scale(1)',
              }}
            >
              {/* 1–3 Contestant Silhouettes */}
              <div className="mb-1 flex items-end justify-center gap-1">
                {Array.from({length: membersPerTeam}).map((_, mIdx) => (
                  <div
                    key={mIdx}
                    className="flex flex-col items-center"
                    aria-hidden="true"
                  >
                    <div className="h-3.5 w-3.5 rounded-full bg-[#E8BA94]" />
                    <div
                      className="mt-0.5 h-3.5 w-5 rounded-t-md border-t-2 bg-[#1E293B]"
                      style={{borderTopColor: team.colorHex}}
                    />
                  </div>
                ))}
              </div>

              {/* Podium LED Console */}
              <div
                className="w-full rounded-lg border-2 px-2 py-1.5 text-center shadow-lg"
                style={{
                  backgroundColor: theme.podiumBodyHex,
                  borderColor: isFocused
                    ? theme.secondaryGoldHex
                    : team.colorHex,
                }}
              >
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-slate-200">
                  <span
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[10px] font-black text-white"
                    style={{backgroundColor: team.colorHex}}
                  >
                    {team.slotNumber}
                  </span>
                  <span className="truncate">{team.name}</span>
                </div>
                <div className="mt-0.5 font-mono text-base font-black tabular-nums text-white sm:text-lg">
                  {team.score}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
