import React, {useState} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileWarning,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  summarizeBatchImportQueue,
  type BatchImportEntry,
} from '../batchImportLogic';

interface BatchImportQueuePanelProps {
  entries: BatchImportEntry[];
  limitNotice: string | null;
  processingProgress: {processed: number; total: number} | null;
  savingProgress: {completed: number; total: number; currentTitle: string} | null;
  isOnline: boolean;
  onToggleEntry: (entryId: string) => void;
  onToggleAllSelectable: (selectAll: boolean) => void;
  onChangeEntryTitle: (entryId: string, nextTitle: string) => void;
  onCopyRepairPrompt: (entryId: string, prompt: string) => Promise<boolean>;
  onClearQueue: () => void;
  onSaveSelected: () => Promise<void>;
}

export const BatchImportQueuePanel: React.FC<BatchImportQueuePanelProps> = ({
  entries,
  limitNotice,
  processingProgress,
  savingProgress,
  isOnline,
  onToggleEntry,
  onToggleAllSelectable,
  onChangeEntryTitle,
  onCopyRepairPrompt,
  onClearQueue,
  onSaveSelected,
}) => {
  const [copiedEntryId, setCopiedEntryId] = useState<string | null>(null);
  const summary = summarizeBatchImportQueue(entries);
  const allSelectableChecked =
    summary.selectableCount > 0 &&
    summary.selectedCount === summary.selectableCount;
  const isBusy = processingProgress !== null || savingProgress !== null;

  const handleCopyClick = async (entryId: string, prompt: string) => {
    const ok = await onCopyRepairPrompt(entryId, prompt);
    if (ok) {
      setCopiedEntryId(entryId);
      window.setTimeout(() => {
        setCopiedEntryId((prev) => (prev === entryId ? null : prev));
      }, 2800);
    }
  };

  return (
    <section
      data-testid="batch-import-queue"
      className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:p-5"
    >
      {/* Header & Summary Strip */}
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h4 className="text-base font-extrabold text-[#151B26]">
            Antrean Impor Massal ({summary.totalFiles} File)
          </h4>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold tabular-nums">
            <span className="text-[#065F46]">
              {summary.validCount} Valid
            </span>
            <span className="text-[#B45309]">
              {summary.partialCount} Sebagian Valid
            </span>
            <span className="text-[#B91C1C]">
              {summary.failedCount} Gagal
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary.selectableCount > 0 && (
            <button
              type="button"
              data-testid="batch-toggle-all-btn"
              disabled={isBusy}
              onClick={() => onToggleAllSelectable(!allSelectableChecked)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFF6FF] disabled:opacity-50"
            >
              {allSelectableChecked
                ? 'Batalkan Semua Pilihan'
                : `Pilih Semua Siap (${summary.selectableCount})`}
            </button>
          )}
          <button
            type="button"
            data-testid="batch-clear-queue-btn"
            disabled={isBusy}
            onClick={onClearQueue}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#475569] hover:bg-[#FEF2F2] hover:text-[#991B1B] disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Bersihkan</span>
          </button>
        </div>
      </div>

      {/* >50 Files Friendly Notice */}
      {limitNotice && (
        <div
          role="status"
          data-testid="batch-limit-notice"
          className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs font-bold text-[#92400E]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{limitNotice}</span>
        </div>
      )}

      {/* Lightweight Sequential Processing Progress */}
      {processingProgress && (
        <div
          role="status"
          data-testid="batch-processing-progress"
          className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs font-bold text-[#1E40AF] tabular-nums"
        >
          Memeriksa file {processingProgress.processed} dari{' '}
          {processingProgress.total}...
        </div>
      )}

      {/* Per-File Queue Cards */}
      <div className="max-h-[460px] space-y-2.5 overflow-y-auto pr-0.5">
        {entries.map((entry, idx) => {
          const isFailed = entry.status === 'failed';
          const isPartial = entry.status === 'partial';

          return (
            <article
              key={entry.id}
              data-testid={`batch-import-item-${idx}`}
              data-status={entry.status}
              className={`rounded-xl border p-3 transition-colors sm:p-3.5 ${
                isFailed
                  ? 'border-[#FECACA] bg-[#FEF2F2]/60'
                  : isPartial
                    ? 'border-[#FDE68A] bg-[#FFFDF5]'
                    : entry.selected
                      ? 'border-[#93C5FD] bg-[#F8FBFF]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {/* Touch-friendly Checkbox Wrapper */}
                <label className="flex min-h-[44px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    data-testid={`batch-entry-checkbox-${idx}`}
                    aria-label={`Pilih paket dari file ${entry.fileName}`}
                    checked={entry.selected}
                    disabled={isFailed || isBusy}
                    onChange={() => onToggleEntry(entry.id)}
                    className="h-5 w-5 rounded accent-[#1B4FD8] disabled:cursor-not-allowed disabled:opacity-40"
                  />
                </label>

                <div className="min-w-0 flex-1 space-y-2">
                  {/* Top Row: Filename + Status Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      title={entry.fileName}
                      className="min-w-0 truncate text-xs font-extrabold text-[#151B26]"
                    >
                      {entry.fileName}
                    </p>
                    <span
                      data-testid={`batch-entry-badge-${idx}`}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                        isFailed
                          ? 'border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]'
                          : isPartial
                            ? 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]'
                            : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                      }`}
                    >
                      {isFailed ? (
                        <FileWarning className="h-3 w-3 shrink-0" aria-hidden="true" />
                      ) : isPartial ? (
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {isFailed
                          ? `Gagal · ${entry.statusBadgeLabel}`
                          : isPartial
                            ? `Sebagian Valid · ${entry.statusBadgeLabel}`
                            : `Valid · ${entry.statusBadgeLabel}`}
                      </span>
                    </span>
                  </div>

                  {/* Valid / Partial: Editable Title + Metadata + Non-blocking Duplicate Warning */}
                  {!isFailed ? (
                    <div className="space-y-1.5">
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                        <label
                          htmlFor={`batch-title-${entry.id}`}
                          className="sr-only"
                        >
                          Judul paket untuk {entry.fileName}
                        </label>
                        <input
                          id={`batch-title-${entry.id}`}
                          type="text"
                          data-testid={`batch-entry-title-${idx}`}
                          disabled={isBusy}
                          value={entry.metadata.judul_paket}
                          onChange={(e) =>
                            onChangeEntryTitle(entry.id, e.target.value)
                          }
                          placeholder="Judul paket soal..."
                          className="min-h-[40px] w-full min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1324] focus:border-[#1B4FD8] focus:outline-none"
                        />
                        {entry.isDuplicateTitle && (
                          <span
                            data-testid={`batch-entry-duplicate-${idx}`}
                            title="Sudah ada paket kustom dengan judul sama di perangkat ini. Anda tetap bisa menyimpannya."
                            className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-extrabold text-[#92400E] sm:self-center"
                          >
                            <AlertTriangle
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Judul sudah ada</span>
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] font-medium text-[#475569]">
                        Fase {entry.metadata.fase} ({entry.metadata.jenjang}) ·{' '}
                        {entry.metadata.mapel}
                        {entry.usedFilenameFallbackTitle
                          ? ' · Judul diisi otomatis dari nama file (bisa diubah)'
                          : ''}
                      </p>

                      {/* Expandable Skipped Items Summary for Partial Save */}
                      {isPartial && entry.skippedItems.length > 0 && (
                        <details
                          data-testid={`batch-entry-skipped-${idx}`}
                          className="rounded-lg border border-[#FDE68A] bg-white px-3 py-2 text-xs text-[#78350F]"
                        >
                          <summary className="cursor-pointer font-bold text-[#92400E]">
                            Lihat alasan {entry.skippedItems.length} soal yang
                            dilewati
                          </summary>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px]">
                            {entry.skippedItems.map((skip) => (
                              <li key={skip.itemNumber}>
                                <span className="font-bold">
                                  No. {skip.itemNumber}:
                                </span>{' '}
                                {skip.reason}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  ) : (
                    /* Failed Entry: Friendly Indonesian Reason + Repair Prompt Copy */
                    <div className="space-y-2">
                      <p
                        data-testid={`batch-entry-error-${idx}`}
                        className="text-xs font-semibold leading-relaxed text-[#991B1B]"
                      >
                        {entry.friendlyMessage}
                      </p>
                      {entry.repairPrompt && (
                        <button
                          type="button"
                          data-testid={`batch-entry-copy-repair-${idx}`}
                          onClick={() =>
                            void handleCopyClick(entry.id, entry.repairPrompt!)
                          }
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#0B1324] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1E293B]"
                        >
                          {copiedEntryId === entry.id ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Perintah Perbaikan Tersalin!</span>
                            </>
                          ) : (
                            <>
                              <Copy
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Salin Perintah Perbaikan</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Save Progress Bar */}
      {savingProgress && (
        <div
          role="status"
          data-testid="batch-saving-progress"
          className="space-y-1.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs font-bold text-[#065F46]"
        >
          <div className="flex items-center justify-between gap-2 tabular-nums">
            <span className="truncate">
              Menyimpan: {savingProgress.currentTitle}
            </span>
            <span className="shrink-0">
              {savingProgress.completed}/{savingProgress.total} selesai
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#D1FAE5]">
            <div
              className="h-full rounded-full bg-[#047857] transition-all duration-150"
              style={{
                width: `${Math.round(
                  (savingProgress.completed / Math.max(1, savingProgress.total)) *
                    100,
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Primary Action Footer */}
      <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-xs text-[#475569]">
          <p className="font-bold text-[#151B26] tabular-nums">
            {summary.selectedCount} paket terpilih ({summary.totalSelectedItems}{' '}
            soal valid siap disimpan)
          </p>
          <p className="mt-0.5 text-[11px]">
            {isOnline
              ? 'Disimpan sebagai paket kustom lokal & langsung masuk antrean sinkronisasi cloud.'
              : 'Mode offline aktif: seluruh paket tetap aman tersimpan lokal & otomatis antre sinkron saat online.'}
          </p>
          {summary.duplicateSelectedCount > 0 && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {summary.duplicateSelectedCount} paket memiliki judul yang sudah
                ada (tetap dapat disimpan).
              </span>
            </p>
          )}
        </div>

        <button
          type="button"
          data-testid="save-batch-selected-btn"
          disabled={isBusy || summary.selectedCount === 0}
          onClick={() => void onSaveSelected()}
          className="inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#047857] px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {savingProgress
              ? `Menyimpan (${savingProgress.completed}/${savingProgress.total})...`
              : `Simpan Semua yang Dipilih (${summary.selectedCount} Paket)`}
          </span>
        </button>
      </div>
    </section>
  );
};
