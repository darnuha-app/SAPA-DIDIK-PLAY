import {useCallback, useEffect, useRef, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';

export interface PWAUpdateState {
  offlineReady: boolean;
  needRefresh: boolean;
  swStatus: 'registering' | 'active' | 'unsupported' | 'error';
  lastCheckedAt: number | null;
  applyUpdate: () => Promise<void>;
  dismissUpdate: () => void;
  checkForUpdates: () => Promise<void>;
}

/**
 * Manages Service Worker registration and safe version updates.
 * Updates NEVER force-reload while an active classroom teaching session is open.
 */
export function usePWAUpdate(isTeachingSessionActive: boolean): PWAUpdateState {
  const [offlineReady, setOfflineReady] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const [swStatus, setSwStatus] = useState<PWAUpdateState['swStatus']>('registering');
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);

  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      setSwStatus('unsupported');
      return;
    }

    if (import.meta.env.DEV) {
      // Self-heal browsers that previously registered dev-sw.js during dev preview
      setSwStatus('unsupported');
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((reg) => reg.unregister())),
        )
        .catch(() => {});
      return;
    }

    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          setNeedRefresh(true);
        },
        onOfflineReady() {
          setOfflineReady(true);
          setSwStatus('active');
        },
        onRegisteredSW(_swUrl, registration) {
          registrationRef.current = registration ?? null;
          setSwStatus('active');
          setLastCheckedAt(Date.now());
        },
        onRegisterError() {
          setSwStatus('error');
        },
      });
      updateFnRef.current = updateSW;
    } catch {
      setSwStatus('error');
    }
  }, []);

  const applyUpdate = useCallback(async () => {
    if (isTeachingSessionActive) {
      return;
    }
    if (updateFnRef.current) {
      await updateFnRef.current(true);
    }
  }, [isTeachingSessionActive]);

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false);
  }, []);

  const checkForUpdates = useCallback(async () => {
    if (!registrationRef.current) {
      setLastCheckedAt(Date.now());
      return;
    }
    try {
      await registrationRef.current.update();
      setLastCheckedAt(Date.now());
    } catch {
      // Offline or unreachable server — fail silently and keep current shell running
      setLastCheckedAt(Date.now());
    }
  }, []);

  return {
    offlineReady,
    needRefresh,
    swStatus,
    lastCheckedAt,
    applyUpdate,
    dismissUpdate,
    checkForUpdates,
  };
}
