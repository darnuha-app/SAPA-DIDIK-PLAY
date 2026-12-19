import assert from 'node:assert/strict';
import test from 'node:test';
import {
  renderLatexSafe,
  stripLatexForSpeech,
  tokenizeMathSegments,
} from './mathTokenizer';

test('tokenizeMathSegments separates plain text, inline $...$, and display $$...$$', () => {
  const segments = tokenizeMathSegments(
    'Hitung $\\frac{1}{2} + \\frac{1}{4}$ lalu periksa: $$3 \\times 4 = 12$$ selesai.',
  );

  assert.equal(segments.length, 5);
  assert.deepEqual(segments[0], {kind: 'text', content: 'Hitung '});
  assert.deepEqual(segments[1], {
    kind: 'inline',
    content: '\\frac{1}{2} + \\frac{1}{4}',
    raw: '$\\frac{1}{2} + \\frac{1}{4}$',
  });
  assert.deepEqual(segments[2], {kind: 'text', content: ' lalu periksa: '});
  assert.deepEqual(segments[3], {
    kind: 'display',
    content: '3 \\times 4 = 12',
    raw: '$$3 \\times 4 = 12$$',
  });
  assert.deepEqual(segments[4], {kind: 'text', content: ' selesai.'});
});

test('tokenizeMathSegments preserves escaped dollar signs and currency text safely', () => {
  const segments = tokenizeMathSegments('Harga buku \\$5 dan nilai $x = 2$.');
  assert.equal(segments.length, 3);
  assert.deepEqual(segments[0], {
    kind: 'text',
    content: 'Harga buku $5 dan nilai ',
  });
  assert.deepEqual(segments[1], {
    kind: 'inline',
    content: 'x = 2',
    raw: '$x = 2$',
  });
  assert.deepEqual(segments[2], {kind: 'text', content: '.'});
});

test('renderLatexSafe renders valid inline and display LaTeX via KaTeX offline', () => {
  const inlineRes = renderLatexSafe('\\frac{3}{4} \\times 8 \\neq 5', false);
  assert.equal(inlineRes.ok, true);
  assert.match(inlineRes.html, /class="katex"/);

  const displayRes = renderLatexSafe('\\sqrt{144} = 12', true);
  assert.equal(displayRes.ok, true);
  assert.match(displayRes.html, /katex-display/);
});

test('renderLatexSafe gracefully falls back to readable raw text on broken manual LaTeX without throwing', () => {
  const brokenInline = renderLatexSafe('\\frac{1}{', false);
  assert.equal(brokenInline.ok, false);
  assert.equal(brokenInline.html, '');
  assert.equal(brokenInline.rawFallback, '$\\frac{1}{$');

  const brokenDisplay = renderLatexSafe('\\begin{matrix} 1 & 2', true);
  assert.equal(brokenDisplay.ok, false);
  assert.equal(brokenDisplay.rawFallback, '$$\\begin{matrix} 1 & 2$$');
});

test('stripLatexForSpeech converts LaTeX expressions into clean Indonesian TTS text', () => {
  const spoken = stripLatexForSpeech(
    'Berapa hasil $\\frac{1}{2} \\times 8$ jika $x \\neq 0$?',
  );
  assert.equal(spoken, 'Berapa hasil 1 per 2 kali 8 jika x tidak sama dengan 0?');
});
