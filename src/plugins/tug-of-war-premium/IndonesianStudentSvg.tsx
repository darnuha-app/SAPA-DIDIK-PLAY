import React from 'react';
import type {StudentPose} from './animationState';
import type {TeamSide} from './engine';

export type NusantaraStudentVariant =
  | 'captain_headband'
  | 'hijab_sport'
  | 'sd_cap'
  | 'twintails'
  | 'short_hair'
  | 'ponytail'
  | 'bob_clip';

export interface NusantaraStudentProfile {
  variant: NusantaraStudentVariant;
  isCaptain: boolean;
  modestSportwear: boolean;
  skinFill: string;
  skinStroke: string;
  cheekFill: string;
  hairColor: string;
}

export interface IndonesianStudentSvgProps {
  side: TeamSide;
  playerNumber: number;
  x: number;
  y: number;
  scale: number;
  pose: StudentPose;
  isHighlighted?: boolean;
  reducedMotion?: boolean;
}

/**
 * Deterministic Nusantara school athlete profile lookup matching Slot 4 reference:
 * #1 Captain (headband), plus Hijab Sport, Topi SD, Siswi Kuncir Dua, Rambut Pendek, Ponytail & Bob Clip.
 */
export function getNusantaraStudentProfile(
  side: TeamSide,
  playerNumber: number,
): NusantaraStudentProfile {
  const skinTones = [
    {fill: '#F4C7A1', stroke: '#9A633C', cheek: '#F59E9E'},
    {fill: '#E5AE82', stroke: '#8A5430', cheek: '#E88B84'},
    {fill: '#CE9263', stroke: '#734424', cheek: '#D97B74'},
    {fill: '#A87048', stroke: '#5C341A', cheek: '#C76D66'},
  ] as const;

  const rosterVariants: ReadonlyArray<{
    variant: NusantaraStudentVariant;
    modestSportwear: boolean;
    hairColor: string;
  }> = [
    {variant: 'hijab_sport', modestSportwear: true, hairColor: '#1E293B'},
    {variant: 'sd_cap', modestSportwear: false, hairColor: '#1E2430'},
    {variant: 'twintails', modestSportwear: false, hairColor: '#29201B'},
    {variant: 'short_hair', modestSportwear: false, hairColor: '#1B1F27'},
    {variant: 'ponytail', modestSportwear: false, hairColor: '#231D1A'},
    {variant: 'bob_clip', modestSportwear: false, hairColor: '#2A2220'},
  ];

  const offset = side === 'left' ? 0 : 2;
  const skin = skinTones[(playerNumber - 1 + offset) % skinTones.length];

  if (playerNumber === 1) {
    return {
      variant: 'captain_headband',
      isCaptain: true,
      modestSportwear: false,
      skinFill: skin.fill,
      skinStroke: skin.stroke,
      cheekFill: skin.cheek,
      hairColor: '#1E2430',
    };
  }

  const slotIdx = (playerNumber - 2 + (side === 'right' ? 1 : 0)) % rosterVariants.length;
  const chosen = rosterVariants[slotIdx];
  return {
    variant: chosen.variant,
    isCaptain: false,
    modestSportwear: chosen.modestSportwear,
    skinFill: skin.fill,
    skinStroke: skin.stroke,
    cheekFill: skin.cheek,
    hairColor: chosen.hairColor,
  };
}

/**
 * Parametric Indonesian School Athlete SVG matching `slot4-poses-sheet-16x9.webp`:
 * - Origin (0, 0) locks directly onto the rope centerline (`ROPE_BASE_Y = 144`).
 * - Supports all 7 poses: `idle_tense`, `pull_strong`, `pulled_forward`, `stumble_mild`,
 *   `victory_cheer`, `victory_clap`, and `paused`.
 */
export const IndonesianStudentSvg: React.FC<IndonesianStudentSvgProps> = ({
  side,
  playerNumber,
  x,
  y,
  scale,
  pose,
  isHighlighted = false,
  reducedMotion = false,
}) => {
  const isLeft = side === 'left';
  const profile = getNusantaraStudentProfile(side, playerNumber);

  const teamPrimary = isLeft ? '#E14B4B' : '#1D6FE8';
  const teamDark = isLeft ? '#991B1B' : '#1E3A8A';
  const teamAccent = isLeft ? '#FCA5A5' : '#93C5FD';
  const modestDark = '#1E293B';

  const isVictoryPose = pose === 'victory_cheer' || pose === 'victory_clap';
  const isPaused = pose === 'paused';

  const baseLeanDeg =
    pose === 'pull_strong'
      ? -25
      : pose === 'pulled_forward'
        ? 13
        : pose === 'stumble_mild'
          ? 10
          : isVictoryPose
            ? 0
            : -6;

  const bounceY =
    pose === 'victory_cheer'
      ? -8
      : pose === 'victory_clap'
        ? -2
        : pose === 'stumble_mild'
          ? 3
          : 0;

  const showFootDust = !reducedMotion && !isPaused && pose === 'pull_strong';

  return (
    <g
      data-testid={`arena-avatar-${side}-${playerNumber}`}
      data-pose={pose}
      data-profile={profile.variant}
      data-highlighted={isHighlighted ? 'true' : 'false'}
      transform={`translate(${x}, ${y + bounceY}) scale(${scale})`}
    >
      <g transform={isLeft ? undefined : 'scale(-1, 1)'}>
        {/* Ground Contact Shadow */}
        <ellipse
          cx="-4"
          cy={45 - bounceY}
          rx="21"
          ry="5.5"
          fill="rgba(15, 27, 45, 0.28)"
        />

        {/* Active-Turn Spotlight Glow Ring */}
        {isHighlighted && (
          <g data-testid={`avatar-highlight-${side}-${playerNumber}`}>
            <ellipse
              cx="-4"
              cy={45 - bounceY}
              rx="26"
              ry="7.5"
              fill="rgba(245, 158, 11, 0.24)"
              stroke="#F59E0B"
              strokeWidth="2.6"
            />
            <circle
              cx="-2"
              cy="-58"
              r="5.5"
              fill="#F59E0B"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          </g>
        )}

        {/* Foot Dust Puffs behind bracing shoes during Pull Strong */}
        {showFootDust && (
          <g data-testid={`avatar-dust-${side}-${playerNumber}`}>
            <circle cx="-24" cy="40" r="4.5" fill="#E7D6B8" opacity="0.88" />
            <circle cx="-31" cy="36" r="3.2" fill="#F3E8D2" opacity="0.78" />
            <circle cx="-18" cy="42" r="2.8" fill="#D6C098" opacity="0.82" />
          </g>
        )}

        <g transform={`rotate(${baseLeanDeg}, 0, 12)`}>
          {/* === BACK LEG === */}
          <path
            d={isVictoryPose ? 'M -8 18 L -10 38' : 'M -8 18 L -19 39'}
            stroke={profile.modestSportwear ? modestDark : profile.skinFill}
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          {!profile.modestSportwear && (
            <path
              d={isVictoryPose ? 'M -9.5 31 L -10 39' : 'M -15 32 L -19 39'}
              stroke="#FFFFFF"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
          )}
          <ellipse
            cx={isVictoryPose ? -8 : -17}
            cy="41.5"
            rx="7.4"
            ry="3.8"
            fill={profile.modestSportwear ? '#F8FAFC' : teamPrimary}
            stroke="#0F1B2D"
            strokeWidth="1.2"
          />
          <line
            x1={isVictoryPose ? -13 : -22}
            y1="43.5"
            x2={isVictoryPose ? -3 : -12}
            y2="43.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* === FRONT LEG === */}
          <path
            d={isVictoryPose ? 'M 4 18 L 6 38' : 'M 2 18 L 11 39'}
            stroke={profile.modestSportwear ? modestDark : profile.skinFill}
            strokeWidth="7.8"
            strokeLinecap="round"
          />
          {!profile.modestSportwear && (
            <path
              d={isVictoryPose ? 'M 5.5 31 L 6 39' : 'M 8 32 L 11 39'}
              stroke="#FFFFFF"
              strokeWidth="7.8"
              strokeLinecap="round"
            />
          )}
          <ellipse
            cx={isVictoryPose ? 8 : 13}
            cy="41.5"
            rx="7.6"
            ry="3.8"
            fill={profile.modestSportwear ? '#F8FAFC' : teamPrimary}
            stroke="#0F1B2D"
            strokeWidth="1.2"
          />
          <line
            x1={isVictoryPose ? 3 : 8}
            y1="43.5"
            x2={isVictoryPose ? 13 : 18}
            y2="43.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* === BACK ARM === */}
          {pose === 'victory_cheer' ? (
            <g>
              <path
                d="M -8 -16 L -18 -41"
                stroke={profile.modestSportwear ? modestDark : profile.skinFill}
                strokeWidth="6.8"
                strokeLinecap="round"
              />
              <circle
                cx="-19"
                cy="-43"
                r="4.4"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.2"
              />
            </g>
          ) : pose === 'victory_clap' ? (
            <g>
              <path
                d="M -6 -13 L 6 -9 L 13 -14"
                fill="none"
                stroke={profile.modestSportwear ? modestDark : profile.skinFill}
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx="14"
                cy="-15"
                r="4.2"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.1"
              />
            </g>
          ) : pose === 'stumble_mild' ? (
            <g>
              <path
                d="M -6 -14 L -16 -3"
                stroke={profile.modestSportwear ? modestDark : profile.skinFill}
                strokeWidth="6"
                strokeLinecap="round"
              />
              <circle
                cx="-17"
                cy="-2"
                r="4.2"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.2"
              />
            </g>
          ) : (
            <g>
              <path
                d="M -4 -14 L 13 0"
                stroke={profile.modestSportwear ? modestDark : profile.skinFill}
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <circle
                cx="13.5"
                cy="0"
                r="4.6"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.3"
              />
            </g>
          )}

          {/* === ATHLETIC SHORTS / MODEST TRACK PANTS === */}
          <path
            d="M -14 8 L 10 8 L 12 22 L 1 22 L -2 16 L -5 22 L -15 22 Z"
            fill={profile.modestSportwear ? modestDark : teamDark}
            stroke="#0F1B2D"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />

          {/* === TEAM JERSEY WITH WHITE TRIM & NUMBER BADGE === */}
          <rect
            x="-15"
            y="-20"
            width="26"
            height="29"
            rx="8.5"
            fill={teamPrimary}
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          <path
            d="M -9 -20 L -2 -14 L 5 -20"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Small Nusantara / Team Crest Accent on Left Chest */}
          <circle
            cx="5"
            cy="-11"
            r="2.4"
            fill="#F59E0B"
            stroke="#FFFFFF"
            strokeWidth="0.9"
          />

          {/* Readable Jersey Number Badge (1..7, un-mirrored) */}
          <g transform="translate(-3, -2)">
            <rect
              x="-8"
              y="-6.5"
              width="16"
              height="13.5"
              rx="4.5"
              fill="#FFFFFF"
              stroke={teamDark}
              strokeWidth="1.2"
            />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill={teamDark}
              fontSize="11.5"
              fontWeight="900"
              fontFamily="system-ui, sans-serif"
              transform={isLeft ? undefined : 'scale(-1, 1)'}
            >
              {playerNumber}
            </text>
          </g>

          {/* === HEAD, EXPRESSIONS & NUSANTARA VARIATIONS (Slot 4) === */}
          <g transform="translate(-1, -35)">
            {profile.variant === 'twintails' && (
              <g>
                <circle cx="-14.5" cy="-2" r="6.5" fill={profile.hairColor} />
                <circle
                  cx="-12"
                  cy="-5.5"
                  r="2.6"
                  fill={teamPrimary}
                  stroke="#FFFFFF"
                  strokeWidth="0.9"
                />
                <circle cx="9.5" cy="-9.5" r="4.5" fill={profile.hairColor} />
              </g>
            )}
            {profile.variant === 'ponytail' && (
              <g>
                <path
                  d="M -12 -6 C -22 -10, -24 4, -15 8 C -12 4, -10 -1, -12 -6 Z"
                  fill={profile.hairColor}
                />
                <rect
                  x="-15.5"
                  y="-8.5"
                  width="4.5"
                  height="4.5"
                  rx="2"
                  fill={teamPrimary}
                  stroke="#FFFFFF"
                  strokeWidth="0.9"
                />
              </g>
            )}
            {profile.variant === 'bob_clip' && (
              <path
                d="M -15 -3 C -16 7, -11 13, -7 12 L -7 -5 Z"
                fill={profile.hairColor}
              />
            )}

            <rect
              x="-4"
              y="10"
              width="7"
              height="7"
              rx="3"
              fill={profile.skinFill}
            />
            <circle
              cx="0"
              cy="0"
              r="14.2"
              fill={profile.skinFill}
              stroke={profile.skinStroke}
              strokeWidth="1.5"
            />
            <circle
              cx="-13.5"
              cy="1"
              r="3.1"
              fill={profile.skinFill}
              stroke={profile.skinStroke}
              strokeWidth="1.2"
            />
            <ellipse
              cx="3.5"
              cy="3.5"
              rx="3"
              ry="1.7"
              fill={profile.cheekFill}
              opacity={pose === 'pull_strong' || isVictoryPose ? '0.65' : '0.38'}
            />

            {/* Expressions matching Slot 4 */}
            {isVictoryPose ? (
              <g>
                <path
                  d="M 1.8 -1.5 Q 4.2 -4.6 6.6 -1.5"
                  fill="none"
                  stroke="#0F1B2D"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M 8.4 -1.5 Q 10.4 -4.4 12.2 -1.5"
                  fill="none"
                  stroke="#0F1B2D"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d={
                    pose === 'victory_cheer'
                      ? 'M 3.2 4.5 Q 7.5 10.5 11.4 4.5 Z'
                      : 'M 3.6 5.2 Q 7.4 8.6 10.8 5.2'
                  }
                  fill={pose === 'victory_cheer' ? '#991B1B' : 'none'}
                  stroke="#7C2D12"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </g>
            ) : pose === 'pull_strong' ? (
              <g>
                <path
                  d="M 2.2 -3.4 L 6.6 -1.8 L 2.4 -0.4"
                  fill="none"
                  stroke="#0F1B2D"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="10.2" cy="-1.8" r="1.9" fill="#0F1B2D" />
                <ellipse
                  cx="7.4"
                  cy="5.8"
                  rx="3.1"
                  ry="2.3"
                  fill="#991B1B"
                  stroke="#7C2D12"
                  strokeWidth="1.1"
                />
              </g>
            ) : pose === 'stumble_mild' ? (
              <g>
                <path
                  d="M 2.4 -5.2 Q 4.5 -6.2 6.4 -4.8"
                  fill="none"
                  stroke="#0F1B2D"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <circle cx="4.4" cy="-1.6" r="1.9" fill="#0F1B2D" />
                <circle cx="10.2" cy="-1.6" r="1.8" fill="#0F1B2D" />
                <ellipse cx="7.4" cy="5.8" rx="2.4" ry="2.2" fill="#991B1B" />
                <circle cx="-11" cy="-9" r="2" fill="#38BDF8" />
              </g>
            ) : (
              <g>
                <circle cx="4.4" cy="-1.8" r="2.1" fill="#0F1B2D" />
                <circle cx="10.3" cy="-1.8" r="1.9" fill="#0F1B2D" />
                <circle cx="5" cy="-2.5" r="0.65" fill="#FFFFFF" />
                <circle cx="10.8" cy="-2.5" r="0.65" fill="#FFFFFF" />
                <path
                  d="M 4.2 4.8 Q 7.4 7.6 10.6 4.8"
                  fill="none"
                  stroke="#7C2D12"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Headwear & Hair */}
            {profile.variant === 'hijab_sport' ? (
              <g>
                <path
                  d="M -15.5 2 C -16.5 -12, -5 -17.5, 4 -16.5 C 12 -15.5, 14.5 -9, 13.8 -4.5 C 9 -10, -4 -10, -7 -1 C -9 6, -4 11, 5 14 L -12 16 C -16 12, -16 7, -15.5 2 Z"
                  fill={modestDark}
                  stroke="#0F1B2D"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <circle cx="-5" cy="11" r="2.1" fill={teamPrimary} />
              </g>
            ) : (
              <path
                d="M -14.2 -1.5 C -14.8 -14, -4 -16.8, 5 -15.2 C 12.2 -14, 14.6 -8.5, 13.8 -4.2 C 9.2 -8.6, -2.8 -9.6, -9.2 -4.2 C -11.4 -2.2, -12.6 1, -14.2 -1.5 Z"
                fill={profile.hairColor}
              />
            )}

            {profile.variant === 'sd_cap' && (
              <g>
                <path
                  d="M -14.5 -7.5 C -13.5 -17.8, 10 -18.5, 13.8 -8.2 Z"
                  fill="#E14B4B"
                  stroke="#991B1B"
                  strokeWidth="1.4"
                />
                <path
                  d="M 1 -15.8 C 7 -15.5, 11.5 -12.2, 13.4 -8.2 L 2 -8.2 Z"
                  fill="#FFFFFF"
                  opacity="0.94"
                />
                <path
                  d="M 2 -8.4 L 20.5 -6.2 C 18.5 -3.6, 10 -4.8, 1 -6.2 Z"
                  fill="#991B1B"
                />
              </g>
            )}

            {profile.variant === 'captain_headband' && (
              <g>
                <path
                  d="M -14 -7.5 Q 0 -11 13.5 -7.2 L 13 -3.5 Q 0 -7.2 -13.6 -3.8 Z"
                  fill={teamPrimary}
                  stroke="#FFFFFF"
                  strokeWidth="1"
                />
                <line
                  x1="-11"
                  y1="-5.8"
                  x2="11"
                  y2="-5.4"
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                />
                <path d="M -14 -6 L -20 -9 L -18 -4 Z" fill={teamPrimary} />
              </g>
            )}

            {profile.variant === 'bob_clip' && (
              <rect
                x="-5"
                y="-9.5"
                width="5.5"
                height="2.6"
                rx="1.2"
                fill={teamAccent}
                stroke={teamDark}
                strokeWidth="0.7"
              />
            )}
          </g>

          {/* === FRONT ARM & GRIPPING FIST === */}
          {pose === 'victory_cheer' ? (
            <g>
              <path
                d="M 4 -14 L 13 -28"
                stroke={teamPrimary}
                strokeWidth="8.5"
                strokeLinecap="round"
              />
              <path
                d="M 9 -22 L 18 -43"
                stroke={profile.modestSportwear ? modestDark : profile.skinFill}
                strokeWidth="6.4"
                strokeLinecap="round"
              />
              <circle
                cx="19"
                cy="-45"
                r="4.5"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.2"
              />
            </g>
          ) : pose === 'victory_clap' ? (
            <g>
              <path
                d="M 4 -12 L 11 -7 L 17 -13"
                fill="none"
                stroke={teamPrimary}
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 9 -8 L 17 -14"
                stroke={profile.modestSportwear ? modestDark : profile.skinFill}
                strokeWidth="6"
                strokeLinecap="round"
              />
              <circle
                cx="17.5"
                cy="-15"
                r="4.3"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.1"
              />
              <path
                d="M 15 -22 L 16 -25 M 21 -20 L 24 -22"
                stroke="#F59E0B"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>
          ) : pose === 'stumble_mild' ? (
            <g>
              <path
                d="M 4 -13 L 16 -7"
                stroke={profile.modestSportwear ? modestDark : profile.skinFill}
                strokeWidth="6.4"
                strokeLinecap="round"
              />
              <circle
                cx="17"
                cy="-7"
                r="4.4"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.2"
              />
            </g>
          ) : (
            <g>
              <path
                d="M 3 -13 L 11 -6"
                stroke={teamPrimary}
                strokeWidth="8.6"
                strokeLinecap="round"
              />
              <path
                d="M 9 -8 L 21 0"
                stroke={profile.modestSportwear ? modestDark : profile.skinFill}
                strokeWidth="6.4"
                strokeLinecap="round"
              />
              <circle
                cx="21.5"
                cy="0"
                r="4.8"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.3"
              />
              <line
                x1="19.5"
                y1="-2.2"
                x2="23.5"
                y2="-2.2"
                stroke={profile.skinStroke}
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>
      </g>
    </g>
  );
};
