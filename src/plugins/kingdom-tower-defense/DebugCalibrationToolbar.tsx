import React, {useState} from 'react';
import {Check, Copy, Trash2, Undo2} from 'lucide-react';
import {formatCalibrationJson} from './maps';
import type {DebugCalibrationMode, DebugCalibrationState} from './types';

export interface DebugCalibrationToolbarProps {
  readonly debugState: DebugCalibrationState;
  readonly onChangeMode: (mode: DebugCalibrationMode) => void;
  readonly onUndo: () => void;
  readonly onClearMode: () => void;
}

/**
 * Hidden calibration toolbar rendered EXCLUSIVELY when `?debugMap=1` is present in the URL.
 * Allows tapping the 1280x720 canvas to plot Waypoints, 9 Build Pads, and Castle anchor,
 * with Undo, Clear, and one-click Copy JSON.
 */
export const DebugCalibrationToolbar: React.FC<DebugCalibrationToolbarProps> = ({
  debugState,
  onChangeMode,
  onUndo,
  onClearMode,
}) => {
  const [copied, setCopied] = useState(false);

  if (!debugState.enabled) return null;

  const handleCopyJson = async () => {
    const json = formatCalibrationJson({
      waypoints: debugState.waypoints,
      pads: debugState.pads,
      castle: debugState.castle,
    });
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback: log to console if clipboard permission is blocked in sandboxed iframe
      console.info('[Benteng Penjaga ?debugMap=1 Calibration JSON]\n' + json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const modes: Array<{id: DebugCalibrationMode; label: string}> = [
    {id: 'waypoints', label: `Waypoints (${debugState.waypoints.length})`},
    {id: 'pads', label: `Pads (${debugState.pads.length}/9)`},
    {id: 'castle', label: 'Castle'},
  ];

  return (
    <div
      className="absolute bottom-2.5 left-2.5 z-30 flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-[#0F1B2D]/94 px-2.5 py-2 text-xs text-white shadow-xl backdrop-blur-md select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span className="font-mono text-[11px] font-bold text-emerald-300">
        Kalibrasi Peta
      </span>

      <div className="flex items-center gap-1 rounded-lg bg-[#16253D] p-0.5">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onChangeMode(m.id)}
            className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
              debugState.mode === m.id
                ? 'bg-emerald-400 text-[#0F1B2D]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onUndo}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-[#16253D] px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700 whitespace-nowrap"
      >
        <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Undo</span>
      </button>

      <button
        type="button"
        onClick={onClearMode}
        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Clear</span>
      </button>

      <button
        type="button"
        onClick={() => void handleCopyJson()}
        className="inline-flex items-center gap-1 rounded-lg bg-[#F59E0B] px-2.5 py-1 text-[11px] font-extrabold text-[#0F1B2D] hover:bg-[#FBBF24] whitespace-nowrap"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{copied ? 'Tersalin!' : 'Copy JSON'}</span>
      </button>
    </div>
  );
};
