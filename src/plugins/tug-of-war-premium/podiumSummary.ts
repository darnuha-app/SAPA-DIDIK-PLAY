import type {SessionWinnerSide} from '../../sdk';
import type {TugGameState, TugQuestion} from './engine';

export interface TugPodiumSummary {
  winner: SessionWinnerSide;
  winnerRibbonLabel: string;
  winnerHeading: string;
  winnerSubtext: string;
  finalPositionLabel: string;
  stepsDescriptor: string;
  durationSeconds: number;
  durationFormatted: string;
  mvpHighlightLabel: string;
  mvpSubLabel: string;
  isDecisiveWin: boolean;
}

export interface SessionQuestionReviewItem {
  id: string;
  index: number;
  prompt: string;
  typeLabel: 'Pilihan Ganda' | 'Benar / Salah';
  correctLetter: string;
  correctLabel: string;
  pembahasan: string;
}

export function formatPodiumDurationMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Pure deterministic summary derivation for Championship Podium (`slot7-victory-podium-16x9.webp`).
 * Handles Left Win, Right Win, Early Finish, and Draw cleanly with anti-shaming classroom copy.
 */
export function deriveTugPodiumSummary(
  state: Pick<
    TugGameState,
    | 'winner'
    | 'position'
    | 'config'
    | 'stats'
    | 'elapsedMs'
    | 'activePlayerByTeam'
  >,
): TugPodiumSummary {
  const winner: SessionWinnerSide = state.winner ?? 'draw';
  const durationSeconds = Math.max(1, Math.round(state.elapsedMs / 1000));
  const durationFormatted = formatPodiumDurationMmSs(durationSeconds);
  const isDecisiveWin =
    winner !== 'draw' && Math.abs(state.position) >= state.config.targetSteps;

  const finalPositionLabel =
    state.position === 0
      ? '0 (Tengah)'
      : state.position < 0
        ? `${state.position} (${state.config.leftTeamName})`
        : `+${state.position} (${state.config.rightTeamName})`;

  const stepsAbs = Math.abs(state.position);
  const stepsDescriptor =
    winner === 'draw'
      ? `0 · Seimbang (${state.config.targetSteps} target)`
      : isDecisiveWin
        ? `${stepsAbs} (Menang Telak)`
        : `${stepsAbs} dari ${state.config.targetSteps} Langkah`;

  const winnerRibbonLabel =
    winner === 'draw' ? 'SERI SPORTIF & KOMPAK' : 'SELEBRASI KEMENANGAN';

  const winnerHeading =
    winner === 'left'
      ? `JUARA 1: ${state.config.leftTeamName.toUpperCase()}`
      : winner === 'right'
        ? `JUARA 1: ${state.config.rightTeamName.toUpperCase()}`
        : 'HASIL SERI — KEDUA TIM SAMA KUAT!';

  const winnerSubtext =
    winner === 'draw'
      ? 'Kerja sama, ketangkasan, dan sportivitas seluruh siswa hari ini luar biasa!'
      : isDecisiveWin
        ? 'Tarikan kompak hingga garis kemenangan! Tepuk tangan hangat untuk kedua regu.'
        : 'Selamat untuk juara ronde ini, dan apresiasi tinggi untuk perjuangan kedua regu!';

  const mvpTeamName =
    winner === 'left'
      ? state.config.leftTeamName
      : winner === 'right'
        ? state.config.rightTeamName
        : `${state.config.leftTeamName} & ${state.config.rightTeamName}`;

  const mvpSlot =
    winner === 'left'
      ? state.activePlayerByTeam.left
      : winner === 'right'
        ? state.activePlayerByTeam.right
        : 1;

  const mvpHighlightLabel =
    winner === 'draw'
      ? 'Semua Peserta Hebat'
      : `Peserta #${mvpSlot} (${mvpTeamName})`;

  const mvpSubLabel =
    winner === 'draw'
      ? `${state.stats.leftCorrect}–${state.stats.rightCorrect} Imbang`
      : `Skor Regu: ${winner === 'left' ? state.stats.leftCorrect : state.stats.rightCorrect} Benar`;

  return {
    winner,
    winnerRibbonLabel,
    winnerHeading,
    winnerSubtext,
    finalPositionLabel,
    stepsDescriptor,
    durationSeconds,
    durationFormatted,
    mvpHighlightLabel,
    mvpSubLabel,
    isDecisiveWin,
  };
}

/**
 * Maps playable pack items into structured review entries for the interactive
 * "Pembahasan Soal" drawer on the Championship Victory Podium.
 */
export function buildSessionQuestionReviewItems(
  questions: readonly TugQuestion[],
): SessionQuestionReviewItem[] {
  return questions.map((q, idx) => {
    const match = q.options.find(
      (opt) => opt.value.trim() === q.correctValue.trim(),
    );
    return {
      id: q.id,
      index: idx + 1,
      prompt: q.pertanyaan,
      typeLabel: q.tipe === 'boolean' ? 'Benar / Salah' : 'Pilihan Ganda',
      correctLetter: match?.letter ?? '✓',
      correctLabel: match?.label ?? q.correctValue,
      pembahasan: q.pembahasan.trim(),
    };
  });
}
