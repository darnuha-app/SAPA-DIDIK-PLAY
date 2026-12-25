import React, {useMemo, useState} from 'react';
import {gameSfx} from '../../sdk';
import {BACKDROP_ASSETS, PROP_ASSETS} from './assetManifest';
import {ghostHunterAudio} from './audio';
import {HUNTER_AVATARS, allocateUniqueAvatars} from './playersRoster';
import {
  DEFAULT_TOPICS_BY_DIFFICULTY,
  MATH_TOPIC_CATALOG,
} from './questionGenerator';
import type {
  GhostHunterDifficulty,
  GhostHunterMatchMode,
  GhostHunterSessionConfig,
  GhostHunterSessionLength,
  HunterAvatarId,
  MathTopicCode,
} from './types';

export interface LobbyScreenProps {
  config: GhostHunterSessionConfig;
  onConfigChange: (next: GhostHunterSessionConfig) => void;
  onStartGame: () => void;
  activePackTitle: string | null;
  compatiblePackCount: number;
  preloadCount: number;
  preloadTotal: number;
  childTouchZone: boolean;
  onExitToHub?: () => void;
}

const MATCH_MODE_OPTIONS: readonly {
  id: GhostHunterMatchMode;
  label: string;
  desc: string;
  defaultPlayers: 1 | 2 | 3 | 4;
}[] = [
  {id: 'solo', label: 'Solo (1P)', desc: '1 lorong penuh', defaultPlayers: 1},
  {id: 'duet', label: 'Duet (2P)', desc: '2 zona adu cepat', defaultPlayers: 2},
  {id: 'coop', label: 'Co-op (3–4P)', desc: 'Jaga 1 pos bersama', defaultPlayers: 3},
  {id: 'versus', label: 'Versus (2–4P)', desc: '2–4 lorong sejajar', defaultPlayers: 4},
];

const DIFFICULTY_OPTIONS: readonly {
  id: GhostHunterDifficulty;
  label: string;
}[] = [
  {id: 'sd_awal', label: 'SD Awal'},
  {id: 'sd_lanjut', label: 'SD Lanjut'},
  {id: 'smp', label: 'SMP'},
  {id: 'sma', label: 'SMA'},
];

const SESSION_LENGTH_OPTIONS: readonly {
  id: GhostHunterSessionLength;
  label: string;
}[] = [
  {id: 'quick_3', label: 'Kilat (3 Wave)'},
  {id: 'standard_5', label: 'Standar (5 Wave)'},
  {id: 'endless', label: 'Tanpa Akhir'},
];

const TOPIC_GROUPS: readonly ('Dasar' | 'Menengah' | 'Lanjutan' | 'Kontekstual')[] = [
  'Dasar',
  'Menengah',
  'Lanjutan',
  'Kontekstual',
];

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  config,
  onConfigChange,
  onStartGame,
  activePackTitle,
  compatiblePackCount,
  childTouchZone,
  onExitToHub,
}) => {
  const [activePlayerSlot, setActivePlayerSlot] = useState<number>(0);
  const [showTopicPicker, setShowTopicPicker] = useState<boolean>(false);

  const safeSlot = Math.min(activePlayerSlot, config.playerCount - 1);

  const assignedMap = useMemo(() => {
    const map = new Map<HunterAvatarId, number>();
    config.playerAvatars.slice(0, config.playerCount).forEach((id, idx) => {
      map.set(id, idx);
    });
    return map;
  }, [config.playerAvatars, config.playerCount]);

  const handleModeSelect = (mode: GhostHunterMatchMode) => {
    gameSfx.playClick();
    ghostHunterAudio.unlock();
    const option = MATCH_MODE_OPTIONS.find((m) => m.id === mode);
    const nextCount = option?.defaultPlayers ?? 1;
    const nextAvatars = allocateUniqueAvatars(nextCount, config.playerAvatars);
    const nextNames = nextAvatars.map(
      (id) => HUNTER_AVATARS.find((a) => a.id === id)?.name ?? 'Pemburu',
    );
    setActivePlayerSlot(0);
    onConfigChange({
      ...config,
      matchMode: mode,
      playerCount: nextCount,
      playerAvatars: nextAvatars,
      playerNames: nextNames,
    });
  };

  const handlePlayerCountChange = (count: 1 | 2 | 3 | 4) => {
    gameSfx.playClick();
    const nextAvatars = allocateUniqueAvatars(count, config.playerAvatars);
    const nextNames = nextAvatars.map(
      (id) => HUNTER_AVATARS.find((a) => a.id === id)?.name ?? 'Pemburu',
    );
    setActivePlayerSlot((prev) => Math.min(prev, count - 1));
    onConfigChange({
      ...config,
      playerCount: count,
      playerAvatars: nextAvatars,
      playerNames: nextNames,
    });
  };

  const handleAvatarPick = (avatarId: HunterAvatarId) => {
    gameSfx.playClick();
    ghostHunterAudio.unlock();
    const nextAvatars = [...config.playerAvatars];
    const existingOwner = nextAvatars
      .slice(0, config.playerCount)
      .indexOf(avatarId);

    if (existingOwner >= 0 && existingOwner !== safeSlot) {
      // Swap avatars cleanly so pedestal colors stay strictly unique
      const prevMine = nextAvatars[safeSlot];
      nextAvatars[safeSlot] = avatarId;
      nextAvatars[existingOwner] = prevMine;
    } else {
      nextAvatars[safeSlot] = avatarId;
    }

    const allocated = allocateUniqueAvatars(config.playerCount, nextAvatars);
    const nextNames = allocated.map(
      (id) => HUNTER_AVATARS.find((a) => a.id === id)?.name ?? 'Pemburu',
    );
    onConfigChange({
      ...config,
      playerAvatars: allocated,
      playerNames: nextNames,
    });

    if (config.playerCount > 1) {
      setActivePlayerSlot((safeSlot + 1) % config.playerCount);
    }
  };

  const handleDifficultySelect = (difficulty: GhostHunterDifficulty) => {
    gameSfx.playClick();
    onConfigChange({
      ...config,
      difficulty,
      topics: [...DEFAULT_TOPICS_BY_DIFFICULTY[difficulty]],
    });
  };

  const handleToggleTopic = (code: MathTopicCode) => {
    gameSfx.playClick();
    const exists = config.topics.includes(code);
    if (exists && config.topics.length <= 1) return;
    const nextTopics = exists
      ? config.topics.filter((t) => t !== code)
      : [...config.topics, code];
    onConfigChange({...config, topics: nextTopics});
  };

  const activeModeMeta =
    MATCH_MODE_OPTIONS.find((m) => m.id === config.matchMode) ??
    MATCH_MODE_OPTIONS[0];
  const activeLengthMeta =
    SESSION_LENGTH_OPTIONS.find((s) => s.id === config.sessionLength) ??
    SESSION_LENGTH_OPTIONS[1];

  return (
    <div
      data-testid="ghost-hunter-lobby"
      className={`relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border border-amber-400/30 bg-[#050F1F] text-slate-100 shadow-2xl ${
        childTouchZone ? '[@media(min-height:860px)]:pt-4' : ''
      }`}
    >
      {/* Hand-Painted Starry Night Forest Canopy Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-50"
        style={{
          backgroundImage: `url(${BACKDROP_ASSETS.forest_sky_canopy.src})`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#040B18]/85 via-[#07162A]/75 to-[#030914]/95"
      />

      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-3.5 py-4 sm:gap-5 sm:px-6 sm:py-5">
          {/* Top World-Matched Title Lockup & Utility Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-300/20 pb-3.5">
          <div className="flex items-center gap-3">
            <img
              src={PROP_ASSETS.lentera.src}
              alt="Lentera Pemburu Pengetahuan"
              referrerPolicy="no-referrer"
              className="h-12 w-9 shrink-0 object-contain drop-shadow-[0_0_12px_rgba(251,191,36,0.65)]"
            />
            <div>
              <h2 className="font-display text-xl font-black tracking-tight text-amber-100 sm:text-2xl">
                Pemburu Pengetahuan
              </h2>
              <p className="text-xs font-medium text-sky-200/85 sm:text-sm">
                Tantangan Belajar Seru · 1–4 Pemain · 17 Topik &amp; 7 Hantu Folklore
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                gameSfx.playClick();
                onConfigChange({
                  ...config,
                  sdFriendlyMode: !config.sdFriendlyMode,
                });
              }}
              aria-pressed={config.sdFriendlyMode}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ring-1 transition-colors sm:text-sm ${
                config.sdFriendlyMode
                  ? 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/55'
                  : 'bg-slate-900/80 text-slate-300 ring-slate-600/80 hover:text-white'
              }`}
            >
              Mode Ramah SD: {config.sdFriendlyMode ? 'Aktif' : 'Normal'}
            </button>

            <button
              type="button"
              onClick={() => {
                const nextAudio = !config.audioEnabled;
                ghostHunterAudio.setLocalEnabled(nextAudio);
                if (nextAudio) {
                  ghostHunterAudio.unlock();
                  ghostHunterAudio.playTap();
                }
                onConfigChange({...config, audioEnabled: nextAudio});
              }}
              aria-pressed={config.audioEnabled}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ring-1 transition-colors sm:text-sm ${
                config.audioEnabled
                  ? 'bg-amber-400/15 text-amber-200 ring-amber-300/45'
                  : 'bg-slate-900/80 text-slate-400 ring-slate-600/80'
              }`}
            >
              Suara: {config.audioEnabled ? 'Nyala' : 'Senyap'}
            </button>

            {onExitToHub ? (
              <button
                type="button"
                onClick={onExitToHub}
                className="rounded-xl bg-slate-900/85 px-3.5 py-2 text-xs font-bold text-slate-200 whitespace-nowrap ring-1 ring-slate-600/80 transition-colors hover:bg-slate-800 sm:text-sm"
              >
                Kembali
              </button>
            ) : null}
          </div>
        </div>

        {/* Main 2-Column Lobby Grid: Left 6-Avatar Pedestal Stage, Right Match Config */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column (7 cols): Iconic 6 Islamic Hunter 2.5D Pedestals */}
          <div className="flex flex-col gap-3.5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-xl border border-amber-300/55 bg-gradient-to-b from-[#132A4C] to-[#09182E] px-4 py-1.5 shadow">
                <span className="font-display text-xs font-black tracking-wide text-amber-200 sm:text-sm">
                  PILIH IKON PEMBURU CAHAYA
                </span>
              </div>

              {config.playerCount > 1 ? (
                <div
                  role="tablist"
                  aria-label="Pilih slot pemain"
                  className="flex flex-wrap items-center gap-1 rounded-xl bg-[#0A1A30] p-1 ring-1 ring-slate-700/80"
                >
                  {Array.from({length: config.playerCount}, (_, idx) => {
                    const av = HUNTER_AVATARS.find(
                      (a) => a.id === config.playerAvatars[idx],
                    );
                    const active = idx === safeSlot;
                    return (
                      <button
                        key={`slot-${idx}`}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          gameSfx.playClick();
                          setActivePlayerSlot(idx);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        P{idx + 1}: {av?.name}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* 6 Pedestal Cards (3x2 on desktop, 2x3 on phone) */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {HUNTER_AVATARS.map((avatar) => {
                const ownerSlot = assignedMap.get(avatar.id);
                const isSelectedByActive = ownerSlot === safeSlot;
                const isAssigned = ownerSlot !== undefined;

                return (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => handleAvatarPick(avatar.id)}
                    aria-pressed={isAssigned}
                    aria-label={`Pilih ${avatar.name} (${avatar.pedestalLabel})`}
                    className={`group relative flex flex-col items-center rounded-2xl px-2.5 pt-3 pb-3 text-center transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                      isSelectedByActive
                        ? 'scale-[1.02] bg-[#0E2440]/95 ring-2 ring-amber-300 shadow-[0_10px_28px_rgba(251,191,36,0.25)]'
                        : isAssigned
                          ? 'bg-[#0B1E36]/90 ring-2 ring-sky-400/75'
                          : 'bg-[#081628]/80 ring-1 ring-slate-700/75 hover:-translate-y-0.5 hover:ring-amber-300/50'
                    }`}
                  >
                    {/* Slot Medallion Number / Assigned Player Marker */}
                    <span
                      className="absolute top-2.5 left-2.5 flex h-6 min-w-6 items-center justify-center rounded-full border border-amber-200/80 px-1.5 text-[11px] font-black text-white shadow"
                      style={{backgroundColor: avatar.pedestalMidHex}}
                    >
                      {isAssigned ? `P${ownerSlot + 1}` : avatar.slotNumber}
                    </span>

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-4 h-24 w-24 rounded-full opacity-35 blur-xl transition-opacity group-hover:opacity-55"
                      style={{backgroundColor: avatar.glowHex}}
                    />

                    <img
                      src={avatar.sprite.src}
                      alt={avatar.name}
                      referrerPolicy="no-referrer"
                      className="relative z-10 h-28 w-28 object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.65)] sm:h-32 sm:w-32"
                    />

                    <svg
                      viewBox="0 0 180 50"
                      aria-hidden="true"
                      className="-mt-5 h-10 w-32 shrink-0"
                    >
                      <polygon
                        points="90,4 166,22 90,40 14,22"
                        fill={avatar.pedestalTopHex}
                        stroke={avatar.glowHex}
                        strokeWidth="2"
                      />
                      <polygon
                        points="14,22 90,40 90,48 14,30"
                        fill={avatar.pedestalMidHex}
                      />
                      <polygon
                        points="166,22 90,40 90,48 166,30"
                        fill={avatar.pedestalEdgeHex}
                      />
                    </svg>

                    <div
                      className="-mt-1.5 rounded-lg border border-amber-200/70 px-3.5 py-0.5 text-xs font-black tracking-wider text-white shadow"
                      style={{backgroundColor: avatar.pedestalEdgeHex}}
                    >
                      {avatar.name.toUpperCase()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column (5 cols): Mode, Difficulty, Topics & Primary Start CTA */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-300/20 bg-[#081629]/90 p-4 sm:p-5 lg:col-span-5">
            <div className="flex flex-col gap-4">
              {/* 1. Mode Permainan */}
              <div>
                <p className="mb-2 text-xs font-bold tracking-wide text-amber-200/90">
                  Mode Permainan
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {MATCH_MODE_OPTIONS.map((opt) => {
                    const active = config.matchMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleModeSelect(opt.id)}
                        aria-pressed={active}
                        className={`flex flex-col items-start rounded-xl px-3 py-2.5 text-left ring-1 transition-colors ${
                          active
                            ? 'bg-amber-400/18 text-amber-100 ring-amber-300'
                            : 'bg-[#0B1C34] text-slate-300 ring-slate-700/80 hover:ring-amber-300/45'
                        }`}
                      >
                        <span className="text-xs font-extrabold whitespace-nowrap sm:text-sm">
                          {opt.label}
                        </span>
                        <span className="text-[11px] text-slate-300/80">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Sub-selector for 3P/4P in Co-op or 2P/3P/4P in Versus */}
                {config.matchMode === 'coop' || config.matchMode === 'versus' ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#0B1C34] px-3 py-2 ring-1 ring-slate-700/70">
                    <span className="text-xs font-semibold text-slate-200">
                      Jumlah Pemain
                    </span>
                    <div className="flex items-center gap-1.5">
                      {(config.matchMode === 'coop'
                        ? ([3, 4] as const)
                        : ([2, 3, 4] as const)
                      ).map((cnt) => (
                        <button
                          key={`cnt-${cnt}`}
                          type="button"
                          onClick={() => handlePlayerCountChange(cnt)}
                          aria-pressed={config.playerCount === cnt}
                          className={`rounded-lg px-3 py-1 text-xs font-extrabold whitespace-nowrap transition-colors ${
                            config.playerCount === cnt
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          {cnt} Pemain
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {config.playerCount >= 3 ? (
                  <p className="mt-2 rounded-xl bg-sky-500/12 px-3 py-2 text-[11px] font-medium text-sky-100 ring-1 ring-sky-400/35 sm:hidden">
                    Mode {config.playerCount} pemain paling lega dimainkan di
                    Tablet, Laptop, atau Layar Kelas (IFP).
                  </p>
                ) : null}
              </div>

              {/* 2. Sumber Soal: 17 Topik Matematika vs Bank Soal Aktif */}
              <div>
                <p className="mb-2 text-xs font-bold tracking-wide text-amber-200/90">
                  Sumber Soal &amp; Jenjang
                </p>
                {compatiblePackCount > 0 ? (
                  <div className="mb-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#0B1C34] p-1 ring-1 ring-slate-700/80">
                    <button
                      type="button"
                      onClick={() => {
                        gameSfx.playClick();
                        onConfigChange({
                          ...config,
                          questionSource: 'math_engine',
                        });
                      }}
                      aria-pressed={config.questionSource === 'math_engine'}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                        config.questionSource === 'math_engine'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      17 Topik Matematika
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        gameSfx.playClick();
                        onConfigChange({
                          ...config,
                          questionSource: 'question_pack',
                        });
                      }}
                      aria-pressed={config.questionSource === 'question_pack'}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                        config.questionSource === 'question_pack'
                          ? 'bg-sky-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Bank Soal ({compatiblePackCount})
                    </button>
                  </div>
                ) : null}

                {config.questionSource === 'question_pack' && activePackTitle ? (
                  <p className="rounded-xl bg-sky-500/15 px-3 py-2 text-xs text-sky-100 ring-1 ring-sky-400/40">
                    Memakai paket aktif: <strong>{activePackTitle}</strong> (
                    {compatiblePackCount} soal PG/Benar-Salah).
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-4 gap-1.5">
                      {DIFFICULTY_OPTIONS.map((diff) => {
                        const active = config.difficulty === diff.id;
                        return (
                          <button
                            key={diff.id}
                            type="button"
                            onClick={() => handleDifficultySelect(diff.id)}
                            aria-pressed={active}
                            className={`rounded-lg px-2 py-2 text-xs font-extrabold whitespace-nowrap ring-1 transition-colors ${
                              active
                                ? 'bg-sky-400 text-slate-950 ring-sky-300'
                                : 'bg-[#0B1C34] text-slate-300 ring-slate-700/80 hover:text-white'
                            }`}
                          >
                            {diff.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-300">
                        Topik aktif ({config.topics.length}):{' '}
                        <strong className="text-amber-200">
                          {config.topics
                            .slice(0, 3)
                            .map(
                              (code) =>
                                MATH_TOPIC_CATALOG.find((t) => t.code === code)
                                  ?.shortLabel ?? code,
                            )
                            .join(', ')}
                          {config.topics.length > 3
                            ? ` +${config.topics.length - 3}`
                            : ''}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          gameSfx.playClick();
                          setShowTopicPicker((prev) => !prev);
                        }}
                        aria-expanded={showTopicPicker}
                        className="text-xs font-bold text-amber-300 underline-offset-2 hover:underline whitespace-nowrap"
                      >
                        {showTopicPicker ? 'Tutup Topik' : 'Pilih Topik'}
                      </button>
                    </div>

                    {showTopicPicker ? (
                      <div className="mt-2 max-h-44 space-y-2 overflow-y-auto rounded-xl bg-[#050E1C] p-2.5 ring-1 ring-slate-700/80">
                        {TOPIC_GROUPS.map((group) => (
                          <div key={group}>
                            <p className="mb-1 text-[11px] font-bold text-slate-400">
                              {group}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {MATH_TOPIC_CATALOG.filter(
                                (t) => t.group === group,
                              ).map((topic) => {
                                const picked = config.topics.includes(
                                  topic.code,
                                );
                                return (
                                  <button
                                    key={topic.code}
                                    type="button"
                                    onClick={() =>
                                      handleToggleTopic(topic.code)
                                    }
                                    aria-pressed={picked}
                                    className={`rounded-lg px-2 py-1 text-[11px] font-bold whitespace-nowrap transition-colors ${
                                      picked
                                        ? 'bg-amber-400 text-slate-950'
                                        : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                                    }`}
                                  >
                                    {topic.shortLabel} ({topic.symbol})
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </>
                )}
              </div>

              {/* 3. Panjang Gelombang */}
              <div>
                <p className="mb-2 text-xs font-bold tracking-wide text-amber-200/90">
                  Durasi Gelombang
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {SESSION_LENGTH_OPTIONS.map((opt) => {
                    const active = config.sessionLength === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          gameSfx.playClick();
                          onConfigChange({...config, sessionLength: opt.id});
                        }}
                        aria-pressed={active}
                        className={`rounded-lg px-2 py-2 text-xs font-bold whitespace-nowrap ring-1 transition-colors ${
                          active
                            ? 'bg-emerald-400 text-slate-950 ring-emerald-300'
                            : 'bg-[#0B1C34] text-slate-300 ring-slate-700/80 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Always-Reachable Bottom Action Dock (Never clipped on Phones, Tablets, or Short Laptops) */}
      <div className="relative z-20 shrink-0 border-t border-amber-300/25 bg-[#061326]/95 px-3.5 py-2.5 backdrop-blur-sm sm:px-6 sm:py-3">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-xs font-extrabold text-amber-100">
              {activeModeMeta.label} · {config.playerCount} Pemain ·{' '}
              {activeLengthMeta.label}
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {config.matchMode === 'solo'
                ? 'Sentuh cepat multi-touch · Tombol 1–4 / A–D di Solo · Esc / P untuk Jeda'
                : config.matchMode === 'duet'
                  ? 'Sentuh cepat multi-touch · Keyboard P1: 1–4, P2: 7–0 · Esc / P untuk Jeda'
                  : 'Sentuh cepat multi-touch 2–4 siswa serentak · Esc / P untuk Jeda'}
            </p>
          </div>
          <button
            type="button"
            data-start="true"
            onClick={() => {
              ghostHunterAudio.unlock();
              ghostHunterAudio.playBeacon();
              onStartGame();
            }}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-black text-slate-950 shadow-[0_8px_24px_rgba(251,191,36,0.35)] transition-transform hover:bg-amber-300 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-white sm:w-auto sm:min-w-[260px] sm:text-base"
          >
            <span>Mulai Berburu Cahaya</span>
          </button>
        </div>
      </div>
    </div>
  );
};
