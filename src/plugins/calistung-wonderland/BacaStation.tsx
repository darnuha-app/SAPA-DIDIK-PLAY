import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, RotateCcw, Sparkles, Volume2} from 'lucide-react';
import {MathTextRenderer, VisualMediaRenderer} from '../../sdk';
import {calistungSfx} from './calistungSfx';
import {
  toIndonesianPhoneticText,
  type BacaChoiceChallenge,
  type BacaSyllableChallenge,
  type SyllableTile,
} from './engine';
import {KawaiiEyes} from './WonderlandBackdrop';

interface BacaStationProps {
  challenge: BacaSyllableChallenge | BacaChoiceChallenge;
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
  const lastTapAtRef = useRef<number>(0);

  // Reset state cleanly on new challenge
  useEffect(() => {
    setPlacedTileIds([]);
    setShakeTileId(null);
    setGentleHint(null);
    setHadRetry(false);
    setSolved(false);
    onSpeakText(challenge.ttsSpeakText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id]);

  const handleTileTap = (tile: SyllableTile) => {
    if (solved || challenge.kind !== 'syllable_builder') return;
    const now = Date.now();
    if (now - lastTapAtRef.current < 220) return; // Palm double-tap guard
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
        }, reducedMotion ? 750 : 1250);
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
      onSpeakText(`Yuk cari ${toIndonesianPhoneticText(expectedText.toLowerCase())}!`);
      window.setTimeout(() => setShakeTileId(null), 420);
    }
  };

  const handleChoiceTap = (option: string) => {
    if (solved || challenge.kind !== 'choice_card') return;
    const now = Date.now();
    if (now - lastTapAtRef.current < 250) return;
    lastTapAtRef.current = now;

    if (option === challenge.correctAnswer) {
      setSolved(true);
      setGentleHint(null);
      calistungSfx.playStrokeSparkle();
      onSpeakText(`Benar! ${toIndonesianPhoneticText(option)}!`);
      window.setTimeout(() => {
        onChallengeCompleted(hadRetry);
      }, reducedMotion ? 700 : 1150);
    } else {
      setHadRetry(true);
      setShakeTileId(option);
      calistungSfx.playGentleBoing();
      setGentleHint('Hampir tepat! Ayo coba pilih kartu yang lain ya!');
      onSpeakText('Hampir tepat, coba pilih yang lain ya!');
      window.setTimeout(() => setShakeTileId(null), 420);
    }
  };

  const renderVisualStage = () => {
    if (challenge.visualType === 'url' || challenge.visualType === 'svg') {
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
      challenge.visualType === 'emoji' && challenge.visualContent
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
        className={`flex flex-col items-center justify-center gap-2.5 rounded-3xl border-2 border-[#BFDBFE] bg-white/94 p-4 text-center shadow-sm backdrop-blur-xs phone-landscape:col-span-5! phone-landscape:p-3! ${
          childTouchZone ? 'shrink-0' : 'flex-1'
        }`}
      >
        <div className="flex items-center gap-4 phone-landscape:flex-col! phone-landscape:gap-2!">
          {renderVisualStage()}
          <div className="min-w-0 text-left phone-landscape:text-center!">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#1B4FD8]">
              Wahana Baca
            </p>
            <div className="font-display mt-0.5 text-lg font-black text-[#151B26] sm:text-2xl phone-landscape:text-base!">
              <MathTextRenderer text={challenge.prompt} />
            </div>
            <button
              type="button"
              data-testid="baca-speak-btn"
              onClick={() => onSpeakText(challenge.ttsSpeakText)}
              className="sdp-pressable mt-2 inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-b-4 border-[#93C5FD] bg-[#EFF6FF] px-4 text-sm font-extrabold text-[#1D4ED8] hover:bg-[#DBEAFE] phone-landscape:min-h-[38px]! phone-landscape:px-3! phone-landscape:text-xs!"
            >
              <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Dengarkan</span>
            </button>
          </div>
        </div>

        {/* Word Slots Preview in Syllable Mode */}
        {challenge.kind === 'syllable_builder' && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            {challenge.targetParts.map((part, idx) => {
              const filledId = placedTileIds[idx];
              const filledTile = challenge.tiles.find((t) => t.id === filledId);
              return (
                <div
                  key={`slot-${idx}`}
                  className={`flex min-h-[60px] min-w-[78px] items-center justify-center rounded-2xl border-2 px-4 font-display text-2xl font-black transition-all sm:min-h-[68px] sm:min-w-[92px] sm:text-3xl phone-landscape:min-h-[46px]! phone-landscape:min-w-[64px]! phone-landscape:text-xl! ${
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

      {/* Lower / Right Child Touch Zone (>= 72px ergonomic targets, >= 14px gap) */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-[#E2E8F0] bg-white/92 p-3.5 shadow-sm backdrop-blur-xs sm:p-5 phone-landscape:col-span-7! phone-landscape:p-3!">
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
            className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#6EE7B7] bg-[#ECFDF5] px-5 py-2.5 text-base font-black text-[#047857]"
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
                  className={`sdp-pressable flex min-h-[76px] min-w-[104px] flex-col items-center justify-center rounded-3xl border-2 border-b-[7px] px-5 py-2.5 shadow-sm transition-all sm:min-h-[88px] sm:min-w-[124px] phone-landscape:min-h-[64px]! phone-landscape:min-w-[88px]! ${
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
                  className={`sdp-pressable flex min-h-[76px] items-center justify-center gap-2 rounded-3xl border-2 border-b-[6px] px-5 py-3 text-center font-display text-lg font-extrabold shadow-xs transition-all sm:min-h-[84px] sm:text-xl phone-landscape:min-h-[62px]! phone-landscape:text-base! ${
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
