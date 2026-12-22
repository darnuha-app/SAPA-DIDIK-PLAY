import React, {useEffect, useId, useRef, useState} from 'react';
import {gameMotion} from '../core/games/motionPreference';
import type {GamePluginDefinition} from '../core/registry/types';

export interface AnimatedGameSceneThumbnailProps {
  gameId: string;
  category?: GamePluginDefinition['category'];
  fallbackEmoji?: string;
  /** Optional force-disable animation (e.g. static thumbnail preview) */
  forceStatic?: boolean;
  className?: string;
}

/**
 * 21 Distinct 60fps Animated Mini-Action Scene Thumbnails (100% Local Inline SVG + CSS Transform/Opacity).
 * - Zero external images, zero SVG filters, zero JS per-frame animation loops.
 * - Subscribes to `gameMotion` ("Kurangi Animasi") and honors `prefers-reduced-motion`.
 * - Uses `IntersectionObserver` to auto-pause off-screen cards on low-spec Android IFPs.
 * - Note: All static `transform="translate(...)"` wrappers sit on outer `<g>` nodes,
 *   while `.sdp-scene-anim` sits strictly on inner `<g>` nodes so CSS keyframes never overwrite SVG coordinates.
 */
export const AnimatedGameSceneThumbnail: React.FC<
  AnimatedGameSceneThumbnailProps
> = ({
  gameId,
  category = 'kuis',
  fallbackEmoji = '🎮',
  forceStatic = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );
  const [isInView, setIsInView] = useState<boolean>(true);

  useEffect(() => {
    setReducedMotion(gameMotion.isReduced());
    return gameMotion.subscribe(setReducedMotion);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsInView(entry.isIntersecting);
        }
      },
      {rootMargin: '80px 0px'},
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isStatic = forceStatic || reducedMotion;

  return (
    <div
      ref={containerRef}
      data-testid={`scene-thumb-${gameId}`}
      data-scene-visible={isInView ? 'true' : 'false'}
      data-scene-reduced={isStatic ? 'true' : 'false'}
      className={`sdp-scene-stage h-full w-full overflow-hidden select-none ${
        isStatic ? 'sdp-scene-reduced' : ''
      } ${className}`}
    >
      {renderGameSceneSvg(gameId, uid, category, fallbackEmoji)}
    </div>
  );
};

function renderGameSceneSvg(
  gameId: string,
  uid: string,
  category: GamePluginDefinition['category'],
  fallbackEmoji: string,
): React.ReactNode {
  switch (gameId) {
    // 1. Game 01: Tarik Tambang Edukasi
    case 'tug_of_war':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`tow-l-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EFF6FF" />
              <stop offset="100%" stopColor="#DBEAFE" />
            </linearGradient>
            <linearGradient id={`tow-r-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF7ED" />
              <stop offset="100%" stopColor="#FFEDD5" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="180" height="202" fill={`url(#tow-l-${uid})`} />
          <rect x="180" y="0" width="180" height="202" fill={`url(#tow-r-${uid})`} />
          <rect x="0" y="152" width="360" height="50" fill="#D1FAE5" opacity="0.65" />
          <ellipse cx="180" cy="156" rx="146" ry="13" fill="#0F172A" opacity="0.07" />
          <line
            x1="180"
            y1="24"
            x2="180"
            y2="162"
            stroke="#94A3B8"
            strokeWidth="2.5"
            strokeDasharray="6 5"
          />

          {/* Animated Rope & Center Ribbon */}
          <g className="sdp-scene-anim sdp-anim-tug-rope">
            <line
              x1="44"
              y1="118"
              x2="316"
              y2="118"
              stroke="#92400E"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <line
              x1="44"
              y1="117"
              x2="316"
              y2="117"
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeDasharray="8 6"
              strokeLinecap="round"
            />
            <rect x="174" y="110" width="12" height="20" rx="3" fill="#EF4444" />
          </g>

          {/* Left Blue Team */}
          <g className="sdp-scene-anim sdp-anim-tug-left">
            {[
              {cx: 58, hair: '#3B2F2F', shirt: '#1D4ED8'},
              {cx: 96, hair: '#1E293B', shirt: '#2563EB'},
              {cx: 134, hair: '#451A03', shirt: '#1D4ED8'},
            ].map((kid, i) => (
              <g key={`tl-${i}`} transform={`translate(${kid.cx}, 64)`}>
                <line x1="-5" y1="54" x2="-12" y2="78" stroke="#1E3A8A" strokeWidth="6" strokeLinecap="round" />
                <line x1="6" y1="54" x2="11" y2="78" stroke="#1E3A8A" strokeWidth="6" strokeLinecap="round" />
                <rect x="-11" y="24" width="22" height="32" rx="8" fill={kid.shirt} />
                <rect x="-5" y="24" width="10" height="5" rx="2" fill="#FFFFFF" />
                <line x1="6" y1="32" x2="19" y2="50" stroke="#FBBF8B" strokeWidth="5.5" strokeLinecap="round" />
                <circle cx="0" cy="11" r="13" fill="#FCD5B5" />
                <path d="M-13 9 C-13 -4, 13 -4, 13 9 C9 3, -9 3, -13 9 Z" fill={kid.hair} />
                <circle cx="5" cy="11" r="1.5" fill="#1E293B" />
              </g>
            ))}
          </g>

          {/* Right Coral Team */}
          <g className="sdp-scene-anim sdp-anim-tug-right">
            {[
              {cx: 226, hair: '#451A03', shirt: '#EA580C'},
              {cx: 264, hair: '#1E293B', shirt: '#F97316'},
              {cx: 302, hair: '#78350F', shirt: '#EA580C'},
            ].map((kid, i) => (
              <g key={`tr-${i}`} transform={`translate(${kid.cx}, 64)`}>
                <line x1="-6" y1="54" x2="-11" y2="78" stroke="#9A3412" strokeWidth="6" strokeLinecap="round" />
                <line x1="5" y1="54" x2="12" y2="78" stroke="#9A3412" strokeWidth="6" strokeLinecap="round" />
                <rect x="-11" y="24" width="22" height="32" rx="8" fill={kid.shirt} />
                <rect x="-5" y="24" width="10" height="5" rx="2" fill="#FFFFFF" />
                <line x1="-6" y1="32" x2="-19" y2="50" stroke="#FBBF8B" strokeWidth="5.5" strokeLinecap="round" />
                <circle cx="0" cy="11" r="13" fill="#FCD5B5" />
                <path d="M-13 9 C-13 -4, 13 -4, 13 9 C9 3, -9 3, -13 9 Z" fill={kid.hair} />
                <circle cx="-5" cy="11" r="1.5" fill="#1E293B" />
              </g>
            ))}
          </g>

          <rect x="18" y="16" width="56" height="20" rx="6" fill="#1D4ED8" opacity="0.15" />
          <text x="46" y="29" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1D4ED8" fontFamily="sans-serif">
            TIM A
          </text>
          <rect x="286" y="16" width="56" height="20" rx="6" fill="#EA580C" opacity="0.15" />
          <text x="314" y="29" textAnchor="middle" fontSize="10" fontWeight="800" fill="#C2410C" fontFamily="sans-serif">
            TIM B
          </text>
        </svg>
      );

    // 2. Game 02: Tarik Garis: Match & Connect
    case 'match_and_connect':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`mc-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#134E7A" />
              <stop offset="55%" stopColor="#1E3A8A" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="202" fill={`url(#mc-bg-${uid})`} />
          <circle cx="38" cy="30" r="3.5" fill="#FDE68A" opacity="0.55" />
          <circle cx="322" cy="166" r="4" fill="#7DD3FC" opacity="0.5" />

          <path
            d="M142 64 C180 64, 180 138, 218 138"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="4.5"
            strokeLinecap="round"
            className="sdp-scene-anim sdp-anim-pulse"
          />
          <path
            d="M142 138 C180 138, 180 64, 218 64"
            fill="none"
            stroke="#34D399"
            strokeWidth="4.5"
            strokeLinecap="round"
            style={{animationDelay: '700ms'}}
            className="sdp-scene-anim sdp-anim-pulse"
          />

          <g transform="translate(26, 68) rotate(-8)">
            <rect x="0" y="0" width="44" height="58" rx="10" fill="#38BDF8" opacity="0.92" />
            <circle cx="22" cy="28" r="11" fill="#FFFFFF" opacity="0.9" />
          </g>
          <g transform="translate(292, 64) rotate(8)">
            <rect x="0" y="0" width="44" height="58" rx="10" fill="#A78BFA" opacity="0.92" />
            <rect x="13" y="18" width="18" height="22" rx="4" fill="#FFFFFF" opacity="0.9" />
          </g>

          <g transform="translate(86, 38)">
            <rect x="0" y="0" width="54" height="52" rx="11" fill="#FBBF24" />
            <rect x="14" y="14" width="26" height="24" rx="5" fill="#FFFBEB" />
          </g>
          <g transform="translate(86, 112)">
            <rect x="0" y="0" width="54" height="52" rx="11" fill="#F87171" />
            <circle cx="27" cy="26" r="11" fill="#FEF2F2" />
          </g>

          <g transform="translate(220, 38)">
            <rect x="0" y="0" width="54" height="52" rx="11" fill="#38BDF8" />
            <path
              d="M17 27 L24 34 L38 19"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="sdp-scene-anim sdp-anim-pop-check"
            />
          </g>
          <g transform="translate(220, 112)">
            <rect x="0" y="0" width="54" height="52" rx="11" fill="#34D399" />
            <path
              d="M17 27 L24 34 L38 19"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{animationDelay: '900ms'}}
              className="sdp-scene-anim sdp-anim-pop-check"
            />
          </g>

          <circle cx="142" cy="64" r="5.5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
          <circle cx="142" cy="138" r="5.5" fill="#D1FAE5" stroke="#10B981" strokeWidth="2.5" />
          <circle cx="218" cy="64" r="5.5" fill="#D1FAE5" stroke="#10B981" strokeWidth="2.5" />
          <circle cx="218" cy="138" r="5.5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
        </svg>
      );

    // 3. Game 03: Puncak Juara Ilmu
    case 'millionaire_quiz':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`mq-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#091224" />
              <stop offset="60%" stopColor="#162C54" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
            <linearGradient id={`mq-pk-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#1E3A66" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="202" fill={`url(#mq-sky-${uid})`} />
          {[
            {cx: 42, cy: 30, delay: '0ms'},
            {cx: 96, cy: 48, delay: '500ms'},
            {cx: 214, cy: 32, delay: '900ms'},
            {cx: 316, cy: 24, delay: '300ms'},
          ].map((s, i) => (
            <circle
              key={`mqs-${i}`}
              cx={s.cx}
              cy={s.cy}
              r="2.4"
              fill="#FDE68A"
              style={{animationDelay: s.delay}}
              className="sdp-scene-anim sdp-anim-twinkle"
            />
          ))}
          <polygon points="0,202 76,94 152,202" fill="#10203E" />
          <polygon points="212,202 296,86 360,202" fill="#10203E" />
          <polygon points="44,202 162,48 280,202" fill={`url(#mq-pk-${uid})`} />
          <polygon points="162,48 132,84 150,78 162,90 174,78 192,84" fill="#F8FAFC" opacity="0.95" />
          <path
            d="M84 174 L112 142 L138 112 L162 52"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          <circle cx="84" cy="174" r="5" fill="#34D399" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="112" cy="142" r="5.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
          <g className="sdp-scene-anim sdp-anim-bob">
            <circle cx="138" cy="108" r="7" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2" />
          </g>
          <g className="sdp-scene-anim sdp-anim-sway" style={{transformOrigin: '162px 48px'}}>
            <line x1="162" y1="48" x2="162" y2="20" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
            <polygon points="162,20 188,28 162,36" fill="#F59E0B" />
          </g>
          <g transform="translate(248, 42)">
            <rect x="0" y="0" width="92" height="120" rx="12" fill="#0B152A" stroke="#3B5B8C" strokeWidth="2" />
            <rect x="8" y="10" width="76" height="19" rx="5" fill="#F59E0B" className="sdp-scene-anim sdp-anim-pulse" />
            <text x="46" y="23" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0B1324" fontFamily="sans-serif">
              3.676 MDPL
            </text>
            <rect x="8" y="36" width="76" height="17" rx="5" fill="#15284A" />
            <text x="46" y="48" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FDE68A" fontFamily="sans-serif">
              ★ 1.850 MDPL
            </text>
            <rect x="8" y="60" width="76" height="17" rx="5" fill="#132342" />
            <text x="46" y="72" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#CBD5E1" fontFamily="sans-serif">
              1.200 MDPL
            </text>
            <rect x="8" y="84" width="76" height="17" rx="5" fill="#0A2922" stroke="#10B981" strokeWidth="1.2" />
            <text x="46" y="96" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#A7F3D0" fontFamily="sans-serif">
              ★ 900 MDPL
            </text>
          </g>
        </svg>
      );

    // 4. Game 04: Pilah Cepat!
    case 'sort_and_classify':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`sac-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ECFAF8" />
              <stop offset="100%" stopColor="#D1FAE5" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="202" fill={`url(#sac-bg-${uid})`} />
          <rect x="24" y="34" width="312" height="14" rx="7" fill="#0F766E" opacity="0.2" />
          <circle cx="50" cy="41" r="3" fill="#0F766E" opacity="0.45" />
          <circle cx="180" cy="41" r="3" fill="#0F766E" opacity="0.45" />
          <circle cx="310" cy="41" r="3" fill="#0F766E" opacity="0.45" />

          {/* Dropping card into center emerald basket */}
          <g className="sdp-scene-anim sdp-anim-drop-basket">
            <rect x="136" y="34" width="88" height="44" rx="10" fill="#FFFFFF" stroke="#1B4FD8" strokeWidth="2.5" />
            <rect x="150" y="47" width="60" height="7" rx="3.5" fill="#1B4FD8" />
            <rect x="160" y="60" width="40" height="6" rx="3" fill="#93C5FD" />
          </g>

          {/* Left Category Basket */}
          <g transform="translate(32, 118)">
            <rect x="0" y="0" width="90" height="58" rx="12" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
            <rect x="18" y="10" width="54" height="12" rx="6" fill="#F59E0B" />
            <text x="45" y="42" textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400E" fontFamily="sans-serif">
              HEWAN
            </text>
          </g>

          {/* Center Swaying Active Basket (outer translate + inner animated sway) */}
          <g transform="translate(135, 112)">
            <g className="sdp-scene-anim sdp-anim-sway">
              <rect x="0" y="0" width="90" height="64" rx="14" fill="#0F766E" />
              <rect x="18" y="12" width="54" height="12" rx="6" fill="#5EEAD4" />
              <text x="45" y="45" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
                TUMBUHAN
              </text>
            </g>
          </g>

          {/* Right Category Basket */}
          <g transform="translate(238, 118)">
            <rect x="0" y="0" width="90" height="58" rx="12" fill="#EEF3FF" stroke="#1B4FD8" strokeWidth="2.5" />
            <rect x="18" y="10" width="54" height="12" rx="6" fill="#1B4FD8" />
            <text x="45" y="42" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1E3A8A" fontFamily="sans-serif">
              BENDA
            </text>
          </g>

          <g className="sdp-scene-anim sdp-anim-bubble">
            <rect x="206" y="92" width="38" height="20" rx="10" fill="#10B981" />
            <text x="225" y="105.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
              +10
            </text>
          </g>
        </svg>
      );

    // 5. Game 05: Kotak Misteri!
    case 'mystery_reveal':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`mr-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="202" fill={`url(#mr-bg-${uid})`} />

          <circle cx="180" cy="101" r="56" fill="#FBBF24" opacity="0.22" className="sdp-scene-anim sdp-anim-pulse" />
          <polygon
            points="180,54 191,82 222,84 198,103 206,133 180,116 154,133 162,103 138,84 169,82"
            fill="#FBBF24"
            className="sdp-scene-anim sdp-anim-bob"
          />

          <rect x="34" y="34" width="60" height="58" rx="12" fill="#312E81" stroke="#818CF8" strokeWidth="2" />
          <text x="64" y="71" textAnchor="middle" fontSize="22" fontWeight="800" fill="#E0E7FF" fontFamily="sans-serif">1</text>

          <rect x="266" y="34" width="60" height="58" rx="12" fill="#312E81" stroke="#818CF8" strokeWidth="2" />
          <text x="296" y="71" textAnchor="middle" fontSize="22" fontWeight="800" fill="#E0E7FF" fontFamily="sans-serif">2</text>

          <rect x="34" y="110" width="60" height="58" rx="12" fill="#312E81" stroke="#818CF8" strokeWidth="2" />
          <text x="64" y="147" textAnchor="middle" fontSize="22" fontWeight="800" fill="#E0E7FF" fontFamily="sans-serif">3</text>

          <rect x="266" y="110" width="60" height="58" rx="12" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="2" />
          <text x="296" y="147" textAnchor="middle" fontSize="20" fontWeight="800" fill="#1E1B4B" fontFamily="sans-serif">★</text>

          <g className="sdp-scene-anim sdp-anim-curtain-left">
            <rect x="122" y="34" width="58" height="134" rx="12" fill="#E11D48" stroke="#FDA4AF" strokeWidth="2" />
            <text x="151" y="109" textAnchor="middle" fontSize="24" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">?</text>
          </g>
          <g className="sdp-scene-anim sdp-anim-curtain-right">
            <rect x="180" y="34" width="58" height="134" rx="12" fill="#BE123C" stroke="#FDA4AF" strokeWidth="2" />
            <text x="209" y="109" textAnchor="middle" fontSize="24" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">!</text>
          </g>
        </svg>
      );

    // 6. Game 07: Misi Puncak TKA!
    case 'tka_quest_climb':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`tka-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EFF6FF" />
              <stop offset="100%" stopColor="#E0E7FF" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="202" fill={`url(#tka-bg-${uid})`} />

          <rect x="26" y="26" width="152" height="150" rx="14" fill="#FFFFFF" stroke="#C7D7FE" strokeWidth="2" />
          <rect x="40" y="40" width="66" height="12" rx="6" fill="#1B4FD8" />
          <rect x="40" y="64" width="118" height="8" rx="4" fill="#CBD5E1" />
          <rect x="40" y="79" width="96" height="8" rx="4" fill="#CBD5E1" />
          <rect x="40" y="100" width="18" height="18" rx="5" fill="#1B4FD8" />
          <path d="M44 109 L48 113 L54 105" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="66" y="105" width="76" height="8" rx="4" fill="#94A3B8" />
          <rect x="40" y="128" width="18" height="18" rx="5" fill="#10B981" />
          <path d="M44 137 L48 141 L54 133" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="66" y="133" width="68" height="8" rx="4" fill="#94A3B8" />

          {/* Scratchpad Pencil (outer translate + inner pen anim) */}
          <g transform="translate(132, 114)">
            <g className="sdp-scene-anim sdp-anim-pen">
              <rect x="0" y="0" width="12" height="34" rx="4" fill="#F59E0B" />
              <polygon points="0,34 12,34 6,44" fill="#1E293B" />
            </g>
          </g>

          <polygon points="196,176 268,54 342,176" fill="#1E3A8A" />
          <polygon points="268,54 246,92 268,84 290,92" fill="#F8FAFC" />
          <path
            d="M214 164 L236 134 L254 104 L268 58"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="3.5"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          <circle cx="214" cy="164" r="5" fill="#34D399" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="236" cy="134" r="5" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="254" cy="104" r="6" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2" className="sdp-scene-anim sdp-anim-pulse" />
          <line x1="268" y1="54" x2="268" y2="28" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <polygon points="268,28 294,36 268,44" fill="#F59E0B" className="sdp-scene-anim sdp-anim-bob" />
        </svg>
      );

    // 7. Tangkap Bintang! (catch_and_tap)
    case 'catch_and_tap':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`cat-bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#312E81" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="202" fill={`url(#cat-bg-${uid})`} />
          <path d="M0 164 Q90 142 180 164 T360 164 L360 202 L0 202 Z" fill="#0F172A" opacity="0.45" />

          <g transform="translate(88, 36)">
            <g className="sdp-scene-anim sdp-anim-fall">
              <polygon points="0,-16 5,-5 17,-4 8,4 11,16 0,10 -11,16 -8,4 -17,-4 -5,-5" fill="#FBBF24" />
            </g>
          </g>
          <g transform="translate(186, 48)">
            <g className="sdp-scene-anim sdp-anim-fall" style={{animationDelay: '900ms'}}>
              <polygon points="0,-18 6,-6 19,-4 9,5 12,18 0,11 -12,18 -9,5 -19,-4 -6,-6" fill="#FDE047" />
            </g>
          </g>
          <g transform="translate(274, 34)">
            <g className="sdp-scene-anim sdp-anim-fall" style={{animationDelay: '1500ms'}}>
              <circle cx="0" cy="0" r="14" fill="#EF4444" />
              <text x="0" y="5" textAnchor="middle" fontSize="14" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">×</text>
            </g>
          </g>

          <circle cx="186" cy="128" r="24" fill="none" stroke="#38BDF8" strokeWidth="3" className="sdp-scene-anim sdp-anim-ripple" />
          <rect x="132" y="156" width="108" height="24" rx="12" fill="#1B4FD8" />
          <text x="186" y="172" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
            TAP BINTANG
          </text>
        </svg>
      );

    // 8. Benteng Penjaga! (kingdom_tower_defense)
    case 'kingdom_tower_defense':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#DCFCE7" />
          <rect x="0" y="126" width="360" height="44" fill="#FDE68A" opacity="0.65" />
          <rect x="262" y="48" width="70" height="122" rx="8" fill="#334155" />
          <rect x="256" y="38" width="18" height="18" rx="3" fill="#475569" />
          <rect x="288" y="38" width="18" height="18" rx="3" fill="#475569" />
          <rect x="320" y="38" width="18" height="18" rx="3" fill="#475569" />
          <rect x="284" y="120" width="26" height="50" rx="13" fill="#1E293B" />
          <polygon points="297,18 318,30 297,42" fill="#1B4FD8" />
          <line x1="297" y1="18" x2="297" y2="48" stroke="#F59E0B" strokeWidth="3" />

          <g transform="translate(244, 134)">
            <g className="sdp-scene-anim sdp-anim-shoot-left">
              <ellipse cx="0" cy="0" rx="13" ry="6" fill="#38BDF8" />
              <circle cx="-5" cy="0" r="4" fill="#FFFFFF" />
            </g>
          </g>

          <g className="sdp-scene-anim sdp-anim-march">
            <rect x="44" y="124" width="34" height="34" rx="9" fill="#EF4444" />
            <circle cx="56" cy="137" r="3" fill="#FFFFFF" />
            <circle cx="67" cy="137" r="3" fill="#FFFFFF" />
            <rect x="102" y="128" width="30" height="30" rx="8" fill="#F97316" />
            <circle cx="112" cy="139" r="2.5" fill="#FFFFFF" />
            <circle cx="122" cy="139" r="2.5" fill="#FFFFFF" />
          </g>
        </svg>
      );

    // 9. Penjelajah Boss! (cosmic_boss_raid)
    case 'cosmic_boss_raid':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#0F172A" />
          <circle cx="52" cy="36" r="2" fill="#FDE68A" className="sdp-scene-anim sdp-anim-twinkle" />
          <circle cx="308" cy="48" r="2.5" fill="#93C5FD" className="sdp-scene-anim sdp-anim-twinkle" />

          <rect x="112" y="20" width="136" height="10" rx="5" fill="#334155" />
          <rect x="112" y="20" width="88" height="10" rx="5" fill="#EF4444" />
          <g transform="translate(180, 74)">
            <g className="sdp-scene-anim sdp-anim-bob">
              <polygon points="0,-32 34,-12 24,26 -24,26 -34,-12" fill="#7C3AED" stroke="#C4B5FD" strokeWidth="2.5" />
              <circle cx="-11" cy="-4" r="5" fill="#FDE047" />
              <circle cx="11" cy="-4" r="5" fill="#FDE047" />
            </g>
          </g>

          <rect x="112" y="128" width="5" height="20" rx="2.5" fill="#38BDF8" className="sdp-scene-anim sdp-anim-shoot-up" />
          <rect x="178" y="124" width="5" height="22" rx="2.5" fill="#34D399" style={{animationDelay: '400ms'}} className="sdp-scene-anim sdp-anim-shoot-up" />
          <rect x="244" y="128" width="5" height="20" rx="2.5" fill="#FBBF24" style={{animationDelay: '800ms'}} className="sdp-scene-anim sdp-anim-shoot-up" />

          {[114, 180, 246].map((cx, i) => (
            <polygon
              key={`ship-${i}`}
              points={`${cx},152 ${cx + 14},178 ${cx},171 ${cx - 14},178`}
              fill={i === 1 ? '#34D399' : '#38BDF8'}
            />
          ))}
        </svg>
      );

    // 10. Tebak Gaya & Kata! (charades_party)
    case 'charades_party':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#ECFDF5" />
          <circle cx="180" cy="100" r="80" fill="#A7F3D0" opacity="0.45" />
          <g className="sdp-scene-anim sdp-anim-bob">
            <rect x="116" y="30" width="128" height="44" rx="12" fill="#1B4FD8" />
            <text x="180" y="58" textAnchor="middle" fontSize="16" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
              GAJAH
            </text>
          </g>
          <circle cx="180" cy="104" r="18" fill="#FCD5B5" />
          <rect x="158" y="124" width="44" height="44" rx="14" fill="#0F766E" />
          <line x1="158" y1="136" x2="126" y2="112" stroke="#0F766E" strokeWidth="9" strokeLinecap="round" className="sdp-scene-anim sdp-anim-sway" />
          <line x1="202" y1="136" x2="234" y2="112" stroke="#0F766E" strokeWidth="9" strokeLinecap="round" className="sdp-scene-anim sdp-anim-sway" />
        </svg>
      );

    // 11. Arena Rebutan! (ifp_finger_clash)
    case 'ifp_finger_clash':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="180" height="101" fill="#DBEAFE" />
          <rect x="180" y="0" width="180" height="101" fill="#FFEDD5" />
          <rect x="0" y="101" width="180" height="101" fill="#D1FAE5" />
          <rect x="180" y="101" width="180" height="101" fill="#FEF3C7" />

          <circle cx="72" cy="50" r="20" fill="none" stroke="#1D4ED8" strokeWidth="4" className="sdp-scene-anim sdp-anim-ripple" />
          <circle cx="288" cy="50" r="20" fill="none" stroke="#EA580C" strokeWidth="4" style={{animationDelay: '450ms'}} className="sdp-scene-anim sdp-anim-ripple" />
          <circle cx="72" cy="152" r="20" fill="none" stroke="#0F766E" strokeWidth="4" style={{animationDelay: '900ms'}} className="sdp-scene-anim sdp-anim-ripple" />
          <circle cx="288" cy="152" r="20" fill="none" stroke="#B45309" strokeWidth="4" style={{animationDelay: '1350ms'}} className="sdp-scene-anim sdp-anim-ripple" />

          <circle cx="180" cy="101" r="28" fill="#151B26" className="sdp-scene-anim sdp-anim-pulse" />
          <text x="180" y="107" textAnchor="middle" fontSize="14" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
            TAP!
          </text>
        </svg>
      );

    // 12. Bom Waktu & Roda! (hot_potato_wheel)
    case 'hot_potato_wheel':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#FFF7ED" />
          <g transform="translate(116, 102)">
            <g className="sdp-scene-anim sdp-anim-spin-slow">
              <circle cx="0" cy="0" r="62" fill="#F59E0B" />
              <path d="M0 0 L62 0 A62 62 0 0 1 0 62 Z" fill="#1B4FD8" />
              <path d="M0 0 L0 62 A62 62 0 0 1 -62 0 Z" fill="#10B981" />
              <path d="M0 0 L-62 0 A62 62 0 0 1 0 -62 Z" fill="#EF4444" />
              <circle cx="0" cy="0" r="14" fill="#FFFFFF" />
            </g>
            <polygon points="0,-72 -9,-54 9,-54" fill="#151B26" />
          </g>

          <g transform="translate(260, 112)">
            <g className="sdp-scene-anim sdp-anim-pulse">
              <circle cx="0" cy="0" r="34" fill="#1E293B" />
              <rect x="-8" y="-44" width="16" height="12" rx="4" fill="#475569" />
              <path d="M4 -44 Q18 -60 28 -52" fill="none" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
              <circle cx="28" cy="-52" r="6" fill="#EF4444" />
              <text x="0" y="6" textAnchor="middle" fontSize="16" fontWeight="800" fill="#FDE047" fontFamily="sans-serif">
                05
              </text>
            </g>
          </g>
        </svg>
      );

    // 13. Ekspres Jembatan! (rail_sequence_express)
    case 'rail_sequence_express':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#E0F2FE" />
          <rect x="0" y="138" width="96" height="64" fill="#0F766E" />
          <rect x="264" y="138" width="96" height="64" fill="#0F766E" />

          <rect x="96" y="138" width="54" height="22" rx="5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
          <text x="123" y="153" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">1</text>
          <rect x="153" y="138" width="54" height="22" rx="5" fill="#1B4FD8" stroke="#FFFFFF" strokeWidth="2" className="sdp-scene-anim sdp-anim-bob" />
          <text x="180" y="153" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">2</text>
          <rect x="210" y="138" width="54" height="22" rx="5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
          <text x="237" y="153" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">3</text>

          <g transform="translate(116, 78)">
            <g className="sdp-scene-anim sdp-anim-train">
              <rect x="0" y="12" width="112" height="38" rx="10" fill="#EF4444" />
              <rect x="74" y="0" width="32" height="24" rx="6" fill="#1E293B" />
              <rect x="16" y="18" width="22" height="14" rx="4" fill="#DBEAFE" />
              <rect x="46" y="18" width="22" height="14" rx="4" fill="#DBEAFE" />
              <circle cx="24" cy="54" r="8" fill="#1E293B" />
              <circle cx="56" cy="54" r="8" fill="#1E293B" />
              <circle cx="92" cy="54" r="8" fill="#1E293B" />
            </g>
          </g>
        </svg>
      );

    // 14. Lab Racik Pintar! (lab_pair_brew)
    case 'lab_pair_brew':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#EEF2FF" />
          <rect x="0" y="154" width="360" height="48" fill="#CBD5E1" />

          <g transform="translate(76, 84) rotate(14)">
            <rect x="-10" y="-24" width="20" height="24" rx="4" fill="#93C5FD" />
            <polygon points="-10,0 10,0 24,42 -24,42" fill="#0EA5E9" />
          </g>
          <g transform="translate(284, 84) rotate(-14)">
            <rect x="-10" y="-24" width="20" height="24" rx="4" fill="#FDE68A" />
            <polygon points="-10,0 10,0 24,42 -24,42" fill="#F59E0B" />
          </g>

          <rect x="142" y="72" width="76" height="86" rx="12" fill="#FFFFFF" stroke="#1B4FD8" strokeWidth="3" />
          <rect x="146" y="114" width="68" height="40" rx="8" fill="#10B981" opacity="0.85" />
          <circle cx="164" cy="94" r="6" fill="#34D399" className="sdp-scene-anim sdp-anim-bubble" />
          <circle cx="182" cy="84" r="8" fill="#38BDF8" style={{animationDelay: '550ms'}} className="sdp-scene-anim sdp-anim-bubble" />
          <circle cx="196" cy="98" r="5" fill="#FBBF24" style={{animationDelay: '1050ms'}} className="sdp-scene-anim sdp-anim-bubble" />
        </svg>
      );

    // 15. Grand Prix Sirkuit! (quiz_kart_grandprix)
    case 'quiz_kart_grandprix':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#DCFCE7" />
          <rect x="0" y="64" width="360" height="96" fill="#334155" />
          <line x1="0" y1="112" x2="360" y2="112" stroke="#F8FAFC" strokeWidth="3" strokeDasharray="16 12" />
          <rect x="292" y="64" width="16" height="96" fill="#FFFFFF" opacity="0.8" />
          <rect x="292" y="64" width="8" height="24" fill="#151B26" />
          <rect x="300" y="88" width="8" height="24" fill="#151B26" />
          <rect x="292" y="112" width="8" height="24" fill="#151B26" />
          <rect x="300" y="136" width="8" height="24" fill="#151B26" />

          <g transform="translate(88, 72)">
            <g className="sdp-scene-anim sdp-anim-kart">
              <rect x="0" y="10" width="64" height="22" rx="8" fill="#EF4444" />
              <circle cx="30" cy="10" r="10" fill="#FBBF24" />
              <circle cx="16" cy="34" r="7" fill="#0F172A" />
              <circle cx="48" cy="34" r="7" fill="#0F172A" />
            </g>
          </g>
          <g transform="translate(128, 118)">
            <g className="sdp-scene-anim sdp-anim-kart" style={{animationDelay: '450ms'}}>
              <rect x="0" y="10" width="64" height="22" rx="8" fill="#2563EB" />
              <circle cx="30" cy="10" r="10" fill="#F8FAFC" />
              <circle cx="16" cy="34" r="7" fill="#0F172A" />
              <circle cx="48" cy="34" r="7" fill="#0F172A" />
            </g>
          </g>
        </svg>
      );

    // 16. Taman Pintar Calistung (calistung_wonderland)
    case 'calistung_wonderland':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#FFFBEB" />
          <path d="M56 156 A124 124 0 0 1 304 156" fill="none" stroke="#F87171" strokeWidth="14" opacity="0.55" />
          <path d="M72 156 A108 108 0 0 1 288 156" fill="none" stroke="#FBBF24" strokeWidth="14" opacity="0.55" />
          <path d="M88 156 A92 92 0 0 1 272 156" fill="none" stroke="#34D399" strokeWidth="14" opacity="0.55" />
          <rect x="0" y="152" width="360" height="50" fill="#86EFAC" />

          {[
            {x: 68, y: 74, bg: '#3B82F6', label: 'A', delay: '0ms'},
            {x: 136, y: 54, bg: '#F59E0B', label: 'B', delay: '400ms'},
            {x: 204, y: 68, bg: '#10B981', label: '1', delay: '800ms'},
            {x: 266, y: 84, bg: '#EC4899', label: '2', delay: '1200ms'},
          ].map((blk, i) => (
            <g key={`cal-${i}`} transform={`translate(${blk.x}, ${blk.y})`}>
              <g
                style={{animationDelay: blk.delay}}
                className="sdp-scene-anim sdp-anim-float"
              >
                <rect x="-22" y="-22" width="44" height="44" rx="11" fill={blk.bg} />
                <text x="0" y="7" textAnchor="middle" fontSize="20" fontWeight="800" fill="#FFFFFF" fontFamily="sans-serif">
                  {blk.label}
                </text>
              </g>
            </g>
          ))}
        </svg>
      );

    // 17. Block Blast Edukasi! (block_blast_quiz)
    case 'block_blast_quiz':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#1E1B4B" />
          <rect x="108" y="22" width="144" height="144" rx="14" fill="#312E81" stroke="#6366F1" strokeWidth="2.5" />
          {[0, 1, 2, 3].map((row) =>
            [0, 1, 2, 3].map((col) => {
              const filled =
                (row === 2 && col < 3) ||
                (row === 1 && col === 1) ||
                (row === 3 && col > 0);
              const fill =
                row === 2
                  ? '#FBBF24'
                  : row === 3
                    ? '#34D399'
                    : filled
                      ? '#38BDF8'
                      : '#1E1B4B';
              return (
                <rect
                  key={`bb-${row}-${col}`}
                  x={120 + col * 31}
                  y={34 + row * 31}
                  width="27"
                  height="27"
                  rx="6"
                  fill={fill}
                  className={
                    row === 2 && filled
                      ? 'sdp-scene-anim sdp-anim-pulse'
                      : undefined
                  }
                />
              );
            }),
          )}
          <rect
            x="213"
            y="96"
            width="27"
            height="27"
            rx="6"
            fill="#F59E0B"
            className="sdp-scene-anim sdp-anim-bob"
          />
        </svg>
      );

    // 18. Monopoli Nusantara! (monopoly_quiz_tour)
    case 'monopoly_quiz_tour':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#FEF7E6" />
          <rect x="44" y="26" width="272" height="150" rx="16" fill="#FFFFFF" stroke="#D97706" strokeWidth="3" />
          <rect x="86" y="64" width="188" height="74" rx="10" fill="#ECFAF8" />
          <text x="180" y="106" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0F766E" fontFamily="sans-serif">
            NUSANTARA
          </text>
          <rect x="52" y="34" width="36" height="24" rx="5" fill="#EF4444" />
          <rect x="96" y="34" width="36" height="24" rx="5" fill="#F59E0B" />
          <rect x="140" y="34" width="36" height="24" rx="5" fill="#10B981" />
          <rect x="184" y="34" width="36" height="24" rx="5" fill="#3B82F6" />
          <rect x="228" y="34" width="36" height="24" rx="5" fill="#8B5CF6" />

          <g transform="translate(274, 126)">
            <g className="sdp-scene-anim sdp-anim-bob">
              <rect x="-18" y="-18" width="36" height="36" rx="8" fill="#1B4FD8" />
              <circle cx="-7" cy="-7" r="3.5" fill="#FFFFFF" />
              <circle cx="7" cy="7" r="3.5" fill="#FFFFFF" />
              <circle cx="0" cy="0" r="3.5" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    // 19. Lubang Penyerap! (hole_absorb_quiz)
    case 'hole_absorb_quiz':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#EEF3FF" />
          <g transform="translate(180, 106)">
            <ellipse cx="0" cy="0" rx="68" ry="38" fill="#C7D7FE" className="sdp-scene-anim sdp-anim-pulse" />
            <ellipse cx="0" cy="0" rx="46" ry="25" fill="#4338CA" />
            <ellipse cx="0" cy="0" rx="28" ry="15" fill="#0F172A" />
          </g>
          <g transform="translate(160, 96)">
            <circle cx="-22" cy="-14" r="14" fill="#10B981" className="sdp-scene-anim sdp-anim-pull-in" />
          </g>
          <g transform="translate(206, 98)">
            <circle cx="24" cy="-16" r="12" fill="#F59E0B" style={{animationDelay: '700ms'}} className="sdp-scene-anim sdp-anim-pull-in" />
          </g>
        </svg>
      );

    // 20. Lompat Awan Puncak! (sky_climb_platformer)
    case 'sky_climb_platformer':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`sky-bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="202" fill={`url(#sky-bg-${uid})`} />

          <rect x="44" y="138" width="84" height="24" rx="12" fill="#FFFFFF" />
          <rect x="148" y="98" width="84" height="24" rx="12" fill="#FFFFFF" />
          <rect x="242" y="54" width="84" height="24" rx="12" fill="#FEF3C7" />

          <g transform="translate(92, 112)">
            <g className="sdp-scene-anim sdp-anim-hop">
              <circle cx="0" cy="0" r="15" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.5" />
              <circle cx="-4" cy="-3" r="2" fill="#151B26" />
              <circle cx="5" cy="-3" r="2" fill="#151B26" />
            </g>
          </g>
          <polygon points="284,22 288,33 300,34 291,41 294,52 284,46 274,52 277,41 268,34 280,33" fill="#FBBF24" />
        </svg>
      );

    // 21. Toko Pizza & Kafe! (pizza_tycoon_quiz)
    case 'pizza_tycoon_quiz':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#FFF7ED" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              key={`awn-${i}`}
              x={i * 60}
              y="0"
              width="60"
              height="30"
              fill={i % 2 === 0 ? '#EF4444' : '#FFFFFF'}
            />
          ))}
          <rect x="0" y="148" width="360" height="54" fill="#FDE68A" />

          <g transform="translate(154, 108)">
            <g className="sdp-scene-anim sdp-anim-spin-slow">
              <circle cx="0" cy="0" r="52" fill="#D97706" />
              <circle cx="0" cy="0" r="43" fill="#FBBF24" />
              <circle cx="-16" cy="-14" r="7" fill="#DC2626" />
              <circle cx="18" cy="-12" r="7" fill="#DC2626" />
              <circle cx="0" cy="18" r="7" fill="#DC2626" />
              <rect x="-18" y="10" width="10" height="6" rx="3" fill="#16A34A" />
              <rect x="10" y="10" width="10" height="6" rx="3" fill="#16A34A" />
            </g>
          </g>

          <g transform="translate(248, 66)">
            <g className="sdp-scene-anim sdp-anim-bob">
              <rect x="0" y="0" width="76" height="64" rx="10" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />
              <rect x="12" y="14" width="52" height="8" rx="4" fill="#EA580C" />
              <rect x="12" y="30" width="40" height="7" rx="3.5" fill="#CBD5E1" />
              <rect x="12" y="44" width="46" height="7" rx="3.5" fill="#10B981" />
            </g>
          </g>
        </svg>
      );

    case 'ergonomic-storage-sandbox':
      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="360" height="202" fill="#FFFBEB" />
          <rect x="78" y="24" width="204" height="154" rx="18" fill="#1E293B" />
          <rect x="86" y="32" width="188" height="138" rx="12" fill="#F8FAFC" />
          <rect x="104" y="48" width="44" height="44" rx="8" fill="#3B82F6" />
          <rect x="154" y="48" width="44" height="44" rx="8" fill="#FBBF24" />
          <rect x="104" y="98" width="44" height="44" rx="8" fill="#22C55E" />
          <rect x="154" y="98" width="44" height="44" rx="8" fill="#EF4444" />
          <rect x="210" y="60" width="50" height="26" rx="7" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
          <text x="235" y="77" textAnchor="middle" fontSize="12" fontWeight="800" fill="#92400E" fontFamily="sans-serif">
            UJI IFP
          </text>
        </svg>
      );

    default: {
      const palette =
        category === 'kolaborasi'
          ? {from: '#EFF6FF', to: '#DBEAFE', accent: '#1D4ED8'}
          : category === 'eksplorasi'
            ? {from: '#ECFAF8', to: '#CCFBF1', accent: '#0F766E'}
            : category === 'diagnostik'
              ? {from: '#FEFCE8', to: '#FEF3C7', accent: '#B45309'}
              : {from: '#FFF7ED', to: '#FFEDD5', accent: '#EA580C'};

      return (
        <svg viewBox="0 0 360 202" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`def-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={palette.from} />
              <stop offset="100%" stopColor={palette.to} />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="202" fill={`url(#def-bg-${uid})`} />
          <rect
            x="114"
            y="45"
            width="132"
            height="112"
            rx="20"
            fill="#FFFFFF"
            stroke={palette.accent}
            strokeOpacity="0.22"
            strokeWidth="2"
          />
          <text x="180" y="116" textAnchor="middle" fontSize="52" fontFamily="sans-serif">
            {fallbackEmoji}
          </text>
        </svg>
      );
    }
  }
}
