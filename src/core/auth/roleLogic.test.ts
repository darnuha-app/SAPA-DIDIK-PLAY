import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessAdminDashboard,
  canAccessTeacherWorkspace,
  canCreateOrEditPacks,
  canUseSchoolBoardQr,
  extractDisplayIdentifier,
  getRoleLabel,
  INTERNAL_USERNAME_EMAIL_DOMAIN,
  isInternalUsernameEmail,
  isPlayerOnlyRole,
  isRootAdminRole,
  normalizeUserRole,
  resolveLoginIdentifierToEmail,
  sanitizeSignupRole,
  usernameToInternalEmail,
  validateUsername,
} from './roleLogic';

test('normalizeUserRole recognizes all 4 roles and defaults safely to teacher for legacy payloads', () => {
  assert.equal(normalizeUserRole('student'), 'student');
  assert.equal(normalizeUserRole('general'), 'general');
  assert.equal(normalizeUserRole('teacher'), 'teacher');
  assert.equal(normalizeUserRole('root_admin'), 'root_admin');
  assert.equal(normalizeUserRole(undefined), 'teacher');
  assert.equal(normalizeUserRole('unknown_role'), 'teacher');
  assert.equal(normalizeUserRole('unknown_role', 'student'), 'student');
});

test('sanitizeSignupRole strictly blocks root_admin privilege escalation during self-signup', () => {
  assert.equal(sanitizeSignupRole('student'), 'student');
  assert.equal(sanitizeSignupRole('general'), 'general');
  assert.equal(sanitizeSignupRole('teacher'), 'teacher');
  assert.equal(sanitizeSignupRole('root_admin'), 'student');
  assert.equal(sanitizeSignupRole('ROOT_ADMIN'), 'student');
  assert.equal(sanitizeSignupRole(''), 'student');
  assert.equal(sanitizeSignupRole(null), 'student');
});

test('role permission matrix separates Siswa/Umum/Guest from Guru and Root Admin', () => {
  // Guest (null)
  assert.equal(canAccessTeacherWorkspace(null), false);
  assert.equal(canCreateOrEditPacks(null), false);
  assert.equal(canUseSchoolBoardQr(null), false);
  assert.equal(canAccessAdminDashboard(null), false);
  assert.equal(isPlayerOnlyRole(null), true);
  assert.equal(getRoleLabel(null), 'Tamu');

  // Student (Siswa)
  assert.equal(canAccessTeacherWorkspace('student'), false);
  assert.equal(canCreateOrEditPacks('student'), false);
  assert.equal(canUseSchoolBoardQr('student'), false);
  assert.equal(canAccessAdminDashboard('student'), false);
  assert.equal(isPlayerOnlyRole('student'), true);
  assert.equal(getRoleLabel('student'), 'Siswa');

  // General (Umum)
  assert.equal(canAccessTeacherWorkspace('general'), false);
  assert.equal(canCreateOrEditPacks('general'), false);
  assert.equal(canUseSchoolBoardQr('general'), false);
  assert.equal(canAccessAdminDashboard('general'), false);
  assert.equal(isPlayerOnlyRole('general'), true);
  assert.equal(getRoleLabel('general'), 'Umum');

  // Teacher (Guru)
  assert.equal(canAccessTeacherWorkspace('teacher'), true);
  assert.equal(canCreateOrEditPacks('teacher'), true);
  assert.equal(canUseSchoolBoardQr('teacher'), true);
  assert.equal(canAccessAdminDashboard('teacher'), false);
  assert.equal(isPlayerOnlyRole('teacher'), false);
  assert.equal(isRootAdminRole('teacher'), false);

  // Root Admin
  assert.equal(canAccessTeacherWorkspace('root_admin'), true);
  assert.equal(canCreateOrEditPacks('root_admin'), true);
  assert.equal(canUseSchoolBoardQr('root_admin'), true);
  assert.equal(canAccessAdminDashboard('root_admin'), true);
  assert.equal(isPlayerOnlyRole('root_admin'), false);
  assert.equal(isRootAdminRole('root_admin'), true);
});

test('validateUsername enforces safe format and blocks reserved system names on signup', () => {
  assert.deepEqual(validateUsername('  Budi_SD4  '), {
    valid: true,
    normalized: 'budi_sd4',
    error: null,
  });
  assert.equal(validateUsername('ani.kelas5').valid, true);

  // Too short / too long
  assert.equal(validateUsername('ab').valid, false);
  assert.equal(validateUsername('a'.repeat(25)).valid, false);

  // Disallowed characters or dot placement
  assert.equal(validateUsername('budi santoso').valid, false);
  assert.equal(validateUsername('budi@sd').valid, false);
  assert.equal(validateUsername('.budi').valid, false);
  assert.equal(validateUsername('budi.').valid, false);
  assert.equal(validateUsername('budi..123').valid, false);

  // Reserved system names blocked on signup
  assert.equal(validateUsername('root_admin').valid, false);
  assert.equal(validateUsername('admin').valid, false);
  assert.equal(validateUsername('sapadidik').valid, false);
});

test('resolveLoginIdentifierToEmail preserves legacy email accounts including adminsapadidik@gmail.com and maps usernames cleanly', () => {
  const adminLogin = resolveLoginIdentifierToEmail('  AdminSapaDidik@gmail.com ');
  assert.equal(adminLogin.ok, true);
  assert.equal(adminLogin.kind, 'email');
  assert.equal(adminLogin.email, 'adminsapadidik@gmail.com');

  const usernameLogin = resolveLoginIdentifierToEmail('Rina_Kelas4');
  assert.equal(usernameLogin.ok, true);
  assert.equal(usernameLogin.kind, 'username');
  assert.equal(
    usernameLogin.email,
    `rina_kelas4@${INTERNAL_USERNAME_EMAIL_DOMAIN}`,
  );
  assert.equal(isInternalUsernameEmail(usernameLogin.email), true);
  assert.equal(isInternalUsernameEmail('adminsapadidik@gmail.com'), false);

  // Leading @ convenience
  const withAt = resolveLoginIdentifierToEmail('@budi.sd');
  assert.equal(withAt.ok, true);
  assert.equal(withAt.email, usernameToInternalEmail('budi.sd'));

  // Invalid inputs rejected cleanly
  assert.equal(resolveLoginIdentifierToEmail('').ok, false);
  assert.equal(resolveLoginIdentifierToEmail('not-an-email@').ok, false);
  assert.equal(resolveLoginIdentifierToEmail('a').ok, false);
});

test('extractDisplayIdentifier shows @username for internal accounts and real email for legacy accounts', () => {
  assert.equal(
    extractDisplayIdentifier({
      username: 'siti_5a',
      email: `siti_5a@${INTERNAL_USERNAME_EMAIL_DOMAIN}`,
    }),
    '@siti_5a',
  );
  assert.equal(
    extractDisplayIdentifier({
      username: null,
      email: 'adminsapadidik@gmail.com',
    }),
    'adminsapadidik@gmail.com',
  );
  assert.equal(
    extractDisplayIdentifier({
      username: null,
      email: `siswa_baru@${INTERNAL_USERNAME_EMAIL_DOMAIN}`,
    }),
    '@siswa_baru',
  );
});
