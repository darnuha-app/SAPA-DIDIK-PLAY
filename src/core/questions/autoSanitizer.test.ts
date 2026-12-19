import assert from 'node:assert/strict';
import test from 'node:test';
import {sanitizeAndValidateAiJson} from './autoSanitizer';

test('Layer 1: cleans AI prose, markdown fences, smart quotes, trailing commas, and unescaped LaTeX via negative lookbehind', () => {
  const dirtyAiOutput = String.raw`Halo Ibu Guru! Berikut paket soal Matematika sesuai permintaan Anda:

` + '```json\n' + String.raw`{
  “metadata”: {
    “judul_paket”: “Operasi Pecahan & Aljabar”,
    “jenjang”: “SD”,
    “fase”: “C”,
    “kelas”: “6”,
    “mapel”: “Matematika”,
    “bahasa”: “id-ID”,
  },
  “soal”: [
    {
      “id”: “s1”,
      “tipe”: “pilihan_ganda”,
      “pertanyaan”: “Berapa hasil $\\frac{1}{2} + \frac{1}{2}$ dan $3 \times 4$ jika nilai $\beta \neq \rho$ dalam \text{cm}?”,
      “visual_type”: “emoji”,
      “visual_content”: “🧮”,
      “audio_type”: “none”,
      “audio_content”: “”,
      “enable_tts”: false,
      “opsi”: [“12 \text{cm}”, “14 \text{cm}”,],
      “kunci”: “12 \text{cm}”,
      “pembahasan”: “Karena $3 \times 4 = 12$ dan $\frac{1}{2} + \frac{1}{2} = 1$.”,
    },
  ],
}
` + '```\n\nSemoga bermanfaat untuk mengajar di kelas hari ini!';

  const result = sanitizeAndValidateAiJson(dirtyAiOutput);
  assert.equal(result.status, 'success');
  assert.equal(result.validItems.length, 1);
  assert.equal(result.skippedItems.length, 0);
  assert.equal(result.metadata.judul_paket, 'Operasi Pecahan & Aljabar');

  const item = result.validItems[0];
  // Verify NO control-character corruption (\t, \n, \r, \b, \f) happened to LaTeX!
  assert.equal(item.pertanyaan.includes('\t'), false);
  assert.equal(item.pertanyaan.includes('\b'), false);
  assert.equal(item.pertanyaan.includes('\f'), false);
  assert.equal(item.pertanyaan.includes('\r'), false);
  assert.equal(item.pertanyaan.includes('\\times'), true);
  assert.equal(item.pertanyaan.includes('\\frac{1}{2}'), true);
  assert.equal(item.pertanyaan.includes('\\beta'), true);
  assert.equal(item.pertanyaan.includes('\\neq'), true);
  assert.equal(item.pertanyaan.includes('\\rho'), true);
  assert.equal(item.pertanyaan.includes('\\text{cm}'), true);
});

test('Layer 1: wraps raw JSON array [...] automatically and flags needsMetadataReview', () => {
  const rawArray = `[
    {
      "tipe": "boolean",
      "pertanyaan": "Matahari terbit di sebelah timur.",
      "kunci": true
    },
    {
      "tipe": "sequence",
      "pertanyaan": "Urutkan bilangan kecil ke besar.",
      "urutan": ["1", "2", "3"]
    }
  ]`;

  const result = sanitizeAndValidateAiJson(rawArray);
  assert.equal(result.status, 'success');
  assert.equal(result.needsMetadataReview, true);
  assert.equal(result.validItems.length, 2);
});

test('Layer 2: Partial Save keeps valid items and reports exact skipped item numbers in Indonesian', () => {
  const mixedPayload = JSON.stringify({
    metadata: {
      judul_paket: 'Uji Partial Save',
      jenjang: 'SD',
      fase: 'B',
      kelas: '4',
      mapel: 'IPAS',
      bahasa: 'id-ID',
    },
    soal: [
      {
        tipe: 'pilihan_ganda',
        pertanyaan: 'Soal 1 valid',
        opsi: ['A', 'B'],
        kunci: 'A',
      },
      {
        tipe: 'pilihan_ganda',
        pertanyaan: 'Soal 2 rusak karena kunci tidak ada di opsi',
        opsi: ['A', 'B'],
        kunci: 'C',
      },
      {
        tipe: 'pair',
        pertanyaan: 'Soal 3 valid',
        pasangan: [
          {kiri: 'Kucing', kanan: 'Mamalia'},
          {kiri: 'Elang', kanan: 'Burung'},
        ],
      },
      {
        tipe: 'pair',
        pertanyaan: 'Soal 4 rusak karena cuma 1 pasangan',
        pasangan: [{kiri: 'Ikan', kanan: 'Insang'}],
      },
      {
        tipe: 'boolean',
        pertanyaan: 'Soal 5 valid',
        kunci: 'Benar',
      },
    ],
  });

  const result = sanitizeAndValidateAiJson(mixedPayload);
  assert.equal(result.status, 'partial');
  assert.equal(result.validItems.length, 3);
  assert.equal(result.skippedItems.length, 2);
  assert.deepEqual(
    result.skippedItems.map((s) => s.itemNumber),
    [2, 4],
  );
  assert.match(result.friendlyMessage, /No\. 2, No\. 4/);
});

test('Layer 3: total parse failure never exposes SyntaxError jargon and provides 1-click AI repair prompt', () => {
  const garbage = 'Maaf, saya tidak bisa membuat JSON hari ini { rusak total ::: ???';
  const result = sanitizeAndValidateAiJson(garbage);

  assert.equal(result.status, 'failed');
  assert.equal(result.validItems.length, 0);
  assert.equal(/SyntaxError|Unexpected token/i.test(result.friendlyMessage), false);
  assert.ok(result.repairPrompt && result.repairPrompt.includes('PERINTAH PERBAIKAN FORMAT JSON'));
});
