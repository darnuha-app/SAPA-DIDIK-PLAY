import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ExternalLink, KeyRound, Lock, X} from 'lucide-react';
import {AuthModal} from './core/auth/AuthModal';
import {ConnectIFPModal} from './core/auth/ConnectIFPModal';
import {PlayerProfileModal} from './core/auth/PlayerProfileModal';
import {
  getOrCreatePersonalDeviceFingerprint,
  loadSignedLicenseFromAuthCache,
} from './core/auth/authCache';
import {
  fetchExtendedProfileFromServer,
  listRegisteredPersonalDevices,
  registerCurrentPersonalDevice,
  revokeIFPSessionViaRpc,
  syncSignedLicenseFromServer,
  updateTeacherProfileOnServer,
  type ActiveIFPSessionInfo,
  type RegisteredDeviceRecord,
} from './core/auth/authService';
import {
  evaluateOfflineLicenseAccess,
  type SignedLicensePayload,
} from './core/auth/licenseGrace';
import {canAccessTeacherWorkspace, getRoleLabel} from './core/auth/roleLogic';
import {
  getSupabaseClient,
  isSupabaseConfigured,
} from './core/auth/supabaseClient';
import {
  loadSyncQueue,
  runTeacherCloudAutoSync,
  syncTeacherPacksToIfpSession,
} from './core/cloud/cloudSyncService';
import {
  cachePublicStudentPackToLocal,
  fetchPublicStudentPacks,
  type PublicStudentPackEntry,
} from './core/cloud/sharedLibraryService';
import {deriveSyncBannerState} from './core/cloud/syncLogic';
import type {GamePlayStatsMap} from './core/config/gameCatalogLogic';
import {
  DEFAULT_REMOTE_CONFIG,
  type AppRemoteConfig,
} from './core/config/remoteConfig';
import {
  fetchAndCacheRemoteConfig,
  loadCachedRemoteConfig,
  saveRemoteConfigAsAdmin,
  syncStarterFreePacksToIndexedDb,
} from './core/config/remoteConfigService';
import {TIER_LABELS, hasTierAccess, normalizeTier} from './core/config/tierLogic';
import {
  fetchAndMergeGamePlayStats,
  loadCachedGamePlayStats,
  recordGamePlayLaunch,
} from './core/games/gamePlayStatsService';
import {
  buildStagePackCatalog,
  type LockedStagePackInfo,
} from './core/games/stagePackSelectorLogic';
import {
  filterAndSortPacks,
  loadPackDiscoveryPrefs,
  recordPackUsed,
} from './core/questions/packDiscovery';
import {IFPAuthGate} from './core/ifp/IFPAuthGate';
import {IFPTeachingStage} from './core/ifp/IFPTeachingStage';
import {useIFPSessionGuard} from './core/ifp/useIFPSessionGuard';
import {
  hybridAudioPlayer,
  type CompanionAudioTriggerPayload,
} from './core/media/audioEngine';
import {sendCompanionAudioTrigger} from './core/media/companionSpeaker';
import {OfflineBanner} from './core/pwa/OfflineBanner';
import {useOnlineStatus} from './core/pwa/useOnlineStatus';
import {usePWAUpdate} from './core/pwa/usePWAUpdate';
import {
  checkPluginCompatibility,
  gamePluginRegistry,
} from './core/registry/pluginRegistry';
import type {GamePluginDefinition} from './core/registry/types';
import {
  ensureSeedData,
  getAllQuestionPacks,
  getCacheEntry,
  getStoreCounts,
  purgeEphemeralIfpTeacherPacks,
  setCacheEntry,
} from './core/storage/indexedDb';
import {
  requestPersistentStorage,
  type PersistentStorageStatus,
} from './core/storage/persistence';
import {
  CACHE_KEYS,
  DEFAULT_DEVICE_PREFERENCES,
  DEFAULT_TEACHER_PROFILE,
  type DevicePreferences,
  type LocalTeacherProfile,
  type QuestionPackRecord,
  type StoreCounts,
} from './core/storage/schema';
import {registerAllGamePlugins} from './plugins';
import {IFPGameHub} from './shell/IFPGameHub';
import {
  ModeGatewayScreen,
  type HomeFeatureIntent,
} from './shell/ModeGatewayScreen';
import type {AdminSubTab} from './core/admin/RootAdminDashboard';
import {
  applyRouteSecurityGuard,
  loadPersistedRouteFromBrowser,
  persistRouteToBrowser,
  type AiSubStep,
  type AppMode,
  type BankSoalView,
} from './shell/navigationState';
import {TeacherPrepShell, type PrepTab} from './shell/TeacherPrepShell';

// Register declarative plugins once at startup (strict Core vs Plugin separation)
registerAllGamePlugins();

export default function App() {
  const isOnline = useOnlineStatus();
  const [initialRoute] = useState(() => loadPersistedRouteFromBrowser());
  const [mode, setMode] = useState<AppMode>(initialRoute.mode);
  const [prepTab, setPrepTab] = useState<PrepTab>(initialRoute.prepTab);
  const [adminSubTab, setAdminSubTab] = useState<AdminSubTab>(
    initialRoute.adminSubTab,
  );
  const [bankSoalView, setBankSoalView] = useState<BankSoalView>(
    initialRoute.bankView,
  );
  const [aiSubStep, setAiSubStep] = useState<AiSubStep>(initialRoute.aiSubStep);
  const [activePlugin, setActivePlugin] = useState<GamePluginDefinition | null>(
    null,
  );
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);
  const [connectIFPOpen, setConnectIFPOpen] = useState(false);
  const [stageOrigin, setStageOrigin] = useState<'home' | 'ifp_hub' | 'prep'>(
    'home',
  );
  const [ifpHubOrigin, setIfpHubOrigin] = useState<'ifp_gate' | 'prep'>(
    'ifp_gate',
  );
  const [externalBankSoalNav, setExternalBankSoalNav] = useState<{
    view: 'list' | 'ai_builder';
    nonce: number;
  } | null>(null);
  const [pendingAuthIntent, setPendingAuthIntent] = useState<{
    tab: PrepTab;
    bankSoalView?: 'list' | 'ai_builder';
    reason: string;
  } | null>(null);
  const [authModalState, setAuthModalState] = useState<{
    open: boolean;
    initialMode: 'login' | 'register';
    reason: string | null;
  }>({open: false, initialMode: 'login', reason: null});
  const [playerProfileModalState, setPlayerProfileModalState] = useState<{
    open: boolean;
    initialTab: 'profil' | 'lisensi';
  }>({open: false, initialTab: 'profil'});

  // Tahap 1A local IndexedDB state
  const [packs, setPacks] = useState<QuestionPackRecord[]>([]);
  const [storeCounts, setStoreCounts] = useState<StoreCounts | null>(null);
  const [teacherProfile, setTeacherProfile] = useState<LocalTeacherProfile>(
    DEFAULT_TEACHER_PROFILE,
  );
  const [preferences, setPreferences] = useState<DevicePreferences>(
    DEFAULT_DEVICE_PREFERENCES,
  );
  const [childTouchZone, setChildTouchZone] = useState<boolean>(
    DEFAULT_DEVICE_PREFERENCES.defaultChildTouchZone,
  );
  const [storageStatus, setStorageStatus] =
    useState<PersistentStorageStatus | null>(null);
  const [isReady, setIsReady] = useState(false);

  // Tahap 1B Auth, Hybrid License Cache, Device Slots & Ephemeral IFP Session state
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [signedLicense, setSignedLicense] =
    useState<SignedLicensePayload | null>(null);
  const [licenseIntegrityValid, setLicenseIntegrityValid] = useState(true);
  const [licenseWatermarkMs, setLicenseWatermarkMs] = useState<number | null>(
    null,
  );
  const [devices, setDevices] = useState<RegisteredDeviceRecord[]>([]);
  const [currentFingerprint, setCurrentFingerprint] = useState<string | null>(
    null,
  );
  const [deviceSlotError, setDeviceSlotError] = useState<{
    message: string;
    occupiedDeviceId?: string;
    occupiedDeviceLabel?: string;
  } | null>(null);

  // Ephemeral IFP teaching session (held ONLY in memory on public screens — zero credential persistence)
  const [activeIFPSession, setActiveIFPSession] =
    useState<ActiveIFPSessionInfo | null>(null);
  const [ifpExitNotice, setIfpExitNotice] = useState<string | null>(null);
  const [ifpSyncNotice, setIfpSyncNotice] = useState<string | null>(null);
  const [companionSpeakerEnabled, setCompanionSpeakerEnabled] = useState(false);

  // Tahap 1C-3 Offline-First Cloud Auto-Sync state
  const [syncPendingCount, setSyncPendingCount] = useState(0);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const syncInFlightRef = useRef(false);

  // Tahap 1D Offline-First Remote Config (White-Label, Catalog Overrides, Guardrails)
  const [remoteConfig, setRemoteConfig] = useState<AppRemoteConfig>(
    DEFAULT_REMOTE_CONFIG,
  );
  // Tahap 3C Dynamic Popularity Stats (IndexedDB + Supabase RPC merge)
  const [gamePlayStats, setGamePlayStats] = useState<GamePlayStatsMap>({});
  // Tahap 3D Admin-curated public packs for Siswa/Umum/Guest & locked pack prompt
  const [publicStudentPacks, setPublicStudentPacks] = useState<
    PublicStudentPackEntry[]
  >([]);
  const [lockedStagePackModal, setLockedStagePackModal] =
    useState<LockedStagePackInfo | null>(null);

  const isTeachingActive =
    mode === 'ifp_gate' || mode === 'ifp_hub' || mode === 'ifp_stage';
  const pwaUpdate = usePWAUpdate(isTeachingActive);

  const loadLocalLicenseCache = useCallback(async () => {
    const cached = await loadSignedLicenseFromAuthCache();
    setSignedLicense(cached.payload);
    setLicenseIntegrityValid(cached.integrityValid);
    setLicenseWatermarkMs(cached.lastSeenLocalMs);
  }, []);

  const loadStorageData = useCallback(async () => {
    try {
      await ensureSeedData();
      const [
        loadedPacks,
        loadedCounts,
        loadedProfile,
        loadedPrefs,
        fingerprint,
        queueEntries,
        cachedRemoteCfg,
        cachedPlayStats,
      ] = await Promise.all([
        getAllQuestionPacks(),
        getStoreCounts(),
        getCacheEntry<LocalTeacherProfile>(CACHE_KEYS.TEACHER_PROFILE),
        getCacheEntry<DevicePreferences>(CACHE_KEYS.DEVICE_PREFERENCES),
        getOrCreatePersonalDeviceFingerprint(),
        loadSyncQueue(),
        loadCachedRemoteConfig(),
        loadCachedGamePlayStats(),
      ]);

      setPacks(loadedPacks);
      setStoreCounts(loadedCounts);
      setCurrentFingerprint(fingerprint);
      setSyncPendingCount(queueEntries.length);
      setRemoteConfig(cachedRemoteCfg);
      setGamePlayStats(cachedPlayStats);
      if (loadedProfile) {
        setTeacherProfile(loadedProfile);
      }
      if (loadedPrefs) {
        setPreferences(loadedPrefs);
        setChildTouchZone(loadedPrefs.defaultChildTouchZone);
      }
      setSelectedPackId((prev) =>
        prev && loadedPacks.some((p) => p.id === prev)
          ? prev
          : loadedPacks[0]?.id ?? null,
      );
      await loadLocalLicenseCache();
    } catch {
      // Graceful fallback if IndexedDB is blocked in restricted browser contexts
    } finally {
      setIsReady(true);
    }
  }, [loadLocalLicenseCache]);

  const syncAuthAndServerState = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      setIsAuthenticated(false);
      setAuthEmail(null);
      setDevices([]);
      setDeviceSlotError(null);
      await loadLocalLicenseCache();
      return;
    }

    const {
      data: {session},
    } = await client.auth.getSession();

    if (!session?.user) {
      setIsAuthenticated(false);
      setAuthEmail(null);
      setDevices([]);
      setDeviceSlotError(null);
      await loadLocalLicenseCache();
      return;
    }

    setIsAuthenticated(true);
    setAuthEmail(session.user.email ?? null);

    if (!isOnline) {
      await loadLocalLicenseCache();
      return;
    }

    // 1. Sync signed license payload & extended profile from server
    const [licenseRes, extendedProfile] = await Promise.all([
      syncSignedLicenseFromServer(),
      fetchExtendedProfileFromServer(),
    ]);
    if (licenseRes.ok && licenseRes.data) {
      setSignedLicense(licenseRes.data);
      setLicenseIntegrityValid(true);
      setLicenseWatermarkMs(Date.now());
      const serverProfile: LocalTeacherProfile = {
        teacherName:
          extendedProfile?.teacherName ?? licenseRes.data.teacher_name,
        schoolName: extendedProfile?.schoolName ?? licenseRes.data.school_name,
        activeClassName:
          extendedProfile?.activeClassName ?? licenseRes.data.active_class_name,
        username:
          extendedProfile?.username ?? licenseRes.data.username ?? undefined,
        hobbies: extendedProfile?.hobbies ?? '',
        gradeLevel: extendedProfile?.gradeLevel ?? '',
        cityOrRegion: extendedProfile?.cityOrRegion ?? '',
      };
      setTeacherProfile(serverProfile);
      await setCacheEntry(CACHE_KEYS.TEACHER_PROFILE, serverProfile).catch(
        () => {},
      );
    } else {
      await loadLocalLicenseCache();
    }

    // 2. Register/verify personal device slot (max 1 mobile + 1 desktop)
    const deviceRes = await registerCurrentPersonalDevice();
    if (!deviceRes.ok && deviceRes.code === 'SLOT_OCCUPIED') {
      setDeviceSlotError({
        message: deviceRes.error ?? 'Slot perangkat sudah terisi.',
        occupiedDeviceId: deviceRes.occupiedDeviceId,
        occupiedDeviceLabel: deviceRes.occupiedDeviceLabel,
      });
    } else {
      setDeviceSlotError(null);
    }

    // 3. Load active device slots for Profil management UI
    const registered = await listRegisteredPersonalDevices();
    setDevices(registered);
  }, [isOnline, loadLocalLicenseCache]);

  const probePersistentStorage = useCallback(async () => {
    const status = await requestPersistentStorage();
    setStorageStatus(status);
  }, []);

  useEffect(() => {
    void loadStorageData();
    void probePersistentStorage();
  }, [loadStorageData, probePersistentStorage]);

  // Tahap 1D: Background Remote Config + Starter Free Packs sync when online
  useEffect(() => {
    let active = true;
    void fetchAndCacheRemoteConfig(isOnline).then((res) => {
      if (active) {
        setRemoteConfig(res.config);
      }
    });
    void fetchAndMergeGamePlayStats(isOnline).then((res) => {
      if (active) {
        setGamePlayStats(res.stats);
      }
    });
    if (isOnline) {
      void syncStarterFreePacksToIndexedDb(true).then((count) => {
        if (active && count > 0) {
          void loadStorageData();
        }
      });
    }
    return () => {
      active = false;
    };
  }, [isOnline, loadStorageData]);

  useEffect(() => {
    void syncAuthAndServerState();
    const client = getSupabaseClient();
    if (!client) return;

    const {
      data: {subscription},
    } = client.auth.onAuthStateChange(() => {
      void syncAuthAndServerState();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [syncAuthAndServerState]);

  const triggerTeacherCloudSync = useCallback(async () => {
    if (syncInFlightRef.current) return;
    if (!isOnline || !isAuthenticated || !isSupabaseConfigured) return;

    syncInFlightRef.current = true;
    setIsCloudSyncing(true);
    try {
      const result = await runTeacherCloudAutoSync({
        isOnline,
        teacherAuthorLabel: teacherProfile.teacherName,
      });
      setSyncPendingCount(result.pendingCount);
      setCloudSyncError(result.friendlyError);
      await loadStorageData();
    } catch {
      setCloudSyncError(
        'Sinkronisasi cloud tertunda sementara. Data lokal Anda tetap aman.',
      );
    } finally {
      setIsCloudSyncing(false);
      syncInFlightRef.current = false;
    }
  }, [isOnline, isAuthenticated, teacherProfile.teacherName, loadStorageData]);

  const handlePacksMutated = useCallback(async () => {
    await loadStorageData();
    if (mode === 'prep' && isOnline && isAuthenticated && isSupabaseConfigured) {
      void triggerTeacherCloudSync();
    }
  }, [
    loadStorageData,
    mode,
    isOnline,
    isAuthenticated,
    triggerTeacherCloudSync,
  ]);

  useEffect(() => {
    if (mode === 'prep' && isOnline && isAuthenticated && isSupabaseConfigured) {
      void triggerTeacherCloudSync();
    }
  }, [mode, isOnline, isAuthenticated, triggerTeacherCloudSync]);

  const syncStatusBanner = useMemo(() => {
    const base = deriveSyncBannerState({
      isOnline,
      isSyncing: isCloudSyncing,
      isCloudConnected: isSupabaseConfigured && isAuthenticated,
      pendingCount: syncPendingCount,
      lastError: cloudSyncError,
    });
    return {
      ...base,
      pendingCount: syncPendingCount,
      canManualSync: isOnline && isAuthenticated && isSupabaseConfigured,
    };
  }, [
    isOnline,
    isCloudSyncing,
    isAuthenticated,
    syncPendingCount,
    cloudSyncError,
  ]);

  const licenseEvaluation = useMemo(
    () =>
      evaluateOfflineLicenseAccess({
        payload: signedLicense,
        integrityValid: licenseIntegrityValid,
        lastSeenLocalMs: licenseWatermarkMs,
        nowMs: Date.now(),
        isOnline,
        graceDaysOverride: remoteConfig.offlineGraceDays,
      }),
    [
      signedLicense,
      licenseIntegrityValid,
      licenseWatermarkMs,
      isOnline,
      remoteConfig.offlineGraceDays,
    ],
  );

  // Strictly gate Root Admin Dashboard & Teacher Workspace by verified role,
  // and enforce IFP QR/PIN gate on F5 refresh once hydration finishes.
  const currentUserRole = signedLicense?.role ?? null;
  const isRootAdmin = currentUserRole === 'root_admin';
  const hasTeacherWorkspaceAccess =
    !isAuthenticated || canAccessTeacherWorkspace(currentUserRole ?? 'teacher');
  const hasActiveIfpSession =
    Boolean(activeIFPSession) ||
    ifpHubOrigin === 'prep' ||
    activePlugin !== null;

  useEffect(() => {
    if (!isReady) return;
    const currentRoute = {
      mode,
      prepTab,
      adminSubTab,
      bankView: bankSoalView,
      aiSubStep,
    };
    const guarded = applyRouteSecurityGuard(currentRoute, {
      isRootAdmin,
      hasTeacherWorkspaceAccess,
      hasActiveIfpSession,
    });

    if (guarded.mode !== mode) {
      setMode(guarded.mode);
    }
    if (guarded.prepTab !== prepTab) {
      setPrepTab(guarded.prepTab);
    }
    persistRouteToBrowser(guarded);
  }, [
    isReady,
    mode,
    prepTab,
    adminSubTab,
    bankSoalView,
    aiSubStep,
    isRootAdmin,
    hasTeacherWorkspaceAccess,
    hasActiveIfpSession,
  ]);

  const handleSaveRemoteConfig = useCallback(
    async (nextConfig: AppRemoteConfig) => {
      const res = await saveRemoteConfigAsAdmin(nextConfig, isOnline);
      if (res.ok && res.config) {
        setRemoteConfig(res.config);
      }
      return res;
    },
    [isOnline],
  );

  // Guard active IFP session: dynamic idle auto-logout (15-480 min) + silent anti-sharing kickout
  // Also purges ephemeral teacher cloud packs from shared IFP IndexedDB while preserving bundled packs
  const handleIFPSessionAutoEnded = useCallback(
    (reason: 'revoked' | 'idle_timeout') => {
      hybridAudioPlayer.stop();
      setCompanionSpeakerEnabled(false);
      setActiveIFPSession(null);
      setActivePlugin(null);
      setIfpSyncNotice(null);
      setMode('ifp_gate');
      setIfpExitNotice(
        reason === 'idle_timeout'
          ? `Sesi Layar Mengajar berakhir otomatis setelah ${remoteConfig.ifpIdleTimeoutMinutes} menit tidak aktif.`
          : null,
      );
      void purgeEphemeralIfpTeacherPacks()
        .then(() => loadStorageData())
        .catch(() => {});
    },
    [loadStorageData, remoteConfig.ifpIdleTimeoutMinutes],
  );

  useIFPSessionGuard({
    activeSession: activeIFPSession,
    isOnline,
    idleTimeoutMinutes: remoteConfig.ifpIdleTimeoutMinutes,
    onSessionEnded: handleIFPSessionAutoEnded,
  });

  const handleSaveTeacherProfile = useCallback(
    async (profile: LocalTeacherProfile) => {
      setTeacherProfile(profile);
      try {
        await setCacheEntry(CACHE_KEYS.TEACHER_PROFILE, profile);
        if (isAuthenticated && isOnline) {
          await updateTeacherProfileOnServer(profile);
          await syncAuthAndServerState();
        }
        await loadStorageData();
      } catch {
        // Keep in-memory state if storage is unavailable
      }
    },
    [isAuthenticated, isOnline, loadStorageData, syncAuthAndServerState],
  );

  const handleSavePreferences = useCallback(
    async (nextPrefs: DevicePreferences) => {
      setPreferences(nextPrefs);
      setChildTouchZone(nextPrefs.defaultChildTouchZone);
      try {
        await setCacheEntry(CACHE_KEYS.DEVICE_PREFERENCES, nextPrefs);
        await loadStorageData();
      } catch {
        // Keep in-memory state if storage is unavailable
      }
    },
    [loadStorageData],
  );

  // Automatically fulfill pending login-gated intent once user completes sign-in
  useEffect(() => {
    if (!isAuthenticated || !pendingAuthIntent) return;
    const intent = pendingAuthIntent;
    setPendingAuthIntent(null);

    if (!hasTeacherWorkspaceAccess) {
      if (intent.tab === 'langganan' || intent.tab === 'profil') {
        setPlayerProfileModalState({
          open: true,
          initialTab: intent.tab === 'langganan' ? 'lisensi' : 'profil',
        });
      }
      setMode('gateway');
      return;
    }

    setPrepTab(intent.tab);
    if (intent.bankSoalView) {
      setBankSoalView(intent.bankSoalView);
      if (intent.bankSoalView === 'ai_builder') {
        setAiSubStep('prompt');
      }
      setExternalBankSoalNav({view: intent.bankSoalView, nonce: Date.now()});
    }
    setMode('prep');
  }, [isAuthenticated, hasTeacherWorkspaceAccess, pendingAuthIntent]);

  // Contextual just-in-time routing from Home or Game Lobby to AuthModal / PlayerProfile / Ruang Guru
  const handleOpenHomeFeature = useCallback(
    (intent: HomeFeatureIntent) => {
      if (intent === 'login') {
        if (isAuthenticated && !hasTeacherWorkspaceAccess) {
          setPlayerProfileModalState({open: true, initialTab: 'profil'});
          return;
        }
        setPendingAuthIntent(null);
        setAuthModalState({open: true, initialMode: 'login', reason: null});
        return;
      }

      if (intent === 'ruang_guru') {
        if (isAuthenticated && !hasTeacherWorkspaceAccess) {
          setPlayerProfileModalState({open: true, initialTab: 'profil'});
          return;
        }
        setPendingAuthIntent(null);
        setPrepTab('beranda');
        setMode('prep');
        return;
      }

      if (intent === 'bank_soal') {
        if (isAuthenticated && !hasTeacherWorkspaceAccess) {
          return;
        }
        setPendingAuthIntent(null);
        setPrepTab('bank_soal');
        setBankSoalView('list');
        setExternalBankSoalNav({view: 'list', nonce: Date.now()});
        setMode('prep');
        return;
      }

      if (intent === 'perpustakaan') {
        if (isAuthenticated && !hasTeacherWorkspaceAccess) {
          return;
        }
        setPendingAuthIntent(null);
        setPrepTab('perpustakaan');
        setMode('prep');
        return;
      }

      if (intent === 'ai_builder') {
        if (isAuthenticated && !hasTeacherWorkspaceAccess) {
          return;
        }
        if (!isAuthenticated) {
          setPendingAuthIntent({
            tab: 'bank_soal',
            bankSoalView: 'ai_builder',
            reason:
              'Masuk ke akun guru terlebih dahulu untuk membuat dan menyimpan paket soal baru.',
          });
          setAuthModalState({
            open: true,
            initialMode: 'login',
            reason:
              'Masuk ke akun guru terlebih dahulu untuk membuat dan menyimpan paket soal baru.',
          });
          return;
        }
        setPendingAuthIntent(null);
        setPrepTab('bank_soal');
        setBankSoalView('ai_builder');
        setAiSubStep('prompt');
        setExternalBankSoalNav({view: 'ai_builder', nonce: Date.now()});
        setMode('prep');
        return;
      }

      if (intent === 'langganan') {
        if (!isAuthenticated) {
          setPendingAuthIntent({
            tab: 'langganan',
            reason:
              'Masuk ke akun Anda terlebih dahulu untuk memasukkan Kode Aktivasi lisensi.',
          });
          setAuthModalState({
            open: true,
            initialMode: 'login',
            reason:
              'Masuk ke akun Anda terlebih dahulu untuk memasukkan Kode Aktivasi lisensi.',
          });
          return;
        }
        if (isAuthenticated && !hasTeacherWorkspaceAccess) {
          setPlayerProfileModalState({open: true, initialTab: 'lisensi'});
          return;
        }
        setPendingAuthIntent(null);
        setPrepTab('langganan');
        setMode('prep');
      }
    },
    [isAuthenticated, hasTeacherWorkspaceAccess],
  );

  // Open public school board QR/PIN Gate explicitly (zero-password security preserved)
  const handleEnterIFPGate = useCallback(() => {
    setIfpExitNotice(null);
    setActivePlugin(null);
    setIfpHubOrigin('ifp_gate');
    if (activeIFPSession && !activeIFPSession.isLocalPreview) {
      setMode('ifp_hub');
    } else {
      setMode('ifp_gate');
    }
  }, [activeIFPSession]);

  // Enter Classroom Hub directly from Ruang Guru on teacher's personal laptop (skips redundant QR gate)
  const handleEnterTeachingMode = useCallback(
    (initialPackId?: string) => {
      if (initialPackId) {
        setSelectedPackId(initialPackId);
      }
      setIfpExitNotice(null);
      setActivePlugin(null);
      setIfpHubOrigin('prep');
      setMode('ifp_hub');
    },
    [],
  );

  const handleIFPSessionAuthorized = useCallback(
    (session: ActiveIFPSessionInfo) => {
      setActiveIFPSession(session);
      setIfpExitNotice(null);
      setIfpSyncNotice(null);
      setIfpHubOrigin('ifp_gate');
      if (session.licensePayload) {
        setSignedLicense(session.licensePayload);
        setLicenseIntegrityValid(true);
        setLicenseWatermarkMs(Date.now());
      }
      setMode('ifp_hub');
      void syncTeacherPacksToIfpSession({session, isOnline})
        .then(async (res) => {
          setIfpSyncNotice(res.message);
          await loadStorageData();
        })
        .catch(() => {
          setIfpSyncNotice(
            'Paket lokal siap dimainkan. Sinkronisasi cloud IFP akan dicoba lagi saat daring.',
          );
        });
    },
    [isOnline, loadStorageData],
  );

  // Direct 1-click launch from Game-First Home (auto-selects a compatible pack so Lobby is immediately playable)
  const handleQuickPlayPlugin = useCallback(
    (plugin: GamePluginDefinition) => {
      const currentPack =
        packs.find((p) => p.id === selectedPackId) ?? packs[0] ?? null;
      const currentCompatible =
        currentPack !== null &&
        checkPluginCompatibility(plugin, currentPack).compatible;

      let resolvedPackId = currentPack?.id ?? null;
      if (!currentCompatible) {
        const firstCompatible = packs.find(
          (p) => checkPluginCompatibility(plugin, p).compatible,
        );
        if (firstCompatible) {
          resolvedPackId = firstCompatible.id;
          setSelectedPackId(firstCompatible.id);
        }
      }
      if (resolvedPackId) {
        recordPackUsed(resolvedPackId);
      }

      setStageOrigin('home');
      setActivePlugin(plugin);
      setMode('ifp_stage');
      void recordGamePlayLaunch(plugin.id, isOnline).then((res) => {
        setGamePlayStats(res.stats);
      });
    },
    [isOnline, packs, selectedPackId],
  );

  const handleLaunchPlugin = useCallback(
    (plugin: GamePluginDefinition) => {
      if (selectedPackId) {
        recordPackUsed(selectedPackId);
      }
      setStageOrigin('ifp_hub');
      setActivePlugin(plugin);
      setMode('ifp_stage');
      void recordGamePlayLaunch(plugin.id, isOnline).then((res) => {
        setGamePlayStats(res.stats);
      });
    },
    [isOnline, selectedPackId],
  );

  const handleCreatePackFromLobby = useCallback(() => {
    hybridAudioPlayer.stop();
    if (isAuthenticated && hasTeacherWorkspaceAccess) {
      setActivePlugin(null);
    }
    handleOpenHomeFeature('ai_builder');
  }, [handleOpenHomeFeature, isAuthenticated, hasTeacherWorkspaceAccess]);

  const handleRequirePluginUpgrade = useCallback(() => {
    hybridAudioPlayer.stop();
    if (isAuthenticated && hasTeacherWorkspaceAccess) {
      setActivePlugin(null);
    }
    handleOpenHomeFeature('langganan');
  }, [handleOpenHomeFeature, isAuthenticated, hasTeacherWorkspaceAccess]);

  const handleOpenDiagnosticSandbox = useCallback(() => {
    const sandbox = gamePluginRegistry.getById('ergonomic-storage-sandbox');
    if (!sandbox) return;
    setStageOrigin('prep');
    setActivePlugin(sandbox);
    setMode('ifp_stage');
  }, []);

  const handleExitPluginToHub = useCallback(() => {
    hybridAudioPlayer.stop();
    setActivePlugin(null);
    setMode(
      stageOrigin === 'home'
        ? 'gateway'
        : stageOrigin === 'prep'
          ? 'prep'
          : 'ifp_hub',
    );
  }, [stageOrigin]);

  // Synchronized 2-second long-press exit:
  // - On shared school board (QR/PIN): revokes server session, purges ephemeral packs, returns cleanly to QR/PIN gate.
  // - On teacher's own laptop (from Ruang Guru): returns smoothly back to Ruang Guru.
  const handleExitTeachingMode = useCallback(() => {
    hybridAudioPlayer.stop();
    setCompanionSpeakerEnabled(false);
    const current = activeIFPSession;
    const isPairedPublicBoard = Boolean(current && !current.isLocalPreview);

    if (isPairedPublicBoard && current && isOnline) {
      void revokeIFPSessionViaRpc(
        current.sessionId,
        current.pairingSecret,
        'teacher_exit',
      );
    }
    setActiveIFPSession(null);
    setActivePlugin(null);
    setIfpSyncNotice(null);

    if (ifpHubOrigin === 'prep' && !isPairedPublicBoard) {
      setMode('prep');
      return;
    }

    setIfpExitNotice(
      'Sesi mengajar selesai. Data privat guru dibersihkan dan layar kembali ke gerbang QR/PIN tanpa jejak login.',
    );
    setMode('ifp_gate');
    void purgeEphemeralIfpTeacherPacks()
      .then(() => loadStorageData())
      .catch(() => {});
  }, [activeIFPSession, ifpHubOrigin, isOnline, loadStorageData]);

  const handleCompanionAudioDispatch = useCallback(
    async (payload: CompanionAudioTriggerPayload): Promise<boolean> => {
      if (!activeIFPSession) return false;
      return sendCompanionAudioTrigger(
        activeIFPSession.sessionId,
        payload,
        Boolean(activeIFPSession.isLocalPreview),
      );
    },
    [activeIFPSession],
  );

  const isLoggedInTeacher = isAuthenticated || Boolean(signedLicense);

  // Guard against legacy dummy placeholder cached in IndexedDB when logged out
  const effectiveTeacherProfile: LocalTeacherProfile = useMemo(() => {
    if (isLoggedInTeacher) {
      return teacherProfile;
    }
    const isLegacyDummy =
      teacherProfile.teacherName === 'Ibu Sari Wulandari' ||
      teacherProfile.schoolName === 'SDN 04 Nusantara';
    return isLegacyDummy ? DEFAULT_TEACHER_PROFILE : teacherProfile;
  }, [isLoggedInTeacher, teacherProfile]);

  const totalQuestionCount = useMemo(
    () => packs.reduce((sum, pack) => sum + pack.itemCount, 0),
    [packs],
  );

  // Tahap 3D: Refresh Admin-curated public packs for Siswa/Umum/Guest whenever online/auth/tier changes
  useEffect(() => {
    let active = true;
    void fetchPublicStudentPacks(isOnline).then((res) => {
      if (active) {
        setPublicStudentPacks(res.packs);
      }
    });
    return () => {
      active = false;
    };
  }, [isOnline, isAuthenticated, licenseEvaluation.effectiveTier]);

  const isPairedPublicBoardSession = Boolean(
    activeIFPSession && !activeIFPSession.isLocalPreview,
  );

  // Tahap 3D: Role-aware Question Pack Catalog for Game Lobbies (Siswa/Umum vs Guru/Admin)
  const stagePackCatalog = useMemo(
    () =>
      buildStagePackCatalog({
        localPacks: packs,
        publicStudentPacks,
        role: currentUserRole,
        isAuthenticated,
        isPairedIfpSession: isPairedPublicBoardSession,
        userTier: licenseEvaluation.effectiveTier,
        allowLocalTeacherPreview:
          !isSupabaseConfigured && stageOrigin === 'ifp_hub',
      }),
    [
      packs,
      publicStudentPacks,
      currentUserRole,
      isAuthenticated,
      isPairedPublicBoardSession,
      licenseEvaluation.effectiveTier,
      stageOrigin,
    ],
  );

  const handleSelectStagePack = useCallback(
    (packId: string) => {
      const locked = stagePackCatalog.lockedPacksById[packId];
      if (locked) {
        setLockedStagePackModal(locked);
        return;
      }

      const existsLocally = packs.some((p) => p.id === packId);
      if (existsLocally) {
        recordPackUsed(packId);
        setSelectedPackId(packId);
        return;
      }

      const publicEntry = publicStudentPacks.find((p) => p.id === packId);
      if (publicEntry) {
        void (async () => {
          try {
            await cachePublicStudentPackToLocal(publicEntry);
            await loadStorageData();
          } catch {
            // Non-fatal fallback
          }
          recordPackUsed(packId);
          setSelectedPackId(packId);
        })();
        return;
      }

      recordPackUsed(packId);
      setSelectedPackId(packId);
    },
    [stagePackCatalog.lockedPacksById, packs, publicStudentPacks, loadStorageData],
  );

  const orderedStagePacks = useMemo(
    () =>
      filterAndSortPacks(stagePackCatalog.selectablePacks, {
        sortBy: 'recommended',
        prefs: loadPackDiscoveryPrefs(),
      }),
    [stagePackCatalog.selectablePacks, selectedPackId],
  );

  // Honest identity on IFP header: real paired teacher when connected, player identity for Siswa/Umum, or guest trial
  const stageTeacherProfile: LocalTeacherProfile =
    isPairedPublicBoardSession && activeIFPSession
      ? {
          teacherName: activeIFPSession.teacherName,
          schoolName: activeIFPSession.schoolName,
          activeClassName: activeIFPSession.activeClassName,
        }
      : isLoggedInTeacher
        ? !hasTeacherWorkspaceAccess && currentUserRole
          ? {
              ...effectiveTeacherProfile,
              activeClassName:
                effectiveTeacherProfile.gradeLevel?.trim() ||
                getRoleLabel(currentUserRole),
            }
          : effectiveTeacherProfile
        : {
            teacherName: 'Mode Bermain',
            schoolName: 'SapaDidik Play',
            activeClassName: 'Siap Bermain',
          };

  const stageActivePack = useMemo(() => {
    const selectedAllowed = stagePackCatalog.selectablePacks.find(
      (pack) =>
        pack.id === selectedPackId &&
        !stagePackCatalog.lockedPacksById[pack.id],
    );
    if (selectedAllowed) return selectedAllowed;

    if (stagePackCatalog.defaultPlayablePackId) {
      return (
        stagePackCatalog.selectablePacks.find(
          (pack) => pack.id === stagePackCatalog.defaultPlayablePackId,
        ) ?? null
      );
    }

    return packs[0] ?? null;
  }, [stagePackCatalog, selectedPackId, packs]);

  const publicGameCount = useMemo(
    () => gamePluginRegistry.getAll().filter((p) => !p.isSandbox).length,
    [],
  );

  const isStagePluginLicensed = useMemo(() => {
    if (!activePlugin) return true;
    const override = remoteConfig.gameOverrides[activePlugin.id];
    const requiredTier = normalizeTier(
      override?.minTier ?? activePlugin.minTier ?? 'free',
    );
    return (
      isRootAdmin ||
      hasTierAccess(licenseEvaluation.effectiveTier, requiredTier)
    );
  }, [
    activePlugin,
    remoteConfig.gameOverrides,
    isRootAdmin,
    licenseEvaluation.effectiveTier,
  ]);

  if (!isReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F7F6F2] px-6 text-center text-[#151B26]">
        <div className="w-full max-w-sm space-y-4 rounded-3xl border border-[#DFDCD4] bg-white p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF] text-2xl">
            <span aria-hidden="true">🎓</span>
          </div>
          <div>
            <p className="font-display text-xl font-extrabold tracking-tight text-[#151B26]">
              SapaDidik Play
            </p>
            <p className="mt-1 text-sm font-medium text-[#5F6A7B]">
              Menyiapkan materi belajar Anda...
            </p>
          </div>
          <div className="space-y-2 pt-2">
            <div className="sdp-skeleton h-2.5 w-full rounded-full" />
            <div className="sdp-skeleton mx-auto h-2.5 w-2/3 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {mode === 'gateway' && (
        <ModeGatewayScreen
          remoteConfig={remoteConfig}
          teacherProfile={effectiveTeacherProfile}
          isAuthenticated={isLoggedInTeacher}
          userRole={currentUserRole ?? 'teacher'}
          userTier={licenseEvaluation.effectiveTier}
          isOnline={isOnline}
          isRootAdmin={isRootAdmin}
          packCount={packs.length}
          totalQuestionCount={totalQuestionCount}
          pluginCount={publicGameCount}
          playStats={gamePlayStats}
          onEnterTeacherPrep={() => setMode('prep')}
          onEnterIFPGate={handleEnterIFPGate}
          onQuickPlayPlugin={handleQuickPlayPlugin}
          onOpenFeature={handleOpenHomeFeature}
        />
      )}

      {mode === 'prep' && (
        <TeacherPrepShell
          activeTab={prepTab}
          onChangeTab={setPrepTab}
          adminSubTab={adminSubTab}
          onChangeAdminSubTab={setAdminSubTab}
          bankSoalView={bankSoalView}
          onChangeBankSoalView={setBankSoalView}
          aiSubStep={aiSubStep}
          onChangeAiSubStep={setAiSubStep}
          onEnterTeachingMode={handleEnterTeachingMode}
          onOpenConnectIFP={() => setConnectIFPOpen(true)}
          onBackToGateway={() => setMode('gateway')}
          isOnline={isOnline}
          pwaUpdate={pwaUpdate}
          storageStatus={storageStatus}
          onRetryPersistentStorage={probePersistentStorage}
          packs={packs}
          storeCounts={storeCounts}
          teacherProfile={effectiveTeacherProfile}
          onSaveTeacherProfile={handleSaveTeacherProfile}
          preferences={preferences}
          onSavePreferences={handleSavePreferences}
          registeredPluginCount={publicGameCount}
          isAuthenticated={isAuthenticated}
          authEmail={authEmail}
          signedLicense={signedLicense}
          licenseEvaluation={licenseEvaluation}
          devices={devices}
          currentFingerprint={currentFingerprint}
          deviceSlotError={deviceSlotError}
          onAuthStateChanged={syncAuthAndServerState}
          onSyncLicense={syncAuthAndServerState}
          onPacksMutated={handlePacksMutated}
          syncStatusBanner={syncStatusBanner}
          onTriggerManualSync={triggerTeacherCloudSync}
          remoteConfig={remoteConfig}
          onSaveRemoteConfig={handleSaveRemoteConfig}
          isRootAdmin={isRootAdmin}
          externalBankSoalNav={externalBankSoalNav}
          authGateNotice={pendingAuthIntent?.reason ?? null}
          onDismissAuthGateNotice={() => setPendingAuthIntent(null)}
          onOpenDiagnosticSandbox={handleOpenDiagnosticSandbox}
        />
      )}

      {mode === 'ifp_gate' && (
        <IFPAuthGate
          isOnline={isOnline}
          localFallbackProfile={effectiveTeacherProfile}
          exitNotice={ifpExitNotice}
          remoteConfig={remoteConfig}
          onSessionAuthorized={handleIFPSessionAuthorized}
          onBackToPrep={() => setMode('prep')}
          onBackToGateway={() => setMode('gateway')}
        />
      )}

      {mode === 'ifp_hub' && (
        <IFPGameHub
          packs={packs}
          selectedPackId={selectedPackId}
          onSelectPack={setSelectedPackId}
          teacherProfile={stageTeacherProfile}
          isOnline={isOnline}
          childTouchZone={childTouchZone}
          onToggleChildTouchZone={() => setChildTouchZone((prev) => !prev)}
          onLaunchPlugin={handleLaunchPlugin}
          onExitTeachingMode={handleExitTeachingMode}
          companionSpeakerEnabled={companionSpeakerEnabled}
          onToggleCompanionSpeaker={
            activeIFPSession
              ? () => setCompanionSpeakerEnabled((prev) => !prev)
              : undefined
          }
          activeIFPSession={activeIFPSession}
          ifpSyncNotice={ifpSyncNotice}
          onPacksMutated={loadStorageData}
          remoteConfig={remoteConfig}
          userTier={licenseEvaluation.effectiveTier}
        />
      )}

      {mode === 'ifp_stage' && !activePlugin && (
        <div className="flex min-h-dvh items-center justify-center bg-[#F7F6F2] px-6 text-center text-[#151B26]">
          <div className="w-full max-w-sm space-y-3 rounded-3xl border border-[#DFDCD4] bg-white p-8">
            <p className="font-display text-lg font-extrabold text-[#151B26]">
              Menyiapkan Ruang Bermain...
            </p>
            <div className="sdp-skeleton mx-auto h-2.5 w-2/3 rounded-full" />
          </div>
        </div>
      )}

      {mode === 'ifp_stage' && activePlugin && (
        <IFPTeachingStage
          stageTitle={activePlugin.name}
          stageSubtitle={
            stageActivePack
              ? `Materi: ${stageActivePack.title}`
              : 'Layar Permainan Interaktif'
          }
          teacherProfile={stageTeacherProfile}
          isOnline={isOnline}
          childTouchZone={childTouchZone}
          onToggleChildTouchZone={() => setChildTouchZone((prev) => !prev)}
          onExitStage={handleExitPluginToHub}
          exitLabel={
            stageOrigin === 'home'
              ? 'Kembali'
              : stageOrigin === 'prep'
                ? 'Kembali ke Pengaturan'
                : 'Kembali ke Game'
          }
          companionSpeakerEnabled={companionSpeakerEnabled}
          onToggleCompanionSpeaker={
            activeIFPSession
              ? () => setCompanionSpeakerEnabled((prev) => !prev)
              : undefined
          }
        >
          <activePlugin.component
            activePack={stageActivePack}
            childTouchZone={childTouchZone}
            isOnline={isOnline}
            teacherProfile={stageTeacherProfile}
            storageStatus={storageStatus}
            onDataMutated={loadStorageData}
            companionSpeakerActive={companionSpeakerEnabled}
            onCompanionAudioDispatch={handleCompanionAudioDispatch}
            availablePacks={orderedStagePacks}
            onSelectPack={handleSelectStagePack}
            onCreateNewPack={
              stagePackCatalog.canCreateNewPack
                ? handleCreatePackFromLobby
                : undefined
            }
            onExitToHub={handleExitPluginToHub}
            isLicensedOffline={isStagePluginLicensed}
            onRequireUpgrade={handleRequirePluginUpgrade}
          />
        </IFPTeachingStage>
      )}

      <ConnectIFPModal
        open={connectIFPOpen}
        onClose={() => setConnectIFPOpen(false)}
        isAuthenticated={isAuthenticated}
      />

      <AuthModal
        open={authModalState.open}
        isOnline={isOnline}
        initialMode={authModalState.initialMode}
        reasonBanner={authModalState.reason}
        onClose={() =>
          setAuthModalState((prev) => ({...prev, open: false, reason: null}))
        }
        onAuthSuccess={syncAuthAndServerState}
      />

      <PlayerProfileModal
        open={playerProfileModalState.open}
        initialTab={playerProfileModalState.initialTab}
        isOnline={isOnline}
        authEmail={authEmail}
        signedLicense={signedLicense}
        licenseEvaluation={licenseEvaluation}
        profile={effectiveTeacherProfile}
        remoteConfig={remoteConfig}
        onSaveProfile={handleSaveTeacherProfile}
        onAuthStateChanged={syncAuthAndServerState}
        onClose={() =>
          setPlayerProfileModalState((prev) => ({...prev, open: false}))
        }
      />

      {lockedStagePackModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Lisensi paket soal dibutuhkan"
          data-testid="stage-pack-license-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLockedStagePackModal(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/55 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DFDCD4] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E6] text-[#B45309]">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#151B26]">
                    Paket Soal Khusus Lisensi
                  </h2>
                  <p className="text-xs font-semibold text-[#5F6A7B]">
                    {lockedStagePackModal.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLockedStagePackModal(null)}
                aria-label="Tutup"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#3D4756]">
              Paket soal ini disediakan untuk pengguna dengan lisensi{' '}
              <strong className="text-[#151B26]">
                {TIER_LABELS[lockedStagePackModal.minTier]}
              </strong>{' '}
              atau lebih tinggi. Masukkan Kode Aktivasi untuk langsung
              memainkannya.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="stage-pack-license-activate-btn"
                onClick={() => {
                  setLockedStagePackModal(null);
                  handleOpenHomeFeature('langganan');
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
                  className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 text-sm font-bold text-[#151B26] hover:bg-[#F9F8F5]"
                >
                  <span>
                    Beli Lisensi {TIER_LABELS[lockedStagePackModal.minTier]}
                  </span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <OfflineBanner
        isOnline={isOnline}
        pwaUpdate={pwaUpdate}
        isTeachingActive={isTeachingActive}
      />
    </>
  );
}
