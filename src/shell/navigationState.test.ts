import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_PROMPT_CONFIG} from '../core/questions/promptBuilder';
import {
  ROOT_ADMIN_SUB_MENUS,
  TEACHER_NAV_MENU_ITEMS,
  applyRouteSecurityGuard,
  getVisibleSidebarAdminMenus,
  parsePromptBuilderDraft,
  parseSidebarPreference,
  resolveInitialNavigationRoute,
  serializeNavigationHash,
} from './navigationState';

test('Sidebar menu builder exposes 3 unique teacher items and strictly 5 unique Root Admin sub-menus ONLY for root_admin', () => {
  const teacherIds = TEACHER_NAV_MENU_ITEMS.map((item) => item.id);
  assert.equal(new Set(teacherIds).size, 3);

  // Non-admin must receive zero Root Admin items
  assert.deepEqual(getVisibleSidebarAdminMenus(false), []);

  // Root Admin must receive exactly 5 unique items matching specification
  const adminItems = getVisibleSidebarAdminMenus(true);
  assert.equal(adminItems.length, 5);
  assert.equal(new Set(adminItems.map((i) => i.id)).size, 5);
  assert.equal(new Set(adminItems.map((i) => i.label)).size, 5);
  assert.deepEqual(
    adminItems.map((i) => i.label),
    [
      'Lisensi & Guru',
      'Kurasi Soal',
      'Katalog Game',
      'Sistem & Merek',
      'Pusat Prompt',
    ],
  );
  assert.equal(ROOT_ADMIN_SUB_MENUS.length, 5);
});

test('Navigation persistence restores Bank Soal -> Buat Soal and Root Admin -> Kurasi Soal accurately across refresh (F5)', () => {
  const buatSoalHash = serializeNavigationHash({
    mode: 'prep',
    prepTab: 'bank_soal',
    adminSubTab: 'daily_cs',
    bankView: 'ai_builder',
    aiSubStep: 'prompt',
  });
  assert.equal(
    buatSoalHash,
    '#mode=prep&tab=bank_soal&view=ai_builder&step=prompt',
  );

  const restoredBankSoal = resolveInitialNavigationRoute({
    search: '',
    hash: buatSoalHash,
    sessionRaw: null,
  });
  assert.equal(restoredBankSoal.mode, 'prep');
  assert.equal(restoredBankSoal.prepTab, 'bank_soal');
  assert.equal(restoredBankSoal.bankView, 'ai_builder');

  const adminHash = serializeNavigationHash({
    mode: 'prep',
    prepTab: 'root_admin',
    adminSubTab: 'curation',
    bankView: 'list',
    aiSubStep: 'prompt',
  });
  const restoredAdmin = resolveInitialNavigationRoute({
    search: '?mode=prep',
    hash: adminHash,
    sessionRaw: null,
  });
  assert.equal(restoredAdmin.mode, 'prep');
  assert.equal(restoredAdmin.prepTab, 'root_admin');
  assert.equal(restoredAdmin.adminSubTab, 'curation');

  // SessionStorage fallback when hash is absent
  const restoredFromSession = resolveInitialNavigationRoute({
    search: '',
    hash: '',
    sessionRaw: JSON.stringify({
      mode: 'prep',
      prepTab: 'bank_soal',
      bankView: 'ai_builder',
    }),
  });
  assert.equal(restoredFromSession.mode, 'prep');
  assert.equal(restoredFromSession.prepTab, 'bank_soal');
  assert.equal(restoredFromSession.bankView, 'ai_builder');
});

test('Route security guard blocks non-admin Root Admin restoration, blocks student workspace access, and enforces IFP QR/PIN gate on refresh', () => {
  const nonAdminAttempt = applyRouteSecurityGuard(
    {
      mode: 'prep',
      prepTab: 'root_admin',
      adminSubTab: 'curation',
      bankView: 'list',
      aiSubStep: 'prompt',
    },
    {
      isRootAdmin: false,
      hasTeacherWorkspaceAccess: true,
      hasActiveIfpSession: false,
    },
  );
  assert.equal(nonAdminAttempt.mode, 'prep');
  assert.equal(nonAdminAttempt.prepTab, 'beranda');

  const verifiedAdminAttempt = applyRouteSecurityGuard(
    {
      mode: 'prep',
      prepTab: 'root_admin',
      adminSubTab: 'curation',
      bankView: 'list',
      aiSubStep: 'prompt',
    },
    {
      isRootAdmin: true,
      hasTeacherWorkspaceAccess: true,
      hasActiveIfpSession: false,
    },
  );
  assert.equal(verifiedAdminAttempt.prepTab, 'root_admin');
  assert.equal(verifiedAdminAttempt.adminSubTab, 'curation');

  // IFP Hub/Stage without active session must fall back to QR/PIN gate
  const ifpRefresh = applyRouteSecurityGuard(
    {
      mode: 'ifp_hub',
      prepTab: 'beranda',
      adminSubTab: 'daily_cs',
      bankView: 'list',
      aiSubStep: 'prompt',
    },
    {
      isRootAdmin: false,
      hasTeacherWorkspaceAccess: true,
      hasActiveIfpSession: false,
    },
  );
  assert.equal(ifpRefresh.mode, 'ifp_gate');

  // Student/Umum role cannot enter Teacher Prep workspace
  const studentAttempt = applyRouteSecurityGuard(
    {
      mode: 'prep',
      prepTab: 'bank_soal',
      adminSubTab: 'daily_cs',
      bankView: 'list',
      aiSubStep: 'prompt',
    },
    {
      isRootAdmin: false,
      hasTeacherWorkspaceAccess: false,
      hasActiveIfpSession: false,
    },
  );
  assert.equal(studentAttempt.mode, 'gateway');
});

test('Sidebar preference and Prompt Builder draft parsers handle valid and malformed payloads safely', () => {
  assert.deepEqual(parseSidebarPreference(null), {
    mode: 'expanded',
    lastVisibleMode: 'expanded',
  });
  assert.deepEqual(
    parseSidebarPreference(
      JSON.stringify({mode: 'hidden', lastVisibleMode: 'mini'}),
    ),
    {mode: 'hidden', lastVisibleMode: 'mini'},
  );
  assert.deepEqual(parseSidebarPreference('not-json'), {
    mode: 'expanded',
    lastVisibleMode: 'expanded',
  });

  const parsedDraft = parsePromptBuilderDraft(
    JSON.stringify({
      config: {
        ...DEFAULT_PROMPT_CONFIG,
        topik: 'Pecahan Campuran Kelas 4',
        referenceNotes: 'CP Fase B Matematika',
      },
      customBlockA: null,
      templateName: 'Draft MTK',
      activeTemplateId: null,
    }),
  );
  assert.ok(parsedDraft);
  assert.equal(parsedDraft.config.topik, 'Pecahan Campuran Kelas 4');
  assert.equal(parsedDraft.config.referenceNotes, 'CP Fase B Matematika');
  assert.equal(parsedDraft.templateName, 'Draft MTK');
  assert.equal(parsePromptBuilderDraft('{corrupt'), null);
});
