import React, {useState} from 'react';
import {
  BookOpenCheck,
  FileCode2,
  Gamepad2,
  KeyRound,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import type {InspectorState} from '../../shell/InspectorPanel';
import {isSupabaseConfigured} from '../auth/supabaseClient';
import type {AppRemoteConfig} from '../config/remoteConfig';
import {AdminTabCatalogPromo} from './AdminTabCatalogPromo';
import {AdminTabContentCuration} from './AdminTabContentCuration';
import {AdminTabCoreBranding} from './AdminTabCoreBranding';
import {AdminTabDailyCS} from './AdminTabDailyCS';
import {AdminTabPromptVault} from './AdminTabPromptVault';

export type AdminSubTab =
  | 'daily_cs'
  | 'curation'
  | 'catalog_promo'
  | 'core_branding'
  | 'prompt_vault';

interface RootAdminDashboardProps {
  isRootAdmin: boolean;
  isOnline: boolean;
  remoteConfig: AppRemoteConfig;
  onSaveRemoteConfig: (
    nextConfig: AppRemoteConfig,
  ) => Promise<{ok: boolean; error?: string; savedToServer?: boolean}>;
  activeSubTab?: AdminSubTab;
  onChangeSubTab?: (tab: AdminSubTab) => void;
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
  onOpenPromptBuilder?: () => void;
}

const ADMIN_TABS: Array<{
  id: AdminSubTab;
  label: string;
  icon: React.ComponentType<{className?: string; 'aria-hidden'?: boolean}>;
}> = [
  {id: 'daily_cs', label: 'Lisensi & Guru', icon: KeyRound},
  {id: 'curation', label: 'Kurasi Soal', icon: BookOpenCheck},
  {id: 'catalog_promo', label: 'Katalog Game', icon: Gamepad2},
  {id: 'core_branding', label: 'Sistem & Merek', icon: Palette},
  {id: 'prompt_vault', label: 'Pusat Prompt', icon: FileCode2},
];

/**
 * Self-Service Root Admin Dashboard (Pure Single-Tab Viewport inside 3-Column Shell).
 * Strictly gated by role === 'root_admin' in Teacher Prep Mode and NEVER rendered on IFP screens.
 */
export const RootAdminDashboard: React.FC<RootAdminDashboardProps> = ({
  isRootAdmin,
  isOnline,
  remoteConfig,
  onSaveRemoteConfig,
  activeSubTab,
  onChangeSubTab,
  onInspect,
  onOpenPromptBuilder,
}) => {
  const [internalTab, setInternalTab] = useState<AdminSubTab>('daily_cs');
  const currentTab = activeSubTab ?? internalTab;

  const handleSelectTab = (tab: AdminSubTab) => {
    if (onChangeSubTab) {
      onChangeSubTab(tab);
    } else {
      setInternalTab(tab);
      onInspect?.(null, false);
    }
  };

  // Defense-in-depth UI gate (server RPCs independently enforce is_root_admin())
  if (!isRootAdmin) {
    return null;
  }

  return (
    <div className="space-y-4" data-testid="root-admin-dashboard">
      {/* Compact Admin Context Header + Pure Sub-Tab Bar (Zero Clipping even with Right Inspector Open) */}
      <section className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[#DFDCD4] bg-white px-4 py-3 2xl:flex-row 2xl:items-center">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ECFAF8] text-[#0F766E]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display truncate text-sm font-extrabold text-[#151B26] sm:text-base">
              Root Admin
            </h2>
            <p className="truncate text-[11px] font-medium text-[#5F6A7B]">
              {isSupabaseConfigured
                ? 'Kelola lisensi, kurasi soal, katalog game, merek, dan prompt'
                : 'Mode lokal tanpa server'}
            </p>
          </div>
        </div>

        {/* Pure Tab Switcher (strictly 1 tab active in Column 2; all 5 tabs visible cleanly) */}
        <div
          role="tablist"
          aria-label="Tab Dashboard Root Admin"
          className="flex max-w-full flex-wrap items-center gap-1 rounded-xl bg-[#EFECE6] p-1"
        >
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`admin-tab-btn-${tab.id}`}
                onClick={() => handleSelectTab(tab.id)}
                className={`sdp-pressable inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#1B4FD8] shadow-xs'
                    : 'text-[#475569] hover:text-[#151B26]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Strictly ONE tab content rendered in Column 2 at a time */}
      {currentTab === 'daily_cs' && (
        <AdminTabDailyCS isOnline={isOnline} onInspect={onInspect} />
      )}
      {currentTab === 'curation' && (
        <AdminTabContentCuration
          isRootAdmin={isRootAdmin}
          isOnline={isOnline}
          onInspect={onInspect}
        />
      )}
      {currentTab === 'catalog_promo' && (
        <AdminTabCatalogPromo
          remoteConfig={remoteConfig}
          isOnline={isOnline}
          onSaveRemoteConfig={onSaveRemoteConfig}
          onInspect={onInspect}
        />
      )}
      {currentTab === 'core_branding' && (
        <AdminTabCoreBranding
          remoteConfig={remoteConfig}
          isOnline={isOnline}
          onSaveRemoteConfig={onSaveRemoteConfig}
          onInspect={onInspect}
        />
      )}
      {currentTab === 'prompt_vault' && (
        <AdminTabPromptVault
          isOnline={isOnline}
          onInspect={onInspect}
          onOpenPromptBuilder={onOpenPromptBuilder}
        />
      )}
    </div>
  );
};
