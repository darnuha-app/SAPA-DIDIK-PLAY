import React from 'react';
import {Lock, MailOpen, Shuffle} from 'lucide-react';
import type {LccMatchState} from './engine';

export interface LccEnvelopePickerOverlayProps {
  state: LccMatchState;
  onSelectEnvelope: (teamId: string, envelopeId: string) => void;
  onAutoAssignAll: () => void;
}

/**
 * Interactive stage selector for 3D Envelopes (`Amplop A..G`) at the start
 * of Babak Wajib and Babak Lemparan.
 */
export const LccEnvelopePickerOverlay: React.FC<
  LccEnvelopePickerOverlayProps
> = ({state, onSelectEnvelope, onAutoAssignAll}) => {
  const isWajib = state.round === 'wajib';
  const envelopes = isWajib
    ? state.decks.wajibEnvelopes
    : state.decks.lemparanEnvelopes;
  const pickingTeam = state.teams[state.envelopePickerTeamIndex];
  const roundLabel = isWajib ? 'Babak 1 · Soal Wajib' : 'Babak 2 · Soal Lemparan';

  if (!pickingTeam) return null;

  return (
    <div
      data-testid="lcc-envelope-picker"
      className="flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold tracking-wider text-[#FBBF24] uppercase">
            {roundLabel} · Pilih Amplop Panggung
          </p>
          <h2 className="font-display mt-0.5 text-lg font-black text-white sm:text-xl">
            Giliran{' '}
            <span style={{color: pickingTeam.glowHex}}>
              {pickingTeam.name} ({pickingTeam.symbol})
            </span>{' '}
            memilih amplop!
          </h2>
        </div>

        <button
          type="button"
          onClick={onAutoAssignAll}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span>Bagi Sisa Otomatis</span>
        </button>
      </div>

      <div className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
        {envelopes.map((env) => {
          const isClaimed = state.claimedEnvelopeIds.includes(env.envelopeId);
          const owner = state.teams.find((t) =>
            isWajib
              ? t.assignedWajibEnvelopeId === env.envelopeId
              : t.assignedLemparanEnvelopeId === env.envelopeId,
          );
          return (
            <button
              key={env.envelopeId}
              type="button"
              disabled={isClaimed}
              onClick={() => onSelectEnvelope(pickingTeam.id, env.envelopeId)}
              className={`group flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-3 py-3 text-center transition-all ${
                isClaimed
                  ? 'cursor-not-allowed border-white/10 bg-white/5 opacity-60'
                  : 'border-[#F59E0B]/70 bg-[#1A2542] shadow-lg hover:-translate-y-0.5 hover:border-[#FDE047] hover:bg-[#23335A]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {isClaimed ? (
                  <Lock className="h-4 w-4 text-slate-400" />
                ) : (
                  <MailOpen className="h-5 w-5 text-[#FBBF24]" />
                )}
                <span className="font-display text-lg font-black text-white">
                  Amplop {env.letter}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-slate-300">
                {isClaimed && owner
                  ? `Dipilih ${owner.name}`
                  : `${env.questions.length} soal seragam`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
