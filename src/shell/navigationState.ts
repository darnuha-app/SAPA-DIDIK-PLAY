import type {AdminSubTab} from '../core/admin/RootAdminDashboard';
import {
  normalizePromptBuilderConfig,
  type PromptBuilderConfig,
} from '../core/questions/promptBuilder';
import type {PrepTab} from './TeacherPrepShell';

export type AppMode = 'gateway' | 'prep' | 'ifp_gate' | 'ifp_hub' | 'ifp_stage';
export type BankSoalView = 'list' | 'library' | 'ai_builder';
export type AiSubStep = 'prompt' | 'import';
export type SidebarMode = 'expanded' | 'mini' | 'hidden';
export type VisibleSidebarMode = 'expanded' | 'mini';

export interface SidebarNavDescriptor {
  id: PrepTab;
  label: string;
  testId: string;
}

export interface AdminSubMenuDescriptor {
  id: AdminSubTab;
  label: string;
}

export const TEACHER_NAV_MENU_ITEMS: readonly SidebarNavDescriptor[] = [
  {id: 'beranda', label: 'Beranda', testId: 'nav-beranda'},
  {id: 'bank_soal', label: 'Bank Soal', testId: 'nav-bank-soal'},
  {id: 'perpustakaan', label: 'Perpustakaan', testId: 'nav-perpustakaan'},
] as const;

export const ROOT_ADMIN_SUB_MENUS: readonly AdminSubMenuDescriptor[] = [
  {id: 'daily_cs', label: 'Lisensi & Guru'},
  {id: 'curation', label: 'Kurasi Soal'},
  {id: 'catalog_promo', label: 'Katalog Game'},
  {id: 'core_branding', label: 'Sistem & Merek'},
  {id: 'prompt_vault', label: 'Pusat Prompt'},
] as const;

/**
 * Guarantees strictly unique Root Admin sidebar sub-menus (5 items) and hides them
 * completely whenever role !== 'root_admin'.
 */
export function getVisibleSidebarAdminMenus(
  isRootAdmin: boolean,
): AdminSubMenuDescriptor[] {
  if (!isRootAdmin) return [];
  const seenIds = new Set<AdminSubTab>();
  const seenLabels = new Set<string>();
  const result: AdminSubMenuDescriptor[] = [];
  for (const item of ROOT_ADMIN_SUB_MENUS) {
    if (seenIds.has(item.id) || seenLabels.has(item.label)) continue;
    seenIds.add(item.id);
    seenLabels.add(item.label);
    result.push(item);
  }
  return result;
}

export interface PersistedNavigationRoute {
  mode: AppMode;
  prepTab: PrepTab;
  adminSubTab: AdminSubTab;
  bankView: BankSoalView;
  aiSubStep: AiSubStep;
}

export const DEFAULT_NAVIGATION_ROUTE: PersistedNavigationRoute = {
  mode: 'gateway',
  prepTab: 'beranda',
  adminSubTab: 'daily_cs',
  bankView: 'list',
  aiSubStep: 'prompt',
};

const VALID_APP_MODES = new Set<AppMode>([
  'gateway',
  'prep',
  'ifp_gate',
  'ifp_hub',
  'ifp_stage',
]);
const VALID_PREP_TABS = new Set<PrepTab>([
  'beranda',
  'bank_soal',
  'perpustakaan',
  'langganan',
  'profil',
  'pengaturan',
  'root_admin',
]);
const VALID_ADMIN_TABS = new Set<AdminSubTab>([
  'daily_cs',
  'curation',
  'catalog_promo',
  'core_branding',
  'prompt_vault',
]);
const VALID_BANK_VIEWS = new Set<BankSoalView>(['list', 'library', 'ai_builder']);
const VALID_AI_STEPS = new Set<AiSubStep>(['prompt', 'import']);

export const NAV_SESSION_STORAGE_KEY = 'sdp_nav_route_v1';
export const SIDEBAR_PREF_STORAGE_KEY = 'sdp_sidebar_pref_v1';
export const PROMPT_DRAFT_STORAGE_KEY = 'sdp_prompt_builder_draft_v1';

export function sanitizeNavigationRoute(
  partial: Partial<PersistedNavigationRoute> | null | undefined,
): PersistedNavigationRoute {
  const mode =
    partial?.mode && VALID_APP_MODES.has(partial.mode)
      ? partial.mode
      : DEFAULT_NAVIGATION_ROUTE.mode;
  const prepTab =
    partial?.prepTab && VALID_PREP_TABS.has(partial.prepTab)
      ? partial.prepTab
      : DEFAULT_NAVIGATION_ROUTE.prepTab;
  const adminSubTab =
    partial?.adminSubTab && VALID_ADMIN_TABS.has(partial.adminSubTab)
      ? partial.adminSubTab
      : DEFAULT_NAVIGATION_ROUTE.adminSubTab;
  const bankView =
    partial?.bankView && VALID_BANK_VIEWS.has(partial.bankView)
      ? partial.bankView
      : DEFAULT_NAVIGATION_ROUTE.bankView;
  const aiSubStep =
    partial?.aiSubStep && VALID_AI_STEPS.has(partial.aiSubStep)
      ? partial.aiSubStep
      : DEFAULT_NAVIGATION_ROUTE.aiSubStep;

  return {mode, prepTab, adminSubTab, bankView, aiSubStep};
}

export function serializeNavigationHash(route: PersistedNavigationRoute): string {
  const params = new URLSearchParams();
  params.set('mode', route.mode);
  if (route.mode === 'prep') {
    params.set('tab', route.prepTab);
    if (route.prepTab === 'root_admin') {
      params.set('admin', route.adminSubTab);
    } else if (route.prepTab === 'bank_soal') {
      params.set('view', route.bankView);
      if (route.bankView === 'ai_builder') {
        params.set('step', route.aiSubStep);
      }
    }
  }
  return `#${params.toString()}`;
}

export function parseNavigationHash(
  hash: string,
): Partial<PersistedNavigationRoute> | null {
  const trimmed = hash.replace(/^#/, '').trim();
  if (!trimmed) return null;
  const params = new URLSearchParams(trimmed);
  const rawMode = params.get('mode') as AppMode | null;
  if (!rawMode || !VALID_APP_MODES.has(rawMode)) {
    return null;
  }
  const parsed: Partial<PersistedNavigationRoute> = {mode: rawMode};
  const rawTab = params.get('tab') as PrepTab | null;
  if (rawTab && VALID_PREP_TABS.has(rawTab)) {
    parsed.prepTab = rawTab;
  }
  const rawAdmin = params.get('admin') as AdminSubTab | null;
  if (rawAdmin && VALID_ADMIN_TABS.has(rawAdmin)) {
    parsed.adminSubTab = rawAdmin;
  }
  const rawView = params.get('view') as BankSoalView | null;
  if (rawView && VALID_BANK_VIEWS.has(rawView)) {
    parsed.bankView = rawView;
  }
  const rawStep = params.get('step') as AiSubStep | null;
  if (rawStep && VALID_AI_STEPS.has(rawStep)) {
    parsed.aiSubStep = rawStep;
  }
  return parsed;
}

export function resolveInitialNavigationRoute(input: {
  search: string;
  hash: string;
  sessionRaw: string | null;
}): PersistedNavigationRoute {
  const searchParams = new URLSearchParams(input.search);
  const fromHash = parseNavigationHash(input.hash);

  let fromSession: Partial<PersistedNavigationRoute> | null = null;
  if (input.sessionRaw) {
    try {
      fromSession = JSON.parse(
        input.sessionRaw,
      ) as Partial<PersistedNavigationRoute>;
    } catch {
      fromSession = null;
    }
  }

  // Explicit URL query flags still work cleanly for deep-links & ?autostart=1
  if (
    searchParams.get('autostart') === '1' ||
    searchParams.get('mode') === 'ifp'
  ) {
    if (fromHash && fromHash.mode === 'ifp_gate') {
      return sanitizeNavigationRoute(fromHash);
    }
    return sanitizeNavigationRoute({mode: 'ifp_gate'});
  }

  if (fromHash) {
    return sanitizeNavigationRoute({
      ...(fromSession ?? {}),
      ...fromHash,
    });
  }

  if (searchParams.get('mode') === 'prep') {
    if (fromSession?.mode === 'prep') {
      return sanitizeNavigationRoute(fromSession);
    }
    return sanitizeNavigationRoute({mode: 'prep'});
  }

  if (fromSession) {
    return sanitizeNavigationRoute(fromSession);
  }

  return {...DEFAULT_NAVIGATION_ROUTE};
}

/**
 * Enforces role & session security invariants when restoring or validating routes after F5 refresh:
 * - Non-root_admin users attempting `root_admin` are safely redirected to `beranda`.
 * - Siswa/Umum accounts without teacher workspace access are kept on `gateway`.
 * - IFP hub/stage routes without an active authorized session return to `ifp_gate` (never bypass QR/PIN).
 */
export function applyRouteSecurityGuard(
  route: PersistedNavigationRoute,
  guards: {
    isRootAdmin: boolean;
    hasTeacherWorkspaceAccess: boolean;
    hasActiveIfpSession: boolean;
  },
): PersistedNavigationRoute {
  let next = sanitizeNavigationRoute(route);

  if (
    (next.mode === 'ifp_hub' || next.mode === 'ifp_stage') &&
    !guards.hasActiveIfpSession
  ) {
    next = {...next, mode: 'ifp_gate'};
  }

  if (next.mode === 'prep' && !guards.hasTeacherWorkspaceAccess) {
    next = {...next, mode: 'gateway', prepTab: 'beranda'};
  }

  if (next.prepTab === 'root_admin' && !guards.isRootAdmin) {
    next = {...next, prepTab: 'beranda'};
  }

  return next;
}

export function loadPersistedRouteFromBrowser(): PersistedNavigationRoute {
  if (typeof window === 'undefined') {
    return {...DEFAULT_NAVIGATION_ROUTE};
  }
  let sessionRaw: string | null = null;
  try {
    sessionRaw = window.sessionStorage.getItem(NAV_SESSION_STORAGE_KEY);
  } catch {
    sessionRaw = null;
  }
  return resolveInitialNavigationRoute({
    search: window.location.search,
    hash: window.location.hash,
    sessionRaw,
  });
}

export function persistRouteToBrowser(route: PersistedNavigationRoute): void {
  if (typeof window === 'undefined') return;
  const sanitized = sanitizeNavigationRoute(route);
  try {
    window.sessionStorage.setItem(
      NAV_SESSION_STORAGE_KEY,
      JSON.stringify(sanitized),
    );
  } catch {
    // Ignore storage quota / private mode restrictions
  }
  try {
    const nextHash = serializeNavigationHash(sanitized);
    if (window.location.hash !== nextHash) {
      const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore history API restrictions
  }
}

export interface SidebarPreference {
  mode: SidebarMode;
  lastVisibleMode: VisibleSidebarMode;
}

export function parseSidebarPreference(raw: string | null): SidebarPreference {
  if (!raw) {
    return {mode: 'expanded', lastVisibleMode: 'expanded'};
  }
  try {
    const parsed = JSON.parse(raw) as Partial<SidebarPreference>;
    const mode: SidebarMode =
      parsed.mode === 'expanded' ||
      parsed.mode === 'mini' ||
      parsed.mode === 'hidden'
        ? parsed.mode
        : 'expanded';
    const lastVisibleMode: VisibleSidebarMode =
      parsed.lastVisibleMode === 'mini' || parsed.lastVisibleMode === 'expanded'
        ? parsed.lastVisibleMode
        : mode === 'mini'
          ? 'mini'
          : 'expanded';
    return {mode, lastVisibleMode};
  } catch {
    return {mode: 'expanded', lastVisibleMode: 'expanded'};
  }
}

export function loadSidebarPreference(): SidebarPreference {
  if (typeof window === 'undefined') {
    return {mode: 'expanded', lastVisibleMode: 'expanded'};
  }
  try {
    return parseSidebarPreference(
      window.localStorage.getItem(SIDEBAR_PREF_STORAGE_KEY),
    );
  } catch {
    return {mode: 'expanded', lastVisibleMode: 'expanded'};
  }
}

export function saveSidebarPreference(pref: SidebarPreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIDEBAR_PREF_STORAGE_KEY, JSON.stringify(pref));
  } catch {
    // Ignore storage failures
  }
}

export interface PromptBuilderDraft {
  config: PromptBuilderConfig;
  customBlockA: string | null;
  templateName: string;
  activeTemplateId: string | null;
}

export function parsePromptBuilderDraft(
  raw: string | null,
): PromptBuilderDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PromptBuilderDraft>;
    if (!parsed || typeof parsed !== 'object' || !parsed.config) {
      return null;
    }
    return {
      config: normalizePromptBuilderConfig(parsed.config),
      customBlockA:
        typeof parsed.customBlockA === 'string' ? parsed.customBlockA : null,
      templateName:
        typeof parsed.templateName === 'string' ? parsed.templateName : '',
      activeTemplateId:
        typeof parsed.activeTemplateId === 'string'
          ? parsed.activeTemplateId
          : null,
    };
  } catch {
    return null;
  }
}

export function loadPromptBuilderDraft(): PromptBuilderDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    return parsePromptBuilderDraft(
      window.sessionStorage.getItem(PROMPT_DRAFT_STORAGE_KEY),
    );
  } catch {
    return null;
  }
}

export function savePromptBuilderDraft(draft: PromptBuilderDraft): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      PROMPT_DRAFT_STORAGE_KEY,
      JSON.stringify(draft),
    );
  } catch {
    // Ignore storage failures
  }
}

export function clearPromptBuilderDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PROMPT_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}
