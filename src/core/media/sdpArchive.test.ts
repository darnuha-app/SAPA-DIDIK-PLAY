import assert from 'node:assert/strict';
import test from 'node:test';
import {strToU8, zipSync} from 'fflate';
import type {
  UniversalPackMetadata,
  UniversalQuestionItem,
} from '../questions/universalSchema';
import {
  buildSdpArchiveBytes,
  parseSdpArchiveBytes,
  slugifyPackFileName,
} from './sdpArchive';

const sampleMetadata: UniversalPackMetadata = {
  judul_paket: 'Uji Pecahan & Audio Bahasa Arab',
  jenjang: 'SD',
  fase: 'C',
  kelas: 'Kelas 5',
  mapel: 'Matematika',
  bahasa: 'id-ID',
};

const sampleItems: UniversalQuestionItem[] = [
  {
    id: 'q-1',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Berapakah hasil $\\frac{1}{2} + \\frac{1}{4}$?',
    visual_type: 'svg',
    visual_content: 'fraction-three-quarters',
    audio_type: 'blob',
    audio_content: 'orig-blob-01',
    enable_tts: true,
    pembahasan: 'Samakan penyebut menjadi $\\frac{2}{4} + \\frac{1}{4} = \\frac{3}{4}$.',
    opsi: ['$\\frac{1}{4}$', '$\\frac{2}{4}$', '$\\frac{3}{4}$', '$1$'],
    kunci: '$\\frac{3}{4}$',
  },
  {
    id: 'q-2',
    tipe: 'boolean',
    pertanyaan: 'Nilai $3 \\times 4 \\neq 15$ adalah pernyataan benar.',
    visual_type: 'emoji',
    visual_content: '🧮',
    audio_type: 'tts',
    audio_content: '',
    enable_tts: true,
    pembahasan: '$3 \\times 4 = 12$.',
    label_benar: 'Benar',
    label_salah: 'Salah',
    kunci: 'Benar',
  },
];

test('buildSdpArchiveBytes and parseSdpArchiveBytes round-trip metadata, LaTeX items, and audio binaries cleanly', () => {
  const audioPayload = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x01, 0x02, 0x03]);
  const archive = buildSdpArchiveBytes({
    metadata: sampleMetadata,
    items: sampleItems,
    audioAssets: [
      {
        id: 'orig-blob-01',
        mimeType: 'audio/mpeg',
        label: 'Suara Soal 1',
        bytes: audioPayload,
      },
    ],
  });

  const parsed = parseSdpArchiveBytes(archive);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  assert.equal(parsed.metadata.judul_paket, sampleMetadata.judul_paket);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.audioBlobs.length, 1);

  // Audio blob ID must be freshly remapped and linked back to q-1
  const remappedBlobId = parsed.audioBlobs[0].id;
  assert.notEqual(remappedBlobId, 'orig-blob-01');
  assert.equal(parsed.items[0].audio_type, 'blob');
  assert.equal(parsed.items[0].audio_content, remappedBlobId);
  assert.deepEqual(Array.from(parsed.audioBlobs[0].bytes), Array.from(audioPayload));

  // LaTeX formulas must stay 100% intact across export/import
  assert.match(parsed.items[0].pertanyaan, /\\frac\{1\}\{2\}/);
  assert.match(parsed.items[1].pertanyaan, /\\times/);
  assert.match(parsed.items[1].pertanyaan, /\\neq/);
});

test('parseSdpArchiveBytes rejects corrupted bytes safely with friendly Indonesian message', () => {
  const garbage = new Uint8Array(64).fill(0xab);
  const res = parseSdpArchiveBytes(garbage);
  assert.equal(res.ok, false);
  if (res.ok) return;
  assert.match(res.friendlyError, /rusak|tidak valid/i);
});

test('parseSdpArchiveBytes rejects non-SapaDidik ZIP archives missing manifest.json', () => {
  const randomZip = zipSync({
    'notes.txt': strToU8('Halo ini bukan paket soal'),
  });
  const res = parseSdpArchiveBytes(randomZip);
  assert.equal(res.ok, false);
  if (res.ok) return;
  assert.match(res.friendlyError, /manifest\.json/i);
});

test('parseSdpArchiveBytes blocks zip-slip path traversal entries', () => {
  const maliciousZip = zipSync({
    '../evil.txt': strToU8('traversal'),
    'manifest.json': strToU8('{"format":"sapadidik-pack","archiveVersion":1}'),
    'pack.json': strToU8('{}'),
  });
  const res = parseSdpArchiveBytes(maliciousZip);
  assert.equal(res.ok, false);
  if (res.ok) return;
  assert.match(res.friendlyError, /tidak aman/i);
});

test('slugifyPackFileName generates safe .sdp filename', () => {
  assert.equal(
    slugifyPackFileName('Matematika Fase C: Pecahan 1/2!'),
    'matematika-fase-c-pecahan-1-2.sdp',
  );
});
