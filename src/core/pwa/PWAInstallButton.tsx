import React, {useState} from 'react';
import {CheckCircle2, Download, Share, X} from 'lucide-react';
import {usePWAInstall} from './usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="flex items-center gap-2 text-sm font-medium text-[#047857]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Aplikasi sudah terpasang di perangkat ini</span>
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Pasang Aplikasi</span>
      </button>
    );
  }

  const label = isIOS ? 'Cara Pasang di iOS' : 'Cara Pasang Aplikasi';

  if (variant === 'compact' && !isIOS) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1324] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] whitespace-nowrap shrink-0"
      >
        {isIOS ? (
          <Share className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1324]/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3
                id="pwa-install-guide-title"
                className="text-lg font-bold text-[#0B1324]"
              >
                {isIOS ? 'Pasang di iPhone / iPad' : 'Pasang SapaDidik Play (PWA)'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan pasang aplikasi"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#334155]">
                <li>
                  1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah bawah Safari.
                </li>
                <li>
                  2. Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
                </li>
                <li>
                  3. Ketuk <strong>Tambah</strong> agar aplikasi siap dipakai tanpa internet.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#334155]">
                <li>
                  1. Buka menu browser (ikon titik tiga atau ikon pasang di bilah alamat).
                </li>
                <li>
                  2. Pilih <strong>Pasang aplikasi (Install SapaDidik Play)</strong>.
                </li>
                <li>
                  3. Setelah terpasang, aplikasi dapat dibuka langsung dari layar utama walau offline.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#0B1324] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B]"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
