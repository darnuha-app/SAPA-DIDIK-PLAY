import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileText,
  MonitorPlay,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {savePackWithUniversalItems} from '../../storage/indexedDb';
import {
  PHASE_LABELS,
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
  MAX_BATCH_IMPORT_FILES,
  applyFilenameTitleFallback,
  buildExistingTitleSet,
  isDuplicatePackTitle,
  processBatchImportFile,
  sliceBatchFilesWithLimit,
  toggleAllSelectableBatchEntries,
  toggleBatchEntrySelection,
  updateBatchEntryTitle,
  type BatchImportEntry,
} from '../batchImportLogic';
import {
  defaultKelasForPhase,
  inferLevelFromPhase,
  type UniversalPackMetadata,
  type UniversalQuestionItem,
} from '../universalSchema';
import {
  AI_TEXT_ONLY_ACCEPT,
  hasDraggedFiles,
} from '../importFileDispatcher';
import {BatchImportQueuePanel} from './BatchImportQueuePanel';
import {UniversalItemPreviewCard} from './UniversalItemPreviewCard';

interface JsonImportSanitizerPanelProps {
  isOnline: boolean;
  existingUserCustomTitles?: string[];
  incomingTextFiles?: {files: File[]; nonce: number} | null;
  onDropFilesToDispatcher?: (files: File[]) => void;
  onEnterTeachingMode?: (packId: string) => void;
  onBackToPackList?: () => void;
  onPackSaved: (pack: QuestionPackRecord) => Promise<void> | void;
  onBatchPacksSaved?: (packs: QuestionPackRecord[]) => Promise<void> | void;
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
> = ({
  isOnline,
  existingUserCustomTitles = [],
  incomingTextFiles = null,
  onDropFilesToDispatcher,
  onEnterTeachingMode,
  onBackToPackList,
  onPackSaved,
  onBatchPacksSaved,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [result, setResult] = useState<SanitizeAndValidateResult | null>(null);
  const [editableMeta, setEditableMeta] =
    useState<UniversalPackMetadata | null>(null);
  const [copiedRepair, setCopiedRepair] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [savedPackReceipt, setSavedPackReceipt] =
    useState<QuestionPackRecord | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [fileUploadError, setFileUploadError] = useState<string | null>(null);
  const [isBoxDragging, setIsBoxDragging] = useState(false);

  // Multi-file batch import queue state (only active when >= 2 files selected)
  const [batchQueue, setBatchQueue] = useState<BatchImportEntry[]>([]);
  const [batchLimitNotice, setBatchLimitNotice] = useState<string | null>(null);
  const [batchProcessingProgress, setBatchProcessingProgress] = useState<{
    processed: number;
    total: number;
  } | null>(null);
  const [batchSavingProgress, setBatchSavingProgress] = useState<{
    completed: number;
    total: number;
    currentTitle: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const boxDragDepthRef = useRef(0);
  const handledIncomingNonceRef = useRef<number | null>(null);
  const existingTitleSet = React.useMemo(
    () => buildExistingTitleSet(existingUserCustomTitles),
    [existingUserCustomTitles],
  );

  const singleTitleIsDuplicate = Boolean(
    editableMeta &&
      isDuplicatePackTitle(editableMeta.judul_paket, existingTitleSet),
  );

  const handleAnalyze = () => {
    setSaveFeedback(null);
    setSavedPackReceipt(null);
    setFileUploadError(null);
    setBatchQueue([]);
    setBatchLimitNotice(null);
    const analyzed = sanitizeAndValidateAiJson(rawInput);
    setResult(analyzed);
    setEditableMeta(analyzed.metadata);
  };

  const processPickedTextFiles = useCallback(
    async (pickedFiles: File[]) => {
      if (pickedFiles.length === 0) return;

      setSaveFeedback(null);
      setSavedPackReceipt(null);
      setFileUploadError(null);

      // 1 File selected -> preserve smooth familiar single-file preview flow!
      if (pickedFiles.length === 1) {
        const file = pickedFiles[0];
        setBatchQueue([]);
        setBatchLimitNotice(null);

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
          const {metadata} = applyFilenameTitleFallback(analyzed, file.name);
          setResult({...analyzed, metadata});
          setEditableMeta(metadata);
        } catch {
          setUploadedFileName(null);
          setFileUploadError(
            'Gagal membaca isi file dari perangkat. Coba pilih ulang file .json, .txt, atau .md Anda.',
          );
        }
        return;
      }

      // >= 2 Files selected -> switch smoothly to Multi-File Batch Import Queue!
      setRawInput('');
      setResult(null);
      setEditableMeta(null);
      setUploadedFileName(null);

      const {accepted, limitNotice} = sliceBatchFilesWithLimit(
        pickedFiles,
        MAX_BATCH_IMPORT_FILES,
      );
      setBatchLimitNotice(limitNotice);
      setBatchQueue([]);
      setBatchProcessingProgress({processed: 0, total: accepted.length});

      const processedEntries: BatchImportEntry[] = [];
      const batchRunId = Date.now();

      for (let idx = 0; idx < accepted.length; idx += 1) {
        const file = accepted[idx];
        const entryId = `batch-${batchRunId}-${idx}`;
        const preCheck = validateAiTextImportFile({
          name: file.name,
          size: file.size,
          type: file.type,
        });

        let rawText: string | undefined;
        let readError: string | undefined;

        // Never read oversized or unsupported files into RAM
        if (preCheck.valid) {
          try {
            rawText = await file.text();
          } catch {
            readError = 'read_failed';
          }
        }

        const entry = processBatchImportFile(
          {
            id: entryId,
            name: file.name,
            size: file.size,
            type: file.type,
            rawText,
            readError,
          },
          existingTitleSet,
        );
        processedEntries.push(entry);
        setBatchProcessingProgress({
          processed: idx + 1,
          total: accepted.length,
        });

        // Yield briefly on every 4 files so low-RAM school laptops/phones stay responsive
        if ((idx + 1) % 4 === 0) {
          await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
      }

      setBatchQueue(processedEntries);
      setBatchProcessingProgress(null);
    },
    [existingTitleSet],
  );

  useEffect(() => {
    if (!incomingTextFiles || incomingTextFiles.files.length === 0) return;
    if (handledIncomingNonceRef.current === incomingTextFiles.nonce) return;
    handledIncomingNonceRef.current = incomingTextFiles.nonce;
    void processPickedTextFiles(incomingTextFiles.files);
  }, [incomingTextFiles, processPickedTextFiles]);

  const handleUploadTextFiles = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const pickedFiles = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (pickedFiles.length === 0) return;
    await processPickedTextFiles(pickedFiles);
  };

  const handleClear = () => {
    setRawInput('');
    setResult(null);
    setEditableMeta(null);
    setSaveFeedback(null);
    setSavedPackReceipt(null);
    setUploadedFileName(null);
    setFileUploadError(null);
    setBatchQueue([]);
    setBatchLimitNotice(null);
  };

  const handleUpdatePreviewItem = useCallback(
    (itemIndex: number, updated: UniversalQuestionItem) => {
      setResult((prev) => {
        if (!prev) return prev;
        const nextItems = prev.validItems.map((entry, idx) =>
          idx === itemIndex ? updated : entry,
        );
        return {...prev, validItems: nextItems};
      });
    },
    [],
  );

  const handleDeletePreviewItem = useCallback((itemIndex: number) => {
    setResult((prev) => {
      if (!prev || prev.validItems.length <= 1) return prev;
      const nextItems = prev.validItems.filter((_, idx) => idx !== itemIndex);
      return {...prev, validItems: nextItems};
    });
  }, []);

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
      setSavedPackReceipt(savedPack);
      setSaveFeedback(
        `Paket "${savedPack.title}" (${savedPack.itemCount} soal valid) tersimpan di Bank Soal.`,
      );
      setRawInput('');
      setResult(null);
      setEditableMeta(null);
      setUploadedFileName(null);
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

  const handleSaveBatchSelected = async () => {
    const selectedEntries = batchQueue.filter(
      (entry) =>
        entry.selected &&
        entry.status !== 'failed' &&
        entry.validItems.length > 0,
    );
    if (selectedEntries.length === 0) return;

    setSaveFeedback(null);
    setBatchSavingProgress({
      completed: 0,
      total: selectedEntries.length,
      currentTitle: selectedEntries[0].metadata.judul_paket,
    });

    const savedPacks: QuestionPackRecord[] = [];
    const failedSaveNames: string[] = [];

    for (let idx = 0; idx < selectedEntries.length; idx += 1) {
      const entry = selectedEntries[idx];
      const safeTitle =
        entry.metadata.judul_paket.trim() || 'Paket Soal Impor AI';
      setBatchSavingProgress({
        completed: idx,
        total: selectedEntries.length,
        currentTitle: safeTitle,
      });

      try {
        const savedPack = await savePackWithUniversalItems({
          metadata: {
            ...entry.metadata,
            judul_paket: safeTitle,
            mapel: entry.metadata.mapel.trim() || 'Umum',
          },
          items: entry.validItems,
        });
        savedPacks.push(savedPack);
      } catch {
        failedSaveNames.push(entry.fileName);
      }

      setBatchSavingProgress({
        completed: idx + 1,
        total: selectedEntries.length,
        currentTitle: safeTitle,
      });
    }

    if (savedPacks.length > 0) {
      if (onBatchPacksSaved) {
        await onBatchPacksSaved(savedPacks);
      } else {
        for (const pack of savedPacks) {
          await onPackSaved(pack);
        }
      }
    }

    const totalSavedItems = savedPacks.reduce(
      (sum, pack) => sum + pack.itemCount,
      0,
    );

    if (failedSaveNames.length === 0) {
      setSaveFeedback(
        `Berhasil menyimpan ${savedPacks.length} paket (${totalSavedItems} soal valid) ke Bank Soal lokal${
          isOnline
            ? ' & dimasukkan ke antrean sinkronisasi cloud.'
            : ' (mode offline: antre sinkronisasi otomatis saat online).'
        }`,
      );
      setBatchQueue([]);
      setBatchLimitNotice(null);
    } else {
      setSaveFeedback(
        `${savedPacks.length} paket berhasil disimpan (${totalSavedItems} soal), ${failedSaveNames.length} file gagal disimpan ke penyimpanan lokal (${failedSaveNames.join(', ')}).`,
      );
      const savedEntryIds = new Set(
        selectedEntries
          .filter((entry) => !failedSaveNames.includes(entry.fileName))
          .map((entry) => entry.id),
      );
      setBatchQueue((prev) =>
        prev.filter((entry) => !savedEntryIds.has(entry.id)),
      );
    }

    setBatchSavingProgress(null);
  };

  const showInputBox =
    result === null &&
    batchQueue.length === 0 &&
    batchProcessingProgress === null &&
    savedPackReceipt === null;

  return (
    <div className="space-y-5" data-testid="json-import-sanitizer-panel">
      {/* Paste or Upload Box — strictly hidden once output/preview/batch is ready so raw JSON script is never exposed */}
      {showInputBox && (
        <section className="rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-wide text-[#1B4FD8]">
                Pemeriksa Otomatis Soal AI · Bebas Ribet
              </p>
              <h3 className="mt-1 text-lg font-extrabold text-[#151B26]">
                Tempel Teks Hasil AI atau Unggah File
              </h3>
              <p className="mt-1 text-sm text-[#5F6A7B]">
                Tempelkan jawaban yang Anda salin dari ChatGPT / Gemini / Claude
                di bawah ini, atau unggah file (.json, .txt, .md — maks.{' '}
                {MAX_BATCH_IMPORT_FILES} file/batch). Semua soal akan langsung
                tampil rapi secara visual.
              </p>
            </div>
            {rawInput.trim().length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#475569] hover:text-[#0B1324]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bersihkan</span>
              </button>
            )}
          </div>

          {/* Direct File Upload Bar (.json / .txt / .md — Single or Multi-File Batch + Drag & Drop) */}
          <div
            data-testid="ai-text-drop-zone"
            onDragEnter={(e) => {
              if (!hasDraggedFiles(e.dataTransfer)) return;
              e.preventDefault();
              boxDragDepthRef.current += 1;
              setIsBoxDragging(true);
            }}
            onDragOver={(e) => {
              if (!hasDraggedFiles(e.dataTransfer)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }}
            onDragLeave={(e) => {
              if (!hasDraggedFiles(e.dataTransfer)) return;
              e.preventDefault();
              boxDragDepthRef.current = Math.max(0, boxDragDepthRef.current - 1);
              if (boxDragDepthRef.current === 0) {
                setIsBoxDragging(false);
              }
            }}
            onDrop={(e) => {
              if (!hasDraggedFiles(e.dataTransfer)) return;
              e.preventDefault();
              e.stopPropagation();
              boxDragDepthRef.current = 0;
              setIsBoxDragging(false);
              const dropped = Array.from(e.dataTransfer.files ?? []);
              if (dropped.length === 0) return;
              if (onDropFilesToDispatcher) {
                onDropFilesToDispatcher(dropped);
              } else {
                void processPickedTextFiles(dropped);
              }
            }}
            className={`mt-4 flex flex-col gap-2.5 rounded-xl border-2 border-dashed p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
              isBoxDragging
                ? 'border-[#1B4FD8] bg-[#DBEAFE]/70 ring-2 ring-[#1B4FD8]/25'
                : 'border-[#93C5FD] bg-[#F5F8FF]'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <FileText
                className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4FD8]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#151B26]">
                  {isBoxDragging
                    ? 'Lepaskan file soal di sini (.json, .txt, .md)'
                    : 'Unggah atau seret 1 maupun banyak file (.json, .txt, .md)'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#475569]">
                  Mendukung pilih banyak file sekaligus (maks.{' '}
                  {MAX_BATCH_IMPORT_FILES} file/batch &amp; 2 MB/file).
                </p>
              </div>
            </div>

            <div className="shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                data-testid="ai-text-file-input"
                accept={AI_TEXT_ONLY_ACCEPT}
                onChange={(e) => void handleUploadTextFiles(e)}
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
            aria-label="Kolom tempel teks hasil AI"
            data-testid="ai-json-paste-textarea"
            rows={7}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder="Tempelkan jawaban yang baru saja Anda salin dari ChatGPT / Gemini / Claude di sini..."
            className="mt-3.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-[#0B1324] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
          />

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <p className="text-xs text-[#5F6A7B]">
              Setelah klik Periksa, Anda bisa langsung mengedit atau menghapus
              butir soal sebelum menyimpannya.
            </p>
            <button
              type="button"
              data-testid="validate-ai-json-btn"
              onClick={handleAnalyze}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#163FB0] whitespace-nowrap sm:w-auto"
            >
              <ClipboardPaste className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Periksa &amp; Tampilkan Pratinjau</span>
            </button>
          </div>
        </section>
      )}

      {/* Post-Save Quick Actions Receipt (Simpan & Tampilkan) */}
      {saveFeedback && (
        <div
          role="status"
          data-testid="sanitizer-save-feedback"
          className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 text-[#065F46]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold">{saveFeedback}</p>
              {savedPackReceipt && (
                <div
                  data-testid="sanitizer-post-save-actions"
                  className="mt-3.5 flex flex-wrap items-center gap-2.5"
                >
                  {onEnterTeachingMode && (
                    <button
                      type="button"
                      data-testid="post-save-teach-btn"
                      onClick={() => onEnterTeachingMode(savedPackReceipt.id)}
                      className="sdp-pressable inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0]"
                    >
                      <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Tampilkan ke Layar Kelas</span>
                    </button>
                  )}
                  {onBackToPackList && (
                    <button
                      type="button"
                      data-testid="post-save-back-list-btn"
                      onClick={onBackToPackList}
                      className="sdp-pressable inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#065F46]/25 bg-white px-4 text-xs font-bold text-[#065F46] hover:bg-[#F9F8F5]"
                    >
                      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Kembali ke Daftar Paket</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="post-save-import-another-btn"
                    onClick={handleClear}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[#065F46] underline underline-offset-2 hover:opacity-80"
                  >
                    <span>Impor Paket Lain</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Multi-File Batch Import Preview Queue (when >= 2 files selected) */}
      {(batchQueue.length > 0 || batchProcessingProgress !== null) && (
        <BatchImportQueuePanel
          entries={batchQueue}
          limitNotice={batchLimitNotice}
          processingProgress={batchProcessingProgress}
          savingProgress={batchSavingProgress}
          isOnline={isOnline}
          onToggleEntry={(entryId) =>
            setBatchQueue((prev) => toggleBatchEntrySelection(prev, entryId))
          }
          onToggleAllSelectable={(selectAll) =>
            setBatchQueue((prev) =>
              toggleAllSelectableBatchEntries(prev, selectAll),
            )
          }
          onChangeEntryTitle={(entryId, nextTitle) =>
            setBatchQueue((prev) =>
              updateBatchEntryTitle(prev, entryId, nextTitle, existingTitleSet),
            )
          }
          onCopyRepairPrompt={async (_entryId, prompt) =>
            copyRepairPromptSafe(prompt)
          }
          onClearQueue={handleClear}
          onSaveSelected={handleSaveBatchSelected}
        />
      )}

      {/* Single-File / Paste Sanitization & Human-Friendly Visual Preview Output */}
      {result && batchQueue.length === 0 && (
        <section
          data-testid="sanitizer-result-panel"
          className="space-y-5 rounded-2xl border border-[#CBD5E1] bg-white p-5 md:p-6"
        >
          {/* Top Action Bar: Source Label + Friendly Replace Button */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] pb-3">
            <div className="min-w-0">
              <h3 className="font-display text-base font-extrabold text-[#151B26]">
                Pratinjau Visual Paket Soal
              </h3>
              <p className="text-xs text-[#5F6A7B]">
                {uploadedFileName
                  ? `Sumber: ${uploadedFileName}`
                  : 'Diperiksa otomatis dari teks hasil AI'}
              </p>
            </div>
            <button
              type="button"
              data-testid="sanitizer-reimport-btn"
              onClick={handleClear}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6] hover:text-[#151B26]"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Tempel Ulang / Ganti File</span>
            </button>
          </div>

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
                  mengirim ulang jawaban yang rapi.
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

          {/* Metadata Review + Human-Friendly Cards Preview & Edit */}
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
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <label
                        htmlFor="imp-judul"
                        className="block text-xs font-bold text-[#334155]"
                      >
                        Judul Paket
                      </label>
                      {singleTitleIsDuplicate && (
                        <span
                          data-testid="single-import-duplicate-badge"
                          className="inline-flex items-center gap-1 rounded-md border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-extrabold text-[#92400E]"
                        >
                          <AlertTriangle
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Judul sudah ada</span>
                        </span>
                      )}
                    </div>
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

              {/* Human-Friendly Visual Item Cards (No raw script, inline edit & delete) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-[#0B1324]">
                    Daftar Soal Siap Simpan ({result.validItems.length} butir)
                  </h4>
                  <span className="text-xs font-medium text-[#5F6A7B]">
                    Klik <strong>Edit</strong> pada tiap kartu bila perlu koreksi cepat.
                  </span>
                </div>

                <div className="space-y-3">
                  {result.validItems.map((item, idx) => (
                    <UniversalItemPreviewCard
                      key={item.id}
                      item={item}
                      index={idx}
                      totalItems={result.validItems.length}
                      isOnline={isOnline}
                      onUpdate={(updated) => handleUpdatePreviewItem(idx, updated)}
                      onDelete={() => handleDeletePreviewItem(idx)}
                    />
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
                      : `Simpan Paket (${result.validItems.length} Soal)`}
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
