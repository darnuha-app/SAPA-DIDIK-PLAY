import React from 'react';

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Root safety boundary preventing silent white screens if a stale chunk or
 * unexpected runtime error occurs. Offers a 1-tap reload that also clears
 * outdated Service Worker caches safely without deleting user IndexedDB data.
 */
export class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message =
      error instanceof Error ? error.message : 'Terjadi kendala saat memuat tampilan.';
    return {hasError: true, errorMessage: message};
  }

  componentDidCatch(): void {
    // Keep silent in UI; recovery button handles clean reload.
  }

  private handleReload = async (): Promise<void> => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    } catch {
      // Proceed straight to reload if cache API is restricted
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F7F6F2] px-6 text-center text-[#151B26]">
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-[#DFDCD4] bg-white p-8 shadow-sm">
          <p className="font-display text-xl font-extrabold tracking-tight text-[#151B26]">
            Tampilan Perlu Dimuat Ulang
          </p>
          <p className="text-sm leading-relaxed text-[#5F6A7B]">
            SapaDidik Play mendeteksi pembaruan modul atau cache lama di browser
            Anda. Data soal dan profil Anda tetap aman tersimpan.
          </p>
          {this.state.errorMessage && (
            <p className="rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs text-[#64748B]">
              {this.state.errorMessage}
            </p>
          )}
          <button
            type="button"
            onClick={() => void this.handleReload()}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#1B4FD8] px-5 text-sm font-extrabold text-white transition-colors hover:bg-[#163FB0]"
          >
            Muat Ulang Aplikasi
          </button>
        </div>
      </div>
    );
  }
}
