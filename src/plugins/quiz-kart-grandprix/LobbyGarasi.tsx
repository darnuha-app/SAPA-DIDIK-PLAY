import React from 'react';
import {HelpCircle, Layers, PlusCircle, Sparkles, Users} from 'lucide-react';
import {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_LABELS,
  type BotDifficulty,
  type PlayMode,
  type QuestionPackRecord,
} from '../../sdk';
import {getGrandPrixAssetUrl} from './assetLoader';
import {
  BIOME_IDS,
  BIOMES,
  KART_IDS,
  KARTS,
  TEAM_COLOR_IDS,
  TEAM_COLORS,
} from './constants';
import {GrandPrixTooltipTrigger} from './TouchTooltip';
import type {
  AssetLoadProgress,
  BiomeId,
  BotRaceSize,
  GrandPrixConfig,
  KartId,
  LocalTeamCount,
  RaceTempoId,
  TeamColorId,
} from './types';

interface LobbyGarasiProps {
  readonly config: GrandPrixConfig;
  readonly onChangeConfig: (next: GrandPrixConfig) => void;
  readonly onStartRace: () => void;
  readonly onOpenOnlineRoom?: () => void;
  readonly onOpenQuickGuide: () => void;
  readonly muted: boolean;
  readonly onToggleMute: () => void;
  readonly reducedMotion: boolean;
  readonly activePack: QuestionPackRecord | null;
  readonly availablePacks?: QuestionPackRecord[];
  readonly onSelectPack?: (packId: string) => void;
  readonly onCreateNewPack?: () => void;
  readonly questionCount: number;
  readonly usedFallbackQuestions: boolean;
  readonly isStarting: boolean;
  readonly loadProgress: AssetLoadProgress | null;
  readonly isLicensedOffline?: boolean;
  readonly onRequireUpgrade?: () => void;
}

const PLAY_MODE_CARDS: ReadonlyArray<{
  readonly id: PlayMode;
  readonly label: string;
  readonly sub: string;
  readonly tooltipId:
    | 'lobby_mode_solo'
    | 'lobby_mode_bot'
    | 'lobby_mode_teams'
    | 'lobby_mode_online';
}> = [
  {
    id: 'solo',
    label: 'Solo Time Trial',
    sub: 'Latihan mandiri',
    tooltipId: 'lobby_mode_solo',
  },
  {
    id: 'vs_bot',
    label: 'Lawan Bot AI',
    sub: '1v1 atau 4 Mobil',
    tooltipId: 'lobby_mode_bot',
  },
  {
    id: 'local_teams',
    label: 'Regu Kelas',
    sub: '2–4 Tim di IFP',
    tooltipId: 'lobby_mode_teams',
  },
  {
    id: 'online_match',
    label: 'Tanding Online',
    sub: 'Kode Room 6 Digit',
    tooltipId: 'lobby_mode_online',
  },
];

const SECTOR_OPTIONS = [6, 8, 10, 12] as const;

export const LobbyGarasi: React.FC<LobbyGarasiProps> = ({
  config,
  onChangeConfig,
  onStartRace,
  onOpenOnlineRoom,
  onOpenQuickGuide,
  muted,
  onToggleMute,
  reducedMotion,
  activePack,
  availablePacks,
  onSelectPack,
  onCreateNewPack,
  questionCount,
  usedFallbackQuestions,
  isStarting,
  loadProgress,
  isLicensedOffline = true,
  onRequireUpgrade,
}) => {
  const selectedKart = KARTS[config.kartId];
  const selectedBiome = BIOMES[config.biomeId];
  const selectedColor = TEAM_COLORS[config.teamColorId];
  const isLocked = isLicensedOffline === false && Boolean(onRequireUpgrade);

  const update = (patch: Partial<GrandPrixConfig>) => {
    onChangeConfig({...config, ...patch});
  };

  const handleTeamNameChange = (index: number, value: string) => {
    const nextNames: [string, string, string, string] = [
      config.localTeamNames[0],
      config.localTeamNames[1],
      config.localTeamNames[2],
      config.localTeamNames[3],
    ];
    nextNames[index] = value.slice(0, 16);
    update({localTeamNames: nextNames});
  };

  const handlePrimaryAction = () => {
    if (isLocked && onRequireUpgrade) {
      onRequireUpgrade();
      return;
    }
    if (config.playMode === 'online_match' && onOpenOnlineRoom) {
      onOpenOnlineRoom();
      return;
    }
    onStartRace();
  };

  const primaryCtaLabel = isLocked
    ? 'Buka Akses Pro'
    : isStarting
      ? 'Menyiapkan Lintasan...'
      : config.playMode === 'online_match'
        ? onOpenOnlineRoom
          ? 'Masuk Lobi Online'
          : 'Mulai Simulasi Online'
        : 'Mulai Balapan!';

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-slate-900 text-white">
      {/* Garage Backdrop */}
      <img
        src={getGrandPrixAssetUrl('bgGarageLobby')}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-900/55 to-slate-950/85"
      />

      {/* Compact Top Header */}
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/15 bg-slate-950/45 px-3 py-2 backdrop-blur-md sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={getGrandPrixAssetUrl('logoGrandprix')}
            alt="Quiz Kart Grand Prix"
            referrerPolicy="no-referrer"
            className="h-10 w-auto shrink-0 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)] sm:h-12"
          />
          <div className="hidden min-w-0 md:block">
            <p className="truncate text-sm font-extrabold tracking-tight text-white">
              Garasi Sirkuit Pintar
            </p>
            <p className="truncate text-xs text-sky-200/90">
              {selectedBiome.name} · {selectedKart.name}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenQuickGuide}
            aria-label="Cara Main"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-white/20 whitespace-nowrap"
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline">Panduan</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Aktifkan suara game' : 'Bisukan suara game'}
            aria-pressed={muted}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/10 transition-colors hover:bg-white/20"
          >
            <img
              src={getGrandPrixAssetUrl(muted ? 'uiSoundOff' : 'uiSoundOn')}
              alt={muted ? 'Suara Mati' : 'Suara Aktif'}
              referrerPolicy="no-referrer"
              className="h-6 w-6 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
            />
          </button>
        </div>
      </div>

      {/* Main Responsive 2-Column Garage Body */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
          {/* LEFT STAGE: 3D Hero Kart Showcase + Kart & Biome Selectors */}
          <div className="flex flex-col justify-between gap-3.5 rounded-3xl border border-white/20 bg-slate-950/60 p-4 shadow-2xl backdrop-blur-md lg:col-span-5">
            {/* Hero Kart Showcase */}
            <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-sky-500/20 via-slate-900/40 to-slate-950/80 px-4 pt-4 pb-5">
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-sky-200">
                  {selectedKart.name}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-300">
                    Warna Sasis
                  </span>
                  <GrandPrixTooltipTrigger
                    tooltipId="lobby_kart"
                    align="right"
                    darkSurface
                  />
                </div>
              </div>

              {/* Stylized Ground Glow matching Team Color */}
              <div className="relative mt-2 flex h-36 w-full items-center justify-center sm:h-44">
                <div
                  aria-hidden="true"
                  className="absolute bottom-2 h-8 w-44 rounded-full opacity-75 blur-sm"
                  style={{
                    backgroundColor: selectedColor.ringHex,
                  }}
                />
                <img
                  src={getGrandPrixAssetUrl(selectedKart.heroAsset)}
                  alt={selectedKart.name}
                  referrerPolicy="no-referrer"
                  className={`relative z-10 h-32 w-auto object-contain drop-shadow-[0_14px_18px_rgba(15,23,42,0.58)] sm:h-40 ${
                    reducedMotion ? '' : 'transition-transform duration-300 hover:scale-105'
                  }`}
                />
              </div>

              <p className="mt-1 text-center text-xs text-slate-200">
                {selectedKart.tagline}
              </p>

              {/* 4 Team Chassis Color Swatches */}
              <div className="mt-3 flex items-center gap-2.5">
                {TEAM_COLOR_IDS.map((colorId: TeamColorId) => {
                  const def = TEAM_COLORS[colorId];
                  const active = config.teamColorId === colorId;
                  return (
                    <button
                      key={colorId}
                      type="button"
                      onClick={() => update({teamColorId: colorId})}
                      aria-label={`Pilih warna ${def.label}`}
                      aria-pressed={active}
                      className={`h-8 w-8 rounded-full border-2 transition-transform ${
                        active
                          ? 'scale-110 border-white ring-2 ring-sky-400'
                          : 'border-white/40 opacity-80 hover:opacity-100'
                      }`}
                      style={{backgroundColor: def.ringHex}}
                    />
                  );
                })}
              </div>
            </div>

            {/* 3 Kart Selector Cards */}
            <div>
              <p className="mb-2 text-xs font-extrabold text-slate-200">
                Pilih Model Kart 3D
              </p>
              <div className="grid grid-cols-3 gap-2">
                {KART_IDS.map((kartId: KartId) => {
                  const k = KARTS[kartId];
                  const active = config.kartId === kartId;
                  return (
                    <button
                      key={kartId}
                      type="button"
                      onClick={() => update({kartId})}
                      aria-pressed={active}
                      className={`flex flex-col items-center rounded-2xl border-2 px-2 py-2.5 text-center transition-all ${
                        active
                          ? 'border-amber-400 bg-amber-400/20 text-white shadow-lg'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:border-white/35 hover:bg-white/10'
                      }`}
                    >
                      <img
                        src={getGrandPrixAssetUrl(k.heroAsset)}
                        alt={k.name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]"
                      />
                      <span className="mt-1 text-xs font-extrabold whitespace-nowrap">
                        {k.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Biome Circuit Selector */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-extrabold text-slate-200">
                  Pilih Sirkuit Bioma
                </p>
                <GrandPrixTooltipTrigger
                  tooltipId="lobby_biome"
                  align="right"
                  darkSurface
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {BIOME_IDS.map((biomeId: BiomeId) => {
                  const b = BIOMES[biomeId];
                  const active = config.biomeId === biomeId;
                  return (
                    <button
                      key={biomeId}
                      type="button"
                      onClick={() => update({biomeId})}
                      aria-pressed={active}
                      className={`group relative overflow-hidden rounded-2xl border-2 text-left transition-all ${
                        active
                          ? 'border-sky-400 ring-2 ring-sky-400/50'
                          : 'border-white/15 opacity-85 hover:border-white/40 hover:opacity-100'
                      }`}
                    >
                      <div className="relative h-16 w-full overflow-hidden">
                        <img
                          src={getGrandPrixAssetUrl(b.skyAsset)}
                          alt={b.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
                        <span className="absolute inset-x-1.5 bottom-1.5 truncate text-[11px] font-extrabold text-white">
                          {b.shortName}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT STAGE: Play Modes, Pack Selector, Tempo & Start CTA */}
          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-white/20 bg-white/95 p-4 text-slate-900 shadow-2xl sm:p-5 lg:col-span-7">
            <div className="space-y-4">
              {/* Mode Selector (4 Modes) */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold tracking-tight text-slate-900">
                    Mode Balapan
                  </h2>
                  <span className="text-xs font-semibold text-slate-500">
                    Pilih cara bermain
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PLAY_MODE_CARDS.map((card) => {
                    const active = config.playMode === card.id;
                    return (
                      <div
                        key={card.id}
                        className={`relative flex flex-col justify-between rounded-2xl border-2 p-2.5 transition-all ${
                          active
                            ? 'border-sky-600 bg-sky-50 shadow-sm'
                            : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => update({playMode: card.id})}
                            aria-pressed={active}
                            className="flex-1 text-left focus-visible:outline-none"
                          >
                            <p
                              className={`text-xs font-extrabold leading-tight ${
                                active ? 'text-sky-900' : 'text-slate-900'
                              }`}
                            >
                              {card.label}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {card.sub}
                            </p>
                          </button>
                          <GrandPrixTooltipTrigger
                            tooltipId={card.tooltipId}
                            align="right"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mode-Specific Options */}
              {config.playMode === 'vs_bot' && (
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-xs font-extrabold text-slate-700">
                      Tingkat Bot AI
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {BOT_DIFFICULTIES.map((diff: BotDifficulty) => (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => update({botDifficulty: diff})}
                          className={`min-h-[36px] flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                            config.botDifficulty === diff
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {BOT_DIFFICULTY_LABELS[diff].split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-extrabold text-slate-700">
                      Ukuran Balapan
                    </p>
                    <div className="flex gap-1.5">
                      {(
                        [
                          {id: 'duel_1v1', label: 'Duel 1v1'},
                          {id: 'grand_prix_4', label: 'Grand Prix 4 Mobil'},
                        ] as ReadonlyArray<{id: BotRaceSize; label: string}>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => update({botRaceSize: opt.id})}
                          className={`min-h-[36px] flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                            config.botRaceSize === opt.id
                              ? 'border-amber-500 bg-amber-500 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {config.playMode === 'local_teams' && (
                <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-sky-600" aria-hidden="true" />
                      <p className="text-xs font-extrabold text-slate-800">
                        Jumlah Regu Kelas
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      {([2, 3, 4] as readonly LocalTeamCount[]).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => update({localTeamCount: cnt})}
                          className={`min-h-[34px] rounded-xl border px-3 py-1 text-xs font-extrabold whitespace-nowrap ${
                            config.localTeamCount === cnt
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {cnt} Regu
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({length: config.localTeamCount}).map((_, idx) => {
                      const col = TEAM_COLORS[TEAM_COLOR_IDS[idx]];
                      return (
                        <label
                          key={idx}
                          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full"
                            style={{backgroundColor: col.ringHex}}
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            value={config.localTeamNames[idx]}
                            onChange={(e) =>
                              handleTeamNameChange(idx, e.target.value)
                            }
                            maxLength={16}
                            aria-label={`Nama Regu ${idx + 1}`}
                            className="w-full min-w-0 bg-transparent text-xs font-bold text-slate-900 focus:outline-none"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {config.playMode === 'online_match' && (
                <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3 text-xs text-sky-950">
                  <p className="font-extrabold">
                    Tanding Online Real-Time (Kode Room 6 Digit / Quick Match)
                  </p>
                  <p className="mt-1 leading-relaxed text-sky-900/80">
                    Timer sektor sinkron 15 detik tanpa jeda, dilengkapi tombol reaksi ramah anak dan fallback Bot AI jujur jika lawan belum bergabung.
                  </p>
                </div>
              )}

              {/* Tempo & Sector Count Row */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <p className="text-xs font-extrabold text-slate-700">
                      Tempo Super Nitro
                    </p>
                    <GrandPrixTooltipTrigger tooltipId="lobby_tempo" align="left" />
                  </div>
                  <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1">
                    {(
                      [
                        {id: 'reading_friendly', label: 'Ramah Baca (6 dtk)'},
                        {id: 'standard', label: 'Standar (3 dtk)'},
                      ] as ReadonlyArray<{id: RaceTempoId; label: string}>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => update({tempo: t.id})}
                        className={`min-h-[36px] flex-1 rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                          config.tempo === t.id
                            ? 'bg-white text-sky-700 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-extrabold text-slate-700">
                    Panjang Lintasan (Jumlah Soal)
                  </p>
                  <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1">
                    {SECTOR_OPTIONS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => update({sectorCount: count})}
                        className={`min-h-[36px] flex-1 rounded-lg px-2 py-1.5 text-xs font-extrabold tabular-nums transition-colors whitespace-nowrap ${
                          config.sectorCount === count
                            ? 'bg-white text-sky-700 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Active Question Pack Selector */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Layers className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-slate-900">
                        {usedFallbackQuestions
                          ? 'Paket Bawaan Grand Prix Sirkuit Pintar'
                          : activePack?.title ?? 'Paket Soal Aktif'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {questionCount} soal siap main
                        {usedFallbackQuestions
                          ? ' · Otomatis pakai 16 soal bawaan'
                          : activePack
                            ? ` · ${activePack.subject} · Fase ${activePack.phase}`
                            : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {availablePacks && availablePacks.length > 1 && onSelectPack && (
                      <select
                        aria-label="Pilih paket soal"
                        value={activePack?.id ?? ''}
                        onChange={(e) => onSelectPack(e.target.value)}
                        className="min-h-[36px] max-w-[165px] rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none"
                      >
                        {availablePacks.map((pack) => (
                          <option key={pack.id} value={pack.id}>
                            {pack.title}
                          </option>
                        ))}
                      </select>
                    )}

                    {onCreateNewPack && (
                      <button
                        type="button"
                        onClick={onCreateNewPack}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <PlusCircle className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                        <span>Buat Soal</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Start Race CTA */}
            <div className="space-y-2 border-t border-slate-200 pt-3">
              {isStarting && loadProgress && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                    <span>Memuat aset sirkuit {selectedBiome.shortName}...</span>
                    <span className="tabular-nums">{loadProgress.percent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-sky-500 transition-all duration-150"
                      style={{width: `${loadProgress.percent}%`}}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isStarting}
                onClick={handlePrimaryAction}
                data-testid="grandprix-start-btn"
                className={`flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl px-6 py-3 text-base font-extrabold text-white transition-transform active:translate-y-0.5 disabled:opacity-60 whitespace-nowrap ${
                  isLocked
                    ? 'bg-amber-500 shadow-[0_5px_0_#B45309] hover:bg-amber-400'
                    : 'bg-emerald-500 shadow-[0_5px_0_#15803D] hover:bg-emerald-400'
                }`}
              >
                <img
                  src={getGrandPrixAssetUrl(isLocked ? 'uiLock' : 'uiPlay')}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className={`h-8 w-8 object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.35)] ${
                    isLocked ? '' : 'translate-x-[2px]'
                  }`}
                />
                <span>{primaryCtaLabel}</span>
                {!isLocked && !isStarting && (
                  <Sparkles className="h-5 w-5 text-amber-200" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
