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
  hideLibraryTab = false,
  onInspect,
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
            : 'Gagal mengekspor paket ke arsip .sdp.',
      });
    } finally {
      setArchiveBusy(false);
    }
  }, []);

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
    setSelectedPackId(res.pack.id);
    setActionNotice({type: 'info', text: res.message});
  };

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
                  <span>Ekspor .sdp</span>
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
      className="scroll-mt-20 space-y-4"
      data-testid="bank-soal-manager"
    >
      {/* Compact Workspace Toolbar: View Switcher + Direct Pack Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DFDCD4] bg-white p-3 sm:p-3.5">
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
            onClick={() => setWorkspaceView('list')}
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
              setWorkspaceView('ai_builder');
              onInspect?.(null, false);
            }}
            className={`sdp-pressable inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
              workspaceView === 'ai_builder'
                ? 'bg-white text-[#1B4FD8] shadow-xs'
                : 'text-[#5F6A7B] hover:text-[#151B26]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Buat Soal AI</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
            className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 py-1.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-60 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            <span>Impor .sdp</span>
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

      {/* Compact Sync Strip + Curation Notice */}
      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {syncStatusBanner && (
          <div
            data-testid="cloud-sync-status-bar"
            className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs lg:col-span-6 ${
              syncStatusBanner.phase === 'synced'
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                : syncStatusBanner.phase === 'syncing'
                  ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
                  : syncStatusBanner.phase === 'error'
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              {syncStatusBanner.phase === 'waiting_signal' ? (
                <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : syncStatusBanner.phase === 'syncing' ? (
                <RefreshCw
                  className="h-4 w-4 shrink-0 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <p
                  className="truncate font-bold"
                  data-testid="cloud-sync-status-label"
                >
                  {syncStatusBanner.label}
                </p>
                <p className="truncate text-[11px] opacity-90">
                  {syncStatusBanner.phase === 'local_mode'
                    ? 'Masuk akun guru untuk menyimpan cadangan ke perangkat lain.'
                    : syncStatusBanner.detail}
                </p>
              </div>
            </div>
            {syncStatusBanner.canManualSync && onTriggerManualSync && (
              <button
                type="button"
                data-testid="manual-cloud-sync-btn"
                disabled={syncStatusBanner.phase === 'syncing'}
                onClick={() => void onTriggerManualSync()}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-current/25 bg-white/85 px-2.5 text-xs font-bold hover:bg-white disabled:opacity-60"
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
          className={`flex items-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-2.5 text-xs text-[#3D4756] ${
            syncStatusBanner ? 'lg:col-span-6' : 'lg:col-span-12'
          }`}
        >
          <Info className="h-4 w-4 shrink-0 text-[#1B4FD8]" aria-hidden="true" />
          <p className="leading-snug">
            <strong className="font-bold text-[#151B26]">
              Berbagi Materi:
            </strong>{' '}
            Paket tersimpan dapat dipilih untuk dibagikan di{' '}
            <em>Perpustakaan</em>.
          </p>
        </div>
      </div>

      {actionNotice && (
        <div
          role="status"
          data-testid="bank-soal-action-notice"
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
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
                {/* Desktop Compact High-Density Table (sm+) */}
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EFECE6] bg-[#F9F8F5] text-[11px] font-bold text-[#5F6A7B]">
                        <th className="px-4 py-2.5">Judul Paket &amp; Mapel</th>
                        <th className="px-3 py-2.5 whitespace-nowrap">Fase</th>
                        <th className="px-3 py-2.5 text-right whitespace-nowrap">
                          Soal
                        </th>
                        <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
                        <th className="px-4 py-2.5 text-right whitespace-nowrap">
                          Aksi Cepat
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      {paginatedPacks.visibleItems.map((pack) => {
                        const isSelected = selectedPackId === pack.id;
                        const isPinned = pinnedIdSet.has(pack.id);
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
                            <td className="max-w-[220px] px-3.5 py-2.5 xl:max-w-[300px]">
                              <div className="flex items-center gap-1.5">
                                {isPinned && (
                                  <Star
                                    className="h-3.5 w-3.5 shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                                    aria-label="Disematkan"
                                  />
                                )}
                                <p className="truncate font-bold text-[#151B26]">
                                  {pack.title}
                                </p>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-[#5F6A7B]">
                                {pack.subject}
                                {pack.voiceLabel ? ` · ${pack.voiceLabel}` : ''}
                                {lastUsedAt ? ' · Pernah dipakai' : ''}
                              </p>
                            </td>
                            <td className="px-2.5 py-2.5 font-semibold text-[#3D4756] whitespace-nowrap">
                              {pack.level} · {pack.phase}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono-data font-bold text-[#151B26] tabular-nums whitespace-nowrap">
                              {pack.itemCount}
                            </td>
                            <td className="px-2.5 py-2.5 whitespace-nowrap">
                              <span
                                className={`font-semibold ${sourceMeta.toneClass}`}
                              >
                                {sourceMeta.label}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  data-testid={`toggle-pin-pack-${pack.id}`}
                                  aria-pressed={isPinned}
                                  aria-label={
                                    isPinned
                                      ? `Lepas sematan ${pack.title}`
                                      : `Sematkan ${pack.title}`
                                  }
                                  title={
                                    isPinned
                                      ? 'Lepas sematan favorit'
                                      : 'Sematkan ke atas'
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTogglePin(pack.id);
                                  }}
                                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                                    isPinned
                                      ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                                      : 'border-[#DFDCD4] bg-white text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]'
                                  }`}
                                >
                                  <Star
                                    className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`}
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleLaunchPack(pack.id);
                                  }}
                                  className="sdp-pressable inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-2.5 text-[11px] font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white"
                                >
                                  <MonitorPlay
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Tampilkan</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Detail paket ${pack.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectPackRow(pack);
                                  }}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFDCD4] bg-white text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]"
                                >
                                  <ChevronRight
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact List Rows (< sm, tap opens Bottom Sheet Inspector) */}
                <div className="divide-y divide-[#EFECE6] sm:hidden">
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
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-[#5F6A7B]"
                            aria-hidden="true"
                          />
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

      {/* VIEW 3: Buat Soal via AI */}
      {workspaceView === 'ai_builder' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#DFDCD4] bg-white p-2 sm:grid-cols-2">
            <button
              type="button"
              data-testid="ai-step-prompt-btn"
              onClick={() => setAiSubStep('prompt')}
              className={`sdp-pressable flex min-h-[52px] items-center gap-3 rounded-xl px-4 py-2 text-left ${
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
              className={`sdp-pressable flex min-h-[52px] items-center gap-3 rounded-xl px-4 py-2 text-left ${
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
                  Unggah / Tempel Hasil AI
                </span>
                <span
                  className={`block truncate text-[11px] font-medium ${
                    aiSubStep === 'import' ? 'text-white/85' : 'text-[#5F6A7B]'
                  }`}
                >
                  Unggah file (.json/.txt/.md) atau tempel jawaban AI &amp; simpan
                </span>
              </span>
            </button>
          </div>

          {aiSubStep === 'prompt' ? (
            <PromptBuilderPanel
              onProceedToImport={() => setAiSubStep('import')}
              customBlockBTemplate={customBlockBTemplate}
              isOnline={isOnline}
            />
          ) : (
            <JsonImportSanitizerPanel
              isOnline={isOnline}
              existingUserCustomTitles={packs
                .filter((pack) => pack.source === 'user_custom')
                .map((pack) => pack.title)}
              onPackSaved={async (savedPack) => {
                await queuePackForCloudSync(savedPack);
                await onPacksMutated();
                setActionNotice({
                  type: 'info',
                  text: `Paket AI "${savedPack.title}" (${savedPack.itemCount} soal) siap dipakai di Layar Mengajar IFP & masuk antrean sinkronisasi.`,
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
