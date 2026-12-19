import React from 'react';

/**
 * Accessible, non-hue-only iconic team emblems for Game 01: Tarik Tambang Edukasi.
 * - Left Team: Harimau Merah (Red Diamond Shield + Stylized Tiger)
 * - Right Team: Elang Biru (Blue Star/Wing Shield + Stylized Eagle)
 * Distinct silhouettes ensure instant recognition even for color-blind learners.
 */

export const LeftTeamCrest: React.FC<{className?: string}> = ({
  className = 'h-5 w-5',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    {/* Diamond Shield Silhouette */}
    <path
      d="M16 2.2L29.2 15.6L16 29.5L2.8 15.6L16 2.2Z"
      fill="#DC2626"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Friendly Stylized Tiger Ears */}
    <circle cx="11.2" cy="11.3" r="2.3" fill="#FBBF24" stroke="#7C2D12" strokeWidth="1" />
    <circle cx="20.8" cy="11.3" r="2.3" fill="#FBBF24" stroke="#7C2D12" strokeWidth="1" />
    {/* Tiger Head */}
    <ellipse cx="16" cy="16.2" rx="6.4" ry="5.6" fill="#F59E0B" stroke="#7C2D12" strokeWidth="1.1" />
    {/* Forehead Stripes */}
    <path d="M16 11.1V13.4M13.6 11.7L14.3 13.4M18.4 11.7L17.7 13.4" stroke="#7C2D12" strokeWidth="1.2" strokeLinecap="round" />
    {/* Muzzle */}
    <ellipse cx="16" cy="18.2" rx="3.2" ry="2.2" fill="#FEF3C7" />
    {/* Eyes & Nose */}
    <circle cx="13.7" cy="15.3" r="1.05" fill="#151B26" />
    <circle cx="18.3" cy="15.3" r="1.05" fill="#151B26" />
    <path d="M15 17.2H17L16 18.4Z" fill="#991B1B" />
  </svg>
);

export const RightTeamCrest: React.FC<{className?: string}> = ({
  className = 'h-5 w-5',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    {/* 5-Point Star Emblem Silhouette */}
    <path
      d="M16 2.2L19.9 10.2L28.8 11.5L22.4 17.7L23.9 26.5L16 22.3L8.1 26.5L9.6 17.7L3.2 11.5L12.1 10.2L16 2.2Z"
      fill="#1D4ED8"
      stroke="#FFFFFF"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    {/* Stylized Eagle Head & Wings Accent */}
    <path
      d="M11 14.4C12.2 11.8 14.3 10.7 16.4 10.9C18.9 11.1 20.5 12.6 20.8 14.8C19.6 14.6 18.7 15.1 18.2 15.9C17.2 17.5 14.3 17.9 11.8 17.2L11 14.4Z"
      fill="#FFFFFF"
    />
    {/* Golden Beak */}
    <path
      d="M18.6 14.1L22.2 15.3L19.1 16.9Z"
      fill="#FBBF24"
      stroke="#92400E"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    {/* Eye */}
    <circle cx="16.8" cy="13.7" r="1.05" fill="#0F1B2D" />
  </svg>
);

/**
 * Corner Stadium Emblem Shield rendered inside the Green School Field SVG.
 * Placed safely in the upper outer corners (y = 20..70) so it NEVER collides
 * with the student row even at 7v7 with extreme +/-140 rope shift.
 */
export const FieldTeamCornerBadge: React.FC<{
  side: 'left' | 'right';
}> = ({side}) => {
  const isLeft = side === 'left';
  const cx = isLeft ? 54 : 1146;
  const cy = 47;

  return (
    <g
      data-testid={`field-team-badge-${side}`}
      transform={`translate(${cx}, ${cy})`}
    >
      {/* Subtle drop shadow */}
      <circle cx="0" cy="3" r="24" fill="rgba(0,0,0,0.22)" />
      {/* Outer white stadium crest ring */}
      <circle
        cx="0"
        cy="0"
        r="23"
        fill={isLeft ? '#B91C1C' : '#1E40AF'}
        stroke="#FFFFFF"
        strokeWidth="3"
      />
      {isLeft ? (
        /* Harimau Merah Inner Diamond Crest */
        <g>
          <path
            d="M0 -16L15 0L0 16L-15 0Z"
            fill="#DC2626"
            stroke="#FDE68A"
            strokeWidth="1.6"
          />
          <circle cx="-5.5" cy="-5.2" r="2.5" fill="#FBBF24" stroke="#7C2D12" strokeWidth="1" />
          <circle cx="5.5" cy="-5.2" r="2.5" fill="#FBBF24" stroke="#7C2D12" strokeWidth="1" />
          <ellipse cx="0" cy="0.5" rx="7.2" ry="6.2" fill="#F59E0B" stroke="#7C2D12" strokeWidth="1.1" />
          <path d="M0 -5V-2.5M-3 -4.2L-2.1 -2.4M3 -4.2L2.1 -2.4" stroke="#7C2D12" strokeWidth="1.3" strokeLinecap="round" />
          <ellipse cx="0" cy="2.8" rx="3.6" ry="2.3" fill="#FEF3C7" />
          <circle cx="-2.6" cy="-0.4" r="1.15" fill="#151B26" />
          <circle cx="2.6" cy="-0.4" r="1.15" fill="#151B26" />
          <path d="M-1.2 1.8H1.2L0 3.1Z" fill="#991B1B" />
        </g>
      ) : (
        /* Elang Biru Inner Star Crest */
        <g>
          <path
            d="M0 -16L4.5 -5.4L15.8 -4.2L7.3 3.4L9.6 14.5L0 8.8L-9.6 14.5L-7.3 3.4L-15.8 -4.2L-4.5 -5.4Z"
            fill="#2563EB"
            stroke="#BAE6FD"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M-6.2 -1.2C-4.6 -4.6 -1.8 -5.9 1 -5.6C4.2 -5.3 6.2 -3.3 6.6 -0.5C5.1 -0.8 4 -0.1 3.3 0.9C1.9 3 -1.8 3.6 -5.2 2.6Z"
            fill="#FFFFFF"
          />
          <path
            d="M3.6 -1.5L8.4 0L4.3 2.1Z"
            fill="#FBBF24"
            stroke="#92400E"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <circle cx="1.4" cy="-2" r="1.15" fill="#0F1B2D" />
        </g>
      )}
    </g>
  );
};
