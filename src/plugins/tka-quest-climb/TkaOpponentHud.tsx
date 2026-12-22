import React from 'react';
import {Bot, Swords, User, Users} from 'lucide-react';
import {BOT_PROFILES} from '../../sdk';
import {resolveActivePlayMode, type TkaGameState} from './engine';

interface TkaOpponentHudProps {
  state: TkaGameState;
  humanPoints: number;
}

export const TkaOpponentHud: React.FC<TkaOpponentHudProps> = ({
  state,
  humanPoints,
}) => {
  const playMode = resolveActivePlayMode(state.config);
  if (playMode === 'solo') return null;

  if (playMode === 'vs_bot' && state.botState) {
    const profile = BOT_PROFILES[state.botState.difficulty] ?? BOT_PROFILES.medium;
    return (
      <div
        data-testid="tka-opponent-hud-bot"
        className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs"
      >
        <div className="flex items-center gap-2 font-bold text-[#1E3A8A]">
          <User className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
          <span>Kamu:</span>
          <span className="tabular-nums text-[#0F172A]">{humanPoints} poin</span>
        </div>

        <div className="flex min-w-0 items-center gap-2 text-[#334155]">
          <span className="truncate font-medium text-[#475569]">
            {state.botState.statusMessage}
          </span>
        </div>

        <div className="flex items-center gap-2 font-bold text-[#065F46]">
          <Bot className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
          <span>
            {profile.avatarEmoji} {state.botState.botName}:
          </span>
          <span className="tabular-nums text-[#0F172A]">
            {state.botState.totalPoints} poin
          </span>
        </div>
      </div>
    );
  }

  if (playMode === 'local_teams' && state.localTeamsState) {
    const [teamA, teamB] = state.localTeamsState.teams;
    const activeIdx = state.localTeamsState.activeTeamIndex;

    return (
      <div
        data-testid="tka-opponent-hud-teams"
        className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs"
      >
        <div
          className={`flex items-center gap-1.5 rounded-lg px-2 py-0.5 font-bold ${
            activeIdx === 0
              ? 'bg-[#DBEAFE] text-[#1E3A8A] ring-1 ring-[#1D4ED8]'
              : 'text-[#475569]'
          }`}
        >
          <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{teamA.name}:</span>
          <span className="tabular-nums">{teamA.totalPoints} poin</span>
          {activeIdx === 0 && (
            <span className="ml-1 text-[11px] text-[#1D4ED8]">(Giliran)</span>
          )}
        </div>

        <div className="hidden items-center gap-1 text-[11px] font-semibold text-[#64748B] sm:flex">
          <Swords className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Bedah TKA Duel Regu</span>
        </div>

        <div
          className={`flex items-center gap-1.5 rounded-lg px-2 py-0.5 font-bold ${
            activeIdx === 1
              ? 'bg-[#D1FAE5] text-[#065F46] ring-1 ring-[#059669]'
              : 'text-[#475569]'
          }`}
        >
          <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{teamB.name}:</span>
          <span className="tabular-nums">{teamB.totalPoints} poin</span>
          {activeIdx === 1 && (
            <span className="ml-1 text-[11px] text-[#047857]">(Giliran)</span>
          )}
        </div>
      </div>
    );
  }

  return null;
};
