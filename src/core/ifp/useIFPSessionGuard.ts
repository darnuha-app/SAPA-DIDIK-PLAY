import {useEffect, useRef} from 'react';
import {
  pollIFPSessionStatusViaRpc,
  revokeIFPSessionViaRpc,
  touchIFPSessionActivityViaRpc,
  type ActiveIFPSessionInfo,
} from '../auth/authService';
import {saveSignedLicenseToAuthCache} from '../auth/authCache';
import {clampIfpIdleMinutes} from '../config/remoteConfig';
import {isIdleExpired} from '../auth/licenseGrace';

interface UseIFPSessionGuardOptions {
  activeSession: ActiveIFPSessionInfo | null;
  isOnline: boolean;
  idleTimeoutMinutes?: number;
  onSessionEnded: (reason: 'revoked' | 'idle_timeout') => void;
}

const POLL_REVOCATION_INTERVAL_MS = 20_000;
const IDLE_CHECK_INTERVAL_MS = 15_000;
const HEARTBEAT_MIN_GAP_MS = 5 * 60 * 1000;

/**
 * Enforces:
 * 1) Configurable Auto-Logout Idle on the IFP public screen (default 120 min, clamped 15–480 min, even offline).
 * 2) Silent Anti-Sharing / Instant Classroom Switch kickout when online.
 * 3) Zero unnecessary traffic while offline so active classes continue uninterrupted.
 */
export function useIFPSessionGuard({
  activeSession,
  isOnline,
  idleTimeoutMinutes = 120,
  onSessionEnded,
}: UseIFPSessionGuardOptions): void {
  const effectiveIdleTimeoutMs = clampIfpIdleMinutes(idleTimeoutMinutes) * 60 * 1000;
  const lastActivityRef = useRef<number>(Date.now());
  const lastHeartbeatRef = useRef<number>(Date.now());
  const onSessionEndedRef = useRef(onSessionEnded);
  onSessionEndedRef.current = onSessionEnded;

  // Reset activity timestamp whenever a new IFP session starts
  useEffect(() => {
    if (!activeSession) return;
    const now = Date.now();
    lastActivityRef.current = now;
    lastHeartbeatRef.current = now;
  }, [activeSession]);

  // Listen for touch/pointer/keyboard interactions to keep the idle window alive
  useEffect(() => {
    if (!activeSession) return;

    const recordActivity = () => {
      const now = Date.now();
      lastActivityRef.current = now;

      if (
        isOnline &&
        !activeSession.isLocalPreview &&
        now - lastHeartbeatRef.current >= HEARTBEAT_MIN_GAP_MS
      ) {
        lastHeartbeatRef.current = now;
        void touchIFPSessionActivityViaRpc(
          activeSession.sessionId,
          activeSession.pairingSecret,
        );
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'touchstart',
    ];
    for (const evt of events) {
      window.addEventListener(evt, recordActivity, {passive: true});
    }

    const idleTimer = window.setInterval(() => {
      if (isIdleExpired(lastActivityRef.current, Date.now(), effectiveIdleTimeoutMs)) {
        if (isOnline && !activeSession.isLocalPreview) {
          void revokeIFPSessionViaRpc(
            activeSession.sessionId,
            activeSession.pairingSecret,
            'idle_timeout',
          );
        }
        onSessionEndedRef.current('idle_timeout');
      }
    }, IDLE_CHECK_INTERVAL_MS);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, recordActivity);
      }
      window.clearInterval(idleTimer);
    };
  }, [activeSession, isOnline, effectiveIdleTimeoutMs]);

  // Lightweight online-only revocation check (anti-sharing / classroom switch)
  useEffect(() => {
    if (!activeSession || activeSession.isLocalPreview || !isOnline) {
      return;
    }

    let cancelled = false;

    const checkSession = async () => {
      const result = await pollIFPSessionStatusViaRpc(
        activeSession.sessionId,
        activeSession.pairingSecret,
      );
      if (cancelled || !result) {
        // Offline or transient network error -> keep teaching session alive!
        return;
      }

      if (result.status === 'revoked' || result.status === 'expired') {
        onSessionEndedRef.current(
          result.revokeReason === 'idle_timeout' ? 'idle_timeout' : 'revoked',
        );
        return;
      }

      if (result.licensePayload) {
        void saveSignedLicenseToAuthCache(result.licensePayload);
      }
    };

    const intervalId = window.setInterval(() => {
      void checkSession();
    }, POLL_REVOCATION_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [activeSession, isOnline]);
}
