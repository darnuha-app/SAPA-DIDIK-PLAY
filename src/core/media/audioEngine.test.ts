import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_AUDIO_UPLOAD_BYTES,
  resolveAudioPlaybackPlan,
  validateAudioFileForUpload,
} from './audioEngine';

test('resolveAudioPlaybackPlan enforces strict priority: blob -> url (online) -> tts -> silent', () => {
  // 1. Local IndexedDB blob wins even when online and TTS enabled
  assert.equal(
    resolveAudioPlaybackPlan({
      audioType: 'blob',
      audioContent: 'blob-123',
      hasLocalBlob: true,
      enableTts: true,
      textToSpeak: 'Halo kelas 1',
      isOnline: true,
    }),
    'blob',
  );

  // 2. External audio_url plays only when online and valid http/https URL
  assert.equal(
    resolveAudioPlaybackPlan({
      audioType: 'url',
      audioContent: 'https://cdn.example.org/suara-kucing.mp3',
      enableTts: true,
      textToSpeak: 'Suara kucing',
      isOnline: true,
    }),
    'url',
  );

  // 3. When offline, audio_url gracefully falls back to Web Speech TTS
  assert.equal(
    resolveAudioPlaybackPlan({
      audioType: 'url',
      audioContent: 'https://cdn.example.org/suara-kucing.mp3',
      enableTts: true,
      textToSpeak: 'Suara kucing',
      isOnline: false,
    }),
    'tts',
  );

  // 4. Missing local blob falls back to TTS if enabled
  assert.equal(
    resolveAudioPlaybackPlan({
      audioType: 'blob',
      audioContent: 'missing-blob',
      hasLocalBlob: false,
      enableTts: true,
      textToSpeak: 'Bacakan soal ini',
      isOnline: false,
    }),
    'tts',
  );

  // 5. Muted always resolves to silent
  assert.equal(
    resolveAudioPlaybackPlan({
      audioType: 'blob',
      audioContent: 'blob-123',
      hasLocalBlob: true,
      enableTts: true,
      textToSpeak: 'Halo',
      isOnline: true,
      muted: true,
    }),
    'silent',
  );

  // 6. When TTS disabled and no valid audio source, resolves safely to silent
  assert.equal(
    resolveAudioPlaybackPlan({
      audioType: 'none',
      audioContent: '',
      enableTts: false,
      textToSpeak: 'Tidak dibacakan',
      isOnline: false,
    }),
    'silent',
  );
});

test('validateAudioFileForUpload accepts <= 500 KB audio and rejects > 500 KB with friendly Indonesian message', () => {
  const validMp3 = validateAudioFileForUpload({
    name: 'lafal-alfatihah.mp3',
    size: 120 * 1024,
    type: 'audio/mpeg',
  });
  assert.equal(validMp3.valid, true);

  const exactLimit = validateAudioFileForUpload({
    name: 'pas-500kb.ogg',
    size: MAX_AUDIO_UPLOAD_BYTES,
    type: 'audio/ogg',
  });
  assert.equal(exactLimit.valid, true);

  const oversized = validateAudioFileForUpload({
    name: 'rekaman-panjang.mp3',
    size: MAX_AUDIO_UPLOAD_BYTES + 2048,
    type: 'audio/mpeg',
  });
  assert.equal(oversized.valid, false);
  assert.match(oversized.reason ?? '', /500 KB/);
  assert.match(oversized.reason ?? '', /15–20 detik/);

  const wrongType = validateAudioFileForUpload({
    name: 'dokumen.pdf',
    size: 1024,
    type: 'application/pdf',
  });
  assert.equal(wrongType.valid, false);
  assert.match(wrongType.reason ?? '', /\.mp3/);

  const emptyFile = validateAudioFileForUpload({
    name: 'kosong.m4a',
    size: 0,
    type: 'audio/mp4',
  });
  assert.equal(emptyFile.valid, false);
});
