import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyVisualEmojiContent} from './visualContentClassifier';

test('single standard emoji stays single_emoji', () => {
  for (const sample of ['🍎', '🧪', '👄', '👍🏽', '👨‍👩‍👧‍👦', '🇮🇩', '❤️', '1️⃣']) {
    const res = classifyVisualEmojiContent(sample);
    assert.equal(
      res.kind,
      'single_emoji',
      `Expected ${sample} to be classified as single_emoji, got ${res.kind}`,
    );
    assert.equal(res.isRtl, false);
  }
});

test('multiple emojis without letters classify as multi_emoji with tiering', () => {
  const trio = classifyVisualEmojiContent('🍎🍎🍎');
  assert.equal(trio.kind, 'multi_emoji');
  assert.equal(trio.lengthTier, 'compact');
  assert.equal(trio.graphemeCount, 3);

  const spaced = classifyVisualEmojiContent('☀️ 🌧️ 🌈');
  assert.equal(spaced.kind, 'multi_emoji');
  assert.equal(spaced.lengthTier, 'compact');
  assert.equal(spaced.graphemeCount, 3);

  const crowd = classifyVisualEmojiContent('🍎🍐🍊🍋🍌🍉🍇🍓🍒');
  assert.equal(crowd.kind, 'multi_emoji');
  assert.equal(crowd.lengthTier, 'long');
});

test('Arabic with harakat + emoji classifies as compact RTL arabic_text (ignoring diacritic length)', () => {
  const isymam = classifyVisualEmojiContent('لَا تَأْمَنَّا 👄');
  assert.equal(isymam.kind, 'arabic_text');
  assert.equal(isymam.lengthTier, 'compact');
  assert.equal(isymam.isRtl, true);

  const imalah = classifyVisualEmojiContent('مَجْرٰىهَا');
  assert.equal(imalah.kind, 'arabic_text');
  assert.equal(imalah.lengthTier, 'compact');
  assert.equal(imalah.isRtl, true);

  const mediumVerse = classifyVisualEmojiContent(
    'بِئْسَ الِاسْمُ الْفُسُوقُ بَعْدَ الْإِيمَانِ 📖',
  );
  assert.equal(mediumVerse.kind, 'arabic_text');
  assert.equal(mediumVerse.lengthTier, 'medium');
  assert.equal(mediumVerse.isRtl, true);
});

test('Latin/formula text with or without emoji classifies as text_badge', () => {
  const formula = classifyVisualEmojiContent('H₂O 💧');
  assert.equal(formula.kind, 'text_badge');
  assert.equal(formula.lengthTier, 'compact');
  assert.equal(formula.isRtl, false);

  const mediumLabel = classifyVisualEmojiContent('Bunyi Sila ke-3 Pancasila 🌳');
  assert.equal(mediumLabel.kind, 'text_badge');
  assert.equal(mediumLabel.lengthTier, 'medium');

  const longLabel = classifyVisualEmojiContent(
    'Proses Fotosintesis pada Tumbuhan Hijau di Siang Hari 🌿',
  );
  assert.equal(longLabel.kind, 'text_badge');
  assert.equal(longLabel.lengthTier, 'long');
});
