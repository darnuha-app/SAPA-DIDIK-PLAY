import React from 'react';
import {RefreshCw, WifiOff, X} from 'lucide-react';
import type {PWAUpdateState} from './usePWAUpdate';

interface OfflineBannerProps {
  isOnline: boolean;
  pwaUpdate: PWAUpdateState;
  isTeachingActive: boolean;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOnline,
  pwaUpdate,
  isTeachingActive,
}) => {
  const showUpdateNotice = pwaUpdate.needRefresh && !isTeachingActive;
  const showOfflineToast = !isOnline && !isTeachingActive;

  if (!showOfflineToast && !showUpdateNotice) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-4 z-40 flex max-w-sm flex-col gap-2 md:bottom-5 md:right-5"
    >
      {!isOnline && (
        <div className="flex items-center gap-3 rounded-xl border border-[#F59E0B] bg-[#FFFBEB] px-4 py-3 text-sm font-medium text-[#92400E] shadow-md">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Mode Offline Aktif — Menggunakan penyimpanan lokal</span>
        </div>
      )}

      {showUpdateNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1E3A8A] shadow-md">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium">Pembaruan aplikasi siap diterapkan.</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void pwaUpdate.applyUpdate()}
              className="min-h-[40px] rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF] whitespace-nowrap"
            >
              Perbarui
            </button>
            <button
              type="button"
              onClick={pwaUpdate.dismissUpdate}
              aria-label="Tunda pembaruan aplikasi"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#1E3A8A] hover:bg-[#DBEAFE]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
