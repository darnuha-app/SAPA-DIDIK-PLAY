import React, {useEffect, useState} from 'react';
import {resolveLocalSvgAsset} from '../../design/localShapes';
import type {VisualType} from '../questions/universalSchema';
import {
  classifyVisualEmojiContent,
  type VisualLengthTier,
} from './visualContentClassifier';

export {classifyVisualEmojiContent} from './visualContentClassifier';

export interface VisualMediaRendererProps {
  visualType: VisualType;
  visualContent: string;
  isOnline: boolean;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'ifp';
  className?: string;
}

type VisualSize = NonNullable<VisualMediaRendererProps['size']>;

const SIZE_CLASSES: Record<VisualSize, {box: string; emoji: string}> = {
  sm: {box: 'h-14 w-14', emoji: 'text-3xl'},
  md: {box: 'h-20 w-20 sm:h-24 sm:w-24', emoji: 'text-4xl sm:text-5xl'},
  lg: {box: 'h-28 w-28 sm:h-32 sm:w-32', emoji: 'text-5xl sm:text-6xl'},
  ifp: {
    box: 'h-40 w-40 md:h-48 md:w-48',
    emoji: 'text-7xl md:text-8xl',
  },
};

const MULTI_EMOJI_CLASSES: Record<
  VisualSize,
  {box: string; text: Record<VisualLengthTier, string>}
> = {
  sm: {
    box: 'min-h-14 h-auto w-auto max-w-[13rem] sm:max-w-[17rem] px-3 py-2',
    text: {
      compact: 'text-2xl leading-snug tracking-wide',
      medium: 'text-xl leading-snug',
      long: 'text-lg leading-snug',
    },
  },
  md: {
    box: 'min-h-[4.5rem] sm:min-h-20 h-auto w-auto max-w-full px-4 py-2.5 sm:px-5 sm:py-3',
    text: {
      compact: 'text-3xl sm:text-4xl leading-snug tracking-wide',
      medium: 'text-2xl sm:text-3xl leading-snug',
      long: 'text-xl sm:text-2xl leading-snug',
    },
  },
  lg: {
    box: 'min-h-24 h-auto w-auto max-w-full px-5 py-3.5',
    text: {
      compact: 'text-4xl sm:text-5xl leading-snug tracking-wide',
      medium: 'text-3xl sm:text-4xl leading-snug',
      long: 'text-2xl sm:text-3xl leading-snug',
    },
  },
  ifp: {
    box: 'min-h-32 md:min-h-36 h-auto w-auto max-w-full px-6 py-4',
    text: {
      compact: 'text-5xl md:text-6xl leading-snug tracking-wide',
      medium: 'text-4xl md:text-5xl leading-snug',
      long: 'text-3xl md:text-4xl leading-snug',
    },
  },
};

const ARABIC_VISUAL_CLASSES: Record<
  VisualSize,
  {box: string; text: Record<VisualLengthTier, string>}
> = {
  sm: {
    box: 'min-h-14 h-auto w-auto max-w-[14rem] sm:max-w-[18rem] px-3.5 py-2',
    text: {
      compact: 'text-xl sm:text-2xl font-bold leading-[1.85]',
      medium: 'text-base sm:text-lg font-bold leading-[1.85]',
      long: 'text-sm sm:text-base font-semibold leading-[1.85]',
    },
  },
  md: {
    box: 'min-h-[4.5rem] sm:min-h-[5.25rem] h-auto w-auto max-w-full px-5 py-2.5 sm:px-6 sm:py-3',
    text: {
      compact: 'text-2xl sm:text-3xl font-bold leading-[1.9]',
      medium: 'text-xl sm:text-2xl font-bold leading-[1.9]',
      long: 'text-base sm:text-xl font-semibold leading-[1.85]',
    },
  },
  lg: {
    box: 'min-h-24 h-auto w-auto max-w-full px-6 py-3.5',
    text: {
      compact: 'text-3xl sm:text-4xl font-bold leading-[1.95]',
      medium: 'text-2xl sm:text-3xl font-bold leading-[1.9]',
      long: 'text-xl sm:text-2xl font-semibold leading-[1.85]',
    },
  },
  ifp: {
    box: 'min-h-32 md:min-h-36 h-auto w-auto max-w-full px-8 py-4',
    text: {
      compact: 'text-4xl md:text-5xl font-bold leading-[2]',
      medium: 'text-3xl md:text-4xl font-bold leading-[1.95]',
      long: 'text-2xl md:text-3xl font-semibold leading-[1.9]',
    },
  },
};

const TEXT_BADGE_CLASSES: Record<
  VisualSize,
  {box: string; text: Record<VisualLengthTier, string>}
> = {
  sm: {
    box: 'min-h-14 h-auto w-auto max-w-[13rem] sm:max-w-[17rem] px-3 py-2',
    text: {
      compact: 'text-base sm:text-lg font-extrabold leading-snug',
      medium: 'text-sm sm:text-base font-bold leading-snug',
      long: 'text-xs sm:text-sm font-bold leading-snug',
    },
  },
  md: {
    box: 'min-h-[4.25rem] sm:min-h-20 h-auto w-auto max-w-full px-4 py-2.5 sm:px-5 sm:py-3',
    text: {
      compact: 'text-xl sm:text-2xl font-extrabold leading-snug',
      medium: 'text-base sm:text-lg font-bold leading-snug',
      long: 'text-sm sm:text-base font-bold leading-snug',
    },
  },
  lg: {
    box: 'min-h-24 h-auto w-auto max-w-full px-5 py-3.5',
    text: {
      compact: 'text-2xl sm:text-3xl font-extrabold leading-snug',
      medium: 'text-xl sm:text-2xl font-bold leading-snug',
      long: 'text-base sm:text-lg font-bold leading-snug',
    },
  },
  ifp: {
    box: 'min-h-32 md:min-h-36 h-auto w-auto max-w-full px-7 py-4',
    text: {
      compact: 'text-3xl md:text-4xl font-extrabold leading-snug',
      medium: 'text-2xl md:text-3xl font-bold leading-snug',
      long: 'text-xl md:text-2xl font-bold leading-snug',
    },
  },
};

export function isValidExternalImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Core Shared 3-Layer Visual Renderer for all 20+ future games:
 * - Layer 1: Unicode Emoji + adaptive Arabic/text visual badges (sharp, zero overflow)
 * - Layer 2: Pre-cached Local SVG Assets (/assets/svg/*.svg, 100% offline)
 * - Layer 3: Optional External image_url (graceful silent hide when offline or broken URL)
 */
export const VisualMediaRenderer: React.FC<VisualMediaRendererProps> = ({
  visualType,
  visualContent,
  isOnline,
  alt = 'Visual soal',
  size = 'md',
  className = '',
}) => {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [visualType, visualContent, isOnline]);

  const trimmed = (visualContent ?? '').trim();
  if (visualType === 'none' || !trimmed) {
    return null;
  }

  const sizing = SIZE_CLASSES[size];

  // Layer 1: Unicode Emoji (plus adaptive layout for multi-emoji, Arabic harakat, or short text)
  if (visualType === 'emoji') {
    const classification = classifyVisualEmojiContent(trimmed);

    if (classification.kind === 'single_emoji') {
      return (
        <div
          data-testid="visual-layer-emoji"
          data-visual-kind="single_emoji"
          aria-label={alt}
          role="img"
          className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-2 sm:p-3 select-none ${sizing.box} ${className}`}
        >
          <span className={`leading-none ${sizing.emoji}`}>{trimmed}</span>
        </div>
      );
    }

    const adaptiveStyle =
      classification.kind === 'arabic_text'
        ? ARABIC_VISUAL_CLASSES[size]
        : classification.kind === 'multi_emoji'
          ? MULTI_EMOJI_CLASSES[size]
          : TEXT_BADGE_CLASSES[size];

    const textStyle = adaptiveStyle.text[classification.lengthTier];

    return (
      <div
        data-testid="visual-layer-emoji"
        data-visual-kind={classification.kind}
        aria-label={alt}
        role="img"
        dir={classification.isRtl ? 'rtl' : 'auto'}
        lang={classification.kind === 'arabic_text' ? 'ar' : undefined}
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] select-none ${adaptiveStyle.box} ${className}`}
      >
        <span
          className={`min-w-0 max-w-full break-words text-center ${
            classification.kind === 'arabic_text' ? 'font-arabic' : ''
          } ${textStyle}`}
        >
          {trimmed}
        </span>
      </div>
    );
  }

  // Layer 2: Pre-cached Local SVG Asset
  if (visualType === 'svg') {
    const asset = resolveLocalSvgAsset(trimmed);
    if (!asset || imageFailed) {
      return null;
    }

    return (
      <div
        data-testid="visual-layer-svg"
        className={`flex shrink-0 items-center justify-center rounded-2xl border border-[#CBD5E1] bg-white p-3 ${sizing.box} ${className}`}
      >
        <img
          src={asset.svgPath}
          alt={alt || asset.name}
          onError={() => setImageFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  // Layer 3: Optional External image_url (STRICT graceful silent hide when offline or broken!)
  if (visualType === 'url') {
    if (!isOnline || imageFailed || !isValidExternalImageUrl(trimmed)) {
      return null;
    }

    return (
      <div
        data-testid="visual-layer-url"
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white p-2 ${sizing.box} ${className}`}
      >
        <img
          src={trimmed}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="h-full w-full rounded-xl object-contain"
        />
      </div>
    );
  }

  return null;
};
