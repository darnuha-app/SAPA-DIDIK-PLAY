import React, {useRef} from 'react';
import {MathTextRenderer} from '../../sdk';
import {getHunterAvatar} from './playersRoster';
import type {ActiveGhostEntity, HunterPlayerState} from './types';

export interface PlayerKeypadProps {
  player: HunterPlayerState;
  ghost: ActiveGhostEntity | null;
  isCoop: boolean;
  sharedHp: number;
  sharedMaxHp: number;
  sdFriendlyMode: boolean;
  showKeyboardHints: boolean;
  compact: boolean;
  multiplayerDense?: boolean;
  onSelectOption: (playerIndex: number, optionIndex: number) => void;
}

const KEY_LABELS = ['A', 'B', 'C', 'D'] as const;

/**
 * Multi-Touch Safe Player Keypad Zone (Spec §2.2 & TEMUAN-03).
 * - Uses `onPointerDown` with strict per-zone `pointerId` tracking so 1–4 students
 *   tapping an IFP/tablet simultaneously never collide or trigger ghost clicks.
 * - Supports Nenek Mistik (`KABUT_JALUR`) gentle mist veil and Kuntilanak
 *   (`GANGGUAN_VISIBILITAS`) opacity cue (automatically OFF in Mode Ramah SD).
 */
export const PlayerKeypad: React.FC<PlayerKeypadProps> = ({
  player,
  ghost,
  isCoop,
  sharedHp,
  sharedMaxHp,
  sdFriendlyMode,
  showKeyboardHints,
  compact,
  multiplayerDense = false,
  onSelectOption,
}) => {
  const activePointerIdRef = useRef<number | null>(null);
  const avatar = getHunterAvatar(player.avatarId);
  const question = player.activeQuestion;
  const isLocked = player.lockoutRemainingMs > 0;
  const isFallen = !isCoop && player.hp <= 0;
  const hpNow = isCoop ? sharedHp : player.hp;
  const hpMax = isCoop ? sharedMaxHp : player.maxHp;

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    optionIndex: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (isLocked || isFallen || !question) return;
    if (
      activePointerIdRef.current !== null &&
      activePointerIdRef.current !== e.pointerId
    ) {
      return;
    }
    activePointerIdRef.current = e.pointerId;
    onSelectOption(player.slotIndex, optionIndex);
  };

  const handlePointerRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
    }
  };

  const isLongPrompt =
    question !== null &&
    (question.topic === 'PACK' || question.prompt.length > 30);

  return (
    <div
      data-testid={`player-keypad-${player.slotIndex}`}
      className={`flex h-full min-w-0 flex-col justify-between rounded-2xl border bg-[#071527] text-slate-100 shadow-lg select-none [@media(max-height:500px)_and_(min-width:640px)]:gap-1 [@media(max-height:500px)_and_(min-width:640px)]:p-1.5 ${
        multiplayerDense
          ? 'gap-1 p-1.5 sm:gap-1.5 sm:p-2 [@media(max-height:740px)]:gap-1 [@media(max-height:740px)]:p-1.5'
          : 'gap-1.5 p-2 sm:gap-2 sm:p-2.5 [@media(max-height:740px)]:gap-1.5 [@media(max-height:740px)]:p-2'
      }`}
      style={{
        borderColor: `${avatar.glowHex}66`,
      }}
    >
      {/* Compact Player Strip: Pedestal Avatar + Name + HP + Score + Streak */}
      <div className="flex items-center justify-between gap-1.5 border-b border-slate-700/70 pb-1 sm:gap-2 sm:pb-1.5 [@media(max-height:740px)]:pb-1 [@media(max-height:500px)_and_(min-width:640px)]:pb-1">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <div
            className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 [@media(max-height:500px)_and_(min-width:640px)]:h-6 [@media(max-height:500px)_and_(min-width:640px)]:w-6 ${
              multiplayerDense
                ? 'h-5 w-5 sm:h-7 sm:w-7'
                : 'h-7 w-7 sm:h-8 sm:w-8 [@media(max-height:740px)]:h-7 [@media(max-height:740px)]:w-7'
            }`}
            style={{
              backgroundColor: `${avatar.pedestalEdgeHex}99`,
              borderColor: avatar.pedestalTopHex,
            }}
          >
            <img
              src={avatar.sprite.src}
              alt={player.name}
              referrerPolicy="no-referrer"
              className={`object-contain [@media(max-height:500px)_and_(min-width:640px)]:h-5 [@media(max-height:500px)_and_(min-width:640px)]:w-5 ${
                multiplayerDense
                  ? 'h-4 w-4 sm:h-6 sm:w-6'
                  : 'h-6 w-6 sm:h-7 sm:w-7 [@media(max-height:740px)]:h-6 [@media(max-height:740px)]:w-6'
              }`}
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-extrabold text-amber-100 leading-tight sm:text-sm [@media(max-height:740px)]:text-xs">
              {player.name}
            </p>
            <div className="flex items-center gap-1 text-[10px] font-bold tabular-nums text-slate-300 leading-tight sm:gap-1.5 sm:text-[11px]">
              <span className="whitespace-nowrap">
                HP {hpNow}/{hpMax}
              </span>
              {player.streak >= 2 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate text-amber-300">
                    {player.streak >= 5
                      ? `2x ${player.streak}`
                      : `${player.streak}x`}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="shrink-0 text-right tabular-nums">
          <span className="hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none sm:block">
            SKOR
          </span>
          <span className="font-display text-sm font-black text-amber-300 sm:text-lg [@media(max-height:740px)]:text-base [@media(max-height:500px)_and_(min-width:640px)]:text-sm">
            {player.score}
          </span>
        </div>
      </div>

      {/* Question Prompt Box */}
      <div
        className={`flex items-center justify-center rounded-xl bg-[#0D213A] px-2 text-center ring-1 ring-amber-300/25 sm:px-3 [@media(max-height:500px)_and_(min-width:640px)]:min-h-[32px] [@media(max-height:500px)_and_(min-width:640px)]:py-1 ${
          multiplayerDense
            ? 'min-h-[32px] py-1 sm:min-h-[40px] sm:py-1.5 [@media(max-height:740px)]:min-h-[34px] [@media(max-height:740px)]:py-1'
            : 'min-h-[42px] py-1.5 sm:min-h-[46px] sm:py-2 [@media(max-height:740px)]:min-h-[38px] [@media(max-height:740px)]:py-1.5'
        }`}
      >
        {isFallen ? (
          <p className="text-[11px] font-bold text-rose-300 sm:text-xs">
            Energi habis · Menunggu akhir ronde
          </p>
        ) : question ? (
          <div
            data-testid={`player-prompt-${player.slotIndex}`}
            className={`font-display line-clamp-3 font-black tracking-tight text-white tabular-nums leading-snug ${
              isLongPrompt
                ? compact
                  ? 'text-[11px] sm:text-xs'
                  : 'text-xs sm:text-base'
                : compact
                  ? 'text-xs sm:text-base'
                  : multiplayerDense
                    ? 'text-sm sm:text-xl [@media(max-height:740px)]:text-base'
                    : 'text-lg sm:text-2xl [@media(max-height:740px)]:text-lg'
            } [@media(max-height:500px)_and_(min-width:640px)]:text-xs`}
          >
            {question.topic === 'PACK' ? (
              <MathTextRenderer text={question.prompt} />
            ) : (
              question.prompt
            )}
          </div>
        ) : (
          <p className="text-[11px] font-semibold text-sky-200/80 sm:text-xs">
            Menyiapkan soal...
          </p>
        )}
      </div>

      {/* Answer Options Grid (4 options for Math/MCQ, 2 options for Boolean Bank Soal) */}
      <div
        className={`grid grid-cols-2 ${
          multiplayerDense ? 'gap-1 sm:gap-1.5' : 'gap-1.5 sm:gap-2'
        } [@media(max-height:740px)]:gap-1`}
      >
        {(question?.options ?? ['—', '—', '—', '—']).map((optText, idx) => {
          const isMistVeiled =
            ghost !== null &&
            ghost.mistVeilRemainingMs > 0 &&
            ghost.mistOptionIndex === idx;
          const isFlickerDimmed =
            ghost !== null &&
            ghost.visibilityFlickerActive &&
            !sdFriendlyMode &&
            idx % 2 === 1;
          const wasLastWrong =
            isLocked &&
            player.feedback?.kind === 'wrong' &&
            player.lastTappedIndex === idx;
          const isRevealedCorrect =
            isLocked &&
            player.feedback?.kind === 'wrong' &&
            question?.correctIndex === idx;
          const isLongOption = optText.length > 16;

          return (
            <button
              key={`opt-${player.slotIndex}-${idx}`}
              type="button"
              disabled={!question || isLocked || isFallen}
              onPointerDown={(e) => handlePointerDown(e, idx)}
              onPointerUp={handlePointerRelease}
              onPointerCancel={handlePointerRelease}
              onClick={(e) => {
                // Keyboard Enter/Space accessibility fallback (pointer events already fired on touch/mouse)
                if (e.detail === 0 && !isLocked && !isFallen && question) {
                  onSelectOption(player.slotIndex, idx);
                }
              }}
              aria-label={`Pemain ${player.slotIndex + 1} pilihan ${KEY_LABELS[idx] ?? idx + 1}: ${optText}`}
              className={`relative flex min-w-0 touch-manipulation items-center justify-center gap-1 rounded-xl border-2 px-1.5 py-1 font-extrabold tabular-nums transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-amber-300 sm:gap-2 sm:px-2.5 ${
                compact
                  ? 'min-h-[36px] sm:min-h-[42px] [@media(max-height:740px)]:min-h-[38px]'
                  : multiplayerDense
                    ? 'min-h-[40px] sm:min-h-[48px] [@media(max-height:740px)]:min-h-[40px]'
                    : 'min-h-[48px] sm:min-h-[52px] [@media(max-height:740px)]:min-h-[42px]'
              } [@media(max-height:500px)_and_(min-width:640px)]:min-h-[34px] ${
                isLongOption
                  ? 'text-[11px] leading-tight sm:text-xs'
                  : compact
                    ? 'text-xs sm:text-sm'
                    : multiplayerDense
                      ? 'text-xs sm:text-base [@media(max-height:740px)]:text-sm'
                      : 'text-base sm:text-lg [@media(max-height:740px)]:text-sm'
              } ${
                isRevealedCorrect
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                  : wasLastWrong
                    ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                    : isLocked || isFallen
                      ? 'border-slate-700 bg-slate-800/70 text-slate-400'
                      : 'border-amber-300/35 bg-[#122B4A] text-white hover:border-amber-300 hover:bg-[#193A62]'
              }`}
              style={{
                opacity: isFlickerDimmed ? 0.52 : 1,
              }}
            >
              {showKeyboardHints && KEY_LABELS[idx] ? (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#081526] text-[10px] font-black text-amber-300 sm:h-6 sm:w-6 sm:text-[11px]">
                  {KEY_LABELS[idx]}
                </span>
              ) : null}

              <span className="line-clamp-2 break-words text-center leading-tight">
                {question?.topic === 'PACK' ? (
                  <MathTextRenderer text={optText} />
                ) : (
                  optText
                )}
              </span>

              {/* Nenek Mistik (KABUT_JALUR) gentle translucent teal mist */}
              {isMistVeiled ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-teal-900/75 text-[11px] font-bold text-teal-100"
                >
                  Kabut...
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Compact Non-Shaming Feedback / Lockout Strip */}
      <div
        className={`items-center justify-between gap-2 px-1 text-[10px] font-bold leading-tight sm:flex sm:min-h-[18px] sm:text-[11px] ${
          multiplayerDense && !player.feedback && player.opponentSlowRemainingMs <= 0
            ? 'hidden'
            : 'flex min-h-[16px]'
        }`}
      >
        {player.feedback ? (
          <span
            className={`truncate ${
              player.feedback.kind === 'correct'
                ? 'text-emerald-300'
                : player.feedback.kind === 'armor_crack'
                  ? 'text-lime-300'
                  : 'text-amber-200'
            }`}
          >
            {player.feedback.message}
          </span>
        ) : (
          <span className="truncate text-slate-400">
            {isLocked ? 'Tunggu sejenak...' : 'Pilih jawaban tepat untuk menyegel!'}
          </span>
        )}
        {player.opponentSlowRemainingMs > 0 ? (
          <span className="shrink-0 text-sky-300 whitespace-nowrap">Slow Lawan!</span>
        ) : null}
      </div>
    </div>
  );
};
