import katex from 'katex';

export type MathSegment =
  | {kind: 'text'; content: string}
  | {kind: 'inline'; content: string; raw: string}
  | {kind: 'display'; content: string; raw: string};

export interface SafeKatexResult {
  ok: boolean;
  html: string;
  rawFallback: string;
}

/**
 * Splits text into plain text, inline LaTeX ($...$), and display block LaTeX ($$...$$).
 * Preserves escaped dollars (\$) and gracefully leaves unmatched single $ as plain text.
 */
export function tokenizeMathSegments(input: string): MathSegment[] {
  if (!input) return [];

  const segments: MathSegment[] = [];
  let textBuffer = '';
  let i = 0;

  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({kind: 'text', content: textBuffer});
      textBuffer = '';
    }
  };

  while (i < input.length) {
    // Handle escaped dollar sign \$
    if (input[i] === '\\' && input[i + 1] === '$') {
      textBuffer += '$';
      i += 2;
      continue;
    }

    // Handle display block math $$ ... $$
    if (input[i] === '$' && input[i + 1] === '$') {
      const closeIdx = input.indexOf('$$', i + 2);
      if (closeIdx !== -1) {
        const inner = input.slice(i + 2, closeIdx).trim();
        if (inner.length > 0) {
          flushText();
          segments.push({
            kind: 'display',
            content: inner,
            raw: input.slice(i, closeIdx + 2),
          });
          i = closeIdx + 2;
          continue;
        }
      }
      textBuffer += '$$';
      i += 2;
      continue;
    }

    // Handle inline math $ ... $ (must be on same line and not empty)
    if (input[i] === '$') {
      let closeIdx = -1;
      for (let j = i + 1; j < input.length; j++) {
        if (input[j] === '\n') break;
        if (input[j] === '\\' && input[j + 1] === '$') {
          j++;
          continue;
        }
        if (input[j] === '$') {
          closeIdx = j;
          break;
        }
      }

      if (closeIdx !== -1) {
        const inner = input.slice(i + 1, closeIdx);
        // Avoid matching empty $$ or currency gaps like "$ 500 ... $ 600"
        const startsOrEndsWithSpaceOnly =
          inner.trim().length === 0 ||
          (inner.startsWith(' ') && inner.endsWith(' '));
        if (!startsOrEndsWithSpaceOnly) {
          flushText();
          segments.push({
            kind: 'inline',
            content: inner.trim(),
            raw: input.slice(i, closeIdx + 1),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    textBuffer += input[i];
    i++;
  }

  flushText();
  return segments;
}

/**
 * Renders a LaTeX expression via KaTeX in safe offline mode (trust: false).
 * If a teacher manually mistypes a formula, catches the error gracefully and falls back
 * to readable raw text ONLY for that broken segment — never crashes the screen.
 */
export function renderLatexSafe(
  latex: string,
  displayMode: boolean,
): SafeKatexResult {
  const rawFallback = displayMode ? `$$${latex}$$` : `$${latex}$`;
  try {
    const html = katex.renderToString(latex, {
      displayMode,
      throwOnError: true,
      strict: 'ignore',
      trust: false,
      output: 'html',
    });
    return {ok: true, html, rawFallback};
  } catch {
    return {ok: false, html: '', rawFallback};
  }
}

/**
 * Strips LaTeX delimiters/commands into clean spoken Indonesian-friendly text for Web Speech TTS fallback.
 */
export function stripLatexForSpeech(input: string): string {
  if (!input) return '';
  return input
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, ' ')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 per $2')
    .replace(/\\times/g, ' kali ')
    .replace(/\\div/g, ' bagi ')
    .replace(/\\neq/g, ' tidak sama dengan ')
    .replace(/\\leq/g, ' kurang dari atau sama dengan ')
    .replace(/\\geq/g, ' lebih dari atau sama dengan ')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([?!.,;:])/g, '$1')
    .trim();
}
