import React, {useEffect} from 'react';
import {
  BookOpen,
  Bot,
  Compass,
  Droplets,
  Play,
  Plus,
  Sparkles,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  BOT_DIFFICULTIES,
  BOT_PROFILES,
  type BotDifficulty,
  type PlayMode,
  type QuestionPackRecord,
} from '../../sdk';
import {
  HOLE_MAP_THEMES,
  HOLE_RING_SKINS,
  type HoleMapTheme,
  type HoleRingSkin,
} from './cityObjects';
import {
  DEFAULT_TEAM_PRESETS,
  HOLE_TIERS,
  type HoleQuizConfig,
} from './engine';

export interface HoleLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks: QuestionPackRecord[];
  compatibleQuestionCount: number;
  waveCount: number;
  config: HoleQuizConfig;
  soundMuted: boolean;
  reducedMotion: boolean;
  childTouchZone: boolean;
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  onChangeConfig: (patch: Partial<HoleQuizConfig>) => void;
  onToggleSound: () => void;
  onToggleReducedMotion: () => void;
  onStartGame: () => void;
}

const MODE_OPTIONS: readonly {
  id: PlayMode;
  label: string;
  desc: string;
}[] = [
  {id: 'solo', label: 'Solo', desc: 'Tantangan mandiri'},
  {id: 'vs_bot', label: 'Lawan Bot AI', desc: 'Balap telan kota'},
  {id: 'local_teams', label: 'Regu Kelas', desc: 'Estafet 2–4 regu'},
];

const HERO_THEME_SURFACE: Record<HoleMapTheme, string> = {
  sunny_city: 'border-[#BAE6FD] from-[#EFF6FF] via-[#F0F9FF] to-[#ECFDF5]',
  safari_beach: 'border-[#FDE68A] from-[#FFFBEB] via-[#FEF3C7] to-[#ECFDF5]',
  cyber_neon: 'border-[#A78BFA] from-[#1E1B4B] via-[#0F172A] to-[#1E293B]',
};

const SKIN_RING_PREVIEW: Record<HoleRingSkin, string> = {
  plasma_blue: 'border-[#0EA5E9] shadow-[0_0_0_2px_rgba(56,189,248,0.35)]',
  galaxy_rainbow: 'border-[#A855F7] shadow-[0_0_0_2px_rgba(244,114,182,0.45)]',
  dragon_gold: 'border-[#F59E0B] shadow-[0_0_0_2px_rgba(250,204,21,0.45)]',
};

export const HoleLobby: React.FC<HoleLobbyProps> = ({
  activePack,
  availablePacks,
  compatibleQuestionCount,
  waveCount,
  config,
  soundMuted,
  reducedMotion,
  childTouchZone,
  onSelectPack,
  onCreateNewPack,
  onChangeConfig,
  onToggleSound,
  onToggleReducedMotion,
  onStartGame,
}) => {
  const canStart = Boolean(activePack) && compatibleQuestionCount > 0;
  const isCyberPreview = config.mapTheme === 'cyber_neon';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!canStart) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canStart, onStartGame]);

  const compatiblePacks = availablePacks.filter((p) =>
    p.supportedTypes.some(
      (t) => t === 'pilihan_ganda' || t === 'boolean' || t === 'group',
    ),
  );

  return (
    <div
      data-testid="hole-lobby"
      className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto bg-[#F8FAFC] p-2.5 sm:p-4 phone-landscape:p-1.5!"
    >
      <div className="my-auto grid w-full max-w-5xl grid-cols-1 gap-3.5 rounded-3xl border-2 border-[#CBD5E1] bg-white p-3.5 shadow-sm sm:p-5 md:grid-cols-12 phone-landscape:grid-cols-12! phone-landscape:gap-2.5! phone-landscape:rounded-2xl! phone-landscape:p-2.5!">
        {/* Left Hero Diorama Preview */}
        <div
          className={`flex flex-col justify-between gap-3 rounded-2xl border bg-gradient-to-br p-4 md:col-span-5 phone-landscape:col-span-5! phone-landscape:gap-2! phone-landscape:p-2.5! ${HERO_THEME_SURFACE[config.mapTheme]}`}
        >
          <div className="space-y-1.5">
            <div
              className={`flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase ${
                isCyberPreview ? 'text-[#38BDF8]' : 'text-[#0369A1]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Aksi Fisika 60fps • Eat &amp; Grow</span>
            </div>
            <h1
              className={`text-2xl font-black tracking-tight sm:text-3xl phone-landscape:text-lg! ${
                isCyberPreview ? 'text-white' : 'text-[#0F172A]'
              }`}
            >
              Lubang Penyerap Raksasa!
            </h1>
            <p
              className={`text-xs leading-relaxed sm:text-sm phone-landscape:text-[11px]! ${
                isCyberPreview ? 'text-[#CBD5E1]' : 'text-[#334155]'
              }`}
            >
              Jawab soal untuk menumbuhkan lubang &amp; mengaktifkan magnet
              emas, lalu telan koin, mobil, bus, hingga gedung pencakar langit!
            </p>
          </div>

          {/* 4-Tier Evolution Preview Strip */}
          <div className="grid grid-cols-2 gap-2 phone-landscape:gap-1.5!">
            {HOLE_TIERS.map((t) => (
              <div
                key={t.tier}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 shadow-2xs phone-landscape:px-2! phone-landscape:py-1! ${
                  isCyberPreview
                    ? 'border-white/15 bg-[#0F172A]/85 text-white'
                    : 'border-white/80 bg-white/90 text-[#0F172A]'
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 bg-[#020617] text-[10px] font-black text-white phone-landscape:h-6! phone-landscape:w-6! ${SKIN_RING_PREVIEW[config.holeSkin]}`}
                >
                  T{t.tier}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold">
                    {t.label} • {t.baseMeters}m
                  </div>
                  <div
                    className={`truncate text-[10px] phone-landscape:hidden! ${
                      isCyberPreview ? 'text-[#94A3B8]' : 'text-[#475569]'
                    }`}
                  >
                    {t.unlockSummary}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Control Quick Guide */}
          <div
            className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold ${
              isCyberPreview ? 'text-[#CBD5E1]' : 'text-[#334155]'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Compass className="h-3.5 w-3.5 text-[#38BDF8]" />
              Geser jari / Ketuk tujuan
            </span>
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3.5 w-3.5 text-[#F59E0B]" />
              WASD / Panah / D-Pad IFP
            </span>
          </div>
        </div>

        {/* Right Quick Setup & Start CTA */}
        <div className="flex flex-col justify-between gap-3 md:col-span-7 phone-landscape:col-span-7! phone-landscape:gap-2!">
          <div className="space-y-2.5 phone-landscape:space-y-1.5!">
            {/* Pack Selector */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 phone-landscape:p-2!">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                <label
                  htmlFor="hole-pack-select"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#334155]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>Paket Soal Aktif</span>
                </label>
                <span className="text-[11px] font-extrabold text-[#0369A1]">
                  {compatibleQuestionCount} soal → {waveCount} Gelombang
                </span>
              </div>
              {compatiblePacks.length > 0 && onSelectPack ? (
                <select
                  id="hole-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F172A] focus:border-[#0284C7] focus:outline-none sm:text-sm"
                >
                  {compatiblePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.title} ({pack.itemCount} soal)
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F172A] sm:text-sm">
                  {activePack?.title ?? 'Belum ada paket soal dipilih'}
                </div>
              )}
            </div>

            {/* Play Mode Selector (Solo / Lawan Bot AI / Regu Kelas) */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold tracking-wide text-[#475569] uppercase">
                Mode Permainan
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MODE_OPTIONS.map((m) => {
                  const active = config.playMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`hole-mode-${m.id}`}
                      onClick={() => onChangeConfig({playMode: m.id})}
                      className={`flex flex-col items-start rounded-xl border-2 px-2.5 py-1.5 text-left transition phone-landscape:py-1! ${
                        active
                          ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E]'
                          : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                      }`}
                    >
                      <span className="flex items-center gap-1 text-xs font-black">
                        {m.id === 'solo' && <User className="h-3.5 w-3.5" />}
                        {m.id === 'vs_bot' && <Bot className="h-3.5 w-3.5" />}
                        {m.id === 'local_teams' && (
                          <Users className="h-3.5 w-3.5" />
                        )}
                        <span>{m.label}</span>
                      </span>
                      <span className="truncate text-[10px] font-semibold opacity-80 phone-landscape:hidden!">
                        {m.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Conditional Sub-Selector: Bot Difficulty or Team Count */}
              {config.playMode === 'vs_bot' && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1.5">
                  <span className="text-[11px] font-extrabold text-[#9F1239]">
                    Level Bot:
                  </span>
                  {BOT_DIFFICULTIES.map((diff: BotDifficulty) => {
                    const profile = BOT_PROFILES[diff];
                    const selected = config.botDifficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        data-testid={`hole-bot-diff-${diff}`}
                        onClick={() => onChangeConfig({botDifficulty: diff})}
                        className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                          selected
                            ? 'border-[#E11D48] bg-[#E11D48] text-white'
                            : 'border-[#FDA4AF] bg-white text-[#9F1239] hover:bg-[#FFE4E6]'
                        }`}
                      >
                        {profile.avatarEmoji} {profile.displayName}
                      </button>
                    );
                  })}
                </div>
              )}

              {config.playMode === 'local_teams' && (
                <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1.5">
                  <span className="text-[11px] font-extrabold text-[#1E40AF]">
                    Jumlah Regu:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {([2, 3, 4] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        data-testid={`hole-team-count-${cnt}`}
                        onClick={() => onChangeConfig({teamCount: cnt})}
                        className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                          config.teamCount === cnt
                            ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                            : 'border-[#93C5FD] bg-white text-[#1E40AF] hover:bg-[#DBEAFE]'
                        }`}
                      >
                        {cnt} Regu
                      </button>
                    ))}
                  </div>
                  <div className="hidden items-center gap-1 text-[10px] font-bold text-[#1E3A8A] sm:flex">
                    {DEFAULT_TEAM_PRESETS.slice(0, config.teamCount).map((t) => (
                      <span key={t.id}>
                        {t.emoji} {t.name.replace('Regu ', '')}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 3 World Map Themes & 3 Hole Ring Skins */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 phone-landscape:grid-cols-2!">
              <div className="space-y-1">
                <div className="text-[11px] font-bold tracking-wide text-[#475569] uppercase">
                  Tema Peta 2.5D
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {HOLE_MAP_THEMES.map((theme) => {
                    const active = config.mapTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        data-testid={`hole-theme-${theme.id}`}
                        onClick={() => onChangeConfig({mapTheme: theme.id})}
                        className={`flex flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 text-center transition phone-landscape:py-1! ${
                          active
                            ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E]'
                            : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                        }`}
                      >
                        <span className="text-sm leading-none">{theme.emoji}</span>
                        <span className="mt-0.5 truncate text-[10px] font-extrabold">
                          {theme.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-bold tracking-wide text-[#475569] uppercase">
                  Skin Cincin Lubang
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {HOLE_RING_SKINS.map((skin) => {
                    const active = config.holeSkin === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        data-testid={`hole-skin-${skin.id}`}
                        onClick={() => onChangeConfig({holeSkin: skin.id})}
                        className={`flex flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 text-center transition phone-landscape:py-1! ${
                          active
                            ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E]'
                            : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                        }`}
                      >
                        <span className="text-sm leading-none">{skin.emoji}</span>
                        <span className="mt-0.5 truncate text-[10px] font-extrabold">
                          {skin.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Optional Mud Puddles + Audio + Motion Controls */}
            <div className="flex flex-wrap items-center gap-1.5 phone-landscape:gap-1!">
              <button
                type="button"
                data-testid="hole-mud-toggle"
                onClick={() =>
                  onChangeConfig({enableMudPuddles: !config.enableMudPuddles})
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition phone-landscape:px-2! phone-landscape:py-1! phone-landscape:text-[11px]! ${
                  config.enableMudPuddles
                    ? 'border-[#B45309] bg-[#FEF3C7] text-[#92400E]'
                    : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9]'
                }`}
              >
                <Droplets className="h-3.5 w-3.5" />
                <span>
                  Lumpur Pengacau: {config.enableMudPuddles ? 'Aktif' : 'Nonaktif'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                className="inline-flex items-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
                aria-label={soundMuted ? 'Aktifkan Suara' : 'Senyapkan Suara'}
              >
                {soundMuted ? (
                  <VolumeX className="h-3.5 w-3.5 text-[#64748B]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#0284C7]" />
                )}
                <span>{soundMuted ? 'Senyap' : 'Suara'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleReducedMotion}
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
                  reducedMotion
                    ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0369A1]'
                    : 'border-[#CBD5E1] bg-white text-[#475569]'
                }`}
                title="Kurangi Animasi"
              >
                {reducedMotion ? 'Gerak Tenang' : 'Gerak Penuh'}
              </button>
            </div>

            {!canStart && (
              <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-2.5 text-xs font-semibold text-[#9A3412]">
                Paket ini belum memiliki soal bertipe Pilihan Ganda, Benar/Salah,
                atau Kelompok. Pilih paket lain atau buat paket baru untuk mulai.
                {onCreateNewPack && (
                  <button
                    type="button"
                    onClick={onCreateNewPack}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#EA580C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#C2410C]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Buat Paket Soal</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Primary Start Action */}
          <button
            type="button"
            data-start="true"
            data-testid="hole-start-button"
            disabled={!canStart}
            onClick={onStartGame}
            className={`flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#0284C7] px-6 font-black text-white shadow-md transition hover:bg-[#0369A1] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#94A3B8] ${
              childTouchZone
                ? 'min-h-[60px] text-lg phone-landscape:min-h-[44px]! phone-landscape:text-base!'
                : 'min-h-[52px] text-base phone-landscape:min-h-[42px]!'
            }`}
          >
            <Play className="h-5 w-5 fill-current" />
            <span>
              {config.playMode === 'vs_bot'
                ? 'Mulai Balap Lawan Bot!'
                : config.playMode === 'local_teams'
                  ? `Mulai Estafet ${config.teamCount} Regu!`
                  : 'Mulai Menyerap Kota!'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
