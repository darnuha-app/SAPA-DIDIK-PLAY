import React, {useRef, useState} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileText,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {MathTextRenderer} from '../../media/MathTextRenderer';
import {VisualMediaRenderer} from '../../media/VisualMediaRenderer';
import {savePackWithUniversalItems} from '../../storage/indexedDb';
import {
  PHASE_LABELS,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type QuestionPackRecord,
} from '../../storage/schema';
import {
  sanitizeAndValidateAiJson,
  validateAiTextImportContent,
  validateAiTextImportFile,
  type SanitizeAndValidateResult,
} from '../autoSanitizer';
import {
  defaultKelasForPhase,
  inferLevelFromPhase,
  type UniversalPackMetadata,
} from '../universalSchema';

interface JsonImportSanitizerPanelProps {
  isOnline: boolean;
  onPackSaved: (pack: QuestionPackRecord) => Promise<void> | void;
}

async function copyRepairPromptSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', 'true');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(temp);
    return ok;
  } catch {
    return false;
  }
}

export const JsonImportSanitizerPanel: React.FC<
  JsonImportSanitizerPanelProps
> = ({isOnline, onPackSaved}) => {
  const [rawInput, setRawInput] = useState('');
  const [result, setResult] = useState<SanitizeAndValidateResult | null>(null);
  const [editableMeta, setEditableMeta] =
    useState<UniversalPackMetadata | null>(null);
  const [copiedRepair, setCopiedRepair] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [fileUploadError, setFileUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAnalyze = () => {
    setSaveFeedback(null);
    setFileUploadError(null);
    const analyzed = sanitizeAndValidateAiJson(rawInput);
    setResult(analyzed);
    setEditableMeta(analyzed.metadata);
  };

  const handleUploadTextFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setSaveFeedback(null);
    setFileUploadError(null);

    const fileCheck = validateAiTextImportFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (!fileCheck.valid) {
      setUploadedFileName(null);
      setFileUploadError(
        fileCheck.error ??
          'File belum dapat dibaca. Gunakan file teks .json, .txt, atau .md.',
      );
      return;
    }

    try {
      const content = await file.text();
      const contentCheck = validateAiTextImportContent(content);
      if (!contentCheck.valid) {
        setUploadedFileName(null);
        setFileUploadError(
          contentCheck.error ??
            'Isi file tidak terbaca sebagai teks valid.',
        );
        return;
      }

      setUploadedFileName(file.name);
      setRawInput(content);
      const analyzed = sanitizeAndValidateAiJson(content);
      setResult(analyzed);
      setEditableMeta(analyzed.metadata);
    } catch {
      setUploadedFileName(null);
      setFileUploadError(
        'Gagal membaca isi file dari perangkat. Coba pilih ulang file .json, .txt, atau .md Anda.',
      );
    }
  };

  const handleClear = () => {
    setRawInput('');
    setResult(null);
    setEditableMeta(null);
    setSaveFeedback(null);
    setUploadedFileName(null);
    setFileUploadError(null);
  };

  const handleCopyRepair = async () => {
    if (!result?.repairPrompt) return;
    const ok = await copyRepairPromptSafe(result.repairPrompt);
    if (ok) {
      setCopiedRepair(true);
      window.setTimeout(() => setCopiedRepair(false), 3000);
    }
  };

  const handleSaveValidItems = async () => {
    if (!result || !editableMeta || result.validItems.length === 0) return;
    setSaving(true);
    setSaveFeedback(null);
    try {
      const savedPack = await savePackWithUniversalItems({
        metadata: {
          ...editableMeta,
          judul_paket: editableMeta.judul_paket.trim() || 'Paket Soal Impor AI',
          mapel: editableMeta.mapel.trim() || 'Umum',
        },
        items: result.validItems,
      });
      await onPackSaved(savedPack);
      setSaveFeedback(
        `Berhasil! Paket "${savedPack.title}" (${savedPack.itemCount} soal valid) tersimpan aman di Bank Soal lokal.`,
      );
      setRawInput('');
      setResult(null);
      setEditableMeta(null);
    } catch (err) {
      setSaveFeedback(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan paket ke penyimpanan lokal.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="json-import-sanitizer-panel">
      {/* Paste or Upload (.json / .txt / .md) Box */}
      <section className="rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-wide text-[#1B4FD8]">
              Pemeriksa Otomatis Soal AI · Siap Rapikan Teks &amp; Rumus
            </p>
            <h3 className="mt-1 text-lg font-extrabold text-[#151B26]">
              Unggah File (.json, .txt, .md) atau Tempel Hasil AI
            </h3>
            <p className="mt-1 text-sm text-[#5F6A7B]">
              Unggah langsung file unduhan dari ChatGPT / Gemini / AI Studio
              (.json, .txt, atau .md, maks. 2 MB) atau tempel teksnya di bawah
              ini. Teks pengantar, blok markdown, dan rumus matematika akan
              dirapikan otomatis.
            </p>
          </div>
          {rawInput.trim().length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#475569] hover:text-[#0B1324]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bersihkan</span>
            </button>
          )}
        </div>

        {/* Direct File Upload Bar (.json / .txt / .md) */}
        <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-dashed border-[#93C5FD] bg-[#F5F8FF] p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 min-w-0">
            <FileText
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4FD8]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#151B26]">
                Unggah file (.json, .txt, .md) atau tempel hasil AI di sini
              </p>
              <p className="mt-0.5 text-[11px] text-[#475569]">
                {uploadedFileName
                  ? `File dimuat & langsung diperiksa: ${uploadedFileName}`
                  : 'Tanpa perlu ganti ekstensi atau salin manual — langsung diproses Auto-Sanitizer (maks. 2 MB).'}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              data-testid="ai-text-file-input"
              accept=".json,.txt,.md,application/json,text/plain,text/markdown"
              onChange={(e) => void handleUploadTextFile(e)}
              className="hidden"
            />
            <button
              type="button"
              data-testid="upload-ai-text-file-btn"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1B4FD8] bg-white px-4 py-2 text-xs font-extrabold text-[#1B4FD8] transition-colors hover:bg-[#1B4FD8] hover:text-white whitespace-nowrap sm:w-auto"
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Pilih File (.json / .txt / .md)</span>
            </button>
          </div>
        </div>

        {fileUploadError && (
          <div
            role="alert"
            data-testid="ai-file-upload-error"
            className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{fileUploadError}</span>
          </div>
        )}

        <textarea
          aria-label="Kolom tempel JSON dari AI"
          data-testid="ai-json-paste-textarea"
          rows={9}
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder='Unggah file (.json, .txt, .md) di atas atau tempel teks jawaban dari AI di sini (contoh: ```json { "metadata": ..., "soal": [...] } ```)'
          className="mt-3.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 font-mono-data text-xs leading-relaxed text-[#0B1324]"
        />

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p className="text-xs text-[#5F6A7B]">
            Jika ada soal yang kurang lengkap, soal lainnya yang sudah benar
            tetap bisa disimpan (Partial Save).
          </p>
          <button
            type="button"
            data-testid="validate-ai-json-btn"
            onClick={handleAnalyze}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#163FB0] whitespace-nowrap sm:w-auto"
          >
            <ClipboardPaste className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Periksa &amp; Rapikan Hasil AI</span>
          </button>
        </div>
      </section>

      {saveFeedback && (
        <div
          role="status"
          data-testid="sanitizer-save-feedback"
          className="flex items-start gap-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-sm font-semibold text-[#065F46]"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{saveFeedback}</span>
        </div>
      )}

      {/* Sanitization & Validation Output */}
      {result && (
        <section
          data-testid="sanitizer-result-panel"
          className="space-y-5 rounded-2xl border border-[#CBD5E1] bg-white p-5 md:p-6"
        >
          {/* Status Banner */}
          <div
            className={`rounded-xl border p-4 ${
              result.status === 'success'
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                : result.status === 'partial'
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            <div className="flex items-start gap-3">
              {result.status === 'success' ? (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div className="flex-1">
                <p
                  data-testid="sanitizer-friendly-message"
                  className="text-sm font-bold leading-relaxed"
                >
                  {result.friendlyMessage}
                </p>

                {result.appliedFixes.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs font-medium opacity-90">
                    {result.appliedFixes.map((fix, idx) => (
                      <li key={idx}>{fix}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Skipped Items Report (Partial Save or All Invalid) */}
          {result.skippedItems.length > 0 && (
            <div
              data-testid="sanitizer-skipped-report"
              className="rounded-xl border border-[#FDE68A] bg-[#FFFDF7] p-4"
            >
              <h4 className="text-sm font-extrabold text-[#92400E]">
                Rincian Soal yang Dilewati ({result.skippedItems.length} butir)
              </h4>
              <ul className="mt-2 space-y-1.5 text-xs text-[#78350F]">
                {result.skippedItems.map((skipped) => (
                  <li key={skipped.itemNumber}>
                    <span className="font-bold">
                      Soal No. {skipped.itemNumber}:
                    </span>{' '}
                    {skipped.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Layer 3: 1-Click Rescue Prompt for AI */}
          {result.repairPrompt && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
              <div className="max-w-xl">
                <p className="text-sm font-bold text-[#0B1324]">
                  Perlu AI Memperbaiki Formatnya?
                </p>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Klik tombol ini lalu tempel langsung ke chat AI Anda agar AI
                  mengirim ulang JSON yang rapi.
                </p>
              </div>
              <button
                type="button"
                data-testid="copy-ai-repair-prompt-btn"
                onClick={() => void handleCopyRepair()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0B1324] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#1E293B] whitespace-nowrap"
              >
                {copiedRepair ? (
                  <>
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Perintah Perbaikan Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Salin Perintah Perbaikan untuk AI</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Metadata Review + Valid Items Preview & Save */}
          {result.validItems.length > 0 && editableMeta && (
            <>
              <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-[#0B1324]">
                    Identitas Paket Soal
                  </h4>
                  {result.needsMetadataReview && (
                    <span className="text-xs font-bold text-[#B45309]">
                      Mohon lengkapi judul, fase, dan mapel sebelum menyimpan
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="imp-judul"
                      className="block text-xs font-bold text-[#334155]"
                    >
                      Judul Paket
                    </label>
                    <input
                      id="imp-judul"
                      data-testid="import-meta-title"
                      type="text"
                      value={editableMeta.judul_paket}
                      onChange={(e) =>
                        setEditableMeta({
                          ...editableMeta,
                          judul_paket: e.target.value,
                        })
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="imp-fase"
                      className="block text-xs font-bold text-[#334155]"
                    >
                      Fase
                    </label>
                    <select
                      id="imp-fase"
                      value={editableMeta.fase}
                      onChange={(e) => {
                        const nextPhase = e.target.value as EducationPhase;
                        setEditableMeta({
                          ...editableMeta,
                          fase: nextPhase,
                          jenjang: inferLevelFromPhase(nextPhase),
                          kelas:
                            editableMeta.kelas || defaultKelasForPhase(nextPhase),
                        });
                      }}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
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
                      htmlFor="imp-mapel"
                      className="block text-xs font-bold text-[#334155]"
                    >
                      Mata Pelajaran
                    </label>
                    <input
                      id="imp-mapel"
                      type="text"
                      value={editableMeta.mapel}
                      onChange={(e) =>
                        setEditableMeta({
                          ...editableMeta,
                          mapel: e.target.value,
                        })
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
                    />
                  </div>
                </div>
              </div>

              {/* Preview of valid items */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-extrabold text-[#0B1324]">
                  Pratinjau Soal Valid ({result.validItems.length} butir)
                </h4>
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {result.validItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                    >
                      <VisualMediaRenderer
                        visualType={item.visual_type}
                        visualContent={item.visual_content}
                        isOnline={isOnline}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#475569]">
                          No. {idx + 1} · {QUESTION_TYPE_LABELS[item.tipe]}
                          {item.visual_type !== 'none' && item.visual_content
                            ? ` · Visual (${item.visual_type})`
                            : ''}
                          {item.enable_tts ? ' · TTS Siap' : ''}
                        </p>
                        <div className="mt-1 text-sm font-bold text-[#0B1324]">
                          <MathTextRenderer text={item.pertanyaan} />
                        </div>
                        <p className="mt-1 text-xs text-[#334155]">
                          {item.tipe === 'pilihan_ganda' && (
                            <>
                              Kunci: <MathTextRenderer text={item.kunci} /> (
                              {item.opsi.length} opsi)
                            </>
                          )}
                          {item.tipe === 'pair' &&
                            `${item.pasangan.length} pasangan cocokkan`}
                          {item.tipe === 'sequence' &&
                            `Urutan (${item.urutan.length} langkah): ${item.urutan.join(' → ')}`}
                          {item.tipe === 'boolean' &&
                            `Kunci: ${item.kunci} (${item.label_benar} / ${item.label_salah})`}
                          {item.tipe === 'group' &&
                            `${item.kategori.length} kategori · ${item.item_kategori.length} item`}
                          {item.tipe === 'media_clue' &&
                            `Jawaban: ${item.jawaban} (${item.petunjuk.length} petunjuk)`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Save CTA */}
              <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  data-testid="save-sanitized-pack-btn"
                  disabled={saving}
                  onClick={() => void handleSaveValidItems()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#047857] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#065F46] disabled:opacity-60"
                >
                  <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {saving
                      ? 'Menyimpan paket soal...'
                      : `Simpan ${result.validItems.length} Soal Valid ke Bank Soal`}
                  </span>
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
};
