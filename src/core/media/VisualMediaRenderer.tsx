import React, {useEffect, useState} from 'react';
import {resolveLocalSvgAsset} from '../../design/localShapes';
import type {VisualType} from '../questions/universalSchema';

export interface VisualMediaRendererProps {
  visualType: VisualType;
  visualContent: string;
  isOnline: boolean;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'ifp';
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<VisualMediaRendererProps['size']>,
  {box: string; emoji: string}
> = {
  sm: {box: 'h-14 w-14', emoji: 'text-3xl'},
  md: {box: 'h-24 w-24', emoji: 'text-5xl'},
  lg: {box: 'h-32 w-32', emoji: 'text-6xl'},
  ifp: {box: 'h-40 w-40 md:h-48 md:w-48', emoji: 'text-7xl md:text-8xl'},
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
 * - Layer 1: Unicode Emoji (sharp, proportional, ideal for Fase A on IFP)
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

  // Layer 1: Unicode Emoji
  if (visualType === 'emoji') {
    return (
      <div
        data-testid="visual-layer-emoji"
        aria-label={alt}
        role="img"
        className={`flex shrink-0 items-center justify-center rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 select-none ${sizing.box} ${className}`}
      >
        <span className={`leading-none ${sizing.emoji}`}>{trimmed}</span>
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
