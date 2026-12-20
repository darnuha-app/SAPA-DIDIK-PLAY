import assert from 'node:assert/strict';
import test from 'node:test';
import type {PublicStudentPackEntry} from '../cloud/sharedLibraryService';
import {PACK_SCHEMA_VERSION, type QuestionPackRecord} from '../storage/schema';
import {buildStagePackCatalog} from './stagePackSelectorLogic';

const BUNDLED_PACK: QuestionPackRecord = {
  id: 'pack-bundled-1',
  title: 'Berhitung Dasar (Fase A)',
  level: 'SD',
  phase: 'A',
  kelas: '1-2',
  subject: 'Matematika',
  bahasa: 'id-ID',
  schemaVersion: PACK_SCHEMA_VERSION,
  source: 'bundled',
  supportedTypes: ['pilihan_ganda'],
  itemCount: 3,
  createdAt: 1000,
  updatedAt: 1000,
};

const TEACHER_CUSTOM_PACK: QuestionPackRecord = {
  id: 'pack-teacher-private',
  title: 'Ulangan Harian Privat Bu Sari',
  level: 'SD',
  phase: 'B',
  kelas: '3-4',
  subject: 'IPA',
  bahasa: 'id-ID',
  schemaVersion: PACK_SCHEMA_VERSION,
  source: 'user_custom',
  supportedTypes: ['pilihan_ganda'],
  itemCount: 5,
  createdAt: 2000,
  updatedAt: 2000,
};

const PUBLIC_FREE_PACK: PublicStudentPackEntry = {
  id: 'pub-free-1',
  title: 'Pecahan Visual & Jam',
  level: 'SD',
  phase: 'B',
  kelas: '3-4',
  subject: 'Matematika',
  bahasa: 'id-ID',
  visibility: 'official',
  authorLabel: 'Tim SapaDidik',
  voiceLabel: '',
  supportedTypes: ['pilihan_ganda', 'boolean'],
  itemCount: 4,
  updatedAt: 3000,
  fromCloudServer: true,
  items: [],
  audienceScope: 'public_all',
  minTier: 'free',
  unlocked: true,
};

const PUBLIC_PRO_PACK: PublicStudentPackEntry = {
  id: 'pub-pro-1',
  title: 'Olimpiade Sains Terpadu',
  level: 'SMP',
  phase: 'D',
  kelas: '7-9',
  subject: 'IPA',
  bahasa: 'id-ID',
  visibility: 'official',
  authorLabel: 'Tim SapaDidik',
  voiceLabel: '',
  supportedTypes: ['pilihan_ganda'],
  itemCount: 8,
  updatedAt: 4000,
  fromCloudServer: true,
  items: [],
  audienceScope: 'public_all',
  minTier: 'pro',
  unlocked: false,
};

test('Siswa (free) cannot create packs, never sees private teacher packs, and sees locked Pro public packs', () => {
  const result = buildStagePackCatalog({
    localPacks: [BUNDLED_PACK, TEACHER_CUSTOM_PACK],
    publicStudentPacks: [PUBLIC_FREE_PACK, PUBLIC_PRO_PACK],
    role: 'student',
    isAuthenticated: true,
    isPairedIfpSession: false,
    userTier: 'free',
  });

  assert.equal(result.canCreateNewPack, false);
  assert.deepEqual(
    result.selectablePacks.map((p) => p.id),
    ['pack-bundled-1', 'pub-free-1', 'pub-pro-1'],
  );
  assert.equal(result.selectablePacks.some((p) => p.id === 'pack-teacher-private'), false);
  assert.equal(Boolean(result.lockedPacksById['pub-pro-1']), true);
  assert.equal(result.lockedPacksById['pub-pro-1'].minTier, 'pro');
  assert.equal(result.lockedPacksById['pub-free-1'], undefined);
  assert.equal(result.defaultPlayablePackId, 'pack-bundled-1');
});

test('Umum (pro) unlocks Pro public packs, hides private teacher packs, and cannot create new packs', () => {
  const result = buildStagePackCatalog({
    localPacks: [BUNDLED_PACK, TEACHER_CUSTOM_PACK],
    publicStudentPacks: [
      PUBLIC_FREE_PACK,
      {...PUBLIC_PRO_PACK, unlocked: true},
    ],
    role: 'general',
    isAuthenticated: true,
    isPairedIfpSession: false,
    userTier: 'pro',
  });

  assert.equal(result.canCreateNewPack, false);
  assert.deepEqual(
    result.selectablePacks.map((p) => p.id),
    ['pack-bundled-1', 'pub-free-1', 'pub-pro-1'],
  );
  assert.equal(result.lockedPacksById['pub-pro-1'], undefined);
});

test('Guru sees private custom packs + bundled + public packs and keeps canCreateNewPack enabled', () => {
  const result = buildStagePackCatalog({
    localPacks: [BUNDLED_PACK, TEACHER_CUSTOM_PACK],
    publicStudentPacks: [PUBLIC_FREE_PACK, PUBLIC_PRO_PACK],
    role: 'teacher',
    isAuthenticated: true,
    isPairedIfpSession: false,
    userTier: 'free',
  });

  assert.equal(result.canCreateNewPack, true);
  assert.deepEqual(
    result.selectablePacks.map((p) => p.id),
    ['pack-bundled-1', 'pack-teacher-private', 'pub-free-1', 'pub-pro-1'],
  );
  assert.equal(Boolean(result.lockedPacksById['pub-pro-1']), true);
});

test('Root Admin unlocks all public packs and keeps full workspace permissions', () => {
  const result = buildStagePackCatalog({
    localPacks: [BUNDLED_PACK, TEACHER_CUSTOM_PACK],
    publicStudentPacks: [PUBLIC_FREE_PACK, PUBLIC_PRO_PACK],
    role: 'root_admin',
    isAuthenticated: true,
    isPairedIfpSession: false,
    userTier: 'free',
  });

  assert.equal(result.canCreateNewPack, true);
  assert.equal(result.lockedPacksById['pub-pro-1'], undefined);
});
