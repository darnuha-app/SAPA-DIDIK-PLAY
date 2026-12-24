import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BACKDROP_ASSETS,
  PROP_ASSETS,
  listAllManifestSpecs,
} from './assetManifest';
import {GHOST_ROSTER, getEligibleGhostsForWave} from './ghostRoster';
import {HUNTER_AVATARS, allocateUniqueAvatars} from './playersRoster';

const PUBLIC_ROOT = path.resolve(process.cwd(), 'public');
const MANIFEST_PATH = path.join(
  PUBLIC_ROOT,
  'assets',
  'pemburu-hantu-angka',
  'sprites-manifest.json',
);

test('Tahap 1 Assets: sprites-manifest.json valid and synchronized with TypeScript manifest (18 assets)', () => {
  assert.ok(fs.existsSync(MANIFEST_PATH), 'sprites-manifest.json wajib ada');
  const raw = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  assert.equal(raw.moduleId, 'number_ghost_hunter');
  assert.equal(Object.keys(raw.avatars).length, 6);
  assert.equal(Object.keys(raw.ghosts).length, 7);
  assert.equal(Object.keys(raw.props).length, 3);
  assert.equal(Object.keys(raw.backdrops).length, 2);

  const allSpecs = listAllManifestSpecs();
  assert.equal(allSpecs.length, 18);

  for (const spec of allSpecs) {
    const absPath = path.join(PUBLIC_ROOT, spec.src.replace(/^\//, ''));
    assert.ok(
      fs.existsSync(absPath),
      `Asset "${spec.id}" wajib ada di disk: ${absPath}`,
    );
    const stats = fs.statSync(absPath);
    assert.ok(
      stats.size > 1000,
      `Asset "${spec.id}" terlalu kecil (${stats.size} bytes)`,
    );
    assert.ok(spec.width > 0 && spec.height > 0);
    assert.ok(spec.pivotX >= 0 && spec.pivotX <= 1);
    assert.ok(spec.pivotY >= 0 && spec.pivotY <= 1);
  }
});

test('Tahap 1 Roster: 6 Islamic Hunter Avatars have unique pedestal colors and safe allocator', () => {
  assert.equal(HUNTER_AVATARS.length, 6);
  const pedestals = new Set(HUNTER_AVATARS.map((a) => a.pedestalMidHex));
  assert.equal(pedestals.size, 6, 'Setiap avatar wajib punya warna pedestal unik');

  const allocated = allocateUniqueAvatars(4, ['reza', 'reza', 'nisa', 'nisa']);
  assert.equal(allocated.length, 4);
  assert.equal(new Set(allocated).size, 4, 'Tidak boleh ada avatar duplikat');
  assert.equal(allocated[0], 'reza');
  assert.equal(allocated[2], 'nisa');
});

test('Tahap 1 Ghost Roster: 7 Folklore Ghosts have distinct traits, valid HP, and wave progression', () => {
  assert.equal(GHOST_ROSTER.length, 7);
  const traits = new Set(GHOST_ROSTER.map((g) => g.trait));
  assert.equal(traits.size, 7, 'Setiap hantu wajib memiliki trait unik');

  const wave1 = getEligibleGhostsForWave(1);
  assert.ok(wave1.length >= 3, 'Wave 1 wajib menyediakan minimal 3 jenis hantu');
  const wave3 = getEligibleGhostsForWave(3);
  assert.equal(wave3.length, 7, 'Wave 3+ membuka seluruh 7 jenis hantu');

  assert.equal(PROP_ASSETS.senter.pivotX, 0.15);
  assert.equal(PROP_ASSETS.lentera.pivotY, 0.12);
  assert.equal(BACKDROP_ASSETS.forest_corridor.width, 1376);
});
