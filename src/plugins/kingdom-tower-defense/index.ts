import React, {Suspense} from 'react';
import type {GamePluginDefinition, GameStagePluginProps} from '../../sdk';
import {
  KTD_DEFAULT_MIN_TIER,
  KTD_PLUGIN_ID,
  KTD_PLUGIN_TITLE,
} from './constants';

const LazyKingdomDefenseGame = React.lazy(() =>
  import('./KingdomDefenseGame').then((mod) => ({
    default: mod.KingdomDefenseGame,
  })),
);

const KingdomDefenseLazyStage: React.FC<GameStagePluginProps> = (props) =>
  React.createElement(
    Suspense,
    {
      fallback: React.createElement(
        'div',
        {
          className:
            'fixed inset-0 z-40 flex h-[100dvh] w-[100dvw] items-center justify-center bg-[#0F1B2D] text-white',
        },
        React.createElement(
          'div',
          {
            className:
              'rounded-2xl border border-[#F59E0B]/40 bg-[#132238] px-6 py-4 text-center shadow-2xl',
          },
          React.createElement(
            'div',
            {className: 'text-sm font-extrabold text-[#FCD34D]'},
            'Memuat Benteng Penjaga...',
          ),
          React.createElement(
            'div',
            {className: 'mt-1 text-xs text-slate-300'},
            'Menyiapkan arena strategi & menara elemen',
          ),
        ),
      ),
    },
    React.createElement(LazyKingdomDefenseGame, props),
  );

/**
 * Official SapaDidik Play Plugin Definition:
 * "Benteng Penjaga!" (`kingdom_tower_defense`)
 * Default tier: `free` (manageable via Root Admin tier override).
 * Uses React.lazy code-splitting to keep the main PWA entry bundle lean.
 */
export const kingdomTowerDefensePlugin: GamePluginDefinition = {
  id: KTD_PLUGIN_ID,
  name: KTD_PLUGIN_TITLE,
  description:
    'Strategi pertahanan benteng 2.5D: bangun 4 menara elemen di 9 pad batu, jawab kuis untuk mengisi Kristal Mana & Hujan Meteor, lalu jaga kastil dari serbuan musuh!',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['pilihan_ganda', 'boolean'],
  supportedPlayModes: ['solo', 'local_teams'],
  defaultPlayMode: 'solo',
  category: 'kuis',
  minTier: KTD_DEFAULT_MIN_TIER,
  iconEmoji: '🏰',
  displayOrder: 12,
  isSandbox: false,
  optionalPack: true,
  component: KingdomDefenseLazyStage,
};
