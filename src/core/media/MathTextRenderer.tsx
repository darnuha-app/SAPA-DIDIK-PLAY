import React, {useMemo} from 'react';
import {renderLatexSafe, tokenizeMathSegments} from './mathTokenizer';

interface MathTextRendererProps {
  text: string;
  className?: string;
  as?: 'span' | 'p' | 'div';
}

/**
 * Universal Core Engine text & science formula renderer (KaTeX offline-ready).
 * Automatically renders inline ($...$) and display ($$...$$) LaTeX while safely falling back
 * to readable raw text if a manual formula edit contains syntax typos.
 */
export const MathTextRenderer: React.FC<MathTextRendererProps> = ({
  text,
  className = '',
  as = 'span',
}) => {
  const renderedNodes = useMemo(() => {
    const segments = tokenizeMathSegments(text ?? '');
    return segments.map((segment, index) => {
      if (segment.kind === 'text') {
        return <React.Fragment key={index}>{segment.content}</React.Fragment>;
      }

      const displayMode = segment.kind === 'display';
      const rendered = renderLatexSafe(segment.content, displayMode);

      if (!rendered.ok) {
        // Safe fallback: display raw readable text ONLY for this broken segment (zero crash / zero jargon)
        return (
          <code
            key={index}
            data-testid="katex-safe-fallback"
            title="Rumus belum lengkap; ditampilkan sebagai teks biasa"
            className={`rounded bg-[#FEF3C7] px-1.5 py-0.5 font-mono-data text-[0.92em] text-[#92400E] ${
              displayMode ? 'my-1.5 block w-fit' : 'inline-block'
            }`}
          >
            {rendered.rawFallback}
          </code>
        );
      }

      if (displayMode) {
        return (
          <span
            key={index}
            data-testid="katex-display-node"
            className="my-2 block overflow-x-auto py-1"
            dangerouslySetInnerHTML={{__html: rendered.html}}
          />
        );
      }

      return (
        <span
          key={index}
          data-testid="katex-inline-node"
          className="inline-block align-baseline"
          dangerouslySetInnerHTML={{__html: rendered.html}}
        />
      );
    });
  }, [text]);

  if (as === 'p') {
    return <p className={className}>{renderedNodes}</p>;
  }
  if (as === 'div') {
    return <div className={className}>{renderedNodes}</div>;
  }
  return <span className={className}>{renderedNodes}</span>;
};
