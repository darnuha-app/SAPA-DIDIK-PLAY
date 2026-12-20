import React, {useEffect} from 'react';
import {X} from 'lucide-react';

export interface InspectorState {
  title: string;
  subtitle?: string;
  content: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}

interface InspectorPanelProps {
  open: boolean;
  inspector: InspectorState | null;
  onClose: () => void;
}

/**
 * Column 3: Collapsible Right Inspector Panel on Desktop (`lg+`)
 * and Slide-Up Bottom Sheet on Mobile / Tablet (`< lg`).
 */
export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  open,
  inspector,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !inspector) {
    return null;
  }

  return (
    <>
      {/* Desktop Collapsible Right Column (lg+) */}
      <aside
        aria-label={`Panel detail: ${inspector.title}`}
        data-testid="dashboard-inspector-desktop"
        className={`hidden lg:flex lg:h-dvh lg:shrink-0 lg:sticky lg:top-0 lg:flex-col border-l border-[#DFDCD4] bg-white ${
          inspector.wide
            ? 'lg:w-[360px] xl:w-[428px]'
            : 'lg:w-[324px] xl:w-[364px]'
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#EFECE6] px-4">
          <div className="min-w-0">
            <h2 className="font-display truncate text-sm font-extrabold text-[#151B26]">
              {inspector.title}
            </h2>
            {inspector.subtitle && (
              <p className="truncate text-[11px] font-medium text-[#5F6A7B]">
                {inspector.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            data-testid="inspector-close-btn"
            onClick={onClose}
            aria-label="Tutup panel detail"
            title="Tutup panel detail (Esc)"
            className="sdp-pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] text-[#3D4756] hover:bg-[#EFECE6] hover:text-[#151B26]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {inspector.content}
        </div>

        {inspector.footer && (
          <div className="shrink-0 border-t border-[#EFECE6] bg-[#F9F8F5] px-4 py-3">
            {inspector.footer}
          </div>
        )}
      </aside>

      {/* Mobile / Narrow Tablet Slide-Up Bottom Sheet (< lg) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Detail: ${inspector.title}`}
        data-testid="dashboard-inspector-sheet"
        className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
      >
        <button
          type="button"
          aria-label="Tutup panel detail"
          onClick={onClose}
          className="absolute inset-0 bg-[#0F1B2D]/45 backdrop-blur-[1px]"
        />
        <div className="relative z-10 flex max-h-[85dvh] w-full flex-col rounded-t-2xl border-t border-[#DFDCD4] bg-white shadow-2xl">
          <div className="flex justify-center pt-2.5 pb-1">
            <span
              aria-hidden="true"
              className="h-1 w-10 rounded-full bg-[#DFDCD4]"
            />
          </div>
          <div className="flex items-center justify-between gap-3 border-b border-[#EFECE6] px-4 pb-3 pt-1">
            <div className="min-w-0">
              <h2 className="font-display truncate text-base font-extrabold text-[#151B26]">
                {inspector.title}
              </h2>
              {inspector.subtitle && (
                <p className="truncate text-xs font-medium text-[#5F6A7B]">
                  {inspector.subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              data-testid="inspector-sheet-close-btn"
              onClick={onClose}
              aria-label="Tutup panel detail"
              className="sdp-pressable inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-[#151B26] hover:bg-[#EFECE6]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4">
            {inspector.content}
          </div>

          {inspector.footer && (
            <div className="shrink-0 border-t border-[#EFECE6] bg-[#F9F8F5] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {inspector.footer}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
