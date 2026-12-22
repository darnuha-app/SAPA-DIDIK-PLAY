import React, {useEffect, useState} from 'react';
import {
  AlertCircle,
  CopyPlus,
  Lock,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {ALL_LOCAL_SVG_ASSETS} from '../../../design/localShapes';
import {
  AudioAttachmentControl,
  type StagedAudioBlobPayload,
} from '../../media/AudioAttachmentControl';
import {AudioSpeakerButton} from '../../media/AudioSpeakerButton';
import {MathTextRenderer} from '../../media/MathTextRenderer';
import {VisualMediaRenderer} from '../../media/VisualMediaRenderer';
import {
  duplicatePackAsCustom,
  getPackWithUniversalItems,
  savePackWithUniversalItems,
} from '../../storage/indexedDb';
import {
  PHASE_LABELS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type QuestionPackRecord,
  type QuestionType,
} from '../../storage/schema';
import {
  AUDIO_TYPES,
  createDefaultMetadata,
  createEmptyUniversalItem,
  defaultKelasForPhase,
  inferLevelFromPhase,
  isMultiSelectMcq,
  validateUniversalItem,
  VISUAL_TYPES,
  type AudioType,
  type UniversalPackMetadata,
  type UniversalQuestionItem,
  type VisualType,
} from '../universalSchema';

interface QuestionPackEditorModalProps {
  open: boolean;
  /** null = create brand-new user_custom pack; string = view/edit existing pack */
  packId: string | null;
  isOnline: boolean;
  onClose: () => void;
  onSaved: (pack: QuestionPackRecord) => Promise<void> | void;
}

export const QuestionPackEditorModal: React.FC<
  QuestionPackEditorModalProps
> = ({open, packId, isOnline, onClose, onSaved}) => {
  const [loading, setLoading] = useState(false);
  const [isBundledReadOnly, setIsBundledReadOnly] = useState(false);
  const [metadata, setMetadata] = useState<UniversalPackMetadata>(
    createDefaultMetadata({judul_paket: '', mapel: 'Matematika', fase: 'A'}),
  );
  const [items, setItems] = useState<UniversalQuestionItem[]>([
    createEmptyUniversalItem('pilihan_ganda', true),
  ]);
  const [stagedBlobs, setStagedBlobs] = useState<
    Record<string, StagedAudioBlobPayload>
  >({});
  const [newItemType, setNewItemType] = useState<QuestionType>('pilihan_ganda');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setStagedBlobs({});

    if (!packId) {
      setIsBundledReadOnly(false);
      setMetadata(
        createDefaultMetadata({
          judul_paket: '',
          fase: 'A',
          kelas: '1-2',
          mapel: 'Matematika',
          bahasa: 'id-ID',
        }),
      );
      setItems([createEmptyUniversalItem('pilihan_ganda', true)]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void getPackWithUniversalItems(packId)
      .then((loaded) => {
        if (cancelled || !loaded) return;
        setIsBundledReadOnly(
          loaded.pack.source === 'bundled' ||
            loaded.pack.source === 'library_cached',
        );
        setMetadata({
          judul_paket: loaded.pack.title,
          jenjang: loaded.pack.level,
          fase: loaded.pack.phase,
          kelas: loaded.pack.kelas ?? defaultKelasForPhase(loaded.pack.phase),
          mapel: loaded.pack.subject,
          bahasa: loaded.pack.bahasa ?? 'id-ID',
        });
        setItems(
          loaded.items.length > 0
            ? loaded.items
            : [createEmptyUniversalItem('pilihan_ganda', loaded.pack.phase === 'A')],
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, packId]);

  if (!open) return null;

  const updateItem = (
    index: number,
    updater: (prev: UniversalQuestionItem) => UniversalQuestionItem,
  ) => {
    setItems((prev) => prev.map((it, i) => (i === index ? updater(it) : it)));
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      createEmptyUniversalItem(newItemType, metadata.fase === 'A'),
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDuplicateBundled = async () => {
    if (!packId) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const cloned = await duplicatePackAsCustom(packId);
      await onSaved(cloned);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menduplikasi paket bawaan.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    setErrorMessage(null);

    if (!metadata.judul_paket.trim()) {
      setErrorMessage('Judul paket soal wajib diisi.');
      return;
    }
    if (!metadata.mapel.trim()) {
      setErrorMessage('Mata pelajaran wajib diisi.');
      return;
    }
    if (items.length === 0) {
      setErrorMessage('Paket soal harus memiliki minimal 1 butir soal.');
      return;
    }

    const validatedItems: UniversalQuestionItem[] = [];
    for (let i = 0; i < items.length; i++) {
      const res = validateUniversalItem(items[i], i + 1);
      if (!res.valid) {
        setErrorMessage(`Soal No. ${i + 1}: ${res.reason}`);
        return;
      }
      validatedItems.push(res.item);
    }

    setSaving(true);
    try {
      const saved = await savePackWithUniversalItems({
        packId: packId ?? undefined,
        metadata,
        items: validatedItems,
        stagedBlobs: Object.values(stagedBlobs),
      });
      await onSaved(saved);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan paket.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pack-editor-modal-title"
      data-testid="question-pack-editor-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1324]/60 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#F4F6F9] shadow-2xl">
        {/* Modal Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#CBD5E1] bg-white px-5 py-4">
          <div>
            <p className="text-xs font-semibold text-[#475569]">
              {isBundledReadOnly
                ? 'Pratinjau Paket Bawaan (Terlindungi)'
                : packId
                  ? 'Edit Paket Kustom Lokal'
                  : 'Buat Paket Soal Manual'}
            </p>
            <h2
              id="pack-editor-modal-title"
              className="text-lg font-extrabold text-[#0B1324]"
            >
              {metadata.judul_paket || 'Paket Soal Baru'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor paket soal"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading ? (
            <p className="py-12 text-center text-sm font-semibold text-[#475569]">
              Memuat butir soal dari penyimpanan lokal...
            </p>
          ) : (
            <>
              {isBundledReadOnly && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
                  <div className="flex items-start gap-2.5 text-sm text-[#1E3A8A]">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Paket bawaan dilindungi agar tidak tertimpa. Klik
                      &ldquo;Duplikasi untuk Diedit&rdquo; untuk membuat salinan
                      kustom yang bebas Anda ubah.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDuplicateBundled()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E40AF] whitespace-nowrap"
                  >
                    <CopyPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Duplikasi untuk Diedit</span>
                  </button>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm font-semibold text-[#991B1B]"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Pack Metadata */}
              <section className="rounded-2xl border border-[#CBD5E1] bg-white p-4">
                <h3 className="text-sm font-extrabold text-[#0B1324]">
                  Metadata Paket (Blueprint 3.1)
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ed-judul"
                      className="block text-xs font-bold text-[#334155]"
                    >
                      Judul Paket
                    </label>
                    <input
                      id="ed-judul"
                      data-testid="editor-pack-title-input"
                      type="text"
                      disabled={isBundledReadOnly}
                      value={metadata.judul_paket}
                      onChange={(e) =>
                        setMetadata({...metadata, judul_paket: e.target.value})
                      }
                      placeholder="Contoh: Latihan Perkalian Dasar"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324] disabled:bg-[#F1F5F9]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ed-fase"
                      className="block text-xs font-bold text-[#334155]"
                    >
                      Fase
                    </label>
                    <select
                      id="ed-fase"
                      disabled={isBundledReadOnly}
                      value={metadata.fase}
                      onChange={(e) => {
                        const nextPhase = e.target.value as EducationPhase;
                        setMetadata({
                          ...metadata,
                          fase: nextPhase,
                          jenjang: inferLevelFromPhase(nextPhase),
                          kelas: defaultKelasForPhase(nextPhase),
                        });
                      }}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324] disabled:bg-[#F1F5F9]"
                    >
                      {(['A', 'B', 'C', 'D', 'E', 'F'] as EducationPhase[]).map(
                        (phase) => (
                          <option key={phase} value={phase}>
                            {PHASE_LABELS[phase]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ed-kelas"
                      className="block text-xs font-bold text-[#334155]"
                    >
                      Kelas
                    </label>
                    <input
                      id="ed-kelas"
                      type="text"
                      disabled={isBundledReadOnly}
                      value={metadata.kelas}
                      onChange={(e) =>
                        setMetadata({...metadata, kelas: e.target.value})
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324] disabled:bg-[#F1F5F9]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ed-mapel"
                      className="block text-xs font-bold text-[#334155]"
                    >
                      Mata Pelajaran
                    </label>
                    <input
                      id="ed-mapel"
                      type="text"
                      disabled={isBundledReadOnly}
                      value={metadata.mapel}
                      onChange={(e) =>
                        setMetadata({...metadata, mapel: e.target.value})
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324] disabled:bg-[#F1F5F9]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ed-bahasa"
                      className="block text-xs font-bold text-[#334155]"
                    >
                      Kode Bahasa
                    </label>
                    <input
                      id="ed-bahasa"
                      type="text"
                      disabled={isBundledReadOnly}
                      value={metadata.bahasa}
                      onChange={(e) =>
                        setMetadata({...metadata, bahasa: e.target.value})
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324] disabled:bg-[#F1F5F9]"
                    />
                  </div>
                </div>
              </section>

              {/* Question Items List */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#0B1324]">
                    Daftar Butir Soal ({items.length})
                  </h3>

                  {!isBundledReadOnly && (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Pilih tipe soal baru"
                        value={newItemType}
                        onChange={(e) =>
                          setNewItemType(e.target.value as QuestionType)
                        }
                        className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1324]"
                      >
                        {QUESTION_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {QUESTION_TYPE_LABELS[t]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddItem}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0B1324] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1E293B]"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Tambah Soal</span>
                      </button>
                    </div>
                  )}
                </div>

                {items.map((item, idx) => (
                  <article
                    key={item.id}
                    className="space-y-3 rounded-2xl border border-[#CBD5E1] bg-white p-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-extrabold text-[#1D4ED8]">
                          Soal No. {idx + 1} · {QUESTION_TYPE_LABELS[item.tipe]}
                        </p>
                        {item.tipe === 'pilihan_ganda' &&
                          (Array.isArray(item.kunci_ganda) ||
                            isMultiSelectMcq(item)) && (
                            <span
                              data-testid={`editor-pg-kompleks-badge-${idx}`}
                              className="rounded-md border border-[#C7D7FE] bg-[#EEF3FF] px-2 py-0.5 text-[11px] font-extrabold text-[#1B4FD8]"
                            >
                              PG Kompleks (Multi-Centang ·{' '}
                              {item.kunci_ganda?.length ?? 0} kunci)
                            </span>
                          )}
                      </div>
                      {!isBundledReadOnly && items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>

                    {/* Question Prompt (Raw LaTeX editable + live KaTeX/Visual/Audio preview) */}
                    <div>
                      <label className="block text-xs font-bold text-[#334155]">
                        Pertanyaan (Mendukung LaTeX inline{' '}
                        <code className="font-mono-data">{'$\\frac{1}{2}$'}</code>{' '}
                        &amp; blok{' '}
                        <code className="font-mono-data">{'$$...$$'}</code>)
                      </label>
                      <textarea
                        rows={2}
                        disabled={isBundledReadOnly}
                        value={item.pertanyaan}
                        onChange={(e) =>
                          updateItem(idx, (prev) => ({
                            ...prev,
                            pertanyaan: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white p-2.5 text-sm text-[#0B1324] disabled:bg-[#F1F5F9]"
                      />

                      {item.pertanyaan.trim().length > 0 && (
                        <div
                          data-testid={`editor-item-preview-${idx}`}
                          className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3"
                        >
                          <VisualMediaRenderer
                            visualType={item.visual_type}
                            visualContent={item.visual_content}
                            isOnline={isOnline}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1 text-sm font-bold text-[#0B1324]">
                            <MathTextRenderer text={item.pertanyaan} />
                          </div>
                          <AudioSpeakerButton
                            questionId={item.id}
                            audioType={item.audio_type}
                            audioContent={item.audio_content}
                            enableTts={item.enable_tts}
                            textToSpeak={item.pertanyaan}
                            lang={metadata.bahasa}
                            isOnline={isOnline}
                            ifpSize={false}
                            label="Uji Suara"
                          />
                        </div>
                      )}
                    </div>

                    {/* Type-Specific Fields */}
                    {item.tipe === 'pilihan_ganda' && (() => {
                      const isComplexMode = Array.isArray(item.kunci_ganda);
                      const multiKeys = item.kunci_ganda ?? [];
                      return (
                        <div className="space-y-2.5 rounded-xl bg-[#F8FAFC] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#334155]">
                              {isComplexMode
                                ? 'Opsi Jawaban (Centang minimal 2 Kunci — tidak boleh semua opsi)'
                                : 'Opsi Jawaban (Pilih 1 sebagai Kunci)'}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {!isBundledReadOnly && (
                                <button
                                  type="button"
                                  data-testid={`editor-toggle-multi-key-${idx}`}
                                  onClick={() =>
                                    updateItem(idx, (prev) => {
                                      if (prev.tipe !== 'pilihan_ganda')
                                        return prev;
                                      if (Array.isArray(prev.kunci_ganda)) {
                                        const fallbackKey =
                                          prev.kunci_ganda[0] &&
                                          prev.opsi.includes(prev.kunci_ganda[0])
                                            ? prev.kunci_ganda[0]
                                            : prev.opsi.includes(prev.kunci)
                                              ? prev.kunci
                                              : prev.opsi[0] ?? '';
                                        const nextItem = {
                                          ...prev,
                                          kunci: fallbackKey,
                                        };
                                        delete nextItem.kunci_ganda;
                                        return nextItem;
                                      }
                                      const ensureOpsi =
                                        prev.opsi.length >= 3
                                          ? prev.opsi
                                          : [
                                              ...prev.opsi,
                                              `Pilihan ${prev.opsi.length + 1}`,
                                            ];
                                      const firstKey = ensureOpsi.includes(
                                        prev.kunci,
                                      )
                                        ? prev.kunci
                                        : ensureOpsi[0] ?? '';
                                      const secondKey =
                                        ensureOpsi.find((o) => o !== firstKey) ??
                                        ensureOpsi[1] ??
                                        '';
                                      const seedMulti = [firstKey, secondKey].filter(
                                        Boolean,
                                      );
                                      return {
                                        ...prev,
                                        opsi: ensureOpsi,
                                        kunci: seedMulti[0] ?? firstKey,
                                        kunci_ganda: seedMulti,
                                      };
                                    })
                                  }
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                                    isComplexMode
                                      ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                                      : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9]'
                                  }`}
                                >
                                  {isComplexMode
                                    ? 'Mode: PG Kompleks (Multi-Centang)'
                                    : 'Ubah ke PG Kompleks'}
                                </button>
                              )}
                              {!isBundledReadOnly && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem(idx, (prev) =>
                                      prev.tipe === 'pilihan_ganda'
                                        ? {
                                            ...prev,
                                            opsi: [
                                              ...prev.opsi,
                                              `Pilihan ${prev.opsi.length + 1}`,
                                            ],
                                          }
                                        : prev,
                                    )
                                  }
                                  className="text-xs font-bold text-[#1D4ED8] hover:underline"
                                >
                                  + Tambah Opsi
                                </button>
                              )}
                            </div>
                          </div>
                          {item.opsi.map((opt, optIdx) => {
                            const isKey = isComplexMode
                              ? multiKeys.includes(opt)
                              : item.kunci === opt;
                            return (
                              <div
                                key={optIdx}
                                className="flex items-center gap-2"
                              >
                                {isComplexMode ? (
                                  <input
                                    type="checkbox"
                                    disabled={isBundledReadOnly}
                                    checked={isKey}
                                    onChange={() =>
                                      updateItem(idx, (prev) => {
                                        if (prev.tipe !== 'pilihan_ganda')
                                          return prev;
                                        const cur = prev.kunci_ganda ?? [];
                                        const exists = cur.includes(opt);
                                        const nextMulti = exists
                                          ? cur.filter((k) => k !== opt)
                                          : [...cur, opt];
                                        return {
                                          ...prev,
                                          kunci_ganda: nextMulti,
                                          kunci:
                                            nextMulti[0] ??
                                            prev.opsi[0] ??
                                            prev.kunci,
                                        };
                                      })
                                    }
                                    aria-label={`Centang opsi ${optIdx + 1} sebagai salah satu kunci jawaban`}
                                    className="h-5 w-5 accent-[#1D4ED8]"
                                  />
                                ) : (
                                  <input
                                    type="radio"
                                    name={`kunci-${item.id}`}
                                    disabled={isBundledReadOnly}
                                    checked={isKey}
                                    onChange={() =>
                                      updateItem(idx, (prev) =>
                                        prev.tipe === 'pilihan_ganda'
                                          ? {...prev, kunci: opt}
                                          : prev,
                                      )
                                    }
                                    aria-label={`Jadikan opsi ${optIdx + 1} kunci jawaban`}
                                    className="h-5 w-5 accent-[#1D4ED8]"
                                  />
                                )}
                                <input
                                  type="text"
                                  disabled={isBundledReadOnly}
                                  value={opt}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    updateItem(idx, (prev) => {
                                      if (prev.tipe !== 'pilihan_ganda')
                                        return prev;
                                      const nextOpsi = prev.opsi.map((o, i) =>
                                        i === optIdx ? nextVal : o,
                                      );
                                      const nextKunciGanda = Array.isArray(
                                        prev.kunci_ganda,
                                      )
                                        ? prev.kunci_ganda.map((k) =>
                                            k === opt ? nextVal : k,
                                          )
                                        : undefined;
                                      const nextKunci =
                                        prev.kunci === opt
                                          ? nextVal
                                          : nextKunciGanda?.[0] ?? prev.kunci;
                                      return {
                                        ...prev,
                                        opsi: nextOpsi,
                                        kunci: nextKunci,
                                        ...(nextKunciGanda
                                          ? {kunci_ganda: nextKunciGanda}
                                          : {}),
                                      };
                                    });
                                  }}
                                  className="min-h-[40px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm text-[#0B1324] disabled:bg-[#F1F5F9]"
                                />
                                {!isBundledReadOnly &&
                                  item.opsi.length > (isComplexMode ? 3 : 2) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateItem(idx, (prev) => {
                                          if (prev.tipe !== 'pilihan_ganda')
                                            return prev;
                                          const nextOpsi = prev.opsi.filter(
                                            (_, i) => i !== optIdx,
                                          );
                                          const nextKunciGanda = Array.isArray(
                                            prev.kunci_ganda,
                                          )
                                            ? prev.kunci_ganda.filter((k) =>
                                                nextOpsi.includes(k),
                                              )
                                            : undefined;
                                          return {
                                            ...prev,
                                            opsi: nextOpsi,
                                            kunci: nextKunciGanda?.[0]
                                              ? nextKunciGanda[0]
                                              : nextOpsi.includes(prev.kunci)
                                                ? prev.kunci
                                                : nextOpsi[0] ?? '',
                                            ...(nextKunciGanda
                                              ? {kunci_ganda: nextKunciGanda}
                                              : {}),
                                          };
                                        })
                                      }
                                      className="px-2 text-xs font-bold text-[#B91C1C]"
                                    >
                                      ×
                                    </button>
                                  )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}

                    {item.tipe === 'pair' && (
                      <div className="space-y-2 rounded-xl bg-[#F8FAFC] p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#334155]">
                            Daftar Pasangan (Minimal 2 pasang unik)
                          </span>
                          {!isBundledReadOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                updateItem(idx, (prev) =>
                                  prev.tipe === 'pair'
                                    ? {
                                        ...prev,
                                        pasangan: [
                                          ...prev.pasangan,
                                          {kiri: '', kanan: ''},
                                        ],
                                      }
                                    : prev,
                                )
                              }
                              className="text-xs font-bold text-[#1D4ED8] hover:underline"
                            >
                              + Tambah Pasangan
                            </button>
                          )}
                        </div>
                        {item.pasangan.map((pair, pairIdx) => (
                          <div
                            key={pairIdx}
                            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                          >
                            <input
                              type="text"
                              disabled={isBundledReadOnly}
                              placeholder="Sisi Kiri"
                              value={pair.kiri}
                              onChange={(e) =>
                                updateItem(idx, (prev) =>
                                  prev.tipe === 'pair'
                                    ? {
                                        ...prev,
                                        pasangan: prev.pasangan.map((p, i) =>
                                          i === pairIdx
                                            ? {...p, kiri: e.target.value}
                                            : p,
                                        ),
                                      }
                                    : prev,
                                )
                              }
                              className="min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#F1F5F9]"
                            />
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                disabled={isBundledReadOnly}
                                placeholder="Sisi Kanan"
                                value={pair.kanan}
                                onChange={(e) =>
                                  updateItem(idx, (prev) =>
                                    prev.tipe === 'pair'
                                      ? {
                                          ...prev,
                                          pasangan: prev.pasangan.map((p, i) =>
                                            i === pairIdx
                                              ? {...p, kanan: e.target.value}
                                              : p,
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="min-h-[40px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#F1F5F9]"
                              />
                              {!isBundledReadOnly && item.pasangan.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem(idx, (prev) =>
                                      prev.tipe === 'pair'
                                        ? {
                                            ...prev,
                                            pasangan: prev.pasangan.filter(
                                              (_, i) => i !== pairIdx,
                                            ),
                                          }
                                        : prev,
                                    )
                                  }
                                  className="px-2 text-xs font-bold text-[#B91C1C]"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.tipe === 'sequence' && (
                      <div className="space-y-2 rounded-xl bg-[#F8FAFC] p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#334155]">
                            Urutan Benar (Dari Langkah 1 ke Akhir)
                          </span>
                          {!isBundledReadOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                updateItem(idx, (prev) =>
                                  prev.tipe === 'sequence'
                                    ? {...prev, urutan: [...prev.urutan, '']}
                                    : prev,
                                )
                              }
                              className="text-xs font-bold text-[#1D4ED8] hover:underline"
                            >
                              + Tambah Langkah
                            </button>
                          )}
                        </div>
                        {item.urutan.map((step, sIdx) => (
                          <div key={sIdx} className="flex items-center gap-2">
                            <span className="w-6 text-xs font-bold text-[#475569] tabular-nums">
                              {sIdx + 1}.
                            </span>
                            <input
                              type="text"
                              disabled={isBundledReadOnly}
                              value={step}
                              onChange={(e) =>
                                updateItem(idx, (prev) =>
                                  prev.tipe === 'sequence'
                                    ? {
                                        ...prev,
                                        urutan: prev.urutan.map((u, i) =>
                                          i === sIdx ? e.target.value : u,
                                        ),
                                      }
                                    : prev,
                                )
                              }
                              className="min-h-[40px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#F1F5F9]"
                            />
                            {!isBundledReadOnly && item.urutan.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateItem(idx, (prev) =>
                                    prev.tipe === 'sequence'
                                      ? {
                                          ...prev,
                                          urutan: prev.urutan.filter(
                                            (_, i) => i !== sIdx,
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="px-2 text-xs font-bold text-[#B91C1C]"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {item.tipe === 'boolean' && (
                      <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#F8FAFC] p-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-bold text-[#334155]">
                            Label Opsi 1
                          </label>
                          <input
                            type="text"
                            disabled={isBundledReadOnly}
                            value={item.label_benar}
                            onChange={(e) => {
                              const nextLabel = e.target.value;
                              updateItem(idx, (prev) =>
                                prev.tipe === 'boolean'
                                  ? {
                                      ...prev,
                                      label_benar: nextLabel,
                                      kunci:
                                        prev.kunci === prev.label_benar
                                          ? nextLabel
                                          : prev.kunci,
                                    }
                                  : prev,
                              );
                            }}
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#F1F5F9]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#334155]">
                            Label Opsi 2
                          </label>
                          <input
                            type="text"
                            disabled={isBundledReadOnly}
                            value={item.label_salah}
                            onChange={(e) => {
                              const nextLabel = e.target.value;
                              updateItem(idx, (prev) =>
                                prev.tipe === 'boolean'
                                  ? {
                                      ...prev,
                                      label_salah: nextLabel,
                                      kunci:
                                        prev.kunci === prev.label_salah
                                          ? nextLabel
                                          : prev.kunci,
                                    }
                                  : prev,
                              );
                            }}
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#F1F5F9]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#334155]">
                            Kunci Jawaban
                          </label>
                          <select
                            disabled={isBundledReadOnly}
                            value={item.kunci}
                            onChange={(e) =>
                              updateItem(idx, (prev) =>
                                prev.tipe === 'boolean'
                                  ? {...prev, kunci: e.target.value}
                                  : prev,
                              )
                            }
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm font-semibold disabled:bg-[#F1F5F9]"
                          >
                            <option value={item.label_benar}>
                              {item.label_benar}
                            </option>
                            <option value={item.label_salah}>
                              {item.label_salah}
                            </option>
                          </select>
                        </div>
                      </div>
                    )}

                    {item.tipe === 'group' && (
                      <div className="space-y-3 rounded-xl bg-[#F8FAFC] p-3">
                        <div>
                          <label className="block text-xs font-bold text-[#334155]">
                            Daftar Kategori (pisahkan dengan koma, min 2)
                          </label>
                          <input
                            type="text"
                            disabled={isBundledReadOnly}
                            value={item.kategori.join(', ')}
                            onChange={(e) => {
                              const nextCats = e.target.value
                                .split(',')
                                .map((c) => c.trim())
                                .filter(Boolean);
                              updateItem(idx, (prev) =>
                                prev.tipe === 'group'
                                  ? {
                                      ...prev,
                                      kategori:
                                        nextCats.length > 0
                                          ? nextCats
                                          : ['Kategori 1', 'Kategori 2'],
                                    }
                                  : prev,
                              );
                            }}
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#F1F5F9]"
                          />
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#334155]">
                              Pemetaan Item ke Kategori
                            </span>
                            {!isBundledReadOnly && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateItem(idx, (prev) =>
                                    prev.tipe === 'group'
                                      ? {
                                          ...prev,
                                          item_kategori: [
                                            ...prev.item_kategori,
                                            {
                                              teks: '',
                                              kategori: prev.kategori[0] ?? '',
                                            },
                                          ],
                                        }
                                      : prev,
                                  )
                                }
                                className="text-xs font-bold text-[#1D4ED8] hover:underline"
                              >
                                + Tambah Item
                              </button>
                            )}
                          </div>
                          {item.item_kategori.map((entry, gIdx) => (
                            <div
                              key={gIdx}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <input
                                type="text"
                                disabled={isBundledReadOnly}
                                placeholder="Nama item"
                                value={entry.teks}
                                onChange={(e) =>
                                  updateItem(idx, (prev) =>
                                    prev.tipe === 'group'
                                      ? {
                                          ...prev,
                                          item_kategori: prev.item_kategori.map(
                                            (it, i) =>
                                              i === gIdx
                                                ? {...it, teks: e.target.value}
                                                : it,
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="min-h-[40px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#F1F5F9]"
                              />
                              <select
                                disabled={isBundledReadOnly}
                                value={entry.kategori}
                                onChange={(e) =>
                                  updateItem(idx, (prev) =>
                                    prev.tipe === 'group'
                                      ? {
                                          ...prev,
                                          item_kategori: prev.item_kategori.map(
                                            (it, i) =>
                                              i === gIdx
                                                ? {
                                                    ...it,
                                                    kategori: e.target.value,
                                                  }
                                                : it,
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold disabled:bg-[#F1F5F9]"
                              >
                                {item.kategori.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {item.tipe === 'media_clue' && (
                      <div className="space-y-2 rounded-xl bg-[#F8FAFC] p-3">
                        <div>
                          <label className="block text-xs font-bold text-[#334155]">
                            Jawaban Target
                          </label>
                          <input
                            type="text"
                            disabled={isBundledReadOnly}
                            value={item.jawaban}
                            onChange={(e) =>
                              updateItem(idx, (prev) =>
                                prev.tipe === 'media_clue'
                                  ? {...prev, jawaban: e.target.value}
                                  : prev,
                              )
                            }
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#F1F5F9]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#334155]">
                            Petunjuk Bertahap (1 baris per petunjuk)
                          </label>
                          <textarea
                            rows={2}
                            disabled={isBundledReadOnly}
                            value={item.petunjuk.join('\n')}
                            onChange={(e) =>
                              updateItem(idx, (prev) =>
                                prev.tipe === 'media_clue'
                                  ? {
                                      ...prev,
                                      petunjuk: e.target.value.split('\n'),
                                    }
                                  : prev,
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-sm disabled:bg-[#F1F5F9]"
                          />
                        </div>
                      </div>
                    )}

                    {/* Uniform Visual / Audio / TTS Metadata Envelope */}
                    <div className="grid grid-cols-1 gap-2.5 border-t border-[#E2E8F0] pt-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569]">
                          visual_type
                        </label>
                        <select
                          disabled={isBundledReadOnly}
                          value={item.visual_type}
                          onChange={(e) => {
                            const nextType = e.target.value as VisualType;
                            updateItem(idx, (prev) => ({
                              ...prev,
                              visual_type: nextType,
                              visual_content:
                                nextType === 'svg' && !prev.visual_content
                                  ? ALL_LOCAL_SVG_ASSETS[0].svgPath
                                  : prev.visual_content,
                            }));
                          }}
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs font-semibold disabled:bg-[#F1F5F9]"
                        >
                          {VISUAL_TYPES.map((vt) => (
                            <option key={vt} value={vt}>
                              {vt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#475569]">
                          {item.visual_type === 'svg'
                            ? 'Pilih SVG Lokal (100% Offline)'
                            : 'visual_content (Emoji / SVG / URL)'}
                        </label>
                        {item.visual_type === 'svg' ? (
                          <select
                            disabled={isBundledReadOnly}
                            value={item.visual_content}
                            onChange={(e) =>
                              updateItem(idx, (prev) => ({
                                ...prev,
                                visual_content: e.target.value,
                              }))
                            }
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs font-semibold disabled:bg-[#F1F5F9]"
                          >
                            {ALL_LOCAL_SVG_ASSETS.map((asset) => (
                              <option key={asset.id} value={asset.svgPath}>
                                {asset.name} ({asset.sidesLabel})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            disabled={isBundledReadOnly}
                            value={item.visual_content}
                            onChange={(e) =>
                              updateItem(idx, (prev) => ({
                                ...prev,
                                visual_content: e.target.value,
                              }))
                            }
                            placeholder={
                              item.visual_type === 'url'
                                ? 'https://... (sembunyi otomatis jika offline)'
                                : '🍎 atau /assets/svg/...'
                            }
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs disabled:bg-[#F1F5F9]"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#475569]">
                          audio_type
                        </label>
                        <select
                          disabled={isBundledReadOnly}
                          value={item.audio_type}
                          onChange={(e) =>
                            updateItem(idx, (prev) => ({
                              ...prev,
                              audio_type: e.target.value as AudioType,
                            }))
                          }
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs font-semibold disabled:bg-[#F1F5F9]"
                        >
                          {AUDIO_TYPES.map((at) => (
                            <option key={at} value={at}>
                              {at}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-end">
                        <label className="flex min-h-[40px] w-full items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold text-[#334155]">
                          <input
                            type="checkbox"
                            disabled={isBundledReadOnly}
                            checked={item.enable_tts}
                            onChange={(e) =>
                              updateItem(idx, (prev) => ({
                                ...prev,
                                enable_tts: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-[#1D4ED8]"
                          />
                          <span>enable_tts</span>
                        </label>
                      </div>
                    </div>

                    {item.audio_type === 'url' && (
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569]">
                          URL Audio Eksternal (diputar saat online; fallback ke
                          TTS saat offline)
                        </label>
                        <input
                          type="url"
                          disabled={isBundledReadOnly}
                          value={item.audio_content}
                          onChange={(e) =>
                            updateItem(idx, (prev) => ({
                              ...prev,
                              audio_content: e.target.value,
                            }))
                          }
                          placeholder="https://contoh.id/suara.mp3"
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs disabled:bg-[#F1F5F9]"
                        />
                      </div>
                    )}

                    {/* Local Custom Audio Upload (<= 500 KB) & Browser Voice Recorder -> IndexedDB media_blobs */}
                    <AudioAttachmentControl
                      disabled={isBundledReadOnly}
                      currentAudioType={item.audio_type}
                      currentAudioContent={item.audio_content}
                      stagedBlob={
                        item.audio_type === 'blob' && item.audio_content
                          ? stagedBlobs[item.audio_content]
                          : undefined
                      }
                      onAttachBlob={(staged) => {
                        setStagedBlobs((prev) => ({
                          ...prev,
                          [staged.id]: staged,
                        }));
                        updateItem(idx, (prev) => ({
                          ...prev,
                          audio_type: 'blob',
                          audio_content: staged.id,
                        }));
                      }}
                      onRemoveBlob={() => {
                        updateItem(idx, (prev) => ({
                          ...prev,
                          audio_type: prev.enable_tts ? 'tts' : 'none',
                          audio_content: '',
                        }));
                      }}
                    />

                    <div>
                      <label className="block text-[11px] font-bold text-[#475569]">
                        Pembahasan (Opsional)
                      </label>
                      <input
                        type="text"
                        disabled={isBundledReadOnly}
                        value={item.pembahasan}
                        onChange={(e) =>
                          updateItem(idx, (prev) => ({
                            ...prev,
                            pembahasan: e.target.value,
                          }))
                        }
                        placeholder="Penjelasan singkat jawaban benar..."
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs disabled:bg-[#F1F5F9]"
                      />
                    </div>
                  </article>
                ))}
              </section>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <footer className="flex shrink-0 items-center justify-end gap-3 border-t border-[#CBD5E1] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#334155] hover:bg-[#F1F5F9]"
          >
            Tutup
          </button>

          {!isBundledReadOnly && (
            <button
              type="button"
              data-testid="editor-save-pack-btn"
              disabled={saving || loading}
              onClick={() => void handleSave()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2 text-xs font-bold text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Paket Soal'}</span>
            </button>
          )}
        </footer>
      </div>
    </div>
  );
};
