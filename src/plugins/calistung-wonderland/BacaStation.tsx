import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Lightbulb, RotateCcw, Sparkles, Volume2} from 'lucide-react';
import {MathTextRenderer, VisualMediaRenderer} from '../../sdk';
import {calistungSfx} from './calistungSfx';
import {
  toIndonesianPhoneticText,
  type BacaBalloonChallenge,
  type BacaBalloonOption,
  type BacaChoiceChallenge,
  type BacaPairChallenge,
  type BacaSyllableChallenge,
  type SyllableTile,
} from './engine';
import {KawaiiEyes} from './WonderlandBackdrop';

interface BacaStationProps {
  challenge:
    | BacaSyllableChallenge
    | BacaChoiceChallenge
    | BacaPairChallenge
    | BacaBalloonChallenge;
  isOnline: boolean;
  childTouchZone: boolean;
  reducedMotion: boolean;
  onSpeakText: (text: string) => void;
  onChallengeCompleted: (hadGentleRetry: boolean) => void;
}

export const BacaStation: React.FC<BacaStationProps> = ({
  challenge,
  isOnline,
  childTouchZone,
  reducedMotion,
  onSpeakText,
  onChallengeCompleted,
}) => {
  const [placedTileIds, setPlacedTileIds] = useState<string[]>([]);
  const [shakeTileId, setShakeTileId] = useState<string | null>(null);
  const [gentleHint, setGentleHint] = useState<string | null>(null);
  const [hadRetry, setHadRetry] = useState(false);
  const [solved, setSolved] = useState(false);
  const [clueStep, setClueStep] = useState(0);

  // Pair Match state
  const [selectedLeftPairId, setSelectedLeftPairId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);

  const lastTapAtRef = useRef<number>(0);

  useEffect(() => {
    setPlacedTileIds([]);
    setShakeTileId(null);
    setGentleHint(null);
    setHadRetry(false);
    setSolved(false);
    setClueStep(0);
    setSelectedLeftPairId(null);
    setMatchedPairIds([]);
    onSpeakText(challenge.ttsSpeakText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id]);

  const handleTileTap = (tile: SyllableTile) => {
    if (solved || challenge.kind !== 'syllable_builder') return;
    const now = Date.now();
    if (now - lastTapAtRef.current < 220) return;
    lastTapAtRef.current = now;

    if (placedTileIds.includes(tile.id)) return;

    const nextSlotIdx = placedTileIds.length;
    const expectedText = challenge.targetParts[nextSlotIdx];

    if (tile.text === expectedText) {
      const nextPlaced = [...placedTileIds, tile.id];
      setPlacedTileIds(nextPlaced);
      setGentleHint(null);
      calistungSfx.playSyllablePop(nextSlotIdx);

      if (nextPlaced.length >= challenge.targetParts.length) {
        setSolved(true);
        calistungSfx.playStrokeSparkle();
        onSpeakText(`Hebat! ${challenge.targetWord.toLowerCase()}!`);
        window.setTimeout(() => {
          onChallengeCompleted(hadRetry);
        }, reducedMotion ? 700 : 1200);
      } else {
        onSpeakText(toIndonesianPhoneticText(tile.text.toLowerCase()));
      }
    } else {
      setHadRetry(true);
      setShakeTileId(tile.id);
      calistungSfx.playGentleBoing();
      setGentleHint(
        `Yuk cari balok bertuliskan "${expectedText}" dulu ya!`,
      );
      onSpeakText(
        `Yuk cari ${toIndonesianPhoneticText(expectedText.toLowerCase())}!`,
      );
      window.setTimeout(() => setShakeTileId(null), 420);
    }
  };

  const handleChoiceTap = (option: string) => {
    if (solved || challenge.kind !== 'choice_card') return;
    const now = Date.now();
    if (now - lastTapAtRef.current < 240) return;
    lastTapAtRef.current = now;

    if (option === challenge.correctAnswer) {
      setSolved(true);
      setGentleHint(null);
      calistungSfx.playStrokeSparkle();
      onSpeakText(`Benar! ${toIndonesianPhoneticText(option)}!`);
      window.setTimeout(() => {
        onChallengeCompleted(hadRetry);
      }, reducedMotion ? 650 : 1100);
    } else {
      setHadRetry(true);
      setShakeTileId(option);
      calistungSfx.playGentleBoing();
      setGentleHint('Hampir tepat! Ayo coba pilih kartu yang lain ya!');
      onSpeakText('Hampir tepat, coba pilih yang lain ya!');
      window.setTimeout(() => setShakeTileId(null), 420);
    }
  };

  const handleBalloonPop = (balloon: BacaBalloonOption) => {
    if (solved || challenge.kind !== 'balloon_pop') return;
    const now = Date.now();
    if (now - lastTapAtRef.current < 220) return;
    lastTapAtRef.current = now;

    if (balloon.word === challenge.targetWord) {
      setSolved(true);
      setGentleHint(null);
      calistungSfx.playGiftOpen();
      onSpeakText(`Door! Betul, ${balloon.word.toLowerCase()}!`);
      window.setTimeout(() => {
        onChallengeCompleted(hadRetry);
      }, reducedMotion ? 650 : 1150);
    } else {
      setHadRetry(true);
      setShakeTileId(balloon.id);
      calistungSfx.playGentleBoing();
      setGentleHint(
        `Itu balon "${balloon.word}". Ayo cari balon "${challenge.targetWord}"!`,
      );
      onSpeakText(
        `Itu ${balloon.word.toLowerCase()}. Ayo cari ${challenge.targetWord.toLowerCase()}!`,
      );
      window.setTimeout(() => setShakeTileId(null), 440);
    }
  };

  const handleRightPairTap = (rightPairId: string) => {
    if (solved || challenge.kind !== 'pair_match' || !selectedLeftPairId) return;
    if (matchedPairIds.includes(rightPairId)) return;

    if (selectedLeftPairId === rightPairId) {
      const nextMatched = [...matchedPairIds, rightPairId];
      const pairObj = challenge.pairs.find((p) => p.id === rightPairId);
      setMatchedPairIds(nextMatched);
      setSelectedLeftPairId(null);
      setGentleHint(null);
      calistungSfx.playSyllablePop(nextMatched.length);

      if (nextMatched.length >= challenge.pairs.length) {
        setSolved(true);
        calistungSfx.playGiftOpen();
        onSpeakText('Hore! Semua pasangan cocok dengan sempurna!');
        window.setTimeout(() => {
          onChallengeCompleted(hadRetry);
        }, reducedMotion ? 700 : 1200);
      } else if (pairObj) {
        onSpeakText(`Cocok! ${pairObj.right.toLowerCase()}`);
      }
    } else {
      setHadRetry(true);
      setShakeTileId(rightPairId);
      calistungSfx.playGentleBoing();
      setGentleHint('Belum pas, coba pasangkan dengan kartu yang cocok ya!');
      onSpeakText('Belum pas, coba pasangan lain ya!');
      window.setTimeout(() => setShakeTileId(null), 420);
    }
  };

  const renderVisualStage = () => {
    if (
      (challenge.kind === 'syllable_builder' ||
        challenge.kind === 'choice_card' ||
        challenge.kind === 'pair_match') &&
      (challenge.visualType === 'url' || challenge.visualType === 'svg')
    ) {
      return (
        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-white p-1.5 shadow-xs sm:h-28 sm:w-28 phone-landscape:h-16! phone-landscape:w-16!">
          <VisualMediaRenderer
            visualType={challenge.visualType}
            visualContent={challenge.visualContent}
            isOnline={isOnline}
            alt={challenge.prompt}
          />
        </div>
      );
    }

    const emoji =
      challenge.kind === 'balloon_pop'
        ? challenge.targetEmoji
        : challenge.visualType === 'emoji' && challenge.visualContent
          ? challenge.visualContent
          : challenge.kind === 'syllable_builder'
            ? challenge.emoji
            : '📘';

    return (
      <div
        className={`flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-white bg-white/95 text-5xl shadow-md transition-transform sm:h-28 sm:w-28 sm:text-6xl phone-landscape:h-16! phone-landscape:w-16! phone-landscape:text-3xl! ${
          solved && !reducedMotion ? 'scale-110 -rotate-3' : ''
        }`}
      >
        <span aria-hidden="true">{emoji}</span>
      </div>
    );
  };

  return (
    <div
      data-testid="calistung-baca-station"
      className="flex min-h-0 flex-1 flex-col gap-3 phone-landscape:grid! phone-landscape:grid-cols-12! phone-landscape:gap-2.5!"
    >
      {/* Upper / Left Visual Prompt Stage */}
      <div
        className={`flex flex-col items-center justify-center gap-2.5 rounded-3xl border-2 border-[#BFDBFE] bg-white/95 p-4 text-center shadow-sm phone-landscape:col-span-5! phone-landscape:p-3! ${
          childTouchZone ? 'shrink-0' : 'flex-1'
        }`}
      >
        <div className="flex items-center gap-4 phone-landscape:flex-col! phone-landscape:gap-1.5!">
          {renderVisualStage()}
          <div className="min-w-0 text-left phone-landscape:text-center!">
            <div className="flex flex-wrap items-center gap-1.5 phone-landscape:justify-center!">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#1B4FD8]">
                Wahana Baca ·{' '}
                {challenge.kind === 'balloon_pop'
                  ? 'Balon Kata'
                  : challenge.kind === 'pair_match'
                    ? 'Pasangkan'
                    : challenge.kind === 'choice_card'
                      ? 'Pilih Cepat'
                      : 'Suku Kata'}
              </span>
              {(challenge.kind === 'choice_card' || challenge.kind === 'pair_match') &&
                challenge.sourceLabel && (
                  <span className="rounded-md bg-[#ECFAF8] px-2 py-0.5 text-[10px] font-extrabold text-[#0F766E]">
                    {challenge.sourceLabel}
                  </span>
                )}
            </div>
            <div className="font-display mt-0.5 text-lg font-black text-[#151B26] sm:text-2xl phone-landscape:text-base!">
              <MathTextRenderer text={challenge.prompt} />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 phone-landscape:justify-center!">
              <button
                type="button"
                data-testid="baca-speak-btn"
                onClick={() => onSpeakText(challenge.ttsSpeakText)}
                className="sdp-pressable inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-b-4 border-[#93C5FD] bg-[#EFF6FF] px-4 text-sm font-extrabold text-[#1D4ED8] hover:bg-[#DBEAFE] phone-landscape:min-h-[36px]! phone-landscape:px-3! phone-landscape:text-xs!"
              >
                <Volume2 className="h-5 w-5 shrink-0 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
                <span>Dengarkan</span>
              </button>

              {challenge.kind === 'choice_card' &&
                challenge.hints &&
                challenge.hints.length > 0 &&
                !solved && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.min(challenge.hints!.length, clueStep + 1);
                      setClueStep(next);
                      const clueText = challenge.hints![next - 1];
                      if (clueText) onSpeakText(clueText);
                    }}
                    className="sdp-pressable inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#FCD34D] bg-[#FFFBEB] px-3.5 text-xs font-extrabold text-[#B45309] phone-landscape:min-h-[36px]!"
                  >
                    <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Petunjuk ({clueStep}/{challenge.hints.length})</span>
                  </button>
                )}
            </div>
          </div>
        </div>

        {/* Progressive Clue Box for media_clue items */}
        {challenge.kind === 'choice_card' &&
          challenge.hints &&
          clueStep > 0 && (
            <div className="w-full max-w-md rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-xs font-bold text-[#92400E]">
              {challenge.hints.slice(0, clueStep).map((h, i) => (
                <p key={i}>• {h}</p>
              ))}
            </div>
          )}

        {/* Word Slots Preview in Syllable Mode */}
        {challenge.kind === 'syllable_builder' && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            {challenge.targetParts.map((part, idx) => {
              const filledId = placedTileIds[idx];
              const filledTile = challenge.tiles.find((t) => t.id === filledId);
              return (
                <div
                  key={`slot-${idx}`}
                  className={`flex min-h-[58px] min-w-[74px] items-center justify-center rounded-2xl border-2 px-4 font-display text-2xl font-black transition-all sm:min-h-[66px] sm:min-w-[88px] sm:text-3xl phone-landscape:min-h-[44px]! phone-landscape:min-w-[60px]! phone-landscape:text-lg! ${
                    filledTile
                      ? 'scale-105 border-[#10B981] bg-[#ECFDF5] text-[#047857] shadow-sm'
                      : idx === placedTileIds.length
                        ? 'border-dashed border-[#3B82F6] bg-[#EFF6FF] text-[#93C5FD]'
                        : 'border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[#CBD5E1]'
                  }`}
                >
                  {filledTile ? filledTile.text : '?'}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Lower / Right Child Touch Zone */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-[#E2E8F0] bg-white/95 p-3.5 shadow-sm sm:p-5 phone-landscape:col-span-7! phone-landscape:p-3!">
        {gentleHint && !solved && (
          <div
            role="status"
            className="rounded-2xl border border-[#FDE68A] bg-[#FEF7E6] px-4 py-2 text-center text-xs font-extrabold text-[#B45309] sm:text-sm"
          >
            {gentleHint}
          </div>
        )}

        {solved && (
          <div
            role="status"
            className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#6EE7B7] bg-[#ECFDF5] px-5 py-2 text-base font-black text-[#047857]"
          >
            <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Hebat Sekali!</span>
          </div>
        )}

        {challenge.kind === 'syllable_builder' ? (
          <div className="flex w-full max-w-2xl flex-wrap items-center justify-center gap-4">
            {challenge.tiles.map((tile) => {
              const isUsed = placedTileIds.includes(tile.id);
              const isShaking = shakeTileId === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={isUsed || solved}
                  data-testid={`syllable-tile-${tile.text}`}
                  onClick={() => handleTileTap(tile)}
                  style={{
                    borderColor: isUsed ? '#E2E8F0' : tile.colorHex,
                    backgroundColor: isUsed ? '#F8FAFC' : tile.tintHex,
                    color: isUsed ? '#94A3B8' : tile.colorHex,
                  }}
                  className={`sdp-pressable flex min-h-[76px] min-w-[104px] flex-col items-center justify-center rounded-3xl border-2 border-b-[7px] px-5 py-2.5 shadow-sm transition-all sm:min-h-[88px] sm:min-w-[124px] phone-landscape:min-h-[60px]! phone-landscape:min-w-[84px]! ${
                    isUsed ? 'scale-95 opacity-35' : 'hover:-translate-y-0.5 active:translate-y-1'
                  } ${isShaking ? 'translate-x-1.5 rotate-2' : ''}`}
                >
                  <KawaiiEyes mood={solved ? 'excited' : 'happy'} size="sm" />
                  <span className="font-display mt-1 text-2xl font-black tracking-tight sm:text-3xl phone-landscape:text-xl!">
                    {tile.text}
                  </span>
                </button>
              );
            })}
          </div>
        ) : challenge.kind === 'balloon_pop' ? (
          <div className="grid w-full max-w-2xl grid-cols-2 gap-4 sm:gap-5 phone-landscape:gap-2.5!">
            {challenge.balloons.map((b, idx) => {
              const isWinnerPop = solved && b.word === challenge.targetWord;
              const isShaking = shakeTileId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={solved}
                  data-testid={`baca-balloon-${b.word}`}
                  onClick={() => handleBalloonPop(b)}
                  style={{
                    borderColor: isWinnerPop ? '#10B981' : b.colorHex,
                    backgroundColor: isWinnerPop ? '#ECFDF5' : b.tintHex,
                    color: isWinnerPop ? '#047857' : b.colorHex,
                  }}
                  className={`sdp-pressable relative flex min-h-[92px] flex-col items-center justify-center rounded-[2.2rem] border-2 border-b-[8px] px-4 py-3 shadow-md transition-all sm:min-h-[112px] phone-landscape:min-h-[72px]! ${
                    !reducedMotion && !solved
                      ? idx % 2 === 0
                        ? 'hover:-translate-y-1.5'
                        : 'hover:-translate-y-1'
                      : ''
                  } ${isWinnerPop ? 'scale-105' : ''} ${
                    isShaking ? 'translate-x-1.5 -rotate-3' : ''
                  }`}
                >
                  <span className="text-3xl sm:text-4xl phone-landscape:text-2xl!" aria-hidden="true">
                    {isWinnerPop ? '💥' : '🎈'}
                  </span>
                  <span className="font-display mt-1 text-xl font-black tracking-tight sm:text-2xl phone-landscape:text-base!">
                    {b.word}
                  </span>
                </button>
              );
            })}
          </div>
        ) : challenge.kind === 'pair_match' ? (
          <div className="grid w-full max-w-2xl grid-cols-2 gap-3 sm:gap-4">
            {/* Left column */}
            <div className="flex flex-col gap-2.5">
              <p className="text-center text-[11px] font-extrabold uppercase tracking-wide text-[#5F6A7B]">
                1. Pilih Gambar/Kata
              </p>
              {challenge.pairs.map((p) => {
                const matched = matchedPairIds.includes(p.id);
                const selected = selectedLeftPairId === p.id;
                return (
                  <button
                    key={`l-${p.id}`}
                    type="button"
                    disabled={matched || solved}
                    data-testid={`pair-left-${p.id}`}
                    onClick={() => {
                      setSelectedLeftPairId(p.id);
                      calistungSfx.playSyllablePop(0);
                    }}
                    className={`sdp-pressable flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 border-b-[5px] px-3 py-2 text-center font-display text-base font-extrabold transition-all sm:min-h-[68px] sm:text-lg phone-landscape:min-h-[48px]! phone-landscape:text-sm! ${
                      matched
                        ? 'border-[#10B981] bg-[#ECFDF5] text-[#047857] opacity-65'
                        : selected
                          ? 'scale-[1.03] border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8] shadow-sm'
                          : 'border-[#CBD5E1] bg-white text-[#151B26] hover:border-[#3B82F6]'
                    }`}
                  >
                    {matched && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />}
                    <span className="truncate">{p.left}</span>
                  </button>
                );
              })}
            </div>

            {/* Right column (shuffled) */}
            <div className="flex flex-col gap-2.5">
              <p className="text-center text-[11px] font-extrabold uppercase tracking-wide text-[#5F6A7B]">
                2. Ketuk Pasangannya
              </p>
              {challenge.rightOrderIds.map((pid) => {
                const pair = challenge.pairs.find((x) => x.id === pid);
                if (!pair) return null;
                const matched = matchedPairIds.includes(pair.id);
                const isShaking = shakeTileId === pair.id;
                return (
                  <button
                    key={`r-${pair.id}`}
                    type="button"
                    disabled={matched || solved}
                    data-testid={`pair-right-${pair.id}`}
                    onClick={() => handleRightPairTap(pair.id)}
                    className={`sdp-pressable flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 border-b-[5px] px-3 py-2 text-center font-display text-base font-extrabold transition-all sm:min-h-[68px] sm:text-lg phone-landscape:min-h-[48px]! phone-landscape:text-sm! ${
                      matched
                        ? 'border-[#10B981] bg-[#ECFDF5] text-[#047857] opacity-65'
                        : selectedLeftPairId
                          ? 'border-[#93C5FD] bg-[#F8FAFF] text-[#151B26] hover:border-[#1B4FD8] hover:bg-[#EFF6FF]'
                          : 'border-[#CBD5E1] bg-white text-[#5F6A7B]'
                    } ${isShaking ? 'translate-x-1.5 border-[#F59E0B] bg-[#FEF7E6]' : ''}`}
                  >
                    {matched && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />}
                    <span className="truncate">{pair.right}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
            {challenge.options.map((opt) => {
              const isSolvedOption = solved && opt === challenge.correctAnswer;
              const isShaking = shakeTileId === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={solved}
                  onClick={() => handleChoiceTap(opt)}
                  className={`sdp-pressable flex min-h-[76px] items-center justify-center gap-2 rounded-3xl border-2 border-b-[6px] px-5 py-3 text-center font-display text-lg font-extrabold shadow-xs transition-all sm:min-h-[84px] sm:text-xl phone-landscape:min-h-[58px]! phone-landscape:text-base! ${
                    isSolvedOption
                      ? 'border-[#059669] bg-[#ECFDF5] text-[#047857]'
                      : 'border-[#CBD5E1] border-b-[#94A3B8] bg-white text-[#151B26] hover:border-[#3B82F6] hover:bg-[#EFF6FF]'
                  } ${isShaking ? 'translate-x-1.5 border-[#F59E0B] bg-[#FEF7E6]' : ''}`}
                >
                  {isSolvedOption && (
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-[#059669]" />
                  )}
                  <MathTextRenderer text={opt} />
                </button>
              );
            })}
          </div>
        )}

        {challenge.kind === 'syllable_builder' &&
          placedTileIds.length > 0 &&
          !solved && (
            <button
              type="button"
              onClick={() => {
                setPlacedTileIds([]);
                setGentleHint(null);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-xs font-bold text-[#5F6A7B] hover:bg-[#F1F5F9]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Ulangi Susunan</span>
            </button>
          )}
      </div>
    </div>
  );
};
