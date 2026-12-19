import React, {useCallback, useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  MonitorPlay,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  createIFPPairingSessionViaRpc,
  isSupabaseConfigured,
  pollIFPSessionStatusViaRpc,
  type ActiveIFPSessionInfo,
  type IFPPairingSession,
} from '../auth/authService';
import {saveSignedLicenseToAuthCache} from '../auth/authCache';
import {IFP_PIN_TTL_MS} from '../auth/licenseGrace';
import {encodeIFPQrPayload} from '../auth/qrPayload';
import {
  DEFAULT_REMOTE_CONFIG,
  type AppRemoteConfig,
} from '../config/remoteConfig';
import type {LocalTeacherProfile} from '../storage/schema';
import {useFullscreen} from './useFullscreen';
import {useViewportLock} from './useViewportLock';

interface IFPAuthGateProps {
  isOnline: boolean;
  localFallbackProfile: LocalTeacherProfile;
  exitNotice: string | null;
  remoteConfig?: AppRemoteConfig;
  onSessionAuthorized: (session: ActiveIFPSessionInfo) => void;
  onBackToPrep: () => void;
  onBackToGateway?: () => void;
}

function generateLocalPreviewSession(): IFPPairingSession {
  const randomDigits = String(Math.floor(100000 + Math.random() * 900000));
  const hex = Array.from({length: 32}, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
  return {
    sessionId: `preview-ifp-${Date.now()}`,
    pinCode: randomDigits,
    qrToken: hex,
    pairingSecret: `preview-secret-${hex}`,
    pinExpiresAt: new Date(Date.now() + IFP_PIN_TTL_MS).toISOString(),
    isLocalPreview: true,
  };
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * Zero-Password Authorization Gate for Public Classroom IFP / Smartboard Screens.
 * Strictly prohibits email/password forms or credential persistence on shared school boards.
 */
export const IFPAuthGate: React.FC<IFPAuthGateProps> = ({
  isOnline,
  localFallbackProfile,
  exitNotice,
  remoteConfig = DEFAULT_REMOTE_CONFIG,
  onSessionAuthorized,
  onBackToPrep,
  onBackToGateway,
}) => {
  useViewportLock(true);
  const {isFullscreen, toggleFullscreen} = useFullscreen();

  const [pairing, setPairing] = useState<IFPPairingSession | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(IFP_PIN_TTL_MS);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isExpired = pairing !== null && remainingMs <= 0;

  const generateNewCode = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    if (!isSupabaseConfigured) {
      const localSession = generateLocalPreviewSession();
      setPairing(localSession);
      setRemainingMs(IFP_PIN_TTL_MS);
      setLoading(false);
      return;
    }

    if (!isOnline) {
      setPairing(null);
      setErrorMessage(
        'Sambungkan layar IFP ke internet sebentar untuk membuat kode QR & PIN baru.',
      );
      setLoading(false);
      return;
    }

    const res = await createIFPPairingSessionViaRpc('Layar Mengajar IFP');
    if (!res.ok || !res.data) {
      setPairing(null);
      setErrorMessage(
        res.error ?? 'Gagal membuat kode QR/PIN. Coba ketuk Perbarui Kode.',
      );
      setLoading(false);
      return;
    }

    setPairing(res.data);
    const expiresMs = Date.parse(res.data.pinExpiresAt);
    setRemainingMs(Math.max(0, expiresMs - Date.now()));
    setLoading(false);
  }, [isOnline]);

  useEffect(() => {
    void generateNewCode();
  }, [generateNewCode]);

  // Render crisp high-contrast QR code locally (100% offline capable via qrcode lib)
  useEffect(() => {
    if (!pairing) {
      setQrDataUrl(null);
      return;
    }

    let cancelled = false;
    const payload = encodeIFPQrPayload(pairing.qrToken, pairing.pinCode);
    void QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0B1324',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [pairing]);

  // Countdown tick (2-minute PIN TTL)
  useEffect(() => {
    if (!pairing) return;
    const expiresMs = Date.parse(pairing.pinExpiresAt);

    const tick = () => {
      setRemainingMs(Math.max(0, expiresMs - Date.now()));
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [pairing]);

  // Lightweight RPC polling while waiting for teacher authorization on HP (every 2.5s)
  useEffect(() => {
    if (!pairing || pairing.isLocalPreview || isExpired || !isOnline) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      const res = await pollIFPSessionStatusViaRpc(
        pairing.sessionId,
        pairing.pairingSecret,
      );
      if (cancelled || !res) return;

      if (res.status === 'active') {
        if (res.licensePayload) {
          await saveSignedLicenseToAuthCache(res.licensePayload);
        }
        onSessionAuthorized({
          sessionId: pairing.sessionId,
          pairingSecret: pairing.pairingSecret,
          teacherName: res.teacherName || 'Guru SapaDidik',
          schoolName: res.schoolName || 'Sekolah SapaDidik',
          activeClassName: res.activeClassName || 'Kelas Aktif',
          authorizedAt: res.authorizedAt || new Date().toISOString(),
          licensePayload: res.licensePayload ?? null,
        });
      } else if (res.status === 'expired') {
        setRemainingMs(0);
      }
    };

    const intervalId = window.setInterval(() => {
      void poll();
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [pairing, isExpired, isOnline, onSessionAuthorized]);

  const handleEnterLocalPreview = () => {
    if (!pairing) return;
    onSessionAuthorized({
      sessionId: pairing.sessionId,
      pairingSecret: pairing.pairingSecret,
      teacherName: localFallbackProfile.teacherName,
      schoolName: localFallbackProfile.schoolName,
      activeClassName: localFallbackProfile.activeClassName,
      authorizedAt: new Date().toISOString(),
      licensePayload: null,
      isLocalPreview: true,
    });
  };

  const formattedPin = pairing
    ? `${pairing.pinCode.slice(0, 3)} ${pairing.pinCode.slice(3)}`
    : '--- ---';
  const countdownRatio = Math.max(
    0,
    Math.min(1, remainingMs / IFP_PIN_TTL_MS),
  );

  return (
    <div
      data-testid="ifp-auth-gate"
      className="fixed inset-0 z-30 flex h-dvh w-screen flex-col overflow-hidden bg-[#F2F4F7] text-[#151B26] select-none"
    >
      {/* Compact Executive IFP Top Bar (Zero password/email elements) */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#D2DAE4] bg-white px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            data-testid="ifp-back-home-btn"
            onClick={onBackToGateway ?? onBackToPrep}
            className="sdp-pressable inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D2DAE4] bg-[#F8FAFC] px-3.5 text-sm font-bold text-[#151B26] hover:bg-[#E8EEF5] whitespace-nowrap shrink-0 sm:px-4"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {onBackToGateway ? 'Kembali ke Halaman Utama' : 'Kembali ke Ruang Guru'}
            </span>
            <span className="sm:hidden">Halaman Utama</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display truncate text-base font-extrabold tracking-tight text-[#151B26] sm:text-lg">
              {remoteConfig.appName} · Layar Mengajar Kelas
            </h1>
            <p className="hidden truncate text-xs font-semibold text-[#5F6A7B] sm:block">
              Layar Kelas Siap Dihubungkan · Otomatis keluar setelah{' '}
              {remoteConfig.ifpIdleTimeoutMinutes} menit tidak aktif
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <span
            className={`hidden items-center gap-1.5 text-xs font-bold sm:flex ${
              isOnline ? 'text-[#0F766E]' : 'text-[#B45309]'
            }`}
          >
            {isOnline ? (
              <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isOnline ? 'Siap Terhubung' : 'Tanpa Internet'}</span>
          </span>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Aktifkan layar penuh'}
            className="sdp-pressable inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border border-[#D2DAE4] bg-white px-3.5 text-sm font-bold text-[#151B26] hover:bg-[#E8EEF5] whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden md:inline">
              {isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Classroom Smart-TV Pairing Stage */}
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-4 md:p-6 lg:p-8">
        <div className="w-full max-w-5xl space-y-4">
          {exitNotice && (
            <div
              role="status"
              className="rounded-2xl border border-[#D2DAE4] bg-white px-4 py-3 text-center text-sm font-semibold text-[#3D4756]"
            >
              {exitNotice}
            </div>
          )}

          <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-3xl border border-[#D2DAE4] bg-white md:grid-cols-12">
            {/* Left: Smart-TV High-Contrast Dark Navy QR Bezel */}
            <div className="flex flex-col items-center justify-center bg-[#0F1B2D] p-6 text-white md:col-span-5 md:p-8">
              <div className="mb-4 flex items-center gap-2 text-xs font-bold tracking-wide text-[#93C5FD]">
                <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Pindai QR dari HP Guru</span>
              </div>

              <div className="relative flex h-56 w-56 items-center justify-center rounded-2xl bg-white p-3.5 sm:h-64 sm:w-64">
                {loading ? (
                  <div className="w-full space-y-2 px-4 text-center">
                    <div className="sdp-skeleton mx-auto h-32 w-32 rounded-xl" />
                    <p className="text-xs font-bold text-[#5F6A7B]">
                      Menyiapkan kode QR...
                    </p>
                  </div>
                ) : qrDataUrl && !isExpired ? (
                  <img
                    src={qrDataUrl}
                    alt="Kode QR Otorisasi Layar Mengajar SapaDidik Play"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="px-4 text-center">
                    <p className="text-base font-extrabold text-[#B91C1C]">
                      {isExpired ? 'Kode Kedaluwarsa' : 'Kode Belum Tersedia'}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#5F6A7B]">
                      Ketuk Perbarui Kode di sisi kanan.
                    </p>
                  </div>
                )}
              </div>

              {/* 3-Step Micro Guide (Readable in 2 seconds) */}
              <ol className="mt-5 grid w-full max-w-xs grid-cols-3 gap-2 border-t border-white/15 pt-4 text-center text-[11px] font-semibold text-[#CBD5E1]">
                <li>
                  <span className="font-mono-data block text-xs font-extrabold text-white">
                    1
                  </span>
                  Buka HP Guru
                </li>
                <li>
                  <span className="font-mono-data block text-xs font-extrabold text-white">
                    2
                  </span>
                  Pindai / Ketik PIN
                </li>
                <li>
                  <span className="font-mono-data block text-xs font-extrabold text-[#5EEAD4]">
                    3
                  </span>
                  Layar Terbuka
                </li>
              </ol>
            </div>

            {/* Right: Extra-Jumbo 6-Digit PIN + Countdown Bar + Preview Bypass */}
            <div className="flex flex-col justify-between gap-5 p-6 md:col-span-7 md:p-8">
              <div>
                <p className="text-xs font-bold text-[#1B4FD8]">
                  Buka Sesi Kelas Tanpa Kata Sandi
                </p>
                <h2 className="font-display mt-1 text-2xl font-extrabold tracking-tight text-[#151B26] [text-wrap:balance] md:text-3xl">
                  Pindai QR atau Masukkan 6 Digit PIN di HP Guru
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#3D4756]">
                  Sandi guru tidak pernah tersimpan di papan tulis sekolah. Sesi
                  otomatis bersih saat pindah kelas, idle{' '}
                  {remoteConfig.ifpIdleTimeoutMinutes} menit, atau tombol keluar
                  ditahan 2 detik.
                </p>
              </div>

              {/* Giant Anti-Glare 6-Digit PIN Display */}
              <div className="rounded-2xl border-2 border-[#0F1B2D] bg-[#F8FAFC] px-5 py-5 text-center">
                <p className="text-xs font-bold text-[#5F6A7B]">
                  PIN Sementara 6 Digit (Berlaku 2 Menit)
                </p>
                <p
                  data-testid="ifp-pin-display"
                  className={`mt-2 font-mono-data text-5xl font-extrabold tracking-[0.2em] tabular-nums sm:text-6xl lg:text-[4.25rem] lg:leading-none ${
                    isExpired ? 'text-[#94A3B8] line-through' : 'text-[#0F1B2D]'
                  }`}
                >
                  {formattedPin}
                </p>

                {/* Compositor-only 2-minute countdown progress bar */}
                <div
                  aria-hidden="true"
                  className="mx-auto mt-4 h-2 w-full max-w-sm overflow-hidden rounded-full bg-[#E2E8F0]"
                >
                  <div
                    className={`h-full w-full origin-left transition-colors ${
                      isExpired
                        ? 'bg-[#B91C1C]'
                        : remainingMs < 30_000
                          ? 'bg-[#B45309]'
                          : 'bg-[#0F766E]'
                    }`}
                    style={{transform: `scaleX(${countdownRatio})`}}
                  />
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-3 text-sm font-bold">
                  <span
                    data-testid="ifp-pin-countdown"
                    className={`tabular-nums ${
                      isExpired
                        ? 'text-[#B91C1C]'
                        : remainingMs < 30_000
                          ? 'text-[#B45309]'
                          : 'text-[#0F766E]'
                    }`}
                  >
                    {isExpired
                      ? 'Masa berlaku habis (2 menit)'
                      : `Berlaku ${formatCountdown(remainingMs)} lagi`}
                  </span>

                  <button
                    type="button"
                    data-testid="ifp-refresh-code-btn"
                    onClick={() => void generateNewCode()}
                    disabled={loading}
                    className="sdp-pressable inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D2DAE4] bg-white px-4 text-sm font-bold text-[#151B26] hover:bg-[#E8EEF5] disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Perbarui Kode</span>
                  </button>
                </div>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-sm font-semibold text-[#991B1B]"
                >
                  {errorMessage}
                </p>
              )}

              {/* Friendly Trial Mode Entry when Cloud Pairing is not yet active */}
              {!isSupabaseConfigured ? (
                <div className="flex flex-col gap-3 rounded-2xl border border-[#D2DAE4] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#151B26]">
                      Mode Uji Coba Kelas · Layar Kelas Siap Dihubungkan
                    </p>
                    <p className="mt-0.5 text-xs text-[#5F6A7B]">
                      Anda dapat langsung mencoba tampilan permainan kelas di
                      layar ini tanpa harus masuk akun terlebih dahulu.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="ifp-preview-enter-btn"
                    onClick={handleEnterLocalPreview}
                    className="sdp-pressable inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-5 text-sm font-extrabold text-white hover:bg-[#163FB0] whitespace-nowrap"
                  >
                    <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Buka Pilihan Game (Uji Coba)</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 text-xs font-semibold text-[#5F6A7B]">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                  <span>
                    Menunggu otorisasi aman dari HP Guru. Layar otomatis terbuka
                    begitu QR dipindai atau 6 digit PIN dikonfirmasi.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
