import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {computeClampedTooltipPosition} from '../importFileDispatcher';

interface TooltipActionIconButtonProps {
  tooltip: string;
  ariaLabel: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
  className?: string;
  dataTestId?: string;
  ariaPressed?: boolean;
  isDisabledAction?: boolean;
}

export const TooltipActionIconButton: React.FC<TooltipActionIconButtonProps> = ({
  tooltip,
  ariaLabel,
  onClick,
  children,
  className = '',
  dataTestId,
  ariaPressed,
  isDisabledAction = false,
}) => {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: 'top' | 'bottom';
  }>({top: -9999, left: -9999, placement: 'top'});

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const tipRect = tooltipRef.current?.getBoundingClientRect();
    const tipSize = {
      width: tipRect && tipRect.width > 0 ? tipRect.width : Math.max(72, tooltip.length * 7.2 + 20),
      height: tipRect && tipRect.height > 0 ? tipRect.height : 30,
    };
    const next = computeClampedTooltipPosition(
      {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      },
      {width: window.innerWidth, height: window.innerHeight},
      tipSize,
    );
    setCoords(next);
  }, [tooltip.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, tooltip, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleDismiss = () => setOpen(false);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, updatePosition]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-testid={dataTestId}
        aria-label={ariaLabel}
        aria-pressed={ariaPressed}
        aria-disabled={isDisabledAction || undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          setOpen(false);
          onClick(e);
        }}
        className={className}
      >
        {children}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            data-testid={dataTestId ? `${dataTestId}-tooltip` : undefined}
            style={{top: `${coords.top}px`, left: `${coords.left}px`}}
            className="pointer-events-none fixed z-[100] max-w-[240px] rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap text-white shadow-md"
          >
            {tooltip}
          </div>,
          document.body,
        )}
    </>
  );
};
