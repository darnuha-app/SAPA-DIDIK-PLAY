import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Eraser, PenTool, Trash2, X} from 'lucide-react';
import {MathTextRenderer} from '../../sdk';

export interface ScratchpadPoint {
  x: number;
  y: number;
}

export interface ScratchpadStroke {
  color: string;
  points: ScratchpadPoint[];
}

export const SCRATCHPAD_INK_COLORS = [
  {id: 'blue', label: 'Biru Tinta', hex: '#1D4ED8'},
  {id: 'red', label: 'Merah Koreksi', hex: '#DC2626'},
] as const;

interface TkaScratchpadCanvasProps {
  strokes: readonly ScratchpadStroke[];
  activeColor: string;
  onAddStroke: (stroke: ScratchpadStroke) => void;
}

const ScratchpadCanvasSurface: React.FC<TkaScratchpadCanvasProps> = ({
  strokes,
  activeColor,
  onAddStroke,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activePointsRef = useRef<ScratchpadPoint[] | null>(null);
  const sizeRef = useRef<{width: number; height: number; dpr: number}>({
    width: 300,
    height: 300,
    dpr: 1,
  });

  const redrawAll = useCallback(
    (livePoints?: ScratchpadPoint[] | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const {width, height, dpr} = sizeRef.current;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2.25, Math.min(3.4, width * 0.0055));

      const drawPolyline = (pts: readonly ScratchpadPoint[], color: string) => {
        if (pts.length === 0) return;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        if (pts.length === 1) {
          ctx.beginPath();
          ctx.arc(pts[0].x * width, pts[0].y * height, ctx.lineWidth * 0.65, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
        ctx.beginPath();
        ctx.moveTo(pts[0].x * width, pts[0].y * height);
        for (let i = 1; i < pts.length; i += 1) {
          ctx.lineTo(pts[i].x * width, pts[i].y * height);
        }
        ctx.stroke();
      };

      for (const stroke of strokes) {
        drawPolyline(stroke.points, stroke.color);
      }

      if (livePoints && livePoints.length > 0) {
        drawPolyline(livePoints, activeColor);
      }
      ctx.restore();
    },
    [strokes, activeColor],
  );

  // Recalibrate DPR sharpness on resize/rotation via ResizeObserver without clearing strokes
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateCanvasResolution = () => {
      const rect = container.getBoundingClientRect();
      const cssWidth = Math.max(1, Math.floor(rect.width));
      const cssHeight = Math.max(1, Math.floor(rect.height));
      const dpr =
        typeof window !== 'undefined'
          ? Math.max(1, Math.min(3, window.devicePixelRatio || 1))
          : 1;

      sizeRef.current = {width: cssWidth, height: cssHeight, dpr};
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
      redrawAll(activePointsRef.current);
    };

    updateCanvasResolution();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        updateCanvasResolution();
      });
      observer.observe(container);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateCanvasResolution);
    return () => window.removeEventListener('resize', updateCanvasResolution);
  }, [redrawAll]);

  useEffect(() => {
    redrawAll(activePointsRef.current);
  }, [strokes, redrawAll]);

  const getNormalizedPoint = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ): ScratchpadPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return {x: nx, y: ny};
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    activePointsRef.current = [pt];
    redrawAll(activePointsRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activePointsRef.current) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    activePointsRef.current.push(pt);
    redrawAll(activePointsRef.current);
  };

  const finishStroke = () => {
    const pts = activePointsRef.current;
    activePointsRef.current = null;
    if (!pts || pts.length === 0) return;
    onAddStroke({color: activeColor, points: pts});
  };

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="tka-scratchpad-canvas"
        data-stroke-count={strokes.length}
        aria-label="Area kanvas coretan hitung"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        style={{touchAction: 'none'}}
        className="block h-full w-full cursor-crosshair select-none"
      />
    </div>
  );
};

interface TkaScratchpadProps {
  variant: 'desktop-overlay' | 'mobile-drawer';
  questionPrompt: string;
  strokes: readonly ScratchpadStroke[];
  onAddStroke: (stroke: ScratchpadStroke) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export const TkaScratchpad: React.FC<TkaScratchpadProps> = ({
  variant,
  questionPrompt,
  strokes,
  onAddStroke,
  onClearAll,
  onClose,
}) => {
  const [activeColor, setActiveColor] = useState<string>(
    SCRATCHPAD_INK_COLORS[0].hex,
  );

  if (variant === 'desktop-overlay') {
    return (
      <div
        data-testid="tka-scratchpad-desktop"
        className="pointer-events-none absolute inset-0 z-10 flex flex-col"
      >
        {/* Top compact ink bar above transparent drawing surface */}
        <div className="pointer-events-auto flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#BFDBFE] bg-[#EFF6FF]/95 px-3 py-2 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A]">
            <PenTool className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>Coretan Hitung</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SCRATCHPAD_INK_COLORS.map((ink) => {
              const selected = activeColor === ink.hex;
              return (
                <button
                  key={ink.id}
                  type="button"
                  data-testid={`tka-ink-${ink.id}`}
                  onClick={() => setActiveColor(ink.hex)}
                  aria-pressed={selected}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-white/70"
                    style={{backgroundColor: ink.hex}}
                    aria-hidden="true"
                  />
                  <span>{ink.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              data-testid="tka-scratchpad-clear"
              onClick={onClearAll}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#334155] hover:bg-[#FFF1F2] hover:text-[#BE123C] whitespace-nowrap"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hapus Semua</span>
            </button>

            <button
              type="button"
              data-testid="tka-scratchpad-close"
              onClick={onClose}
              aria-label="Tutup kanvas coretan"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#1D4ED8] bg-white px-2.5 text-xs font-bold text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Selesai</span>
            </button>
          </div>
        </div>

        <div className="pointer-events-auto relative min-h-0 flex-1 border-2 border-dashed border-[#93C5FD]/80 bg-transparent">
          {strokes.length === 0 && (
            <div className="pointer-events-none absolute right-3 bottom-2 text-[11px] font-semibold text-[#64748B]/90">
              Corat-coret langsung di atas soal tanpa menutupi pilihan jawaban
            </div>
          )}
          <ScratchpadCanvasSurface
            strokes={strokes}
            activeColor={activeColor}
            onAddStroke={onAddStroke}
          />
        </div>
      </div>
    );
  }

  // Mobile / Tablet Portrait framed semi-transparent overlay drawer
  return (
    <div
      data-testid="tka-scratchpad-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Drawer Kanvas Coretan Hitung"
      className="absolute inset-0 z-30 flex flex-col bg-[#0F172A]/50 p-2 sm:p-4 lg:hidden"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#1D4ED8] bg-white/95 shadow-2xl">
        {/* Drawer Header + Clean Non-Wrapping Ink Bar + Question Mini Snippet */}
        <div className="shrink-0 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] whitespace-nowrap">
              <PenTool className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Coretan Hitung</span>
            </div>

            <button
              type="button"
              data-testid="tka-scratchpad-mobile-clear"
              onClick={onClearAll}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold text-[#BE123C] whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Hapus Semua</span>
            </button>
          </div>

          <div className="mt-2 flex items-center gap-2">
            {SCRATCHPAD_INK_COLORS.map((ink) => {
              const selected = activeColor === ink.hex;
              return (
                <button
                  key={ink.id}
                  type="button"
                  data-testid={`tka-ink-mobile-${ink.id}`}
                  onClick={() => setActiveColor(ink.hex)}
                  aria-pressed={selected}
                  className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap ${
                    selected
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#334155]'
                  }`}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white/70"
                    style={{backgroundColor: ink.hex}}
                    aria-hidden="true"
                  />
                  <span>{ink.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-2 line-clamp-2 text-xs text-[#475569]">
            <MathTextRenderer text={questionPrompt} />
          </div>
        </div>

        {/* Drawing Pad */}
        <div className="relative min-h-0 flex-1 bg-white">
          <ScratchpadCanvasSurface
            strokes={strokes}
            activeColor={activeColor}
            onAddStroke={onAddStroke}
          />
        </div>

        {/* Large Ergonomic Close Button */}
        <div className="shrink-0 border-t border-[#E2E8F0] bg-white p-2.5">
          <button
            type="button"
            data-testid="tka-scratchpad-mobile-close"
            onClick={onClose}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-sm font-bold text-white hover:bg-[#1E40AF]"
          >
            <span>Tutup Coretan (Kembali Jawab)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
