import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CreditCard,
  ExternalLink,
  FileCode2,
  Gamepad2,
  HardDrive,
  Home,
  KeyRound,
  Library,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MonitorPlay,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  QrCode,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {resolveLocalSvgAsset} from '../design/localShapes';
import {
  RootAdminDashboard,
  type AdminSubTab,
} from '../core/admin/RootAdminDashboard';
import {TeacherAccountPanel} from '../core/auth/TeacherAccountPanel';
import {
  signOutTeacher,
  type RegisteredDeviceRecord,
} from '../core/auth/authService';
import type {
  LicenseEvaluation,
  SignedLicensePayload,
} from '../core/auth/licenseGrace';
import {SharedLibraryPanel} from '../core/cloud/SharedLibraryPanel';
import type {AppRemoteConfig} from '../core/config/remoteConfig';
import {TIER_LABELS} from '../core/config/tierLogic';
import {PWAInstallButton} from '../core/pwa/PWAInstallButton';
import type {PWAUpdateState} from '../core/pwa/usePWAUpdate';
import {BankSoalManager} from '../core/questions/ui/BankSoalManager';
import {
  formatStorageBytes,
  type PersistentStorageStatus,
} from '../core/storage/persistence';
import {
  PHASE_LABELS,
  type DevicePreferences,
  type EducationPhase,
  type LocalTeacherProfile,
  type QuestionPackRecord,
  type StoreCounts,
} from '../core/storage/schema';
import {InspectorPanel, type InspectorState} from './InspectorPanel';
import {
  TEACHER_NAV_MENU_ITEMS,
  getVisibleSidebarAdminMenus,
  loadSidebarPreference,
  saveSidebarPreference,
  type AiSubStep,
  type BankSoalView,
  type SidebarMode,
} from './navigationState';

export type PrepTab =
  | 'beranda'
  | 'bank_soal'
  | 'perpustakaan'
  | 'langganan'
  | 'profil'
  | 'pengaturan'
  | 'root_admin';

interface TeacherPrepShellProps {
  activeTab: PrepTab;
  onChangeTab: (tab: PrepTab) => void;
  adminSubTab?: AdminSubTab;
  onChangeAdminSubTab?: (tab: AdminSubTab) => void;
  bankSoalView?: BankSoalView;
  onChangeBankSoalView?: (view: BankSoalView) => void;
  aiSubStep?: AiSubStep;
  onChangeAiSubStep?: (step: AiSubStep) => void;
  onEnterTeachingMode: (initialPackId?: string) => void;
  onOpenConnectIFP: () => void;
  onBackToGateway?: () => void;
  isOnline: boolean;
  pwaUpdate: PWAUpdateState;
  storageStatus: PersistentStorageStatus | null;
  onRetryPersistentStorage: () => Promise<void>;
  packs: QuestionPackRecord[];
  storeCounts: StoreCounts | null;
  teacherProfile: LocalTeacherProfile;
  onSaveTeacherProfile: (profile: LocalTeacherProfile) => Promise<void>;
  preferences: DevicePreferences;
  onSavePreferences: (prefs: DevicePreferences) => Promise<void>;
  registeredPluginCount: number;
  isAuthenticated: boolean;
  authEmail: string | null;
  signedLicense: SignedLicensePayload | null;
  licenseEvaluation: LicenseEvaluation;
  devices: RegisteredDeviceRecord[];
  currentFingerprint: string | null;
  deviceSlotError: {
    message: string;
    occupiedDeviceId?: string;
    occupiedDeviceLabel?: string;
  } | null;
  onAuthStateChanged: () => Promise<void>;
  onSyncLicense: () => Promise<void>;
  onPacksMutated: () => Promise<void>;
  syncStatusBanner?: {
    phase: 'synced' | 'waiting_signal' | 'syncing' | 'error' | 'local_mode';
    label: string;
    detail: string;
    pendingCount: number;
    canManualSync: boolean;
  };
  onTriggerManualSync?: () => Promise<void>;
  remoteConfig: AppRemoteConfig;
  onSaveRemoteConfig: (
    nextConfig: AppRemoteConfig,
  ) => Promise<{ok: boolean; error?: string; savedToServer?: boolean}>;
  isRootAdmin: boolean;
  externalBankSoalNav?: {view: 'list' | 'ai_builder'; nonce: number} | null;
  authGateNotice?: string | null;
  onDismissAuthGateNotice?: () => void;
  onOpenDiagnosticSandbox?: () => void;
}

const TEACHER_NAV_ICONS: Record<
  'beranda' | 'bank_soal' | 'perpustakaan',
  React.ComponentType<{className?: string; 'aria-hidden'?: boolean}>
> = {
  beranda: Home,
  bank_soal: BookOpen,
  perpustakaan: Library,
};

const ADMIN_SUB_ICONS: Record<
  AdminSubTab,
  React.ComponentType<{className?: string; 'aria-hidden'?: boolean}>
> = {
  daily_cs: KeyRound,
  curation: BookOpenCheck,
  catalog_promo: Gamepad2,
  core_branding: Palette,
  prompt_vault: FileCode2,
};

function getTeacherInitials(name: string, isLoggedIn: boolean): string {
  if (!isLoggedIn) return 'TM';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0 && !/^(ibu|pak|bapak|ust\.?|ustadz|dr\.?)$/i.test(p));
  if (parts.length === 0) return 'GR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const TeacherPrepShell: React.FC<TeacherPrepShellProps> = ({
  activeTab,
  onChangeTab,
  adminSubTab: controlledAdminSubTab,
  onChangeAdminSubTab: onControlledAdminSubTabChange,
  bankSoalView,
  onChangeBankSoalView,
  aiSubStep,
  onChangeAiSubStep,
  onEnterTeachingMode,
  onOpenConnectIFP,
  onBackToGateway,
  isOnline,
  pwaUpdate,
  storageStatus,
  onRetryPersistentStorage,
  packs,
  storeCounts: _storeCounts,
  teacherProfile,
  onSaveTeacherProfile,
  preferences,
  onSavePreferences,
  registeredPluginCount,
  isAuthenticated,
  authEmail,
  signedLicense,
  licenseEvaluation,
  devices,
  currentFingerprint,
  deviceSlotError,
  onAuthStateChanged,
  onSyncLicense,
  onPacksMutated,
  syncStatusBanner,
  onTriggerManualSync,
  remoteConfig,
  onSaveRemoteConfig,
  isRootAdmin,
  externalBankSoalNav = null,
  authGateNotice = null,
  onDismissAuthGateNotice,
  onOpenDiagnosticSandbox,
}) => {
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [internalAdminSubTab, setInternalAdminSubTab] =
    useState<AdminSubTab>('daily_cs');
  const adminSubTab = controlledAdminSubTab ?? internalAdminSubTab;

  // 3-Mode Dapodik Left Sidebar (expanded / mini / hidden, persisted cleanly)
  const initialSidebarPref = useMemo(() => loadSidebarPreference(), []);
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(
    initialSidebarPref.mode,
  );
  const [lastVisibleMode, setLastVisibleMode] = useState<'expanded' | 'mini'>(
    initialSidebarPref.lastVisibleMode,
  );
  const [isDraggingSidebar, setIsDraggingSidebar] = useState(false);

  useEffect(() => {
    saveSidebarPreference({mode: sidebarMode, lastVisibleMode});
  }, [sidebarMode, lastVisibleMode]);

  // Header Teacher Avatar Dropdown
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const avatarMenuRef = useRef<HTMLDivElement | null>(null);

  // Column 3 Collapsible Inspector (AI Studio style)
  const [inspector, setInspector] = useState<InspectorState | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  // One-shot navigation hint for Bank Soal (e.g. from Beranda or Home "Buat Soal AI")
  const [bankSoalNavRequest, setBankSoalNavRequest] = useState<{
    view: 'list' | 'ai_builder';
    nonce: number;
  } | null>(null);

  useEffect(() => {
    if (externalBankSoalNav) {
      setBankSoalNavRequest(externalBankSoalNav);
    }
  }, [externalBankSoalNav]);

  // Perpustakaan copy toast feedback
  const [libraryCopyToast, setLibraryCopyToast] = useState<string | null>(null);

  const isLoggedInTeacher = isAuthenticated || Boolean(signedLicense);
  const teacherInitials = useMemo(
    () => getTeacherInitials(teacherProfile.teacherName, isLoggedInTeacher),
    [teacherProfile.teacherName, isLoggedInTeacher],
  );

  // Close avatar dropdown on outside click or Esc
  useEffect(() => {
    if (!avatarMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        avatarMenuRef.current &&
        !avatarMenuRef.current.contains(event.target as Node)
      ) {
        setAvatarMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAvatarMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [avatarMenuOpen]);

  // Pointer drag-resize on right border of desktop Left Sidebar
  useEffect(() => {
    if (!isDraggingSidebar) return;
    const handlePointerMove = (event: PointerEvent) => {
      const x = event.clientX;
      if (x < 140) {
        setSidebarMode('mini');
        setLastVisibleMode('mini');
      } else {
        setSidebarMode('expanded');
        setLastVisibleMode('expanded');
      }
    };
    const handlePointerUp = () => {
      setIsDraggingSidebar(false);
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDraggingSidebar]);

  const handleInspect = useCallback(
    (next: InspectorState | null, openPanel?: boolean) => {
      setInspector(next);
      if (next === null) {
        setInspectorOpen(false);
      } else if (openPanel) {
        setInspectorOpen(true);
      }
    },
    [],
  );

  const handleCloseInspector = useCallback(() => {
    setInspectorOpen(false);
  }, []);

  const handleSwitchTab = useCallback(
    (tab: PrepTab, nextAdminSubTab?: AdminSubTab) => {
      onChangeTab(tab);
      if (nextAdminSubTab) {
        if (onControlledAdminSubTabChange) {
          onControlledAdminSubTabChange(nextAdminSubTab);
        } else {
          setInternalAdminSubTab(nextAdminSubTab);
        }
      }
      setInspector(null);
      setInspectorOpen(false);
      setMobileMenuOpen(false);
      setAvatarMenuOpen(false);
    },
    [onChangeTab, onControlledAdminSubTabChange],
  );

  const handleHeaderHamburger = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setMobileMenuOpen((prev) => !prev);
      return;
    }
    if (sidebarMode === 'hidden') {
      setSidebarMode(lastVisibleMode);
    } else {
      setLastVisibleMode(sidebarMode);
      setSidebarMode('hidden');
    }
  };

  const handleToggleMiniSidebar = () => {
    if (sidebarMode === 'expanded') {
      setSidebarMode('mini');
      setLastVisibleMode('mini');
    } else {
      setSidebarMode('expanded');
      setLastVisibleMode('expanded');
    }
  };

  const handleSignOut = async () => {
    setSignOutBusy(true);
    await signOutTeacher();
    setSignOutBusy(false);
    setAvatarMenuOpen(false);
    setMobileMenuOpen(false);
    await onAuthStateChanged();
  };

  const handleOpenAiBuilder = () => {
    setBankSoalNavRequest({view: 'ai_builder', nonce: Date.now()});
    handleSwitchTab('bank_soal');
  };

  const handleLibraryCopied = useCallback((copied: QuestionPackRecord) => {
    setLibraryCopyToast(`"${copied.title}" disalin ke Bank Soal Anda.`);
  }, []);

  const handleChangeAdminSubTab = useCallback(
    (sub: AdminSubTab) => {
      handleSwitchTab('root_admin', sub);
    },
    [handleSwitchTab],
  );

  const brandSvgAsset =
    remoteConfig.logoType === 'svg'
      ? resolveLocalSvgAsset(remoteConfig.logoValue)
      : null;

  const hasHelpLinks = Boolean(
    remoteConfig.whatsappCsUrl ||
      remoteConfig.communityGroupUrl ||
      remoteConfig.checkoutUrl,
  );

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    await pwaUpdate.checkForUpdates();
    setCheckingUpdate(false);
  };

  const persistentLabel =
    storageStatus?.status === 'granted'
      ? 'Penyimpanan perangkat aktif'
      : storageStatus?.status === 'denied_or_best_effort'
        ? 'Penyimpanan standar perangkat'
        : 'Penyimpanan siap digunakan';

  const visibleAdminSubMenus = useMemo(
    () => getVisibleSidebarAdminMenus(isRootAdmin),
    [isRootAdmin],
  );

  const pageTitle = useMemo(() => {
    switch (activeTab) {
      case 'beranda':
        return 'Beranda';
      case 'bank_soal':
        return 'Bank Soal';
      case 'perpustakaan':
        return 'Perpustakaan';
      case 'langganan':
        return 'Status Langganan';
      case 'profil':
        return 'Profil Saya';
      case 'pengaturan':
        return 'Pengaturan';
      case 'root_admin': {
        const sub =
          visibleAdminSubMenus.find((item) => item.id === adminSubTab)?.label ??
          'Lisensi & Guru';
        return `Root Admin · ${sub}`;
      }
      default:
        return 'Beranda';
    }
  }, [activeTab, adminSubTab, visibleAdminSubMenus]);

  const headerStatus = useMemo(() => {
    if (!isOnline) {
      return {label: 'Tanpa Internet', toneClass: 'text-[#B45309]', online: false};
    }
    if (syncStatusBanner?.phase === 'syncing') {
      return {label: 'Menyinkron...', toneClass: 'text-[#1B4FD8]', online: true};
    }
    return {label: 'Tersinkron', toneClass: 'text-[#0F766E]', online: true};
  }, [isOnline, syncStatusBanner?.phase]);

  const renderBrandIcon = () => {
    if (remoteConfig.logoType === 'svg' && brandSvgAsset) {
      return (
        <img
          src={brandSvgAsset.svgPath}
          alt=""
          aria-hidden="true"
          className="h-6 w-6 shrink-0 object-contain"
        />
      );
    }
    if (
      remoteConfig.logoType === 'url' &&
      remoteConfig.logoValue &&
      !logoImgFailed
    ) {
      return (
        <img
          src={remoteConfig.logoValue}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setLogoImgFailed(true)}
          className="h-6 w-6 shrink-0 rounded object-contain"
        />
      );
    }
    return (
      <span aria-hidden="true" className="text-lg leading-none shrink-0">
        {remoteConfig.logoValue || '🎓'}
      </span>
    );
  };

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isMini = !isMobileDrawer && sidebarMode === 'mini';

    return (
      <div className="flex h-full flex-col">
        {/* Sidebar Top: Brand + Collapse/Expand Toggle */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[#EFECE6] ${
            isMini ? 'justify-center px-2' : 'justify-between gap-2 px-3.5'
          }`}
        >
          <button
            type="button"
            data-testid={
              isMobileDrawer ? 'mobile-brand-wordmark' : 'brand-wordmark'
            }
            onClick={() => handleSwitchTab('beranda')}
            title={remoteConfig.appName}
            className={`flex min-w-0 items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] ${
              isMini ? 'justify-center' : ''
            }`}
          >
            {renderBrandIcon()}
            {!isMini && (
              <span className="font-display truncate text-sm font-extrabold tracking-tight text-[#151B26]">
                {remoteConfig.appName}
              </span>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu navigasi"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] text-[#151B26]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            !isMini && (
              <button
                type="button"
                data-testid="sidebar-collapse-mini-btn"
                onClick={handleToggleMiniSidebar}
                aria-label="Perkecil sidebar menjadi ikon"
                title="Perkecil sidebar (ikon saja)"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5F6A7B] hover:bg-[#F9F8F5] hover:text-[#151B26]"
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {/* Mini Mode Expand Button */}
        {isMini && (
          <div className="flex justify-center border-b border-[#EFECE6] py-2">
            <button
              type="button"
              data-testid="sidebar-expand-full-btn"
              onClick={handleToggleMiniSidebar}
              aria-label="Perlebar sidebar penuh"
              title="Perlebar sidebar penuh"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5F6A7B] hover:bg-[#F9F8F5] hover:text-[#151B26]"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Sidebar Navigation (Dapodik Frequency Order, strictly unique non-overlapping rows) */}
        <div
          className={`flex-1 overflow-y-auto py-3 ${isMini ? 'px-2' : 'px-2.5'}`}
        >
          <nav
            aria-label={
              isMobileDrawer ? 'Navigasi menu seluler' : 'Navigasi utama'
            }
            className="flex flex-col gap-1"
          >
            {TEACHER_NAV_MENU_ITEMS.map((item) => {
              const Icon =
                TEACHER_NAV_ICONS[
                  item.id as 'beranda' | 'bank_soal' | 'perpustakaan'
                ];
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={
                    isMobileDrawer ? `drawer-${item.testId}` : item.testId
                  }
                  onClick={() => handleSwitchTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={isMini ? item.label : undefined}
                  title={isMini ? item.label : undefined}
                  className={`flex min-h-[40px] w-full shrink-0 items-center rounded-xl text-xs font-bold transition-colors ${
                    isMini ? 'justify-center px-0' : 'gap-2.5 px-3 text-left'
                  } ${
                    isActive
                      ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                      : 'text-[#3D4756] hover:bg-[#F9F8F5] hover:text-[#151B26]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                  {!isMini && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Thin Divider + Root Admin (STRICTLY ONLY 5 unique items for root_admin) */}
          {visibleAdminSubMenus.length > 0 && (
            <div className="mt-3 border-t border-[#EFECE6] pt-3">
              {!isMini && (
                <p className="flex items-center gap-1.5 px-3 pb-1.5 text-[11px] font-bold text-[#0F766E]">
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Root Admin</span>
                </p>
              )}
              <nav
                aria-label="Sub-menu Root Admin"
                data-testid={
                  isMobileDrawer
                    ? 'drawer-root-admin-nav'
                    : 'sidebar-root-admin-nav'
                }
                className="flex flex-col gap-1"
              >
                {visibleAdminSubMenus.map((sub) => {
                  const Icon = ADMIN_SUB_ICONS[sub.id];
                  const isActive =
                    activeTab === 'root_admin' && adminSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      data-testid={
                        isMobileDrawer
                          ? `drawer-admin-nav-${sub.id}`
                          : `sidebar-admin-nav-${sub.id}`
                      }
                      onClick={() => handleSwitchTab('root_admin', sub.id)}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={isMini ? `Root Admin: ${sub.label}` : undefined}
                      title={isMini ? `Root Admin · ${sub.label}` : undefined}
                      className={`flex min-h-[38px] w-full shrink-0 items-center rounded-xl text-xs font-bold transition-colors ${
                        isMini ? 'justify-center px-0' : 'gap-2.5 px-3 text-left'
                      } ${
                        isActive
                          ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                          : 'text-[#3D4756] hover:bg-[#F9F8F5] hover:text-[#151B26]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                      {!isMini && <span className="truncate">{sub.label}</span>}
                    </button>
                  );
                })}
              </nav>
            </div>
          )}
        </div>

        {/* Single Exit Door at Bottom of Sidebar: Halaman Utama */}
        {onBackToGateway && (
          <div
            className={`shrink-0 border-t border-[#EFECE6] py-2.5 ${
              isMini ? 'px-2' : 'px-2.5'
            }`}
          >
            <button
              type="button"
              data-testid={
                isMobileDrawer
                  ? 'drawer-back-home-btn'
                  : 'prep-back-home-btn'
              }
              onClick={() => {
                setMobileMenuOpen(false);
                onBackToGateway();
              }}
              aria-label={isMini ? 'Halaman Utama' : undefined}
              title={isMini ? 'Kembali ke Halaman Utama' : undefined}
              className={`flex min-h-[40px] w-full items-center rounded-xl text-xs font-bold text-[#5F6A7B] transition-colors hover:bg-[#F9F8F5] hover:text-[#151B26] ${
                isMini ? 'justify-center px-0' : 'gap-2.5 px-3 text-left'
              }`}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!isMini && <span className="truncate">Halaman Utama</span>}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`flex min-h-dvh w-full bg-[#F7F6F2] text-[#151B26] ${
        isDraggingSidebar ? 'select-none cursor-col-resize' : ''
      }`}
    >
      {/* COLUMN 1: 3-Mode Dapodik Left Sidebar (Desktop & Tablet Landscape md+) */}
      {sidebarMode !== 'hidden' && (
        <aside
          data-testid="dashboard-sidebar"
          data-sidebar-mode={sidebarMode}
          className={`relative hidden overflow-hidden md:flex md:sticky md:top-0 md:h-dvh md:shrink-0 md:flex-col border-r border-[#DFDCD4] bg-white transition-[width] duration-150 ${
            sidebarMode === 'mini' ? 'md:w-[64px]' : 'md:w-[232px]'
          }`}
        >
          {renderSidebarBody(false)}

          {/* Draggable Right Edge Handle to snap Expanded <-> Mini */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Ubah lebar sidebar"
            data-testid="sidebar-resize-handle"
            onPointerDown={(e) => {
              e.preventDefault();
              setIsDraggingSidebar(true);
            }}
            onDoubleClick={handleToggleMiniSidebar}
            title="Seret untuk mengubah ukuran sidebar"
            className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize hover:bg-[#1B4FD8]/15"
          />
        </aside>
      )}

      {/* Mobile Slide-Over Sidebar Drawer (< md) */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi utama"
          data-testid="mobile-sidebar-drawer"
          className="fixed inset-0 z-50 flex md:hidden"
        >
          <div className="relative z-10 flex h-full w-[264px] max-w-[85vw] flex-col border-r border-[#DFDCD4] bg-white shadow-2xl">
            {renderSidebarBody(true)}
          </div>
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-[#0F1B2D]/45 backdrop-blur-[1px]"
          />
        </div>
      )}

      {/* COLUMN 2: Center Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Minimalist Top Header (56px) */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#DFDCD4] bg-white/95 px-3 backdrop-blur-sm sm:px-5">
          {/* Left: Hamburger ☰ (Full Hide/Show Sidebar) + Active Page Title */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              data-testid="header-sidebar-toggle-btn"
              onClick={handleHeaderHamburger}
              aria-label={
                sidebarMode === 'hidden'
                  ? 'Tampilkan sidebar navigasi'
                  : 'Sembunyikan sidebar navigasi'
              }
              title={
                sidebarMode === 'hidden'
                  ? 'Tampilkan menu samping'
                  : 'Sembunyikan menu samping'
              }
              className="sdp-pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-[#151B26] hover:bg-[#EFECE6]"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <h1
              data-testid="header-page-title"
              className="font-display truncate text-sm font-extrabold tracking-tight text-[#151B26] sm:text-base"
            >
              {pageTitle}
            </h1>
          </div>

          {/* Right: Quiet Sync Status + Optional Reopen Inspector + Teacher Initials Avatar Dropdown */}
          <div className="flex shrink-0 items-center gap-2.5">
            <span
              data-testid="header-sync-status"
              className={`hidden items-center gap-1.5 text-xs font-semibold sm:inline-flex whitespace-nowrap ${headerStatus.toneClass}`}
            >
              {headerStatus.online ? (
                <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{headerStatus.label}</span>
            </span>

            {inspector && !inspectorOpen && (
              <button
                type="button"
                data-testid="inspector-reopen-btn"
                onClick={() => setInspectorOpen(true)}
                aria-label="Buka panel detail"
                title="Buka panel detail"
                className="sdp-pressable inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#C7D7FE] bg-[#EEF3FF] px-2.5 text-xs font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white whitespace-nowrap shrink-0"
              >
                <PanelRightOpen
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span className="hidden lg:inline">Detail</span>
              </button>
            )}

            {/* Teacher Initials Avatar Dropdown */}
            <div ref={avatarMenuRef} className="relative">
              <button
                type="button"
                data-testid="header-avatar-btn"
                onClick={() => setAvatarMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={avatarMenuOpen}
                aria-label="Menu akun guru"
                className="sdp-pressable inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#C7D7FE] bg-[#EEF3FF] font-display text-xs font-extrabold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8]"
              >
                {teacherInitials}
              </button>

              {avatarMenuOpen && (
                <div
                  role="menu"
                  data-testid="header-avatar-menu"
                  className="absolute right-0 mt-2 w-64 origin-top-right rounded-2xl border border-[#DFDCD4] bg-white py-2 shadow-xl"
                >
                  {/* 1. Read-Only Compact Identity Block */}
                  <div className="border-b border-[#EFECE6] px-4 py-2.5">
                    <p className="truncate text-xs font-extrabold text-[#151B26]">
                      {isLoggedInTeacher
                        ? teacherProfile.teacherName
                        : 'Mode Tamu'}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-[#5F6A7B]">
                      {isLoggedInTeacher
                        ? teacherProfile.schoolName
                        : 'Belum masuk akun'}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#1B4FD8]">
                      Paket {TIER_LABELS[licenseEvaluation.effectiveTier]}
                    </p>
                  </div>

                  {/* 2-4. Ordered Menu Actions */}
                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="avatar-menu-langganan"
                      onClick={() => handleSwitchTab('langganan')}
                      className={`flex min-h-[38px] w-full items-center gap-2.5 px-4 text-left text-xs font-bold transition-colors ${
                        activeTab === 'langganan'
                          ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                          : 'text-[#3D4756] hover:bg-[#F9F8F5] hover:text-[#151B26]'
                      }`}
                    >
                      <CreditCard
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Status Langganan</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="avatar-menu-profil"
                      onClick={() => handleSwitchTab('profil')}
                      className={`flex min-h-[38px] w-full items-center gap-2.5 px-4 text-left text-xs font-bold transition-colors ${
                        activeTab === 'profil'
                          ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                          : 'text-[#3D4756] hover:bg-[#F9F8F5] hover:text-[#151B26]'
                      }`}
                    >
                      <UserCircle2
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Profil Saya</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="avatar-menu-pengaturan"
                      onClick={() => handleSwitchTab('pengaturan')}
                      className={`flex min-h-[38px] w-full items-center gap-2.5 px-4 text-left text-xs font-bold transition-colors ${
                        activeTab === 'pengaturan'
                          ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                          : 'text-[#3D4756] hover:bg-[#F9F8F5] hover:text-[#151B26]'
                      }`}
                    >
                      <Settings
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Pengaturan</span>
                    </button>
                  </div>

                  {/* 5. Divider + Keluar (or Masuk if guest) */}
                  <div className="border-t border-[#EFECE6] pt-1">
                    {isAuthenticated ? (
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="avatar-menu-logout"
                        disabled={signOutBusy}
                        onClick={() => void handleSignOut()}
                        className="flex min-h-[38px] w-full items-center gap-2.5 px-4 text-left text-xs font-extrabold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-60"
                      >
                        <LogOut
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{signOutBusy ? 'Keluar...' : 'Keluar'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="avatar-menu-login"
                        onClick={() => handleSwitchTab('profil')}
                        className="flex min-h-[38px] w-full items-center gap-2.5 px-4 text-left text-xs font-extrabold text-[#1B4FD8] transition-colors hover:bg-[#EEF3FF]"
                      >
                        <LogIn
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Masuk</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Viewport */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-3 pb-24 pt-4 sm:px-5 md:pb-8 lg:px-6 lg:pt-5">
          {authGateNotice && (
            <div
              role="status"
              data-testid="auth-gate-notice"
              className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EEF3FF] px-4 py-3 text-xs font-semibold text-[#1E3A8A]"
            >
              <span>{authGateNotice}</span>
              {onDismissAuthGateNotice && (
                <button
                  type="button"
                  aria-label="Tutup pemberitahuan"
                  onClick={onDismissAuthGateNotice}
                  className="shrink-0 rounded-lg p-1 text-[#1E3A8A] hover:bg-[#DBEAFE]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* PAGE 1: BERANDA (PMM-Style Calm Hub, Zero Cheesy Greetings) */}
          {activeTab === 'beranda' && (
            <div className="space-y-4" data-testid="beranda-page">
              {/* Admin Announcement Banner (if enabled) */}
              {remoteConfig.announcementEnabled &&
                (remoteConfig.announcementTitle ||
                  remoteConfig.announcementMessage) && (
                  <section
                    data-testid="remote-announcement-banner"
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
                      remoteConfig.announcementTone === 'success'
                        ? 'border-[#99F6E4] bg-[#ECFAF8] text-[#115E59]'
                        : remoteConfig.announcementTone === 'warning'
                          ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                          : 'border-[#C7D7FE] bg-[#EEF3FF] text-[#1E3A8A]'
                    }`}
                  >
                    <Megaphone
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      {remoteConfig.announcementTitle && (
                        <h2 className="text-xs font-extrabold">
                          {remoteConfig.announcementTitle}
                        </h2>
                      )}
                      {remoteConfig.announcementMessage && (
                        <p className="mt-0.5 text-xs leading-relaxed opacity-95">
                          {remoteConfig.announcementMessage}
                        </p>
                      )}
                    </div>
                  </section>
                )}

              {/* Core Action Card: 2 Side-by-Side Primary/Secondary Actions + 1 Calm Summary Line */}
              <section className="rounded-2xl border border-[#DFDCD4] bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p
                    data-testid="prep-identity-line"
                    className="text-xs font-semibold text-[#5F6A7B]"
                  >
                    {isLoggedInTeacher ? (
                      <>
                        {teacherProfile.schoolName} ·{' '}
                        {teacherProfile.activeClassName}
                      </>
                    ) : (
                      <>
                        Mode Tamu ·{' '}
                        <button
                          type="button"
                          data-testid="guest-login-cta"
                          onClick={() => handleSwitchTab('profil')}
                          className="font-bold text-[#1B4FD8] underline underline-offset-2 hover:text-[#163FB0]"
                        >
                          Masuk Akun Guru
                        </button>
                      </>
                    )}
                  </p>
                  <PWAInstallButton variant="compact" />
                </div>

                <h2 className="font-display mt-1.5 text-xl font-extrabold tracking-tight text-[#151B26] sm:text-2xl">
                  {remoteConfig.tagline ||
                    'Siapkan soal dan mulai mengajar di kelas'}
                </h2>

                {/* 2 Prominent Side-by-Side Buttons */}
                <div
                  data-testid="beranda-quick-shortcuts"
                  className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  <button
                    type="button"
                    data-testid="shortcut-connect-ifp"
                    onClick={onOpenConnectIFP}
                    className="sdp-pressable flex min-h-[56px] items-center justify-between gap-3 rounded-xl bg-[#1B4FD8] px-4 py-3 text-left text-white hover:bg-[#163FB0]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <QrCode
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <span className="block text-sm font-extrabold">
                          Mulai Mengajar
                        </span>
                        <span className="block truncate text-[11px] font-medium text-white/85">
                          Hubungkan papan kelas lewat QR atau PIN
                        </span>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    data-testid="shortcut-create-ai"
                    onClick={handleOpenAiBuilder}
                    className="sdp-pressable flex min-h-[56px] items-center justify-between gap-3 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-4 py-3 text-left text-[#151B26] hover:border-[#C7D7FE] hover:bg-[#EEF3FF]/60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Sparkles
                        className="h-5 w-5 shrink-0 text-[#1B4FD8]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <span className="block text-sm font-extrabold">
                          Buat Soal
                        </span>
                        <span className="block truncate text-[11px] font-medium text-[#5F6A7B]">
                          Susun soal baru dengan bantuan AI
                        </span>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-[#5F6A7B]"
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {/* Single Calm Summary Line */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE6] pt-3.5 text-xs">
                  <p
                    data-testid="beranda-summary-line"
                    className="font-semibold text-[#3D4756] tabular-nums"
                  >
                    <strong className="font-extrabold text-[#151B26]">
                      {packs.length} Paket
                    </strong>{' '}
                    ·{' '}
                    <strong className="font-extrabold text-[#151B26]">
                      {registeredPluginCount} Game Siap
                    </strong>{' '}
                    · Paket{' '}
                    <strong className="font-extrabold text-[#1B4FD8]">
                      {TIER_LABELS[licenseEvaluation.effectiveTier]}
                    </strong>
                  </p>

                  <button
                    type="button"
                    data-testid="enter-teaching-mode-btn"
                    onClick={() => onEnterTeachingMode()}
                    className="inline-flex items-center gap-1.5 font-bold text-[#1B4FD8] hover:underline"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka Layar Kelas di Perangkat Ini</span>
                  </button>
                </div>
              </section>

              {/* Calm Quick Access List: Recent Packs */}
              <section className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-[#EFECE6] px-5 py-3.5">
                  <h3 className="font-display text-sm font-extrabold text-[#151B26]">
                    Paket Soal Siap Pakai
                  </h3>
                  <div className="flex items-center gap-3 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('perpustakaan')}
                      className="text-[#5F6A7B] hover:text-[#151B26]"
                    >
                      Perpustakaan
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('bank_soal')}
                      className="text-[#1B4FD8] hover:underline"
                    >
                      Kelola Semua
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[#EFECE6]">
                  {packs.slice(0, 5).map((pack) => (
                    <div
                      key={pack.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 text-xs transition-colors hover:bg-[#F9F8F5]"
                    >
                      <button
                        type="button"
                        onClick={() => handleSwitchTab('bank_soal')}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-bold text-[#151B26]">
                          {pack.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#5F6A7B] tabular-nums">
                          {pack.level} · Fase {pack.phase} · {pack.subject} ·{' '}
                          {pack.itemCount} soal
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onEnterTeachingMode(pack.id)}
                        className="sdp-pressable inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-3 text-[11px] font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white whitespace-nowrap"
                      >
                        <MonitorPlay
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>Tampilkan</span>
                      </button>
                    </div>
                  ))}
                  {packs.length === 0 && (
                    <div className="px-5 py-6 text-center text-xs text-[#5F6A7B]">
                      Belum ada paket soal. Buat dengan AI atau salin dari
                      Perpustakaan.
                    </div>
                  )}
                </div>
              </section>

              {/* Optional Remote Help / Community / Checkout Links */}
              {hasHelpLinks && (
                <section
                  data-testid="remote-help-links-strip"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFDCD4] bg-white px-4 py-3 text-xs"
                >
                  <span className="font-bold text-[#3D4756]">
                    Bantuan &amp; Komunitas Guru
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {remoteConfig.whatsappCsUrl && (
                      <a
                        href={remoteConfig.whatsappCsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] px-3 font-bold text-[#0F766E] hover:bg-[#ECFAF8]"
                      >
                        <span>WhatsApp CS</span>
                        <ExternalLink
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </a>
                    )}
                    {remoteConfig.communityGroupUrl && (
                      <a
                        href={remoteConfig.communityGroupUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] px-3 font-bold text-[#1B4FD8] hover:bg-[#EEF3FF]"
                      >
                        <span>Grup Komunitas</span>
                        <ExternalLink
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </a>
                    )}
                    {remoteConfig.checkoutUrl && (
                      <a
                        href={remoteConfig.checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0F1B2D] px-3 font-bold text-white hover:bg-[#1E293B]"
                      >
                        <span>Upgrade Paket</span>
                        <ExternalLink
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </a>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* PAGE 2: BANK SOAL (Dedicated Sidebar Menu + Right Inspector) */}
          {activeTab === 'bank_soal' && (
            <BankSoalManager
              packs={packs}
              isOnline={isOnline}
              teacherAuthorLabel={teacherProfile.teacherName}
              syncStatusBanner={syncStatusBanner}
              onTriggerManualSync={onTriggerManualSync}
              onPacksMutated={onPacksMutated}
              onEnterTeachingMode={onEnterTeachingMode}
              customBlockBTemplate={remoteConfig.promptBlockBOverride}
              requestedView={bankSoalNavRequest}
              controlledView={bankSoalView}
              onChangeView={onChangeBankSoalView}
              controlledAiStep={aiSubStep}
              onChangeAiStep={onChangeAiSubStep}
              hideLibraryTab
              onInspect={handleInspect}
            />
          )}

          {/* PAGE 3: PERPUSTAKAAN (Dedicated Sidebar Menu + Right Inspector) */}
          {activeTab === 'perpustakaan' && (
            <div className="space-y-4">
              {libraryCopyToast && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-bold text-[#065F46]"
                >
                  <span>{libraryCopyToast}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('bank_soal')}
                      className="underline"
                    >
                      Buka Bank Soal
                    </button>
                    <button
                      type="button"
                      onClick={() => setLibraryCopyToast(null)}
                      className="opacity-80 hover:opacity-100"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              )}

              <SharedLibraryPanel
                isOnline={isOnline}
                localPacks={packs}
                teacherAuthorLabel={teacherProfile.teacherName}
                onPacksMutated={onPacksMutated}
                onCopiedToBankSoal={handleLibraryCopied}
                onEnterTeachingMode={onEnterTeachingMode}
                onInspect={handleInspect}
              />
            </div>
          )}

          {/* PAGE 4: STATUS LANGGANAN (Strictly Separated from Profil Saya) */}
          {activeTab === 'langganan' && (
            <TeacherAccountPanel
              section="langganan"
              isOnline={isOnline}
              isAuthenticated={isAuthenticated}
              authEmail={authEmail}
              signedLicense={signedLicense}
              licenseEvaluation={licenseEvaluation}
              devices={devices}
              currentFingerprint={currentFingerprint}
              deviceSlotError={deviceSlotError}
              teacherProfile={teacherProfile}
              onSaveTeacherProfile={onSaveTeacherProfile}
              onAuthStateChanged={onAuthStateChanged}
              onSyncLicense={onSyncLicense}
              remoteConfig={remoteConfig}
              onInspect={handleInspect}
            />
          )}

          {/* PAGE 5: PROFIL SAYA (Strictly Identity + Devices Only) */}
          {activeTab === 'profil' && (
            <TeacherAccountPanel
              section="profil"
              isOnline={isOnline}
              isAuthenticated={isAuthenticated}
              authEmail={authEmail}
              signedLicense={signedLicense}
              licenseEvaluation={licenseEvaluation}
              devices={devices}
              currentFingerprint={currentFingerprint}
              deviceSlotError={deviceSlotError}
              teacherProfile={teacherProfile}
              onSaveTeacherProfile={onSaveTeacherProfile}
              onAuthStateChanged={onAuthStateChanged}
              onSyncLicense={onSyncLicense}
              remoteConfig={remoteConfig}
              onInspect={handleInspect}
            />
          )}

          {/* PAGE 6: ROOT ADMIN (5 Frequency-Ordered Sub-Menus, 1 Active at a Time) */}
          {activeTab === 'root_admin' && isRootAdmin && (
            <RootAdminDashboard
              isRootAdmin={isRootAdmin}
              isOnline={isOnline}
              remoteConfig={remoteConfig}
              onSaveRemoteConfig={onSaveRemoteConfig}
              activeSubTab={adminSubTab}
              onChangeSubTab={handleChangeAdminSubTab}
              hideHorizontalTabsOnDesktop={sidebarMode === 'expanded'}
              onInspect={handleInspect}
              onOpenPromptBuilder={() => {
                setBankSoalNavRequest({view: 'ai_builder', nonce: Date.now()});
                onChangeBankSoalView?.('ai_builder');
                handleSwitchTab('bank_soal');
              }}
            />
          )}

          {/* PAGE 7: PENGATURAN (Clean Bahasa Baku, Zero Duplicate Halaman Utama) */}
          {activeTab === 'pengaturan' && (
            <div
              className="grid grid-cols-1 gap-4 xl:grid-cols-2"
              data-testid="pengaturan-page"
            >
              <section className="rounded-2xl border border-[#DFDCD4] bg-white p-5">
                <h2 className="font-display text-base font-extrabold text-[#151B26]">
                  Aplikasi &amp; Pembaruan
                </h2>
                <p className="mt-1 text-xs text-[#5F6A7B]">
                  Materi tersimpan otomatis agar siap dipakai tanpa internet.
                </p>

                <div className="mt-4 divide-y divide-[#EFECE6]">
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#151B26]">
                        Pasang di Layar Utama
                      </p>
                      <p className="text-xs text-[#5F6A7B]">
                        Akses cepat dari HP, laptop, atau papan kelas.
                      </p>
                    </div>
                    <PWAInstallButton variant="card" />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#151B26]">
                        Mode Tanpa Internet
                      </p>
                      <p className="text-xs text-[#5F6A7B]">
                        {pwaUpdate.swStatus === 'active'
                          ? pwaUpdate.offlineReady
                            ? 'Aktif · Siap dipakai tanpa internet'
                            : 'Menyiapkan penyimpanan cadangan'
                          : 'Tersedia untuk penggunaan harian'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {pwaUpdate.needRefresh && (
                        <button
                          type="button"
                          onClick={() => void pwaUpdate.applyUpdate()}
                          className="min-h-[40px] rounded-xl bg-[#1B4FD8] px-3.5 text-xs font-bold text-white hover:bg-[#163FB0]"
                        >
                          Perbarui Sekarang
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCheckUpdate()}
                        disabled={checkingUpdate}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Cek Pembaruan</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-[#DFDCD4] bg-white p-5">
                <h2 className="font-display text-base font-extrabold text-[#151B26]">
                  Layar Kelas &amp; Penyimpanan
                </h2>

                <div className="mt-4 divide-y divide-[#EFECE6]">
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#151B26]">
                        Ruang Simpan Perangkat
                      </p>
                      <p className="text-xs text-[#5F6A7B]">{persistentLabel}</p>
                      <p className="mt-0.5 font-mono-data text-[11px] text-[#3D4756]">
                        Terpakai:{' '}
                        {formatStorageBytes(storageStatus?.usageBytes ?? null)} /{' '}
                        {formatStorageBytes(storageStatus?.quotaBytes ?? null)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRetryPersistentStorage()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                    >
                      <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Periksa Izin</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#151B26]">
                        Tombol Jangkauan Bawah (Kelas 1–2)
                      </p>
                      <p className="text-xs text-[#5F6A7B]">
                        Posisikan tombol siswa di bawah saat mengajar.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={preferences.defaultChildTouchZone}
                      onClick={() =>
                        void onSavePreferences({
                          ...preferences,
                          defaultChildTouchZone:
                            !preferences.defaultChildTouchZone,
                        })
                      }
                      className={`min-h-[40px] min-w-[78px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                        preferences.defaultChildTouchZone
                          ? 'bg-[#1B4FD8] text-white'
                          : 'border border-[#DFDCD4] bg-[#F9F8F5] text-[#3D4756]'
                      }`}
                    >
                      {preferences.defaultChildTouchZone ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <label
                      htmlFor="default-phase-select"
                      className="text-sm font-bold text-[#151B26]"
                    >
                      Fase Mengajar Utama
                    </label>
                    <select
                      id="default-phase-select"
                      value={preferences.defaultPhase}
                      onChange={(e) =>
                        void onSavePreferences({
                          ...preferences,
                          defaultPhase: e.target.value as EducationPhase,
                        })
                      }
                      className="min-h-[40px] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26]"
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

                  {onOpenDiagnosticSandbox && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#151B26]">
                          Papan Uji Sentuh &amp; Media (Sandbox)
                        </p>
                        <p className="text-xs text-[#5F6A7B]">
                          Diagnostik tampilan rumus, audio, dan tombol sentuh
                          kelas.
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="pengaturan-open-sandbox-btn"
                        onClick={onOpenDiagnosticSandbox}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                      >
                        <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Buka Uji Sentuh</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* COLUMN 3: Collapsible Inspector Panel (AI Studio Right Rail / Mobile Slide-Up Bottom Sheet) */}
      <InspectorPanel
        open={inspectorOpen}
        inspector={inspector}
        onClose={handleCloseInspector}
      />

      {/* Mobile Fixed Bottom Navigation Bar (56px header + 64px bottom = 120px <= 15% of 844px) */}
      <nav
        aria-label="Navigasi bawah seluler"
        data-testid="mobile-bottom-nav"
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-4 border-t border-[#DFDCD4] bg-white/95 backdrop-blur-md md:hidden"
      >
        {(
          [
            {id: 'beranda' as const, label: 'Beranda', icon: Home},
            {id: 'bank_soal' as const, label: 'Bank Soal', icon: BookOpen},
            {id: 'perpustakaan' as const, label: 'Pustaka', icon: Library},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSwitchTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`sdp-pressable relative flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors ${
                active ? 'text-[#1B4FD8]' : 'text-[#5F6A7B]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[#1B4FD8]"
                />
              )}
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        {isRootAdmin ? (
          <button
            type="button"
            onClick={() => handleSwitchTab('root_admin')}
            aria-current={activeTab === 'root_admin' ? 'page' : undefined}
            className={`sdp-pressable relative flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors ${
              activeTab === 'root_admin' ? 'text-[#0F766E]' : 'text-[#5F6A7B]'
            }`}
          >
            {activeTab === 'root_admin' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[#0F766E]"
              />
            )}
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span className="truncate">Admin</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenConnectIFP}
            className="sdp-pressable flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-bold text-[#1B4FD8]"
          >
            <QrCode className="h-5 w-5" aria-hidden="true" />
            <span className="truncate">Mengajar</span>
          </button>
        )}
      </nav>
    </div>
  );
};
