import React from 'react';

interface WonderlandBackdropProps {
  reducedMotion: boolean;
}

/**
 * 2.5D Sunlit Storybook Diorama Backdrop for Taman Pintar Calistung!
 * - Anti-glare warm cream sky (#FFFDF5 -> #E8F5FF) for IFP & mobile screens
 * - Layered rolling hills, pastel rainbow arch, drifting clouds, and gentle spinning windmill
 * - Zero layout-thrashing animations (strictly GPU compositor transform/opacity)
 */
export const WonderlandBackdrop: React.FC<WonderlandBackdropProps> = ({
  reducedMotion,
}) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Sky Gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#FFFDF5] via-[#F2F9FF] to-[#E6F7EE]" />

      {/* Warm Sun Glow */}
      <div
        className={`absolute -top-12 right-6 h-36 w-36 rounded-full bg-[#FEF08A]/55 blur-2xl sm:h-52 sm:w-52 ${
          reducedMotion ? '' : 'animate-pulse'
        }`}
      />

      {/* Pastel 2.5D Rainbow Arch */}
      <svg
        viewBox="0 0 1200 420"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-[55%] w-full opacity-55"
      >
        <path
          d="M 140 420 A 460 360 0 0 1 1060 420"
          fill="none"
          stroke="#FCA5A5"
          strokeWidth="22"
          opacity="0.45"
        />
        <path
          d="M 164 420 A 436 336 0 0 1 1036 420"
          fill="none"
          stroke="#FDE047"
          strokeWidth="22"
          opacity="0.45"
        />
        <path
          d="M 188 420 A 412 312 0 0 1 1012 420"
          fill="none"
          stroke="#86EFAC"
          strokeWidth="22"
          opacity="0.45"
        />
        <path
          d="M 212 420 A 388 288 0 0 1 988 420"
          fill="none"
          stroke="#93C5FD"
          strokeWidth="22"
          opacity="0.4"
        />

        {/* Far Rolling Hills (Depth Layer 1) */}
        <path
          d="M0 320 Q280 235 580 300 T1200 280 L1200 420 L0 420 Z"
          fill="#BBF7D0"
        />
        {/* Mid Rolling Hills (Depth Layer 2) */}
        <path
          d="M0 355 Q340 295 720 348 T1200 330 L1200 420 L0 420 Z"
          fill="#86EFAC"
        />
        {/* Foreground Meadow Rim */}
        <path
          d="M0 388 Q420 360 840 390 T1200 375 L1200 420 L0 420 Z"
          fill="#4ADE80"
          opacity="0.55"
        />
      </svg>

      {/* Puffy 2.5D Clouds */}
      <div
        className={`absolute top-4 left-[6%] hidden sm:block ${
          reducedMotion ? '' : 'animate-[tow-idle-breathe_5.5s_ease-in-out_infinite]'
        }`}
      >
        <div className="relative h-10 w-28 rounded-full bg-white/85 shadow-sm">
          <div className="absolute -top-4 left-4 h-10 w-10 rounded-full bg-white/90" />
          <div className="absolute -top-6 left-10 h-12 w-12 rounded-full bg-white/95" />
        </div>
      </div>

      <div
        className={`absolute top-8 right-[14%] hidden md:block ${
          reducedMotion ? '' : 'animate-[tow-idle-breathe_6.5s_ease-in-out_infinite]'
        }`}
      >
        <div className="relative h-9 w-24 rounded-full bg-white/80 shadow-sm">
          <div className="absolute -top-3 left-3 h-8 w-8 rounded-full bg-white/90" />
          <div className="absolute -top-5 left-9 h-10 w-10 rounded-full bg-white/95" />
        </div>
      </div>
    </div>
  );
};

interface KawaiiEyesProps {
  mood?: 'happy' | 'excited' | 'oops';
  size?: 'sm' | 'md';
}

/**
 * Cute expressive character eyes for living syllable blocks and fruits.
 */
export const KawaiiEyes: React.FC<KawaiiEyesProps> = ({
  mood = 'happy',
  size = 'sm',
}) => {
  const px = size === 'sm' ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5';
  if (mood === 'excited') {
    return (
      <span
        aria-hidden="true"
        className="inline-flex items-center gap-1.5 text-[10px] font-black leading-none text-[#151B26]"
      >
        <span>^</span>
        <span>^</span>
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="inline-flex items-center gap-1.5">
      <span className={`relative inline-block rounded-full bg-[#151B26] ${px}`}>
        <span className="absolute top-0.5 left-0.5 h-1 w-1 rounded-full bg-white" />
      </span>
      <span className={`relative inline-block rounded-full bg-[#151B26] ${px}`}>
        <span className="absolute top-0.5 left-0.5 h-1 w-1 rounded-full bg-white" />
      </span>
    </span>
  );
};
