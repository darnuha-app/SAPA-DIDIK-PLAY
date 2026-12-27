import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BIOME_ASSET_KEYS,
  CORE_RACE_ASSET_KEYS,
  GRAND_PRIX_ASSET_FILES,
  GRAND_PRIX_ASSET_MANIFEST,
  LOBBY_ASSET_KEYS,
  PODIUM_ASSET_KEYS,
  createGrandPrixAssetStore,
  getGrandPrixAssetUrl,
  getInitialRaceAssetKeys,
} from './assetLoader';
import {
  BIOMES,
  BIOME_IDS,
  FALLBACK_GRAND_PRIX_QUESTIONS,
  KARTS,
  KART_IDS,
  TEAM_COLORS,
  TEAM_COLOR_IDS,
} from './constants';
import type {GrandPrixAssetKey} from './types';

const PUBLIC_ASSETS_DIR = path.resolve(
  process.cwd(),
  'public/assets/grandprix',
);

test('All 42 Quiz Kart Grand Prix .webp assets exist on disk with exact 1:1 manifest parity and light sizes', () => {
  assert.ok(
    fs.existsSync(PUBLIC_ASSETS_DIR),
    `Folder aset tidak ditemukan: ${PUBLIC_ASSETS_DIR}`,
  );

  const diskFiles = fs
    .readdirSync(PUBLIC_ASSETS_DIR)
    .filter((file) => !file.startsWith('.'))
    .sort();
  const manifestFiles = Object.values(GRAND_PRIX_ASSET_FILES).sort();

  assert.equal(manifestFiles.length, 42, 'Manifest wajib berisi tepat 42 aset .webp');
  assert.deepEqual(
    diskFiles,
    manifestFiles,
    'Daftar file di public/assets/grandprix/ harus cocok 1:1 dengan GRAND_PRIX_ASSET_FILES',
  );

  let totalBytes = 0;
  for (const [key, filename] of Object.entries(GRAND_PRIX_ASSET_FILES)) {
    assert.ok(
      filename.endsWith('.webp') && !filename.endsWith('.webp.webp'),
      `Ekstensi file tidak valid untuk ${key}: ${filename}`,
    );
    const fullPath = path.join(PUBLIC_ASSETS_DIR, filename);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 500, `File aset terlalu kecil / rusak: ${filename}`);
    assert.ok(
      stat.size <= 140 * 1024,
      `File aset melebihi batas 140 KB (${Math.round(stat.size / 1024)} KB): ${filename}`,
    );
    totalBytes += stat.size;

    const url = getGrandPrixAssetUrl(key as GrandPrixAssetKey);
    assert.equal(
      url,
      `/assets/grandprix/${filename}`,
      `URL aset tidak cocok untuk ${key}`,
    );
    assert.equal(GRAND_PRIX_ASSET_MANIFEST[key as GrandPrixAssetKey], url);
  }

  assert.ok(
    totalBytes < 1200 * 1024,
    `Total ukuran 42 aset (${Math.round(totalBytes / 1024)} KB) harus tetap ringan (< 1.2 MB)`,
  );
});

test('Lazy-loading groups cover all 42 assets without pulling inactive biomes into initial race bundle', () => {
  const allCovered = new Set<GrandPrixAssetKey>([
    ...LOBBY_ASSET_KEYS,
    ...CORE_RACE_ASSET_KEYS,
    ...PODIUM_ASSET_KEYS,
    ...BIOME_ASSET_KEYS.beach,
    ...BIOME_ASSET_KEYS.neon,
    ...BIOME_ASSET_KEYS.rainbow,
  ]);

  for (const key of Object.keys(GRAND_PRIX_ASSET_FILES) as GrandPrixAssetKey[]) {
    assert.ok(
      allCovered.has(key),
      `Aset "${key}" belum tercakup dalam grup lazy-loading`,
    );
  }

  const beachRaceKeys = getInitialRaceAssetKeys('beach');
  assert.ok(beachRaceKeys.includes('bgBeachSky'));
  assert.ok(beachRaceKeys.includes('propPalmTree'));
  assert.ok(!beachRaceKeys.includes('bgNeonSky'));
  assert.ok(!beachRaceKeys.includes('bgRainbowSky'));
});

test('Biomes, Karts, Team Colors, and 16+ Fallback Questions are valid and reference valid asset keys', () => {
  assert.equal(BIOME_IDS.length, 3);
  for (const biomeId of BIOME_IDS) {
    const biome = BIOMES[biomeId];
    assert.ok(GRAND_PRIX_ASSET_FILES[biome.skyAsset]);
    assert.ok(GRAND_PRIX_ASSET_FILES[biome.tallPropAsset]);
    assert.ok(GRAND_PRIX_ASSET_FILES[biome.lowPropAsset]);
  }

  assert.equal(KART_IDS.length, 3);
  for (const kartId of KART_IDS) {
    const kart = KARTS[kartId];
    assert.ok(GRAND_PRIX_ASSET_FILES[kart.heroAsset]);
    assert.ok(GRAND_PRIX_ASSET_FILES[kart.rearAsset]);
  }

  assert.equal(TEAM_COLOR_IDS.length, 4);
  for (const colorId of TEAM_COLOR_IDS) {
    assert.ok(TEAM_COLORS[colorId].ringHex.startsWith('#'));
  }

  assert.ok(
    FALLBACK_GRAND_PRIX_QUESTIONS.length >= 15,
    'Minimal 15 soal cadangan Bahasa Indonesia wajib tersedia',
  );
  const types = new Set(FALLBACK_GRAND_PRIX_QUESTIONS.map((q) => q.questionType));
  assert.ok(types.has('pilihan_ganda'));
  assert.ok(types.has('boolean'));

  for (const q of FALLBACK_GRAND_PRIX_QUESTIONS) {
    assert.ok(
      q.options.some((opt) => opt.value === q.correctValue),
      `Kunci jawaban tidak ditemukan di opsi untuk soal ${q.id}`,
    );
    assert.ok(q.pembahasan.trim().length >= 10);
  }
});

test('createGrandPrixAssetStore handles headless Node environment safely without throwing', async () => {
  const store = createGrandPrixAssetStore();
  let lastPercent = -1;
  const progress = await store.preloadRaceBundle('beach', (p) => {
    lastPercent = p.percent;
  });

  assert.equal(progress.percent, 100);
  assert.equal(lastPercent, 100);
  assert.equal(progress.failedKeys.length, 0);
  assert.equal(store.getImage('bgBeachSky'), null);
});
