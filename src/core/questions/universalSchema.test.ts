import assert from 'node:assert/strict';
import test from 'node:test';
import {BUNDLED_STARTER_PACKS} from './starterPacks';
import {
  recordToUniversalItem,
  universalItemToRecord,
  validateUniversalItem,
} from './universalSchema';

test('validates all 6 base question types strictly per Blueprint 3.1', () => {
  const pg = validateUniversalItem({
    id: 'pg-1',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Berapa $2 \\times 3$?',
    visual_type: 'emoji',
    visual_content: '🧮',
    audio_type: 'tts',
    audio_content: '',
    enable_tts: true,
    opsi: ['5', '6', '7'],
    kunci: '6',
    pembahasan: 'Dua kali tiga sama dengan enam.',
  });
  assert.equal(pg.valid, true);

  const pair = validateUniversalItem({
    tipe: 'pair',
    pertanyaan: 'Pasangkan simbol dan artinya.',
    pasangan: [
      {kiri: '$+$', kanan: 'Tambah'},
      {kiri: '$\\times$', kanan: 'Kali'},
    ],
  });
  assert.equal(pair.valid, true);

  const seq = validateUniversalItem({
    tipe: 'sequence',
    pertanyaan: 'Urutkan bilangan dari terkecil.',
    urutan: ['1', '2', '3'],
  });
  assert.equal(seq.valid, true);

  const boolItem = validateUniversalItem({
    tipe: 'boolean',
    pertanyaan: '$\\frac{1}{2}$ lebih besar dari $\\frac{1}{4}$.',
    label_benar: 'Lebih Besar',
    label_salah: 'Lebih Kecil',
    kunci: 'Lebih Besar',
  });
  assert.equal(boolItem.valid, true);

  const grp = validateUniversalItem({
    tipe: 'group',
    pertanyaan: 'Kelompokkan bilangan genap dan ganjil.',
    kategori: ['Genap', 'Ganjil'],
    item_kategori: [
      {teks: '2', kategori: 'Genap'},
      {teks: '5', kategori: 'Ganjil'},
    ],
  });
  assert.equal(grp.valid, true);

  const clue = validateUniversalItem({
    tipe: 'media_clue',
    pertanyaan: 'Tebak planet merah.',
    visual_type: 'emoji',
    visual_content: '🪐',
    jawaban: 'Mars',
    petunjuk: ['Berwarna kemerahan', 'Planet keempat dari Matahari'],
  });
  assert.equal(clue.valid, true);
});

test('rejects invalid items with friendly Indonesian reasons (exact kunci, min pairs, valid group category)', () => {
  const badPg = validateUniversalItem({
    tipe: 'pilihan_ganda',
    pertanyaan: 'Ibu kota Indonesia?',
    opsi: ['Jakarta', 'Bandung'],
    kunci: 'Surabaya',
  });
  assert.equal(badPg.valid, false);
  if (!badPg.valid) {
    assert.match(badPg.reason, /tidak cocok persis/i);
  }

  const badPair = validateUniversalItem({
    tipe: 'pair',
    pertanyaan: 'Pasangkan benda.',
    pasangan: [{kiri: 'A', kanan: '1'}],
  });
  assert.equal(badPair.valid, false);
  if (!badPair.valid) {
    assert.match(badPair.reason, /minimal 2 pasang/i);
  }

  const badGroup = validateUniversalItem({
    tipe: 'group',
    pertanyaan: 'Sortir benda.',
    kategori: ['Padat', 'Cair'],
    item_kategori: [
      {teks: 'Es', kategori: 'Padat'},
      {teks: 'Uap', kategori: 'Gas'},
    ],
  });
  assert.equal(badGroup.valid, false);
  if (!badGroup.valid) {
    assert.match(badGroup.reason, /tidak ada di daftar kategori/i);
  }
});

test('round-trips raw LaTeX and media/TTS fields cleanly through IndexedDB QuestionItemRecord', () => {
  const validated = validateUniversalItem({
    id: 'rt-1',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Hitung $L = \\frac{1}{2} \\times a \\times t$ dalam $\\text{cm}^2$',
    visual_type: 'svg',
    visual_content: '/assets/svg/triangle.svg',
    audio_type: 'tts',
    audio_content: '',
    enable_tts: true,
    opsi: ['$10\\ \\text{cm}^2$', '$20\\ \\text{cm}^2$'],
    kunci: '$20\\ \\text{cm}^2$',
    pembahasan: 'Gunakan rumus luas segitiga.',
  });
  assert.equal(validated.valid, true);
  if (!validated.valid) return;

  const record = universalItemToRecord(validated.item, 'pack-1', 1);
  const restored = recordToUniversalItem(record);
  assert.equal(restored.pertanyaan, validated.item.pertanyaan);
  assert.equal(restored.visual_type, 'svg');
  assert.equal(restored.visual_content, '/assets/svg/triangle.svg');
  assert.equal(restored.audio_type, 'tts');
  assert.equal(restored.enable_tts, true);
  assert.equal(restored.pembahasan, 'Gunakan rumus luas segitiga.');
  if (restored.tipe === 'pilihan_ganda') {
    assert.equal(restored.kunci, '$20\\ \\text{cm}^2$');
  }
});

test('bundled starter packs cover SD Fase A, B, C and all 6 base question types', () => {
  assert.equal(BUNDLED_STARTER_PACKS.length, 3);
  const phases = new Set(BUNDLED_STARTER_PACKS.map((entry) => entry.pack.phase));
  assert.deepEqual(Array.from(phases).sort(), ['A', 'B', 'C']);

  const coveredTypes = new Set<string>();
  for (const {pack, items} of BUNDLED_STARTER_PACKS) {
    assert.equal(pack.source, 'bundled');
    assert.equal(pack.level, 'SD');
    for (const record of items) {
      coveredTypes.add(record.questionType);
    }
  }
  assert.deepEqual(
    Array.from(coveredTypes).sort(),
    ['boolean', 'group', 'media_clue', 'pair', 'pilihan_ganda', 'sequence'],
  );
});
