import React, {useState} from 'react';
import {
  BookOpen,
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
  type CalistungAgeTier,
  type CalistungStationId,
} from './calistungBank';
import type {CalistungConfig, CalistungContentSource} from './engine';
import {KawaiiEyes, WonderlandBackdrop} from './WonderlandBackdrop';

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
    subtitle: 'Balon Kata & Suku Kata',
    emoji: '🔤',
    bgClass: 'from-[#EFF6FF] to-[#DBEAFE]',
    borderClass: 'border-[#3B82F6] border-b-[#1D4ED8]',
    accentHex: '#1D4ED8',
    voicePrompt: 'Wahana Baca! Ayo susun suku kata menjadi kata seru!',
  },
  {
    id: 'tulis',
    title: 'TULIS',
    subtitle: 'Jiplak Pelangi & Lebah',
    emoji: '✏️',
    bgClass: 'from-[#FFFBEB] to-[#FEF3C7]',
    borderClass: 'border-[#F59E0B] border-b-[#B45309]',
    accentHex: '#B45309',
    voicePrompt: 'Wahana Tulis! Ayo ikuti lebah pemandu dengan kuas pelangi!',
  },
  {
    id: 'hitung',
    title: 'HITUNG',
    subtitle: 'Keranjang Kebun Buah',
    emoji: '🍎',
    bgClass: 'from-[#ECFDF5] to-[#D1FAE5]',
    borderClass: 'border-[#10B981] border-b-[#047857]',
    accentHex: '#047857',
    voicePrompt: 'Wahana Hitung! Ayo masukkan buah segar ke keranjang!',
  },
  {
    id: 'campur',
    title: 'TAMAN CAMPUR',
    subtitle: 'Baca, Tulis & Hitung',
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

  const compatiblePacks = availablePacks.filter(
    (p) =>
      p.phase === 'A' &&
      p.supportedTypes.some(
        (t) => t === 'pilihan_ganda' || t === 'boolean' || t === 'sequence',
      ),
  );

  return (
    <div
      data-testid="calistung-lobby"
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto rounded-3xl border border-[#DFDCD4] bg-[#FFFDF5] p-3 sm:p-5 phone-landscape:p-2.5!"
    >
      <WonderlandBackdrop reducedMotion={reducedMotion} />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-3 phone-landscape:gap-2!">
        {/* Top Welcome Banner + Discreet Teacher Gear */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#E2E8F0] bg-white/92 px-3.5 py-2.5 shadow-xs backdrop-blur-xs sm:px-5 sm:py-3 phone-landscape:px-3! phone-landscape:py-1.5!">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#F59E0B] bg-gradient-to-br from-[#FEF08A] to-[#F59E0B] text-2xl shadow-xs phone-landscape:h-9! phone-landscape:w-9! phone-landscape:text-xl!">
              <span aria-hidden="true">🌈</span>
            </div>
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg font-extrabold text-[#151B26] sm:text-2xl phone-landscape:text-base!">
                Taman Pintar Calistung!
              </h2>
              <p className="truncate text-xs font-semibold text-[#5F6A7B] sm:text-sm phone-landscape:text-[11px]!">
                Ketuk satu wahana ceria untuk mulai bermain &amp; kumpulkan stiker!
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSpeakSample(
                  'Selamat datang di Taman Pintar Calistung! Pilih wahana Baca, Tulis, Hitung, atau Taman Campur!',
                );
              }}
              aria-label="Dengarkan sapaan taman bermain"
              className="sdp-pressable inline-flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#BFDBFE] bg-[#EFF6FF] text-[#1B4FD8] hover:bg-[#DBEAFE] phone-landscape:h-9! phone-landscape:w-9!"
            >
              <Volume2 className="h-5 w-5 phone-landscape:h-4! phone-landscape:w-4!" />
            </button>

            <button
              type="button"
              data-testid="calistung-teacher-settings-btn"
              onClick={() => setTeacherModalOpen(true)}
              className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#3D4756] hover:bg-[#F3F1EB] whitespace-nowrap phone-landscape:min-h-[36px]! phone-landscape:px-2.5!"
            >
              <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Pengaturan Guru</span>
            </button>
          </div>
        </div>

        {/* Giant 1-Tap Child-Friendly Station Cards (2.5D Extruded Clay Style) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4 phone-landscape:grid-cols-4! phone-landscape:gap-2!">
          {STATION_CARDS.map((card) => {
            const isSelected = config.station === card.id;
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`calistung-station-${card.id}`}
                onClick={() => {
                  onChangeConfig({station: card.id});
                  onSpeakSample(card.voicePrompt);
                  onLaunchStation(card.id);
                }}
                className={`sdp-pressable group relative flex items-center justify-between gap-3 rounded-3xl border-2 border-b-[7px] bg-gradient-to-br p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 active:translate-y-1 sm:p-5 phone-landscape:flex-col! phone-landscape:items-center! phone-landscape:justify-center! phone-landscape:p-2.5! phone-landscape:text-center! ${card.bgClass} ${card.borderClass} ${
                  isSelected ? 'ring-4 ring-[#1B4FD8]/25' : ''
                } ${childTouchZone ? 'min-h-[92px]' : 'min-h-[82px]'} phone-landscape:min-h-[112px]!`}
              >
                <div className="flex items-center gap-3.5 phone-landscape:flex-col! phone-landscape:gap-1.5!">
                  <div className="relative flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-white/80 bg-white/95 shadow-xs phone-landscape:h-11! phone-landscape:w-11!">
                    <span
                      className="text-3xl leading-none sm:text-4xl phone-landscape:text-2xl!"
                      aria-hidden="true"
                    >
                      {card.emoji}
                    </span>
                    <span className="mt-0.5">
                      <KawaiiEyes size="sm" />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3
                      className="font-display text-xl font-black tracking-tight sm:text-2xl phone-landscape:text-base!"
                      style={{color: card.accentHex}}
                    >
                      {card.title}
                    </h3>
                    <p className="text-xs font-bold text-[#3D4756] sm:text-sm phone-landscape:line-clamp-1! phone-landscape:text-[11px]!">
                      {card.subtitle}
                    </p>
                  </div>
                </div>

                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs transition-transform group-hover:scale-105 phone-landscape:hidden!"
                  style={{backgroundColor: card.accentHex}}
                >
                  <Play className="h-6 w-6 fill-current" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Sticker Album + Quick Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DFDCD4] bg-white/92 px-3.5 py-2.5 backdrop-blur-xs sm:px-4 phone-landscape:px-3! phone-landscape:py-1.5!">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#B45309] whitespace-nowrap">
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Album Stiker ({unlockedStickerIds.length}/{CALISTUNG_STICKERS.length}):</span>
            </span>
            <div className="flex items-center gap-1.5">
              {CALISTUNG_STICKERS.map((st) => {
                const unlocked = unlockedStickerIds.includes(st.id);
                return (
                  <span
                    key={st.id}
                    title={unlocked ? st.name : 'Terkunci — selesaikan 5 tantangan!'}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-base transition-transform phone-landscape:h-6! phone-landscape:w-6! phone-landscape:text-sm! ${
                      unlocked
                        ? 'scale-100 border-[#F59E0B] bg-[#FEF3C7]'
                        : 'border-[#E2E8F0] bg-[#F1F5F9] opacity-40 grayscale'
                    }`}
                  >
                    {st.emoji}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-[#5F6A7B]">
            <span>
              {config.ageTier === 'paud' ? 'PAUD (4–5 th)' : 'TK B & SD Kls 1–2'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {config.playMode === 'local_teams' ? '2 Regu Bergantian' : 'Main Sendiri'}
            </span>
            {config.contentSource === 'pack' && activePack && (
              <>
                <span aria-hidden="true">·</span>
                <span className="max-w-[140px] truncate text-[#0F766E]">
                  Paket: {activePack.title}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Discreet Teacher / Parent Settings Modal */}
      {teacherModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pengaturan Guru dan Orang Tua"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/45 p-3 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[#DFDCD4] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#151B26]">
                  Pengaturan Guru &amp; Orang Tua
                </h3>
                <p className="text-xs font-medium text-[#5F6A7B]">
                  Sesuaikan jenjang usia, sumber soal, mode regu kelas, &amp; aksesibilitas.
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
                        title: 'Kurikulum Calistung Bawaan',
                        desc: '60+ kata, A–Z, a–z, 0–9 offline',
                      },
                      {
                        id: 'pack',
                        title: 'Paket Soal Guru (Fase A)',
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
                        <BookOpen className="h-3.5 w-3.5 text-[#0F766E]" />
                        <span>Pilih Paket Soal Fase A:</span>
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
                        value={activePack?.id ?? compatiblePacks[0].id}
                        onChange={(e) => onSelectPack?.(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#151B26]"
                      >
                        {compatiblePacks.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} ({p.itemCount} soal)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-xs font-medium text-[#5F6A7B]">
                        Belum ada paket Fase A bertipe PG/Benar-Salah/Urutan. Sistem otomatis melengkapi dengan Bank Calistung bawaan.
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
