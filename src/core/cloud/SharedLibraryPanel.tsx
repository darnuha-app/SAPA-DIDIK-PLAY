import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  CheckCircle2,
  ChevronRight,
  CloudDownload,
  CopyPlus,
  Mic,
  MonitorPlay,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  WifiOff,
} from 'lucide-react';
import type {InspectorState} from '../../shell/InspectorPanel';
import {
  PHASE_LABELS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type QuestionPackRecord,
  type QuestionType,
} from '../storage/schema';
import {
  LIBRARY_PAGE_SIZE,
  PACK_SORT_LABELS,
  extractCascadingSubjects,
  filterAndSortPacks,
  loadPackDiscoveryPrefs,
  paginateItems,
  recordPackUsed,
  subscribePackDiscoveryChanges,
  togglePinnedPack,
  type PackDiscoveryPrefs,
  type PackSortOrder,
} from '../questions/packDiscovery';
import {
  copySharedLibraryEntryToMyBankSoal,
  downloadSharedLibraryPackForOffline,
  fetchSharedLibraryCatalog,
  type SharedLibraryCatalogEntry,
} from './sharedLibraryService';

interface SharedLibraryPanelProps {
  isOnline: boolean;
  localPacks: QuestionPackRecord[];
  teacherAuthorLabel?: string;
  onPacksMutated: () => Promise<void>;
  onCopiedToBankSoal: (copiedPack: QuestionPackRecord) => void;
  onEnterTeachingMode: (packId: string) => void;
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
}

interface DisplayedLibraryEntry {
  id: string;
  title: string;
  level: QuestionPackRecord['level'];
  phase: EducationPhase;
  kelas: string;
  subject: string;
  visibility: 'official' | 'community_curated';
  authorLabel: string;
  voiceLabel: string;
  supportedTypes: QuestionType[];
  itemCount: number;
  isDownloaded: boolean;
  catalogEntry?: SharedLibraryCatalogEntry;
}

const PHASE_FILTERS: Array<EducationPhase | 'ALL'> = [
  'ALL',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
];

export const SharedLibraryPanel: React.FC<SharedLibraryPanelProps> = ({
  isOnline,
  localPacks,
  teacherAuthorLabel,
  onPacksMutated,
  onCopiedToBankSoal,
  onEnterTeachingMode,
  onInspect,
}) => {
  const [catalog, setCatalog] = useState<SharedLibraryCatalogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<EducationPhase | 'ALL'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'ALL'>('ALL');
  const [downloadedOnly, setDownloadedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<PackSortOrder>('recommended');
  const [visibleCount, setVisibleCount] = useState(LIBRARY_PAGE_SIZE);
  const [discoveryPrefs, setDiscoveryPrefs] = useState<PackDiscoveryPrefs>(() =>
    loadPackDiscoveryPrefs(),
  );
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    return subscribePackDiscoveryChanges(() => {
      setDiscoveryPrefs(loadPackDiscoveryPrefs());
    });
  }, []);

  const cachedLibraryMap = useMemo(() => {
    const map = new Map<string, QuestionPackRecord>();
    for (const pack of localPacks) {
      if (pack.source === 'library_cached') {
        map.set(pack.id, pack);
      }
    }
    return map;
  }, [localPacks]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    const res = await fetchSharedLibraryCatalog({isOnline});
    setCatalog(res.entries);
    setOfflineNotice(res.offlineNotice);
    setLoading(false);
  }, [isOnline]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Merge offline cached packs with online catalog so downloaded packs remain visible offline
  const displayedEntries = useMemo<DisplayedLibraryEntry[]>(() => {
    const byId = new Map<string, DisplayedLibraryEntry>();

    for (const cached of cachedLibraryMap.values()) {
      byId.set(cached.id, {
        id: cached.id,
        title: cached.title,
        level: cached.level,
        phase: cached.phase,
        kelas: cached.kelas ?? '',
        subject: cached.subject,
        visibility:
          cached.visibility === 'official' ? 'official' : 'community_curated',
        authorLabel: cached.authorLabel || 'Tim SapaDidik',
        voiceLabel: cached.voiceLabel || 'Suara Bawaan',
        supportedTypes: cached.supportedTypes,
        itemCount: cached.itemCount,
        isDownloaded: true,
      });
    }

    if (isOnline) {
      for (const entry of catalog) {
        byId.set(entry.id, {
          id: entry.id,
          title: entry.title,
          level: entry.level,
          phase: entry.phase,
          kelas: entry.kelas,
          subject: entry.subject,
          visibility: entry.visibility,
          authorLabel: entry.authorLabel,
          voiceLabel: entry.voiceLabel,
          supportedTypes: entry.supportedTypes,
          itemCount: entry.itemCount,
          isDownloaded: cachedLibraryMap.has(entry.id),
          catalogEntry: entry,
        });
      }
    }

    return Array.from(byId.values());
  }, [cachedLibraryMap, catalog, isOnline]);

  // Cascading Mapel dropdown narrowed by active Phase
  const uniqueSubjects = useMemo(
    () => extractCascadingSubjects(displayedEntries, phaseFilter),
    [displayedEntries, phaseFilter],
  );

  useEffect(() => {
    if (subjectFilter !== 'ALL' && !uniqueSubjects.includes(subjectFilter)) {
      setSubjectFilter('ALL');
    }
  }, [subjectFilter, uniqueSubjects]);

  useEffect(() => {
    setVisibleCount(LIBRARY_PAGE_SIZE);
  }, [
    searchQuery,
    phaseFilter,
    subjectFilter,
    typeFilter,
    downloadedOnly,
    sortBy,
  ]);

  const pinnedIdSet = useMemo(
    () => new Set(discoveryPrefs.pinnedIds),
    [discoveryPrefs.pinnedIds],
  );

  const downloadedCount = useMemo(
    () => displayedEntries.filter((e) => e.isDownloaded).length,
    [displayedEntries],
  );

  const filteredEntries = useMemo(
    () =>
      filterAndSortPacks(displayedEntries, {
        searchQuery,
        phaseFilter,
        subjectFilter,
        typeFilter,
        downloadedOnly,
        sortBy,
        prefs: discoveryPrefs,
      }),
    [
      displayedEntries,
      searchQuery,
      phaseFilter,
      subjectFilter,
      typeFilter,
      downloadedOnly,
      sortBy,
      discoveryPrefs,
    ],
  );

  const paginatedEntries = useMemo(
    () => paginateItems(filteredEntries, LIBRARY_PAGE_SIZE, visibleCount),
    [filteredEntries, visibleCount],
  );

  const handleTogglePin = useCallback((packId: string) => {
    setDiscoveryPrefs(togglePinnedPack(packId));
  }, []);

  const handleLaunchDownloaded = useCallback((packId: string) => {
    setDiscoveryPrefs(recordPackUsed(packId));
    onEnterTeachingRef.current(packId);
  }, []);

  const selectedEntry = useMemo(
    () => displayedEntries.find((e) => e.id === selectedId) ?? null,
    [displayedEntries, selectedId],
  );

  const onPacksMutatedRef = useRef(onPacksMutated);
  onPacksMutatedRef.current = onPacksMutated;
  const onCopiedRef = useRef(onCopiedToBankSoal);
  onCopiedRef.current = onCopiedToBankSoal;
  const onEnterTeachingRef = useRef(onEnterTeachingMode);
  onEnterTeachingRef.current = onEnterTeachingMode;
  const onInspectRef = useRef(onInspect);
  onInspectRef.current = onInspect;

  const handleDownloadOffline = useCallback(
    async (entry: SharedLibraryCatalogEntry) => {
      setBusyPackId(entry.id);
      setFeedback(null);
      try {
        const res = await downloadSharedLibraryPackForOffline(entry);
        await onPacksMutatedRef.current();
        setFeedback({
          type: 'info',
          text: `"${res.pack.title}" berhasil diunduh dan siap dipakai tanpa internet.`,
        });
      } catch (err) {
        setFeedback({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Gagal mengunduh paket soal.',
        });
      } finally {
        setBusyPackId(null);
      }
    },
    [],
  );

  const handleCopyToMyBank = useCallback(
    async (packId: string, catalogEntry?: SharedLibraryCatalogEntry) => {
      setBusyPackId(packId);
      setFeedback(null);
      try {
        const copied = await copySharedLibraryEntryToMyBankSoal({
          entry: catalogEntry,
          cachedPackId: cachedLibraryMap.has(packId) ? packId : undefined,
          teacherAuthorLabel,
        });
        await onPacksMutatedRef.current();
        onCopiedRef.current(copied);
      } catch (err) {
        setFeedback({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Gagal menyalin paket ke Bank Soal.',
        });
      } finally {
        setBusyPackId(null);
      }
    },
    [cachedLibraryMap, teacherAuthorLabel],
  );

  const buildEntryInspector = useCallback(
    (entry: DisplayedLibraryEntry): InspectorState => {
      const isOfficial = entry.visibility === 'official';
      const busy = busyPackId === entry.id;

      return {
        title: entry.title,
        subtitle: `${entry.level} · Fase ${entry.phase} · ${entry.subject}`,
        content: (
          <div className="space-y-4" data-testid={`library-inspector-${entry.id}`}>
            {/* Primary Action */}
            {entry.isDownloaded ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid={`library-open-ifp-${entry.id}`}
                  onClick={() => handleLaunchDownloaded(entry.id)}
                  className="sdp-pressable flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-extrabold text-white hover:bg-[#115E59]"
                >
                  <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Tampilkan di Layar Kelas</span>
                </button>
                <button
                  type="button"
                  aria-pressed={pinnedIdSet.has(entry.id)}
                  aria-label={
                    pinnedIdSet.has(entry.id)
                      ? `Lepas sematan ${entry.title}`
                      : `Sematkan ${entry.title}`
                  }
                  onClick={() => handleTogglePin(entry.id)}
                  className={`sdp-pressable inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border ${
                    pinnedIdSet.has(entry.id)
                      ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                      : 'border-[#DFDCD4] bg-white text-[#5F6A7B] hover:bg-[#F9F8F5]'
                  }`}
                >
                  <Star
                    className={`h-4 w-4 ${pinnedIdSet.has(entry.id) ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid={`library-download-${entry.id}`}
                disabled={busy || !isOnline || !entry.catalogEntry}
                onClick={() =>
                  entry.catalogEntry &&
                  void handleDownloadOffline(entry.catalogEntry)
                }
                className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-sm font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-60"
              >
                <CloudDownload
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {busy ? 'Mengunduh...' : 'Unduh untuk Tanpa Internet'}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid={`library-copy-${entry.id}`}
              disabled={busy}
              onClick={() =>
                void handleCopyToMyBank(entry.id, entry.catalogEntry)
              }
              className="sdp-pressable flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] disabled:opacity-60"
            >
              <CopyPlus
                className="h-4 w-4 shrink-0 text-[#1B4FD8]"
                aria-hidden="true"
              />
              <span>Salin ke Bank Soal</span>
            </button>

            {/* Clean Metadata Grid */}
            <dl className="divide-y divide-[#EFECE6] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-xs">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Sumber</dt>
                <dd
                  className={`inline-flex items-center gap-1 font-bold ${
                    isOfficial ? 'text-[#1B4FD8]' : 'text-[#0F766E]'
                  }`}
                >
                  {isOfficial ? (
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isOfficial ? 'Resmi' : 'Kurasi Guru'}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Jumlah Soal</dt>
                <dd className="font-bold text-[#151B26] tabular-nums">
                  {entry.itemCount} butir
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Jenjang &amp; Fase</dt>
                <dd className="text-right font-bold text-[#151B26]">
                  {entry.level} · {PHASE_LABELS[entry.phase]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Penyusun</dt>
                <dd className="text-right font-bold text-[#151B26]">
                  {entry.authorLabel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Pengisi Suara</dt>
                <dd className="flex min-w-0 items-center justify-end gap-1 font-bold text-[#1B4FD8]">
                  <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{entry.voiceLabel}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Status Perangkat</dt>
                <dd
                  className={`font-bold ${
                    entry.isDownloaded ? 'text-[#0F766E]' : 'text-[#5F6A7B]'
                  }`}
                >
                  {entry.isDownloaded ? 'Tersimpan Offline' : 'Belum Diunduh'}
                </dd>
              </div>
            </dl>

            <div>
              <p className="text-xs font-bold text-[#3D4756]">Tipe Soal</p>
              <p className="mt-1 text-xs leading-relaxed text-[#5F6A7B]">
                {entry.supportedTypes
                  .map((t) => QUESTION_TYPE_LABELS[t])
                  .join(' · ')}
              </p>
            </div>
          </div>
        ),
      };
    },
    [
      busyPackId,
      handleCopyToMyBank,
      handleDownloadOffline,
      handleLaunchDownloaded,
      handleTogglePin,
      isOnline,
      pinnedIdSet,
    ],
  );

  // Sync inspector content ONLY when selectedEntry, busyPackId, or isOnline changes
  useEffect(() => {
    if (!onInspectRef.current || !selectedEntry) return;
    onInspectRef.current(buildEntryInspector(selectedEntry), false);
  }, [selectedEntry, buildEntryInspector]);

  const handleSelectRow = (entry: DisplayedLibraryEntry) => {
    setSelectedId(entry.id);
    onInspectRef.current?.(buildEntryInspector(entry), true);
  };

  return (
    <div className="space-y-4" data-testid="shared-library-panel">
      {/* Offline Banner (only when offline) */}
      {!isOnline && (
        <div
          role="status"
          data-testid="shared-library-offline-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FEF7E6] px-4 py-3 text-xs font-semibold text-[#92400E]"
        >
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              {offlineNotice ??
                'Menampilkan paket yang sudah diunduh ke perangkat ini.'}
            </p>
          </div>
          <span className="font-bold tabular-nums">
            {cachedLibraryMap.size} paket tersimpan
          </span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          data-testid="shared-library-feedback"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-bold ${
            feedback.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="shrink-0 underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Compact Data Table Container */}
      <section className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
        {/* Inline Filter Toolbar */}
        <div className="flex flex-col gap-2.5 border-b border-[#EFECE6] bg-[#F9F8F5] p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6A7B]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, mapel, pengisi suara..."
                aria-label="Cari paket Perpustakaan"
                className="min-h-[38px] w-full rounded-lg border border-[#DFDCD4] bg-white pl-8 pr-3 text-xs font-medium text-[#151B26] focus:border-[#1B4FD8] focus:outline-none"
              />
            </div>

            <div
              role="group"
              aria-label="Filter fase Perpustakaan"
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
              data-testid="library-downloaded-filter-btn"
              aria-pressed={downloadedOnly}
              onClick={() => setDownloadedOnly((prev) => !prev)}
              className={`sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                downloadedOnly
                  ? 'border-[#0F766E] bg-[#ECFAF8] text-[#0F766E]'
                  : 'border-[#DFDCD4] bg-white text-[#3D4756] hover:bg-[#EFECE6]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sudah Diunduh ({downloadedCount})</span>
            </button>

            <select
              aria-label="Filter mapel Perpustakaan"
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
              aria-label="Filter tipe soal Perpustakaan"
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
              aria-label="Urutkan katalog Perpustakaan"
              data-testid="library-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as PackSortOrder)}
              className="min-h-[38px] max-w-full rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
            >
              <option value="recommended">Urut: {PACK_SORT_LABELS.recommended}</option>
              <option value="title_asc">Urut: {PACK_SORT_LABELS.title_asc}</option>
              <option value="items_desc">Urut: {PACK_SORT_LABELS.items_desc}</option>
              <option value="recent">Urut: {PACK_SORT_LABELS.recent}</option>
            </select>

            {isOnline && (
              <button
                type="button"
                onClick={() => void loadCatalog()}
                disabled={loading}
                aria-label="Segarkan katalog Perpustakaan"
                className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Segarkan</span>
              </button>
            )}
          </div>
        </div>

        {/* Table Body */}
        {loading ? (
          <div className="p-8 text-center text-xs font-semibold text-[#5F6A7B]">
            Memuat katalog Perpustakaan...
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-display text-sm font-extrabold text-[#151B26]">
              {!isOnline
                ? 'Belum ada paket Perpustakaan yang diunduh'
                : 'Tidak ada paket yang cocok dengan filter'}
            </p>
            {isOnline && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPhaseFilter('ALL');
                  setSubjectFilter('ALL');
                  setTypeFilter('ALL');
                  setDownloadedOnly(false);
                }}
                className="mt-3 min-h-[38px] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-4 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop High-Density Table (sm+) */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EFECE6] bg-[#F9F8F5] text-[11px] font-bold text-[#5F6A7B]">
                    <th className="px-3.5 py-2.5">Judul Paket &amp; Suara</th>
                    <th className="px-2.5 py-2.5 whitespace-nowrap">Fase</th>
                    <th className="px-2.5 py-2.5 text-right whitespace-nowrap">
                      Soal
                    </th>
                    <th className="px-2.5 py-2.5 whitespace-nowrap">Sumber</th>
                    <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {paginatedEntries.visibleItems.map((entry) => {
                    const isOfficial = entry.visibility === 'official';
                    const isSelected = selectedId === entry.id;
                    const busy = busyPackId === entry.id;

                    return (
                      <tr
                        key={entry.id}
                        data-testid={`library-card-${entry.id}`}
                        onClick={() => handleSelectRow(entry)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#EEF3FF]/75'
                            : 'hover:bg-[#F9F8F5]'
                        }`}
                      >
                        <td className="max-w-[190px] px-3.5 py-2.5 xl:max-w-[270px]">
                          <p className="truncate font-bold text-[#151B26]">
                            {entry.title}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[#5F6A7B]">
                            <span className="shrink-0">{entry.subject}</span>
                            <span className="shrink-0">·</span>
                            <Mic
                              className="h-3 w-3 shrink-0 text-[#1B4FD8]"
                              aria-hidden="true"
                            />
                            <span className="truncate text-[#1B4FD8]">
                              {entry.voiceLabel}
                            </span>
                          </p>
                        </td>
                        <td className="px-2.5 py-2.5 font-semibold text-[#3D4756] whitespace-nowrap">
                          {entry.level} · {entry.phase}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono-data font-bold text-[#151B26] tabular-nums whitespace-nowrap">
                          {entry.itemCount}
                        </td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              isOfficial ? 'text-[#1B4FD8]' : 'text-[#0F766E]'
                            }`}
                          >
                            {isOfficial ? 'Resmi' : 'Kurasi'}
                          </span>
                          {entry.isDownloaded && (
                            <span className="ml-1 inline-flex items-center text-[#0F766E]">
                              <CheckCircle2
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            {entry.isDownloaded ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLaunchDownloaded(entry.id);
                                }}
                                className="sdp-pressable inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#99F6E4] bg-[#ECFAF8] px-2 text-[11px] font-bold text-[#0F766E] hover:bg-[#0F766E] hover:text-white"
                              >
                                <MonitorPlay
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Tampil</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={
                                  busy || !isOnline || !entry.catalogEntry
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (entry.catalogEntry) {
                                    void handleDownloadOffline(
                                      entry.catalogEntry,
                                    );
                                  }
                                }}
                                className="sdp-pressable inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-2 text-[11px] font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white disabled:opacity-50"
                              >
                                <CloudDownload
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>{busy ? '...' : 'Unduh'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Detail paket ${entry.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectRow(entry);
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

            {/* Mobile Compact List Rows (< sm, tap opens Slide-up Bottom Sheet Inspector) */}
            <div className="divide-y divide-[#EFECE6] sm:hidden">
              {paginatedEntries.visibleItems.map((entry) => {
                const isOfficial = entry.visibility === 'official';
                const isSelected = selectedId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    data-testid={`library-card-mobile-${entry.id}`}
                    onClick={() => handleSelectRow(entry)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                      isSelected ? 'bg-[#EEF3FF]/75' : 'hover:bg-[#F9F8F5]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#151B26]">
                        {entry.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#5F6A7B] tabular-nums">
                        {entry.level} · Fase {entry.phase} · {entry.subject} ·{' '}
                        {entry.itemCount} soal
                      </p>
                      <p
                        className={`mt-0.5 text-[11px] font-semibold ${
                          isOfficial ? 'text-[#1B4FD8]' : 'text-[#0F766E]'
                        }`}
                      >
                        {isOfficial ? 'Resmi' : 'Kurasi Guru'} ·{' '}
                        {entry.voiceLabel}
                      </p>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[#5F6A7B]"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            {paginatedEntries.hasMore && (
              <div className="flex justify-center border-t border-[#EFECE6] bg-white px-4 py-3">
                <button
                  type="button"
                  data-testid="library-load-more-btn"
                  onClick={() =>
                    setVisibleCount(paginatedEntries.nextVisibleCount)
                  }
                  className="sdp-pressable inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-4 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                >
                  Muat Lebih Banyak (+
                  {Math.min(
                    LIBRARY_PAGE_SIZE,
                    paginatedEntries.remainingCount,
                  )}{' '}
                  · tersisa {paginatedEntries.remainingCount})
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE6] bg-[#F9F8F5] px-4 py-2 text-[11px] font-medium text-[#5F6A7B]">
              <span className="tabular-nums">
                Menampilkan {paginatedEntries.visibleCount} dari{' '}
                {filteredEntries.length} paket
              </span>
              <span>Klik baris untuk detail &amp; unduh</span>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
