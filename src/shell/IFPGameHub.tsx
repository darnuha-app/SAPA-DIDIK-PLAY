import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  BookMarked,
  Check,
  CheckCircle2,
  Clock,
  CloudDownload,
  ExternalLink,
  Lock,
  Mic,
  Play,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import {resolveLocalSvgAsset} from '../design/localShapes';
import {AnimatedGameSceneThumbnail} from './AnimatedGameSceneThumbnail';
import {ComingSoonShowcaseModal} from './ComingSoonShowcaseModal';
import {
  getVisibleShowcaseComingSoonGames,
  isSandboxPlugin,
  type ShowcaseRoadmapGame,
} from './showcaseGamesCatalog';
import type {ActiveIFPSessionInfo} from '../core/auth/authService';
import {
  downloadSharedLibraryPackForOffline,
  fetchSharedLibraryCatalog,
  type SharedLibraryCatalogEntry,
} from '../core/cloud/sharedLibraryService';
import {
  DEFAULT_REMOTE_CONFIG,
  type AppRemoteConfig,
} from '../core/config/remoteConfig';
import {
  TIER_LABELS,
  resolveGameCatalogItem,
  type SubscriptionTier,
} from '../core/config/tierLogic';
import {IFPTeachingStage} from '../core/ifp/IFPTeachingStage';
import {gamePluginRegistry} from '../core/registry/pluginRegistry';
import type {GamePluginDefinition} from '../core/registry/types';
import {
  IFP_HUB_PAGE_SIZE,
  extractCascadingSubjects,
  filterAndSortPacks,
  loadPackDiscoveryPrefs,
  paginateItems,
  recordPackUsed,
  subscribePackDiscoveryChanges,
  togglePinnedPack,
  type PackDiscoveryPrefs,
} from '../core/questions/packDiscovery';
import {
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type LocalTeacherProfile,
  type QuestionPackRecord,
  type QuestionType,
} from '../core/storage/schema';

interface IFPGameHubProps {
  packs: QuestionPackRecord[];
  selectedPackId: string | null;
  onSelectPack: (packId: string | null) => void;
  teacherProfile: LocalTeacherProfile;
  isOnline: boolean;
  childTouchZone: boolean;
  onToggleChildTouchZone: () => void;
  onLaunchPlugin: (plugin: GamePluginDefinition) => void;
  onExitTeachingMode: () => void;
  companionSpeakerEnabled?: boolean;
  onToggleCompanionSpeaker?: () => void;
  activeIFPSession?: ActiveIFPSessionInfo | null;
  ifpSyncNotice?: string | null;
  onPacksMutated?: () => Promise<void>;
  remoteConfig?: AppRemoteConfig;
  userTier?: SubscriptionTier;
}

type HubMaterialSource = 'mine' | 'library';

const PHASES: Array<EducationPhase | 'ALL'> = ['ALL', 'A', 'B', 'C', 'D', 'E', 'F'];

const FRIENDLY_PHASE_LABEL: Record<EducationPhase, string> = {
  A: 'Kelas 1–2 SD',
  B: 'Kelas 3–4 SD',
  C: 'Kelas 5–6 SD',
  D: 'SMP (Fase D)',
  E: 'SMA (Fase E)',
  F: 'SMA (Fase F)',
};

const FRIENDLY_PHASE_SHORT: Record<EducationPhase, string> = {
  A: 'Kls 1–2',
  B: 'Kls 3–4',
  C: 'Kls 5–6',
  D: 'SMP',
  E: 'SMA E',
  F: 'SMA F',
};

function cleanPackTitle(title: string): string {
  return title.replace(/\s*\(Fase\s+[A-F]\)\s*$/i, '').trim() || title;
}

/**
 * Mode Layar Mengajar (IFP / Smartboard) Game Hub — Beginner-Teacher Friendly.
 * 2-Step Visual Flow: (1) Pilih Materi on Left → (2) Pilih Permainan + Mulai Main on Right.
 * 100% driven by the declarative GamePluginRegistry — zero hardcoded game lists in the UI.
 */
export const IFPGameHub: React.FC<IFPGameHubProps> = ({
  packs,
  selectedPackId,
  onSelectPack,
  teacherProfile,
  isOnline,
  childTouchZone,
  onToggleChildTouchZone,
  onLaunchPlugin,
  onExitTeachingMode,
  companionSpeakerEnabled = false,
  onToggleCompanionSpeaker,
  activeIFPSession = null,
  ifpSyncNotice = null,
  onPacksMutated,
  remoteConfig = DEFAULT_REMOTE_CONFIG,
  userTier = 'free',
}) => {
  const [phaseFilter, setPhaseFilter] = useState<EducationPhase | 'ALL'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'ALL'>('ALL');
  const [gameFilterId, setGameFilterId] = useState<string>('ALL');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [materialSource, setMaterialSource] =
    useState<HubMaterialSource>('mine');
  const [mineVisibleCount, setMineVisibleCount] = useState(IFP_HUB_PAGE_SIZE);
  const [libraryVisibleCount, setLibraryVisibleCount] =
    useState(IFP_HUB_PAGE_SIZE);
  const [discoveryPrefs, setDiscoveryPrefs] = useState<PackDiscoveryPrefs>(() =>
    loadPackDiscoveryPrefs(),
  );
  const [libraryCatalog, setLibraryCatalog] = useState<
    SharedLibraryCatalogEntry[]
  >([]);
  const [libraryBusyId, setLibraryBusyId] = useState<string | null>(null);
  const [hubStatusMsg, setHubStatusMsg] = useState<string | null>(null);
  const [selectedComingSoonGame, setSelectedComingSoonGame] =
    useState<ShowcaseRoadmapGame | null>(null);

  useEffect(() => {
    return subscribePackDiscoveryChanges(() => {
      setDiscoveryPrefs(loadPackDiscoveryPrefs());
    });
  }, []);

  const allRegisteredPlugins = useMemo(() => gamePluginRegistry.getAll(), []);
  const classroomPlugins = useMemo(
    () => allRegisteredPlugins.filter((plugin) => !isSandboxPlugin(plugin)),
    [allRegisteredPlugins],
  );
  const activeGameFilter = useMemo(
    () =>
      gameFilterId === 'ALL'
        ? null
        : (classroomPlugins.find((p) => p.id === gameFilterId) ?? null),
    [classroomPlugins, gameFilterId],
  );

  const gameFilterTypes = activeGameFilter?.supportedQuestionTypes ?? null;
  const gameFilterPhases = useMemo(() => {
    if (!activeGameFilter) return null;
    const rawOverride = remoteConfig.gameOverrides[activeGameFilter.id];
    if (rawOverride?.supportedPhases && rawOverride.supportedPhases.length > 0) {
      return rawOverride.supportedPhases;
    }
    return activeGameFilter.supportedPhases;
  }, [activeGameFilter, remoteConfig.gameOverrides]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const activeFilterCount =
    (phaseFilter !== 'ALL' ? 1 : 0) +
    (subjectFilter !== 'ALL' ? 1 : 0) +
    (typeFilter !== 'ALL' ? 1 : 0) +
    (gameFilterId !== 'ALL' ? 1 : 0) +
    (pinnedOnly ? 1 : 0) +
    (normalizedQuery.length > 0 ? 1 : 0);

  // Filter out confusing local-preview boilerplate so beginners never think the screen is broken
  const visibleNotice = useMemo(() => {
    if (hubStatusMsg) return hubStatusMsg;
    if (!ifpSyncNotice) return null;
    if (/mode pratinjau lokal ifp/i.test(ifpSyncNotice)) return null;
    return ifpSyncNotice;
  }, [hubStatusMsg, ifpSyncNotice]);

  const cachedLibraryIds = useMemo(
    () =>
      new Set(
        packs
          .filter((p) => p.source === 'library_cached')
          .map((p) => p.id),
      ),
    [packs],
  );

  const pinnedIdSet = useMemo(
    () => new Set(discoveryPrefs.pinnedIds),
    [discoveryPrefs.pinnedIds],
  );

  const loadLibraryCatalog = useCallback(async () => {
    const res = await fetchSharedLibraryCatalog({
      isOnline,
      ifpSession: activeIFPSession,
    });
    setLibraryCatalog(res.entries);
  }, [isOnline, activeIFPSession]);

  useEffect(() => {
    if (materialSource === 'library') {
      void loadLibraryCatalog();
    }
  }, [materialSource, loadLibraryCatalog]);

  const rawMinePacks = useMemo(
    () => packs.filter((p) => p.source !== 'library_cached'),
    [packs],
  );

  const rawCachedLibraryPacks = useMemo(
    () => packs.filter((p) => p.source === 'library_cached'),
    [packs],
  );

  const rawDownloadableLibraryEntries = useMemo(
    () =>
      isOnline
        ? libraryCatalog.filter((entry) => !cachedLibraryIds.has(entry.id))
        : [],
    [isOnline, libraryCatalog, cachedLibraryIds],
  );

  const cascadingSubjects = useMemo(() => {
    const sourceItems =
      materialSource === 'mine'
        ? rawMinePacks
        : [...rawCachedLibraryPacks, ...rawDownloadableLibraryEntries];
    return extractCascadingSubjects(sourceItems, phaseFilter, gameFilterTypes);
  }, [
    materialSource,
    rawMinePacks,
    rawCachedLibraryPacks,
    rawDownloadableLibraryEntries,
    phaseFilter,
    gameFilterTypes,
  ]);

  useEffect(() => {
    if (
      subjectFilter !== 'ALL' &&
      !cascadingSubjects.includes(subjectFilter)
    ) {
      setSubjectFilter('ALL');
    }
  }, [subjectFilter, cascadingSubjects]);

  useEffect(() => {
    setMineVisibleCount(IFP_HUB_PAGE_SIZE);
    setLibraryVisibleCount(IFP_HUB_PAGE_SIZE);
  }, [
    searchQuery,
    phaseFilter,
    subjectFilter,
    typeFilter,
    gameFilterId,
    pinnedOnly,
    materialSource,
  ]);

  const myAndBundledPacks = useMemo(
    () =>
      filterAndSortPacks(rawMinePacks, {
        searchQuery,
        phaseFilter,
        subjectFilter,
        typeFilter,
        compatibleWithTypes: gameFilterTypes,
        compatibleWithPhases: gameFilterPhases,
        pinnedOnly,
        sortBy: 'recommended',
        prefs: discoveryPrefs,
      }),
    [
      rawMinePacks,
      searchQuery,
      phaseFilter,
      subjectFilter,
      typeFilter,
      gameFilterTypes,
      gameFilterPhases,
      pinnedOnly,
      discoveryPrefs,
    ],
  );

  const paginatedMinePacks = useMemo(
    () => paginateItems(myAndBundledPacks, IFP_HUB_PAGE_SIZE, mineVisibleCount),
    [myAndBundledPacks, mineVisibleCount],
  );

  const cachedLibraryPacks = useMemo(
    () =>
      filterAndSortPacks(rawCachedLibraryPacks, {
        searchQuery,
        phaseFilter,
        subjectFilter,
        typeFilter,
        compatibleWithTypes: gameFilterTypes,
        compatibleWithPhases: gameFilterPhases,
        pinnedOnly,
        sortBy: 'recommended',
        prefs: discoveryPrefs,
      }),
    [
      rawCachedLibraryPacks,
      searchQuery,
      phaseFilter,
      subjectFilter,
      typeFilter,
      gameFilterTypes,
      gameFilterPhases,
      pinnedOnly,
      discoveryPrefs,
    ],
  );

  const downloadableLibraryEntries = useMemo(
    () =>
      filterAndSortPacks(rawDownloadableLibraryEntries, {
        searchQuery,
        phaseFilter,
        subjectFilter,
        typeFilter,
        compatibleWithTypes: gameFilterTypes,
        compatibleWithPhases: gameFilterPhases,
        pinnedOnly: false,
        sortBy: 'recommended',
        prefs: discoveryPrefs,
      }),
    [
      rawDownloadableLibraryEntries,
      searchQuery,
      phaseFilter,
      subjectFilter,
      typeFilter,
      gameFilterTypes,
      gameFilterPhases,
      discoveryPrefs,
    ],
  );

  const paginatedDownloadableEntries = useMemo(
    () =>
      paginateItems(
        downloadableLibraryEntries,
        IFP_HUB_PAGE_SIZE,
        libraryVisibleCount,
      ),
    [downloadableLibraryEntries, libraryVisibleCount],
  );

  const handleTogglePin = useCallback((packId: string) => {
    setDiscoveryPrefs(togglePinnedPack(packId));
  }, []);

  const activePack = useMemo(
    () =>
      packs.find((pack) => pack.id === selectedPackId) ??
      myAndBundledPacks[0] ??
      packs[0] ??
      null,
    [packs, selectedPackId, myAndBundledPacks],
  );

  // Dynamic query from Plugin Registry merged with Remote Config catalog overrides & Multi-Tier access
  // Excludes diagnostic Sandbox from the classroom showcase so the 6 active games stay clean.
  const resolvedPluginCards = useMemo(() => {
    const queried = gamePluginRegistry.query({
      phase: 'ALL',
      questionType: typeFilter,
      pack: activePack,
    });
    const queryMap = new Map(queried.map((entry) => [entry.plugin.id, entry]));

    return classroomPlugins
      .map((plugin, idx) => {
        const baseMatch = queryMap.get(plugin.id);
        const rawOverride = remoteConfig.gameOverrides[plugin.id];
        const effectivePhases =
          rawOverride?.supportedPhases && rawOverride.supportedPhases.length > 0
            ? rawOverride.supportedPhases
            : plugin.supportedPhases;
        const packPhaseOk =
          !activePack || effectivePhases.includes(activePack.phase);
        const packMatches =
          Boolean(baseMatch?.compatible ?? true) && packPhaseOk;
        const compatible = plugin.optionalPack ? true : packMatches;

        const resolved = resolveGameCatalogItem({
          plugin,
          override: rawOverride,
          userTier,
          isPackCompatible: compatible,
          fallbackOrder: (idx + 1) * 10,
        });
        const typeMatched =
          typeFilter === 'ALL'
            ? true
            : resolved.plugin.supportedQuestionTypes.includes(typeFilter);
        const phaseOk =
          phaseFilter === 'ALL' ||
          resolved.supportedPhases.includes(phaseFilter);
        const hasTypeMismatch =
          Boolean(activePack) &&
          Boolean(baseMatch) &&
          baseMatch!.matchedQuestionTypes.length === 0;

        return {
          plugin: resolved.plugin,
          resolved,
          compatible,
          reason:
            plugin.optionalPack && !packMatches && activePack
              ? 'Memakai kurikulum bawaan (atau pilih paket Fase A di lobi).'
              : !packPhaseOk && activePack
                ? `Cocok untuk ${resolved.supportedPhases.map((p) => FRIENDLY_PHASE_SHORT[p]).join(', ')}.`
                : hasTypeMismatch
                  ? `Cocok untuk tipe ${resolved.plugin.supportedQuestionTypes.map((t) => QUESTION_TYPE_LABELS[t] ?? t).join(', ')}.`
                  : (baseMatch?.reason ?? 'Siap dimainkan bersama siswa di kelas.'),
          passesFilter: phaseOk && typeMatched,
        };
      })
      .filter((card) => card.resolved.isVisibleToTeacher && card.passesFilter)
      .sort((a, b) => a.resolved.displayOrder - b.resolved.displayOrder);
  }, [
    classroomPlugins,
    phaseFilter,
    typeFilter,
    activePack,
    remoteConfig.gameOverrides,
    userTier,
  ]);

  const comingSoonShowcaseGames = useMemo(
    () =>
      getVisibleShowcaseComingSoonGames({
        registeredPluginIds: allRegisteredPlugins.map((p) => p.id),
      }),
    [allRegisteredPlugins],
  );

  const handleDownloadLibraryOnIfp = async (
    entry: SharedLibraryCatalogEntry,
  ) => {
    setLibraryBusyId(entry.id);
    setHubStatusMsg(null);
    try {
      const res = await downloadSharedLibraryPackForOffline(entry);
      if (onPacksMutated) {
        await onPacksMutated();
      }
      onSelectPack(res.pack.id);
      setHubStatusMsg(
        `Materi "${cleanPackTitle(res.pack.title)}" siap dimainkan tanpa internet.`,
      );
    } catch {
      setHubStatusMsg(
        'Belum dapat mengunduh materi saat ini. Materi yang sudah ada tetap bisa dimainkan.',
      );
    } finally {
      setLibraryBusyId(null);
    }
  };

  const handleResetFilters = () => {
    setPhaseFilter('ALL');
    setSubjectFilter('ALL');
    setTypeFilter('ALL');
    setGameFilterId('ALL');
    setPinnedOnly(false);
    setSearchQuery('');
  };

  return (
    <IFPTeachingStage
      stageTitle="Layar Kelas"
      stageSubtitle="Pilih materi di kiri, lalu ketuk Mulai Main di kanan"
      teacherProfile={teacherProfile}
      isOnline={isOnline}
      childTouchZone={childTouchZone}
      onToggleChildTouchZone={onToggleChildTouchZone}
      onExitStage={onExitTeachingMode}
      exitLabel="Keluar"
      companionSpeakerEnabled={companionSpeakerEnabled}
      onToggleCompanionSpeaker={onToggleCompanionSpeaker}
    >
      <div
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto md:overflow-hidden"
        data-testid="ifp-game-hub"
      >
        {/* Only show real actionable notices (never noisy local-preview boilerplate) */}
        {visibleNotice && (
          <div
            role="status"
            data-testid="ifp-sync-notice"
            className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1E3A8A]"
          >
            <span>{visibleNotice}</span>
            {hubStatusMsg && (
              <button
                type="button"
                aria-label="Tutup pemberitahuan"
                onClick={() => setHubStatusMsg(null)}
                className="rounded-lg p-1 text-[#1E3A8A] hover:bg-[#DBEAFE]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Main 2-Column Flow (Active from md / 768px+; stacks cleanly without overlap on mobile) */}
        <div className="flex flex-col gap-3.5 md:grid md:min-h-0 md:flex-1 md:grid-cols-12">
          {/* STEP 1 (Left): Pilih Materi */}
          <section
            aria-label="Langkah 1: Pilih Materi"
            className="flex shrink-0 flex-col rounded-2xl border border-[#DFDCD4] bg-white p-3.5 sm:p-4 md:col-span-5 md:min-h-0 md:shrink"
          >
            {/* Step 1 Header + Optional Compact Filter Button */}
            <div className="shrink-0 space-y-2.5 border-b border-[#EFECE6] pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EEF3FF] font-display text-xs font-extrabold text-[#1B4FD8]"
                  >
                    1
                  </span>
                  <h2 className="font-display truncate text-base font-extrabold text-[#151B26]">
                    Pilih Materi
                  </h2>
                </div>

                <button
                  type="button"
                  data-testid="ifp-toggle-filter-btn"
                  aria-expanded={filterDrawerOpen}
                  onClick={() => setFilterDrawerOpen((prev) => !prev)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                    filterDrawerOpen || activeFilterCount > 0
                      ? 'border-[#93B4FA] bg-[#EEF3FF] text-[#1B4FD8]'
                      : 'border-[#DFDCD4] bg-[#F8F7F4] text-[#475569] hover:bg-[#EFECE6]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cari &amp; Filter</span>
                  {activeFilterCount > 0 && (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1B4FD8] px-1 text-[10px] font-extrabold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Clean 2-Tab Source Switcher */}
              <div
                role="tablist"
                aria-label="Sumber materi kelas"
                className="grid grid-cols-2 gap-1 rounded-xl bg-[#EFECE6] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={materialSource === 'mine'}
                  data-testid="ifp-source-mine-tab"
                  onClick={() => setMaterialSource('mine')}
                  className={`min-h-[40px] rounded-lg px-2.5 text-xs font-bold transition-colors ${
                    materialSource === 'mine'
                      ? 'bg-white text-[#151B26] shadow-xs'
                      : 'text-[#5F6A7B] hover:text-[#151B26]'
                  }`}
                >
                  Materi Saya ({myAndBundledPacks.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={materialSource === 'library'}
                  data-testid="ifp-source-library-tab"
                  onClick={() => setMaterialSource('library')}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                    materialSource === 'library'
                      ? 'bg-white text-[#0F766E] shadow-xs'
                      : 'text-[#5F6A7B] hover:text-[#151B26]'
                  }`}
                >
                  <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Perpustakaan</span>
                </button>
              </div>

              {/* Optional Collapsible Search & Class Filter (Hidden by default to keep screen calm) */}
              {filterDrawerOpen && (
                <div
                  data-testid="ifp-filter-panel"
                  className="space-y-2.5 rounded-xl border border-[#E5E2DA] bg-[#F9F8F5] p-2.5"
                >
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari judul atau mapel..."
                      aria-label="Cari materi soal"
                      className="min-h-[38px] w-full rounded-lg border border-[#DFDCD4] bg-white pl-8 pr-3 text-xs font-medium text-[#151B26] placeholder:text-[#94A3B8] focus:border-[#1B4FD8] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {PHASES.map((phase) => (
                      <button
                        key={phase}
                        type="button"
                        onClick={() => setPhaseFilter(phase)}
                        className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                          phaseFilter === phase
                            ? 'bg-[#151B26] text-white'
                            : 'bg-white text-[#475569] border border-[#DFDCD4] hover:bg-[#EFECE6]'
                        }`}
                      >
                        {phase === 'ALL' ? 'Semua Kelas' : FRIENDLY_PHASE_SHORT[phase]}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      aria-label="Saring materi sesuai permainan"
                      data-testid="ifp-game-compat-filter"
                      value={gameFilterId}
                      onChange={(e) => setGameFilterId(e.target.value)}
                      className="min-h-[36px] min-w-0 rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                    >
                      <option value="ALL">Cocok: Semua Permainan</option>
                      {classroomPlugins.map((plugin) => (
                        <option key={plugin.id} value={plugin.id}>
                          Cocok: {plugin.name}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Saring mata pelajaran"
                      data-testid="ifp-subject-filter"
                      value={subjectFilter}
                      onChange={(e) => setSubjectFilter(e.target.value)}
                      className="min-h-[36px] min-w-0 rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                    >
                      <option value="ALL">
                        {phaseFilter === 'ALL'
                          ? 'Semua Mapel'
                          : `Mapel (${FRIENDLY_PHASE_SHORT[phaseFilter]})`}
                      </option>
                      {cascadingSubjects.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      id="hub-question-type-filter"
                      aria-label="Saring bentuk soal"
                      value={typeFilter}
                      onChange={(e) =>
                        setTypeFilter(e.target.value as QuestionType | 'ALL')
                      }
                      className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-semibold text-[#151B26]"
                    >
                      <option value="ALL">Semua Bentuk Soal</option>
                      {QUESTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {QUESTION_TYPE_LABELS[type]}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      data-testid="ifp-pinned-only-btn"
                      aria-pressed={pinnedOnly}
                      onClick={() => setPinnedOnly((prev) => !prev)}
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                        pinnedOnly
                          ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                          : 'border-[#DFDCD4] bg-white text-[#475569] hover:bg-[#EFECE6]'
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${pinnedOnly ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Disematkan</span>
                    </button>

                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="min-h-[36px] shrink-0 rounded-lg px-2.5 text-xs font-bold text-[#1B4FD8] hover:bg-[#EEF3FF]"
                      >
                        Atur Ulang
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Pack List Body */}
            {materialSource === 'mine' ? (
              <div className="mt-3 flex max-h-[340px] flex-col gap-2 overflow-y-auto pr-0.5 md:max-h-none md:min-h-0 md:flex-1">
                {myAndBundledPacks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DFDCD4] p-5 text-center">
                    <p className="text-xs font-semibold text-[#5F6A7B]">
                      Tidak ada materi yang cocok dengan filter ini.
                    </p>
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-2.5 rounded-lg bg-[#151B26] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Tampilkan Semua Materi
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {paginatedMinePacks.visibleItems.map((pack) => {
                      const selected = activePack?.id === pack.id;
                      const isPinned = pinnedIdSet.has(pack.id);
                      const isRecent = Boolean(discoveryPrefs.recentUses[pack.id]);
                      return (
                        <div
                          key={pack.id}
                          className={`flex min-h-[68px] w-full min-w-0 items-center gap-2 rounded-xl border-2 px-3 py-2.5 transition-colors ${
                            selected
                              ? 'border-[#1B4FD8] bg-[#EEF3FF]'
                              : 'border-[#EAE7DF] bg-[#FAF9F6] hover:border-[#C5C0B4] hover:bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            data-testid={`ifp-pack-item-${pack.id}`}
                            onClick={() => onSelectPack(pack.id)}
                            aria-pressed={selected}
                            className="sdp-pressable flex min-w-0 flex-1 items-center justify-between gap-2.5 text-left"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                {isPinned && (
                                  <Star
                                    className="h-3.5 w-3.5 shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                                    aria-label="Disematkan"
                                  />
                                )}
                                <span className="font-display truncate text-sm font-extrabold text-[#151B26]">
                                  {cleanPackTitle(pack.title)}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-xs font-medium text-[#5F6A7B]">
                                {FRIENDLY_PHASE_LABEL[pack.phase]} · {pack.subject}{' '}
                                · {pack.itemCount} soal
                                {isRecent && !isPinned ? ' · Terakhir dipakai' : ''}
                              </p>
                              {pack.voiceLabel && (
                                <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] font-semibold text-[#1B4FD8]">
                                  <Mic
                                    className="h-3 w-3 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    {pack.voiceLabel}
                                  </span>
                                </p>
                              )}
                            </div>

                            {selected && (
                              <span
                                aria-hidden="true"
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1B4FD8] text-white"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            data-testid={`ifp-pin-pack-${pack.id}`}
                            aria-pressed={isPinned}
                            aria-label={
                              isPinned
                                ? `Lepas sematan ${cleanPackTitle(pack.title)}`
                                : `Sematkan ${cleanPackTitle(pack.title)}`
                            }
                            title={
                              isPinned
                                ? 'Lepas sematan favorit'
                                : 'Sematkan ke atas'
                            }
                            onClick={() => handleTogglePin(pack.id)}
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                              isPinned
                                ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                                : 'border-[#DFDCD4] bg-white text-[#5F6A7B] hover:bg-[#EFECE6]'
                            }`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      );
                    })}

                    {paginatedMinePacks.hasMore && (
                      <button
                        type="button"
                        data-testid="ifp-mine-load-more-btn"
                        onClick={() =>
                          setMineVisibleCount(
                            paginatedMinePacks.nextVisibleCount,
                          )
                        }
                        className="sdp-pressable mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                      >
                        Muat Lebih Banyak (+
                        {Math.min(
                          IFP_HUB_PAGE_SIZE,
                          paginatedMinePacks.remainingCount,
                        )}{' '}
                        · tersisa {paginatedMinePacks.remainingCount})
                      </button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div
                className="mt-3 flex max-h-[340px] flex-col gap-2 overflow-y-auto pr-0.5 md:max-h-none md:min-h-0 md:flex-1"
                data-testid="ifp-library-list"
              >
                {!isOnline && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E]">
                    <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Tanpa internet: menampilkan materi Perpustakaan yang sudah
                      tersimpan di perangkat ini.
                    </span>
                  </div>
                )}

                {cachedLibraryPacks.map((pack) => {
                  const selected = activePack?.id === pack.id;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      data-testid={`ifp-cached-library-${pack.id}`}
                      onClick={() => onSelectPack(pack.id)}
                      aria-pressed={selected}
                      className={`flex min-h-[68px] w-full items-center justify-between gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left transition-colors ${
                        selected
                          ? 'border-[#0F766E] bg-[#F0FDFA]'
                          : 'border-[#EAE7DF] bg-[#FAF9F6] hover:border-[#C5C0B4]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold text-[#151B26]">
                          {cleanPackTitle(pack.title)}
                        </span>
                        <p className="mt-0.5 truncate text-xs font-medium text-[#5F6A7B]">
                          {FRIENDLY_PHASE_LABEL[pack.phase]} · {pack.subject} ·{' '}
                          {pack.itemCount} soal
                        </p>
                        {pack.voiceLabel && (
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#1B4FD8]">
                            <Mic className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{pack.voiceLabel}</span>
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] font-bold text-[#0F766E]">
                        Siap Dipakai
                      </span>
                    </button>
                  );
                })}

                {paginatedDownloadableEntries.visibleItems.map((entry) => (
                  <div
                    key={entry.id}
                    data-testid={`ifp-online-library-${entry.id}`}
                    className="rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-3"
                  >
                    <p className="truncate text-sm font-extrabold text-[#151B26]">
                      {cleanPackTitle(entry.title)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#5F6A7B]">
                      {FRIENDLY_PHASE_LABEL[entry.phase]} · {entry.subject} ·{' '}
                      {entry.visibility === 'official'
                        ? 'Resmi SapaDidik'
                        : 'Kurasi Guru'}
                    </p>
                    {entry.voiceLabel && (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#1B4FD8]">
                        <Mic className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{entry.voiceLabel}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      data-testid={`ifp-download-library-${entry.id}`}
                      disabled={libraryBusyId === entry.id}
                      onClick={() => void handleDownloadLibraryOnIfp(entry)}
                      className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#93B4FA] bg-[#EEF3FF] px-3 text-xs font-bold text-[#1B4FD8] hover:bg-[#E0E9FF] disabled:opacity-60"
                    >
                      <CloudDownload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {libraryBusyId === entry.id
                          ? 'Menyimpan...'
                          : 'Simpan & Pakai Materi Ini'}
                      </span>
                    </button>
                  </div>
                ))}

                {paginatedDownloadableEntries.hasMore && (
                  <button
                    type="button"
                    data-testid="ifp-library-load-more-btn"
                    onClick={() =>
                      setLibraryVisibleCount(
                        paginatedDownloadableEntries.nextVisibleCount,
                      )
                    }
                    className="sdp-pressable mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                  >
                    Muat Lebih Banyak (+
                    {Math.min(
                      IFP_HUB_PAGE_SIZE,
                      paginatedDownloadableEntries.remainingCount,
                    )}{' '}
                    · tersisa {paginatedDownloadableEntries.remainingCount})
                  </button>
                )}

                {cachedLibraryPacks.length === 0 &&
                  downloadableLibraryEntries.length === 0 && (
                    <p className="rounded-xl border border-dashed border-[#DFDCD4] p-4 text-center text-xs font-semibold text-[#5F6A7B]">
                      {isOnline
                        ? 'Tidak ada materi Perpustakaan yang cocok dengan filter ini.'
                        : 'Belum ada materi Perpustakaan yang tersimpan di perangkat ini.'}
                    </p>
                  )}
              </div>
            )}
          </section>

          {/* STEP 2 (Right): Pilih Permainan & Mulai Main */}
          <section
            aria-label="Langkah 2: Pilih Permainan"
            className="flex shrink-0 flex-col rounded-2xl border border-[#DFDCD4] bg-white p-3.5 sm:p-4 md:col-span-7 md:min-h-0 md:shrink"
          >
            <div className="shrink-0 border-b border-[#EFECE6] pb-3">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1B4FD8] font-display text-xs font-extrabold text-white"
                >
                  2
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display truncate text-base font-extrabold text-[#151B26]">
                    Pilih Permainan
                  </h2>
                  <p className="truncate text-xs font-medium text-[#5F6A7B]">
                    {activePack
                      ? `Materi aktif: ${cleanPackTitle(activePack.title)} · ${FRIENDLY_PHASE_LABEL[activePack.phase]} · ${activePack.itemCount} soal`
                      : 'Pilih salah satu permainan untuk mulai belajar bersama siswa.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-0.5">
              {/* SECTION 1: Siap Dimainkan (6 Game) */}
              {resolvedPluginCards.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DFDCD4] p-6 text-center">
                  <p className="text-sm font-bold text-[#151B26]">
                    Belum ada permainan yang cocok dengan filter saat ini.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-3 min-h-[44px] rounded-xl bg-[#151B26] px-4 py-2 text-xs font-bold text-white"
                  >
                    Tampilkan Semua Permainan
                  </button>
                </div>
              ) : (
                <div>
                  <div className="mb-2.5 flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-[#0F766E]"
                    />
                    <h3 className="font-display text-sm font-extrabold text-[#151B26]">
                      Siap Dimainkan ({resolvedPluginCards.length} Game)
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {resolvedPluginCards.map(
                      ({plugin, resolved, compatible, reason}) => {
                        const svgIcon =
                          resolved.iconType === 'svg'
                            ? resolveLocalSvgAsset(resolved.iconValue)
                            : null;
                        const canLaunchNow = compatible && resolved.canLaunch;

                        return (
                          <article
                            key={plugin.id}
                            data-testid={`plugin-card-${plugin.id}`}
                            className={`sdp-showcase-card flex flex-col justify-between gap-2.5 rounded-2xl border-2 p-3 transition-colors ${
                              resolved.status === 'coming_soon'
                                ? 'border-[#FDE68A] bg-[#FEF7E6]/45'
                                : resolved.isTierLocked
                                  ? 'border-[#DFDCD4] bg-[#FAF9F6]'
                                  : compatible
                                    ? 'border-[#C7D7FE] bg-white hover:border-[#1B4FD8]'
                                    : 'border-[#EAE7DF] bg-[#FAF9F6]'
                            }`}
                          >
                            <div>
                              {/* 16:9 Animated Scene Thumbnail */}
                              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#EFECE6] bg-[#F7F6F2]">
                                {resolved.iconType === 'url' &&
                                resolved.iconValue &&
                                isOnline ? (
                                  <img
                                    src={resolved.iconValue}
                                    alt={resolved.title}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                ) : resolved.iconType === 'svg' && svgIcon ? (
                                  <div className="flex h-full w-full items-center justify-center bg-[#F4F7FC]">
                                    <img
                                      src={svgIcon.svgPath}
                                      alt=""
                                      aria-hidden="true"
                                      className="h-16 w-16 object-contain"
                                    />
                                  </div>
                                ) : (
                                  <AnimatedGameSceneThumbnail
                                    gameId={plugin.id}
                                    category={plugin.category}
                                    fallbackEmoji={resolved.iconValue || '🎯'}
                                  />
                                )}
                              </div>

                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                {resolved.status === 'coming_soon' ? (
                                  <span
                                    data-testid={`plugin-coming-soon-${plugin.id}`}
                                    className="inline-flex items-center gap-1 rounded-md bg-[#FEF7E6] px-2 py-0.5 text-[11px] font-bold text-[#B45309]"
                                  >
                                    <Clock
                                      className="h-3 w-3 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Segera Hadir</span>
                                  </span>
                                ) : resolved.isTierLocked ? (
                                  <span
                                    data-testid={`plugin-locked-${plugin.id}`}
                                    className="inline-flex items-center gap-1 rounded-md bg-[#FEF7E6] px-2 py-0.5 text-[11px] font-bold text-[#B45309]"
                                  >
                                    <Lock
                                      className="h-3 w-3 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Paket {TIER_LABELS[resolved.minTier]}</span>
                                  </span>
                                ) : (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                                      compatible
                                        ? 'text-[#0F766E]'
                                        : 'text-[#B91C1C]'
                                    }`}
                                  >
                                    {compatible ? (
                                      <CheckCircle2
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <XCircle
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>
                                      {compatible
                                        ? 'Siap Dimainkan'
                                        : 'Ganti Materi'}
                                    </span>
                                  </span>
                                )}
                              </div>

                              <h4 className="mt-1.5 font-display text-base font-extrabold leading-snug text-[#151B26]">
                                {resolved.title}
                              </h4>

                              {(!compatible ||
                                resolved.status === 'coming_soon' ||
                                resolved.isTierLocked) && (
                                <p className="mt-1 text-[11px] font-medium text-[#64748B]">
                                  {resolved.status === 'coming_soon'
                                    ? 'Sedang disiapkan.'
                                    : resolved.isTierLocked
                                      ? `Perlu paket ${TIER_LABELS[resolved.minTier]}.`
                                      : reason}
                                </p>
                              )}
                            </div>

                            <div className="border-t border-[#EFECE6] pt-2.5">
                              {resolved.isTierLocked ? (
                                <div className="flex flex-col gap-2">
                                  {remoteConfig.checkoutUrl ? (
                                    <a
                                      href={remoteConfig.checkoutUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      data-testid={`upgrade-plugin-${plugin.id}`}
                                      className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#151B26] px-3 text-xs font-bold text-white hover:bg-[#1E293B]"
                                    >
                                      <Lock
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        Upgrade {TIER_LABELS[resolved.minTier]}
                                      </span>
                                      <ExternalLink
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                    </a>
                                  ) : (
                                    <span className="flex min-h-[40px] w-full items-center justify-center gap-1 rounded-xl border border-[#FDE68A] bg-[#FEF7E6] px-3 text-[11px] font-bold text-[#92400E]">
                                      <Lock
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        Paket {TIER_LABELS[resolved.minTier]}
                                      </span>
                                    </span>
                                  )}
                                  {plugin.id === 'tug_of_war_premium' && (
                                    <button
                                      type="button"
                                      data-testid={`preview-plugin-${plugin.id}`}
                                      disabled={!compatible}
                                      onClick={() => {
                                        if (activePack) {
                                          setDiscoveryPrefs(
                                            recordPackUsed(activePack.id),
                                          );
                                        }
                                        onLaunchPlugin(plugin);
                                      }}
                                      className="sdp-pressable flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      <Play
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>Pratinjau Lobi</span>
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  data-testid={`launch-plugin-${plugin.id}`}
                                  disabled={!canLaunchNow}
                                  onClick={() => {
                                    if (activePack) {
                                      setDiscoveryPrefs(
                                        recordPackUsed(activePack.id),
                                      );
                                    }
                                    onLaunchPlugin(plugin);
                                  }}
                                  className={`sdp-pressable flex w-full items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-extrabold transition-colors whitespace-nowrap ${
                                    childTouchZone
                                      ? 'min-h-[56px]'
                                      : 'min-h-[46px]'
                                  } ${
                                    canLaunchNow
                                      ? 'bg-[#1B4FD8] text-white shadow-xs hover:bg-[#163FB0]'
                                      : 'cursor-not-allowed bg-[#E2E8F0] text-[#64748B]'
                                  }`}
                                >
                                  {resolved.status === 'coming_soon' ? (
                                    <>
                                      <Clock
                                        className="h-4 w-4 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>Segera Hadir</span>
                                    </>
                                  ) : (
                                    <>
                                      <Play
                                        className="h-4 w-4 shrink-0 fill-current"
                                        aria-hidden="true"
                                      />
                                      <span>Mulai Main</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      },
                    )}
                  </div>
                </div>
              )}

              {/* SECTION 2: Segera Hadir (15 Roadmap Games - Auto-Promoted) */}
              {comingSoonShowcaseGames.length > 0 && (
                <div
                  data-testid="ifp-coming-soon-section"
                  className="border-t border-[#EFECE6] pt-4"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-[#D97706]"
                      />
                      <h3 className="font-display text-sm font-extrabold text-[#151B26]">
                        Segera Hadir ({comingSoonShowcaseGames.length} Game)
                      </h3>
                    </div>
                    <span className="text-[11px] font-medium text-[#5F6A7B]">
                      Ketuk untuk info konsep
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {comingSoonShowcaseGames.map((game) => (
                      <button
                        key={game.gameId}
                        type="button"
                        data-testid={`ifp-coming-soon-card-${game.gameId}`}
                        onClick={() => setSelectedComingSoonGame(game)}
                        className="sdp-showcase-card group sdp-pressable flex flex-col rounded-2xl border border-[#E6E3DB] bg-[#FAF9F6] p-3 text-left transition-colors hover:border-[#D97706]/50 hover:bg-white"
                      >
                        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#EFECE6] bg-[#F7F6F2]">
                          <AnimatedGameSceneThumbnail gameId={game.gameId} />
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1">
                          <span
                            className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: game.badgeBgHex,
                              color: game.badgeTextHex,
                            }}
                          >
                            {game.categoryLabel}
                          </span>
                          <span className="inline-flex items-center rounded-md bg-[#FEF7E6] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                            Segera Hadir
                          </span>
                          {!game.needsQuestionPack && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#ECFAF8] px-2 py-0.5 text-[10px] font-bold text-[#0F766E]">
                              <Sparkles
                                className="h-2.5 w-2.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Tanpa Paket Soal</span>
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1.5 font-display text-sm font-extrabold leading-snug text-[#151B26] group-hover:text-[#1B4FD8]">
                          {game.title}
                        </h4>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <ComingSoonShowcaseModal
        game={selectedComingSoonGame}
        onClose={() => setSelectedComingSoonGame(null)}
      />
    </IFPTeachingStage>
  );
};
