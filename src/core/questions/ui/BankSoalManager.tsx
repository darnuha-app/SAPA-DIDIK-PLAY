import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BookMarked,
  ChevronRight,
  Clock,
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
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {InspectorState} from '../../../shell/InspectorPanel';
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
  PHASE_LABELS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type QuestionPackRecord,
  type QuestionType,
} from '../../storage/schema';
import {
  BANK_SOAL_PAGE_SIZE,
  PACK_SORT_LABELS,
  extractCascadingSubjects,
  filterAndSortPacks,
  getQuickAccessPacks,
  loadPackDiscoveryPrefs,
  paginateItems,
  recordPackUsed,
  subscribePackDiscoveryChanges,
  togglePinnedPack,
  type PackDiscoveryPrefs,
  type PackSortOrder,
} from '../packDiscovery';
import {
  BANK_SOAL_UNIFIED_ACCEPT,
  hasDraggedFiles,
  partitionUnifiedImportFiles,
} from '../importFileDispatcher';
import {JsonImportSanitizerPanel} from './JsonImportSanitizerPanel';
import {PromptBuilderPanel} from './PromptBuilderPanel';
import {QuestionPackEditorModal} from './QuestionPackEditorModal';
import {TooltipActionIconButton} from './TooltipActionIconButton';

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
  controlledView?: WorkspaceView;
  onChangeView?: (view: WorkspaceView) => void;
  controlledAiStep?: AiSubStep;
  onChangeAiStep?: (step: AiSubStep) => void;
  hideLibraryTab?: boolean;
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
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

function getSourceMeta(pack: QuestionPackRecord): {
  label: string;
  toneClass: string;
} {
  if (pack.source === 'bundled') {
    return {label: 'Bawaan', toneClass: 'text-[#1B4FD8]'};
  }
  if (pack.source === 'library_cached') {
    return {
      label:
        pack.visibility === 'official'
          ? 'Perpustakaan · Resmi'
          : 'Perpustakaan · Kurasi',
      toneClass: 'text-[#0F766E]',
    };
  }
  if (pack.syncStatus === 'synced') {
    return {label: 'Kustom · Tersinkron', toneClass: 'text-[#0F766E]'};
  }
  if (pack.syncStatus === 'syncing') {
    return {label: 'Kustom · Menyinkron', toneClass: 'text-[#1B4FD8]'};
  }
  if (pack.syncStatus === 'error') {
    return {label: 'Kustom · Tertunda', toneClass: 'text-[#B91C1C]'};
  }
  return {label: 'Kustom · Tersimpan Lokal', toneClass: 'text-[#B45309]'};
}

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
  controlledView,
  onChangeView,
  controlledAiStep,
  onChangeAiStep,
  hideLibraryTab = false,
  onInspect,
}) => {
  const [internalWorkspaceView, setInternalWorkspaceView] =
    useState<WorkspaceView>('list');
  const [internalAiSubStep, setInternalAiSubStep] =
    useState<AiSubStep>('prompt');
  const workspaceView = controlledView ?? internalWorkspaceView;
  const aiSubStep = controlledAiStep ?? internalAiSubStep;

  const setWorkspaceView = useCallback(
    (next: WorkspaceView) => {
      setInternalWorkspaceView(next);
      onChangeView?.(next);
    },
    [onChangeView],
  );

  const setAiSubStep = useCallback(
    (next: AiSubStep) => {
      setInternalAiSubStep(next);
      onChangeAiStep?.(next);
    },
    [onChangeAiStep],
  );

  useEffect(() => {
    if (!requestedView) return;
    setWorkspaceView(requestedView.view);
    if (requestedView.view === 'ai_builder') {
      setAiSubStep('prompt');
    }
  }, [requestedView, setWorkspaceView, setAiSubStep]);

  // Filters: Search + Fase + Mapel (cascading) + Tipe Soal + Pin + Sort + Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<EducationPhase | 'ALL'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'ALL'>('ALL');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<PackSortOrder>('recommended');
  const [visibleCount, setVisibleCount] = useState(BANK_SOAL_PAGE_SIZE);
  const [discoveryPrefs, setDiscoveryPrefs] = useState<PackDiscoveryPrefs>(() =>
    loadPackDiscoveryPrefs(),
  );

  useEffect(() => {
    return subscribePackDiscoveryChanges(() => {
      setDiscoveryPrefs(loadPackDiscoveryPrefs());
    });
  }, []);

  // Selected pack for Column 3 Inspector
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);

  // Editor modal, unified import input, drag & drop, & delete guard
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [rowDeleteCandidate, setRowDeleteCandidate] =
    useState<QuestionPackRecord | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [isFileDragging, setIsFileDragging] = useState(false);
  const [pendingAiTextFiles, setPendingAiTextFiles] = useState<{
    files: File[];
    nonce: number;
  } | null>(null);
  const [sharingInfoOpen, setSharingInfoOpen] = useState(false);
  const sdpImportInputRef = useRef<HTMLInputElement | null>(null);
  const sharingInfoRef = useRef<HTMLDivElement | null>(null);
  const dragDepthRef = useRef(0);
  const importNonceRef = useRef(0);

  useEffect(() => {
    if (!actionNotice) return;
    const timer = window.setTimeout(() => {
      setActionNotice(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [actionNotice]);

  useEffect(() => {
    if (!sharingInfoOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        sharingInfoRef.current &&
        !sharingInfoRef.current.contains(event.target as Node)
      ) {
        setSharingInfoOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSharingInfoOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [sharingInfoOpen]);

  // Cascading Mapel dropdown: narrows automatically when teacher picks a Phase
  const uniqueSubjects = useMemo(
    () => extractCascadingSubjects(packs, phaseFilter),
    [packs, phaseFilter],
  );

  useEffect(() => {
    if (subjectFilter !== 'ALL' && !uniqueSubjects.includes(subjectFilter)) {
      setSubjectFilter('ALL');
    }
  }, [subjectFilter, uniqueSubjects]);

  // Reset pagination whenever filters or sort order change
  useEffect(() => {
    setVisibleCount(BANK_SOAL_PAGE_SIZE);
  }, [searchQuery, phaseFilter, subjectFilter, typeFilter, pinnedOnly, sortBy]);

  const pinnedIdSet = useMemo(
    () => new Set(discoveryPrefs.pinnedIds),
    [discoveryPrefs.pinnedIds],
  );

  const pinnedCountInList = useMemo(
    () => packs.filter((p) => pinnedIdSet.has(p.id)).length,
    [packs, pinnedIdSet],
  );

  const filteredPacks = useMemo(
    () =>
      filterAndSortPacks(packs, {
        searchQuery,
        phaseFilter,
        subjectFilter,
        typeFilter,
        pinnedOnly,
        sortBy,
        prefs: discoveryPrefs,
      }),
    [
      packs,
      searchQuery,
      phaseFilter,
      subjectFilter,
      typeFilter,
      pinnedOnly,
      sortBy,
      discoveryPrefs,
    ],
  );

  const paginatedPacks = useMemo(
    () => paginateItems(filteredPacks, BANK_SOAL_PAGE_SIZE, visibleCount),
    [filteredPacks, visibleCount],
  );

  const quickAccessPacks = useMemo(
    () => getQuickAccessPacks(packs, discoveryPrefs, 4),
    [packs, discoveryPrefs],
  );

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    phaseFilter !== 'ALL' ||
    subjectFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    pinnedOnly;

  const handleTogglePin = useCallback((packId: string) => {
    setDiscoveryPrefs(togglePinnedPack(packId));
  }, []);

  const handleLaunchPack = useCallback(
    (packId: string) => {
      setDiscoveryPrefs(recordPackUsed(packId));
      onEnterTeachingMode(packId);
    },
    [onEnterTeachingMode],
  );

  const selectedPack = useMemo(
    () => packs.find((p) => p.id === selectedPackId) ?? null,
    [packs, selectedPackId],
  );

  const handleDuplicate = useCallback(
    async (pack: QuestionPackRecord) => {
      setActionNotice(null);
      try {
        const cloned = await duplicatePackAsCustom(pack.id);
        await queuePackForCloudSync(cloned);
        await onPacksMutated();
        setSelectedPackId(cloned.id);
        setActionNotice({
          type: 'info',
          text: `Paket "${cloned.title}" berhasil diduplikasi sebagai paket kustom dan masuk antrean sinkronisasi.`,
        });
      } catch (err) {
        setActionNotice({
          type: 'error',
          text:
            err instanceof Error ? err.message : 'Gagal menduplikasi paket.',
        });
      }
    },
    [onPacksMutated],
  );

  const handleDeleteCustom = useCallback(
    async (pack: QuestionPackRecord) => {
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
        if (selectedPackId === pack.id) {
          setSelectedPackId(null);
          onInspect?.(null, false);
        }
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
          text:
            err instanceof Error ? err.message : 'Paket tidak dapat dihapus.',
        });
      }
    },
    [isOnline, onInspect, onPacksMutated, selectedPackId],
  );

  const handleExportSdp = useCallback(async (pack: QuestionPackRecord) => {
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
            : 'Gagal mengekspor paket.',
      });
    } finally {
      setArchiveBusy(false);
    }
  }, []);

  const handleUnifiedImportFiles = useCallback(
    async (pickedFiles: File[]) => {
      if (pickedFiles.length === 0) return;

      const {archiveFiles, textFiles, unsupportedMessage} =
        partitionUnifiedImportFiles(pickedFiles);

      // Nothing supported at all -> show friendly rejection without changing view
      if (archiveFiles.length === 0 && textFiles.length === 0) {
        setActionNotice({
          type: 'error',
          text:
            unsupportedMessage ??
            'Format file tidak didukung. Gunakan file .json, .txt, .md, .sdp, atau .zip.',
        });
        return;
      }

      setActionNotice(null);

      let importedArchiveCount = 0;
      let lastImportedPack: QuestionPackRecord | null = null;
      let singleArchiveMessage: string | null = null;
      const archiveErrors: string[] = [];

      if (archiveFiles.length > 0) {
        setArchiveBusy(true);
        for (const archiveFile of archiveFiles) {
          const res = await importSdpFileToIndexedDb(archiveFile);
          if (res.ok) {
            await queuePackForCloudSync(res.pack);
            importedArchiveCount += 1;
            lastImportedPack = res.pack;
            singleArchiveMessage = res.message;
          } else {
            archiveErrors.push(`${archiveFile.name}: ${res.error}`);
          }
        }
        if (importedArchiveCount > 0) {
          await onPacksMutated();
        }
        setArchiveBusy(false);
      }

      if (textFiles.length > 0) {
        importNonceRef.current += 1;
        setPendingAiTextFiles({
          files: textFiles,
          nonce: importNonceRef.current,
        });
        setWorkspaceView('ai_builder');
        setAiSubStep('import');
        onInspect?.(null, false);

        const parts: string[] = [];
        if (importedArchiveCount > 0) {
          parts.push(
            `${importedArchiveCount} arsip paket (.sdp/.zip) langsung diimpor ke Bank Soal`,
          );
        }
        if (archiveErrors.length > 0) {
          parts.push(archiveErrors.join(' '));
        }
        if (unsupportedMessage) {
          parts.push(unsupportedMessage);
        }
        if (parts.length > 0) {
          const cleanLead = parts
            .map((part) => part.trim().replace(/\.+$/, ''))
            .filter(Boolean)
            .join('. ');
          setActionNotice({
            type:
              archiveErrors.length > 0 && importedArchiveCount === 0
                ? 'error'
                : 'info',
            text: `${cleanLead}. ${textFiles.length} file soal (.json/.txt/.md) dibuka di panel pratinjau di bawah.`,
          });
        }
        return;
      }

      // Archive-only batch/single flow
      if (importedArchiveCount > 0) {
        setWorkspaceView('list');
        if (lastImportedPack) {
          setSelectedPackId(lastImportedPack.id);
        }
      }

      const summaryParts: string[] = [];
      if (importedArchiveCount === 1 && singleArchiveMessage) {
        summaryParts.push(singleArchiveMessage);
      } else if (importedArchiveCount > 1) {
        summaryParts.push(
          `${importedArchiveCount} arsip paket berhasil diimpor ke Bank Soal lokal.`,
        );
      }
      if (archiveErrors.length > 0) {
        summaryParts.push(archiveErrors.join(' '));
      }
      if (unsupportedMessage) {
        summaryParts.push(unsupportedMessage);
      }

      if (summaryParts.length > 0) {
        setActionNotice({
          type: importedArchiveCount === 0 ? 'error' : 'info',
          text: summaryParts.join(' '),
        });
      }
    },
    [onInspect, onPacksMutated, setAiSubStep, setWorkspaceView],
  );

  const handleImportFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const pickedFiles = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (pickedFiles.length === 0) return;
    await handleUnifiedImportFiles(pickedFiles);
  };

  // Prevent browser from opening raw dropped files in a new tab if dropped slightly outside the section
  useEffect(() => {
    const preventWindowFileDrop = (event: DragEvent) => {
      if (!hasDraggedFiles(event.dataTransfer)) return;
      event.preventDefault();
    };
    window.addEventListener('dragover', preventWindowFileDrop);
    window.addEventListener('drop', preventWindowFileDrop);
    return () => {
      window.removeEventListener('dragover', preventWindowFileDrop);
      window.removeEventListener('drop', preventWindowFileDrop);
    };
  }, []);

  const handleOpenNewManual = () => {
    setEditingPackId(null);
    setEditorOpen(true);
  };

  const handleOpenPackEditor = useCallback((packId: string) => {
    setEditingPackId(packId);
    setEditorOpen(true);
  }, []);

  const handleEditorSaved = async (savedPack: QuestionPackRecord) => {
    await queuePackForCloudSync(savedPack);
    await onPacksMutated();
    setSelectedPackId(savedPack.id);
    setActionNotice({
      type: 'info',
      text: `Paket "${savedPack.title}" tersimpan di Bank Soal lokal${isOnline ? ' & masuk antrean sinkron cloud.' : ' (akan tersinkron otomatis saat sinyal kembali).'}`,
    });
  };

  const buildPackInspector = useCallback(
    (pack: QuestionPackRecord): InspectorState => {
      const isBundled = pack.source === 'bundled';
      const isLibraryCached = pack.source === 'library_cached';
      const isReadOnlyPack = isBundled || isLibraryCached;
      const confirmingDelete = confirmDeleteId === pack.id;
      const sourceMeta = getSourceMeta(pack);
      const isPinned = pinnedIdSet.has(pack.id);

      return {
        title: pack.title,
        subtitle: `${pack.level} · Fase ${pack.phase} · ${pack.subject}`,
        content: (
          <div className="space-y-4" data-testid={`pack-inspector-${pack.id}`}>
            {/* Primary Classroom Action + Pin Favorit */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid={`inspector-teach-pack-${pack.id}`}
                onClick={() => handleLaunchPack(pack.id)}
                className="sdp-pressable flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-sm font-extrabold text-white hover:bg-[#163FB0]"
              >
                <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Tampilkan di Layar Kelas</span>
              </button>
              <button
                type="button"
                data-testid={`inspector-pin-pack-${pack.id}`}
                aria-pressed={isPinned}
                aria-label={
                  isPinned
                    ? `Lepas sematan ${pack.title}`
                    : `Sematkan paket ${pack.title}`
                }
                title={isPinned ? 'Lepas sematan favorit' : 'Sematkan ke atas'}
                onClick={() => handleTogglePin(pack.id)}
                className={`sdp-pressable inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
                  isPinned
                    ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                    : 'border-[#DFDCD4] bg-white text-[#5F6A7B] hover:bg-[#F9F8F5]'
                }`}
              >
                <Star
                  className={`h-4 w-4 ${isPinned ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Clean Metadata Grid */}
            <dl className="divide-y divide-[#EFECE6] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-xs">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="font-medium text-[#5F6A7B]">Jumlah Soal</dt>
                <dd className="font-bold text-[#151B26] tabular-nums">
                  {pack.itemCount} butir
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="font-medium text-[#5F6A7B]">Jenjang &amp; Fase</dt>
                <dd className="text-right font-bold text-[#151B26]">
                  {pack.level} · {PHASE_LABELS[pack.phase]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="font-medium text-[#5F6A7B]">Mata Pelajaran</dt>
                <dd className="text-right font-bold text-[#151B26]">
                  {pack.subject}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="font-medium text-[#5F6A7B]">Status Paket</dt>
                <dd className={`text-right font-bold ${sourceMeta.toneClass}`}>
                  {sourceMeta.label}
                </dd>
              </div>
              {(pack.voiceLabel || pack.authorLabel) && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <dt className="font-medium text-[#5F6A7B]">Suara / Penulis</dt>
                  <dd className="flex min-w-0 items-center justify-end gap-1 font-bold text-[#1B4FD8]">
                    <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {pack.voiceLabel || pack.authorLabel}
                    </span>
                  </dd>
                </div>
              )}
            </dl>

            {/* Supported Question Types */}
            <div>
              <p className="text-xs font-bold text-[#3D4756]">
                Tipe Soal Tersedia
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5F6A7B]">
                {pack.supportedTypes
                  .map((t) => QUESTION_TYPE_LABELS[t])
                  .join(' · ')}
              </p>
            </div>

            {/* Pack Management Actions */}
            <div className="space-y-2 border-t border-[#EFECE6] pt-4">
              <p className="text-xs font-bold text-[#3D4756]">Aksi Paket</p>

              <button
                type="button"
                data-testid={`open-pack-editor-${pack.id}`}
                onClick={() => handleOpenPackEditor(pack.id)}
                className="sdp-pressable flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5]"
              >
                {isReadOnlyPack ? (
                  <>
                    <Eye className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
                    <span>Lihat Isi &amp; Pratinjau Soal</span>
                  </>
                ) : (
                  <>
                    <Edit3
                      className="h-4 w-4 text-[#1B4FD8]"
                      aria-hidden="true"
                    />
                    <span>Edit Butir Soal &amp; Audio</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid={`duplicate-pack-${pack.id}`}
                  onClick={() => void handleDuplicate(pack)}
                  className="sdp-pressable inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#1B4FD8] hover:bg-[#EEF3FF]"
                >
                  <CopyPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isLibraryCached ? 'Salin Saya' : 'Duplikasi'}</span>
                </button>

                <button
                  type="button"
                  data-testid={`export-pack-${pack.id}`}
                  disabled={archiveBusy}
                  onClick={() => void handleExportSdp(pack)}
                  className="sdp-pressable inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#0F766E] hover:bg-[#ECFAF8] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Ekspor</span>
                </button>
              </div>

              {!isBundled && !confirmingDelete && (
                <button
                  type="button"
                  data-testid={`delete-pack-${pack.id}`}
                  onClick={() => setConfirmDeleteId(pack.id)}
                  className="sdp-pressable flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isLibraryCached
                      ? 'Hapus Cache Offline'
                      : 'Hapus Paket Kustom'}
                  </span>
                </button>
              )}

              {!isBundled && confirmingDelete && (
                <div className="space-y-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs">
                  <p className="font-bold text-[#991B1B]">
                    {isLibraryCached
                      ? 'Hapus cache offline paket ini dari perangkat?'
                      : 'Yakin hapus paket ini beserta rekaman audionya?'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[38px] flex-1 rounded-lg border border-[#DFDCD4] bg-white px-3 font-bold text-[#334155]"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      data-testid={`confirm-delete-pack-${pack.id}`}
                      onClick={() => void handleDeleteCustom(pack)}
                      className="min-h-[38px] flex-1 rounded-lg bg-[#B91C1C] px-3 font-bold text-white"
                    >
                      Ya, Hapus
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ),
      };
    },
    [
      archiveBusy,
      confirmDeleteId,
      handleDeleteCustom,
      handleDuplicate,
      handleExportSdp,
      handleLaunchPack,
      handleOpenPackEditor,
      handleTogglePin,
      pinnedIdSet,
    ],
  );

  // Sync inspector content whenever selectedPack or confirmDeleteId changes (without force-reopening if user closed)
  useEffect(() => {
    if (!onInspect) return;
    if (workspaceView !== 'list' || !selectedPack) {
      return;
    }
    onInspect(buildPackInspector(selectedPack), false);
  }, [workspaceView, selectedPack, buildPackInspector, onInspect]);

  const handleSelectPackRow = (pack: QuestionPackRecord) => {
    setSelectedPackId(pack.id);
    setConfirmDeleteId(null);
    onInspect?.(buildPackInspector(pack), true);
  };

  return (
    <section
      id="bank-soal-section"
      className="relative scroll-mt-20 space-y-3"
      data-testid="bank-soal-manager"
      onDragEnter={(e) => {
        if (!hasDraggedFiles(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current += 1;
        setIsFileDragging(true);
      }}
      onDragOver={(e) => {
        if (!hasDraggedFiles(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={(e) => {
        if (!hasDraggedFiles(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
          setIsFileDragging(false);
        }
      }}
      onDrop={(e) => {
        if (!hasDraggedFiles(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = 0;
        setIsFileDragging(false);
        const dropped = Array.from(e.dataTransfer.files ?? []);
        void handleUnifiedImportFiles(dropped);
      }}
    >
      {/* Drag & Drop File Overlay (active only when dragging OS files) */}
      {isFileDragging && (
        <div
          data-testid="bank-soal-drop-overlay"
          className="pointer-events-none absolute inset-0 z-40 rounded-2xl border-2 border-dashed border-[#1B4FD8] bg-[#EEF3FF]/90 backdrop-blur-[2px]"
        >
          <div className="sticky top-28 mx-auto mt-10 max-w-md rounded-2xl border border-[#BFDBFE] bg-white px-6 py-6 text-center shadow-lg">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#1B4FD8]">
              <Upload className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-3 text-base font-extrabold text-[#151B26]">
              Lepaskan file di sini (.json, .txt, .md, .sdp, .zip)
            </p>
            <p className="mt-1 text-xs font-medium text-[#475569]">
              Mendukung 1 file, banyak file sekaligus, maupun campuran arsip
              paket dan soal AI.
            </p>
          </div>
        </div>
      )}

      {/* Compact Workspace Toolbar: View Switcher + Direct Pack Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFDCD4] bg-white p-2.5 sm:px-3.5 sm:py-2.5">
        <div
          role="tablist"
          aria-label="Mode ruang kerja Bank Soal"
          className="inline-flex max-w-full flex-nowrap items-center overflow-x-auto rounded-xl bg-[#EFECE6] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceView === 'list'}
            data-testid="tab-bank-soal-list"
            onClick={() => {
              setPendingAiTextFiles(null);
              setWorkspaceView('list');
            }}
            className={`sdp-pressable min-h-[36px] shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
              workspaceView === 'list'
                ? 'bg-white text-[#151B26] shadow-xs'
                : 'text-[#5F6A7B] hover:text-[#151B26]'
            }`}
          >
            Daftar Paket ({packs.length})
          </button>
          {!hideLibraryTab && (
            <button
              type="button"
              role="tab"
              aria-selected={workspaceView === 'library'}
              data-testid="tab-perpustakaan-bersama"
              onClick={() => {
                setPendingAiTextFiles(null);
                setWorkspaceView('library');
                onInspect?.(null, false);
              }}
              className={`sdp-pressable inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                workspaceView === 'library'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Perpustakaan</span>
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={workspaceView === 'ai_builder'}
            data-testid="tab-buat-soal-ai"
            onClick={() => {
              setPendingAiTextFiles(null);
              setWorkspaceView('ai_builder');
              setAiSubStep('prompt');
              onInspect?.(null, false);
            }}
            className={`sdp-pressable inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
              workspaceView === 'ai_builder'
                ? 'bg-white text-[#1B4FD8] shadow-xs'
                : 'text-[#5F6A7B] hover:text-[#151B26]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Buat Soal</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {syncStatusBanner && (
            <div
              data-testid="compact-sync-indicator"
              className="inline-flex items-center gap-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 py-1 text-[11px] font-bold text-[#3D4756]"
              title={
                syncStatusBanner.phase === 'local_mode'
                  ? 'Mode Lokal · Masuk akun guru untuk menyinkronkan ke perangkat lain.'
                  : `${syncStatusBanner.label} — ${syncStatusBanner.detail}`
              }
            >
              {syncStatusBanner.phase === 'waiting_signal' ? (
                <CloudOff
                  className="h-3.5 w-3.5 shrink-0 text-[#B45309]"
                  aria-hidden="true"
                />
              ) : syncStatusBanner.phase === 'syncing' ? (
                <RefreshCw
                  className="h-3.5 w-3.5 shrink-0 animate-spin text-[#1B4FD8]"
                  aria-hidden="true"
                />
              ) : (
                <Cloud
                  className={`h-3.5 w-3.5 shrink-0 ${
                    syncStatusBanner.phase === 'synced'
                      ? 'text-[#0F766E]'
                      : syncStatusBanner.phase === 'error'
                        ? 'text-[#B91C1C]'
                        : 'text-[#5F6A7B]'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span className="hidden sm:inline whitespace-nowrap">
                {syncStatusBanner.label}
              </span>
              {syncStatusBanner.canManualSync && onTriggerManualSync && (
                <button
                  type="button"
                  data-testid="manual-cloud-sync-btn"
                  disabled={syncStatusBanner.phase === 'syncing'}
                  onClick={() => void onTriggerManualSync()}
                  title="Sinkronkan sekarang"
                  aria-label="Sinkronkan sekarang"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#1B4FD8] hover:bg-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      syncStatusBanner.phase === 'syncing' ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          )}

          <div ref={sharingInfoRef} className="relative">
            <button
              type="button"
              data-testid="bank-soal-sharing-info-btn"
              aria-expanded={sharingInfoOpen}
              aria-label="Informasi berbagi materi ke Perpustakaan"
              title="Berbagi Materi: Paket tersimpan dapat dipilih untuk dibagikan di Perpustakaan."
              onClick={() => setSharingInfoOpen((prev) => !prev)}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                sharingInfoOpen
                  ? 'border-[#C7D7FE] bg-[#EEF3FF] text-[#1B4FD8]'
                  : 'border-[#DFDCD4] bg-[#F9F8F5] text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]'
              }`}
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </button>

            {sharingInfoOpen && (
              <div
                role="tooltip"
                data-testid="bank-soal-sharing-popover"
                className="absolute right-0 top-11 z-30 w-64 rounded-xl border border-[#DFDCD4] bg-white p-3 text-xs leading-relaxed text-[#3D4756] shadow-lg"
              >
                <p className="font-extrabold text-[#151B26]">Berbagi Materi</p>
                <p className="mt-1">
                  Paket yang tersimpan di Bank Soal dapat Anda pilih untuk
                  dibagikan ke guru lain melalui menu <strong>Perpustakaan</strong>.
                </p>
              </div>
            )}
          </div>

          <input
            ref={sdpImportInputRef}
            type="file"
            multiple
            accept={BANK_SOAL_UNIFIED_ACCEPT}
            data-testid="import-sdp-file-input"
            onChange={(e) => void handleImportFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            data-testid="import-sdp-pack-btn"
            disabled={archiveBusy}
            onClick={() => sdpImportInputRef.current?.click()}
            className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 py-1.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-60 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            <span>Impor</span>
          </button>

          <button
            type="button"
            data-testid="create-manual-pack-btn"
            onClick={handleOpenNewManual}
            className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1B4FD8] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163FB0] whitespace-nowrap"
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buat Manual</span>
          </button>
        </div>
      </div>

      {/* Floating Auto-Dismiss Toast (4.5s) */}
      {actionNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="bank-soal-action-notice"
          className={`fixed bottom-20 right-4 z-40 flex max-w-[calc(100vw-2rem)] items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold shadow-lg sm:max-w-sm md:bottom-5 ${
            actionNotice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          <span className="min-w-0 flex-1 leading-snug">{actionNotice.text}</span>
          <button
            type="button"
            data-testid="bank-soal-toast-close"
            aria-label="Tutup notifikasi"
            onClick={() => setActionNotice(null)}
            className="shrink-0 rounded-md p-0.5 opacity-75 hover:bg-black/5 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* VIEW 1: Compact High-Density Data Table for Question Packs */}
      {workspaceView === 'list' && (
        <div className="space-y-3">
          {/* Quick-Access Strip (Pinned & Recently Used) — appears when teacher has pins/recent uses */}
          {!hasActiveFilter && quickAccessPacks.length > 0 && (
            <div
              data-testid="bank-soal-quick-access"
              className="rounded-2xl border border-[#DFDCD4] bg-white p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#151B26]">
                  <Star
                    className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]"
                    aria-hidden="true"
                  />
                  <span>Akses Cepat · Disematkan &amp; Terakhir Dipakai</span>
                </p>
                <span className="text-[11px] font-medium text-[#5F6A7B]">
                  1 ketuk langsung siap mengajar
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {quickAccessPacks.map(({item, reason}) => (
                  <div
                    key={item.id}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[#EFECE6] bg-[#F9F8F5] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectPackRow(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-bold text-[#151B26]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[#5F6A7B]">
                        {reason === 'pinned' ? (
                          <Star
                            className="h-3 w-3 shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock
                            className="h-3 w-3 shrink-0 text-[#1B4FD8]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">
                          {reason === 'pinned' ? 'Disematkan' : 'Terakhir dipakai'} ·{' '}
                          {item.subject}
                        </span>
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLaunchPack(item.id)}
                      aria-label={`Tampilkan ${item.title} di layar kelas`}
                      className="sdp-pressable inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#1B4FD8] px-2.5 text-[11px] font-bold text-white hover:bg-[#163FB0]"
                    >
                      <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Main</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
            {/* Inline Filter Toolbar */}
            <div className="flex flex-col gap-2.5 border-b border-[#EFECE6] bg-[#F9F8F5] p-3">
              <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-60">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6A7B]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      data-testid="bank-soal-search-input"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari judul, mapel, fase..."
                      aria-label="Cari paket soal"
                      className="min-h-[38px] w-full rounded-lg border border-[#DFDCD4] bg-white pl-8 pr-3 text-xs font-medium text-[#151B26] focus:border-[#1B4FD8] focus:outline-none"
                    />
                  </div>

                  <div
                    role="group"
                    aria-label="Filter fase paket soal"
                    className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[#DFDCD4] bg-white p-0.5"
                  >
                    {PHASE_FILTERS.map((phase) => {
                      const active = phaseFilter === phase;
                      return (
                        <button
                          key={phase}
                          type="button"
                          onClick={() => setPhaseFilter(phase)}
                          className={`min-h-[32px] rounded-md px-2 text-[11px] font-bold whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#1B4FD8] text-white'
                              : 'text-[#5F6A7B] hover:text-[#151B26]'
                          }`}
                        >
                          {phase === 'ALL' ? 'Semua' : `F.${phase}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="bank-soal-pinned-filter-btn"
                    aria-pressed={pinnedOnly}
                    onClick={() => setPinnedOnly((prev) => !prev)}
                    className={`sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                      pinnedOnly
                        ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                        : 'border-[#DFDCD4] bg-white text-[#3D4756] hover:bg-[#EFECE6]'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${pinnedOnly || pinnedCountInList > 0 ? 'fill-[#F59E0B] text-[#F59E0B]' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Disematkan ({pinnedCountInList})</span>
                  </button>

                  <select
                    aria-label="Filter mata pelajaran"
                    data-testid="bank-soal-subject-select"
                    value={subjectFilter}
                    onChange={(e) => setSubjectFilter(e.target.value)}
                    className="min-h-[38px] max-w-full rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                  >
                    <option value="ALL">
                      {phaseFilter === 'ALL'
                        ? 'Semua Mapel'
                        : `Semua Mapel (F.${phaseFilter})`}
                    </option>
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
                    className="min-h-[38px] max-w-full rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                  >
                    <option value="ALL">Semua Tipe Soal</option>
                    {QUESTION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {QUESTION_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Urutkan paket soal"
                    data-testid="bank-soal-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as PackSortOrder)}
                    className="min-h-[38px] max-w-full rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                  >
                    {(Object.keys(PACK_SORT_LABELS) as PackSortOrder[]).map(
                      (order) => (
                        <option key={order} value={order}>
                          Urut: {PACK_SORT_LABELS[order]}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>
            </div>

            {filteredPacks.length === 0 ? (
              <div className="p-8 text-center">
                <p className="font-display text-base font-extrabold text-[#151B26]">
                  Belum ada paket soal yang cocok dengan filter ini
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs text-[#5F6A7B]">
                  Atur ulang filter di atas atau buat paket soal baru menggunakan
                  panduan Prompt Builder AI.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setPhaseFilter('ALL');
                      setSubjectFilter('ALL');
                      setTypeFilter('ALL');
                      setPinnedOnly(false);
                    }}
                    className="sdp-pressable min-h-[40px] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-4 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                  >
                    Reset Filter
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkspaceView('ai_builder')}
                    className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1B4FD8] px-4 text-xs font-bold text-white hover:bg-[#163FB0]"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buat Soal via AI</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Desktop Compact High-Density Table (md+: >= 768px) */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EFECE6] bg-[#F9F8F5] text-[11px] font-bold text-[#5F6A7B]">
                        <th className="px-3 py-2.5">Judul Paket &amp; Mapel</th>
                        <th className="px-2 py-2.5 whitespace-nowrap">Fase</th>
                        <th className="px-2 py-2.5 text-right whitespace-nowrap">
                          Soal
                        </th>
                        <th className="px-2 py-2.5 whitespace-nowrap">Status</th>
                        <th className="px-3 py-2.5 text-right whitespace-nowrap">
                          Aksi Cepat
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      {paginatedPacks.visibleItems.map((pack) => {
                        const isSelected = selectedPackId === pack.id;
                        const isPinned = pinnedIdSet.has(pack.id);
                        const isCustomPack = pack.source === 'user_custom';
                        const lastUsedAt = discoveryPrefs.recentUses[pack.id];
                        const sourceMeta = getSourceMeta(pack);
                        return (
                          <tr
                            key={pack.id}
                            data-testid={`pack-card-${pack.id}`}
                            onClick={() => handleSelectPackRow(pack)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#EEF3FF]/75'
                                : 'hover:bg-[#F9F8F5]'
                            }`}
                          >
                            <td className="max-w-[165px] px-3 py-2 lg:max-w-[230px] xl:max-w-[320px]">
                              <div className="flex min-w-0 items-center gap-1.5">
                                {isPinned && (
                                  <Star
                                    className="h-3.5 w-3.5 shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                                    aria-label="Disematkan"
                                  />
                                )}
                                <p className="min-w-0 truncate font-bold text-[#151B26]">
                                  {pack.title}
                                </p>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-[#5F6A7B]">
                                {pack.subject}
                                {pack.voiceLabel ? ` · ${pack.voiceLabel}` : ''}
                                {lastUsedAt ? ' · Pernah dipakai' : ''}
                              </p>
                            </td>
                            <td className="px-2 py-2 font-semibold text-[#3D4756] whitespace-nowrap">
                              {pack.level} · {pack.phase}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-data font-bold text-[#151B26] tabular-nums whitespace-nowrap">
                              {pack.itemCount}
                            </td>
                            <td className="max-w-[130px] truncate px-2 py-2 whitespace-nowrap">
                              <span
                                className={`font-semibold ${sourceMeta.toneClass}`}
                              >
                                {sourceMeta.label}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <div className="inline-flex shrink-0 items-center justify-end gap-1">
                                <TooltipActionIconButton
                                  dataTestId={`toggle-pin-pack-${pack.id}`}
                                  tooltip={
                                    isPinned
                                      ? 'Lepas Sematan'
                                      : 'Sematkan'
                                  }
                                  ariaPressed={isPinned}
                                  ariaLabel={
                                    isPinned
                                      ? `Lepas sematan ${pack.title}`
                                      : `Sematkan ${pack.title}`
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTogglePin(pack.id);
                                  }}
                                  className={`inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border transition-colors ${
                                    isPinned
                                      ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                                      : 'border-[#DFDCD4] bg-white text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]'
                                  }`}
                                >
                                  <Star
                                    className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`}
                                    aria-hidden="true"
                                  />
                                </TooltipActionIconButton>

                                <TooltipActionIconButton
                                  dataTestId={`row-teach-pack-${pack.id}`}
                                  tooltip="Tampilkan"
                                  ariaLabel={`Tampilkan ${pack.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleLaunchPack(pack.id);
                                  }}
                                  className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] text-[#1B4FD8] transition-colors hover:bg-[#1B4FD8] hover:text-white"
                                >
                                  <MonitorPlay
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </TooltipActionIconButton>

                                <TooltipActionIconButton
                                  dataTestId={`row-edit-pack-${pack.id}`}
                                  tooltip={
                                    isCustomPack
                                      ? 'Edit'
                                      : 'Salin dulu untuk mengedit'
                                  }
                                  ariaLabel={
                                    isCustomPack
                                      ? `Edit ${pack.title}`
                                      : `Salin dulu untuk mengedit ${pack.title}`
                                  }
                                  isDisabledAction={!isCustomPack}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!isCustomPack) return;
                                    handleOpenPackEditor(pack.id);
                                  }}
                                  className={`inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border transition-colors ${
                                    isCustomPack
                                      ? 'border-[#DFDCD4] bg-white text-[#334155] hover:bg-[#EFECE6] hover:text-[#151B26]'
                                      : 'cursor-not-allowed border-[#EFECE6] bg-[#F8FAFC] text-[#94A3B8] opacity-65'
                                  }`}
                                >
                                  <Edit3
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </TooltipActionIconButton>

                                <TooltipActionIconButton
                                  dataTestId={`row-duplicate-pack-${pack.id}`}
                                  tooltip="Salin"
                                  ariaLabel={`Salin ${pack.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDuplicate(pack);
                                  }}
                                  className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-[#DFDCD4] bg-white text-[#1B4FD8] transition-colors hover:bg-[#EEF3FF]"
                                >
                                  <CopyPlus
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </TooltipActionIconButton>

                                <TooltipActionIconButton
                                  dataTestId={`row-export-pack-${pack.id}`}
                                  tooltip="Ekspor"
                                  ariaLabel={`Ekspor ${pack.title}`}
                                  isDisabledAction={archiveBusy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (archiveBusy) return;
                                    void handleExportSdp(pack);
                                  }}
                                  className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-[#DFDCD4] bg-white text-[#0F766E] transition-colors hover:bg-[#ECFAF8] disabled:opacity-60"
                                >
                                  <Download
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </TooltipActionIconButton>

                                {isCustomPack && (
                                  <TooltipActionIconButton
                                    dataTestId={`row-delete-pack-${pack.id}`}
                                    tooltip="Hapus"
                                    ariaLabel={`Hapus ${pack.title}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setRowDeleteCandidate(pack);
                                    }}
                                    className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                                  >
                                    <Trash2
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </TooltipActionIconButton>
                                )}

                                <TooltipActionIconButton
                                  dataTestId={`row-detail-pack-${pack.id}`}
                                  tooltip="Detail"
                                  ariaLabel={`Detail paket ${pack.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectPackRow(pack);
                                  }}
                                  className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-[#DFDCD4] bg-white text-[#5F6A7B] transition-colors hover:bg-[#EFECE6] hover:text-[#151B26]"
                                >
                                  <ChevronRight
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </TooltipActionIconButton>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact List Rows (< md, tap opens Bottom Sheet / Right Inspector) */}
                <div className="divide-y divide-[#EFECE6] md:hidden">
                  {paginatedPacks.visibleItems.map((pack) => {
                    const isSelected = selectedPackId === pack.id;
                    const isPinned = pinnedIdSet.has(pack.id);
                    const sourceMeta = getSourceMeta(pack);
                    return (
                      <div
                        key={pack.id}
                        className={`flex items-center gap-2 px-3 py-2.5 transition-colors ${
                          isSelected ? 'bg-[#EEF3FF]/75' : 'hover:bg-[#F9F8F5]'
                        }`}
                      >
                        <button
                          type="button"
                          data-testid={`toggle-pin-pack-mobile-${pack.id}`}
                          aria-pressed={isPinned}
                          aria-label={
                            isPinned
                              ? `Lepas sematan ${pack.title}`
                              : `Sematkan ${pack.title}`
                          }
                          onClick={() => handleTogglePin(pack.id)}
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                            isPinned
                              ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                              : 'border-[#DFDCD4] bg-white text-[#5F6A7B]'
                          }`}
                        >
                          <Star
                            className={`h-4 w-4 ${isPinned ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          data-testid={`pack-card-mobile-${pack.id}`}
                          onClick={() => handleSelectPackRow(pack)}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#151B26]">
                              {pack.title}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[#5F6A7B] tabular-nums">
                              {pack.level} · Fase {pack.phase} · {pack.subject}{' '}
                              · {pack.itemCount} soal
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] font-semibold ${sourceMeta.toneClass}`}
                            >
                              {sourceMeta.label}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          data-testid={`mobile-teach-pack-${pack.id}`}
                          aria-label={`Tampilkan ${pack.title}`}
                          onClick={() => handleLaunchPack(pack.id)}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white"
                        >
                          <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Detail ${pack.title}`}
                          onClick={() => handleSelectPackRow(pack)}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DFDCD4] bg-white text-[#5F6A7B] hover:bg-[#EFECE6]"
                        >
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination Load-More Bar (appears cleanly when > 15 packs) */}
                {paginatedPacks.hasMore && (
                  <div className="flex justify-center border-t border-[#EFECE6] bg-white px-4 py-3">
                    <button
                      type="button"
                      data-testid="bank-soal-load-more-btn"
                      onClick={() =>
                        setVisibleCount(paginatedPacks.nextVisibleCount)
                      }
                      className="sdp-pressable inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-4 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                    >
                      Muat Lebih Banyak (+
                      {Math.min(
                        BANK_SOAL_PAGE_SIZE,
                        paginatedPacks.remainingCount,
                      )}{' '}
                      · tersisa {paginatedPacks.remainingCount})
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE6] bg-[#F9F8F5] px-4 py-2 text-[11px] font-medium text-[#5F6A7B]">
                  <span className="tabular-nums">
                    Menampilkan {paginatedPacks.visibleCount} dari{' '}
                    {filteredPacks.length} paket
                    {filteredPacks.length !== packs.length
                      ? ` (total ${packs.length})`
                      : ''}
                  </span>
                  <span>Klik baris untuk detail · Bintang untuk menyematkan</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: Perpustakaan Bersama */}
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

      {/* VIEW 3: Buat Soal (Focus on 7 Dropdowns + Live Prompt, Collapsible Paste/Import Box) */}
      {workspaceView === 'ai_builder' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DFDCD4] bg-white px-4 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#151B26]">
                {aiSubStep === 'import' || pendingAiTextFiles
                  ? 'Pratinjau & Simpan Paket Soal AI'
                  : 'Susun Prompt & Salin ke AI Pilihan Anda'}
              </p>
              <p className="text-[11px] text-[#5F6A7B]">
                {aiSubStep === 'import' || pendingAiTextFiles
                  ? 'Periksa soal secara visual sebelum disimpan ke Bank Soal.'
                  : 'Isian form tersimpan otomatis jika halaman dimuat ulang.'}
              </p>
            </div>

            <button
              type="button"
              data-testid="toggle-paste-ai-panel-btn"
              onClick={() => {
                if (aiSubStep === 'import' || pendingAiTextFiles) {
                  setPendingAiTextFiles(null);
                  setAiSubStep('prompt');
                } else {
                  setAiSubStep('import');
                }
              }}
              className={`sdp-pressable inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold whitespace-nowrap ${
                aiSubStep === 'import' || pendingAiTextFiles
                  ? 'border-[#DFDCD4] bg-[#F9F8F5] text-[#151B26] hover:bg-[#EFECE6]'
                  : 'border-[#C7D7FE] bg-[#EEF3FF] text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white'
              }`}
            >
              {aiSubStep === 'import' || pendingAiTextFiles ? (
                <span>← Kembali ke Susun Prompt</span>
              ) : (
                <span>Tempel Teks Hasil AI</span>
              )}
            </button>
          </div>

          {aiSubStep === 'import' || pendingAiTextFiles ? (
            <JsonImportSanitizerPanel
              isOnline={isOnline}
              existingUserCustomTitles={packs
                .filter((pack) => pack.source === 'user_custom')
                .map((pack) => pack.title)}
              incomingTextFiles={pendingAiTextFiles}
              onDropFilesToDispatcher={(files) => {
                void handleUnifiedImportFiles(files);
              }}
              onEnterTeachingMode={(packId) => {
                handleLaunchPack(packId);
              }}
              onBackToPackList={() => {
                setPendingAiTextFiles(null);
                setAiSubStep('prompt');
                setWorkspaceView('list');
              }}
              onPackSaved={async (savedPack) => {
                await queuePackForCloudSync(savedPack);
                await onPacksMutated();
                setSelectedPackId(savedPack.id);
                setActionNotice({
                  type: 'info',
                  text: `Paket "${savedPack.title}" (${savedPack.itemCount} soal) tersimpan & masuk antrean sinkronisasi.`,
                });
              }}
              onBatchPacksSaved={async (savedPacks) => {
                for (const pack of savedPacks) {
                  await queuePackForCloudSync(pack);
                }
                await onPacksMutated();
                const totalItems = savedPacks.reduce(
                  (sum, pack) => sum + pack.itemCount,
                  0,
                );
                setActionNotice({
                  type: 'info',
                  text: `${savedPacks.length} paket AI (${totalItems} soal) tersimpan lokal & masuk antrean sinkronisasi cloud otomatis.`,
                });
              }}
            />
          ) : (
            <PromptBuilderPanel
              onProceedToImport={() => {
                setAiSubStep('import');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              customBlockBTemplate={customBlockBTemplate}
              isOnline={isOnline}
            />
          )}
        </div>
      )}

      {/* Row Delete Confirmation Modal (khusus user_custom) */}
      {rowDeleteCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="row-delete-dialog-title"
          data-testid="row-delete-confirm-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[1px]"
          onClick={() => setRowDeleteCandidate(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#FECACA] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="row-delete-dialog-title"
              className="text-base font-extrabold text-[#991B1B]"
            >
              Hapus Paket Kustom?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Yakin ingin menghapus paket{' '}
              <strong className="text-[#151B26]">
                &ldquo;{rowDeleteCandidate.title}&rdquo;
              </strong>{' '}
              beserta seluruh rekaman audio lokal terkait? Perubahan ini juga
              akan disinkronkan ke cloud.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                data-testid="row-delete-cancel-btn"
                onClick={() => setRowDeleteCandidate(null)}
                className="min-h-[40px] rounded-xl border border-[#DFDCD4] bg-white px-4 text-xs font-bold text-[#334155] hover:bg-[#F9F8F5]"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="row-delete-confirm-btn"
                onClick={() => {
                  const target = rowDeleteCandidate;
                  setRowDeleteCandidate(null);
                  void handleDeleteCustom(target);
                }}
                className="min-h-[40px] rounded-xl bg-[#B91C1C] px-4 text-xs font-bold text-white hover:bg-[#991B1B]"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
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
