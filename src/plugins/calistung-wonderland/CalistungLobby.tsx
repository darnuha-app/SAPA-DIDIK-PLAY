import React, {useState} from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Play,
  Plus,
  Settings,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {PlayMode, QuestionPackRecord} from '../../sdk';
import {
  CALISTUNG_STICKERS,
  type CalistungActiveStation,
  type CalistungAgeTier,
  type CalistungStationId,
} from './calistungBank';
import {
  filterCompatiblePacksForCalistung,
  type CalistungConfig,
  type CalistungContentSource,
} from './engine';
import {WonderlandScene3D} from './WonderlandScene3D';

interface CalistungLobbyProps {
  config: CalistungConfig;
  activePack: QuestionPackRecord | null;
  availablePacks: QuestionPackRecord[];
  compatiblePackCount: number;
  unlockedStickerIds: string[];
  reducedMotion: boolean;
  childTouchZone: boolean;
  onChangeConfig: (patch: Partial<CalistungConfig>) => void;
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  onToggleSound: () => void;
  onToggleReducedMotion: () => void;
  onLaunchStation: (station: CalistungStationId) => void;
  onSpeakSample: (text: string) => void;
}

const STATION_CARDS: readonly {
  id: CalistungStationId;
  title: string;
  subtitle: string;
  emoji: string;
  bgClass: string;
  borderClass: string;
  accentHex: string;
  voicePrompt: string;
}[] = [
  {
    id: 'baca',
    title: 'BACA',
    subtitle: 'Suku Kata & Balon',
    emoji: '🔤',
    bgClass: 'from-[#EFF6FF] to-[#DBEAFE]',
    borderClass: 'border-[#3B82F6] border-b-[#1D4ED8]',
    accentHex: '#1D4ED8',
    voicePrompt: 'Wahana Baca! Ayo susun suku kata dan pecahkan balon kata!',
  },
  {
    id: 'tulis',
    title: 'TULIS',
    subtitle: 'Jiplak & Titik Bintang',
    emoji: '✏️',
    bgClass: 'from-[#FFFBEB] to-[#FEF3C7]',
    borderClass: 'border-[#F59E0B] border-b-[#B45309]',
    accentHex: '#B45309',
    voicePrompt: 'Wahana Tulis! Ayo ikuti lebah pemandu dengan kuas pelangi!',
  },
  {
    id: 'hitung',
    title: 'HITUNG',
    subtitle: 'Keranjang & Timbangan',
    emoji: '🍎',
    bgClass: 'from-[#ECFDF5] to-[#D1FAE5]',
    borderClass: 'border-[#10B981] border-b-[#047857]',
    accentHex: '#047857',
    voicePrompt: 'Wahana Hitung! Ayo panen buah dan timbang jumlahnya!',
  },
  {
    id: 'campur',
    title: 'TAMAN CAMPUR',
    subtitle: 'Semua Wahana Seru',
    emoji: '🎲',
    bgClass: 'from-[#FDF2F8] to-[#FCE7F3]',
    borderClass: 'border-[#EC4899] border-b-[#BE185D]',
    accentHex: '#BE185D',
    voicePrompt: 'Taman Campur! Kita bermain Baca, Tulis, dan Hitung bergantian!',
  },
];

export const CalistungLobby: React.FC<CalistungLobbyProps> = ({
  config,
  activePack,
  availablePacks,
  compatiblePackCount,
  unlockedStickerIds,
  reducedMotion,
  childTouchZone,
  onChangeConfig,
  onSelectPack,
  onCreateNewPack,
  onToggleSound,
  onToggleReducedMotion,
  onLaunchStation,
  onSpeakSample,
}) => {
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoveredStation, setHoveredStation] =
    useState<CalistungActiveStation | null>(null);

  const compatiblePacks = filterCompatiblePacksForCalistung(availablePacks);
  const effectivePack =
    compatiblePacks.find((p) => p.id === activePack?.id) ?? compatiblePacks[0] ?? null;

  const handleLaunch = (station: CalistungStationId) => {
    const meta = STATION_CARDS.find((s) => s.id === station);
    onChangeConfig({station});
    if (meta) {
      onSpeakSample(meta.voicePrompt);
    }
    onLaunchStation(station);
  };

  return (
    <div
      data-testid="calistung-lobby"
      className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-3xl border border-[#BFDBFE] bg-[#DBEAFE]"
    >
      {/* Interactive 3D Island Scene Viewport (100% Unobstructed Center) */}
      <WonderlandScene3D
        selectedStation={config.station}
        hoveredStation={hoveredStation}
        reducedMotion={reducedMotion}
        onSelectStation={(st) => handleLaunch(st)}
        onTapMascot={() =>
          onSpeakSample(
            'Halo sahabat ceria! Aku Koko si Singa. Ketuk Kincir Baca, Pensil Tulis, atau Kebun Hitung untuk mulai bermain!',
          )
        }
      />

      {/* Top Minimal Header Bar (solid/rgba without backdrop-filter over WebGL) */}
      <div className="pointer-events-none relative z-10 flex items-start justify-between gap-2 p-2.5 sm:p-4 phone-landscape:p-2!">
        <div className="pointer-events-auto flex min-w-0 items-center gap-2.5 rounded-2xl border-2 border-[#BFDBFE] bg-[#FFFFFF]/95 px-3 py-2 shadow-sm phone-landscape:px-2.5! phone-landscape:py-1.5!">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#F59E0B] bg-gradient-to-br from-[#FEF08A] to-[#F59E0B] text-xl shadow-2xs phone-landscape:h-8! phone-landscape:w-8! phone-landscape:text-base!">
            <span aria-hidden="true">🌈</span>
          </div>
          <div className="min-w-0">
            <h2 className="font-display truncate text-base font-extrabold text-[#151B26] sm:text-xl phone-landscape:text-sm!">
              Taman Pintar Calistung!
            </h2>
            <p className="truncate text-[11px] font-bold text-[#5F6A7B] sm:text-xs">
              Ketuk bangunan 3D di taman atau pilih wahana di bawah ·{' '}
              <span className="text-[#B45309]">
                Stiker {unlockedStickerIds.length}/{CALISTUNG_STICKERS.length}
              </span>
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onSpeakSample(
                'Selamat datang di Taman Pintar Calistung! Ketuk bangunan wahana atau pilih di bawah!',
              )
            }
            aria-label="Dengarkan sapaan taman bermain"
            className="sdp-pressable inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#BFDBFE] bg-[#EFF6FF]/95 text-[#1B4FD8] shadow-xs hover:bg-[#DBEAFE] phone-landscape:h-9! phone-landscape:w-9!"
          >
            <Volume2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-testid="calistung-teacher-settings-btn"
            onClick={() => setTeacherModalOpen(true)}
            className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-[#DFDCD4] bg-white/95 px-3 text-xs font-extrabold text-[#3D4756] shadow-xs hover:bg-[#F3F1EB] whitespace-nowrap phone-landscape:min-h-[36px]! phone-landscape:px-2.5!"
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Pengaturan Guru</span>
          </button>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Left/Right Clutter over 3D World) */}
      <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-2.5 pb-2.5 sm:px-4 sm:pb-3.5 phone-landscape:px-2! phone-landscape:pb-1.5!">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white/95 px-3.5 py-1 text-[11px] font-extrabold text-[#3D4756] shadow-xs hover:bg-[#F8FAFC]"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tampilkan Panel Wahana</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lihat Taman 3D</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full space-y-2 rounded-3xl border-2 border-[#E2E8F0] bg-white/95 p-2.5 shadow-lg sm:p-3 phone-landscape:space-y-1.5! phone-landscape:p-2!">
            {/* Quick Materi / Paket Bank Soal Switcher Strip (Bawaan = Default) */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#3D4756]">
                  <BookOpen className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  <span>Materi:</span>
                </span>
                <button
                  type="button"
                  data-testid="calistung-source-builtin-btn"
                  onClick={() => onChangeConfig({contentSource: 'builtin'})}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    config.contentSource === 'builtin'
                      ? 'bg-[#1B4FD8] text-white shadow-2xs'
                      : 'bg-white text-[#5F6A7B] hover:bg-[#EFF6FF]'
                  }`}
                >
                  Calistung Bawaan (Default)
                </button>
                <button
                  type="button"
                  data-testid="calistung-source-pack-btn"
                  onClick={() => {
                    onChangeConfig({contentSource: 'pack'});
                    if (effectivePack && onSelectPack && effectivePack.id !== activePack?.id) {
                      onSelectPack(effectivePack.id);
                    }
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    config.contentSource === 'pack'
                      ? 'bg-[#0F766E] text-white shadow-2xs'
                      : 'bg-white text-[#5F6A7B] hover:bg-[#ECFAF8]'
                  }`}
                >
                  Paket Bank Soal ({compatiblePacks.length})
                </button>
              </div>

              {config.contentSource === 'pack' ? (
                <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                  {compatiblePacks.length > 0 ? (
                    <select
                      aria-label="Pilih paket soal dari Bank Soal"
                      data-testid="calistung-lobby-pack-select"
                      value={effectivePack?.id ?? ''}
                      onChange={(e) => onSelectPack?.(e.target.value)}
                      className="max-w-[260px] flex-1 truncate rounded-lg border border-[#99F6E4] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F766E]"
                    >
                      {compatiblePacks.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} (Fase {p.phase} · {p.itemCount} soal)
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-[11px] font-bold text-[#B45309]">
                      Belum ada paket cocok — otomatis dilengkapi materi bawaan
                    </span>
                  )}
                </div>
              ) : (
                <div className="hidden items-center gap-1.5 sm:flex">
                  {CALISTUNG_STICKERS.slice(0, 6).map((st) => {
                    const unlocked = unlockedStickerIds.includes(st.id);
                    return (
                      <span
                        key={st.id}
                        title={unlocked ? st.name : 'Terkunci — selesaikan 5 tantangan!'}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-lg border text-xs ${
                          unlocked
                            ? 'border-[#F59E0B] bg-[#FEF3C7]'
                            : 'border-[#E2E8F0] bg-white opacity-40 grayscale'
                        }`}
                      >
                        {st.emoji}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4 Giant 2.5D Station Launch Tiles */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 phone-landscape:grid-cols-4! phone-landscape:gap-1.5!">
              {STATION_CARDS.map((card) => {
                const isSelected = config.station === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    data-testid={`calistung-station-${card.id}`}
                    onMouseEnter={() => {
                      if (card.id !== 'campur') setHoveredStation(card.id);
                    }}
                    onMouseLeave={() => setHoveredStation(null)}
                    onClick={() => handleLaunch(card.id)}
                    className={`sdp-pressable group flex items-center justify-between gap-2 rounded-2xl border-2 border-b-[5px] bg-gradient-to-br px-3 py-2 text-left shadow-xs transition-transform hover:-translate-y-0.5 active:translate-y-0.5 phone-landscape:px-2.5! phone-landscape:py-1.5! ${card.bgClass} ${card.borderClass} ${
                      isSelected ? 'ring-2 ring-[#1B4FD8]/30' : ''
                    } ${childTouchZone ? 'min-h-[68px]' : 'min-h-[60px]'} phone-landscape:min-h-[54px]!`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="text-2xl leading-none sm:text-3xl phone-landscape:text-xl!"
                        aria-hidden="true"
                      >
                        {card.emoji}
                      </span>
                      <div className="min-w-0">
                        <h3
                          className="font-display truncate text-sm font-black tracking-tight sm:text-base phone-landscape:text-xs!"
                          style={{color: card.accentHex}}
                        >
                          {card.title}
                        </h3>
                        <p className="truncate text-[10px] font-bold text-[#3D4756] sm:text-[11px] phone-landscape:hidden!">
                          {card.subtitle}
                        </p>
                      </div>
                    </div>
                    <span
                      className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-xl text-white sm:inline-flex"
                      style={{backgroundColor: card.accentHex}}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Discreet Teacher / Parent Settings Modal */}
      {teacherModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pengaturan Guru dan Orang Tua"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/50 p-3"
        >
          <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[#DFDCD4] bg-white p-5 shadow-xl phone-landscape:p-4!">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#151B26]">
                  Pengaturan Guru &amp; Orang Tua
                </h3>
                <p className="text-xs font-medium text-[#5F6A7B]">
                  Sesuaikan jenjang usia, sumber paket soal, mode regu kelas, &amp; aksesibilitas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTeacherModalOpen(false)}
                aria-label="Tutup pengaturan"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#3D4756] hover:bg-[#F1F5F9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Tingkat Usia */}
              <div>
                <p className="mb-1.5 text-xs font-extrabold text-[#3D4756]">
                  Tingkat Usia Anak
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      {id: 'paud', title: 'PAUD Pemula (4–5 th)', desc: 'Vokal, pola, 1–5'},
                      {id: 'fase_a', title: 'TK B / SD Kls 1–2', desc: 'A–Z, a–z, 0–9, +/-'},
                    ] as const
                  ).map((tier: {id: CalistungAgeTier; title: string; desc: string}) => {
                    const active = config.ageTier === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => onChangeConfig({ageTier: tier.id})}
                        className={`rounded-2xl border-2 p-3 text-left transition-colors ${
                          active
                            ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                            : 'border-[#E2E8F0] bg-white text-[#3D4756]'
                        }`}
                      >
                        <p className="text-xs font-extrabold">{tier.title}</p>
                        <p className="mt-0.5 text-[11px] font-medium opacity-80">
                          {tier.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mode Bermain & Jumlah Tantangan */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="mb-1.5 text-xs font-extrabold text-[#3D4756]">
                    Mode Bermain
                  </p>
                  <div className="flex gap-1.5 rounded-xl bg-[#F1F5F9] p-1">
                    {(
                      [
                        {id: 'solo', label: 'Solo'},
                        {id: 'local_teams', label: '2 Regu IFP'},
                      ] as const
                    ).map((m: {id: PlayMode; label: string}) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangeConfig({playMode: m.id})}
                        className={`flex-1 rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                          config.playMode === m.id
                            ? 'bg-white text-[#1B4FD8] shadow-xs'
                            : 'text-[#5F6A7B]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-extrabold text-[#3D4756]">
                    Jumlah Tantangan / Set
                  </p>
                  <div className="flex gap-1.5 rounded-xl bg-[#F1F5F9] p-1">
                    {([5, 10] as const).map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={() => onChangeConfig({roundLength: len})}
                        className={`flex-1 rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                          config.roundLength === len
                            ? 'bg-white text-[#0F766E] shadow-xs'
                            : 'text-[#5F6A7B]'
                        }`}
                      >
                        {len} Soal
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {config.playMode === 'local_teams' && (
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <label className="text-xs font-bold text-[#DC2626]">
                    Nama Regu 1
                    <input
                      type="text"
                      maxLength={18}
                      value={config.teamNames[0]}
                      onChange={(e) =>
                        onChangeConfig({
                          teamNames: [e.target.value, config.teamNames[1]],
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#151B26]"
                    />
                  </label>
                  <label className="text-xs font-bold text-[#1D4ED8]">
                    Nama Regu 2
                    <input
                      type="text"
                      maxLength={18}
                      value={config.teamNames[1]}
                      onChange={(e) =>
                        onChangeConfig({
                          teamNames: [config.teamNames[0], e.target.value],
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#151B26]"
                    />
                  </label>
                </div>
              )}

              {/* Sumber Konten (Bank Bawaan vs Paket Soal Guru) */}
              <div>
                <p className="mb-1.5 text-xs font-extrabold text-[#3D4756]">
                  Sumber Materi
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      {
                        id: 'builtin',
                        title: 'Kurikulum Bawaan (Default)',
                        desc: '60+ kata, A–Z, a–z, 0–9 offline',
                      },
                      {
                        id: 'pack',
                        title: 'Paket Bank Soal',
                        desc:
                          compatiblePackCount > 0
                            ? `${compatiblePackCount} paket cocok tersedia`
                            : 'Pakai soal buatan guru',
                      },
                    ] as const
                  ).map((src: {id: CalistungContentSource; title: string; desc: string}) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => onChangeConfig({contentSource: src.id})}
                      className={`rounded-2xl border-2 p-3 text-left transition-colors ${
                        config.contentSource === src.id
                          ? 'border-[#0F766E] bg-[#ECFAF8] text-[#0F766E]'
                          : 'border-[#E2E8F0] bg-white text-[#3D4756]'
                      }`}
                    >
                      <p className="text-xs font-extrabold">{src.title}</p>
                      <p className="mt-0.5 text-[11px] font-medium opacity-80">
                        {src.desc}
                      </p>
                    </button>
                  ))}
                </div>

                {config.contentSource === 'pack' && (
                  <div className="mt-2.5 space-y-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3D4756]">
                        <Sparkles className="h-3.5 w-3.5 text-[#0F766E]" />
                        <span>Pilih Paket Bank Soal:</span>
                      </span>
                      {onCreateNewPack && (
                        <button
                          type="button"
                          onClick={() => {
                            setTeacherModalOpen(false);
                            onCreateNewPack();
                          }}
                          className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1B4FD8] hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Buat Paket</span>
                        </button>
                      )}
                    </div>
                    {compatiblePacks.length > 0 ? (
                      <select
                        value={effectivePack?.id ?? compatiblePacks[0].id}
                        onChange={(e) => onSelectPack?.(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#151B26]"
                      >
                        {compatiblePacks.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} (Fase {p.phase} · {p.itemCount} soal)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-xs font-medium text-[#5F6A7B]">
                        Belum ada paket kompatibel. Sistem otomatis melengkapi dengan Bank Calistung bawaan.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Audio & Kurangi Animasi */}
              <div className="grid grid-cols-2 gap-2.5 border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-extrabold text-[#151B26] hover:bg-[#F1F5F9]"
                >
                  {config.audioEnabled ? (
                    <Volume2 className="h-4 w-4 text-[#1B4FD8]" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[#64748B]" />
                  )}
                  <span>
                    {config.audioEnabled ? 'Audio: Aktif' : 'Audio: Nonaktif'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleReducedMotion}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-extrabold ${
                    reducedMotion
                      ? 'border-[#F59E0B] bg-[#FEF7E6] text-[#B45309]'
                      : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#151B26]'
                  }`}
                >
                  <Users className="h-4 w-4" />
                  <span>
                    {reducedMotion ? 'Kurangi Animasi: Ya' : 'Animasi Penuh'}
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setTeacherModalOpen(false)}
                className="sdp-pressable min-h-[48px] rounded-2xl bg-[#1B4FD8] px-6 text-sm font-extrabold text-white hover:bg-[#163FB0]"
              >
                Simpan &amp; Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
