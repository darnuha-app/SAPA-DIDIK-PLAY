import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Hand,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {AudioSpeakerButton} from '../../core/media/AudioSpeakerButton';
import {MathTextRenderer} from '../../core/media/MathTextRenderer';
import {VisualMediaRenderer} from '../../core/media/VisualMediaRenderer';
import type {UniversalQuestionItem} from '../../core/questions/universalSchema';
import type {GameStagePluginProps} from '../../core/registry/types';
import {
  clearAllSandboxDummyBundles,
  getAllQuestionPacks,
  getMediaBlobsByPack,
  getPackWithUniversalItems,
  getRecentLocalScores,
  getStoreCounts,
  writeSandboxDummyBundle,
} from '../../core/storage/indexedDb';
import {formatStorageBytes} from '../../core/storage/persistence';
import {
  QUESTION_TYPE_LABELS,
  type LocalScoreHistoryRecord,
  type QuestionPackRecord,
  type StoreCounts,
} from '../../core/storage/schema';
import {ALL_LOCAL_SVG_ASSETS} from '../../design/localShapes';

type SandboxTab = 'media_preview' | 'ergonomics' | 'storage';

const STORE_METADATA: ReadonlyArray<{
  key: keyof StoreCounts;
  title: string;
  role: string;
}> = [
  {
    key: 'question_packs',
    title: 'question_packs',
    role: 'Metadata paket (bundled vs user_custom)',
  },
  {
    key: 'question_items',
    title: 'question_items',
    role: 'Item soal terindeks packId (6 tipe)',
  },
  {
    key: 'media_blobs',
    title: 'media_blobs',
    role: 'Blob audio/media terpisah (RAM hemat)',
  },
  {
    key: 'session_license_cache',
    title: 'session_license_cache',
    role: 'Cache profil, preferensi & slot lisensi',
  },
  {
    key: 'local_scores_history',
    title: 'local_scores_history',
    role: 'Riwayat skor permainan offline lokal',
  },
];

export const ErgonomicSandboxPlugin: React.FC<GameStagePluginProps> = ({
  activePack,
  childTouchZone,
  isOnline,
  storageStatus,
  onDataMutated,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
}) => {
  const [sandboxTab, setSandboxTab] = useState<SandboxTab>('media_preview');

  // Stage 1C-2 live KaTeX + Visual 3 Lapis + Audio Hybrid preview state
  const [packItems, setPackItems] = useState<UniversalQuestionItem[]>([]);
  const [activeItemIndex, setActiveItemIndex] = useState(0);
  const [audioMuted, setAudioMuted] = useState(false);

  // Ergonomic test state (expanded to all 14 local offline SD SVGs)
  const [selectedShapeId, setSelectedShapeId] = useState<string>(
    ALL_LOCAL_SVG_ASSETS[0].id,
  );
  const [tapCount, setTapCount] = useState<number>(0);
  const [measuredTarget, setMeasuredTarget] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const firstPadButtonRef = useRef<HTMLButtonElement | null>(null);

  // Storage test state
  const [counts, setCounts] = useState<StoreCounts | null>(null);
  const [storedPacks, setStoredPacks] = useState<QuestionPackRecord[]>([]);
  const [recentScores, setRecentScores] = useState<LocalScoreHistoryRecord[]>(
    [],
  );
  const [latestBlobSummary, setLatestBlobSummary] = useState<string | null>(
    null,
  );
  const [storageBusy, setStorageBusy] = useState(false);
  const [storageFeedback, setStorageFeedback] = useState<string | null>(null);

  const selectedShape =
    ALL_LOCAL_SVG_ASSETS.find((shape) => shape.id === selectedShapeId) ??
    ALL_LOCAL_SVG_ASSETS[0];

  useEffect(() => {
    if (!activePack) {
      setPackItems([]);
      setActiveItemIndex(0);
      return;
    }
    let cancelled = false;
    void getPackWithUniversalItems(activePack.id).then((loaded) => {
      if (cancelled) return;
      setPackItems(loaded?.items ?? []);
      setActiveItemIndex(0);
    });
    return () => {
      cancelled = true;
    };
  }, [activePack]);

  const currentQuestion = packItems[activeItemIndex] ?? null;

  // Measure actual rendered touch button dimensions to verify >= 64x64 px standard
  useEffect(() => {
    if (sandboxTab !== 'ergonomics' || !firstPadButtonRef.current) {
      return;
    }

    const measure = () => {
      if (!firstPadButtonRef.current) {
        return;
      }
      const rect = firstPadButtonRef.current.getBoundingClientRect();
      setMeasuredTarget({
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(firstPadButtonRef.current);
    return () => observer.disconnect();
  }, [sandboxTab, childTouchZone]);

  const refreshStorageSnapshot = useCallback(async () => {
    setStorageBusy(true);
    try {
      const [nextCounts, packs, scores] = await Promise.all([
        getStoreCounts(),
        getAllQuestionPacks(),
        getRecentLocalScores(),
      ]);
      setCounts(nextCounts);
      setStoredPacks(packs);
      setRecentScores(scores.slice(0, 5));

      const latestCustom = packs.find((p) => p.source === 'user_custom');
      if (latestCustom) {
        const blobs = await getMediaBlobsByPack(latestCustom.id);
        setLatestBlobSummary(
          blobs.length > 0
            ? `${blobs.length} blob terpisah (${blobs[0].sizeBytes} B, ${blobs[0].mimeType}) untuk ${latestCustom.title}`
            : null,
        );
      } else {
        setLatestBlobSummary(null);
      }
    } finally {
      setStorageBusy(false);
    }
  }, []);

  useEffect(() => {
    void refreshStorageSnapshot();
  }, [refreshStorageSnapshot]);

  const handleWriteDummy = async () => {
    setStorageBusy(true);
    setStorageFeedback(null);
    try {
      const created = await writeSandboxDummyBundle();
      await refreshStorageSnapshot();
      await onDataMutated();
      setStorageFeedback(
        `Berhasil menulis paket dummy (${created.packId}), item soal, blob media terpisah, dan skor lokal ke IndexedDB.`,
      );
    } catch (err) {
      setStorageFeedback(
        err instanceof Error ? err.message : 'Gagal menyimpan data uji lokal.',
      );
    } finally {
      setStorageBusy(false);
    }
  };

  const handleClearDummy = async () => {
    setStorageBusy(true);
    setStorageFeedback(null);
    try {
      const deletedCount = await clearAllSandboxDummyBundles();
      await refreshStorageSnapshot();
      await onDataMutated();
      setStorageFeedback(
        deletedCount > 0
          ? `${deletedCount} paket uji kustom dihapus beserta item & blob terkait. Paket bawaan tetap aman.`
          : 'Tidak ada data dummy kustom untuk dihapus. Paket bawaan tetap terlindungi.',
      );
    } catch (err) {
      setStorageFeedback(
        err instanceof Error ? err.message : 'Gagal menghapus data uji lokal.',
      );
    } finally {
      setStorageBusy(false);
    }
  };

  const customPackCount = storedPacks.filter(
    (pack) => pack.source === 'user_custom',
  ).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      {/* Sandbox Mode Switcher (Compact, High-Contrast >= 48px targets) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Mode pengujian sandbox"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8EEF5] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sandboxTab === 'media_preview'}
            data-testid="sandbox-tab-media"
            onClick={() => setSandboxTab('media_preview')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-lg px-4 text-sm font-extrabold transition-colors whitespace-nowrap ${
              sandboxTab === 'media_preview'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-[#475569] hover:text-[#0B1324]'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>KaTeX, Visual &amp; Audio Hybrid</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sandboxTab === 'ergonomics'}
            data-testid="sandbox-tab-ergonomics"
            onClick={() => setSandboxTab('ergonomics')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-lg px-4 text-sm font-extrabold transition-colors whitespace-nowrap ${
              sandboxTab === 'ergonomics'
                ? 'bg-white text-[#0B1324] shadow-xs'
                : 'text-[#475569] hover:text-[#0B1324]'
            }`}
          >
            <Hand className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Ergonomi &amp; 14 SVG Lokal</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sandboxTab === 'storage'}
            data-testid="sandbox-tab-storage"
            onClick={() => setSandboxTab('storage')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-lg px-4 text-sm font-extrabold transition-colors whitespace-nowrap ${
              sandboxTab === 'storage'
                ? 'bg-white text-[#0B1324] shadow-xs'
                : 'text-[#475569] hover:text-[#0B1324]'
            }`}
          >
            <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>IndexedDB (5 Store)</span>
          </button>
        </div>

        <p className="text-xs font-semibold text-[#475569]">
          Paket aktif:{' '}
          <strong className="text-[#0B1324]">
            {activePack ? activePack.title : 'Mode Mandiri'}
          </strong>{' '}
          · Status:{' '}
          <strong className={isOnline ? 'text-[#047857]' : 'text-[#B45309]'}>
            {isOnline ? 'Daring' : 'Offline Total'}
          </strong>
        </p>
      </div>

      {/* TAB 0 (Stage 1C-2): KATEX OFFLINE + VISUAL 3 LAPIS + AUDIO HYBRID STAGE PREVIEW */}
      {sandboxTab === 'media_preview' && (
        <div
          data-testid="sandbox-media-preview-stage"
          className={`flex min-h-0 flex-1 flex-col gap-4 overflow-hidden ${
            childTouchZone ? 'justify-between' : 'justify-start'
          }`}
        >
          {currentQuestion ? (
            <>
              <section className="flex min-h-0 flex-1 flex-col justify-center gap-5 overflow-y-auto rounded-2xl border border-[#CBD5E1] bg-white p-6 md:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#475569]">
                  <span>
                    Soal {activeItemIndex + 1} dari {packItems.length} ·{' '}
                    {QUESTION_TYPE_LABELS[currentQuestion.tipe]} · Visual:{' '}
                    {currentQuestion.visual_type} · Audio:{' '}
                    {currentQuestion.audio_type}
                    {currentQuestion.enable_tts ? ' (TTS Aktif)' : ''}
                  </span>
                  {companionSpeakerActive && (
                    <span className="text-[#047857]">
                      Companion Speaker HP Guru Aktif
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
                  <VisualMediaRenderer
                    visualType={currentQuestion.visual_type}
                    visualContent={currentQuestion.visual_content}
                    isOnline={isOnline}
                    size="ifp"
                    alt={`Visual soal ${activeItemIndex + 1}`}
                  />

                  <div className="min-w-0 flex-1 space-y-4">
                    <div
                      data-testid="sandbox-katex-question"
                      className="text-2xl font-extrabold leading-snug text-[#0B1324] md:text-3xl"
                    >
                      <MathTextRenderer text={currentQuestion.pertanyaan} />
                    </div>

                    {currentQuestion.tipe === 'pilihan_ganda' && (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {currentQuestion.opsi.map((opt, idx) => (
                          <div
                            key={idx}
                            className={`rounded-xl border-2 px-4 py-3 text-base font-bold ${
                              opt === currentQuestion.kunci
                                ? 'border-[#047857] bg-[#ECFDF5] text-[#065F46]'
                                : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0B1324]'
                            }`}
                          >
                            <MathTextRenderer text={opt} />
                          </div>
                        ))}
                      </div>
                    )}

                    {currentQuestion.tipe === 'pair' && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {currentQuestion.pasangan.map((p, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm font-bold text-[#0B1324]"
                          >
                            <MathTextRenderer text={p.kiri} /> ↔{' '}
                            <MathTextRenderer text={p.kanan} />
                          </div>
                        ))}
                      </div>
                    )}

                    {currentQuestion.tipe === 'sequence' && (
                      <ol className="list-decimal space-y-1.5 pl-5 text-base font-semibold text-[#0B1324]">
                        {currentQuestion.urutan.map((step, idx) => (
                          <li key={idx}>
                            <MathTextRenderer text={step} />
                          </li>
                        ))}
                      </ol>
                    )}

                    {currentQuestion.tipe === 'boolean' && (
                      <p className="text-base font-bold text-[#047857]">
                        Kunci Biner: {currentQuestion.kunci} (
                        {currentQuestion.label_benar} /{' '}
                        {currentQuestion.label_salah})
                      </p>
                    )}

                    {currentQuestion.tipe === 'group' && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {currentQuestion.kategori.map((cat) => (
                          <div
                            key={cat}
                            className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3"
                          >
                            <p className="text-xs font-extrabold text-[#1D4ED8]">
                              {cat}
                            </p>
                            <p className="mt-1 text-sm font-semibold text-[#0B1324]">
                              {currentQuestion.item_kategori
                                .filter((it) => it.kategori === cat)
                                .map((it) => it.teks)
                                .join(' · ')}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {currentQuestion.tipe === 'media_clue' && (
                      <div className="space-y-1 text-base text-[#0B1324]">
                        <p className="font-bold text-[#047857]">
                          Target Jawaban: {currentQuestion.jawaban}
                        </p>
                        <ul className="list-disc pl-5 text-sm font-medium text-[#334155]">
                          {currentQuestion.petunjuk.map((hint, idx) => (
                            <li key={idx}>
                              <MathTextRenderer text={hint} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {currentQuestion.pembahasan && (
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#334155]">
                        <strong>Pembahasan:</strong>{' '}
                        <MathTextRenderer text={currentQuestion.pembahasan} />
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Bottom Ergonomic Control Strip (>= 64x64px Speaker + Navigation in Child Touch Zone) */}
              <section
                className={`flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border-2 bg-white p-4 ${
                  childTouchZone
                    ? 'mt-auto border-[#1D4ED8] bg-[#EFF6FF]/40'
                    : 'border-[#CBD5E1]'
                }`}
              >
                <AudioSpeakerButton
                  questionId={currentQuestion.id}
                  audioType={currentQuestion.audio_type}
                  audioContent={currentQuestion.audio_content}
                  enableTts={currentQuestion.enable_tts}
                  textToSpeak={currentQuestion.pertanyaan}
                  lang={activePack?.bahasa ?? 'id-ID'}
                  isOnline={isOnline}
                  muted={audioMuted}
                  onToggleMute={() => setAudioMuted((prev) => !prev)}
                  ifpSize={true}
                  companionModeActive={companionSpeakerActive}
                  onCompanionDispatch={onCompanionAudioDispatch}
                />

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    data-testid="sandbox-prev-question"
                    disabled={activeItemIndex === 0}
                    onClick={() =>
                      setActiveItemIndex((prev) => Math.max(0, prev - 1))
                    }
                    className="inline-flex min-h-[64px] min-w-[64px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#CBD5E1] bg-white px-4 text-sm font-extrabold text-[#0B1324] hover:bg-[#F1F5F9] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </button>

                  <button
                    type="button"
                    data-testid="sandbox-next-question"
                    disabled={activeItemIndex >= packItems.length - 1}
                    onClick={() =>
                      setActiveItemIndex((prev) =>
                        Math.min(packItems.length - 1, prev + 1),
                      )
                    }
                    className="inline-flex min-h-[64px] min-w-[64px] items-center justify-center gap-1.5 rounded-2xl bg-[#0B1324] px-5 text-sm font-extrabold text-white hover:bg-[#1E293B] disabled:opacity-40"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </section>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-2xl border border-[#CBD5E1] bg-white p-8 text-center text-base font-bold text-[#475569]">
              Pilih paket soal di Game Hub untuk menguji penyajian KaTeX, Visual
              3 Lapis, dan Audio Hybrid.
            </div>
          )}
        </div>
      )}

      {/* TAB 1: ERGONOMICS & LOCAL SVG ASSETS */}
      {sandboxTab === 'ergonomics' && (
        <div
          className={`flex min-h-0 flex-1 flex-col gap-4 overflow-hidden ${
            childTouchZone ? 'justify-between' : 'justify-start'
          }`}
        >
          {/* Upper Classroom Display Zone — readable from 4-5 meters */}
          <section
            className={`flex items-center justify-between gap-8 rounded-2xl border border-[#CBD5E1] bg-white px-6 py-6 md:px-10 ${
              childTouchZone ? 'flex-1' : 'shrink-0'
            }`}
          >
            <div className="flex items-center gap-6 md:gap-8">
              <div
                className={`flex shrink-0 items-center justify-center rounded-3xl border border-[#CBD5E1] bg-[#F4F6F9] p-4 ${
                  childTouchZone
                    ? 'h-32 w-32 md:h-44 md:w-44'
                    : 'h-24 w-24 md:h-28 md:w-28'
                }`}
              >
                <img
                  src={selectedShape.svgPath}
                  alt={`Bentuk geometri ${selectedShape.name}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-[#475569] md:text-sm">
                  {childTouchZone
                    ? 'Zona Tampilan Atas (Jarak Baca 4–5 Meter) · Tombol Siswa di Bawah'
                    : 'Zona Tampilan Standar · Aset SVG Lokal Offline'}
                </p>
                <h2
                  data-testid="selected-shape-title"
                  className={`mt-1.5 font-extrabold tracking-tight text-[#0B1324] ${
                    childTouchZone
                      ? 'text-3xl md:text-5xl'
                      : 'text-2xl md:text-4xl'
                  }`}
                >
                  {selectedShape.name}
                </h2>
                <p className="mt-2 text-base font-semibold text-[#334155] md:text-lg">
                  {selectedShape.sidesLabel} ·{' '}
                  <code className="font-mono-data text-sm text-[#475569]">
                    {selectedShape.svgPath}
                  </code>
                </p>
              </div>
            </div>

            {/* Real ergonomic telemetry (actual measured pixels & tap count) */}
            <div className="hidden shrink-0 flex-col items-end gap-2 border-l border-[#E2E8F0] pl-8 text-right md:flex">
              <p className="text-xs font-semibold text-[#475569]">
                Ukuran Tombol Terukur (Min 64×64 px)
              </p>
              <p
                data-testid="measured-target-size"
                className="font-mono-data text-2xl font-extrabold text-[#047857]"
              >
                {measuredTarget
                  ? `${measuredTarget.width} × ${measuredTarget.height} px`
                  : '≥ 80 × 80 px'}
              </p>
              <div className="mt-1 flex items-center gap-3 text-sm font-bold text-[#334155] tabular-nums">
                <span data-testid="tap-counter">Total sentuhan: {tapCount}</span>
                <button
                  type="button"
                  onClick={() => setTapCount(0)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3.5 text-xs font-bold text-[#0B1324] hover:bg-[#F1F5F9]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </section>

          {/* Interactive Student Response Zone — Shifts to Bottom Child Reach Zone when Fase A toggle is ON */}
          <section
            data-testid="child-touch-zone-pad"
            data-aligned={childTouchZone ? 'bottom' : 'standard'}
            className={`rounded-2xl border-2 bg-white p-5 transition-colors ${
              childTouchZone
                ? 'mt-auto border-[#1D4ED8] bg-[#EFF6FF]/40'
                : 'border-[#CBD5E1]'
            }`}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#0B1324]">
                {childTouchZone
                  ? 'Zona Jangkauan Bawah Fase A (Kelas 1–2) — Target Sentuh Ekstra Lega'
                  : 'Area Sentuh Interaktif Siswa (Target ≥ 64×64 px)'}
              </p>
              <span className="text-xs font-semibold text-[#475569] md:hidden tabular-nums">
                Sentuhan: {tapCount}
              </span>
            </div>

            <div className="grid max-h-48 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-4 lg:grid-cols-7">
              {ALL_LOCAL_SVG_ASSETS.map((shape, index) => {
                const isSelected = shape.id === selectedShapeId;
                return (
                  <button
                    key={shape.id}
                    ref={index === 0 ? firstPadButtonRef : undefined}
                    type="button"
                    data-testid={`shape-pad-${shape.id}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedShapeId(shape.id);
                      setTapCount((prev) => prev + 1);
                    }}
                    className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 px-2.5 py-3 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                      childTouchZone
                        ? 'min-h-[104px] min-w-[80px]'
                        : 'min-h-[92px] min-w-[76px]'
                    } ${
                      isSelected
                        ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#0B1324]'
                        : 'border-[#CBD5E1] bg-white text-[#0B1324] hover:border-[#64748B]'
                    }`}
                  >
                    <img
                      src={shape.svgPath}
                      alt={shape.name}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 object-contain md:h-12 md:w-12"
                    />
                    <span className="text-center text-xs font-extrabold tracking-tight md:text-sm">
                      {shape.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: INDEXEDDB 5-STORE OFFLINE CRUD TEST */}
      {sandboxTab === 'storage' && (
        <div
          className={`flex min-h-0 flex-1 flex-col gap-4 overflow-hidden ${
            childTouchZone ? 'justify-end' : 'justify-between'
          }`}
        >
          {/* 5 Logical IndexedDB Stores Overview */}
          <section className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-5">
            {STORE_METADATA.map((store) => (
              <div
                key={store.key}
                data-testid={`store-count-${store.key}`}
                className="rounded-xl border border-[#CBD5E1] bg-white p-3.5"
              >
                <p className="font-mono-data truncate text-xs font-semibold text-[#1D4ED8]">
                  {store.title}
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#0B1324] tabular-nums">
                  {counts ? counts[store.key] : '—'}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-[#475569]">
                  {store.role}
                </p>
              </div>
            ))}
          </section>

          {/* Inspected Offline Records (Contained scroll inside box, never viewport scroll) */}
          <section className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden lg:grid-cols-12">
            <div className="flex min-h-0 flex-col rounded-2xl border border-[#CBD5E1] bg-white p-4 lg:col-span-7">
              <div className="flex shrink-0 items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                <h3 className="text-sm font-extrabold text-[#0B1324]">
                  Daftar Paket di IndexedDB ({storedPacks.length})
                </h3>
                <span className="text-xs font-semibold text-[#475569] tabular-nums">
                  Bawaan: {storedPacks.length - customPackCount} · Kustom:{' '}
                  {customPackCount}
                </span>
              </div>
              <div className="mt-2.5 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
                {storedPacks.map((pack) => (
                  <div
                    key={pack.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0B1324]">
                        {pack.title}
                      </p>
                      <p className="text-xs text-[#475569]">
                        Fase {pack.phase} · {pack.level} ·{' '}
                        {pack.source === 'bundled'
                          ? 'Bawaan (Terlindungi)'
                          : 'Kustom Uji'}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono-data text-xs text-[#334155]">
                      v{pack.schemaVersion}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex min-h-0 flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-4 lg:col-span-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2.5">
                  <ShieldCheck
                    className="h-4 w-4 text-[#047857]"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-extrabold text-[#0B1324]">
                    Persistent Storage &amp; Isolasi Blob
                  </h3>
                </div>

                <div className="space-y-1.5 text-xs text-[#334155]">
                  <p>
                    <strong>Status Persisten:</strong>{' '}
                    {storageStatus?.status === 'granted'
                      ? 'Diizinkan browser'
                      : storageStatus?.status === 'denied_or_best_effort'
                        ? 'Best-effort (tetap aman offline)'
                        : 'Tidak didukung browser (fallback aktif)'}
                  </p>
                  <p className="font-mono-data">
                    Pemakaian:{' '}
                    {formatStorageBytes(storageStatus?.usageBytes ?? null)} /{' '}
                    {formatStorageBytes(storageStatus?.quotaBytes ?? null)}
                  </p>
                  <p>
                    <strong>Verifikasi Blob Terpisah:</strong>{' '}
                    {latestBlobSummary ??
                      'Belum ada blob dummy. Tekan "Simpan Data Dummy" untuk menulis ke store media_blobs terpisah.'}
                  </p>
                </div>

                {recentScores.length > 0 && (
                  <div className="border-t border-[#E2E8F0] pt-2.5">
                    <p className="text-xs font-bold text-[#0B1324]">
                      Riwayat Skor Lokal Terbaru ({recentScores.length})
                    </p>
                    <p className="mt-1 text-xs text-[#475569]">
                      Terakhir: Skor {recentScores[0].score}/
                      {recentScores[0].maxScore} · Fase {recentScores[0].phase}{' '}
                      (Belum sinkron)
                    </p>
                  </div>
                )}
              </div>

              {storageFeedback && (
                <div
                  role="status"
                  data-testid="sandbox-storage-feedback"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#065F46]"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{storageFeedback}</span>
                </div>
              )}
            </div>
          </section>

          {/* Ergonomic Offline CRUD Action Bar (Always reachable at bottom!) */}
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#CBD5E1] bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="sandbox-write-dummy"
                disabled={storageBusy}
                onClick={() => void handleWriteDummy()}
                className="inline-flex min-h-[64px] items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-sm font-extrabold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60 whitespace-nowrap"
              >
                <PlusCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Simpan Data Dummy</span>
              </button>

              <button
                type="button"
                data-testid="sandbox-read-refresh"
                disabled={storageBusy}
                onClick={() => void refreshStorageSnapshot()}
                className="inline-flex min-h-[64px] items-center justify-center gap-2 rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-5 text-sm font-extrabold text-[#0B1324] transition-colors hover:bg-[#E8EEF5] disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-5 w-5 shrink-0 ${storageBusy ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Baca &amp; Segarkan</span>
              </button>

              <button
                type="button"
                data-testid="sandbox-delete-dummy"
                disabled={storageBusy}
                onClick={() => void handleClearDummy()}
                className="inline-flex min-h-[64px] items-center justify-center gap-2 rounded-xl border-2 border-[#B91C1C] bg-white px-5 text-sm font-extrabold text-[#991B1B] transition-colors hover:bg-[#FEF2F2] disabled:opacity-60 whitespace-nowrap"
              >
                <Trash2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Hapus Data Dummy</span>
              </button>
            </div>

            <p className="text-xs font-semibold text-[#475569]">
              Seluruh operasi berjalan 100% lokal di IndexedDB tanpa jaringan.
            </p>
          </section>
        </div>
      )}
    </div>
  );
};
