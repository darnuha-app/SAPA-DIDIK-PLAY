import React from 'react';
import type {TeamSide} from './engine';

/**
 * Accessible, non-hue-only iconic team emblems for Tarik Tambang Premium:
 * - Left Team: Harimau Merah (Red Diamond Shield + Stylized Tiger)
 * - Right Team: Elang Biru (Blue 5-Point Star Shield + Stylized Eagle)
 * Distinct silhouettes ensure instant recognition for all learners.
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
    <path
      d="M16 2.2L29.2 15.6L16 29.5L2.8 15.6L16 2.2Z"
      fill="#E14B4B"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <circle
      cx="11.2"
      cy="11.3"
      r="2.3"
      fill="#F59E0B"
      stroke="#7C2D12"
      strokeWidth="1"
    />
    <circle
      cx="20.8"
      cy="11.3"
      r="2.3"
      fill="#F59E0B"
      stroke="#7C2D12"
      strokeWidth="1"
    />
    <ellipse
      cx="16"
      cy="16.2"
      rx="6.4"
      ry="5.6"
      fill="#F59E0B"
      stroke="#7C2D12"
      strokeWidth="1.1"
    />
    <path
      d="M16 11.1V13.4M13.6 11.7L14.3 13.4M18.4 11.7L17.7 13.4"
      stroke="#7C2D12"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <ellipse cx="16" cy="18.2" rx="3.2" ry="2.2" fill="#FEF3C7" />
    <circle cx="13.7" cy="15.3" r="1.05" fill="#0F1B2D" />
    <circle cx="18.3" cy="15.3" r="1.05" fill="#0F1B2D" />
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
    <path
      d="M16 2.2L19.9 10.2L28.8 11.5L22.4 17.7L23.9 26.5L16 22.3L8.1 26.5L9.6 17.7L3.2 11.5L12.1 10.2L16 2.2Z"
      fill="#1D6FE8"
      stroke="#FFFFFF"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path
      d="M11 14.4C12.2 11.8 14.3 10.7 16.4 10.9C18.9 11.1 20.5 12.6 20.8 14.8C19.6 14.6 18.7 15.1 18.2 15.9C17.2 17.5 14.3 17.9 11.8 17.2L11 14.4Z"
      fill="#FFFFFF"
    />
    <path
      d="M18.6 14.1L22.2 15.3L19.1 16.9Z"
      fill="#F59E0B"
      stroke="#92400E"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <circle cx="16.8" cy="13.7" r="1.05" fill="#0F1B2D" />
  </svg>
);

export const PremiumLeftCrest = LeftTeamCrest;
export const PremiumRightCrest = RightTeamCrest;

/**
 * Corner Stadium Emblem Shield rendered inside the 2D Fallback Field SVG.
 * Placed safely in the upper outer corners (y = 23..71) so it never collides
 * with the 7v7 student formation even at extreme +/-T rope shift.
 */
export const FieldTeamCornerBadge: React.FC<{
  side: TeamSide;
}> = ({side}) => {
  const isLeft = side === 'left';
  const cx = isLeft ? 54 : 1146;
  const cy = 50;

  return (
    <g
      data-testid={`field-team-badge-${side}`}
      transform={`translate(${cx}, ${cy})`}
    >
      <circle cx="0" cy="3" r="23" fill="rgba(15, 27, 45, 0.28)" />
      <circle
        cx="0"
        cy="0"
        r="22"
        fill={isLeft ? '#991B1B' : '#1E3A8A'}
        stroke="#FFFFFF"
        strokeWidth="2.8"
      />
      {isLeft ? (
        <g>
          <path
            d="M0 -15L14.5 0L0 15L-14.5 0Z"
            fill="#E14B4B"
            stroke="#FDE68A"
            strokeWidth="1.5"
          />
          <circle
            cx="-5.2"
            cy="-5"
            r="2.4"
            fill="#F59E0B"
            stroke="#7C2D12"
            strokeWidth="1"
          />
          <circle
            cx="5.2"
            cy="-5"
            r="2.4"
            fill="#F59E0B"
            stroke="#7C2D12"
            strokeWidth="1"
          />
          <ellipse
            cx="0"
            cy="0.5"
            rx="6.8"
            ry="5.8"
            fill="#F59E0B"
            stroke="#7C2D12"
            strokeWidth="1.1"
          />
          <path
            d="M0 -4.8V-2.4M-2.8 -4L-2 -2.2M2.8 -4L2 -2.2"
            stroke="#7C2D12"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <ellipse cx="0" cy="2.6" rx="3.4" ry="2.2" fill="#FEF3C7" />
          <circle cx="-2.4" cy="-0.4" r="1.1" fill="#0F1B2D" />
          <circle cx="2.4" cy="-0.4" r="1.1" fill="#0F1B2D" />
          <path d="M-1.1 1.6H1.1L0 2.9Z" fill="#991B1B" />
        </g>
      ) : (
        <g>
          <path
            d="M0 -15.5L4.3 -5.2L15.2 -4L7 3.3L9.2 14L0 8.5L-9.2 14L-7 3.3L-15.2 -4L-4.3 -5.2Z"
            fill="#1D6FE8"
            stroke="#BAE6FD"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M-6 -1.2C-4.4 -4.4 -1.7 -5.6 1 -5.3C4 -5 6 -3.1 6.3 -0.5C4.9 -0.8 3.8 -0.1 3.1 0.9C1.8 2.8 -1.7 3.4 -5 2.5Z"
            fill="#FFFFFF"
          />
          <path
            d="M3.4 -1.4L8 0L4.1 2Z"
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <circle cx="1.3" cy="-1.9" r="1.1" fill="#0F1B2D" />
        </g>
      )}
    </g>
  );
};
