import React from 'react';
import {Check, Flag, Shield, Star} from 'lucide-react';
import {formatAltitudeMdpl, type MountainLadderRung} from './engine';

interface MountainLadderSvgProps {
  ladder: readonly MountainLadderRung[];
  /** 0-based index of the active question being played */
  currentStepIndex: number;
  /** Highest 1-based level already conquered (0 before Pos 1) */
  reachedLevel: number;
  /** Compact mode for mobile drawer or tight viewports */
  compact?: boolean;
}

/**
 * Lightweight 100% offline SVG Mountain Summit & Climbing Ladder for Puncak Juara Ilmu.
 * Shows the climber ascending toward the Summit Flag (3.676 MDPL) with ★ Safe Haven markers.
 * Uses pure elevation (MDPL) — strictly zero currency symbols.
 */
export const MountainLadderSvg: React.FC<MountainLadderSvgProps> = ({
  ladder,
  currentStepIndex,
  reachedLevel,
  compact = false,
}) => {
  const totalRungs = ladder.length;
  const activeLevel = Math.min(totalRungs, currentStepIndex + 1);
  const progressRatio =
    totalRungs <= 1
      ? reachedLevel >= 1
        ? 1
        : 0.2
      : Math.max(0.06, Math.min(1, reachedLevel / totalRungs));

  // Climber SVG dot travels up a clean ridge path from (32, 84) to summit (130, 22)
  const climberX = 34 + (130 - 34) * progressRatio;
  const climberY = 82 - (82 - 24) * progressRatio;

  // Render rungs top-to-bottom (Summit at top, Pos 1 at bottom)
  const rungsTopDown = [...ladder].reverse();

  return (
    <div
      data-testid="mq-mountain-ladder"
      className="flex min-h-0 flex-1 flex-col gap-2"
    >
      {/* Crisp Vector Mountain Summit Mini-Map */}
      <div className="shrink-0 overflow-hidden rounded-2xl border border-[#2A3F66] bg-[#0B152A] p-2">
        <svg
          viewBox="0 0 260 96"
          className={compact ? 'h-16 w-full' : 'h-20 w-full xl:h-24'}
          role="img"
          aria-label={`Posisi pendaki di Pos ${activeLevel} dari ${totalRungs}`}
        >
          <defs>
            <linearGradient id="mq-sky-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#091224" />
              <stop offset="100%" stopColor="#172A4D" />
            </linearGradient>
            <linearGradient id="mq-peak-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B5B8C" />
              <stop offset="100%" stopColor="#152747" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="260" height="96" rx="10" fill="url(#mq-sky-grad)" />

          {/* Crisp twilight stars */}
          <circle cx="24" cy="18" r="1.4" fill="#FDE68A" opacity="0.85" />
          <circle cx="62" cy="12" r="1.1" fill="#E2E8F0" opacity="0.7" />
          <circle cx="188" cy="16" r="1.4" fill="#FDE68A" opacity="0.8" />
          <circle cx="226" cy="24" r="1.2" fill="#BAE6FD" opacity="0.7" />
          <circle cx="240" cy="12" r="1" fill="#E2E8F0" opacity="0.6" />

          {/* Distant mountain ridge */}
          <polygon points="0,96 58,42 114,96" fill="#132240" />
          <polygon points="154,96 212,38 260,96" fill="#132240" />

          {/* Main Summit Peak */}
          <polygon points="18,96 130,18 242,96" fill="url(#mq-peak-grad)" />
          {/* Snow cap highlight */}
          <polygon points="130,18 106,36 122,33 130,40 139,33 154,36" fill="#E2E8F0" opacity="0.92" />

          {/* Climbing trail line */}
          <line
            x1="34"
            y1="82"
            x2="130"
            y2="24"
            stroke="#64748B"
            strokeWidth="2.5"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
          {/* Conquered trail highlight */}
          <line
            x1="34"
            y1="82"
            x2={climberX}
            y2={climberY}
            stroke="#34D399"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Summit Flag at Peak */}
          <line x1="130" y1="18" x2="130" y2="5" stroke="#FBBF24" strokeWidth="2" />
          <polygon points="130,5 144,9.5 130,14" fill="#F59E0B" />

          {/* Climber Beacon Marker */}
          <circle cx={climberX} cy={climberY} r="7.5" fill="#F59E0B" opacity="0.28" />
          <circle
            cx={climberX}
            cy={climberY}
            r="4.5"
            fill="#FBBF24"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
        </svg>

        <div className="mt-1 flex items-center justify-between px-1 text-[11px] font-bold text-[#CBD5E1]">
          <span className="inline-flex items-center gap-1">
            <Shield className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
            <span>★ Titik Aman</span>
          </span>
          <span className="tabular-nums text-[#93C5FD]">
            Pos {activeLevel}/{totalRungs}
          </span>
        </div>
      </div>

      {/* Scrollable High-Contrast Rung List (Summit at Top -> Pos 1 at Bottom) */}
      <ol
        aria-label="Tangga pos ketinggian MDPL"
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-0.5"
      >
        {rungsTopDown.map((rung) => {
          const isCurrent = rung.level === activeLevel && reachedLevel < totalRungs;
          const isConquered = rung.level <= reachedLevel;

          let rowStyle =
            'border-[#1E3356] bg-[#0F1B33] text-[#CBD5E1]';
          if (isCurrent) {
            rowStyle =
              'border-[#F59E0B] bg-[#2D220D] text-[#FEF3C7] ring-1 ring-[#F59E0B]/60';
          } else if (isConquered) {
            rowStyle =
              'border-[#059669]/70 bg-[#0A2922] text-[#A7F3D0]';
          } else if (rung.isSafeHaven || rung.isSummit) {
            rowStyle =
              'border-[#3B5B8C] bg-[#15284A] text-[#FFFFFF]';
          }

          return (
            <li
              key={rung.level}
              data-testid={`mq-rung-${rung.level}`}
              data-state={
                isCurrent ? 'current' : isConquered ? 'conquered' : 'upcoming'
              }
              className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors min-[1440px]:px-3! min-[1440px]:py-2! min-[1440px]:text-sm! ${rowStyle}`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="inline-flex h-5 w-6 shrink-0 items-center justify-center rounded-md bg-black/25 text-[11px] font-extrabold tabular-nums">
                  {rung.level}
                </span>

                {isConquered ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-[#34D399]"
                    aria-label="Terlewati"
                  />
                ) : rung.isSummit ? (
                  <Flag
                    className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]"
                    aria-label="Puncak"
                  />
                ) : rung.isSafeHaven ? (
                  <Star
                    className="h-3.5 w-3.5 shrink-0 fill-[#FBBF24] text-[#FBBF24]"
                    aria-label="Titik Aman"
                  />
                ) : null}

                <span className="truncate">
                  {rung.isSummit
                    ? 'Puncak'
                    : rung.isSafeHaven
                      ? 'Titik Aman'
                      : `Pos ${rung.level}`}
                </span>
              </div>

              <span className="shrink-0 font-mono text-[11px] font-extrabold tabular-nums min-[1440px]:text-xs!">
                {formatAltitudeMdpl(rung.altitude)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
