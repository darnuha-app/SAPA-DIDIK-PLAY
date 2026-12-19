import React, {useCallback, useEffect, useRef, useState} from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Keyboard,
  MonitorOff,
  MonitorPlay,
  Volume2,
  X,
} from 'lucide-react';
import {subscribeCompanionSpeaker} from '../media/companionSpeaker';
import {
  authorizeIFPSessionViaRpc,
  isSupabaseConfigured,
  listActiveIFPSessionsForTeacher,
  revokeIFPSessionViaRpc,
  type TeacherActiveIFPRecord,
} from './authService';
import {parseIFPQrOrPinInput} from './qrPayload';

interface ConnectIFPModalProps {
  open: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
}

type PairTab = 'pin' | 'qr';

/**
 * Dual-method IFP connection dialog for Teacher's HP/Laptop:
 * 1) Manual 6-Digit PIN (instant & glare-proof)
 * 2) Camera QR Scanner (via getUserMedia + jsQR) with automatic seamless fallback to PIN if camera is denied.
 */
export const ConnectIFPModal: React.FC<ConnectIFPModalProps> = ({
  open,
  onClose,
  isAuthenticated,
}) => {
  const [activeTab, setActiveTab] = useState<PairTab>('pin');
  const [pinInput, setPinInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [activeSessions, setActiveSessions] = useState<TeacherActiveIFPRecord[]>(
    [],
  );
  const [companionSessionId, setCompanionSessionId] = useState<string | null>(
    null,
  );
  const [lastCompanionText, setLastCompanionText] = useState<string | null>(
    null,
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const scanningLockRef = useRef<boolean>(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const refreshActiveIFPSessions = useCallback(async () => {
    if (!isAuthenticated || !isSupabaseConfigured) {
      setActiveSessions([]);
      return;
    }
    const list = await listActiveIFPSessionsForTeacher();
    setActiveSessions(list);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!companionSessionId) return;
    const unsubscribe = subscribeCompanionSpeaker(
      companionSessionId,
      (payload) => {
        setLastCompanionText(payload.text || 'Audio diputar di HP Guru');
      },
    );
    return () => {
      unsubscribe();
    };
  }, [companionSessionId]);

  useEffect(() => {
    if (open) {
      setFeedback(null);
      setPinInput('');
      void refreshActiveIFPSessions();
    } else {
      stopCamera();
    }
  }, [open, refreshActiveIFPSessions, stopCamera]);

  const submitPairing = useCallback(
    async (raw: string) => {
      const parsed = parseIFPQrOrPinInput(raw);
      if (!parsed) {
        setFeedback({
          type: 'error',
          text: 'Masukkan 6 digit angka PIN dari layar IFP atau pindai kode QR SapaDidik yang valid.',
        });
        return;
      }

      if (!isSupabaseConfigured) {
        setFeedback({
          type: 'info',
          text: `Format PIN/QR valid (${parsed.pinCode ?? 'QR Token'}). Hubungkan Supabase di .env untuk mengotorisasi layar IFP secara live.`,
        });
        return;
      }

      if (!isAuthenticated) {
        setFeedback({
          type: 'error',
          text: 'Silakan masuk ke akun guru terlebih dahulu sebelum menghubungkan Layar Mengajar.',
        });
        return;
      }

      setBusy(true);
      setFeedback(null);
      const res = await authorizeIFPSessionViaRpc(parsed);
      setBusy(false);

      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: res.error ?? 'PIN tidak cocok atau sudah kedaluwarsa.',
        });
        return;
      }

      stopCamera();
      setPinInput('');
      setFeedback({
        type: 'success',
        text: res.message ?? 'Layar Mengajar berhasil dihubungkan!',
      });
      await refreshActiveIFPSessions();
    },
    [isAuthenticated, refreshActiveIFPSessions, stopCamera],
  );

  // Start/stop camera scanner cleanly when QR tab is active
  useEffect(() => {
    if (!open || activeTab !== 'qr') {
      stopCamera();
      return;
    }

    let cancelled = false;
    scanningLockRef.current = false;

    const startScanner = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setActiveTab('pin');
        setFeedback({
          type: 'info',
          text: 'Kamera tidak tersedia pada peramban ini. Silakan ketik 6 digit PIN dari layar IFP.',
        });
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: {ideal: 'environment'}},
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const scanFrame = () => {
          if (cancelled || scanningLockRef.current) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d', {willReadFrequently: true});
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(
                0,
                0,
                canvas.width,
                canvas.height,
              );
              const decoded = jsQR(
                imageData.data,
                imageData.width,
                imageData.height,
                {inversionAttempts: 'dontInvert'},
              );
              if (decoded?.data) {
                const parsed = parseIFPQrOrPinInput(decoded.data);
                if (parsed) {
                  scanningLockRef.current = true;
                  stopCamera();
                  setActiveTab('pin');
                  void submitPairing(decoded.data);
                  return;
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch {
        // Edge case: Camera permission denied or hardware busy -> fall back seamlessly to 6-digit PIN!
        if (!cancelled) {
          stopCamera();
          setActiveTab('pin');
          setFeedback({
            type: 'info',
            text: 'Akses kamera tidak diizinkan atau tidak ditemukan. Gunakan input manual 6 digit PIN di bawah ini.',
          });
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [activeTab, open, stopCamera, submitPairing]);

  const handleDisconnectSession = async (sessionId: string) => {
    setBusy(true);
    await revokeIFPSessionViaRpc(sessionId, null, 'manual_revoke');
    setBusy(false);
    setFeedback({
      type: 'info',
      text: 'Sesi Layar Mengajar telah diputus dari jarak jauh.',
    });
    await refreshActiveIFPSessions();
  };

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-ifp-modal-title"
      data-testid="connect-ifp-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1324]/60 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="connect-ifp-modal-title"
              className="text-lg font-extrabold text-[#0B1324]"
            >
              Hubungkan Layar Mengajar (IFP)
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Buka Layar Mengajar di papan tulis sekolah, lalu pilih PIN 6 digit
              atau pindai QR.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Tutup dialog hubungkan layar mengajar"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#475569] hover:bg-[#F1F5F9]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Equal-Priority Method Switcher: Manual 6-Digit PIN & Camera QR Scanner */}
        <div
          role="tablist"
          aria-label="Metode hubungkan layar mengajar"
          className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[#E8EEF5] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pin'}
            data-testid="pair-tab-pin"
            onClick={() => setActiveTab('pin')}
            className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors ${
              activeTab === 'pin'
                ? 'bg-white text-[#0B1324] shadow-xs'
                : 'text-[#475569] hover:text-[#0B1324]'
            }`}
          >
            <Keyboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Ketik 6 Digit PIN</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'qr'}
            data-testid="pair-tab-qr"
            onClick={() => setActiveTab('qr')}
            className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors ${
              activeTab === 'qr'
                ? 'bg-white text-[#0B1324] shadow-xs'
                : 'text-[#475569] hover:text-[#0B1324]'
            }`}
          >
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Scan QR Kamera</span>
          </button>
        </div>

        {/* Tab 1: Manual 6-Digit PIN */}
        {activeTab === 'pin' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitPairing(pinInput);
            }}
            className="mt-5 space-y-4"
          >
            <div>
              <label
                htmlFor="ifp-manual-pin-input"
                className="block text-sm font-bold text-[#0B1324]"
              >
                Masukkan 6 Digit PIN dari Layar IFP
              </label>
              <input
                id="ifp-manual-pin-input"
                data-testid="ifp-manual-pin-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                value={pinInput}
                onChange={(e) =>
                  setPinInput(e.target.value.replace(/[^0-9\s-]/g, ''))
                }
                placeholder="Contoh: 482910"
                className="mt-2 min-h-[60px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center font-mono-data text-3xl font-extrabold tracking-[0.25em] text-[#0B1324] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-[#475569]">
                Cocok bila kamera HP buram atau layar IFP memantulkan lampu kelas.
              </p>
            </div>

            <button
              type="submit"
              data-testid="submit-ifp-pin-btn"
              disabled={busy || pinInput.replace(/\D/g, '').length !== 6}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-sm font-extrabold text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {busy ? 'Menghubungkan...' : 'Otorisasi & Buka Layar Mengajar'}
              </span>
            </button>
          </form>
        )}

        {/* Tab 2: Camera QR Scanner */}
        {activeTab === 'qr' && (
          <div className="mt-5 space-y-3">
            <div className="relative overflow-hidden rounded-2xl border-2 border-[#0B1324] bg-[#0B1324] aspect-[4/3]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-44 w-44 rounded-2xl border-2 border-white/90" />
              </div>
            </div>
            <p className="text-center text-xs font-medium text-[#475569]">
              Arahkan kamera HP ke kode QR besar pada Layar Mengajar IFP. Jika
              sulit fokus, pindah ke tab <strong>Ketik 6 Digit PIN</strong>.
            </p>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            data-testid="connect-ifp-feedback"
            className={`mt-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                : feedback.type === 'error'
                  ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
            }`}
          >
            {feedback.type === 'success' && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Active IFP Session Monitor (Anti-Sharing visibility) */}
        {activeSessions.length > 0 && (
          <div className="mt-5 border-t border-[#E2E8F0] pt-4">
            <p className="text-xs font-bold text-[#0B1324]">
              Layar Mengajar Aktif Saat Ini ({activeSessions.length}/1)
            </p>
            <div className="mt-2 space-y-2">
              {activeSessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0B1324]">
                      {session.device_label}
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      Menghubungkan layar baru akan otomatis memutus layar ini.
                    </p>
                  </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        data-testid={`companion-listen-${session.id}`}
                        onClick={() =>
                          setCompanionSessionId((prev) =>
                            prev === session.id ? null : session.id,
                          )
                        }
                        className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
                          companionSessionId === session.id
                            ? 'border-[#047857] bg-[#047857] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#0B1324] hover:bg-[#EFF6FF]'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {companionSessionId === session.id
                            ? 'Speaker HP Aktif'
                            : 'Speaker HP'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (companionSessionId === session.id) {
                            setCompanionSessionId(null);
                          }
                          void handleDisconnectSession(session.id);
                        }}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-[#B91C1C] bg-white px-3 text-xs font-bold text-[#991B1B] hover:bg-[#FEF2F2]"
                      >
                        <MonitorOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Putus</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {companionSessionId && (
                <p className="mt-2 text-[11px] font-semibold text-[#047857]">
                  Mode Speaker Pendamping aktif di perangkat ini (tanpa unggah
                  file audio ke server).
                  {lastCompanionText
                    ? ` Terakhir diputar: "${lastCompanionText.slice(0, 60)}"`
                    : ''}
                </p>
              )}
            </div>
          )}
      </div>
    </div>
  );
};
