import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  Clock,
  Compass,
  ExternalLink,
  Gamepad2,
  KeyRound,
  Link2,
  Lock,
  LogIn,
  Megaphone,
  Monitor,
  QrCode,
  RotateCcw,
  Search,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import type {UserRole} from '../core/auth/licenseGrace';
import {canAccessTeacherWorkspace} from '../core/auth/roleLogic';
import type {GamePlayStatsMap} from '../core/config/gameCatalogLogic';
import type {AppRemoteConfig} from '../core/config/remoteConfig';
import {
  EDUCATION_LEVELS,
  EDUCATION_LEVEL_LABELS,
  TIER_LABELS,
  resolveGameCatalogItem,
  type EducationLevel,
  type ResolvedGameCatalogItem,
  type SubscriptionTier,
} from '../core/config/tierLogic';
import {gamePluginRegistry} from '../core/registry/pluginRegistry';
import type {GamePluginDefinition} from '../core/registry/types';
import type {LocalTeacherProfile} from '../core/storage/schema';
import {resolveLocalSvgAsset} from '../design/localShapes';
import {AnimatedGameSceneThumbnail} from './AnimatedGameSceneThumbnail';
import {ComingSoonShowcaseModal} from './ComingSoonShowcaseModal';
import {GatewayHeroSpotlight} from './GatewayHeroSpotlight';
import {
  getGameCategoryMeta,
  type HomeGameCategoryMeta,
} from './homeCatalogHelpers';
import {
  SHOWCASE_FILTER_LABELS,
  SHOWCASE_FILTER_TABS,
  filterShowcaseCatalog,
  type ShowcaseFilterTab,
  type ShowcaseRoadmapGame,
} from './showcaseGamesCatalog';

export type HomeFeatureIntent =
  | 'ruang_guru'
  | 'ai_builder'
  | 'bank_soal'
  | 'perpustakaan'
  | 'langganan'
  | 'login';

interface ModeGatewayScreenProps {
  remoteConfig: AppRemoteConfig;
  teacherProfile: LocalTeacherProfile;
  isAuthenticated: boolean;
  userRole?: UserRole;
  userTier: SubscriptionTier;
  isOnline: boolean;
  isRootAdmin: boolean;
  packCount: number;
  totalQuestionCount: number;
  pluginCount: number;
  playStats?: GamePlayStatsMap;
  onEnterTeacherPrep: () => void;
  onEnterIFPGate: () => void;
  onQuickPlayPlugin?: (plugin: GamePluginDefinition) => void;
  onOpenFeature?: (intent: HomeFeatureIntent) => void;
}

const SHORT_TIER_NAME: Record<SubscriptionTier, string> = {
  free: 'Gratis',
  plus: 'Plus',
  pro: 'Pro',
  platinum: 'Platinum',
};

function formatEducationLevelsSummary(
  levels: readonly EducationLevel[],
): string {
  if (levels.length === 0) return 'Semua Jenjang';
  if (levels.length === EDUCATION_LEVELS.length) return 'PAUD – SMA';
  return levels.map((lvl) => EDUCATION_LEVEL_LABELS[lvl]).join(', ');
}

function renderCategoryIcon(kind: HomeGameCategoryMeta['iconKind']) {
  if (kind === 'teams') {
    return <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (kind === 'link') {
    return <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (kind === 'compass') {
    return <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  return <Monitor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

/**
 * Etalase Game Publik bergaya CrazyGames:
 * - Bagian Atas: "Siap Dimainkan" menampilkan tepat 6 game aktif terdaftar dalam grid seimbang 3×2 (Desktop/IFP).
 * - Bagian Bawah: "Segera Hadir (Dalam Pengembangan)" menampilkan 15 game roadmap dari manifest terpisah (auto-promosi bila rilis).
 * - Sandbox disembunyikan dari katalog publik dan dipindahkan aman ke Pengaturan.
 * - Thumbnail 16:9 beranimasi 60fps tanpa teks deskripsi terpotong ("...") pada kartu.
 */
export const ModeGatewayScreen: React.FC<ModeGatewayScreenProps> = ({
  remoteConfig,
  isAuthenticated,
  userRole = 'teacher',
  userTier,
  isOnline,
  isRootAdmin,
  packCount,
  totalQuestionCount,
  playStats = {},
  onEnterTeacherPrep,
  onEnterIFPGate,
  onQuickPlayPlugin,
  onOpenFeature,
}) => {
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [failedCardIcons, setFailedCardIcons] = useState<
    Record<string, boolean>
  >({});
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [tabFilter, setTabFilter] = useState<ShowcaseFilterTab>('all');
  const [educationLevelFilter, setEducationLevelFilter] = useState<
    EducationLevel | 'all'
  >('all');
  const [lockedModalPlugin, setLockedModalPlugin] = useState<{
    title: string;
    minTier: SubscriptionTier;
    plugin?: GamePluginDefinition;
  } | null>(null);
  const [selectedComingSoonGame, setSelectedComingSoonGame] =
    useState<ShowcaseRoadmapGame | null>(null);

  const brandSvgAsset =
    remoteConfig.logoType === 'svg'
      ? resolveLocalSvgAsset(remoteConfig.logoValue)
      : null;

  const allRegisteredPlugins = useMemo(() => gamePluginRegistry.getAll(), []);
  const registeredPluginIds = useMemo(
    () => allRegisteredPlugins.map((p) => p.id),
    [allRegisteredPlugins],
  );

  const resolvedCatalogItems = useMemo<ResolvedGameCatalogItem[]>(() => {
    return allRegisteredPlugins.map((plugin, idx) => {
      const rawOverride = remoteConfig.gameOverrides[plugin.id];
      return resolveGameCatalogItem({
        plugin,
        override: rawOverride,
        userTier,
        isRootAdmin,
        isPackCompatible: true,
        fallbackOrder: (idx + 1) * 10,
      });
    });
  }, [allRegisteredPlugins, remoteConfig.gameOverrides, userTier, isRootAdmin]);

  const showStatsStrip = Boolean(remoteConfig.showcaseStatsStripEnabled);
  const showFiltersToolbar = Boolean(remoteConfig.showcaseFiltersEnabled);
  const showShowcaseFootnote = remoteConfig.showcaseFootnoteEnabled !== false;
  const effectiveTabFilter: ShowcaseFilterTab = showFiltersToolbar
    ? tabFilter
    : 'all';
  const effectiveEducationLevelFilter: EducationLevel | 'all' =
    showFiltersToolbar ? educationLevelFilter : 'all';

  const catalogResult = useMemo(
    () =>
      filterShowcaseCatalog({
        activeCatalogItems: resolvedCatalogItems,
        registeredPluginIds,
        tabFilter: effectiveTabFilter,
        educationLevel: effectiveEducationLevelFilter,
        playStats,
        searchQuery,
      }),
    [
      resolvedCatalogItems,
      registeredPluginIds,
      effectiveTabFilter,
      effectiveEducationLevelFilter,
      playStats,
      searchQuery,
    ],
  );

  const handleFeatureAction = (intent: HomeFeatureIntent) => {
    if (onOpenFeature) {
      onOpenFeature(intent);
      return;
    }
    onEnterTeacherPrep();
  };

  const handleCardPlayClick = (resolved: ResolvedGameCatalogItem) => {
    if (resolved.status === 'coming_soon') return;
    if (resolved.isTierLocked) {
      setLockedModalPlugin({
        title: resolved.title,
        minTier: resolved.minTier,
        plugin: resolved.plugin,
      });
      return;
    }
    if (onQuickPlayPlugin) {
      onQuickPlayPlugin(resolved.plugin);
      return;
    }
    onEnterIFPGate();
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setTabFilter('all');
    setEducationLevelFilter('all');
  };

  const showLoginButton = !isAuthenticated;
  const isTeacherRole = canAccessTeacherWorkspace(userRole);
  const trimmedSearch = searchQuery.trim();
  const isMobileSearchExpanded = mobileSearchOpen || searchQuery.length > 0;

  const baselineCatalogSummary = useMemo(() => {
    const readyList = filterShowcaseCatalog({
      activeCatalogItems: resolvedCatalogItems,
      registeredPluginIds,
      tabFilter: 'ready',
      educationLevel: 'all',
      playStats,
      searchQuery: '',
    }).activeGames;

    const comingSoonList = filterShowcaseCatalog({
      activeCatalogItems: resolvedCatalogItems,
      registeredPluginIds,
      tabFilter: 'coming_soon',
      educationLevel: 'all',
      playStats,
      searchQuery: '',
    }).comingSoonGames;

    const featured =
      readyList.find((item) => item.plugin.id === 'millionaire_quiz_premium') ??
      readyList[0] ??
      null;

    return {
      featured,
      readyCount: readyList.length,
      comingSoonCount: comingSoonList.length,
    };
  }, [resolvedCatalogItems, registeredPluginIds, playStats]);

  const headerCountText = trimmedSearch
    ? `${catalogResult.totalVisibleCount} hasil pencarian`
    : catalogResult.activeGames.length > 0 &&
        catalogResult.comingSoonGames.length > 0
      ? `${catalogResult.totalVisibleCount} game (${catalogResult.activeGames.length} siap main)`
      : `${catalogResult.totalVisibleCount} permainan`;

  return (
    <div
      data-testid="mode-gateway"
      className="flex min-h-dvh flex-col bg-[#F7F6F2] text-[#151B26]"
    >
      {/* Clean Header: Brand + Inline/Expandable Search + Masuk/Daftar (or Ruang Guru) */}
      <header className="sticky top-0 z-20 border-b border-[#E6E3DB] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 px-3 py-2 sm:flex sm:flex-nowrap sm:justify-between sm:gap-6 sm:px-6 sm:py-3">
          {/* Zone 1: Brand Wordmark */}
          <div className="order-1 flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-base sm:h-10 sm:w-10 sm:text-lg">
              {remoteConfig.logoType === 'url' &&
              remoteConfig.logoValue &&
              !logoImgFailed ? (
                <img
                  src={remoteConfig.logoValue}
                  alt={remoteConfig.appName}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : brandSvgAsset ? (
                <img
                  src={brandSvgAsset.svgPath}
                  alt={remoteConfig.appName}
                  className="h-5 w-5 object-contain"
                />
              ) : (
                <span aria-hidden="true">{remoteConfig.logoValue || '🎓'}</span>
              )}
            </div>
            <div className="min-w-0">
              <span
                data-testid="gateway-brand-wordmark"
                className="block truncate font-display text-sm font-extrabold leading-tight tracking-tight text-[#151B26] whitespace-nowrap sm:text-lg"
              >
                {remoteConfig.appName}
              </span>
              <span className="hidden truncate text-[11px] font-medium text-[#5F6A7B] sm:block">
                Permainan Kelas Interaktif
              </span>
            </div>
          </div>

          {/* Zone 2: Responsive Search Input (Always visible on sm+; expandable full-width row on mobile) */}
          <div
            className={`order-3 col-span-2 w-full sm:order-2 sm:block sm:max-w-sm sm:flex-1 md:max-w-md ${
              isMobileSearchExpanded ? 'block' : 'hidden'
            }`}
          >
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 text-[#6B7280]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari game..."
                aria-label="Cari permainan"
                data-testid="home-search-input"
                className="h-10 w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] pl-9 pr-9 text-sm font-medium text-[#151B26] placeholder:text-[#6B7280] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  data-testid="home-search-clear"
                  aria-label="Hapus pencarian"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-lg text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Zone 3: Mobile Search Toggle + Primary Auth / Workspace Action */}
          <div className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3 sm:gap-2">
            <button
              type="button"
              data-testid="mobile-search-toggle-btn"
              aria-expanded={isMobileSearchExpanded}
              aria-label={
                isMobileSearchExpanded ? 'Tutup pencarian' : 'Cari game'
              }
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              className={`sdp-pressable flex h-11 w-11 items-center justify-center rounded-xl border transition-colors sm:hidden ${
                isMobileSearchExpanded
                  ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                  : 'border-[#DFDCD4] bg-[#F9F8F5] text-[#3D4756] hover:bg-[#EFECE6]'
              }`}
            >
              {isMobileSearchExpanded && searchQuery.length === 0 ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-testid="gateway-enter-teacher-btn"
              onClick={() =>
                handleFeatureAction(
                  showLoginButton
                    ? 'login'
                    : isTeacherRole
                      ? 'ruang_guru'
                      : 'login',
                )
              }
              className={`sdp-pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 sm:min-h-[42px] sm:px-4 sm:text-sm ${
                showLoginButton
                  ? 'bg-[#151B26] text-white hover:bg-[#1E293B]'
                  : 'border border-[#C7D7FE] bg-[#EEF3FF] text-[#1B4FD8] hover:bg-[#E0E9FF]'
              }`}
            >
              {showLoginButton ? (
                <>
                  <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Masuk / Daftar</span>
                </>
              ) : (
                <>
                  <UserCircle2
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{isTeacherRole ? 'Ruang Guru' : 'Profil Saya'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Showcase Catalog */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6 sm:py-6">
        {/* Optional Root Admin Announcement Banner */}
        {remoteConfig.announcementEnabled &&
          remoteConfig.announcementMessage.trim().length > 0 && (
            <div
              data-testid="gateway-announcement-banner"
              className={`mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
                remoteConfig.announcementTone === 'warning'
                  ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                  : remoteConfig.announcementTone === 'success'
                    ? 'border-[#99F6E4] bg-[#ECFAF8] text-[#115E59]'
                    : 'border-[#BFDBFE] bg-[#EEF3FF] text-[#1E3A8A]'
              }`}
            >
              <Megaphone
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                {remoteConfig.announcementTitle.trim() && (
                  <p className="font-bold">{remoteConfig.announcementTitle}</p>
                )}
                <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
                  {remoteConfig.announcementMessage}
                </p>
              </div>
            </div>
          )}

        {/* Featured Hero Spotlight + Optional Value Strip */}
        <GatewayHeroSpotlight
          featuredItem={baselineCatalogSummary.featured}
          readyGameCount={baselineCatalogSummary.readyCount}
          comingSoonCount={baselineCatalogSummary.comingSoonCount}
          packCount={packCount}
          totalQuestionCount={totalQuestionCount}
          isOnline={isOnline}
          showValueStrip={showStatsStrip}
          onPlayFeatured={handleCardPlayClick}
        />

        {/* Section Header + Combined Filter Toolbar */}
        <section aria-label="Etalase Permainan Edukasi" className="pb-8">
          {showFiltersToolbar && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="font-display text-xl font-extrabold tracking-tight text-[#151B26] [text-wrap:balance] sm:text-2xl">
                    Etalase Permainan Edukasi
                  </h2>
                  <p
                    data-testid="home-games-count"
                    className="text-xs font-semibold text-[#5F6A7B] tabular-nums sm:text-sm"
                  >
                    {headerCountText}
                  </p>
                </div>
              </div>

              {/* Filter Toolbar: Status/Category/License Tabs + PAUD-SMA Education Level Control */}
              <div className="mt-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                {/* Row 1: Showcase Status, Category & License Tabs */}
                <div
                  role="tablist"
                  aria-label="Filter status, kategori, dan lisensi game"
                  data-testid="home-sort-filter-bar"
                  className="-mx-4 flex items-center gap-1 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0 sm:pb-0"
                >
                  <div className="inline-flex items-center gap-1 rounded-xl bg-[#EFECE6] p-1">
                    {SHOWCASE_FILTER_TABS.map((key) => {
                      const active = tabFilter === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          data-testid={`home-filter-${key}`}
                          onClick={() => setTabFilter(key)}
                          className={`min-h-[36px] rounded-lg px-3 text-xs font-bold whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-white text-[#151B26] shadow-xs'
                              : 'bg-transparent text-[#5F6A7B] hover:text-[#151B26]'
                          }`}
                        >
                          {SHOWCASE_FILTER_LABELS[key]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 2: Education Level Filter (Semua, PAUD, SD, SMP, SMA) */}
                <div
                  role="group"
                  aria-label="Filter jenjang pendidikan"
                  data-testid="home-level-filter-bar"
                  className="flex items-center gap-2"
                >
                  <span className="shrink-0 text-xs font-semibold text-[#5F6A7B]">
                    Jenjang
                  </span>
                  <div className="inline-flex items-center gap-1 overflow-x-auto rounded-xl bg-[#EFECE6] p-1">
                    <button
                      type="button"
                      aria-pressed={educationLevelFilter === 'all'}
                      data-testid="home-level-all"
                      onClick={() => setEducationLevelFilter('all')}
                      className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                        educationLevelFilter === 'all'
                          ? 'bg-white text-[#151B26] shadow-xs'
                          : 'bg-transparent text-[#5F6A7B] hover:text-[#151B26]'
                      }`}
                    >
                      Semua
                    </button>
                    {EDUCATION_LEVELS.map((level) => {
                      const active = educationLevelFilter === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          aria-pressed={active}
                          data-testid={`home-level-${level}`}
                          onClick={() => setEducationLevelFilter(level)}
                          className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-white text-[#151B26] shadow-xs'
                              : 'bg-transparent text-[#5F6A7B] hover:text-[#151B26]'
                          }`}
                        >
                          {EDUCATION_LEVEL_LABELS[level]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Empty State if both sections return 0 cards */}
          {catalogResult.totalVisibleCount === 0 ? (
            <div
              data-testid="home-empty-state"
              className="mt-6 rounded-2xl border border-[#DFDCD4] bg-white px-6 py-12 text-center"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7F6F2] text-[#5F6A7B]">
                <Gamepad2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-3 font-display text-base font-extrabold text-[#151B26]">
                {trimmedSearch
                  ? `Tidak ada game yang cocok dengan "${trimmedSearch}"`
                  : 'Belum ada permainan untuk filter ini'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#5F6A7B] sm:text-sm">
                {trimmedSearch
                  ? 'Coba kata kunci lain atau tampilkan semua permainan yang tersedia.'
                  : educationLevelFilter !== 'all'
                    ? `Belum ada permainan ${EDUCATION_LEVEL_LABELS[educationLevelFilter]} pada kategori ${SHOWCASE_FILTER_LABELS[tabFilter]}.`
                    : `Belum ada permainan pada kategori ${SHOWCASE_FILTER_LABELS[tabFilter]}.`}
              </p>
              <button
                type="button"
                data-testid="home-reset-filters-btn"
                onClick={handleResetFilters}
                className="sdp-pressable mt-4 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0] sm:text-sm"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Tampilkan Semua Game</span>
              </button>
            </div>
          ) : (
            <div
              className={`${showFiltersToolbar ? 'mt-6' : 'mt-1'} space-y-10`}
            >
              {/* SECTION 1 (TOP): SIAP DIMAINKAN — HP 1-col list | Tablet 2-col horizontal | Laptop/IFP 3-4 col vertical */}
              {catalogResult.activeGames.length > 0 && (
                <section
                  aria-label="Siap Dimainkan"
                  data-testid="showcase-ready-section"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h2 className="font-display text-lg font-extrabold tracking-tight text-[#151B26] sm:text-xl">
                        Siap Dimainkan
                      </h2>
                      <span className="text-xs font-bold text-[#0F766E] tabular-nums sm:text-sm">
                        {catalogResult.activeGames.length} Game
                      </span>
                    </div>

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        data-testid="toolbar-enter-ifp-btn"
                        onClick={onEnterIFPGate}
                        title="Papan Sekolah (QR)"
                        aria-label="Papan Sekolah (QR)"
                        className="peer sdp-pressable inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#C7D7FE] bg-[#EEF3FF] text-[#1B4FD8] hover:bg-[#E0E9FF] sm:h-auto sm:min-h-[40px] sm:w-auto sm:gap-2 sm:px-3.5 sm:text-xs sm:font-extrabold whitespace-nowrap"
                      >
                        <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">
                          Papan Sekolah (QR)
                        </span>
                      </button>
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute right-0 bottom-full mb-1.5 whitespace-nowrap rounded-lg bg-[#151B26] px-2.5 py-1 text-[11px] font-bold text-white opacity-0 shadow-sm transition-opacity peer-hover:opacity-100 peer-focus-visible:opacity-100 sm:hidden"
                      >
                        Papan Sekolah (QR)
                      </span>
                    </div>
                  </div>

                  <div
                    data-testid="home-game-grid"
                    className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4"
                  >
                    {catalogResult.activeGames.map((resolved) => {
                      const {plugin} = resolved;
                      const svgIcon =
                        resolved.iconType === 'svg'
                          ? resolveLocalSvgAsset(resolved.iconValue)
                          : null;
                      const isComingSoon = resolved.status === 'coming_soon';
                      const iconUrlFailed = Boolean(
                        failedCardIcons[plugin.id],
                      );
                      const categoryMeta = getGameCategoryMeta(plugin);
                      const hasCustomUrlBanner =
                        resolved.iconType === 'url' &&
                        Boolean(resolved.iconValue) &&
                        !iconUrlFailed;

                      return (
                        <button
                          key={plugin.id}
                          type="button"
                          disabled={isComingSoon}
                          data-testid={`home-game-card-${plugin.id}`}
                          onClick={() => handleCardPlayClick(resolved)}
                          className={`sdp-showcase-card group sdp-pressable flex flex-row items-center gap-3 rounded-2xl border bg-white p-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] sm:items-stretch sm:gap-3 sm:p-3 lg:flex-col lg:gap-0 lg:p-3.5 ${
                            isComingSoon
                              ? 'cursor-not-allowed border-[#E6E3DB] opacity-75'
                              : 'border-[#DFDCD4] hover:-translate-y-0.5 hover:border-[#1B4FD8]/50 hover:shadow-sm'
                          }`}
                        >
                          {/* 16:9 Animated Action Scene Thumbnail */}
                          <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl border border-[#EFECE6] bg-[#F7F6F2] sm:w-32 md:w-36 lg:w-full">
                            {hasCustomUrlBanner ? (
                              <img
                                src={resolved.iconValue}
                                alt={resolved.title}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedCardIcons((prev) => ({
                                    ...prev,
                                    [plugin.id]: true,
                                  }))
                                }
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                              />
                            ) : svgIcon ? (
                              <div className="flex h-full w-full items-center justify-center bg-[#F4F7FC]">
                                <img
                                  src={svgIcon.svgPath}
                                  alt={resolved.title}
                                  className="h-14 w-14 object-contain sm:h-16 sm:w-16 lg:h-20 lg:w-20"
                                />
                              </div>
                            ) : (
                              <AnimatedGameSceneThumbnail
                                gameId={plugin.id}
                                category={plugin.category}
                                fallbackEmoji={resolved.iconValue || '🎮'}
                              />
                            )}
                          </div>

                          {/* Card Body + Bottom Metadata & Action */}
                          <div className="flex min-w-0 flex-1 flex-col justify-between lg:px-0.5 lg:pt-3">
                            <div className="min-w-0">
                              {/* Clean unboxed metadata kicker (zero pill clutter) */}
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-bold">
                                <span
                                  className="inline-flex items-center gap-1"
                                  style={{color: categoryMeta.textHex}}
                                >
                                  {renderCategoryIcon(categoryMeta.iconKind)}
                                  <span>{categoryMeta.label}</span>
                                </span>
                                {resolved.isNew && (
                                  <>
                                    <span
                                      aria-hidden="true"
                                      className="text-[#94A3B8]"
                                    >
                                      ·
                                    </span>
                                    <span className="text-[#0F766E]">Baru</span>
                                  </>
                                )}
                              </div>

                              <h3 className="mt-1 line-clamp-2 font-display text-[15px] font-extrabold leading-snug text-[#151B26] group-hover:text-[#1B4FD8] sm:text-base lg:mt-1.5 lg:text-[17px]">
                                {resolved.title}
                              </h3>

                              {/* Mobile & Tablet sub-metadata */}
                              <p className="mt-1 truncate text-[11px] font-medium text-[#5F6A7B] lg:hidden">
                                {formatEducationLevelsSummary(
                                  resolved.educationLevels,
                                )}{' '}
                                ·{' '}
                                <span
                                  className={
                                    resolved.minTier === 'free'
                                      ? 'font-semibold text-[#0F766E]'
                                      : 'font-semibold text-[#1B4FD8]'
                                  }
                                >
                                  {SHORT_TIER_NAME[resolved.minTier]}
                                </span>
                              </p>
                            </div>

                            {/* Tablet inline CTA + Desktop/IFP bottom footer row */}
                            <div className="hidden sm:mt-2 sm:flex sm:items-center sm:justify-between sm:gap-2 lg:mt-3 lg:border-t lg:border-[#EFECE6] lg:pt-3">
                              <div className="hidden min-w-0 items-center gap-1.5 text-xs font-medium text-[#5F6A7B] lg:flex">
                                <span className="truncate">
                                  {formatEducationLevelsSummary(
                                    resolved.educationLevels,
                                  )}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    resolved.minTier === 'free'
                                      ? 'font-semibold text-[#0F766E]'
                                      : 'font-semibold text-[#1B4FD8]'
                                  }
                                >
                                  {SHORT_TIER_NAME[resolved.minTier]}
                                </span>
                              </div>

                              {resolved.isTierLocked ? (
                                <span
                                  data-testid={`home-locked-plugin-${plugin.id}`}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FEF7E6] px-2.5 py-1.5 text-xs font-bold text-[#B45309] whitespace-nowrap"
                                >
                                  <Lock
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {SHORT_TIER_NAME[resolved.minTier]}
                                  </span>
                                </span>
                              ) : isComingSoon ? (
                                <span className="shrink-0 text-xs font-semibold text-[#5F6A7B] whitespace-nowrap">
                                  Segera Hadir
                                </span>
                              ) : (
                                <span
                                  data-testid={`home-play-plugin-${plugin.id}`}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 py-1.5 text-xs font-extrabold text-[#151B26] transition-colors group-hover:border-[#1B4FD8] group-hover:bg-[#1B4FD8] group-hover:text-white whitespace-nowrap"
                                >
                                  <span>Main</span>
                                  <ArrowRight
                                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                                    aria-hidden="true"
                                  />
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Mobile (<640px) compact 44x44px tap action so title never clips at 360px */}
                          <div className="flex shrink-0 items-center sm:hidden">
                            {resolved.isTierLocked ? (
                              <span
                                aria-label={`Terkunci (${SHORT_TIER_NAME[resolved.minTier]})`}
                                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF7E6] text-[#B45309]"
                              >
                                <Lock
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </span>
                            ) : (
                              <span
                                aria-hidden="true"
                                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#1B4FD8] transition-colors group-hover:bg-[#1B4FD8] group-hover:text-white"
                              >
                                <ArrowRight className="h-4 w-4" />
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* SECTION 2 (BOTTOM): 15 GAME ROADMAP SEGERA HADIR (Auto-Promoted bila rilis) */}
              {catalogResult.comingSoonGames.length > 0 && (
                <section
                  aria-label="Segera Hadir (Dalam Pengembangan)"
                  data-testid="showcase-coming-soon-section"
                  className={
                    catalogResult.activeGames.length > 0
                      ? 'border-t border-[#E6E3DB] pt-8'
                      : ''
                  }
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-display text-lg font-extrabold tracking-tight text-[#151B26] sm:text-xl">
                        Segera Hadir (Dalam Pengembangan)
                      </h2>
                      <span className="text-xs font-bold text-[#B45309] tabular-nums sm:text-sm">
                        {catalogResult.comingSoonGames.length} Game
                      </span>
                    </div>
                    <span className="text-xs font-medium text-[#5F6A7B]">
                      Ketuk kartu untuk melihat konsep permainan
                    </span>
                  </div>

                  <div
                    data-testid="home-coming-soon-grid"
                    className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4"
                  >
                    {catalogResult.comingSoonGames.map((game) => (
                      <button
                        key={game.gameId}
                        type="button"
                        data-testid={`home-coming-soon-card-${game.gameId}`}
                        onClick={() => setSelectedComingSoonGame(game)}
                        className="sdp-showcase-card group sdp-pressable flex flex-row items-center gap-3 rounded-2xl border border-[#E6E3DB] bg-white/95 p-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#D97706]/50 hover:bg-white hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] sm:items-stretch sm:gap-3 sm:p-3 lg:flex-col lg:gap-0 lg:p-3.5"
                      >
                        {/* 16:9 Animated Roadmap Scene Thumbnail */}
                        <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl border border-[#EFECE6] bg-[#F7F6F2] sm:w-32 md:w-36 lg:w-full">
                          <AnimatedGameSceneThumbnail gameId={game.gameId} />
                        </div>

                        {/* Clean Unboxed Metadata + Bold Title */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between lg:px-0.5 lg:pt-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-bold">
                              <span style={{color: game.badgeTextHex}}>
                                {game.categoryLabel}
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-[#94A3B8]"
                              >
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 text-[#B45309]">
                                <Clock
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Segera Hadir</span>
                              </span>
                              {!game.needsQuestionPack && (
                                <>
                                  <span
                                    aria-hidden="true"
                                    className="hidden text-[#94A3B8] sm:inline"
                                  >
                                    ·
                                  </span>
                                  <span className="hidden text-[#0F766E] sm:inline">
                                    Tanpa Paket Soal
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="mt-1 line-clamp-2 font-display text-[15px] font-extrabold leading-snug text-[#151B26] group-hover:text-[#1B4FD8] sm:text-base lg:mt-1.5 lg:text-[17px]">
                              {game.title}
                            </h3>

                            <p className="mt-1 truncate text-[11px] font-medium text-[#5F6A7B] lg:hidden">
                              {formatEducationLevelsSummary(
                                game.educationLevels,
                              )}
                            </p>
                          </div>

                          {/* Tablet & Desktop/IFP Bottom Metadata + Info Cue */}
                          <div className="hidden sm:mt-2 sm:flex sm:items-center sm:justify-between sm:gap-2 lg:mt-3 lg:border-t lg:border-[#EFECE6] lg:pt-3 text-xs">
                            <span className="hidden truncate font-medium text-[#5F6A7B] lg:inline">
                              {formatEducationLevelsSummary(
                                game.educationLevels,
                              )}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-bold text-[#5F6A7B] group-hover:text-[#1B4FD8] whitespace-nowrap">
                              <span>Info Konsep</span>
                              <ArrowRight
                                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                        </div>

                        {/* Mobile 44x44px Info Cue */}
                        <div className="flex shrink-0 items-center sm:hidden">
                          <span
                            aria-hidden="true"
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF7E6] text-[#B45309] transition-colors group-hover:bg-[#F59E0B] group-hover:text-[#0F1B2D]"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </section>

        {/* Quiet Utility Footer */}
        <footer className="mt-auto border-t border-[#E6E3DB] pt-5 text-xs text-[#5F6A7B]">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <button
              type="button"
              data-testid="gateway-enter-ifp-btn"
              onClick={onEnterIFPGate}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#3D4756] hover:text-[#151B26]"
            >
              <QrCode className="h-3.5 w-3.5 text-[#1B4FD8]" aria-hidden="true" />
              <span>Papan Sekolah (QR)</span>
            </button>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                data-testid="home-license-link"
                onClick={() => handleFeatureAction('langganan')}
                className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#3D4756] hover:text-[#151B26]"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Aktivasi Lisensi</span>
              </button>

              {remoteConfig.whatsappCsUrl && (
                <a
                  href={remoteConfig.whatsappCsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1 font-semibold text-[#1B4FD8] hover:underline"
                >
                  <span>Bantuan WA</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {showShowcaseFootnote && (
            <p
              data-testid="showcase-developer-footnote"
              className="mt-3 border-t border-[#EFECE6] pt-3 text-center text-[11px] leading-relaxed text-[#5F6A7B]"
            >
              <span>
                Dikembangkan oleh SapaDidik, By. Amin Mustofa, S.Pd.I • WA.{' '}
              </span>
              <a
                href="https://wa.me/6281279260055"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="showcase-developer-wa-link"
                className="font-semibold text-[#1B4FD8] underline-offset-2 hover:underline"
              >
                081279260055
              </a>
            </p>
          )}
        </footer>
      </main>

      {/* Info Modal for 15 "Segera Hadir" Roadmap Games */}
      <ComingSoonShowcaseModal
        game={selectedComingSoonGame}
        onClose={() => setSelectedComingSoonGame(null)}
      />

      {/* Contextual License Upgrade Modal for Tier-Locked Active Games */}
      {lockedModalPlugin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Lisensi dibutuhkan"
          data-testid="home-license-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLockedModalPlugin(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DFDCD4] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E6] text-[#B45309]">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#151B26]">
                    Buka Permainan Ini
                  </h2>
                  <p className="text-xs font-semibold text-[#5F6A7B]">
                    {lockedModalPlugin.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLockedModalPlugin(null)}
                aria-label="Tutup"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#3D4756]">
              Permainan ini termasuk dalam paket{' '}
              <strong className="text-[#151B26]">
                {TIER_LABELS[lockedModalPlugin.minTier]}
              </strong>
              . Jika Anda sudah memiliki Kode Aktivasi lisensi, silakan masukkan
              sekarang untuk langsung membukanya.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="license-modal-activate-btn"
                onClick={() => {
                  setLockedModalPlugin(null);
                  handleFeatureAction('langganan');
                }}
                className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-sm font-extrabold text-white hover:bg-[#163FB0]"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Masukkan Kode Lisensi</span>
              </button>

              {remoteConfig.checkoutUrl && (
                <a
                  href={remoteConfig.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="license-modal-buy-btn"
                  className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 text-sm font-bold text-[#151B26] hover:bg-[#F9F8F5]"
                >
                  <span>
                    Beli Lisensi {TIER_LABELS[lockedModalPlugin.minTier]}
                  </span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}

              {lockedModalPlugin.plugin?.id === 'tug_of_war_premium' &&
                onQuickPlayPlugin && (
                  <button
                    type="button"
                    data-testid="license-modal-preview-lobby-btn"
                    onClick={() => {
                      const previewPlugin = lockedModalPlugin.plugin;
                      setLockedModalPlugin(null);
                      if (previewPlugin) {
                        onQuickPlayPlugin(previewPlugin);
                      }
                    }}
                    className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF7E6] px-4 text-sm font-bold text-[#B45309] hover:bg-[#FEF3C7]"
                  >
                    <span>Lihat Pratinjau Lobi &amp; Arena</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
