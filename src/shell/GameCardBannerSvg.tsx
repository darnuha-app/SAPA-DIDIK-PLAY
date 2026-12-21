import React from 'react';
import type {GamePluginDefinition} from '../core/registry/types';

interface GameCardBannerSvgProps {
  pluginId: string;
  category: GamePluginDefinition['category'];
  fallbackEmoji?: string;
}

/**
 * Pure offline 16:9 SVG illustration banners for Home catalog cards.
 * Used as the clean default visual before Root Admin uploads custom URL/SVG icons.
 */
export const GameCardBannerSvg: React.FC<GameCardBannerSvgProps> = ({
  pluginId,
  category,
  fallbackEmoji = '🎮',
}) => {
  if (pluginId === 'tug_of_war') {
    return (
      <svg
        viewBox="0 0 360 180"
        className="h-full w-full"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="tug-left-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EFF6FF" />
            <stop offset="100%" stopColor="#DCE8FE" />
          </linearGradient>
          <linearGradient id="tug-right-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7ED" />
            <stop offset="100%" stopColor="#FDE7D4" />
          </linearGradient>
        </defs>

        {/* Split classroom arena backdrop */}
        <rect x="0" y="0" width="180" height="180" fill="url(#tug-left-bg)" />
        <rect x="180" y="0" width="180" height="180" fill="url(#tug-right-bg)" />

        {/* Subtle floor ellipse */}
        <ellipse cx="180" cy="145" rx="148" ry="16" fill="#0F172A" opacity="0.06" />

        {/* Center boundary dashed line & flag */}
        <line
          x1="180"
          y1="26"
          x2="180"
          y2="148"
          stroke="#94A3B8"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        <rect x="174" y="102" width="12" height="18" rx="3" fill="#EF4444" />

        {/* Taut rope across center */}
        <line
          x1="46"
          y1="108"
          x2="314"
          y2="108"
          stroke="#92400E"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <line
          x1="46"
          y1="107"
          x2="314"
          y2="107"
          stroke="#D97706"
          strokeWidth="2.5"
          strokeDasharray="8 6"
          strokeLinecap="round"
        />

        {/* Left Team (3 students in blue) */}
        {[
          {cx: 58, hair: '#3B2F2F', shirt: '#1D4ED8'},
          {cx: 96, hair: '#1E293B', shirt: '#2563EB'},
          {cx: 136, hair: '#451A03', shirt: '#1D4ED8'},
        ].map((kid, idx) => (
          <g key={`left-kid-${idx}`} transform={`translate(${kid.cx}, 58)`}>
            {/* Legs */}
            <line x1="-5" y1="54" x2="-12" y2="76" stroke="#1E3A8A" strokeWidth="6" strokeLinecap="round" />
            <line x1="6" y1="54" x2="11" y2="76" stroke="#1E3A8A" strokeWidth="6" strokeLinecap="round" />
            {/* Torso */}
            <rect x="-11" y="24" width="22" height="32" rx="8" fill={kid.shirt} />
            {/* Collar */}
            <rect x="-5" y="24" width="10" height="5" rx="2" fill="#FFFFFF" />
            {/* Arms reaching rope */}
            <line x1="6" y1="32" x2="18" y2="48" stroke="#FBBF8B" strokeWidth="5.5" strokeLinecap="round" />
            {/* Head */}
            <circle cx="0" cy="11" r="13" fill="#FCD5B5" />
            <path d="M-13 9 C-13 -4, 13 -4, 13 9 C9 3, -9 3, -13 9 Z" fill={kid.hair} />
            {/* Eyes */}
            <circle cx="4" cy="11" r="1.5" fill="#1E293B" />
            <circle cx="9" cy="11" r="1.5" fill="#1E293B" />
          </g>
        ))}

        {/* Right Team (3 students in coral/orange) */}
        {[
          {cx: 224, hair: '#451A03', shirt: '#EA580C'},
          {cx: 264, hair: '#1E293B', shirt: '#F97316'},
          {cx: 302, hair: '#78350F', shirt: '#EA580C'},
        ].map((kid, idx) => (
          <g key={`right-kid-${idx}`} transform={`translate(${kid.cx}, 58)`}>
            {/* Legs */}
            <line x1="-6" y1="54" x2="-11" y2="76" stroke="#9A3412" strokeWidth="6" strokeLinecap="round" />
            <line x1="5" y1="54" x2="12" y2="76" stroke="#9A3412" strokeWidth="6" strokeLinecap="round" />
            {/* Torso */}
            <rect x="-11" y="24" width="22" height="32" rx="8" fill={kid.shirt} />
            <rect x="-5" y="24" width="10" height="5" rx="2" fill="#FFFFFF" />
            {/* Arms reaching rope */}
            <line x1="-6" y1="32" x2="-18" y2="48" stroke="#FBBF8B" strokeWidth="5.5" strokeLinecap="round" />
            {/* Head */}
            <circle cx="0" cy="11" r="13" fill="#FCD5B5" />
            <path d="M-13 9 C-13 -4, 13 -4, 13 9 C9 3, -9 3, -13 9 Z" fill={kid.hair} />
            {/* Eyes */}
            <circle cx="-9" cy="11" r="1.5" fill="#1E293B" />
            <circle cx="-4" cy="11" r="1.5" fill="#1E293B" />
          </g>
        ))}

        {/* Small team indicator caps */}
        <rect x="18" y="16" width="54" height="18" rx="6" fill="#1D4ED8" opacity="0.14" />
        <text x="45" y="28" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#1D4ED8" fontFamily="sans-serif">
          TIM A
        </text>
        <rect x="288" y="16" width="54" height="18" rx="6" fill="#EA580C" opacity="0.14" />
        <text x="315" y="28" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#C2410C" fontFamily="sans-serif">
          TIM B
        </text>
      </svg>
    );
  }

  if (pluginId === 'match_and_connect') {
    return (
      <svg
        viewBox="0 0 360 180"
        className="h-full w-full"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mc-board-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#134E7A" />
            <stop offset="55%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#4338CA" />
          </linearGradient>
        </defs>

        {/* Crisp royal-indigo classroom board */}
        <rect x="0" y="0" width="360" height="180" fill="url(#mc-board-bg)" />

        {/* Subtle geometric dots */}
        <circle cx="38" cy="30" r="3" fill="#FDE68A" opacity="0.45" />
        <circle cx="322" cy="146" r="3.5" fill="#7DD3FC" opacity="0.45" />
        <circle cx="180" cy="24" r="2.5" fill="#FFFFFF" opacity="0.35" />

        {/* Curved Bezier Connection Paths */}
        <path
          d="M142 54 C180 54, 180 124, 218 124"
          fill="none"
          stroke="#FBBF24"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M142 124 C180 124, 180 54, 218 54"
          fill="none"
          stroke="#34D399"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Side floating accent cards */}
        <g transform="translate(26, 56) rotate(-8)">
          <rect x="0" y="0" width="44" height="58" rx="10" fill="#38BDF8" opacity="0.92" />
          <circle cx="22" cy="28" r="11" fill="#FFFFFF" opacity="0.9" />
          <polygon points="15,36 20,39 14,43" fill="#FFFFFF" opacity="0.9" />
        </g>

        <g transform="translate(292, 52) rotate(8)">
          <rect x="0" y="0" width="44" height="58" rx="10" fill="#A78BFA" opacity="0.92" />
          <path
            d="M18 37 V19 L30 16 V34"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="38" r="4" fill="#FFFFFF" />
          <circle cx="27" cy="35" r="4" fill="#FFFFFF" />
        </g>

        {/* Left Column Cards */}
        <g transform="translate(88, 28)">
          <rect x="0" y="0" width="52" height="52" rx="11" fill="#FBBF24" />
          <rect x="13" y="13" width="20" height="24" rx="4" fill="#FFFBEB" />
          <rect x="18" y="17" width="18" height="22" rx="4" fill="#F59E0B" stroke="#FFFBEB" strokeWidth="2" />
        </g>

        <g transform="translate(88, 98)">
          <rect x="0" y="0" width="52" height="52" rx="11" fill="#F87171" />
          <rect x="14" y="14" width="24" height="24" rx="5" fill="#FEF2F2" opacity="0.9" />
          <circle cx="26" cy="26" r="5" fill="#EF4444" />
        </g>

        {/* Right Column Cards */}
        <g transform="translate(220, 28)">
          <rect x="0" y="0" width="52" height="52" rx="11" fill="#38BDF8" />
          <path
            d="M16 27 L23 34 L37 19"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        <g transform="translate(220, 98)">
          <rect x="0" y="0" width="52" height="52" rx="11" fill="#34D399" />
          <path
            d="M16 27 L23 34 L37 19"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Anchor Dots */}
        <circle cx="142" cy="54" r="5.5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
        <circle cx="142" cy="124" r="5.5" fill="#D1FAE5" stroke="#10B981" strokeWidth="2.5" />
        <circle cx="218" cy="54" r="5.5" fill="#D1FAE5" stroke="#10B981" strokeWidth="2.5" />
        <circle cx="218" cy="124" r="5.5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
      </svg>
    );
  }

  if (pluginId === 'millionaire_quiz') {
    return (
      <svg
        viewBox="0 0 360 180"
        className="h-full w-full"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mq-card-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#091224" />
            <stop offset="60%" stopColor="#162C54" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
          <linearGradient id="mq-card-peak" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#1E3A66" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="360" height="180" fill="url(#mq-card-sky)" />

        {/* Dusk stars */}
        <circle cx="42" cy="28" r="2" fill="#FDE68A" opacity="0.9" />
        <circle cx="88" cy="44" r="1.5" fill="#E2E8F0" opacity="0.7" />
        <circle cx="136" cy="22" r="1.8" fill="#BAE6FD" opacity="0.8" />
        <circle cx="222" cy="30" r="2" fill="#FDE68A" opacity="0.85" />
        <circle cx="318" cy="24" r="1.6" fill="#E2E8F0" opacity="0.75" />

        {/* Distant mountain range */}
        <polygon points="0,180 76,82 152,180" fill="#10203E" />
        <polygon points="212,180 296,74 360,180" fill="#10203E" />

        {/* Center Summit Peak */}
        <polygon points="44,180 162,42 280,180" fill="url(#mq-card-peak)" />
        {/* Snow Cap */}
        <polygon
          points="162,42 132,76 150,70 162,82 174,70 192,76"
          fill="#F8FAFC"
          opacity="0.95"
        />

        {/* Ascending Trail with Safe Haven Stars */}
        <path
          d="M84 156 L112 126 L138 98 L162 46"
          fill="none"
          stroke="#FBBF24"
          strokeWidth="3.5"
          strokeDasharray="6 5"
          strokeLinecap="round"
        />
        <circle cx="84" cy="156" r="5" fill="#34D399" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="112" cy="126" r="6" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="138" cy="98" r="5" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2" />

        {/* Golden Summit Flag */}
        <line x1="162" y1="42" x2="162" y2="18" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
        <polygon points="162,18 186,26 162,34" fill="#F59E0B" />

        {/* Right Compact MDPL Rung Card */}
        <g transform="translate(248, 36)">
          <rect x="0" y="0" width="90" height="114" rx="12" fill="#0B152A" stroke="#3B5B8C" strokeWidth="2" />
          <rect x="8" y="10" width="74" height="18" rx="5" fill="#F59E0B" />
          <text x="45" y="22.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0B1324" fontFamily="sans-serif">
            3.676 MDPL
          </text>
          <rect x="8" y="34" width="74" height="16" rx="5" fill="#15284A" />
          <text x="45" y="45" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FDE68A" fontFamily="sans-serif">
            ★ 1.850 MDPL
          </text>
          <rect x="8" y="56" width="74" height="16" rx="5" fill="#132342" />
          <text x="45" y="67" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#CBD5E1" fontFamily="sans-serif">
            1.200 MDPL
          </text>
          <rect x="8" y="78" width="74" height="16" rx="5" fill="#0A2922" stroke="#10B981" strokeWidth="1.2" />
          <text x="45" y="89" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#A7F3D0" fontFamily="sans-serif">
            ★ 900 MDPL
          </text>
        </g>
      </svg>
    );
  }

  if (pluginId === 'ergonomic-storage-sandbox') {
    return (
      <svg
        viewBox="0 0 360 180"
        className="h-full w-full"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sand-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="360" height="180" fill="url(#sand-bg)" />

        {/* Subtle educational equation watermark */}
        <text x="26" y="136" fontSize="14" fontWeight="700" fill="#94A3B8" opacity="0.28" fontFamily="serif">
          a + b
        </text>

        {/* Classroom Tablet Frame */}
        <rect x="78" y="20" width="204" height="140" rx="18" fill="#1E293B" />
        <rect x="86" y="28" width="188" height="124" rx="12" fill="#F8FAFC" />

        {/* 4 Puzzle Tiles on Left Inside Tablet */}
        <rect x="102" y="42" width="44" height="44" rx="7" fill="#3B82F6" />
        <rect x="150" y="42" width="44" height="44" rx="7" fill="#FBBF24" />
        <rect x="102" y="90" width="44" height="44" rx="7" fill="#22C55E" />
        <rect x="150" y="90" width="44" height="44" rx="7" fill="#EF4444" />
        {/* Puzzle interlock notches */}
        <circle cx="148" cy="64" r="7" fill="#3B82F6" />
        <circle cx="124" cy="88" r="7" fill="#22C55E" />
        <circle cx="172" cy="88" r="7" fill="#FBBF24" />
        <circle cx="148" cy="112" r="7" fill="#EF4444" />

        {/* Right Touch Controls Inside Tablet */}
        <rect x="206" y="42" width="24" height="22" rx="6" fill="#2563EB" />
        <polygon points="213,50 218,50 223,46 223,60 218,56 213,56" fill="#FFFFFF" />
        <rect x="234" y="42" width="24" height="22" rx="6" fill="#3B82F6" />
        <text x="246" y="57" textAnchor="middle" fontSize="14" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
          +
        </text>

        <rect x="206" y="72" width="52" height="28" rx="7" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
        <text x="232" y="91" textAnchor="middle" fontSize="13" fontWeight="800" fill="#92400E" fontFamily="sans-serif">
          x + 3
        </text>

        <rect x="206" y="108" width="24" height="24" rx="6" fill="#EF4444" />
        <text x="218" y="125" textAnchor="middle" fontSize="16" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
          -
        </text>
        <rect x="234" y="108" width="24" height="24" rx="6" fill="#10B981" />
        <text x="246" y="125" textAnchor="middle" fontSize="16" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
          +
        </text>
      </svg>
    );
  }

  // Cohesive geometric fallback banner for future plugins (#4 - #20+)
  const paletteByCategory: Record<
    GamePluginDefinition['category'],
    {from: string; to: string; cardBg: string; accent: string}
  > = {
    kolaborasi: {
      from: '#EFF6FF',
      to: '#DBEAFE',
      cardBg: '#FFFFFF',
      accent: '#1D4ED8',
    },
    kuis: {
      from: '#FFF7ED',
      to: '#FFEDD5',
      cardBg: '#FFFFFF',
      accent: '#EA580C',
    },
    eksplorasi: {
      from: '#ECFAF8',
      to: '#CCFBF1',
      cardBg: '#FFFFFF',
      accent: '#0F766E',
    },
    diagnostik: {
      from: '#FEFCE8',
      to: '#FEF3C7',
      cardBg: '#FFFFFF',
      accent: '#B45309',
    },
  };
  const palette = paletteByCategory[category] ?? paletteByCategory.kuis;

  return (
    <svg
      viewBox="0 0 360 180"
      className="h-full w-full"
      role="img"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gen-bg-${pluginId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.from} />
          <stop offset="100%" stopColor={palette.to} />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="360" height="180" fill={`url(#gen-bg-${pluginId})`} />
      <circle cx="72" cy="44" r="24" fill={palette.accent} opacity="0.1" />
      <circle cx="294" cy="136" r="32" fill={palette.accent} opacity="0.1" />
      <rect
        x="114"
        y="34"
        width="132"
        height="112"
        rx="20"
        fill={palette.cardBg}
        stroke={palette.accent}
        strokeOpacity="0.22"
        strokeWidth="2"
      />
      <text
        x="180"
        y="106"
        textAnchor="middle"
        fontSize="52"
        fontFamily="sans-serif"
      >
        {fallbackEmoji}
      </text>
    </svg>
  );
};
