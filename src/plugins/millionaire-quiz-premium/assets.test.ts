import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ATMOSPHERE_PRESET_ORDER,
  KEBAB_CASE_WEBP_PATTERN,
  MAX_ASSET_BUDGET_BYTES,
  MILLIONAIRE_PRO_ASSET_BASE,
  MILLIONAIRE_PRO_ASSET_LIST,
  MILLIONAIRE_PRO_ASSETS,
  MILLIONAIRE_PRO_ATMOSPHERES,
  buildFallbackSvgDataUri,
  getAssetSrcWithFallback,
  getAtmospherePreset,
  preloadMillionaireProAssets,
  resolveAtmosphereForProgress,
  type MillionaireProAssetKey,
} from './assets';

const ASSET_DIR = path.resolve(process.cwd(), 'public', 'assets', 'millionaire-quiz-premium');

interface WebpBinaryInfo {
  isValidWebp: boolean;
  chunkType: string;
  hasVp8xAlphaFlag: boolean;
  hasAlphChunk: boolean;
}

function inspectWebpBuffer(buf: Buffer): WebpBinaryInfo {
  const isValidWebp =
    buf.length >= 16 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isValidWebp) {
    return {
      isValidWebp: false,
      chunkType: '',
      hasVp8xAlphaFlag: false,
      hasAlphChunk: false,
    };
  }

  const chunkType = buf.subarray(12, 16).toString('ascii');
  const hasVp8xAlphaFlag = chunkType === 'VP8X' && buf.length >= 21 && (buf[20] & 0x10) !== 0;

  let hasAlphChunk = false;
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const fourcc = buf.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (fourcc === 'ALPH') {
      hasAlphChunk = true;
      break;
    }
    const paddedSize = chunkSize + (chunkSize % 2);
    offset += 8 + paddedSize;
  }

  return {
    isValidWebp,
    chunkType,
    hasVp8xAlphaFlag,
    hasAlphChunk,
  };
}

test('TAHAP 1: runtime asset directory contains exact 8 canonical kebab-case WebP files without overlays or duplicates', () => {
  assert.ok(fs.existsSync(ASSET_DIR), `Direktori aset tidak ditemukan: ${ASSET_DIR}`);
  const actualFiles = fs
    .readdirSync(ASSET_DIR)
    .filter((name) => !name.startsWith('.'))
    .sort();
  const expectedFiles = MILLIONAIRE_PRO_ASSET_LIST.map((spec) => spec.fileName).sort();

  assert.equal(actualFiles.length, 8, 'Jumlah aset produksi harus tepat 8 file kanonis');
  assert.deepEqual(actualFiles, expectedFiles);

  for (const fileName of actualFiles) {
    assert.match(
      fileName,
      KEBAB_CASE_WEBP_PATTERN,
      `Nama file harus kebab-case .webp tanpa spasi/tanda kurung: ${fileName}`,
    );
    assert.ok(!fileName.includes('ui-dua-tim'), 'Referensi UI statis tidak boleh masuk folder runtime');
    assert.ok(!fileName.includes(' '), 'Nama file tidak boleh mengandung spasi');
    assert.ok(!/[()]/.test(fileName), 'Nama file tidak boleh mengandung tanda kurung');
  }
});

test('TAHAP 1: every canonical asset is valid WebP, <= 150 KB, and preserves alpha transparency where required', () => {
  for (const spec of MILLIONAIRE_PRO_ASSET_LIST) {
    const filePath = path.join(ASSET_DIR, spec.fileName);
    assert.ok(fs.existsSync(filePath), `File tidak ditemukan: ${spec.fileName}`);
    assert.equal(spec.path, `${MILLIONAIRE_PRO_ASSET_BASE}/${spec.fileName}`);

    const stat = fs.statSync(filePath);
    assert.ok(stat.size > 0, `File kosong: ${spec.fileName}`);
    assert.ok(
      stat.size <= MAX_ASSET_BUDGET_BYTES,
      `${spec.fileName} melebihi batas 150 KB (${stat.size} bytes)`,
    );

    const buf = fs.readFileSync(filePath);
    const webp = inspectWebpBuffer(buf);
    assert.ok(webp.isValidWebp, `Header RIFF/WEBP tidak valid: ${spec.fileName}`);

    if (spec.requiresAlpha) {
      assert.ok(
        webp.hasVp8xAlphaFlag && webp.hasAlphChunk,
        `Aset transparan wajib memiliki kanal alpha WebP (VP8X + ALPH): ${spec.fileName}`,
      );
    }
  }
});

test('TAHAP 1: red and blue team crests are distinct binary assets (not duplicated)', () => {
  const redHash = crypto
    .createHash('sha256')
    .update(fs.readFileSync(path.join(ASSET_DIR, MILLIONAIRE_PRO_ASSETS.crestRed.fileName)))
    .digest('hex');
  const blueHash = crypto
    .createHash('sha256')
    .update(fs.readFileSync(path.join(ASSET_DIR, MILLIONAIRE_PRO_ASSETS.crestBlue.fileName)))
    .digest('hex');

  assert.notEqual(redHash, blueHash, 'Crest Tim Merah dan Tim Biru harus berbeda secara biner');
});

test('TAHAP 1: atmosphere presets Pagi/Siang/Senja and dynamic progress resolver cover N=1,2,3,5,10,15', () => {
  assert.deepEqual(ATMOSPHERE_PRESET_ORDER, ['pagi', 'siang', 'senja']);

  for (const presetId of ATMOSPHERE_PRESET_ORDER) {
    const preset = getAtmospherePreset(presetId);
    assert.equal(preset.id, presetId);
    assert.ok(preset.crossfadeDurationMs >= 300 && preset.crossfadeDurationMs <= 1200);
    assert.ok(preset.fallbackSvgDataUri.startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.ok(MILLIONAIRE_PRO_ASSETS[preset.assetKey], `Preset ${presetId} harus merujuk aset valid`);
    assert.equal(MILLIONAIRE_PRO_ATMOSPHERES[presetId], preset);
  }

  // Explicit override always takes precedence
  assert.equal(resolveAtmosphereForProgress(0, 10, 'senja'), 'senja');
  assert.equal(resolveAtmosphereForProgress(9, 10, 'pagi'), 'pagi');
  assert.equal(resolveAtmosphereForProgress(4, 10, 'siang'), 'siang');

  // Auto progression across edge cases N = 1, 2, 3, 5, 10, 15
  assert.equal(resolveAtmosphereForProgress(0, 1, 'auto'), 'pagi');
  assert.equal(resolveAtmosphereForProgress(0, 2, 'auto'), 'pagi');
  assert.equal(resolveAtmosphereForProgress(1, 2, 'auto'), 'senja');
  assert.equal(resolveAtmosphereForProgress(0, 3, 'auto'), 'pagi');
  assert.equal(resolveAtmosphereForProgress(1, 3, 'auto'), 'siang');
  assert.equal(resolveAtmosphereForProgress(2, 3, 'auto'), 'senja');

  for (const total of [5, 10, 15]) {
    assert.equal(resolveAtmosphereForProgress(0, total, 'auto'), 'pagi');
    assert.equal(resolveAtmosphereForProgress(Math.floor(total / 2), total, 'auto'), 'siang');
    assert.equal(resolveAtmosphereForProgress(total - 1, total, 'auto'), 'senja');
  }

  // Invalid / out-of-range inputs degrade safely without NaN or throwing
  assert.equal(resolveAtmosphereForProgress(-5, 0, 'auto'), 'pagi');
  assert.equal(resolveAtmosphereForProgress(999, 5, 'auto'), 'senja');
  assert.equal(resolveAtmosphereForProgress(Number.NaN, Number.NaN, 'auto'), 'pagi');
});

test('TAHAP 1: offline fallback data URIs and headless asset preloader work cleanly', async () => {
  const allKeys = Object.keys(MILLIONAIRE_PRO_ASSETS) as MillionaireProAssetKey[];

  for (const key of allKeys) {
    assert.equal(getAssetSrcWithFallback(key), MILLIONAIRE_PRO_ASSETS[key].path);

    const fallbackFromSet = getAssetSrcWithFallback(key, new Set([key]));
    const fallbackFromArray = getAssetSrcWithFallback(key, [key]);
    assert.equal(fallbackFromSet, fallbackFromArray);
    assert.ok(fallbackFromSet.startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.ok(decodeURIComponent(fallbackFromSet).includes('<svg'));
  }

  const siangFallback = buildFallbackSvgDataUri('bgSiang');
  assert.ok(siangFallback.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.ok(decodeURIComponent(siangFallback).includes('<svg'));

  const preloadReport = await preloadMillionaireProAssets();
  assert.equal(preloadReport.skippedInHeadless, true);
  assert.equal(preloadReport.allLoaded, true);
  assert.deepEqual(preloadReport.failed, []);
});
