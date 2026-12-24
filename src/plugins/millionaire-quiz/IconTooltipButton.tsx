import React from 'react';

export interface IconTooltipButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  tooltip: string;
  tooltipAlign?: 'center' | 'right' | 'left';
  tooltipPlacement?: 'top' | 'bottom';
}

/**
 * Compact, accessible icon-first button with an explicit ARIA/hover/focus tooltip.
 * Keeps game headers and lobbies uncluttered on HP, Tablet, Laptop, and IFP.
 */
export const IconTooltipButton: React.FC<IconTooltipButtonProps> = ({
  tooltip,
  tooltipAlign = 'center',
  tooltipPlacement = 'bottom',
  className = '',
  children,
  ...props
}) => {
  const alignClass =
    tooltipAlign === 'right'
      ? 'right-0'
      : tooltipAlign === 'left'
        ? 'left-0'
        : 'left-1/2 -translate-x-1/2';

  const arrowAlignClass =
    tooltipAlign === 'right'
      ? 'right-3'
      : tooltipAlign === 'left'
        ? 'left-3'
        : 'left-1/2 -translate-x-1/2';

  const placementClass =
    tooltipPlacement === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';

  const arrowPlacementClass =
    tooltipPlacement === 'bottom'
      ? 'bottom-full border-x-4 border-b-4 border-x-transparent border-b-[#070E1D]'
      : 'top-full border-x-4 border-t-4 border-x-transparent border-t-[#070E1D]';

  return (
    <div className="group/tip relative inline-flex shrink-0">
      <button type="button" className={className} {...props}>
        {children}
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute z-50 whitespace-nowrap rounded-lg border border-[#334E7B] bg-[#070E1D] px-2.5 py-1 text-[11px] font-bold text-white opacity-0 shadow-xl transition-opacity duration-150 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 ${placementClass} ${alignClass}`}
      >
        {tooltip}
        <span
          aria-hidden="true"
          className={`absolute h-0 w-0 ${arrowPlacementClass} ${arrowAlignClass}`}
        />
      </span>
    </div>
  );
};
