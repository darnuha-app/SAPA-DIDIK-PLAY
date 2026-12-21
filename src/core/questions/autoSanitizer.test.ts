import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_AI_TEXT_IMPORT_BYTES,
  sanitizeAndValidateAiJson,
  validateAiTextImportContent,
  validateAiTextImportFile,
} from './autoSanitizer';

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

test('Direct .json/.txt/.md upload validator accepts supported extensions and rejects unsupported, empty, oversize, or binary files safely', () => {
  assert.equal(
    validateAiTextImportFile({name: 'paket_soal.json', size: 1200}).valid,
    true,
  );
  assert.equal(
    validateAiTextImportFile({name: 'hasil_chatgpt.TXT', size: 4096}).valid,
    true,
  );
  assert.equal(
    validateAiTextImportFile({name: 'ekspor_gemini.md', size: 8192}).valid,
    true,
  );

  // Unsupported extension
  const badExt = validateAiTextImportFile({name: 'soal.pdf', size: 1024});
  assert.equal(badExt.valid, false);
  assert.match(badExt.error || '', /\.json, \.txt, atau \.md/i);

  // Empty 0-byte file
  const zeroFile = validateAiTextImportFile({name: 'kosong.txt', size: 0});
  assert.equal(zeroFile.valid, false);
  assert.match(zeroFile.error || '', /kosong/i);

  // Oversized file (> 2 MB)
  const hugeFile = validateAiTextImportFile({
    name: 'raksasa.txt',
    size: MAX_AI_TEXT_IMPORT_BYTES + 1,
  });
  assert.equal(hugeFile.valid, false);
  assert.match(hugeFile.error || '', /2 MB/i);

  // Empty content & disguised binary content (null bytes)
  assert.equal(validateAiTextImportContent('   \n\t  ').valid, false);
  const binaryCheck = validateAiTextImportContent('PK\x03\x04\x00\x00binary');
  assert.equal(binaryCheck.valid, false);
  assert.match(binaryCheck.error || '', /biner/i);
});

test('Auto-Sanitizer cleanly parses dirty .txt/.md AI output containing ```json block, Arabic script, Emoji, pair, boolean, media_clue, difficulty, and hint', () => {
  const dirtyMarkdownTxt = `Assalamu'alaikum Bapak/Ibu Guru! Ini hasil soal campuran untuk latihan kelas:

\`\`\`json
{
  "metadata": {
    "judul_paket": "PAI Tajwid & IPAS Campuran",
    "jenjang": "SD",
    "fase": "B",
    "kelas": "4",
    "mapel": "PAI & IPAS",
    "bahasa": "id-ID"
  },
  "soal": [
    {
      "id": "pair-arab-1",
      "tipe": "pair",
      "pertanyaan": "Jodohkan hukum tajwid berikut dengan bacaan Al-Qur'an (تجويد القرآن):",
      "visual_type": "emoji",
      "visual_content": "📖",
      "audio_type": "none",
      "audio_content": "",
      "enable_tts": true,
      "pasangan": [
        {"kiri": "إدغام بغنة", "kanan": "Masuk disertai dengung"},
        {"kiri": "إظهار حلقي", "kanan": "Dibaca jelas di tenggorokan"}
      ],
      "difficulty": "medium",
      "hint": "Perhatikan huruf nun sukun bertemu huruf hijaiyah.",
      "pembahasan": "Idgham bighunnah dibaca berdengung, sedangkan izhar halqi dibaca jelas."
    },
    {
      "id": "bool-1",
      "tipe": "boolean",
      "pertanyaan": "Bulan 🌙 adalah satelit alami Bumi.",
      "visual_type": "emoji",
      "visual_content": "🌙",
      "kunci": true,
      "difficulty": "easy",
      "hint": "Ingat benda langit yang mengelilingi Bumi setiap malam.",
      "pembahasan": "Benar, Bulan merupakan satelit alami planet Bumi."
    },
    {
      "id": "clue-1",
      "tipe": "media_clue",
      "pertanyaan": "Tebak tempat ibadah umat Islam yang tampak pada ikon berikut!",
      "visual_type": "emoji",
      "visual_content": "🕌",
      "jawaban": "Masjid",
      "petunjuk": ["Memiliki kubah", "Tempat salat berjamaah"],
      "difficulty": "easy",
      "hint": "Dimulai dengan huruf M.",
      "pembahasan": "Masjid adalah tempat ibadah umat Islam."
    }
  ]
}
\`\`\`

Semoga bermanfaat ya Bu/Pak!`;

  assert.equal(validateAiTextImportContent(dirtyMarkdownTxt).valid, true);
  const result = sanitizeAndValidateAiJson(dirtyMarkdownTxt);

  assert.equal(result.status, 'success');
  assert.equal(result.validItems.length, 3);
  assert.equal(result.skippedItems.length, 0);

  const pairItem = result.validItems[0];
  assert.equal(pairItem.tipe, 'pair');
  assert.ok(pairItem.pertanyaan.includes('تجويد القرآن'));
  assert.equal(pairItem.pasangan?.[0].kiri, 'إدغام بغنة');
  assert.equal(pairItem.difficulty, 'medium');
  assert.equal(
    pairItem.hint,
    'Perhatikan huruf nun sukun bertemu huruf hijaiyah.',
  );

  const boolItem = result.validItems[1];
  assert.equal(boolItem.tipe, 'boolean');
  assert.ok(boolItem.pertanyaan.includes('🌙'));
  assert.equal(boolItem.kunci, 'Benar');
  assert.equal(boolItem.difficulty, 'easy');

  const clueItem = result.validItems[2];
  assert.equal(clueItem.tipe, 'media_clue');
  assert.equal(clueItem.visual_content, '🕌');
  assert.equal(clueItem.jawaban, 'Masjid');
  assert.equal(clueItem.hint, 'Dimulai dengan huruf M.');
});

