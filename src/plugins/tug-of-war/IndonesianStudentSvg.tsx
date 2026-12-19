import React from 'react';
import type {StudentPose} from './animationState';
import type {TeamSide} from './engine';

export interface IndonesianStudentSvgProps {
  side: TeamSide;
  playerNumber: number; // 1..7
  x: number;
  y: number;
  scale: number;
  pose: StudentPose;
  /** Soft active-turn spotlight aura (also ready for Tahap 2C student-number turn spotlight) */
  isHighlighted?: boolean;
  /** Disables keyframe motion & dust bursts cleanly when Reduced Motion is active */
  reducedMotion?: boolean;
}

interface CosmeticProfile {
  skinFill: string;
  skinStroke: string;
  cheekFill: string;
  hairColor: string;
  variant:
    | 'sd_cap'
    | 'hijab_white'
    | 'pigtails'
    | 'headband'
    | 'bob_clip'
    | 'short_neat'
    | 'ponytail';
  wearsSkirt: boolean;
}

/**
 * Inclusive Indonesian elementary school student cosmetic profiles (7 distinct natural looks).
 * Balanced across skin tones, hairstyles, modest hijab, school cap, and neutral team ribbons.
 */
function getCosmeticProfile(
  side: TeamSide,
  playerNumber: number,
): CosmeticProfile {
  const skinTones = [
    {fill: '#F4C7A1', stroke: '#9A633C', cheek: '#F59E9E'}, // kuning langsat
    {fill: '#E5AE82', stroke: '#8A5430', cheek: '#E88B84'}, // sawo muda
    {fill: '#CE9263', stroke: '#734424', cheek: '#D97B74'}, // sawo matang
    {fill: '#A87048', stroke: '#5C341A', cheek: '#C76D66'}, // cokelat hangat
  ] as const;

  const variants: ReadonlyArray<{
    variant: CosmeticProfile['variant'];
    wearsSkirt: boolean;
    hairColor: string;
  }> = [
    {variant: 'sd_cap', wearsSkirt: false, hairColor: '#1E2430'},
    {variant: 'hijab_white', wearsSkirt: true, hairColor: '#1E2430'},
    {variant: 'pigtails', wearsSkirt: true, hairColor: '#29201B'},
    {variant: 'headband', wearsSkirt: false, hairColor: '#1E2430'},
    {variant: 'bob_clip', wearsSkirt: true, hairColor: '#2A2220'},
    {variant: 'short_neat', wearsSkirt: false, hairColor: '#1B1F27'},
    {variant: 'ponytail', wearsSkirt: true, hairColor: '#231D1A'},
  ];

  const offset = side === 'left' ? 0 : 2;
  const skin = skinTones[(playerNumber - 1 + offset) % skinTones.length];
  const style = variants[(playerNumber - 1 + (side === 'right' ? 1 : 0)) % variants.length];

  return {
    skinFill: skin.fill,
    skinStroke: skin.stroke,
    cheekFill: skin.cheek,
    hairColor: style.hairColor,
    variant: style.variant,
    wearsSkirt: style.wearsSkirt,
  };
}

/**
 * Parametric Indonesian SD Student SVG Character (Tahap 2B Studio Art).
 *
 * Coordinate Contract:
 * - Local origin (0, 0) IS the exact rope grip anchor at y = ROPE_BASE_Y (144).
 * - Built facing RIGHT (+x); Right Team mirrors via scale(-1, 1) while keeping
 *   jersey numbers readable left-to-right.
 * - Because rotation pivots around (0, 0), gripping hands stay pinned onto the rope
 *   across all formations (3v3..7v7) and poses (idle/pulling/stumble/paused).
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
  const profile = getCosmeticProfile(side, playerNumber);

  const teamPrimary = isLeft ? '#DC2626' : '#1D4ED8';
  const teamDark = isLeft ? '#991B1B' : '#1E3A8A';
  const teamBottom = isLeft ? '#B91C1C' : '#1E3A8A';
  const teamAccent = isLeft ? '#FCA5A5' : '#93C5FD';
  const teamRibbon = isLeft ? '#EF4444' : '#3B82F6';

  const isVictoryPose = pose === 'victory_cheer' || pose === 'victory_clap';
  const isPaused = pose === 'paused';

  // Static structural lean angle (keeps posture meaningful even when Reduced Motion is ON!)
  const baseLeanDeg =
    pose === 'pull_strong'
      ? -15
      : pose === 'pulled_forward'
        ? 8
        : pose === 'stumble_mild'
          ? 6
          : isVictoryPose
            ? 0
            : -6;

  // Compositor-only animation class per pose (disabled cleanly when Reduced Motion is ON)
  const animClass =
    reducedMotion || isPaused
      ? ''
      : pose === 'pull_strong'
        ? 'tow-anim-pull-strong'
        : pose === 'pulled_forward'
          ? 'tow-anim-pulled-forward'
          : pose === 'stumble_mild'
            ? 'tow-anim-stumble'
            : pose === 'victory_cheer'
              ? 'tow-anim-cheer'
              : pose === 'victory_clap'
                ? 'tow-anim-clap-body'
                : 'tow-anim-idle';

  const animDelayStyle =
    reducedMotion || isPaused
      ? undefined
      : {animationDelay: `${((playerNumber - 1) % 4) * 95}ms`};

  const showFootDust =
    !reducedMotion && !isPaused && pose === 'pull_strong';

  return (
    <g
      data-testid={`arena-avatar-${side}-${playerNumber}`}
      data-pose={pose}
      data-highlighted={isHighlighted ? 'true' : 'false'}
      transform={`translate(${x}, ${y}) scale(${scale})`}
    >
      {/* Mirror Right Team cleanly around local x = 0 so both teams face center ribbon */}
      <g transform={isLeft ? undefined : 'scale(-1, 1)'}>
        {/* Ground Contact Shadow */}
        <ellipse
          cx="-4"
          cy="45"
          rx="21"
          ry="5.5"
          fill="rgba(0,0,0,0.24)"
        />

        {/* Soft Active-Turn Spotlight Glow Ring (ready for Tahap 2C individual spotlight too) */}
        {isHighlighted && (
          <g data-testid={`avatar-highlight-${side}-${playerNumber}`}>
            <ellipse
              cx="-4"
              cy="45"
              rx="26"
              ry="7.5"
              fill="rgba(253, 224, 71, 0.22)"
              stroke="#FDE047"
              strokeWidth="2.4"
            />
          </g>
        )}

        {/* Optional Small Soil Dust Puffs behind bracing feet during Pulling */}
        {showFootDust && (
          <g
            data-testid={`avatar-dust-${side}-${playerNumber}`}
            className="tow-anim-dust"
            style={animDelayStyle}
          >
            <circle cx="-22" cy="41" r="4.5" fill="#E7D6B8" opacity="0.85" />
            <circle cx="-29" cy="37" r="3.2" fill="#F3E8D2" opacity="0.75" />
            <circle cx="-17" cy="43" r="2.8" fill="#D6C098" opacity="0.8" />
          </g>
        )}

        {/* Animated Student Body Group (pivots around (0, 0) rope grip so hands stay locked!) */}
        <g
          className={animClass}
          style={{
            transformOrigin: '0px 0px',
            ...animDelayStyle,
          }}
        >
          <g transform={`rotate(${baseLeanDeg})`}>
            {/* === BACK LEG === */}
            <path
              d={
                isVictoryPose
                  ? 'M -8 18 L -10 38'
                  : 'M -8 18 L -18 39'
              }
              stroke={profile.skinFill}
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            {/* Back White Sock */}
            <path
              d={
                isVictoryPose
                  ? 'M -9.5 31 L -10 39'
                  : 'M -15 32 L -18 39'
              }
              stroke="#FFFFFF"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            {/* Back Black School Sneaker */}
            <ellipse
              cx={isVictoryPose ? -8 : -16}
              cy="41.5"
              rx="7.2"
              ry="3.8"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="1.2"
            />
            <line
              x1={isVictoryPose ? -13 : -21}
              y1="43.5"
              x2={isVictoryPose ? -3 : -11}
              y2="43.5"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* === FRONT LEG === */}
            <path
              d={
                isVictoryPose
                  ? 'M 4 18 L 6 38'
                  : 'M 2 18 L 10 39'
              }
              stroke={profile.skinFill}
              strokeWidth="7.8"
              strokeLinecap="round"
            />
            {/* Front White Sock */}
            <path
              d={
                isVictoryPose
                  ? 'M 5.5 31 L 6 39'
                  : 'M 7.5 32 L 10 39'
              }
              stroke="#FFFFFF"
              strokeWidth="7.8"
              strokeLinecap="round"
            />
            {/* Front Black School Sneaker */}
            <ellipse
              cx={isVictoryPose ? 8 : 12.5}
              cy="41.5"
              rx="7.5"
              ry="3.8"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="1.2"
            />
            <line
              x1={isVictoryPose ? 3 : 7}
              y1="43.5"
              x2={isVictoryPose ? 13 : 18}
              y2="43.5"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* === BACK ARM (behind torso/rope) === */}
            {pose === 'victory_cheer' ? (
              <g>
                <path
                  d="M -8 -16 L -18 -40"
                  stroke="#FFFFFF"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                />
                <path
                  d="M -13 -28 L -19 -43"
                  stroke={profile.skinFill}
                  strokeWidth="6.4"
                  strokeLinecap="round"
                />
                <circle
                  cx="-20"
                  cy="-45"
                  r="4.5"
                  fill={profile.skinFill}
                  stroke={profile.skinStroke}
                  strokeWidth="1.2"
                />
              </g>
            ) : pose === 'victory_clap' ? (
              <g className={reducedMotion ? '' : 'tow-anim-clap-left'}>
                <path
                  d="M -6 -13 L 6 -9 L 13 -14"
                  fill="none"
                  stroke={profile.skinFill}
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
            ) : (
              /* Gripping rope at (13, 0) */
              <g>
                <path
                  d="M -4 -14 L 13 0"
                  stroke={profile.skinFill}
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

            {/* === SD UNIFORM BOTTOMS (Merah / Biru Shorts or Pleated Skirt) === */}
            {profile.wearsSkirt ? (
              <path
                d="M -14 8 L 10 8 L 15 24 L -17 24 Z"
                fill={teamBottom}
                stroke={teamDark}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M -14 8 L 10 8 L 12 22 L 1 22 L -2 16 L -5 22 L -15 22 Z"
                fill={teamBottom}
                stroke={teamDark}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            )}
            {/* Neat Black Belt */}
            <rect x="-14" y="6.5" width="24" height="3.2" rx="1.5" fill="#1E293B" />
            <rect x="-4" y="6.5" width="4.5" height="3.2" rx="0.8" fill="#FBBF24" />

            {/* === INDONESIAN SD SHIRT (White Collared Shirt + Vibrant Team Sports Bib) === */}
            {/* Crisp White SD Shirt Base */}
            <rect
              x="-15"
              y="-20"
              width="26"
              height="28"
              rx="9"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.6"
            />
            {/* Vibrant Team Vest/Bib Overlay (Merah vs Biru unmistakable from back of classroom) */}
            <path
              d="M -14 -14 Q -2 -18 10 -14 L 10 7 L -14 7 Z"
              fill={teamPrimary}
              stroke={teamDark}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* White Shirt Collar & School Tie Accent */}
            <path
              d="M -9 -20 L -2 -13 L 5 -20 Z"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M -3.5 -14 L -0.5 -14 L -1.2 -8 L -2.8 -8 Z"
              fill={teamDark}
            />

            {/* High-Contrast Chest Number Badge (1..7, un-mirrored so digits always read left-to-right!) */}
            <g transform="translate(-2, -1)">
              <rect
                x="-8.5"
                y="-6.5"
                width="17"
                height="13.5"
                rx="4.5"
                fill="#FFFFFF"
                stroke={teamDark}
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="4.2"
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

            {/* === HEAD & EXPRESSIVE FACE === */}
            <g transform="translate(-1, -36)">
              {/* Back hair for pigtails / ponytail / bob */}
              {profile.variant === 'pigtails' && (
                <g>
                  <circle cx="-15" cy="-2" r="6.8" fill={profile.hairColor} />
                  <circle cx="-12.5" cy="-5.5" r="2.6" fill={teamRibbon} stroke="#FFFFFF" strokeWidth="0.9" />
                  <circle cx="10" cy="-10" r="4.5" fill={profile.hairColor} />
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
                    fill={teamRibbon}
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

              {/* Neck */}
              <rect x="-4" y="10" width="7" height="7" rx="3" fill={profile.skinFill} />

              {/* Head Circle */}
              <circle
                cx="0"
                cy="0"
                r="14.2"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.5"
              />
              {/* Small Ear */}
              <circle
                cx="-13.5"
                cy="1"
                r="3.1"
                fill={profile.skinFill}
                stroke={profile.skinStroke}
                strokeWidth="1.2"
              />

              {/* Warm Cheek Blush */}
              <ellipse
                cx="3.5"
                cy="3.5"
                rx="3"
                ry="1.7"
                fill={profile.cheekFill}
                opacity={pose === 'pull_strong' || isVictoryPose ? '0.65' : '0.38'}
              />

              {/* === FACIAL EXPRESSIONS (Friendly, Zero-Shaming) === */}
              {isVictoryPose ? (
                /* Happy Curved Eyes (^ ^) + Big Joyful Smile */
                <g>
                  <path d="M 1.8 -1.5 Q 4.2 -4.6 6.6 -1.5" fill="none" stroke="#151B26" strokeWidth="2" strokeLinecap="round" />
                  <path d="M 8.4 -1.5 Q 10.4 -4.4 12.2 -1.5" fill="none" stroke="#151B26" strokeWidth="2" strokeLinecap="round" />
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
                /* Determined Focused Eyes + Energetic "Hup!" Mouth */
                <g>
                  <path d="M 2.2 -3.4 L 6.6 -1.8 L 2.4 -0.4" fill="none" stroke="#151B26" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="10.2" cy="-1.8" r="1.9" fill="#151B26" />
                  <ellipse cx="7.4" cy="5.8" rx="3.1" ry="2.4" fill="#991B1B" stroke="#7C2D12" strokeWidth="1.1" />
                </g>
              ) : pose === 'pulled_forward' ? (
                /* Braced Determined Eyes + Tight Focused Mouth */
                <g>
                  <circle cx="4.2" cy="-1.8" r="2.2" fill="#151B26" />
                  <circle cx="10.4" cy="-1.8" r="2" fill="#151B26" />
                  <circle cx="4.8" cy="-2.4" r="0.6" fill="#FFFFFF" />
                  <circle cx="10.9" cy="-2.4" r="0.6" fill="#FFFFFF" />
                  <ellipse cx="7.4" cy="5.8" rx="2.3" ry="2.5" fill="#7C2D12" />
                </g>
              ) : pose === 'stumble_mild' ? (
                /* Calm Neutral "Oops, try again!" Expression (never mocking/crying) */
                <g>
                  <path d="M 2.4 -5.2 Q 4.5 -6.2 6.4 -4.8" fill="none" stroke="#151B26" strokeWidth="1.4" strokeLinecap="round" />
                  <circle cx="4.4" cy="-1.6" r="1.9" fill="#151B26" />
                  <circle cx="10.2" cy="-1.6" r="1.8" fill="#151B26" />
                  <path d="M 4.6 5.6 Q 7.4 4.2 10.2 5.6" fill="none" stroke="#7C2D12" strokeWidth="1.7" strokeLinecap="round" />
                </g>
              ) : (
                /* Idle / Tense / Paused: Bright Focused Eyes + Friendly Smile */
                <g>
                  <circle cx="4.4" cy="-1.8" r="2.1" fill="#151B26" />
                  <circle cx="10.3" cy="-1.8" r="1.9" fill="#151B26" />
                  <circle cx="5" cy="-2.5" r="0.65" fill="#FFFFFF" />
                  <circle cx="10.8" cy="-2.5" r="0.65" fill="#FFFFFF" />
                  <path d="M 4.2 4.8 Q 7.4 7.6 10.6 4.8" fill="none" stroke="#7C2D12" strokeWidth="1.7" strokeLinecap="round" />
                </g>
              )}

              {/* === HAIRSTYLE & AUTHENTIC INDONESIAN SCHOOL HEADWEAR === */}
              {profile.variant === 'hijab_white' ? (
                /* Modest Crisp White Indonesian SD Hijab */
                <g>
                  <path
                    d="M -15.5 2 C -16.5 -12, -5 -17.5, 4 -16.5 C 12 -15.5, 14.5 -9, 13.8 -4.5 C 9 -10, -4 -10, -7 -1 C -9 6, -4 11, 5 14 L -12 16 C -16 12, -16 7, -15.5 2 Z"
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  {/* Subtle neat team trim pin */}
                  <circle cx="-5" cy="11" r="2.1" fill={teamPrimary} />
                </g>
              ) : (
                /* Natural Dark Indonesian Hair Crown */
                <path
                  d="M -14.2 -1.5 C -14.8 -14, -4 -16.8, 5 -15.2 C 12.2 -14, 14.6 -8.5, 13.8 -4.2 C 9.2 -8.6, -2.8 -9.6, -9.2 -4.2 C -11.4 -2.2, -12.6 1, -14.2 -1.5 Z"
                  fill={profile.hairColor}
                />
              )}

              {/* Topi SD (Classic Indonesian Elementary Cap) */}
              {profile.variant === 'sd_cap' && (
                <g>
                  <path
                    d="M -14.5 -7.5 C -13.5 -17.8, 10 -18.5, 13.8 -8.2 Z"
                    fill={teamPrimary}
                    stroke={teamDark}
                    strokeWidth="1.4"
                  />
                  {/* White front panel stripe */}
                  <path
                    d="M 1 -15.8 C 7 -15.5, 11.5 -12.2, 13.4 -8.2 L 2 -8.2 Z"
                    fill="#FFFFFF"
                    opacity="0.92"
                  />
                  {/* Cap Visor */}
                  <path
                    d="M 2 -8.4 L 20.5 -6.2 C 18.5 -3.6, 10 -4.8, 1 -6.2 Z"
                    fill={teamDark}
                  />
                </g>
              )}

              {/* Ikat Kepala Semangat (Neutral Geometric School Headband) */}
              {profile.variant === 'headband' && (
                <g>
                  <path
                    d="M -14 -7.5 Q 0 -11 13.5 -7.2 L 13 -3.5 Q 0 -7.2 -13.6 -3.8 Z"
                    fill={teamPrimary}
                    stroke="#FFFFFF"
                    strokeWidth="1"
                  />
                  <line x1="-11" y1="-5.8" x2="11" y2="-5.4" stroke="#FFFFFF" strokeWidth="1.4" />
                  {/* Small trailing headband knot at back */}
                  <path d="M -14 -6 L -20 -9 L -18 -4 Z" fill={teamPrimary} />
                </g>
              )}

              {/* Small Hairclip for Bob Cut */}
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

            {/* === FRONT ARM & GRIPPING FIST (in front of torso & rope!) === */}
            {pose === 'victory_cheer' ? (
              <g>
                {/* White SD sleeve + raised cheering arm */}
                <path
                  d="M 4 -14 L 13 -28"
                  stroke="#FFFFFF"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 9 -22 L 18 -43"
                  stroke={profile.skinFill}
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
              /* Sportsmanlike Applause Front Arm + Gentle Clap Arcs */
              <g className={reducedMotion ? '' : 'tow-anim-clap-right'}>
                <path
                  d="M 4 -12 L 11 -7 L 17 -13"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M 9 -8 L 17 -14"
                  stroke={profile.skinFill}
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
                {/* Warm golden applause sparks */}
                <path
                  d="M 15 -22 L 16 -25 M 21 -20 L 24 -22"
                  stroke="#FDE047"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </g>
            ) : (
              /* Gripping rope tightly at (21, 0) — exact centerline of rope! */
              <g>
                {/* Crisp white SD short sleeve */}
                <path
                  d="M 3 -13 L 11 -6"
                  stroke="#FFFFFF"
                  strokeWidth="8.6"
                  strokeLinecap="round"
                />
                {/* Forearm reaching onto rope */}
                <path
                  d="M 9 -8 L 21 0"
                  stroke={profile.skinFill}
                  strokeWidth="6.4"
                  strokeLinecap="round"
                />
                {/* Clenched Fist Wrapping Rope */}
                <circle
                  cx="21.5"
                  cy="0"
                  r="4.8"
                  fill={profile.skinFill}
                  stroke={profile.skinStroke}
                  strokeWidth="1.3"
                />
                {/* Subtle finger knuckle line over rope */}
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
    </g>
  );
};
