import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  BookMarked,
  CheckCircle2,
  Clock,
  CloudDownload,
  ExternalLink,
  Layers,
  Lock,
  Mic,
  Play,
  SlidersHorizontal,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {resolveLocalSvgAsset} from '../design/localShapes';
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
  PHASE_LABELS,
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

/**
 * Mode Layar Mengajar (IFP / Smartboard) Game Hub.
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
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'ALL'>('ALL');
  const [materialSource, setMaterialSource] =
    useState<HubMaterialSource>('mine');
  const [libraryCatalog, setLibraryCatalog] = useState<
    SharedLibraryCatalogEntry[]
  >([]);
  const [libraryBusyId, setLibraryBusyId] = useState<string | null>(null);
  const [hubStatusMsg, setHubStatusMsg] = useState<string | null>(null);

  const cachedLibraryIds = useMemo(
    () =>
      new Set(
        packs
          .filter((p) => p.source === 'library_cached')
          .map((p) => p.id),
      ),
    [packs],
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

  const myAndBundledPacks = useMemo(
    () =>
      packs.filter((p) => {
        if (p.source === 'library_cached') return false;
        if (phaseFilter !== 'ALL' && p.phase !== phaseFilter) return false;
        if (typeFilter !== 'ALL' && !p.supportedTypes.includes(typeFilter)) {
          return false;
        }
        return true;
      }),
    [packs, phaseFilter, typeFilter],
  );

  const cachedLibraryPacks = useMemo(
    () =>
      packs.filter((p) => {
        if (p.source !== 'library_cached') return false;
        if (phaseFilter !== 'ALL' && p.phase !== phaseFilter) return false;
        if (typeFilter !== 'ALL' && !p.supportedTypes.includes(typeFilter)) {
          return false;
        }
        return true;
      }),
    [packs, phaseFilter, typeFilter],
  );

  const downloadableLibraryEntries = useMemo(() => {
    if (!isOnline) return [];
    return libraryCatalog.filter((entry) => {
      if (cachedLibraryIds.has(entry.id)) return false;
      if (phaseFilter !== 'ALL' && entry.phase !== phaseFilter) return false;
      if (typeFilter !== 'ALL' && !entry.supportedTypes.includes(typeFilter)) {
        return false;
      }
      return true;
    });
  }, [isOnline, libraryCatalog, cachedLibraryIds, phaseFilter, typeFilter]);

  const activePack = useMemo(
    () => packs.find((pack) => pack.id === selectedPackId) ?? packs[0] ?? null,
    [packs, selectedPackId],
  );

  // Dynamic query from Plugin Registry merged with Remote Config catalog overrides & Multi-Tier access
  const resolvedPluginCards = useMemo(() => {
    const allPlugins = gamePluginRegistry.getAll();
    const queried = gamePluginRegistry.query({
      phase: 'ALL',
      questionType: typeFilter,
      pack: activePack,
    });
    const queryMap = new Map(queried.map((entry) => [entry.plugin.id, entry]));

    return allPlugins
      .map((plugin, idx) => {
        const baseMatch = queryMap.get(plugin.id);
        const rawOverride = remoteConfig.gameOverrides[plugin.id];
        const effectivePhases =
          rawOverride?.supportedPhases && rawOverride.supportedPhases.length > 0
            ? rawOverride.supportedPhases
            : plugin.supportedPhases;
        const packPhaseOk =
          !activePack || effectivePhases.includes(activePack.phase);
        const typeMatched = baseMatch
          ? baseMatch.matchedQuestionTypes.length > 0 || !activePack
          : true;
        const compatible = Boolean(baseMatch?.compatible ?? true) && packPhaseOk;

        const resolved = resolveGameCatalogItem({
          plugin,
          override: rawOverride,
          userTier,
          isPackCompatible: compatible,
          fallbackOrder: (idx + 1) * 10,
        });
        const phaseOk =
          phaseFilter === 'ALL' ||
          resolved.supportedPhases.includes(phaseFilter);

        return {
          plugin: resolved.plugin,
          resolved,
          compatible,
          reason:
            !packPhaseOk && activePack
              ? `Permainan ini cocok untuk Fase ${resolved.supportedPhases.join(', ')}.`
              : (baseMatch?.reason ?? 'Siap dimainkan bersama siswa di kelas.'),
          passesFilter: phaseOk && typeMatched,
        };
      })
      .filter((card) => card.resolved.isVisibleToTeacher && card.passesFilter)
      .sort((a, b) => a.resolved.displayOrder - b.resolved.displayOrder);
  }, [phaseFilter, typeFilter, activePack, remoteConfig.gameOverrides, userTier]);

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
        `Paket "${res.pack.title}" (${entry.voiceLabel}) diunduh ke IFP dan siap dimainkan offline.`,
      );
    } catch {
      setHubStatusMsg(
        'Gagal mengunduh paket Perpustakaan Bersama saat ini. Paket lokal tetap dapat dimainkan.',
      );
    } finally {
      setLibraryBusyId(null);
    }
  };

  return (
    <IFPTeachingStage
      stageTitle={`Pilihan Game · ${remoteConfig.appName}`}
      stageSubtitle={`Layar Mengajar Kelas · Paket ${TIER_LABELS[userTier]}`}
      teacherProfile={teacherProfile}
      isOnline={isOnline}
      childTouchZone={childTouchZone}
      onToggleChildTouchZone={onToggleChildTouchZone}
      onExitStage={onExitTeachingMode}
      exitLabel="Selesai Mengajar & Keluar"
      companionSpeakerEnabled={companionSpeakerEnabled}
      onToggleCompanionSpeaker={onToggleCompanionSpeaker}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        {(ifpSyncNotice || hubStatusMsg) && (
          <div
            role="status"
            data-testid="ifp-sync-notice"
            className="shrink-0 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs font-bold text-[#1E3A8A]"
          >
            {hubStatusMsg ?? ifpSyncNotice}
          </div>
        )}

        {/* Filter Strip (Single-line ergonomic controls >= 48px) */}
        <section className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D2DAE4] bg-white px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#3D4756] sm:text-sm">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filter Fase:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {PHASES.map((phase) => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => setPhaseFilter(phase)}
                  className={`sdp-pressable min-h-[48px] min-w-[48px] rounded-xl px-3 text-sm font-extrabold whitespace-nowrap ${
                    phaseFilter === phase
                      ? 'bg-[#0F1B2D] text-white'
                      : 'bg-[#F2F4F7] text-[#3D4756] hover:bg-[#E2E8F0]'
                  }`}
                >
                  {phase === 'ALL' ? 'Semua' : phase}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="hub-question-type-filter"
              className="text-xs font-bold text-[#3D4756] whitespace-nowrap sm:text-sm"
            >
              Tipe Soal:
            </label>
            <select
              id="hub-question-type-filter"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as QuestionType | 'ALL')
              }
              className="min-h-[48px] max-w-full rounded-xl border border-[#D2DAE4] bg-[#F8FAFC] px-3 text-sm font-bold text-[#151B26]"
            >
              <option value="ALL">Semua 6 Tipe Soal</option>
              {QUESTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {QUESTION_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Main 2-Column Split: Active Material Source (Left) + Registry-Driven Game Plugins (Right) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Bank Soal Guru & Bawaan vs Perpustakaan Bersama */}
          <section className="flex min-h-0 flex-col rounded-2xl border border-[#CBD5E1] bg-white p-4 lg:col-span-5">
            <div className="shrink-0 space-y-3 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-[#0B1324] md:text-lg">
                    Sumber Materi Mengajar
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Pilih paket soal untuk menyaring kecocokan game otomatis.
                  </p>
                </div>
                <Layers className="h-5 w-5 text-[#475569]" aria-hidden="true" />
              </div>

              <div
                role="tablist"
                aria-label="Sumber materi IFP"
                className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#E8EEF5] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={materialSource === 'mine'}
                  data-testid="ifp-source-mine-tab"
                  onClick={() => setMaterialSource('mine')}
                  className={`min-h-[44px] rounded-lg px-3 text-xs font-bold transition-colors ${
                    materialSource === 'mine'
                      ? 'bg-white text-[#0B1324] shadow-xs'
                      : 'text-[#475569] hover:text-[#0B1324]'
                  }`}
                >
                  Bank Saya &amp; Bawaan ({myAndBundledPacks.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={materialSource === 'library'}
                  data-testid="ifp-source-library-tab"
                  onClick={() => setMaterialSource('library')}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${
                    materialSource === 'library'
                      ? 'bg-white text-[#047857] shadow-xs'
                      : 'text-[#475569] hover:text-[#0B1324]'
                  }`}
                >
                  <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Perpustakaan Bersama</span>
                </button>
              </div>
            </div>

            {materialSource === 'mine' ? (
              <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
                {myAndBundledPacks.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#CBD5E1] p-4 text-center text-xs font-semibold text-[#475569]">
                    Tidak ada paket yang cocok dengan filter Fase/Tipe saat ini.
                  </p>
                ) : (
                  myAndBundledPacks.map((pack) => {
                    const selected = activePack?.id === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => onSelectPack(pack.id)}
                        aria-pressed={selected}
                        className={`sdp-pressable flex min-h-[68px] w-full min-w-0 flex-col justify-center rounded-2xl border-2 px-4 py-3 text-left ${
                          selected
                            ? 'border-[#1B4FD8] bg-[#EEF3FF]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]'
                        }`}
                      >
                        <div className="flex w-full min-w-0 items-center justify-between gap-2">
                          <span className="font-display truncate text-sm font-extrabold text-[#151B26] md:text-base">
                            {pack.title}
                          </span>
                          <span className="shrink-0 text-xs font-extrabold text-[#1B4FD8] tabular-nums">
                            Fase {pack.phase}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-[#5F6A7B]">
                          {pack.level} · {pack.subject} · {pack.itemCount} item ·{' '}
                          {pack.source === 'bundled'
                            ? 'Bawaan'
                            : pack.isIfpEphemeral
                              ? 'Sinkron Akun Guru'
                              : 'Kustom Lokal'}
                        </p>
                        {pack.voiceLabel && (
                          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] font-bold text-[#1B4FD8]">
                            <Mic className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{pack.voiceLabel}</span>
                          </p>
                        )}
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-[#5F6A7B]">
                          {pack.supportedTypes
                            .map((t) => QUESTION_TYPE_LABELS[t])
                            .join(' / ')}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <div
                className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1"
                data-testid="ifp-library-list"
              >
                {!isOnline && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-xs font-semibold text-[#92400E]">
                    <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Mode offline: menampilkan paket Perpustakaan Bersama yang
                      sudah terunduh di perangkat ini.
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
                      className={`flex min-h-[68px] w-full flex-col justify-center rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                        selected
                          ? 'border-[#047857] bg-[#ECFDF5]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-[#0B1324]">
                          {pack.title}
                        </span>
                        <span className="shrink-0 text-xs font-bold text-[#047857]">
                          Siap Offline
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#475569]">
                        Fase {pack.phase} · {pack.subject} · {pack.itemCount} item
                      </p>
                      {pack.voiceLabel && (
                        <p className="mt-1 flex items-center gap-1 text-xs font-bold text-[#1D4ED8]">
                          <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{pack.voiceLabel}</span>
                        </p>
                      )}
                    </button>
                  );
                })}

                {downloadableLibraryEntries.map((entry) => (
                  <div
                    key={entry.id}
                    data-testid={`ifp-online-library-${entry.id}`}
                    className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-[#0B1324]">
                          {entry.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#475569]">
                          Fase {entry.phase} · {entry.subject} ·{' '}
                          {entry.visibility === 'official'
                            ? 'Resmi SapaDidik'
                            : 'Kurasi Komunitas'}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs font-bold text-[#1D4ED8]">
                          <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{entry.voiceLabel}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`ifp-download-library-${entry.id}`}
                      disabled={libraryBusyId === entry.id}
                      onClick={() => void handleDownloadLibraryOnIfp(entry)}
                      className="mt-2.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-3 text-xs font-bold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                    >
                      <CloudDownload className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {libraryBusyId === entry.id
                          ? 'Mengunduh ke IFP...'
                          : 'Unduh & Pakai di IFP (Offline)'}
                      </span>
                    </button>
                  </div>
                ))}

                {cachedLibraryPacks.length === 0 &&
                  downloadableLibraryEntries.length === 0 && (
                    <p className="rounded-xl border border-dashed border-[#CBD5E1] p-4 text-center text-xs font-semibold text-[#475569]">
                      {isOnline
                        ? 'Tidak ada paket Perpustakaan Bersama yang cocok dengan filter ini.'
                        : 'Belum ada paket Perpustakaan Bersama yang terunduh di perangkat ini.'}
                    </p>
                  )}
              </div>
            )}
          </section>

          {/* Right: Registry-Driven Game Hub */}
          <section className="flex min-h-0 flex-col rounded-2xl border border-[#CBD5E1] bg-white p-4 lg:col-span-7">
            <div className="flex shrink-0 items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#0B1324] md:text-lg">
                  Pilihan Permainan Kelas ({resolvedPluginCards.length})
                </h2>
                <p className="text-xs text-[#475569]">
                  {activePack
                    ? `Kecocokan otomatis untuk paket: ${activePack.title} (${PHASE_LABELS[activePack.phase]})`
                    : 'Menampilkan seluruh permainan kelas yang siap dimainkan.'}
                </p>
              </div>
            </div>

            <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
              {resolvedPluginCards.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center">
                  <p className="text-base font-bold text-[#0B1324]">
                    Tidak ada modul yang cocok dengan filter saat ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPhaseFilter('ALL');
                      setTypeFilter('ALL');
                    }}
                    className="mt-3 min-h-[48px] rounded-xl bg-[#0B1324] px-4 py-2 text-sm font-bold text-white"
                  >
                    Tampilkan Semua Modul
                  </button>
                </div>
              ) : (
                resolvedPluginCards.map(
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
                        className={`flex flex-col justify-between gap-4 rounded-2xl border-2 p-5 transition-colors ${
                          resolved.status === 'coming_soon'
                            ? 'border-[#FDE68A] bg-[#FEF7E6]/50'
                            : resolved.isTierLocked
                              ? 'border-[#D2DAE4] bg-[#F8FAFC]'
                              : compatible
                                ? 'border-[#C7D7FE] bg-white hover:border-[#1B4FD8]'
                                : 'border-[#E2E8F0] bg-[#F8FAFC]'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#5F6A7B]">
                              Fase {resolved.supportedPhases.join(', ')} ·{' '}
                              {plugin.supportedQuestionTypes.length} tipe soal ·{' '}
                              Minimal {TIER_LABELS[resolved.minTier]}
                            </p>

                            {resolved.status === 'coming_soon' ? (
                              <span
                                data-testid={`plugin-coming-soon-${plugin.id}`}
                                className="flex items-center gap-1.5 text-xs font-extrabold text-[#B45309]"
                              >
                                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>Segera Hadir</span>
                              </span>
                            ) : resolved.isTierLocked ? (
                              <span
                                data-testid={`plugin-locked-${plugin.id}`}
                                className="flex items-center gap-1.5 text-xs font-extrabold text-[#B45309]"
                              >
                                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>
                                  Terkunci (Upgrade ke{' '}
                                  {TIER_LABELS[resolved.minTier]})
                                </span>
                              </span>
                            ) : (
                              <span
                                className={`flex items-center gap-1.5 text-xs font-extrabold ${
                                  compatible
                                    ? 'text-[#0F766E]'
                                    : 'text-[#B91C1C]'
                                }`}
                              >
                                {compatible ? (
                                  <CheckCircle2
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <XCircle
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>
                                  {compatible
                                    ? 'Cocok & Siap Dimainkan'
                                    : 'Tidak Cocok'}
                                </span>
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex items-start gap-4">
                            {resolved.iconType === 'svg' && svgIcon ? (
                              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#D2DAE4] bg-[#F8FAFC] p-2.5">
                                <img
                                  src={svgIcon.svgPath}
                                  alt=""
                                  aria-hidden="true"
                                  className="h-full w-full object-contain"
                                />
                              </div>
                            ) : resolved.iconType === 'url' &&
                              resolved.iconValue &&
                              isOnline ? (
                              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#D2DAE4] bg-[#F8FAFC] p-1.5">
                                <img
                                  src={resolved.iconValue}
                                  alt=""
                                  aria-hidden="true"
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-contain"
                                />
                              </div>
                            ) : (
                              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#D2DAE4] bg-[#EEF3FF] text-3xl">
                                <span aria-hidden="true">
                                  {resolved.iconValue || '🎯'}
                                </span>
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <h3 className="font-display text-xl font-extrabold text-[#151B26] md:text-2xl">
                                {resolved.title}
                              </h3>
                              <p className="mt-1 text-sm leading-relaxed text-[#3D4756]">
                                {resolved.description}
                              </p>
                              <p className="mt-1.5 text-xs font-semibold text-[#5F6A7B]">
                                {resolved.status === 'coming_soon'
                                  ? 'Modul sedang disiapkan dan akan segera tersedia untuk kelas Anda.'
                                  : resolved.isTierLocked
                                    ? `Memerlukan paket ${TIER_LABELS[resolved.minTier]} (paket Anda saat ini: ${TIER_LABELS[userTier]}).`
                                    : reason}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                          <span className="truncate text-xs font-semibold text-[#5F6A7B]">
                            Siap dipakai tanpa internet
                          </span>

                          {resolved.isTierLocked ? (
                            <div className="flex flex-wrap items-center gap-2">
                              {remoteConfig.checkoutUrl ? (
                                <a
                                  href={remoteConfig.checkoutUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  data-testid={`upgrade-plugin-${plugin.id}`}
                                  className="sdp-pressable inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-[#0F1B2D] px-5 text-sm font-extrabold text-white hover:bg-[#1E293B] whitespace-nowrap"
                                >
                                  <Lock
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    Upgrade ke {TIER_LABELS[resolved.minTier]}
                                  </span>
                                  <ExternalLink
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                </a>
                              ) : (
                                <span className="inline-flex min-h-[52px] items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF7E6] px-4 text-xs font-extrabold text-[#92400E]">
                                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <span>
                                    Terkunci · Aktifkan Lisensi{' '}
                                    {TIER_LABELS[resolved.minTier]} di Ruang Guru
                                  </span>
                                </span>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              data-testid={`launch-plugin-${plugin.id}`}
                              disabled={!canLaunchNow}
                              onClick={() => onLaunchPlugin(plugin)}
                              className={`sdp-pressable inline-flex items-center justify-center gap-2.5 rounded-2xl px-6 text-base font-extrabold whitespace-nowrap ${
                                childTouchZone ? 'min-h-[68px]' : 'min-h-[56px]'
                              } ${
                                canLaunchNow
                                  ? 'bg-[#1B4FD8] text-white hover:bg-[#163FB0]'
                                  : 'cursor-not-allowed bg-[#CBD5E1] text-[#64748B]'
                              }`}
                            >
                              {resolved.status === 'coming_soon' ? (
                                <>
                                  <Clock
                                    className="h-5 w-5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>Segera Hadir</span>
                                </>
                              ) : (
                                <>
                                  <Play
                                    className="h-5 w-5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>Mulai Bermain</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  },
                )
              )}

              {/* Warm teacher-friendly roadmap note */}
              <div className="rounded-xl border border-dashed border-[#D2DAE4] bg-[#F8FAFC] px-4 py-3 text-xs leading-relaxed text-[#5F6A7B]">
                Permainan belajar baru untuk semua kelas dan fase akan terus
                hadir secara bertahap dan langsung cocok dengan bank soal Anda.
              </div>
            </div>
          </section>
        </div>
      </div>
    </IFPTeachingStage>
  );
};
