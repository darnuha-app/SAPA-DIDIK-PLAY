import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookMarked,
  Cloud,
  CloudOff,
  CopyPlus,
  Download,
  Edit3,
  Eye,
  FolderPlus,
  Info,
  Mic,
  MonitorPlay,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {SharedLibraryPanel} from '../../cloud/SharedLibraryPanel';
import {
  queuePackDeleteForCloudSync,
  queuePackForCloudSync,
} from '../../cloud/cloudSyncService';
import type {SyncBannerPhase} from '../../cloud/syncLogic';
import {
  exportPackToSdpFile,
  importSdpFileToIndexedDb,
} from '../../media/sdpArchive';
import {
  deleteCustomPackCascade,
  duplicatePackAsCustom,
  getMediaBlobsByPack,
} from '../../storage/indexedDb';
import {
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type QuestionPackRecord,
  type QuestionType,
} from '../../storage/schema';
import {JsonImportSanitizerPanel} from './JsonImportSanitizerPanel';
import {PromptBuilderPanel} from './PromptBuilderPanel';
import {QuestionPackEditorModal} from './QuestionPackEditorModal';

interface BankSoalManagerProps {
  packs: QuestionPackRecord[];
  isOnline: boolean;
  teacherAuthorLabel?: string;
  syncStatusBanner?: {
    phase: SyncBannerPhase;
    label: string;
    detail: string;
    pendingCount: number;
    canManualSync: boolean;
  };
  onTriggerManualSync?: () => Promise<void>;
  onPacksMutated: () => Promise<void>;
  onEnterTeachingMode: (initialPackId?: string) => void;
  customBlockBTemplate?: string;
  requestedView?: {view: WorkspaceView; nonce: number} | null;
}

type WorkspaceView = 'list' | 'library' | 'ai_builder';
type AiSubStep = 'prompt' | 'import';

const PHASE_FILTERS: Array<EducationPhase | 'ALL'> = [
  'ALL',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
];

export const BankSoalManager: React.FC<BankSoalManagerProps> = ({
  packs,
  isOnline,
  teacherAuthorLabel,
  syncStatusBanner,
  onTriggerManualSync,
  onPacksMutated,
  onEnterTeachingMode,
  customBlockBTemplate,
  requestedView,
}) => {
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('list');
  const [aiSubStep, setAiSubStep] = useState<AiSubStep>('prompt');

  useEffect(() => {
    if (!requestedView) return;
    setWorkspaceView(requestedView.view);
    if (requestedView.view === 'ai_builder') {
      setAiSubStep('prompt');
    }
  }, [requestedView]);

  // Bank Soal filters: Fase + Mapel + Tipe Soal
  const [phaseFilter, setPhaseFilter] = useState<EducationPhase | 'ALL'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'ALL'>('ALL');

  // Editor modal, .sdp import input, & inline delete guard
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const sdpImportInputRef = useRef<HTMLInputElement | null>(null);

  const uniqueSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const pack of packs) {
      if (pack.subject.trim()) set.add(pack.subject.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [packs]);

  const filteredPacks = useMemo(() => {
    return packs.filter((pack) => {
      if (phaseFilter !== 'ALL' && pack.phase !== phaseFilter) return false;
      if (subjectFilter !== 'ALL' && pack.subject.trim() !== subjectFilter) {
        return false;
      }
      if (
        typeFilter !== 'ALL' &&
        !pack.supportedTypes.includes(typeFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [packs, phaseFilter, subjectFilter, typeFilter]);

  const handleDuplicate = async (pack: QuestionPackRecord) => {
    setActionNotice(null);
    try {
      const cloned = await duplicatePackAsCustom(pack.id);
      await queuePackForCloudSync(cloned);
      await onPacksMutated();
      setActionNotice({
        type: 'info',
        text: `Paket "${cloned.title}" berhasil diduplikasi sebagai paket kustom dan masuk antrean sinkronisasi.`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menduplikasi paket.',
      });
    }
  };

  const handleDeleteCustom = async (pack: QuestionPackRecord) => {
    setActionNotice(null);
    try {
      const blobs = await getMediaBlobsByPack(pack.id).catch(() => []);
      const remotePaths = blobs
        .map((b) => b.storagePath)
        .filter((p): p is string => Boolean(p));

      await deleteCustomPackCascade(pack.id);
      if (pack.source === 'user_custom') {
        await queuePackDeleteForCloudSync(pack, remotePaths);
      }
      setConfirmDeleteId(null);
      await onPacksMutated();
      setActionNotice({
        type: 'info',
        text:
          pack.source === 'library_cached'
            ? `Cache offline paket Perpustakaan Bersama "${pack.title}" dihapus dari perangkat ini.`
            : `Paket kustom "${pack.title}" beserta seluruh audio lokal terkait telah dihapus${isOnline ? ' dan dijadwalkan hapus di cloud.' : ' (penghapusan cloud menunggu sinyal).'}`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Paket tidak dapat dihapus.',
      });
    }
  };

  const handleExportSdp = async (pack: QuestionPackRecord) => {
    setArchiveBusy(true);
    setActionNotice(null);
    try {
      const exported = await exportPackToSdpFile(pack.id);
      setActionNotice({
        type: 'info',
        text: `Paket diekspor ke "${exported.fileName}" (${Math.max(1, Math.round(exported.sizeBytes / 1024))} KB${exported.audioCount > 0 ? ` · ${exported.audioCount} audio lokal` : ''}). Siap dikirim via WhatsApp atau Flashdisk.`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengekspor paket ke arsip .sdp.',
      });
    } finally {
      setArchiveBusy(false);
    }
  };

  const handleImportSdpChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setArchiveBusy(true);
    setActionNotice(null);
    const res = await importSdpFileToIndexedDb(file);
    setArchiveBusy(false);

    if (!res.ok) {
      setActionNotice({type: 'error', text: res.error});
      return;
    }

    await queuePackForCloudSync(res.pack);
    await onPacksMutated();
    setWorkspaceView('list');
    setActionNotice({type: 'info', text: res.message});
  };

  const handleOpenNewManual = () => {
    setEditingPackId(null);
    setEditorOpen(true);
  };

  const handleOpenPackEditor = (packId: string) => {
    setEditingPackId(packId);
    setEditorOpen(true);
  };

  const handleEditorSaved = async (savedPack: QuestionPackRecord) => {
    await queuePackForCloudSync(savedPack);
    await onPacksMutated();
    setActionNotice({
      type: 'info',
      text: `Paket "${savedPack.title}" tersimpan di Bank Soal lokal${isOnline ? ' & masuk antrean sinkron cloud.' : ' (akan tersinkron otomatis saat sinyal kembali).'}`,
    });
  };

  return (
    <section
      id="bank-soal-section"
      className="scroll-mt-20 space-y-5"
      data-testid="bank-soal-manager"
    >
      {/* Section Header + Primary Workspace Mode Switch */}
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-extrabold text-[#151B26] sm:text-2xl">
            Bank Soal &amp; Perpustakaan Bersama
          </h2>
          <p className="mt-0.5 text-sm text-[#5F6A7B]">
            Kelola paket soal Anda, jelajahi Perpustakaan Bersama, atau buat
            soal cepat pakai AI—siap dipakai tanpa internet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap xl:shrink-0">
          <div
            role="tablist"
            aria-label="Mode ruang kerja Bank Soal"
            className="inline-flex max-w-full flex-wrap rounded-xl bg-[#EFECE6] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceView === 'list'}
              data-testid="tab-bank-soal-list"
              onClick={() => setWorkspaceView('list')}
              className={`sdp-pressable min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
                workspaceView === 'list'
                  ? 'bg-white text-[#151B26] shadow-xs'
                  : 'text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              Daftar Paket ({packs.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceView === 'library'}
              data-testid="tab-perpustakaan-bersama"
              onClick={() => setWorkspaceView('library')}
              className={`sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
                workspaceView === 'library'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Perpustakaan Bersama</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceView === 'ai_builder'}
              data-testid="tab-buat-soal-ai"
              onClick={() => setWorkspaceView('ai_builder')}
              className={`sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
                workspaceView === 'ai_builder'
                  ? 'bg-white text-[#1B4FD8] shadow-xs'
                  : 'text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Buat Soal via AI</span>
            </button>
          </div>

          <input
            ref={sdpImportInputRef}
            type="file"
            accept=".sdp,.zip,application/zip,application/octet-stream"
            data-testid="import-sdp-file-input"
            onChange={(e) => void handleImportSdpChange(e)}
            className="hidden"
          />

          <button
            type="button"
            data-testid="import-sdp-pack-btn"
            disabled={archiveBusy}
            onClick={() => sdpImportInputRef.current?.click()}
            className="sdp-pressable inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-2 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] disabled:opacity-60 whitespace-nowrap"
          >
            <Upload className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            <span>Impor .sdp/.zip</span>
          </button>

          <button
            type="button"
            data-testid="create-manual-pack-btn"
            onClick={handleOpenNewManual}
            className="sdp-pressable inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-2 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] whitespace-nowrap"
          >
            <FolderPlus className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
            <span>Buat Manual</span>
          </button>
        </div>
      </div>

      {/* Auto-Sync Status Bar + Friendly Transparent Curation Notice (Tahap 1C-3) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {syncStatusBanner && (
          <div
            data-testid="cloud-sync-status-bar"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs lg:col-span-6 ${
              syncStatusBanner.phase === 'synced'
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                : syncStatusBanner.phase === 'syncing'
                  ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
                  : syncStatusBanner.phase === 'error'
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {syncStatusBanner.phase === 'waiting_signal' ? (
                <CloudOff
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : syncStatusBanner.phase === 'syncing' ? (
                <RefreshCw
                  className="mt-0.5 h-4 w-4 shrink-0 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Cloud className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="font-extrabold" data-testid="cloud-sync-status-label">
                  Status Sinkronisasi: {syncStatusBanner.label}
                </p>
                <p className="mt-0.5 font-medium opacity-90">
                  {syncStatusBanner.detail}
                </p>
              </div>
            </div>
            {syncStatusBanner.canManualSync && onTriggerManualSync && (
              <button
                type="button"
                data-testid="manual-cloud-sync-btn"
                disabled={syncStatusBanner.phase === 'syncing'}
                onClick={() => void onTriggerManualSync()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-current/25 bg-white/80 px-3 text-xs font-bold transition-colors hover:bg-white disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncStatusBanner.phase === 'syncing' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Sinkronkan</span>
              </button>
            )}
          </div>
        )}

        <div
          data-testid="curation-transparency-notice"
          className={`flex items-start gap-2.5 rounded-2xl border border-[#CBD5E1] bg-white px-4 py-3 text-xs text-[#334155] ${
            syncStatusBanner ? 'lg:col-span-6' : 'lg:col-span-12'
          }`}
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="font-bold text-[#0B1324]">
              Transparansi Kurasi:
            </strong>{' '}
            Paket soal dan rekaman suara yang tersinkron ke cloud dapat dikurasi
            oleh Tim SapaDidik untuk membantu guru lain yang membutuhkan di{' '}
            <em>Perpustakaan Bersama</em>.
          </p>
        </div>
      </div>

      {actionNotice && (
        <div
          role="status"
          data-testid="bank-soal-action-notice"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-bold ${
            actionNotice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
          }`}
        >
          <span>{actionNotice.text}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="shrink-0 underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* VIEW 1: Daftar Paket Soal + Multi-Filter */}
      {workspaceView === 'list' && (
        <div className="space-y-4">
          {/* Filter Bar: Fase + Mapel + Tipe Soal */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#DFDCD4] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="group"
              aria-label="Filter fase paket soal"
              className="flex flex-wrap items-center gap-1 rounded-xl bg-[#EFECE6] p-1"
            >
              {PHASE_FILTERS.map((phase) => {
                const active = phaseFilter === phase;
                return (
                  <button
                    key={phase}
                    type="button"
                    onClick={() => setPhaseFilter(phase)}
                    className={`sdp-pressable min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#151B26] shadow-xs'
                        : 'text-[#5F6A7B] hover:text-[#151B26]'
                    }`}
                  >
                    {phase === 'ALL' ? 'Semua' : `Fase ${phase}`}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter mata pelajaran"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="min-h-[44px] max-w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26]"
              >
                <option value="ALL">Semua Mapel</option>
                {uniqueSubjects.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter tipe soal"
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as QuestionType | 'ALL')
                }
                className="min-h-[44px] max-w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26]"
              >
                <option value="ALL">Semua 6 Tipe Soal</option>
                {QUESTION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {QUESTION_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredPacks.length === 0 ? (
            <div className="rounded-3xl border border-[#DFDCD4] bg-white p-8 text-center sm:p-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#1B4FD8]">
                <FolderPlus className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="font-display mt-3 text-lg font-extrabold text-[#151B26]">
                Belum ada paket soal yang cocok dengan filter ini
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-[#5F6A7B]">
                Atur ulang filter di atas atau buat paket soal baru dalam 2
                langkah mudah menggunakan panduan Prompt Builder AI.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPhaseFilter('ALL');
                    setSubjectFilter('ALL');
                    setTypeFilter('ALL');
                  }}
                  className="sdp-pressable min-h-[48px] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-5 py-2 text-sm font-bold text-[#151B26] hover:bg-[#EFECE6]"
                >
                  Reset Filter
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceView('ai_builder')}
                  className="sdp-pressable inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1B4FD8] px-5 py-2 text-sm font-bold text-white hover:bg-[#163FB0]"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Buat Soal via AI</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredPacks.map((pack) => {
                const isBundled = pack.source === 'bundled';
                const isLibraryCached = pack.source === 'library_cached';
                const isReadOnlyPack = isBundled || isLibraryCached;
                const confirmingDelete = confirmDeleteId === pack.id;

                const sourceLabel = isBundled
                  ? 'Bawaan (Terlindungi)'
                  : isLibraryCached
                    ? pack.visibility === 'official'
                      ? 'Perpustakaan · Resmi'
                      : 'Perpustakaan · Kurasi'
                    : pack.syncStatus === 'synced'
                      ? 'Kustom · Tersinkron'
                      : pack.syncStatus === 'syncing'
                        ? 'Kustom · Menyinkron'
                        : pack.syncStatus === 'error'
                          ? 'Kustom · Tertunda'
                          : 'Kustom · Antrean Sync';

                return (
                  <article
                    key={pack.id}
                    data-testid={`pack-card-${pack.id}`}
                    className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#DFDCD4] bg-white p-5 transition-colors hover:border-[#C9C4B8]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#5F6A7B]">
                        {pack.level} · Fase {pack.phase}
                        {pack.kelas ? ` (Kls ${pack.kelas})` : ''} ·{' '}
                        {pack.subject} ·{' '}
                        <span
                          className={
                            isBundled
                              ? 'text-[#1B4FD8]'
                              : isLibraryCached
                                ? 'text-[#0F766E]'
                                : 'text-[#0F766E]'
                          }
                        >
                          {sourceLabel}
                        </span>
                      </p>

                      <h3 className="font-display mt-1.5 line-clamp-2 break-words text-base font-extrabold leading-snug text-[#151B26]">
                        {pack.title}
                      </h3>

                      {(pack.voiceLabel || pack.authorLabel) && (
                        <p className="mt-2 flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#1B4FD8]">
                          <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {pack.voiceLabel || pack.authorLabel}
                          </span>
                        </p>
                      )}

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#5F6A7B]">
                        Tipe soal:{' '}
                        {pack.supportedTypes
                          .map((t) => QUESTION_TYPE_LABELS[t])
                          .join(' / ')}
                      </p>
                    </div>

                    <div className="mt-5 space-y-3 border-t border-[#EFECE6] pt-4">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#3D4756] tabular-nums">
                        <span className="truncate">
                          {pack.itemCount} butir soal
                        </span>
                        <button
                          type="button"
                          onClick={() => onEnterTeachingMode(pack.id)}
                          className="sdp-pressable inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-[#1B4FD8] hover:bg-[#EEF3FF] whitespace-nowrap"
                        >
                          <MonitorPlay className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Tampilkan di Kelas</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid={`open-pack-editor-${pack.id}`}
                          onClick={() => handleOpenPackEditor(pack.id)}
                          className="sdp-pressable inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                        >
                          {isReadOnlyPack ? (
                            <>
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Lihat</span>
                            </>
                          ) : (
                            <>
                              <Edit3
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Edit</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid={`duplicate-pack-${pack.id}`}
                          onClick={() => void handleDuplicate(pack)}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                        >
                          <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isLibraryCached ? 'Salin Saya' : 'Duplikasi'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`export-pack-${pack.id}`}
                          disabled={archiveBusy}
                          onClick={() => void handleExportSdp(pack)}
                          title="Ekspor paket & audio lokal ke file .sdp"
                          className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#047857] hover:bg-[#ECFDF5] disabled:opacity-60"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>.sdp</span>
                        </button>

                        {!isBundled && !confirmingDelete && (
                          <button
                            type="button"
                            data-testid={`delete-pack-${pack.id}`}
                            onClick={() => setConfirmDeleteId(pack.id)}
                            aria-label={`Hapus paket ${pack.title}`}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {!isBundled && confirmingDelete && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs">
                          <span className="font-bold text-[#991B1B]">
                            {isLibraryCached
                              ? 'Hapus cache offline?'
                              : 'Hapus paket ini?'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] rounded-lg bg-white px-2.5 font-bold text-[#334155]"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              data-testid={`confirm-delete-pack-${pack.id}`}
                              onClick={() => void handleDeleteCustom(pack)}
                              className="min-h-[34px] rounded-lg bg-[#B91C1C] px-2.5 font-bold text-white"
                            >
                              Ya, Hapus
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: Perpustakaan Bersama (Paket Resmi & Kurasi Suara/Qari) */}
      {workspaceView === 'library' && (
        <SharedLibraryPanel
          isOnline={isOnline}
          localPacks={packs}
          teacherAuthorLabel={teacherAuthorLabel}
          onPacksMutated={onPacksMutated}
          onCopiedToBankSoal={(copied) => {
            setActionNotice({
              type: 'info',
              text: `"${copied.title}" masuk ke Bank Soal Saya sebagai salinan kustom (paket asli Perpustakaan Bersama tidak berubah).`,
            });
          }}
          onEnterTeachingMode={onEnterTeachingMode}
        />
      )}

      {/* VIEW 3: Buat Soal via AI (Panduan 2 Langkah Ramah Guru) */}
      {workspaceView === 'ai_builder' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#DFDCD4] bg-white p-2 sm:grid-cols-2">
            <button
              type="button"
              data-testid="ai-step-prompt-btn"
              onClick={() => setAiSubStep('prompt')}
              className={`sdp-pressable flex min-h-[56px] items-center gap-3 rounded-xl px-4 py-2.5 text-left ${
                aiSubStep === 'prompt'
                  ? 'bg-[#1B4FD8] text-white'
                  : 'bg-[#F9F8F5] text-[#3D4756] hover:bg-[#EFECE6]'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                  aiSubStep === 'prompt'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#EFECE6] text-[#151B26]'
                }`}
              >
                1
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold">
                  Susun &amp; Salin Prompt AI
                </span>
                <span
                  className={`block truncate text-[11px] font-medium ${
                    aiSubStep === 'prompt' ? 'text-white/85' : 'text-[#5F6A7B]'
                  }`}
                >
                  Pilih materi, lalu tempel ke ChatGPT / Gemini
                </span>
              </span>
            </button>
            <button
              type="button"
              data-testid="ai-step-import-btn"
              onClick={() => setAiSubStep('import')}
              className={`sdp-pressable flex min-h-[56px] items-center gap-3 rounded-xl px-4 py-2.5 text-left ${
                aiSubStep === 'import'
                  ? 'bg-[#1B4FD8] text-white'
                  : 'bg-[#F9F8F5] text-[#3D4756] hover:bg-[#EFECE6]'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                  aiSubStep === 'import'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#EFECE6] text-[#151B26]'
                }`}
              >
                2
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold">
                  Tempel &amp; Cek Hasil AI
                </span>
                <span
                  className={`block truncate text-[11px] font-medium ${
                    aiSubStep === 'import' ? 'text-white/85' : 'text-[#5F6A7B]'
                  }`}
                >
                  Rapikan jawaban AI &amp; simpan otomatis ke Bank Soal
                </span>
              </span>
            </button>
          </div>

          {aiSubStep === 'prompt' ? (
            <PromptBuilderPanel
              onProceedToImport={() => setAiSubStep('import')}
              customBlockBTemplate={customBlockBTemplate}
            />
          ) : (
            <JsonImportSanitizerPanel
              isOnline={isOnline}
              onPackSaved={async (savedPack) => {
                await queuePackForCloudSync(savedPack);
                await onPacksMutated();
                setActionNotice({
                  type: 'info',
                  text: `Paket AI "${savedPack.title}" (${savedPack.itemCount} soal) siap dipakai di Layar Mengajar IFP & masuk antrean sinkronisasi.`,
                });
              }}
            />
          )}
        </div>
      )}

      {/* Pack Editor / Bundled Preview Modal */}
      <QuestionPackEditorModal
        open={editorOpen}
        packId={editingPackId}
        isOnline={isOnline}
        onClose={() => setEditorOpen(false)}
        onSaved={handleEditorSaved}
      />
    </section>
  );
};
