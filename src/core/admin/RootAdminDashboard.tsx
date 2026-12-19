import React, {useState} from 'react';
import {
  BookOpenCheck,
  Gamepad2,
  KeyRound,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import {isSupabaseConfigured} from '../auth/supabaseClient';
import type {AppRemoteConfig} from '../config/remoteConfig';
import {AdminTabCatalogPromo} from './AdminTabCatalogPromo';
import {AdminTabContentCuration} from './AdminTabContentCuration';
import {AdminTabCoreBranding} from './AdminTabCoreBranding';
import {AdminTabDailyCS} from './AdminTabDailyCS';

export type AdminSubTab = 'daily_cs' | 'curation' | 'catalog_promo' | 'core_branding';

interface RootAdminDashboardProps {
  isRootAdmin: boolean;
  isOnline: boolean;
  remoteConfig: AppRemoteConfig;
  onSaveRemoteConfig: (
    nextConfig: AppRemoteConfig,
  ) => Promise<{ok: boolean; error?: string; savedToServer?: boolean}>;
}

const ADMIN_TABS: Array<{
  id: AdminSubTab;
  label: string;
  icon: React.ComponentType<{className?: string; 'aria-hidden'?: boolean}>;
}> = [
  {id: 'daily_cs', label: 'Harian & CS', icon: KeyRound},
  {id: 'curation', label: 'Konten & Kurasi', icon: BookOpenCheck},
  {id: 'catalog_promo', label: 'Katalog Game & Promo', icon: Gamepad2},
  {id: 'core_branding', label: 'Pengaturan Inti & Branding', icon: Palette},
];

/**
 * Self-Service Root Admin Dashboard (4 Focused Tabs).
 * Strictly gated by role === 'root_admin' in Teacher Prep Mode and NEVER rendered on IFP screens.
 */
export const RootAdminDashboard: React.FC<RootAdminDashboardProps> = ({
  isRootAdmin,
  isOnline,
  remoteConfig,
  onSaveRemoteConfig,
}) => {
  const [activeTab, setActiveTab] = useState<AdminSubTab>('daily_cs');

  // Defense-in-depth UI gate (server RPCs independently enforce is_root_admin())
  if (!isRootAdmin) {
    return null;
  }

  return (
    <div className="space-y-6" data-testid="root-admin-dashboard">
      {/* Admin Header + 4-Tab Bar */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#0F766E]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Root Admin Terverifikasi ·{' '}
                {isSupabaseConfigured
                  ? 'Terhubung Supabase RPC'
                  : 'Mode Preview Lokal (Jalankan schema.sql untuk Live)'}
              </span>
            </p>
            <h1 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-[#151B26]">
              Panel Kontrol Root Admin
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Kelola lisensi multi-tier, layanan CS guru, kurasi Perpustakaan
              Bersama, katalog game, dan branding aplikasi secara mandiri.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Tab Dashboard Root Admin"
          className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-[#DFDCD4] bg-[#EFECE6] p-1.5 lg:grid-cols-4"
        >
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`admin-tab-btn-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`sdp-pressable inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-center text-xs font-extrabold leading-tight transition-colors sm:gap-2 sm:px-3 ${
                  active
                    ? 'bg-white text-[#1B4FD8] shadow-xs'
                    : 'text-[#475569] hover:text-[#151B26]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span className="min-w-0 break-words">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {activeTab === 'daily_cs' && <AdminTabDailyCS isOnline={isOnline} />}
      {activeTab === 'curation' && (
        <AdminTabContentCuration isOnline={isOnline} />
      )}
      {activeTab === 'catalog_promo' && (
        <AdminTabCatalogPromo
          remoteConfig={remoteConfig}
          isOnline={isOnline}
          onSaveRemoteConfig={onSaveRemoteConfig}
        />
      )}
      {activeTab === 'core_branding' && (
        <AdminTabCoreBranding
          remoteConfig={remoteConfig}
          isOnline={isOnline}
          onSaveRemoteConfig={onSaveRemoteConfig}
        />
      )}
    </div>
  );
};
