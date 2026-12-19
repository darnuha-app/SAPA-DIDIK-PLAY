import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ConnectIFPModal} from './core/auth/ConnectIFPModal';
import {
  getOrCreatePersonalDeviceFingerprint,
  loadSignedLicenseFromAuthCache,
} from './core/auth/authCache';
import {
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
import {
  getSupabaseClient,
  isSupabaseConfigured,
} from './core/auth/supabaseClient';
import {
  loadSyncQueue,
  runTeacherCloudAutoSync,
  syncTeacherPacksToIfpSession,
} from './core/cloud/cloudSyncService';
import {deriveSyncBannerState} from './core/cloud/syncLogic';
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
import {gamePluginRegistry} from './core/registry/pluginRegistry';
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
import {ModeGatewayScreen} from './shell/ModeGatewayScreen';
import {TeacherPrepShell, type PrepTab} from './shell/TeacherPrepShell';

// Register declarative plugins once at startup (strict Core vs Plugin separation)
registerAllGamePlugins();

type AppMode = 'gateway' | 'prep' | 'ifp_gate' | 'ifp_hub' | 'ifp_stage';

function getInitialAppMode(): AppMode {
  if (typeof window === 'undefined') {
    return 'gateway';
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1' || params.get('mode') === 'ifp') {
    return 'ifp_gate';
  }
  if (params.get('mode') === 'prep') {
    return 'prep';
  }
  return 'gateway';
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [mode, setMode] = useState<AppMode>(getInitialAppMode);
  const [prepTab, setPrepTab] = useState<PrepTab>('beranda');
  const [activePlugin, setActivePlugin] = useState<GamePluginDefinition | null>(
    null,
  );
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);
  const [connectIFPOpen, setConnectIFPOpen] = useState(false);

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
      ] = await Promise.all([
        getAllQuestionPacks(),
        getStoreCounts(),
        getCacheEntry<LocalTeacherProfile>(CACHE_KEYS.TEACHER_PROFILE),
        getCacheEntry<DevicePreferences>(CACHE_KEYS.DEVICE_PREFERENCES),
        getOrCreatePersonalDeviceFingerprint(),
        loadSyncQueue(),
        loadCachedRemoteConfig(),
      ]);

      setPacks(loadedPacks);
      setStoreCounts(loadedCounts);
      setCurrentFingerprint(fingerprint);
      setSyncPendingCount(queueEntries.length);
      setRemoteConfig(cachedRemoteCfg);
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

    // 1. Sync signed license payload & profile from server RPC
    const licenseRes = await syncSignedLicenseFromServer();
    if (licenseRes.ok && licenseRes.data) {
      setSignedLicense(licenseRes.data);
      setLicenseIntegrityValid(true);
      setLicenseWatermarkMs(Date.now());
      const serverProfile: LocalTeacherProfile = {
        teacherName: licenseRes.data.teacher_name,
        schoolName: licenseRes.data.school_name,
        activeClassName: licenseRes.data.active_class_name,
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

  // Strictly gate Root Admin Dashboard ONLY to verified root_admin in Teacher Prep Mode (never IFP)
  const isRootAdmin = signedLicense?.role === 'root_admin';

  useEffect(() => {
    if (prepTab === 'root_admin' && !isRootAdmin) {
      setPrepTab('beranda');
    }
  }, [prepTab, isRootAdmin]);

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

  const handleEnterTeachingMode = useCallback(
    (initialPackId?: string) => {
      if (initialPackId) {
        setSelectedPackId(initialPackId);
      }
      setIfpExitNotice(null);
      setActivePlugin(null);
      if (activeIFPSession) {
        setMode('ifp_hub');
      } else {
        setMode('ifp_gate');
      }
    },
    [activeIFPSession],
  );

  const handleIFPSessionAuthorized = useCallback(
    (session: ActiveIFPSessionInfo) => {
      setActiveIFPSession(session);
      setIfpExitNotice(null);
      setIfpSyncNotice(null);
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

  const handleLaunchPlugin = useCallback((plugin: GamePluginDefinition) => {
    setActivePlugin(plugin);
    setMode('ifp_stage');
  }, []);

  const handleExitPluginToHub = useCallback(() => {
    hybridAudioPlayer.stop();
    setActivePlugin(null);
    setMode('ifp_hub');
  }, []);

  // Synchronized 2-second long-press exit: revokes active IFP session on server,
  // purges ephemeral private teacher packs from shared IFP IndexedDB, and returns to QR/PIN gate cleanly
  const handleExitTeachingMode = useCallback(() => {
    hybridAudioPlayer.stop();
    setCompanionSpeakerEnabled(false);
    const current = activeIFPSession;
    if (current && !current.isLocalPreview && isOnline) {
      void revokeIFPSessionViaRpc(
        current.sessionId,
        current.pairingSecret,
        'teacher_exit',
      );
    }
    setActiveIFPSession(null);
    setActivePlugin(null);
    setIfpSyncNotice(null);
    setIfpExitNotice(
      'Sesi mengajar selesai. Data privat guru dibersihkan dan layar kembali ke gerbang QR/PIN tanpa jejak login.',
    );
    setMode('ifp_gate');
    void purgeEphemeralIfpTeacherPacks()
      .then(() => loadStorageData())
      .catch(() => {});
  }, [activeIFPSession, isOnline, loadStorageData]);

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

  // Honest identity on IFP header: real paired teacher when connected, honest guest trial before pairing
  const stageTeacherProfile: LocalTeacherProfile =
    activeIFPSession && !activeIFPSession.isLocalPreview
      ? {
          teacherName: activeIFPSession.teacherName,
          schoolName: activeIFPSession.schoolName,
          activeClassName: activeIFPSession.activeClassName,
        }
      : isLoggedInTeacher
        ? effectiveTeacherProfile
        : {
            teacherName: 'Mode Uji Coba Kelas',
            schoolName: 'Layar Kelas Siap Dihubungkan',
            activeClassName: 'Siap Mengajar',
          };

  const activePack =
    packs.find((pack) => pack.id === selectedPackId) ?? packs[0] ?? null;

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
          userTier={licenseEvaluation.effectiveTier}
          isOnline={isOnline}
          isRootAdmin={isRootAdmin}
          packCount={packs.length}
          totalQuestionCount={totalQuestionCount}
          pluginCount={gamePluginRegistry.getAll().length}
          onEnterTeacherPrep={() => setMode('prep')}
          onEnterIFPGate={() => handleEnterTeachingMode()}
        />
      )}

      {mode === 'prep' && (
        <TeacherPrepShell
          activeTab={prepTab}
          onChangeTab={setPrepTab}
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
          registeredPluginCount={gamePluginRegistry.getAll().length}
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

      {mode === 'ifp_stage' && activePlugin && (
        <IFPTeachingStage
          stageTitle={activePlugin.name}
          stageSubtitle={
            activePack ? `Paket: ${activePack.title}` : 'Layar Mengajar Kelas'
          }
          teacherProfile={stageTeacherProfile}
          isOnline={isOnline}
          childTouchZone={childTouchZone}
          onToggleChildTouchZone={() => setChildTouchZone((prev) => !prev)}
          onExitStage={handleExitPluginToHub}
          exitLabel="Selesai Mengajar & Keluar"
          companionSpeakerEnabled={companionSpeakerEnabled}
          onToggleCompanionSpeaker={
            activeIFPSession
              ? () => setCompanionSpeakerEnabled((prev) => !prev)
              : undefined
          }
        >
          <activePlugin.component
            activePack={activePack}
            childTouchZone={childTouchZone}
            isOnline={isOnline}
            teacherProfile={stageTeacherProfile}
            storageStatus={storageStatus}
            onDataMutated={loadStorageData}
            companionSpeakerActive={companionSpeakerEnabled}
            onCompanionAudioDispatch={handleCompanionAudioDispatch}
            onExitToHub={handleExitPluginToHub}
          />
        </IFPTeachingStage>
      )}

      <ConnectIFPModal
        open={connectIFPOpen}
        onClose={() => setConnectIFPOpen(false)}
        isAuthenticated={isAuthenticated}
      />

      <OfflineBanner
        isOnline={isOnline}
        pwaUpdate={pwaUpdate}
        isTeachingActive={isTeachingActive}
      />
    </>
  );
}
