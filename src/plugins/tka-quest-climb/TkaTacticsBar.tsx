import React from 'react';
import {Clock3, Lightbulb, Scissors} from 'lucide-react';
import {MathTextRenderer} from '../../sdk';
import {
  TKA_TACTIC_5050_LIMIT,
  TKA_TACTIC_SOROT_LIMIT,
  canParkBackupPost,
  canUseTactic5050,
  canUseTacticSorotMetode,
  getActiveTkaQuestion,
  isTacticsEligible,
  resolveActivePlayMode,
  type TkaGameState,
} from './engine';

interface TkaTacticsBarProps {
  state: TkaGameState;
  onUse5050: () => void;
  onUseSorotMetode: () => void;
  onUsePosCadangan: () => void;
}

export const TkaTacticsBar: React.FC<TkaTacticsBarProps> = ({
  state,
  onUse5050,
  onUseSorotMetode,
  onUsePosCadangan,
}) => {
  // Explicitly hidden on Tryout Resmi, Lawan Bot Rival, and Duel Regu!
  if (
    state.config.gameMode !== 'ekspedisi' ||
    resolveActivePlayMode(state.config) !== 'solo'
  ) {
    return null;
  }

  const activeQuestion = getActiveTkaQuestion(state);
  if (!activeQuestion) return null;

  const eligibleBase = isTacticsEligible(state);
  const check5050 = canUseTactic5050(state);
  const checkSorot = canUseTacticSorotMetode(state);
  const checkBackup = canParkBackupPost(state);
  const hint = state.revealedHintsByQ[activeQuestion.id];

  const rem5050 = Math.max(0, TKA_TACTIC_5050_LIMIT - state.tactic5050UsedCount);
  const remSorot = Math.max(0, TKA_TACTIC_SOROT_LIMIT - state.tacticSorotUsedCount);

  return (
    <div data-testid="tka-tactics-bar" className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-[#475569]">Kartu Taktik:</span>

        {/* 1. ✂️ 50:50 */}
        <button
          type="button"
          data-testid="tka-tactic-5050"
          disabled={!eligibleBase || !check5050.allowed}
          title={check5050.reason ?? 'Eliminasi separuh pengecoh / kunci 1 sub-item'}
          onClick={onUse5050}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#1E293B] transition-colors hover:border-[#1D4ED8] hover:bg-[#EFF6FF] disabled:cursor-not-allowed disabled:border-[#E2E8F0] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] whitespace-nowrap"
        >
          <Scissors className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
          <span>50:50</span>
          <span className="tabular-nums text-[11px] opacity-75">({rem5050}/2)</span>
        </button>

        {/* 2. 💡 Sorot Metode */}
        <button
          type="button"
          data-testid="tka-tactic-sorot"
          disabled={!eligibleBase || !checkSorot.allowed}
          title={checkSorot.reason ?? 'Buka petunjuk metode langkah penyelesaian'}
          onClick={onUseSorotMetode}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#1E293B] transition-colors hover:border-[#D97706] hover:bg-[#FFFBEB] disabled:cursor-not-allowed disabled:border-[#E2E8F0] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] whitespace-nowrap"
        >
          <Lightbulb className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
          <span>Sorot Metode</span>
          <span className="tabular-nums text-[11px] opacity-75">({remSorot}/2)</span>
        </button>

        {/* 3. ⏸️ Pos Cadangan */}
        <button
          type="button"
          data-testid="tka-tactic-backup"
          disabled={!eligibleBase || !checkBackup.allowed}
          title={checkBackup.reason ?? 'Parkir soal ini ke akhir antrean pos'}
          onClick={onUsePosCadangan}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#1E293B] transition-colors hover:border-[#0284C7] hover:bg-[#F0F9FF] disabled:cursor-not-allowed disabled:border-[#E2E8F0] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] whitespace-nowrap"
        >
          <Clock3 className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
          <span>Pos Cadangan</span>
        </button>
      </div>

      {/* Safe Anti-Leak Method Hint Box */}
      {hint && (
        <div
          data-testid="tka-sorot-hint-box"
          className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2.5 text-xs leading-relaxed text-[#78350F]"
        >
          <div className="flex items-start gap-2">
            <Lightbulb
              className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 break-words">
              <span className="font-bold">Petunjuk Metode: </span>
              <MathTextRenderer text={hint.text} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
