import React, {useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {MathTextRenderer} from '../../media/MathTextRenderer';
import {VisualMediaRenderer} from '../../media/VisualMediaRenderer';
import {QUESTION_TYPE_LABELS} from '../../storage/schema';
import {
  isMultiSelectMcq,
  validateUniversalItem,
  type GroupEntry,
  type PairEntry,
  type UniversalQuestionItem,
} from '../universalSchema';

export interface UniversalItemPreviewCardProps {
  item: UniversalQuestionItem;
  index: number;
  totalItems: number;
  isOnline: boolean;
  onUpdate: (updatedItem: UniversalQuestionItem) => void;
  onDelete: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const UniversalItemPreviewCard: React.FC<
  UniversalItemPreviewCardProps
> = ({item, index, totalItems, isOnline, onUpdate, onDelete}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Common editable fields
  const [draftPertanyaan, setDraftPertanyaan] = useState(item.pertanyaan);
  const [draftPembahasan, setDraftPembahasan] = useState(item.pembahasan);

  // Pilihan Ganda
  const [draftOpsi, setDraftOpsi] = useState<string[]>(
    item.tipe === 'pilihan_ganda' ? [...item.opsi] : [],
  );
  const [draftIsMulti, setDraftIsMulti] = useState<boolean>(
    isMultiSelectMcq(item),
  );
  const [draftKunciSingle, setDraftKunciSingle] = useState<string>(
    item.tipe === 'pilihan_ganda' ? item.kunci : '',
  );
  const [draftKunciGanda, setDraftKunciGanda] = useState<string[]>(
    item.tipe === 'pilihan_ganda' && item.kunci_ganda
      ? [...item.kunci_ganda]
      : [],
  );

  // Boolean
  const [draftLabelBenar, setDraftLabelBenar] = useState(
    item.tipe === 'boolean' ? item.label_benar : 'Benar',
  );
  const [draftLabelSalah, setDraftLabelSalah] = useState(
    item.tipe === 'boolean' ? item.label_salah : 'Salah',
  );
  const [draftBoolKeyIsTrue, setDraftBoolKeyIsTrue] = useState<boolean>(
    item.tipe === 'boolean' ? item.kunci === item.label_benar : true,
  );

  // Pair
  const [draftPairs, setDraftPairs] = useState<PairEntry[]>(
    item.tipe === 'pair' ? item.pasangan.map((p) => ({...p})) : [],
  );

  // Group
  const [draftCategories, setDraftCategories] = useState<string[]>(
    item.tipe === 'group' ? [...item.kategori] : [],
  );
  const [draftGroupItems, setDraftGroupItems] = useState<GroupEntry[]>(
    item.tipe === 'group' ? item.item_kategori.map((g) => ({...g})) : [],
  );

  // Sequence
  const [draftSequence, setDraftSequence] = useState<string[]>(
    item.tipe === 'sequence' ? [...item.urutan] : [],
  );

  // Media Clue
  const [draftClueAnswer, setDraftClueAnswer] = useState(
    item.tipe === 'media_clue' ? item.jawaban : '',
  );
  const [draftClues, setDraftClues] = useState<string[]>(
    item.tipe === 'media_clue' ? [...item.petunjuk] : [],
  );

  const openEditor = () => {
    setEditError(null);
    setDraftPertanyaan(item.pertanyaan);
    setDraftPembahasan(item.pembahasan);
    if (item.tipe === 'pilihan_ganda') {
      setDraftOpsi([...item.opsi]);
      const multi = isMultiSelectMcq(item);
      setDraftIsMulti(multi);
      setDraftKunciSingle(item.kunci);
      setDraftKunciGanda(item.kunci_ganda ? [...item.kunci_ganda] : [item.kunci]);
    } else if (item.tipe === 'boolean') {
      setDraftLabelBenar(item.label_benar);
      setDraftLabelSalah(item.label_salah);
      setDraftBoolKeyIsTrue(item.kunci === item.label_benar);
    } else if (item.tipe === 'pair') {
      setDraftPairs(item.pasangan.map((p) => ({...p})));
    } else if (item.tipe === 'group') {
      setDraftCategories([...item.kategori]);
      setDraftGroupItems(item.item_kategori.map((g) => ({...g})));
    } else if (item.tipe === 'sequence') {
      setDraftSequence([...item.urutan]);
    } else if (item.tipe === 'media_clue') {
      setDraftClueAnswer(item.jawaban);
      setDraftClues([...item.petunjuk]);
    }
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    setEditError(null);
    let candidate: Record<string, unknown>;

    switch (item.tipe) {
      case 'pilihan_ganda': {
        const cleanedOpsi = draftOpsi.map((o) => o.trim()).filter(Boolean);
        if (draftIsMulti) {
          const validSelected = draftKunciGanda
            .map((k) => k.trim())
            .filter((k) => cleanedOpsi.includes(k));
          candidate = {
            ...item,
            pertanyaan: draftPertanyaan.trim(),
            pembahasan: draftPembahasan.trim(),
            opsi: cleanedOpsi,
            kunci: validSelected[0] ?? '',
            kunci_ganda: validSelected,
          };
        } else {
          candidate = {
            ...item,
            pertanyaan: draftPertanyaan.trim(),
            pembahasan: draftPembahasan.trim(),
            opsi: cleanedOpsi,
            kunci: draftKunciSingle.trim(),
            kunci_ganda: undefined,
          };
        }
        break;
      }

      case 'boolean': {
        const cleanTrue = draftLabelBenar.trim() || 'Benar';
        const cleanFalse = draftLabelSalah.trim() || 'Salah';
        candidate = {
          ...item,
          pertanyaan: draftPertanyaan.trim(),
          pembahasan: draftPembahasan.trim(),
          label_benar: cleanTrue,
          label_salah: cleanFalse,
          kunci: draftBoolKeyIsTrue ? cleanTrue : cleanFalse,
        };
        break;
      }

      case 'pair': {
        candidate = {
          ...item,
          pertanyaan: draftPertanyaan.trim(),
          pembahasan: draftPembahasan.trim(),
          pasangan: draftPairs.map((p) => ({
            kiri: p.kiri.trim(),
            kanan: p.kanan.trim(),
          })),
        };
        break;
      }

      case 'group': {
        const cleanCategories = draftCategories
          .map((c) => c.trim())
          .filter(Boolean);
        candidate = {
          ...item,
          pertanyaan: draftPertanyaan.trim(),
          pembahasan: draftPembahasan.trim(),
          kategori: cleanCategories,
          item_kategori: draftGroupItems.map((entry) => ({
            teks: entry.teks.trim(),
            kategori: entry.kategori.trim(),
          })),
        };
        break;
      }

      case 'sequence': {
        candidate = {
          ...item,
          pertanyaan: draftPertanyaan.trim(),
          pembahasan: draftPembahasan.trim(),
          urutan: draftSequence.map((s) => s.trim()).filter(Boolean),
        };
        break;
      }

      case 'media_clue': {
        candidate = {
          ...item,
          pertanyaan: draftPertanyaan.trim(),
          pembahasan: draftPembahasan.trim(),
          jawaban: draftClueAnswer.trim(),
          petunjuk: draftClues.map((c) => c.trim()).filter(Boolean),
        };
        break;
      }
    }

    const validated = validateUniversalItem(candidate, index + 1);
    if (!validated.valid) {
      setEditError(validated.reason);
      return;
    }

    onUpdate(validated.item);
    setIsEditing(false);
  };

  const isPgKompleks = isMultiSelectMcq(item);
  const typeDisplayLabel = isPgKompleks
    ? 'Pilihan Ganda Kompleks'
    : QUESTION_TYPE_LABELS[item.tipe];

  return (
    <article
      data-testid={`preview-item-card-${index}`}
      className="rounded-2xl border border-[#DFDCD4] bg-white p-4 shadow-2xs transition-colors"
    >
      {/* Header Row: Number + Type Badge + Human Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-lg bg-[#EEF3FF] px-2 text-xs font-extrabold text-[#1B4FD8] tabular-nums">
            No. {index + 1}
          </span>
          <span className="text-xs font-bold text-[#475569]">
            {typeDisplayLabel}
          </span>
        </div>

        {!isEditing && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid={`preview-edit-item-${index}`}
              onClick={openEditor}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26] hover:bg-[#EEF3FF] hover:text-[#1B4FD8]"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              data-testid={`preview-delete-item-${index}`}
              disabled={totalItems <= 1}
              title={
                totalItems <= 1
                  ? 'Minimal harus ada 1 soal dalam paket'
                  : `Hapus soal No. ${index + 1}`
              }
              aria-label={`Hapus soal No. ${index + 1}`}
              onClick={onDelete}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Hapus Butir</span>
            </button>
          </div>
        )}
      </div>

      {/* READ-ONLY HUMAN PREVIEW MODE */}
      {!isEditing ? (
        <div className="mt-3 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            {item.visual_type !== 'none' && item.visual_content && (
              <div className="shrink-0">
                <VisualMediaRenderer
                  visualType={item.visual_type}
                  visualContent={item.visual_content}
                  isOnline={isOnline}
                  size="sm"
                />
              </div>
            )}
            <div className="min-w-0 flex-1 text-sm font-bold leading-relaxed text-[#151B26]">
              <MathTextRenderer text={item.pertanyaan} />
            </div>
          </div>

          {/* Pilihan Ganda (Tunggal & Kompleks) */}
          {item.tipe === 'pilihan_ganda' && (
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {item.opsi.map((opt, optIdx) => {
                const isCorrect =
                  item.kunci_ganda && item.kunci_ganda.length >= 2
                    ? item.kunci_ganda.includes(opt)
                    : opt === item.kunci;
                const letter = OPTION_LETTERS[optIdx] ?? `${optIdx + 1}`;
                return (
                  <li
                    key={`${optIdx}-${opt}`}
                    className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      isCorrect
                        ? 'border-[#A7F3D0] bg-[#ECFDF5] font-bold text-[#065F46]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                    }`}
                  >
                    <span className="min-w-0 flex-1 leading-relaxed">
                      <span className="mr-1.5 font-extrabold">{letter}.</span>
                      <MathTextRenderer text={opt} />
                    </span>
                    {isCorrect && (
                      <span
                        data-testid={`preview-item-${index}-correct-badge`}
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#059669] text-white"
                        title="Jawaban benar"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Boolean */}
          {item.tipe === 'boolean' && (
            <div className="grid grid-cols-2 gap-2">
              {[item.label_benar, item.label_salah].map((label) => {
                const isCorrect = label === item.kunci;
                return (
                  <div
                    key={label}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      isCorrect
                        ? 'border-[#A7F3D0] bg-[#ECFDF5] font-bold text-[#065F46]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                    }`}
                  >
                    <span>{label}</span>
                    {isCorrect && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#059669] text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Pair */}
          {item.tipe === 'pair' && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {item.pasangan.map((pair, pIdx) => (
                <div
                  key={`${pIdx}-${pair.kiri}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#151B26]"
                >
                  <span className="min-w-0 flex-1 font-semibold">
                    <MathTextRenderer text={pair.kiri} />
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[#1B4FD8]"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 text-right font-bold text-[#065F46]">
                    <MathTextRenderer text={pair.kanan} />
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Group */}
          {item.tipe === 'group' && (
            <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {item.kategori.map((cat) => (
                  <span
                    key={cat}
                    className="rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-2.5 py-1 font-bold text-[#1B4FD8]"
                  >
                    {cat}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {item.item_kategori.map((entry, gIdx) => (
                  <div
                    key={`${gIdx}-${entry.teks}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5"
                  >
                    <span className="font-medium text-[#151B26]">
                      <MathTextRenderer text={entry.teks} />
                    </span>
                    <span className="shrink-0 font-bold text-[#0F766E]">
                      {entry.kategori}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sequence */}
          {item.tipe === 'sequence' && (
            <ol className="space-y-1.5">
              {item.urutan.map((step, sIdx) => (
                <li
                  key={`${sIdx}-${step}`}
                  className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#151B26]"
                >
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#EEF3FF] font-extrabold text-[#1B4FD8] tabular-nums">
                    {sIdx + 1}
                  </span>
                  <span className="leading-relaxed">
                    <MathTextRenderer text={step} />
                  </span>
                </li>
              ))}
            </ol>
          )}

          {/* Media Clue */}
          {item.tipe === 'media_clue' && (
            <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#065F46]">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#059669] text-white">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
                <span>
                  Jawaban: <MathTextRenderer text={item.jawaban} />
                </span>
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-[#334155]">
                {item.petunjuk.map((clue, cIdx) => (
                  <li key={`${cIdx}-${clue}`}>
                    <MathTextRenderer text={clue} />
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Pembahasan (when provided) */}
          {item.pembahasan.trim().length > 0 && (
            <div className="rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 py-2 text-xs leading-relaxed text-[#3D4756]">
              <span className="font-extrabold text-[#151B26]">
                Pembahasan:{' '}
              </span>
              <MathTextRenderer text={item.pembahasan} />
            </div>
          )}
        </div>
      ) : (
        /* HUMAN-FRIENDLY INLINE EDIT FORM (ZERO RAW SCRIPT/JSON) */
        <div
          data-testid={`preview-edit-form-${index}`}
          className="mt-3 space-y-3.5"
        >
          {editError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{editError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#334155]">
              Pertanyaan
            </label>
            <textarea
              rows={2}
              data-testid={`edit-item-pertanyaan-${index}`}
              value={draftPertanyaan}
              onChange={(e) => setDraftPertanyaan(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white p-2.5 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:outline-none"
            />
          </div>

          {/* Editor: Pilihan Ganda */}
          {item.tipe === 'pilihan_ganda' && (
            <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#151B26]">
                  Pilihan Jawaban &amp; Kunci Benar
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#1B4FD8]">
                  <input
                    type="checkbox"
                    checked={draftIsMulti}
                    onChange={(e) => {
                      const nextMulti = e.target.checked;
                      setDraftIsMulti(nextMulti);
                      if (nextMulti && draftKunciGanda.length < 2) {
                        const seed = draftOpsi
                          .map((o) => o.trim())
                          .filter(Boolean)
                          .slice(0, 2);
                        setDraftKunciGanda(seed);
                      }
                    }}
                    className="h-4 w-4 accent-[#1B4FD8]"
                  />
                  <span>Lebih dari 1 jawaban benar</span>
                </label>
              </div>

              <div className="space-y-2">
                {draftOpsi.map((opt, optIdx) => {
                  const trimmed = opt.trim();
                  const isChecked = draftIsMulti
                    ? draftKunciGanda.includes(trimmed)
                    : draftKunciSingle === trimmed;
                  return (
                    <div key={optIdx} className="flex items-center gap-2">
                      <input
                        type={draftIsMulti ? 'checkbox' : 'radio'}
                        name={`kunci-item-${index}`}
                        checked={trimmed.length > 0 && isChecked}
                        aria-label={`Tandai pilihan ${optIdx + 1} sebagai jawaban benar`}
                        onChange={() => {
                          if (!trimmed) return;
                          if (draftIsMulti) {
                            setDraftKunciGanda((prev) =>
                              prev.includes(trimmed)
                                ? prev.filter((k) => k !== trimmed)
                                : [...prev, trimmed],
                            );
                          } else {
                            setDraftKunciSingle(trimmed);
                          }
                        }}
                        className="h-4 w-4 shrink-0 accent-[#059669]"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const prevVal = draftOpsi[optIdx];
                          const nextVal = e.target.value;
                          setDraftOpsi((prev) =>
                            prev.map((entry, idx) =>
                              idx === optIdx ? nextVal : entry,
                            ),
                          );
                          if (draftKunciSingle === prevVal) {
                            setDraftKunciSingle(nextVal.trim());
                          }
                          setDraftKunciGanda((prev) =>
                            prev.map((k) =>
                              k === prevVal ? nextVal.trim() : k,
                            ),
                          );
                        }}
                        placeholder={`Pilihan ${OPTION_LETTERS[optIdx] ?? optIdx + 1}`}
                        className="min-h-[38px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#151B26]"
                      />
                      <button
                        type="button"
                        disabled={draftOpsi.length <= 2}
                        aria-label={`Hapus pilihan ${optIdx + 1}`}
                        onClick={() => {
                          const removed = draftOpsi[optIdx];
                          const remaining = draftOpsi.filter(
                            (_, idx) => idx !== optIdx,
                          );
                          setDraftOpsi(remaining);
                          setDraftKunciGanda((prev) =>
                            prev.filter((k) => k !== removed),
                          );
                          if (draftKunciSingle === removed) {
                            setDraftKunciSingle(remaining[0] ?? '');
                          }
                        }}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  setDraftOpsi((prev) => [
                    ...prev,
                    `Pilihan ${OPTION_LETTERS[prev.length] ?? prev.length + 1}`,
                  ])
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#C7D7FE] bg-white px-2.5 text-xs font-bold text-[#1B4FD8] hover:bg-[#EEF3FF]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Pilihan</span>
              </button>
            </div>
          )}

          {/* Editor: Boolean */}
          {item.tipe === 'boolean' && (
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white p-2 text-xs">
                <input
                  type="radio"
                  name={`bool-key-${index}`}
                  checked={draftBoolKeyIsTrue}
                  onChange={() => setDraftBoolKeyIsTrue(true)}
                  className="h-4 w-4 accent-[#059669]"
                />
                <input
                  type="text"
                  value={draftLabelBenar}
                  onChange={(e) => setDraftLabelBenar(e.target.value)}
                  className="min-w-0 flex-1 font-bold text-[#151B26] focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white p-2 text-xs">
                <input
                  type="radio"
                  name={`bool-key-${index}`}
                  checked={!draftBoolKeyIsTrue}
                  onChange={() => setDraftBoolKeyIsTrue(false)}
                  className="h-4 w-4 accent-[#059669]"
                />
                <input
                  type="text"
                  value={draftLabelSalah}
                  onChange={(e) => setDraftLabelSalah(e.target.value)}
                  className="min-w-0 flex-1 font-bold text-[#151B26] focus:outline-none"
                />
              </label>
            </div>
          )}

          {/* Editor: Pair */}
          {item.tipe === 'pair' && (
            <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-xs font-extrabold text-[#151B26]">
                Daftar Pasangan Cocokkan
              </p>
              {draftPairs.map((pair, pIdx) => (
                <div key={pIdx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={pair.kiri}
                    placeholder="Sisi kiri"
                    onChange={(e) =>
                      setDraftPairs((prev) =>
                        prev.map((entry, idx) =>
                          idx === pIdx ? {...entry, kiri: e.target.value} : entry,
                        ),
                      )
                    }
                    className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                  />
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[#5F6A7B]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={pair.kanan}
                    placeholder="Pasangan kanan"
                    onChange={(e) =>
                      setDraftPairs((prev) =>
                        prev.map((entry, idx) =>
                          idx === pIdx
                            ? {...entry, kanan: e.target.value}
                            : entry,
                        ),
                      )
                    }
                    className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                  />
                  <button
                    type="button"
                    disabled={draftPairs.length <= 2}
                    onClick={() =>
                      setDraftPairs((prev) =>
                        prev.filter((_, idx) => idx !== pIdx),
                      )
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] disabled:opacity-40"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setDraftPairs((prev) => [...prev, {kiri: '', kanan: ''}])
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#C7D7FE] bg-white px-2.5 text-xs font-bold text-[#1B4FD8]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Pasangan</span>
              </button>
            </div>
          )}

          {/* Editor: Group */}
          {item.tipe === 'group' && (
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div>
                <p className="text-xs font-extrabold text-[#151B26]">
                  Nama Kategori
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {draftCategories.map((cat, cIdx) => (
                    <input
                      key={cIdx}
                      type="text"
                      value={cat}
                      onChange={(e) => {
                        const prevCat = draftCategories[cIdx];
                        const nextCat = e.target.value;
                        setDraftCategories((prev) =>
                          prev.map((c, idx) => (idx === cIdx ? nextCat : c)),
                        );
                        setDraftGroupItems((prev) =>
                          prev.map((entry) =>
                            entry.kategori === prevCat
                              ? {...entry, kategori: nextCat}
                              : entry,
                          ),
                        );
                      }}
                      className="min-h-[36px] w-40 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold text-[#151B26]"
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[#151B26]">
                  Item &amp; Kategorinya
                </p>
                {draftGroupItems.map((entry, gIdx) => (
                  <div key={gIdx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={entry.teks}
                      placeholder="Teks item"
                      onChange={(e) =>
                        setDraftGroupItems((prev) =>
                          prev.map((it, idx) =>
                            idx === gIdx ? {...it, teks: e.target.value} : it,
                          ),
                        )
                      }
                      className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                    />
                    <select
                      value={entry.kategori}
                      onChange={(e) =>
                        setDraftGroupItems((prev) =>
                          prev.map((it, idx) =>
                            idx === gIdx
                              ? {...it, kategori: e.target.value}
                              : it,
                          ),
                        )
                      }
                      className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold text-[#0F766E]"
                    >
                      {draftCategories
                        .filter((c) => c.trim().length > 0)
                        .map((cat) => (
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

          {/* Editor: Sequence */}
          {item.tipe === 'sequence' && (
            <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-xs font-extrabold text-[#151B26]">
                Urutan Langkah Benar
              </p>
              {draftSequence.map((step, sIdx) => (
                <div key={sIdx} className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EEF3FF] text-xs font-extrabold text-[#1B4FD8] tabular-nums">
                    {sIdx + 1}
                  </span>
                  <input
                    type="text"
                    value={step}
                    onChange={(e) =>
                      setDraftSequence((prev) =>
                        prev.map((val, idx) =>
                          idx === sIdx ? e.target.value : val,
                        ),
                      )
                    }
                    className="min-h-[38px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                  />
                  <button
                    type="button"
                    disabled={draftSequence.length <= 2}
                    onClick={() =>
                      setDraftSequence((prev) =>
                        prev.filter((_, idx) => idx !== sIdx),
                      )
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] disabled:opacity-40"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setDraftSequence((prev) => [...prev, ''])}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#C7D7FE] bg-white px-2.5 text-xs font-bold text-[#1B4FD8]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Langkah</span>
              </button>
            </div>
          )}

          {/* Editor: Media Clue */}
          {item.tipe === 'media_clue' && (
            <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div>
                <label className="block text-xs font-extrabold text-[#151B26]">
                  Jawaban Target
                </label>
                <input
                  type="text"
                  value={draftClueAnswer}
                  onChange={(e) => setDraftClueAnswer(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold text-[#065F46]"
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-extrabold text-[#151B26]">
                  Daftar Petunjuk Bertahap
                </p>
                {draftClues.map((clue, cIdx) => (
                  <div key={cIdx} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#5F6A7B] tabular-nums">
                      #{cIdx + 1}
                    </span>
                    <input
                      type="text"
                      value={clue}
                      onChange={(e) =>
                        setDraftClues((prev) =>
                          prev.map((val, idx) =>
                            idx === cIdx ? e.target.value : val,
                          ),
                        )
                      }
                      className="min-h-[38px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#334155]">
              Pembahasan Singkat (Opsional)
            </label>
            <textarea
              rows={2}
              value={draftPembahasan}
              onChange={(e) => setDraftPembahasan(e.target.value)}
              placeholder="Penjelasan singkat jawaban benar untuk ditampilkan setelah murid menjawab..."
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white p-2.5 text-xs text-[#151B26] focus:border-[#1B4FD8] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EFECE6] pt-3">
            <button
              type="button"
              onClick={() => {
                setEditError(null);
                setIsEditing(false);
              }}
              className="inline-flex min-h-[38px] items-center rounded-xl border border-[#DFDCD4] bg-white px-3.5 text-xs font-bold text-[#475569] hover:bg-[#F9F8F5]"
            >
              Batal
            </button>
            <button
              type="button"
              data-testid={`preview-save-edit-${index}`}
              onClick={handleSaveEdit}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
};
