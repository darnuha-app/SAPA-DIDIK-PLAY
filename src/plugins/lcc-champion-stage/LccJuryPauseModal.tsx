import React, {useState} from 'react';
import {
  Flag,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import type {LccMatchState} from './engine';

export interface LccJuryPauseModalProps {
  state: LccMatchState;
  sfxMuted: boolean;
  reducedMotion: boolean;
  onResume: () => void;
  onApplyJuryCorrection: (input: {
    teamId: string;
    delta: number;
    reason: string;
  }) => void;
  onToggleSfx: () => void;
  onToggleReducedMotion: () => void;
  onBackToLobby: () => void;
  onFinishEarly: () => void;
}

const QUICK_DELTAS = [-100, -50, 50, 75, 100] as const;

/**
 * Broadcast Pause Menu + Official `[🔧 Koreksi Skor Juri]` Audit Panel.
 */
export const LccJuryPauseModal: React.FC<LccJuryPauseModalProps> = ({
  state,
  sfxMuted,
  reducedMotion,
  onResume,
  onApplyJuryCorrection,
  onToggleSfx,
  onToggleReducedMotion,
  onBackToLobby,
  onFinishEarly,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    state.teams[0]?.id ?? '',
  );
  const [reason, setReason] = useState<string>('');
  const [customDelta, setCustomDelta] = useState<string>('');

  const handleApply = (delta: number) => {
    if (!selectedTeamId || !Number.isFinite(delta) || delta === 0) return;
    onApplyJuryCorrection({
      teamId: selectedTeamId,
      delta,
      reason: reason.trim() || 'Penyesuaian skor resmi Dewan Juri',
    });
    setReason('');
    setCustomDelta('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu Jeda dan Koreksi Skor Juri"
      data-testid="lcc-jury-pause-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040914]/90 p-3 sm:p-5"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#22D3EE]/35 bg-[#0B1730] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <p className="text-[11px] font-extrabold tracking-widest text-[#FBBF24] uppercase">
              MEJA PANITIA &amp; DEWAN JURI
            </p>
            <h2 className="font-display text-lg font-black text-white">
              Pertandingan Dijeda
            </h2>
          </div>
          <button
            type="button"
            onClick={onResume}
            aria-label="Tutup menu jeda"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResume}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#22D3EE] px-4 text-sm font-black text-[#051020] hover:bg-[#67E8F9]"
            >
              <Play className="h-4 w-4" />
              <span>Lanjutkan Pertandingan</span>
            </button>
            <button
              type="button"
              onClick={onToggleSfx}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-100 hover:bg-white/15"
            >
              {sfxMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              <span>{sfxMuted ? 'Suara Mati' : 'Suara Aktif'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleReducedMotion}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-100 hover:bg-white/15"
            >
              <Sparkles className="h-4 w-4" />
              <span>{reducedMotion ? 'Animasi Ringan' : 'Animasi Penuh'}</span>
            </button>
          </div>

          {/* Official Jury Score Correction Panel */}
          <div className="space-y-3 rounded-xl border border-[#F59E0B]/35 bg-[#081124] p-4">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[#FBBF24]" />
              <h3 className="text-sm font-extrabold text-white">
                Koreksi Skor Darurat Dewan Juri
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="lcc-jury-team-select"
                  className="text-xs font-semibold text-slate-300"
                >
                  Pilih Tim
                </label>
                <select
                  id="lcc-jury-team-select"
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0E1E3E] px-3 text-xs font-bold text-white"
                >
                  {state.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.symbol} {t.name} (Skor: {t.score})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="lcc-jury-reason"
                  className="text-xs font-semibold text-slate-300"
                >
                  Alasan Koreksi (Opsional)
                </label>
                <input
                  id="lcc-jury-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Misal: Jawaban lisan diterima juri"
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0E1E3E] px-3 text-xs text-white placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_DELTAS.map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => handleApply(delta)}
                  className={`min-h-[38px] rounded-lg px-3 font-mono text-xs font-extrabold tabular-nums ${
                    delta > 0
                      ? 'bg-emerald-600/85 text-white hover:bg-emerald-500'
                      : 'bg-rose-600/80 text-white hover:bg-rose-500'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={customDelta}
                  onChange={(e) => setCustomDelta(e.target.value)}
                  placeholder="Kustom"
                  aria-label="Nilai koreksi kustom"
                  className="h-[38px] w-20 rounded-lg border border-white/15 bg-[#0E1E3E] px-2 font-mono text-xs text-white"
                />
                <button
                  type="button"
                  disabled={!customDelta || Number(customDelta) === 0}
                  onClick={() => handleApply(Number(customDelta))}
                  className="min-h-[38px] rounded-lg bg-[#F59E0B] px-3 text-xs font-black text-[#120C02] disabled:opacity-40"
                >
                  Terapkan
                </button>
              </div>
            </div>

            {/* Transparent Audit Trail */}
            {state.juryLogs.length > 0 && (
              <div className="border-t border-white/10 pt-2.5">
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Catatan Audit Koreksi ({state.juryLogs.length})
                </p>
                <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto text-xs text-slate-200">
                  {state.juryLogs.map((log) => (
                    <li
                      key={log.id}
                      className="flex items-center justify-between gap-2 rounded bg-white/5 px-2.5 py-1"
                    >
                      <span className="truncate">
                        <strong>{log.teamName}</strong> · {log.reason}
                      </span>
                      <span
                        className={`shrink-0 font-mono font-bold tabular-nums ${
                          log.delta > 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {log.delta > 0 ? `+${log.delta}` : log.delta}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Footer Secondary Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onBackToLobby}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-bold text-slate-200 hover:bg-white/15"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Kembali ke Lobby LCC</span>
            </button>
            <button
              type="button"
              onClick={onFinishEarly}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3.5 text-xs font-bold text-[#FDE68A] hover:bg-[#F59E0B]/25"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Akhiri &amp; Tampilkan Podium</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
