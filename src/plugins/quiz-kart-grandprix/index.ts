import React, {Suspense, lazy} from 'react';
import type {GamePluginDefinition, GameStagePluginProps} from '../../sdk';
import {QUIZ_KART_GAME_ID, QUIZ_KART_GAME_TITLE} from './constants';

const LazyQuizKartGame = lazy(() =>
  import('./QuizKartGame').then((module) => ({default: module.QuizKartGame})),
);

const QuizKartLoadingFallback: React.FC = () =>
  React.createElement(
    'div',
    {
      className:
        'flex h-full min-h-[420px] w-full items-center justify-center bg-gradient-to-br from-sky-500 via-indigo-600 to-violet-700 p-6 text-white',
    },
    React.createElement(
      'div',
      {
        className:
          'flex flex-col items-center gap-3 rounded-3xl border-2 border-white/25 bg-white/15 px-7 py-5 text-center shadow-2xl backdrop-blur-md',
      },
      React.createElement('div', {
        className:
          'h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-amber-300',
      }),
      React.createElement(
        'p',
        {className: 'text-base font-extrabold tracking-wide'},
        'Menyiapkan Sirkuit Grand Prix...',
      ),
    ),
  );

const QuizKartGameStage: React.FC<GameStagePluginProps> = (props) =>
  React.createElement(
    Suspense,
    {fallback: React.createElement(QuizKartLoadingFallback)},
    React.createElement(LazyQuizKartGame, props),
  );

export const quizKartGrandPrixPlugin: GamePluginDefinition = {
  id: QUIZ_KART_GAME_ID,
  name: QUIZ_KART_GAME_TITLE,
  description:
    'Balap kart edukasi Pseudo-3D 60fps di 3 sirkuit bioma (Pantai Tropis, Kota Neon, Lembah Pelangi) dengan kemudi 3 lajur, Nitro Streak, dan 4 mode main: Solo, Lawan Bot AI, 2–4 Regu Kelas, serta Tanding Online 6 Digit.',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  educationLevels: ['sd', 'smp', 'sma'],
  supportedQuestionTypes: ['pilihan_ganda', 'boolean'],
  category: 'kuis',
  supportedPlayModes: ['solo', 'vs_bot', 'local_teams', 'online_match'],
  defaultPlayMode: 'solo',
  minTier: 'free',
  iconEmoji: '🏎️',
  displayOrder: 15,
  optionalPack: true,
  component: QuizKartGameStage,
};
