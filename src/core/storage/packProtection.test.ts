import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_STORE_NAMES,
  QUESTION_TYPES,
  STORE_NAMES,
  type QuestionPackRecord,
} from './schema';
import {canDeletePack, evaluatePackWritePermission} from './packProtection';

const bundledPack: QuestionPackRecord = {
  id: 'bundled-fase-a-geometri',
  title: 'Bentuk Geometri Dasar',
  level: 'SD',
  phase: 'A',
  subject: 'Matematika',
  schemaVersion: 1,
  source: 'bundled',
  supportedTypes: ['pilihan_ganda', 'pair'],
  itemCount: 4,
  createdAt: 1000,
  updatedAt: 1000,
};

test('schema defines all 5 required IndexedDB stores and 6 base question types', () => {
  assert.equal(ALL_STORE_NAMES.length, 5);
  assert.ok(ALL_STORE_NAMES.includes(STORE_NAMES.QUESTION_PACKS));
  assert.ok(ALL_STORE_NAMES.includes(STORE_NAMES.QUESTION_ITEMS));
  assert.ok(ALL_STORE_NAMES.includes(STORE_NAMES.MEDIA_BLOBS));
  assert.ok(ALL_STORE_NAMES.includes(STORE_NAMES.SESSION_LICENSE_CACHE));
  assert.ok(ALL_STORE_NAMES.includes(STORE_NAMES.LOCAL_SCORES_HISTORY));
  assert.equal(QUESTION_TYPES.length, 6);
});

test('prevents user_custom from overwriting bundled packs', () => {
  const result = evaluatePackWritePermission(bundledPack, {
    id: bundledPack.id,
    source: 'user_custom',
    schemaVersion: 2,
  });
  assert.equal(result.allowed, false);
  assert.ok(result.reason);
});

test('allows creating new user_custom pack and updating existing user_custom pack', () => {
  const newCustom = evaluatePackWritePermission(undefined, {
    id: 'custom-1',
    source: 'user_custom',
    schemaVersion: 1,
  });
  assert.equal(newCustom.allowed, true);

  const existingCustom: QuestionPackRecord = {
    ...bundledPack,
    id: 'custom-1',
    source: 'user_custom',
  };
  const updateCustom = evaluatePackWritePermission(existingCustom, {
    id: 'custom-1',
    source: 'user_custom',
    schemaVersion: 1,
  });
  assert.equal(updateCustom.allowed, true);
});

test('protects bundled packs from user deletion', () => {
  assert.equal(canDeletePack(bundledPack).allowed, false);
  assert.equal(
    canDeletePack({...bundledPack, id: 'custom-9', source: 'user_custom'}).allowed,
    true,
  );
});
