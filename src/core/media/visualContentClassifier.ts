export type VisualEmojiKind =
  | 'single_emoji'
  | 'multi_emoji'
  | 'arabic_text'
  | 'text_badge';

export type VisualLengthTier = 'compact' | 'medium' | 'long';

export interface VisualEmojiClassification {
  kind: VisualEmojiKind;
  lengthTier: VisualLengthTier;
  isRtl: boolean;
  graphemeCount: number;
}

const ARABIC_SCRIPT_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u;

// Arabic harakat, Quranic annotation marks, and tatweel — excluded from visual width measurement
const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/gu;

// Keycap emoji sequences like 1️⃣, 2️⃣, #️⃣, *️⃣
const KEYCAP_EMOJI_RE = /[0-9#*]\uFE0F?\u20E3/gu;

const LETTER_OR_DIGIT_RE = /[\p{L}\p{N}]/u;

type SegmenterLike = {
  segment(input: string): Iterable<{segment: string}>;
};

type IntlWithSegmenter = typeof Intl & {
  Segmenter?: new (
    locale?: string,
    options?: {granularity: 'grapheme' | 'word' | 'sentence'},
  ) => SegmenterLike;
};

export function splitGraphemes(input: string): string[] {
  const IntlObj = Intl as IntlWithSegmenter;
  if (typeof IntlObj.Segmenter === 'function') {
    const segmenter = new IntlObj.Segmenter('en', {granularity: 'grapheme'});
    const result: string[] = [];
    for (const part of segmenter.segment(input)) {
      result.push(part.segment);
    }
    return result;
  }
  return Array.from(input);
}

/**
 * Classifies `visual_content` when `visual_type === 'emoji'` so the renderer can
 * keep single emojis inside a crisp square box while dynamically expanding for
 * multi-emoji strips, Arabic script (with harakat), or short text/formula badges.
 */
export function classifyVisualEmojiContent(
  raw: string,
): VisualEmojiClassification {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return {
      kind: 'single_emoji',
      lengthTier: 'compact',
      isRtl: false,
      graphemeCount: 0,
    };
  }

  const allGraphemes = splitGraphemes(trimmed);
  const visibleGraphemes = allGraphemes.filter((g) => g.trim().length > 0);

  if (ARABIC_SCRIPT_RE.test(trimmed)) {
    const withoutDiacritics = trimmed.replace(ARABIC_DIACRITICS_RE, '');
    const baseLength = splitGraphemes(withoutDiacritics).length;
    const lengthTier: VisualLengthTier =
      baseLength <= 16 ? 'compact' : baseLength <= 34 ? 'medium' : 'long';
    return {
      kind: 'arabic_text',
      lengthTier,
      isRtl: true,
      graphemeCount: visibleGraphemes.length,
    };
  }

  const withoutKeycaps = trimmed.replace(KEYCAP_EMOJI_RE, '');
  const containsTextChars = LETTER_OR_DIGIT_RE.test(withoutKeycaps);

  if (!containsTextChars) {
    if (visibleGraphemes.length <= 1) {
      return {
        kind: 'single_emoji',
        lengthTier: 'compact',
        isRtl: false,
        graphemeCount: visibleGraphemes.length,
      };
    }

    const lengthTier: VisualLengthTier =
      visibleGraphemes.length <= 4
        ? 'compact'
        : visibleGraphemes.length <= 8
          ? 'medium'
          : 'long';

    return {
      kind: 'multi_emoji',
      lengthTier,
      isRtl: false,
      graphemeCount: visibleGraphemes.length,
    };
  }

  const textLength = allGraphemes.length;
  const lengthTier: VisualLengthTier =
    textLength <= 14 ? 'compact' : textLength <= 32 ? 'medium' : 'long';

  return {
    kind: 'text_badge',
    lengthTier,
    isRtl: false,
    graphemeCount: visibleGraphemes.length,
  };
}
