import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  Copy,
  Dices,
  Download,
  Globe,
  Info,
  Play,
  Plus,
  Save,
  Shuffle,
  Sparkles,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_LABELS,
  type BotDifficulty,
  type OnlineMatchState,
  type PlayMode,
  type QuestionPackRecord,
} from '../../sdk';
import {
  LCC_TEAM_PALETTE,
  clampLccTimerSeconds,
  type AnswerMethod,
  type BuzzerOpenMode,
  type LccMatchConfig,
  type LccTimerMode,
  type LemparanPoints,
  type LemparanRule,
  type MembersPerTeam,
  type RebutanPenalty,
  type StudioThemeId,
  type WajibTurnOrder,
} from './engine';
import {
  ENVELOPE_LETTERS,
  MATCH_SCALES,
  formatLccPackOptionLabel,
  isPackCompatibleWithLcc,
  loadLccCommitteePreset,
  saveLccCommitteePreset,
  type BuiltLccMatchDecks,
  type MatchScaleId,
} from './multiPackLoader';
import {STUDIO_THEME_IDS, STUDIO_THEME_PALETTES} from './lccStageMath';
import type {LccStageTeamSnapshot} from './lccStageScene';
import {LccOnlineRoomPanel} from './LccOnlineRoomPanel';
import {LccStageViewport} from './LccStageViewport';

export interface LccLobbyProps {
  config: LccMatchConfig;
  sourceMode: 'auto_split' | 'official_envelopes';
  wajibPackIds: string[];
  lemparanPackIds: string[];
  rebutanPackId: string | null;
  packValidCounts?: Readonly<Record<string, number>>;
  envelopesShuffled?: boolean;
  activePack?: QuestionPackRecord | null;
  availablePacks: QuestionPackRecord[];
  previewDecks: BuiltLccMatchDecks | null;
  loadingPacks: boolean;
  isOnline: boolean;
  sfxMuted: boolean;
  reducedMotion: boolean;
  onConfigChange: (updater: (prev: LccMatchConfig) => LccMatchConfig) => void;
  onSourceModeChange: (mode: 'auto_split' | 'official_envelopes') => void;
  onEnvelopePacksChange: (next: {
    wajibPackIds?: string[];
    lemparanPackIds?: string[];
    rebutanPackId?: string | null;
  }) => void;
  onAutoFillDistinctPacks?: () => void;
  onUniformActivePack?: () => void;
  onShuffleEnvelopes: () => void;
  onSelectActivePack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  onToggleSfx: () => void;
  onToggleReducedMotion: () => void;
  onStartMatch: () => void;
  onExitToHub?: () => void;
  onlineDisplayName: string;
  onlineState: OnlineMatchState | null;
  onlineBusy: boolean;
  onlineError: string | null;
  onOnlineDisplayNameChange: (next: string) => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
  onQuickMatchOnline: () => void;
  onToggleOnlineReady: (ready: boolean) => void;
  onHostStartOnlineMatch: () => void;
  onLeaveOnlineRoom: () => void;
  onPlayOfflineBotFallback: () => void;
}

const MODE_OPTIONS: Array<{
  id: PlayMode;
  label: string;
  desc: string;
  icon: React.FC<{className?: string}>;
}> = [
  {
    id: 'local_teams',
    label: 'Lomba Panggung',
    desc: '3–7 Tim · IFP / Proyektor',
    icon: Users,
  },
  {
    id: 'solo',
    label: 'Latihan Solo',
    desc: '1 Peserta · 3 Babak',
    icon: User,
  },
  {
    id: 'vs_bot',
    label: 'Adu Bot AI',
    desc: 'Lawan 2–6 Tim Bot',
    icon: Bot,
  },
  {
    id: 'online_match',
    label: 'Duel Online',
    desc: '2 Podium · Kode 6 Digit',
    icon: Globe,
  },
];

/**
 * Full Committee & Player Studio Lobby for Panggung Juara Cerdas Cermat 3D!
 */
export const LccLobby: React.FC<LccLobbyProps> = ({
  config,
  sourceMode,
  wajibPackIds,
  lemparanPackIds,
  rebutanPackId,
  packValidCounts,
  envelopesShuffled = false,
  activePack,
  availablePacks,
  previewDecks,
  loadingPacks,
  isOnline,
  sfxMuted,
  reducedMotion,
  onConfigChange,
  onSourceModeChange,
  onEnvelopePacksChange,
  onAutoFillDistinctPacks,
  onUniformActivePack,
  onShuffleEnvelopes,
  onSelectActivePack,
  onCreateNewPack,
  onToggleSfx,
  onToggleReducedMotion,
  onStartMatch,
  onExitToHub,
  onlineDisplayName,
  onlineState,
  onlineBusy,
  onlineError,
  onOnlineDisplayNameChange,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickMatchOnline,
  onToggleOnlineReady,
  onHostStartOnlineMatch,
  onLeaveOnlineRoom,
  onPlayOfflineBotFallback,
}) => {
  const [showAdvancedRules, setShowAdvancedRules] = useState<boolean>(false);
  const [presetToast, setPresetToast] = useState<string | null>(null);
  const [wajibSecDraft, setWajibSecDraft] = useState<string>(
    String(config.wajibTimerSeconds),
  );
  const [rebutanSecDraft, setRebutanSecDraft] = useState<string>(
    String(config.rebutanTimerSeconds),
  );

  React.useEffect(() => {
    setWajibSecDraft(String(config.wajibTimerSeconds));
  }, [config.wajibTimerSeconds]);

  React.useEffect(() => {
    setRebutanSecDraft(String(config.rebutanTimerSeconds));
  }, [config.rebutanTimerSeconds]);

  const theme = STUDIO_THEME_PALETTES[config.studioTheme];
  const hasSavedPreset = useMemo(() => Boolean(loadLccCommitteePreset()), []);

  const previewTeams: LccStageTeamSnapshot[] = useMemo(() => {
    const count = Math.max(1, Math.min(7, config.teamCount));
    return Array.from({length: count}).map((_, idx) => {
      const pal = LCC_TEAM_PALETTE[idx % LCC_TEAM_PALETTE.length];
      const customName = config.teamNames?.[idx]?.trim();
      const defaultName =
        config.playMode === 'solo'
          ? 'Peserta Solo'
          : config.playMode === 'vs_bot' && idx === 0
            ? 'Tim Kamu'
            : config.playMode === 'vs_bot'
              ? `Bot ${pal.defaultName.replace('Regu ', '')}`
              : config.playMode === 'online_match'
                ? idx === 0
                  ? 'Tim Kamu'
                  : 'Tim Lawan'
                : pal.defaultName;
      return {
        id: `preview_team_${idx + 1}`,
        slotNumber: idx + 1,
        name: customName || defaultName,
        score: 0,
        colorHex: pal.hex,
        status: idx === 0 ? 'ready' : 'idle',
      };
    });
  }, [config.playMode, config.teamCount, config.teamNames]);

  const canStart =
    !loadingPacks &&
    previewDecks !== null &&
    previewDecks.totalQuestionsPrepared > 0 &&
    !previewDecks.warnings.some((w) => w.severity === 'error');

  const supportsOfficialEnvelopes =
    config.playMode === 'local_teams' || config.playMode === 'vs_bot';
  const compatiblePackCount = useMemo(
    () =>
      availablePacks.filter((p) =>
        isPackCompatibleWithLcc(p, packValidCounts?.[p.id]),
      ).length,
    [availablePacks, packValidCounts],
  );
  const sortedPacks = useMemo(() => {
    return [...availablePacks].sort((a, b) => {
      const aOk = isPackCompatibleWithLcc(a, packValidCounts?.[a.id]) ? 1 : 0;
      const bOk = isPackCompatibleWithLcc(b, packValidCounts?.[b.id]) ? 1 : 0;
      return bOk - aOk;
    });
  }, [availablePacks, packValidCounts]);

  const handlePlayModeSelect = (playMode: PlayMode) => {
    onConfigChange((prev) => ({
      ...prev,
      playMode,
      teamCount:
        playMode === 'solo'
          ? 1
          : playMode === 'online_match'
            ? 2
            : Math.max(3, Math.min(7, prev.teamCount < 3 ? 3 : prev.teamCount)),
      membersPerTeam:
        playMode === 'solo'
          ? 1
          : playMode === 'online_match'
            ? 2
            : prev.membersPerTeam,
      scaleId:
        playMode === 'online_match'
          ? 'online_mini'
          : prev.scaleId === 'online_mini'
            ? 'standar'
            : prev.scaleId,
      enableStageEnvelopePick: playMode === 'local_teams',
      answerMethod: playMode === 'local_teams' ? prev.answerMethod : 'screen_click',
    }));
    if (
      playMode !== 'local_teams' &&
      playMode !== 'vs_bot' &&
      sourceMode === 'official_envelopes'
    ) {
      onSourceModeChange('auto_split');
    }
  };

  const handleSavePreset = () => {
    const saved = saveLccCommitteePreset({
      version: 1,
      savedAt: Date.now(),
      teamCount: config.teamCount,
      membersPerTeam: config.membersPerTeam,
      scaleId: config.scaleId,
      sourceMode,
      wajibPackIds: wajibPackIds.slice(0, config.teamCount),
      lemparanPackIds: lemparanPackIds.slice(0, config.teamCount),
      rebutanPackId,
      teamNames: previewTeams.map((t) => t.name),
      timerMode: config.timerMode ?? 'adaptive',
      wajibTimerSeconds: config.wajibTimerSeconds,
      rebutanTimerSeconds: config.rebutanTimerSeconds,
    });
    setPresetToast(
      saved
        ? 'Preset panitia & pengaturan timer tersimpan aman di perangkat ini.'
        : 'Gagal menyimpan preset (penyimpanan lokal dibatasi).',
    );
    window.setTimeout(() => setPresetToast(null), 2800);
  };

  const handleLoadPreset = () => {
    const preset = loadLccCommitteePreset();
    if (!preset) {
      setPresetToast('Belum ada preset panitia yang tersimpan.');
      window.setTimeout(() => setPresetToast(null), 2400);
      return;
    }
    onConfigChange((prev) => ({
      ...prev,
      playMode: 'local_teams',
      teamCount: Math.max(3, Math.min(7, preset.teamCount)),
      membersPerTeam: preset.membersPerTeam,
      scaleId: preset.scaleId,
      teamNames: preset.teamNames,
      timerMode: preset.timerMode ?? prev.timerMode,
      wajibTimerSeconds: preset.wajibTimerSeconds ?? prev.wajibTimerSeconds,
      rebutanTimerSeconds:
        preset.rebutanTimerSeconds ?? prev.rebutanTimerSeconds,
    }));
    onSourceModeChange(preset.sourceMode);
    onEnvelopePacksChange({
      wajibPackIds: preset.wajibPackIds,
      lemparanPackIds: preset.lemparanPackIds,
      rebutanPackId: preset.rebutanPackId,
    });
    setPresetToast('Preset panitia berhasil dimuat!');
    window.setTimeout(() => setPresetToast(null), 2400);
  };

  return (
    <div
      data-testid="lcc-lobby-root"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto text-white"
      style={{backgroundColor: theme.backgroundHex}}
    >
      {/* Live 3D Broadcast Studio Header Preview */}
      <div className="relative h-[195px] w-full shrink-0 border-b border-white/10 sm:h-[235px] lg:h-[260px]">
        <LccStageViewport
          themeId={config.studioTheme}
          roundId="wajib"
          phase="question_active"
          membersPerTeam={config.membersPerTeam}
          teams={previewTeams}
          activeTeamIndex={null}
          winnerTeamIndex={null}
          buzzerOpen={false}
          reducedMotion={reducedMotion}
          celebrationNonce={0}
          wallHeadline="STUDIO SIARAN LCC 3D"
          wallSubtitle={`${config.teamCount} PODIUM · ${config.membersPerTeam} PESERTA/TIM · ${theme.label.toUpperCase()}`}
        />

        {/* Minimal Top Utility Strip over Studio Preview */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div
            className="pointer-events-auto rounded-xl border px-3 py-1.5"
            style={{
              backgroundColor: 'rgba(6, 13, 28, 0.88)',
              borderColor: `${theme.primaryNeonHex}44`,
            }}
          >
            <h1 className="font-display text-sm font-black tracking-tight text-white sm:text-base">
              Panggung Juara Cerdas Cermat 3D!
            </h1>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleReducedMotion}
              aria-label="Toggle kurangi animasi"
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 px-2.5 text-xs font-bold text-slate-100"
              style={{
                backgroundColor: reducedMotion
                  ? 'rgba(245, 158, 11, 0.28)'
                  : 'rgba(6, 13, 28, 0.88)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {reducedMotion ? 'Animasi Ringan' : 'Animasi Penuh'}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleSfx}
              aria-label={sfxMuted ? 'Aktifkan suara' : 'Bisukan suara'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-100"
              style={{backgroundColor: 'rgba(6, 13, 28, 0.88)'}}
            >
              {sfxMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            {onExitToHub && (
              <button
                type="button"
                onClick={onExitToHub}
                className="min-h-[36px] rounded-lg border border-white/15 px-3 text-xs font-bold text-white"
                style={{backgroundColor: 'rgba(6, 13, 28, 0.88)'}}
              >
                Kembali
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Lobby Configurator Body */}
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3.5 py-4 sm:px-6 sm:py-5">
        {/* 1. Play Mode Selector */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold tracking-wider text-slate-300 uppercase">
              1. Pilih Mode Pertandingan
            </h2>
            {!isOnline && config.playMode === 'online_match' && (
              <span className="text-xs font-bold text-amber-300">
                Sedang offline — Duel berjalan otomatis lawan Bot AI
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = config.playMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePlayModeSelect(opt.id)}
                  className={`flex min-h-[68px] flex-col items-start justify-center rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[#22D3EE] bg-[#102647] text-white'
                      : 'border-white/12 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#22D3EE]' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-xs font-extrabold sm:text-sm">
                      {opt.label}
                    </span>
                  </div>
                  <span className="mt-1 text-[11px] font-medium text-slate-400">
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Podiums, Members, Scale & Studio Theme */}
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Team & Member Setup */}
          <div className="space-y-3 rounded-2xl border border-white/12 bg-[#0B1730] p-4">
            <h2 className="text-xs font-extrabold tracking-wider text-slate-300 uppercase">
              2. Podium &amp; Peserta
            </h2>

            {(config.playMode === 'local_teams' ||
              config.playMode === 'vs_bot') && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Jumlah Tim di Panggung
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
                  {[3, 4, 5, 6, 7].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() =>
                        onConfigChange((prev) => ({...prev, teamCount: cnt}))
                      }
                      className={`h-8 w-8 rounded-md text-xs font-extrabold tabular-nums ${
                        config.teamCount === cnt
                          ? 'bg-[#F59E0B] text-[#090F1E]'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Jumlah Siswa per Podium
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
                {([1, 2, 3] as MembersPerTeam[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      onConfigChange((prev) => ({...prev, membersPerTeam: m}))
                    }
                    className={`min-h-[32px] rounded-md px-3 text-xs font-extrabold ${
                      config.membersPerTeam === m
                        ? 'bg-[#22D3EE] text-[#051020]'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {m} Siswa
                  </button>
                ))}
              </div>
            </div>

            {config.playMode === 'vs_bot' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Tingkat Kecerdasan Bot AI
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
                  {BOT_DIFFICULTIES.map((diff: BotDifficulty) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() =>
                        onConfigChange((prev) => ({
                          ...prev,
                          botDifficulty: diff,
                        }))
                      }
                      className={`min-h-[32px] rounded-md px-2.5 text-xs font-bold ${
                        config.botDifficulty === diff
                          ? 'bg-[#F59E0B] text-[#090F1E]'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {BOT_DIFFICULTY_LABELS[diff]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Friendly Latihan Solo Guide & Quick Relaxed Toggle */}
            {config.playMode === 'solo' && (
              <div
                data-testid="lcc-solo-guide"
                className="space-y-2 rounded-xl border border-[#22D3EE]/30 bg-[#071630] p-3"
              >
                <p className="text-xs font-extrabold text-[#67E8F9]">
                  Panduan Latihan Solo (1 Peserta · 3 Babak)
                </p>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Kamu akan menjawab soal Babak Wajib, Lemparan, dan Rebutan
                  secara mandiri. Ingin berlatih santai tanpa takut kehabisan
                  detik? Aktifkan mode Tanpa Timer di bawah ini.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      onConfigChange((prev) => ({
                        ...prev,
                        timerMode: 'unlimited',
                      }))
                    }
                    className={`min-h-[32px] rounded-lg px-3 text-xs font-bold transition-colors ${
                      (config.timerMode ?? 'adaptive') === 'unlimited'
                        ? 'bg-emerald-400 text-[#041811]'
                        : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    Latihan Santai (Tanpa Timer)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onConfigChange((prev) => ({
                        ...prev,
                        timerMode: 'adaptive',
                      }))
                    }
                    className={`min-h-[32px] rounded-lg px-3 text-xs font-bold transition-colors ${
                      (config.timerMode ?? 'adaptive') !== 'unlimited'
                        ? 'bg-[#22D3EE] text-[#051020]'
                        : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    Simulasi Lomba (Pakai Timer)
                  </button>
                </div>
              </div>
            )}

            {/* Editable Team Names for Local Teams */}
            {config.playMode === 'local_teams' && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-semibold text-slate-400">
                  Nama Regu / Tim (Opsional)
                </span>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {previewTeams.map((team, idx) => (
                    <div
                      key={team.id}
                      className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#071124] px-2 py-1"
                    >
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-black text-white"
                        style={{backgroundColor: team.colorHex}}
                      >
                        {team.slotNumber}
                      </span>
                      <input
                        type="text"
                        maxLength={18}
                        value={config.teamNames?.[idx] ?? ''}
                        placeholder={team.name}
                        aria-label={`Nama Tim ${team.slotNumber}`}
                        onChange={(e) => {
                          const val = e.target.value;
                          onConfigChange((prev) => {
                            const nextNames = Array.from({
                              length: prev.teamCount,
                            }).map((_, i) =>
                              i === idx ? val : (prev.teamNames?.[i] ?? ''),
                            );
                            return {...prev, teamNames: nextNames};
                          });
                        }}
                        className="min-w-0 flex-1 bg-transparent text-xs font-bold text-white placeholder:text-slate-400 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Scale, Answer Method & Studio Theme */}
          <div className="space-y-3 rounded-2xl border border-white/12 bg-[#0B1730] p-4">
            <h2 className="text-xs font-extrabold tracking-wider text-slate-300 uppercase">
              3. Skala, Metode &amp; Tema Studio
            </h2>

            {config.playMode !== 'online_match' && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">
                  Skala Pertandingan
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['kilat', 'standar', 'penuh'] as MatchScaleId[]).map(
                    (scaleId) => {
                      const active = config.scaleId === scaleId;
                      return (
                        <button
                          key={scaleId}
                          type="button"
                          onClick={() =>
                            onConfigChange((prev) => ({...prev, scaleId}))
                          }
                          className={`min-h-[42px] rounded-xl border px-2 py-1.5 text-center text-xs font-extrabold ${
                            active
                              ? 'border-[#22D3EE] bg-[#22D3EE]/20 text-white'
                              : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {MATCH_SCALES[scaleId].shortLabel}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
            )}

            {config.playMode === 'local_teams' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Metode Menjawab
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
                  {(
                    [
                      {id: 'screen_click', label: 'Klik di Layar'},
                      {id: 'jury_oral', label: 'Lisan Juri/MC'},
                    ] as Array<{id: AnswerMethod; label: string}>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onConfigChange((prev) => ({
                          ...prev,
                          answerMethod: m.id,
                        }))
                      }
                      className={`min-h-[32px] rounded-md px-2.5 text-xs font-bold ${
                        config.answerMethod === m.id
                          ? 'bg-[#22D3EE] text-[#051020]'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Tema Studio 3D
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
                {STUDIO_THEME_IDS.map((tId: StudioThemeId) => {
                  const t = STUDIO_THEME_PALETTES[tId];
                  const active = config.studioTheme === tId;
                  return (
                    <button
                      key={tId}
                      type="button"
                      onClick={() =>
                        onConfigChange((prev) => ({
                          ...prev,
                          studioTheme: tId,
                        }))
                      }
                      className="min-h-[32px] rounded-md px-2.5 text-xs font-bold transition-colors"
                      style={{
                        backgroundColor: active
                          ? t.primaryNeonHex
                          : 'transparent',
                        color: active ? '#051020' : '#CBD5E1',
                      }}
                    >
                      {t.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Timer Mode & Custom Seconds per Soal */}
            <div className="space-y-2 border-t border-white/10 pt-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Mode Waktu Menjawab
                </span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/5 p-1">
                  {(
                    [
                      {id: 'adaptive', label: 'Adaptif'},
                      {id: 'custom', label: 'Isi Sendiri'},
                      {id: 'unlimited', label: 'Tanpa Timer'},
                    ] as Array<{id: LccTimerMode; label: string}>
                  ).map((tm) => {
                    const active = (config.timerMode ?? 'adaptive') === tm.id;
                    return (
                      <button
                        key={tm.id}
                        type="button"
                        onClick={() =>
                          onConfigChange((prev) => ({
                            ...prev,
                            timerMode: tm.id,
                          }))
                        }
                        className={`min-h-[30px] rounded-md px-2.5 text-xs font-bold ${
                          active
                            ? 'bg-[#22D3EE] text-[#051020]'
                            : 'text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {tm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(config.timerMode ?? 'adaptive') === 'unlimited' ? (
                <p className="rounded-lg border border-emerald-400/25 bg-emerald-950/35 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200">
                  Mode santai aktif: waktu tidak habis otomatis. Panitia atau
                  peserta menjawab dengan tenang tanpa tekanan detik.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {/* Wajib & Lemparan Seconds */}
                  <div className="rounded-xl border border-white/10 bg-[#071124] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="lcc-wajib-seconds-input"
                        className="text-[11px] font-bold text-[#67E8F9]"
                      >
                        Wajib &amp; Lemparan (detik)
                      </label>
                      <input
                        id="lcc-wajib-seconds-input"
                        type="number"
                        min={5}
                        max={300}
                        value={wajibSecDraft}
                        onChange={(e) => {
                          const rawStr = e.target.value;
                          setWajibSecDraft(rawStr);
                          const parsed = Number(rawStr);
                          if (
                            rawStr.trim() !== '' &&
                            Number.isFinite(parsed) &&
                            parsed >= 5
                          ) {
                            onConfigChange((prev) => ({
                              ...prev,
                              wajibTimerSeconds: clampLccTimerSeconds(
                                parsed,
                                prev.wajibTimerSeconds,
                              ),
                            }));
                          }
                        }}
                        onBlur={() => {
                          const parsed = Number(wajibSecDraft);
                          const clamped = clampLccTimerSeconds(
                            wajibSecDraft.trim() === '' || !Number.isFinite(parsed)
                              ? config.wajibTimerSeconds
                              : parsed,
                            config.wajibTimerSeconds,
                          );
                          setWajibSecDraft(String(clamped));
                          onConfigChange((prev) => ({
                            ...prev,
                            wajibTimerSeconds: clamped,
                          }));
                        }}
                        className="h-8 w-16 rounded-lg border border-white/20 bg-[#0E1E3E] px-2 text-center font-mono text-xs font-extrabold tabular-nums text-white"
                      />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {[15, 20, 30, 45, 60].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() =>
                            onConfigChange((prev) => ({
                              ...prev,
                              wajibTimerSeconds: sec,
                            }))
                          }
                          className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                            config.wajibTimerSeconds === sec
                              ? 'bg-[#22D3EE] text-[#051020]'
                              : 'bg-white/10 text-slate-300 hover:bg-white/20'
                          }`}
                        >
                          {sec}d
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Rebutan & Tie-Breaker Seconds */}
                  <div className="rounded-xl border border-white/10 bg-[#071124] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="lcc-rebutan-seconds-input"
                        className="text-[11px] font-bold text-[#FDE68A]"
                      >
                        Rebutan &amp; Penentuan (detik)
                      </label>
                      <input
                        id="lcc-rebutan-seconds-input"
                        type="number"
                        min={5}
                        max={300}
                        value={rebutanSecDraft}
                        onChange={(e) => {
                          const rawStr = e.target.value;
                          setRebutanSecDraft(rawStr);
                          const parsed = Number(rawStr);
                          if (
                            rawStr.trim() !== '' &&
                            Number.isFinite(parsed) &&
                            parsed >= 5
                          ) {
                            onConfigChange((prev) => ({
                              ...prev,
                              rebutanTimerSeconds: clampLccTimerSeconds(
                                parsed,
                                prev.rebutanTimerSeconds,
                              ),
                            }));
                          }
                        }}
                        onBlur={() => {
                          const parsed = Number(rebutanSecDraft);
                          const clamped = clampLccTimerSeconds(
                            rebutanSecDraft.trim() === '' ||
                              !Number.isFinite(parsed)
                              ? config.rebutanTimerSeconds
                              : parsed,
                            config.rebutanTimerSeconds,
                          );
                          setRebutanSecDraft(String(clamped));
                          onConfigChange((prev) => ({
                            ...prev,
                            rebutanTimerSeconds: clamped,
                          }));
                        }}
                        className="h-8 w-16 rounded-lg border border-white/20 bg-[#0E1E3E] px-2 text-center font-mono text-xs font-extrabold tabular-nums text-white"
                      />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {[8, 12, 15, 20, 30].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() =>
                            onConfigChange((prev) => ({
                              ...prev,
                              rebutanTimerSeconds: sec,
                            }))
                          }
                          className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                            config.rebutanTimerSeconds === sec
                              ? 'bg-[#F59E0B] text-[#090F1E]'
                              : 'bg-white/10 text-slate-300 hover:bg-white/20'
                          }`}
                        >
                          {sec}d
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-400">
                {(config.timerMode ?? 'adaptive') === 'custom'
                  ? 'Semua soal memakai persis jumlah detik di atas. Panitia tetap bisa menjeda waktu di panggung.'
                  : (config.timerMode ?? 'adaptive') === 'adaptive'
                    ? 'Otomatis menambah waktu untuk soal kelompok/urutan panjang. Panitia bisa menjeda timer kapan saja.'
                    : 'Gunakan tombol Jeda / Juri di panggung kapan saja jika ingin memberi jeda atau koreksi skor.'}
              </p>
            </div>
          </div>
        </section>

        {/* Online 6-Digit Room & Quick Match Configurator (Duel Online Mode) */}
        {config.playMode === 'online_match' && (
          <LccOnlineRoomPanel
            isOnline={isOnline}
            displayName={onlineDisplayName}
            onlineState={onlineState}
            onlineBusy={onlineBusy}
            onlineError={onlineError}
            canStartMatch={canStart}
            onDisplayNameChange={onOnlineDisplayNameChange}
            onCreateRoom={onCreateOnlineRoom}
            onJoinRoom={onJoinOnlineRoom}
            onQuickMatch={onQuickMatchOnline}
            onToggleReady={onToggleOnlineReady}
            onHostStartMatch={onHostStartOnlineMatch}
            onLeaveRoom={onLeaveOnlineRoom}
            onPlayOfflineBotFallback={onPlayOfflineBotFallback}
          />
        )}

        {/* 4. Question Pack Source & Official Multi-Envelope Configurator */}
        <section
          data-testid="lcc-pack-source-section"
          className="space-y-3 rounded-2xl border border-white/12 bg-[#0B1730] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-extrabold tracking-wider text-slate-300 uppercase">
                4. Sumber Paket Soal &amp; Amplop
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {supportsOfficialEnvelopes
                  ? `${compatiblePackCount} paket kompatibel LCC tersedia di Bank Soal.`
                  : 'Pilih paket soal aktif dari Bank Soal untuk latihan atau duel.'}
              </p>
            </div>

            {supportsOfficialEnvelopes && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/5 p-1">
                <button
                  type="button"
                  data-testid="lcc-source-official-btn"
                  onClick={() => onSourceModeChange('official_envelopes')}
                  className={`min-h-[32px] rounded-md px-3 text-xs font-bold ${
                    sourceMode === 'official_envelopes'
                      ? 'bg-[#F59E0B] text-[#090F1E]'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  Pilih per Amplop ({config.teamCount} Wajib + {config.teamCount}{' '}
                  Lemparan + 1 Rebutan)
                </button>
                <button
                  type="button"
                  data-testid="lcc-source-autosplit-btn"
                  onClick={() => onSourceModeChange('auto_split')}
                  className={`min-h-[32px] rounded-md px-3 text-xs font-bold ${
                    sourceMode === 'auto_split'
                      ? 'bg-[#22D3EE] text-[#051020]'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  Auto-Bagi 1 Paket
                </button>
              </div>
            )}
          </div>

          {sourceMode === 'auto_split' || !supportsOfficialEnvelopes ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#071124] p-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-slate-400">
                  Paket Soal Aktif (Dibagi Otomatis ke 3 Babak)
                </p>
                <p className="truncate text-sm font-bold text-white">
                  {activePack ? activePack.title : 'Belum ada paket dipilih'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {availablePacks.length > 0 && onSelectActivePack && (
                  <select
                    aria-label="Pilih paket soal aktif"
                    value={activePack?.id ?? ''}
                    onChange={(e) => onSelectActivePack(e.target.value)}
                    className="min-h-[38px] max-w-[300px] rounded-lg border border-white/15 bg-[#0E1E3E] px-2.5 text-xs font-bold text-white"
                  >
                    {sortedPacks.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatLccPackOptionLabel(p, packValidCounts?.[p.id])}
                      </option>
                    ))}
                  </select>
                )}
                {onCreateNewPack && (
                  <button
                    type="button"
                    onClick={onCreateNewPack}
                    className="flex min-h-[38px] items-center gap-1 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/15 px-3 text-xs font-bold text-[#67E8F9] hover:bg-[#22D3EE]/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Buat Paket</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              data-testid="lcc-official-envelopes-panel"
              className="space-y-3 rounded-xl border border-[#F59E0B]/35 bg-[#071124] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold text-[#FDE68A]">
                    Konfigurator Amplop Resmi ({config.teamCount} Paket Wajib +{' '}
                    {config.teamCount} Paket Lemparan + 1 Paket Rebutan)
                  </span>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Pilih paket terpisah dari Bank Soal agar bobot &amp; tingkat
                    kesulitan setiap tim seimbang.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {onAutoFillDistinctPacks && (
                    <button
                      type="button"
                      data-testid="lcc-autofill-distinct-btn"
                      onClick={() => {
                        onAutoFillDistinctPacks();
                        setPresetToast(
                          'Slot amplop diisi otomatis dengan paket berbeda yang kompatibel LCC.',
                        );
                        window.setTimeout(() => setPresetToast(null), 2600);
                      }}
                      className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#22D3EE]/35 bg-[#22D3EE]/15 px-2.5 text-xs font-bold text-[#67E8F9] hover:bg-[#22D3EE]/25"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>Isi Berbeda</span>
                    </button>
                  )}
                  {onUniformActivePack && (
                    <button
                      type="button"
                      onClick={() => {
                        onUniformActivePack();
                        setPresetToast(
                          'Semua amplop disamakan ke paket soal aktif.',
                        );
                        window.setTimeout(() => setPresetToast(null), 2400);
                      }}
                      className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-slate-200 hover:bg-white/15"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Samakan Semua</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="lcc-shuffle-envelopes-btn"
                    onClick={() => {
                      onShuffleEnvelopes();
                      const lastLetter =
                        ENVELOPE_LETTERS[
                          Math.max(0, config.teamCount - 1)
                        ] ?? 'C';
                      setPresetToast(
                        `Isi Amplop A–${lastLetter} dikocok acak! Label panggung tetap urut A–${lastLetter}.`,
                      );
                      window.setTimeout(() => setPresetToast(null), 2800);
                    }}
                    className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2.5 text-xs font-bold text-[#FDE68A] hover:bg-[#F59E0B]/25"
                  >
                    <Dices className="h-3.5 w-3.5 text-[#FBBF24]" />
                    <span>Kocok Amplop</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePreset}
                    className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Simpan Preset</span>
                  </button>
                  {hasSavedPreset && (
                    <button
                      type="button"
                      onClick={handleLoadPreset}
                      className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Muat Preset</span>
                    </button>
                  )}
                  {onCreateNewPack && (
                    <button
                      type="button"
                      onClick={onCreateNewPack}
                      className="flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Buat Paket</span>
                    </button>
                  )}
                </div>
              </div>

              {envelopesShuffled && (
                <div className="flex items-center gap-2 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-1.5 text-[11px] font-bold text-[#FDE68A]">
                  <Dices className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Mode Undian Aktif: isi paket di dalam Amplop A–
                    {ENVELOPE_LETTERS[Math.max(0, config.teamCount - 1)] ?? 'C'}{' '}
                    telah dikocok acak dan dirahasiakan hingga dipilih di
                    panggung.
                  </span>
                </div>
              )}

              {presetToast && (
                <p className="text-xs font-bold text-emerald-300">
                  {presetToast}
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Wajib Envelopes */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Amplop Babak 1 · Soal Wajib ({config.teamCount} Paket)
                  </p>
                  {Array.from({length: config.teamCount}).map((_, idx) => (
                    <div key={`wajib-env-${idx}`} className="flex items-center gap-2">
                      <span className="w-16 shrink-0 text-xs font-bold text-[#67E8F9]">
                        Amplop {ENVELOPE_LETTERS[idx]}
                      </span>
                      <select
                        aria-label={`Paket Wajib Amplop ${ENVELOPE_LETTERS[idx]}`}
                        value={wajibPackIds[idx] ?? activePack?.id ?? ''}
                        onChange={(e) => {
                          const next = Array.from({
                            length: config.teamCount,
                          }).map((__, i) =>
                            i === idx
                              ? e.target.value
                              : (wajibPackIds[i] ?? activePack?.id ?? ''),
                          );
                          onEnvelopePacksChange({wajibPackIds: next});
                        }}
                        className="min-h-[34px] min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0E1E3E] px-2 text-xs font-semibold text-white"
                      >
                        {sortedPacks.map((p) => (
                          <option key={p.id} value={p.id}>
                            {formatLccPackOptionLabel(
                              p,
                              packValidCounts?.[p.id],
                            )}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {/* Lemparan Envelopes */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Amplop Babak 2 · Soal Lemparan ({config.teamCount} Paket)
                  </p>
                  {Array.from({length: config.teamCount}).map((_, idx) => (
                    <div
                      key={`lemparan-env-${idx}`}
                      className="flex items-center gap-2"
                    >
                      <span className="w-16 shrink-0 text-xs font-bold text-[#FDE68A]">
                        Amplop {ENVELOPE_LETTERS[idx]}
                      </span>
                      <select
                        aria-label={`Paket Lemparan Amplop ${ENVELOPE_LETTERS[idx]}`}
                        value={lemparanPackIds[idx] ?? activePack?.id ?? ''}
                        onChange={(e) => {
                          const next = Array.from({
                            length: config.teamCount,
                          }).map((__, i) =>
                            i === idx
                              ? e.target.value
                              : (lemparanPackIds[i] ?? activePack?.id ?? ''),
                          );
                          onEnvelopePacksChange({lemparanPackIds: next});
                        }}
                        className="min-h-[34px] min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0E1E3E] px-2 text-xs font-semibold text-white"
                      >
                        {sortedPacks.map((p) => (
                          <option key={p.id} value={p.id}>
                            {formatLccPackOptionLabel(
                              p,
                              packValidCounts?.[p.id],
                            )}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Rebutan Shared Pack */}
              <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
                <span className="text-xs font-bold text-emerald-300">
                  Paket Babak 3 · Rebutan Bersama (1 Paket):
                </span>
                <select
                  aria-label="Paket Rebutan Bersama"
                  value={rebutanPackId ?? activePack?.id ?? ''}
                  onChange={(e) =>
                    onEnvelopePacksChange({rebutanPackId: e.target.value})
                  }
                  className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0E1E3E] px-2.5 text-xs font-semibold text-white"
                >
                  {sortedPacks.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatLccPackOptionLabel(p, packValidCounts?.[p.id])}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Quota Summary & Early Warnings */}
          {previewDecks && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-300">
                <span>
                  Kuota Seragam:{' '}
                  <strong className="text-white">
                    {previewDecks.effectiveWajibQuota} Wajib/tim
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-white">
                    {previewDecks.effectiveLemparanQuota} Lemparan/tim
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-white">
                    {previewDecks.effectiveRebutanCount} Rebutan
                  </strong>
                </span>
              </div>

              {previewDecks.warnings.map((w, idx) => (
                <div
                  key={`${w.code}-${idx}`}
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    w.severity === 'error'
                      ? 'border-rose-400/40 bg-rose-950/60 text-rose-100'
                      : w.severity === 'warning'
                        ? 'border-amber-400/40 bg-amber-950/50 text-amber-100'
                        : 'border-sky-400/30 bg-sky-950/45 text-sky-100'
                  }`}
                >
                  {w.severity === 'info' ? (
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  )}
                  <span>{w.message}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4. Collapsible Official Jury & Round Rules */}
        <section className="rounded-2xl border border-white/12 bg-[#0B1730]">
          <button
            type="button"
            onClick={() => setShowAdvancedRules((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-extrabold tracking-wider text-slate-200 uppercase hover:text-white"
          >
            <span>
              Aturan Babak &amp; Pengaman Panitia (Penalti, Lemparan, Amplop,
              Bel MC)
            </span>
            {showAdvancedRules ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showAdvancedRules && (
            <div className="grid grid-cols-1 gap-3 border-t border-white/10 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* Wajib Rules */}
              <div className="space-y-2 rounded-xl bg-white/5 p-3">
                <p className="text-xs font-extrabold text-[#67E8F9]">
                  Babak 1 · Wajib
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      {id: 'per_team_finish', label: 'Tuntas/Tim'},
                      {id: 'round_robin', label: 'Bergilir 1 Soal'},
                    ] as Array<{id: WajibTurnOrder; label: string}>
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() =>
                        onConfigChange((prev) => ({
                          ...prev,
                          wajibTurnOrder: o.id,
                        }))
                      }
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                        config.wajibTurnOrder === o.id
                          ? 'bg-[#22D3EE] text-[#051020]'
                          : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    checked={config.enableStageEnvelopePick}
                    onChange={(e) =>
                      onConfigChange((prev) => ({
                        ...prev,
                        enableStageEnvelopePick: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#F59E0B]"
                  />
                  <span>Pilih Amplop 3D di Panggung</span>
                </label>
              </div>

              {/* Lemparan Rules */}
              <div className="space-y-2 rounded-xl bg-white/5 p-3">
                <p className="text-xs font-extrabold text-[#FDE68A]">
                  Babak 2 · Lemparan
                </p>
                <select
                  aria-label="Aturan lemparan"
                  value={config.lemparanRule}
                  onChange={(e) =>
                    onConfigChange((prev) => ({
                      ...prev,
                      lemparanRule: e.target.value as LemparanRule,
                    }))
                  }
                  className="min-h-[34px] w-full rounded-lg border border-white/15 bg-[#0E1E3E] px-2 text-xs font-bold text-white"
                >
                  <option value="sequential_1">Lempar Urut Maks 1x</option>
                  <option value="sequential_2">Lempar Urut Maks 2x</option>
                  <option value="sequential_all">Lempar Urut Semua Tim</option>
                  <option value="open_rebutan">Lempar Rebutan Terbuka</option>
                </select>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Poin:</span>
                  {([100, 75, 50] as LemparanPoints[]).map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      onClick={() =>
                        onConfigChange((prev) => ({
                          ...prev,
                          lemparanPoints: pts,
                        }))
                      }
                      className={`rounded-md px-2 py-1 font-mono text-xs font-bold ${
                        config.lemparanPoints === pts
                          ? 'bg-[#F59E0B] text-[#090F1E]'
                          : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      +{pts}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rebutan & Buzzer Safety */}
              <div className="space-y-2 rounded-xl bg-white/5 p-3">
                <p className="text-xs font-extrabold text-emerald-300">
                  Babak 3 · Rebutan &amp; Bel
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Penalti:</span>
                  {([-50, -100, 0] as RebutanPenalty[]).map((pen) => (
                    <button
                      key={pen}
                      type="button"
                      onClick={() =>
                        onConfigChange((prev) => ({
                          ...prev,
                          rebutanPenalty: pen,
                        }))
                      }
                      className={`rounded-md px-2 py-1 font-mono text-xs font-bold ${
                        config.rebutanPenalty === pen
                          ? 'bg-rose-500 text-white'
                          : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {pen === 0 ? '0 (SD)' : pen}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      {id: 'auto_500ms', label: 'Bel Auto 500ms'},
                      {id: 'mc_manual', label: 'MC Buka Bel'},
                    ] as Array<{id: BuzzerOpenMode; label: string}>
                  ).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() =>
                        onConfigChange((prev) => ({
                          ...prev,
                          buzzerOpenMode: b.id,
                        }))
                      }
                      className={`rounded-md px-2 py-1 text-[11px] font-bold ${
                        config.buzzerOpenMode === b.id
                          ? 'bg-[#22D3EE] text-[#051020]'
                          : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    checked={config.allowNegativeScore}
                    onChange={(e) =>
                      onConfigChange((prev) => ({
                        ...prev,
                        allowNegativeScore: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#F59E0B]"
                  />
                  <span>Izinkan skor papan minus sementara</span>
                </label>
              </div>
            </div>
          )}
        </section>

        {/* Primary Launch CTA (Hidden in online_match where Room Panel controls launch) */}
        {config.playMode !== 'online_match' && (
          <div className="flex flex-col items-center gap-2 pb-6 pt-1">
            <button
              type="button"
              data-start="true"
              disabled={!canStart}
              onClick={onStartMatch}
              className="flex min-h-[54px] w-full max-w-md items-center justify-center gap-2.5 rounded-2xl bg-[#F59E0B] px-6 text-base font-black tracking-tight text-[#140B01] shadow-xl transition-transform active:scale-[0.99] hover:bg-[#FBBF24] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                {loadingPacks
                  ? 'Menyiapkan Amplop Soal...'
                  : 'Mulai Siaran Panggung LCC!'}
              </span>
            </button>
            <p className="text-center text-[11px] font-medium text-slate-400">
              Pintasan Keyboard Lomba: 1–7 Bel Tim · B MC Buka Bel · T Jeda
              Timer · Y/N Juri · X Reset Bel · P Jeda
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
