import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Scale, Sparkles, Volume2} from 'lucide-react';
import {numberToIndonesianWord} from './calistungBank';
import {calistungSfx} from './calistungSfx';
import {
  addFruitToBasket,
  createBasketState,
  removeFruitFromBasket,
  type BasketCountState,
  type HitungArithmeticChallenge,
  type HitungBasketChallenge,
  type HitungCompareChallenge,
} from './engine';
import {KawaiiEyes} from './WonderlandBackdrop';

interface HitungStationProps {
  challenge:
    | HitungBasketChallenge
    | HitungArithmeticChallenge
    | HitungCompareChallenge;
  childTouchZone: boolean;
  reducedMotion: boolean;
  onSpeakText: (text: string) => void;
  onChallengeCompleted: (hadGentleRetry: boolean) => void;
}

const DICE_PIP_LAYOUTS: Readonly<Record<number, Array<[number, number]>>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
};

function renderDicePips(n: number) {
  if (n < 1 || n > 6) return null;
  const pips = DICE_PIP_LAYOUTS[n] ?? [];
  return (
    <svg
      viewBox="0 0 100 100"
      className="h-6 w-6 shrink-0 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 sm:h-7 sm:w-7"
      aria-hidden="true"
    >
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="11" fill="#1B4FD8" />
      ))}
    </svg>
  );
}

export const HitungStation: React.FC<HitungStationProps> = ({
  challenge,
  childTouchZone,
  reducedMotion,
  onSpeakText,
  onChallengeCompleted,
}) => {
  const [basket, setBasket] = useState<BasketCountState>(() =>
    createBasketState(challenge.kind === 'basket_count' ? challenge.targetCount : 0),
  );
  const [basketBounce, setBasketBounce] = useState(false);
  const [bouncedFruitId, setBouncedFruitId] = useState<string | null>(null);
  const [gentleNotice, setGentleNotice] = useState<string | null>(null);
  const [hadRetry, setHadRetry] = useState(false);
  const [solved, setSolved] = useState(false);
  const [shakeChoice, setShakeChoice] = useState<number | string | null>(null);

  // Drag-and-drop state for fruit shelf -> basket
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{x: number; y: number}>({x: 0, y: 0});
  const dragStartRef = useRef<{x: number; y: number; moved: boolean}>({
    x: 0,
    y: 0,
    moved: false,
  });
  const basketDropRef = useRef<HTMLDivElement | null>(null);
  const lastTapAtRef = useRef<number>(0);

  useEffect(() => {
    setBasket(
      createBasketState(challenge.kind === 'basket_count' ? challenge.targetCount : 0),
    );
    setBasketBounce(false);
    setBouncedFruitId(null);
    setGentleNotice(null);
    setHadRetry(false);
    setSolved(false);
    setShakeChoice(null);
    setDraggingId(null);
    setDragOffset({x: 0, y: 0});
    onSpeakText(challenge.ttsSpeakText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id]);

  const handleAddFruit = (fruitId: string) => {
    if (solved || challenge.kind !== 'basket_count') return;
    const now = Date.now();
    if (now - lastTapAtRef.current < 160) return;
    lastTapAtRef.current = now;

    const res = addFruitToBasket(basket, fruitId, challenge.item.singular);
    if (res.outcome === 'added') {
      setBasket(res.state);
      setGentleNotice(null);
      setBasketBounce(true);
      window.setTimeout(() => setBasketBounce(false), 260);
      calistungSfx.playCountChime(res.state.inBasketIds.length);
      onSpeakText(res.spokenText);

      if (res.state.isComplete) {
        setSolved(true);
        calistungSfx.playStrokeSparkle();
        window.setTimeout(() => {
          onChallengeCompleted(hadRetry);
        }, reducedMotion ? 750 : 1250);
      }
    } else if (res.outcome === 'overflow_bounced') {
      setHadRetry(true);
      setBouncedFruitId(fruitId);
      setGentleNotice(res.gentleNotice);
      calistungSfx.playGentleBoing();
      onSpeakText(res.spokenText);
      window.setTimeout(() => setBouncedFruitId(null), 460);
    }
  };

  const handleRemoveFruit = (fruitId: string) => {
    if (solved || challenge.kind !== 'basket_count') return;
    setBasket((prev) => removeFruitFromBasket(prev, fruitId));
    setGentleNotice(null);
    calistungSfx.playSyllablePop(0);
  };

  const handleFruitPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    fruitId: string,
  ) => {
    if (solved || basket.inBasketIds.includes(fruitId)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingId(fruitId);
    setDragOffset({x: 0, y: 0});
    dragStartRef.current = {x: e.clientX, y: e.clientY, moved: false};
  };

  const handleFruitPointerMove = (
    e: React.PointerEvent<HTMLButtonElement>,
    fruitId: string,
  ) => {
    if (draggingId !== fruitId) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.hypot(dx, dy) > 8) {
      dragStartRef.current.moved = true;
    }
    setDragOffset({x: dx, y: dy});
  };

  const handleFruitPointerUp = (
    e: React.PointerEvent<HTMLButtonElement>,
    fruitId: string,
  ) => {
    if (draggingId !== fruitId) return;
    const wasDragged = dragStartRef.current.moved;
    setDraggingId(null);
    setDragOffset({x: 0, y: 0});

    if (!wasDragged) {
      handleAddFruit(fruitId);
      return;
    }

    const dropEl = basketDropRef.current;
    if (dropEl) {
      const r = dropEl.getBoundingClientRect();
      const pad = 28;
      if (
        e.clientX >= r.left - pad &&
        e.clientX <= r.right + pad &&
        e.clientY >= r.top - pad &&
        e.clientY <= r.bottom + pad
      ) {
        handleAddFruit(fruitId);
      }
    }
  };

  const handleFruitPointerCancel = (fruitId: string) => {
    if (draggingId === fruitId) {
      setDraggingId(null);
      setDragOffset({x: 0, y: 0});
    }
  };

  const handleArithmeticPick = (num: number) => {
    if (solved || challenge.kind !== 'visual_arithmetic') return;
    const now = Date.now();
    if (now - lastTapAtRef.current < 240) return;
    lastTapAtRef.current = now;

    if (num === challenge.answer) {
      setSolved(true);
      setGentleNotice(null);
      calistungSfx.playStrokeSparkle();
      onSpeakText(
        `Betul! Jawabannya ${numberToIndonesianWord(num)}!`,
      );
      window.setTimeout(() => {
        onChallengeCompleted(hadRetry);
      }, reducedMotion ? 700 : 1150);
    } else {
      setHadRetry(true);
      setShakeChoice(num);
      calistungSfx.playGentleBoing();
      setGentleNotice('Ayo kita hitung pelan-pelan bersama lagi ya!');
      onSpeakText('Ayo hitung pelan-pelan sekali lagi ya!');
      window.setTimeout(() => setShakeChoice(null), 420);
    }
  };

  const handleComparePick = (side: 'left' | 'right') => {
    if (solved || challenge.kind !== 'compare_scale') return;
    const now = Date.now();
    if (now - lastTapAtRef.current < 240) return;
    lastTapAtRef.current = now;

    const correctSide =
      challenge.goal === 'more'
        ? challenge.leftCount > challenge.rightCount
          ? 'left'
          : 'right'
        : challenge.leftCount < challenge.rightCount
          ? 'left'
          : 'right';

    if (side === correctSide) {
      const winCount =
        side === 'left' ? challenge.leftCount : challenge.rightCount;
      setSolved(true);
      setGentleNotice(null);
      calistungSfx.playGiftOpen();
      onSpeakText(
        `Betul! Yang ini ada ${numberToIndonesianWord(winCount)}!`,
      );
      window.setTimeout(() => {
        onChallengeCompleted(hadRetry);
      }, reducedMotion ? 700 : 1150);
    } else {
      setHadRetry(true);
      setShakeChoice(side);
      calistungSfx.playGentleBoing();
      setGentleNotice(
        challenge.goal === 'more'
          ? 'Coba hitung lagi, keranjang mana yang buahnya lebih banyak?'
          : 'Coba hitung lagi, keranjang mana yang buahnya lebih sedikit?',
      );
      onSpeakText('Ayo hitung ulang buah di kedua sisi timbangan ya!');
      window.setTimeout(() => setShakeChoice(null), 420);
    }
  };

  if (challenge.kind === 'basket_count') {
    const fruitIds = Array.from(
      {length: challenge.shelfCount},
      (_, i) => `fruit-${challenge.id}-${i}`,
    );

    return (
      <div
        data-testid="calistung-hitung-station"
        className="flex min-h-0 flex-1 flex-col gap-3 phone-landscape:grid! phone-landscape:grid-cols-12! phone-landscape:gap-2.5!"
      >
        {/* Top / Left 2.5D Woven Basket Stage */}
        <div
          ref={basketDropRef}
          className="flex shrink-0 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-[#A7F3D0] bg-white/95 p-3.5 text-center shadow-sm sm:p-4 phone-landscape:col-span-5! phone-landscape:p-3!"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <div className="min-w-0 text-left">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wide text-[#047857]">
                  Wahana Hitung · Keranjang Buah
                </span>
                {challenge.sourceLabel && (
                  <span className="rounded-md bg-[#ECFAF8] px-2 py-0.5 text-[10px] font-extrabold text-[#0F766E]">
                    {challenge.sourceLabel}
                  </span>
                )}
              </div>
              <h3 className="font-display text-lg font-black text-[#151B26] sm:text-2xl phone-landscape:text-base!">
                {challenge.prompt}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSpeakText(challenge.ttsSpeakText)}
              aria-label="Dengarkan instruksi hitung"
              className="sdp-pressable inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-b-4 border-[#6EE7B7] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>

          <div className="relative mt-1 flex items-center justify-center gap-4">
            <div
              className={`relative flex flex-col items-center transition-transform duration-200 ${
                basketBounce && !reducedMotion
                  ? 'scale-x-105 scale-y-95'
                  : 'scale-100'
              }`}
            >
              <div className="z-10 -mb-4 flex min-h-[44px] max-w-[230px] flex-wrap items-end justify-center gap-1 px-2">
                {basket.inBasketIds.map((fid) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => handleRemoveFruit(fid)}
                    title="Ketuk untuk keluarkan"
                    className="sdp-pressable text-3xl leading-none drop-shadow-xs transition-transform hover:scale-110 sm:text-4xl phone-landscape:text-2xl!"
                  >
                    {challenge.item.emoji}
                  </button>
                ))}
              </div>

              <svg
                viewBox="0 0 220 96"
                className="h-20 w-48 drop-shadow-sm sm:h-24 sm:w-56 phone-landscape:h-16! phone-landscape:w-40!"
                aria-hidden="true"
              >
                <rect
                  x="8"
                  y="14"
                  width="204"
                  height="16"
                  rx="8"
                  fill="#D97706"
                  stroke="#92400E"
                  strokeWidth="3"
                />
                <polygon
                  points="22,30 198,30 176,88 44,88"
                  fill="#F59E0B"
                  stroke="#92400E"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <line x1="34" y1="48" x2="186" y2="48" stroke="#B45309" strokeWidth="2.5" opacity="0.55" />
                <line x1="40" y1="68" x2="180" y2="68" stroke="#B45309" strokeWidth="2.5" opacity="0.55" />
                <line x1="72" y1="30" x2="80" y2="88" stroke="#B45309" strokeWidth="2.5" opacity="0.45" />
                <line x1="110" y1="30" x2="110" y2="88" stroke="#B45309" strokeWidth="2.5" opacity="0.45" />
                <line x1="148" y1="30" x2="140" y2="88" stroke="#B45309" strokeWidth="2.5" opacity="0.45" />
              </svg>
            </div>

            <div className="flex flex-col items-center rounded-2xl border-2 border-[#6EE7B7] bg-[#ECFDF5] px-4 py-2">
              <span
                data-testid="hitung-basket-count"
                className="font-display text-3xl font-black text-[#047857] tabular-nums sm:text-4xl phone-landscape:text-2xl!"
              >
                {basket.inBasketIds.length}
                <span className="text-lg font-extrabold text-[#10B981]">
                  /{challenge.targetCount}
                </span>
              </span>
              <span className="text-[11px] font-extrabold text-[#047857]">
                {numberToIndonesianWord(basket.inBasketIds.length)}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom / Right Garden Fruit Shelf */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-[#E2E8F0] bg-white/95 p-3.5 shadow-sm sm:p-5 phone-landscape:col-span-7! phone-landscape:p-3!">
          {gentleNotice && !solved && (
            <div
              role="status"
              className="rounded-2xl border border-[#FDE68A] bg-[#FEF7E6] px-4 py-2 text-center text-xs font-extrabold text-[#B45309] sm:text-sm"
            >
              {gentleNotice}
            </div>
          )}

          {solved && (
            <div
              role="status"
              className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#6EE7B7] bg-[#ECFDF5] px-5 py-2 text-base font-black text-[#047857]"
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span>Pas {challenge.targetCount} {challenge.item.singular}!</span>
            </div>
          )}

          <p className="text-xs font-bold text-[#5F6A7B]">
            Ketuk atau seret {challenge.item.singular.toLowerCase()} ke dalam keranjang:
          </p>

          <div className="flex w-full max-w-2xl flex-wrap items-center justify-center gap-3.5 sm:gap-4">
            {fruitIds.map((fid, idx) => {
              const isInside = basket.inBasketIds.includes(fid);
              const isDragging = draggingId === fid;
              const isBounced = bouncedFruitId === fid;

              return (
                <button
                  key={fid}
                  type="button"
                  data-testid={`hitung-fruit-${idx}`}
                  disabled={isInside || solved}
                  onPointerDown={(e) => handleFruitPointerDown(e, fid)}
                  onPointerMove={(e) => handleFruitPointerMove(e, fid)}
                  onPointerUp={(e) => handleFruitPointerUp(e, fid)}
                  onPointerCancel={() => handleFruitPointerCancel(fid)}
                  style={{
                    touchAction: 'none',
                    transform: isDragging
                      ? `translate(${dragOffset.x}px, ${dragOffset.y}px) scale(1.12)`
                      : undefined,
                    zIndex: isDragging ? 40 : undefined,
                  }}
                  className={`sdp-pressable relative flex flex-col items-center justify-center rounded-3xl border-2 border-b-[6px] border-[#FDE68A] border-b-[#F59E0B] bg-gradient-to-b from-[#FFFDF7] to-[#FEF3C7] shadow-sm transition-opacity ${
                    childTouchZone
                      ? 'min-h-[82px] min-w-[82px] p-2.5'
                      : 'min-h-[72px] min-w-[72px] p-2'
                  } phone-landscape:min-h-[60px]! phone-landscape:min-w-[60px]! ${
                    isInside
                      ? 'scale-90 opacity-25'
                      : 'hover:-translate-y-0.5 active:translate-y-1'
                  } ${isBounced ? 'translate-x-2 rotate-6' : ''}`}
                >
                  <span
                    className="text-3xl leading-none sm:text-4xl phone-landscape:text-2xl!"
                    aria-hidden="true"
                  >
                    {challenge.item.emoji}
                  </span>
                  <span className="mt-1">
                    <KawaiiEyes mood={solved ? 'excited' : 'happy'} size="sm" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Sub-mode 2: 2.5D Tilting Balance Scale Comparison
  if (challenge.kind === 'compare_scale') {
    const tiltDeg =
      challenge.leftCount > challenge.rightCount ? -6 : 6;
    const correctSide =
      challenge.goal === 'more'
        ? challenge.leftCount > challenge.rightCount
          ? 'left'
          : 'right'
        : challenge.leftCount < challenge.rightCount
          ? 'left'
          : 'right';

    return (
      <div
        data-testid="calistung-hitung-station"
        className="flex min-h-0 flex-1 flex-col gap-3 phone-landscape:grid! phone-landscape:grid-cols-12! phone-landscape:gap-2.5!"
      >
        {/* Prompt + Animated Balance Beam Card */}
        <div className="flex shrink-0 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-[#A7F3D0] bg-white/95 p-4 text-center shadow-sm phone-landscape:col-span-5! phone-landscape:p-3!">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="min-w-0 text-left">
              <p className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-[#047857]">
                <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Wahana Hitung · Timbangan</span>
              </p>
              <h3 className="font-display text-lg font-black text-[#151B26] sm:text-2xl phone-landscape:text-base!">
                {challenge.prompt}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSpeakText(challenge.ttsSpeakText)}
              aria-label="Dengarkan soal timbangan"
              className="sdp-pressable inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-b-4 border-[#6EE7B7] bg-[#ECFDF5] text-[#047857]"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>

          {/* 2.5D Tilting Scale Graphic */}
          <div className="mt-1 flex flex-col items-center">
            <div
              style={{
                transform: reducedMotion ? undefined : `rotate(${tiltDeg}deg)`,
              }}
              className="flex w-52 items-center justify-between rounded-full border-2 border-[#92400E] bg-[#F59E0B] px-3 py-1.5 text-xs font-black text-white shadow-xs transition-transform duration-500"
            >
              <span>{challenge.leftItem.emoji} Kiri</span>
              <span className="h-3 w-3 rounded-full bg-white" />
              <span>Kanan {challenge.rightItem.emoji}</span>
            </div>
            <div className="h-6 w-4 rounded-b-lg border-x-2 border-b-2 border-[#78350F] bg-[#B45309]" />
            <div className="h-2.5 w-24 rounded-full bg-[#92400E]" />
          </div>
        </div>

        {/* Left vs Right Interactive Fruit Baskets */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-[#E2E8F0] bg-white/95 p-4 shadow-sm phone-landscape:col-span-7! phone-landscape:p-3!">
          {gentleNotice && !solved && (
            <div
              role="status"
              className="rounded-2xl border border-[#FDE68A] bg-[#FEF7E6] px-4 py-2 text-xs font-extrabold text-[#B45309]"
            >
              {gentleNotice}
            </div>
          )}

          <div className="grid w-full max-w-2xl grid-cols-2 gap-3.5 sm:gap-5">
            {(
              [
                {
                  side: 'left' as const,
                  count: challenge.leftCount,
                  item: challenge.leftItem,
                  label: 'Keranjang Kiri',
                },
                {
                  side: 'right' as const,
                  count: challenge.rightCount,
                  item: challenge.rightItem,
                  label: 'Keranjang Kanan',
                },
              ] as const
            ).map((bucket) => {
              const isCorrect = solved && correctSide === bucket.side;
              const isShaking = shakeChoice === bucket.side;
              return (
                <button
                  key={bucket.side}
                  type="button"
                  disabled={solved}
                  data-testid={`hitung-compare-${bucket.side}`}
                  onClick={() => handleComparePick(bucket.side)}
                  className={`sdp-pressable flex min-h-[146px] flex-col items-center justify-between gap-2 rounded-3xl border-2 border-b-[8px] p-4 shadow-sm transition-all sm:min-h-[180px] phone-landscape:min-h-[120px]! phone-landscape:p-2.5! ${
                    isCorrect
                      ? 'border-[#059669] bg-[#ECFDF5] text-[#047857]'
                      : 'border-[#CBD5E1] border-b-[#94A3B8] bg-white text-[#151B26] hover:border-[#10B981] hover:bg-[#ECFDF5]'
                  } ${isShaking ? 'translate-x-1.5 border-[#F59E0B] bg-[#FEF7E6]' : ''}`}
                >
                  <span className="text-xs font-extrabold uppercase tracking-wide text-[#5F6A7B]">
                    {bucket.label}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {Array.from({length: bucket.count}, (_, i) => (
                      <span
                        key={i}
                        className="text-2xl sm:text-3xl phone-landscape:text-xl!"
                        aria-hidden="true"
                      >
                        {bucket.item.emoji}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {isCorrect && <CheckCircle2 className="h-5 w-5 text-[#059669]" />}
                    <span className="font-display text-lg font-black tabular-nums">
                      {solved ? `${bucket.count} ${bucket.item.singular}` : 'Pilih Ini'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Sub-mode 3: Concrete Visual Addition / Subtraction with Subitizing Dice Pips
  const leftItems = Array.from({length: challenge.leftCount}, (_, i) => i);
  const rightItems = Array.from({length: challenge.rightCount}, (_, i) => i);

  return (
    <div
      data-testid="calistung-hitung-station"
      className="flex min-h-0 flex-1 flex-col gap-3 phone-landscape:grid! phone-landscape:grid-cols-12! phone-landscape:gap-2.5!"
    >
      <div className="flex shrink-0 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-[#A7F3D0] bg-white/95 p-4 text-center shadow-sm phone-landscape:col-span-6! phone-landscape:p-3!">
        <div className="flex w-full items-center justify-between gap-2">
          <div className="min-w-0 text-left">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#047857]">
                Wahana Hitung · Kebun Angka
              </span>
              {challenge.sourceLabel && (
                <span className="rounded-md bg-[#ECFAF8] px-2 py-0.5 text-[10px] font-extrabold text-[#0F766E]">
                  {challenge.sourceLabel}
                </span>
              )}
            </div>
            <h3 className="font-display text-lg font-black text-[#151B26] sm:text-2xl phone-landscape:text-base!">
              {challenge.prompt}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onSpeakText(challenge.ttsSpeakText)}
            aria-label="Dengarkan soal hitung"
            className="sdp-pressable inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-b-4 border-[#6EE7B7] bg-[#ECFDF5] text-[#047857]"
          >
            <Volume2 className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
          <div className="flex max-w-[180px] flex-wrap justify-center gap-1 rounded-xl bg-white p-2 shadow-2xs">
            {leftItems.map((i) => (
              <span key={`l-${i}`} className="text-2xl sm:text-3xl" aria-hidden="true">
                {challenge.item.emoji}
              </span>
            ))}
          </div>

          <span className="font-display text-3xl font-black text-[#1B4FD8]">
            {challenge.operator}
          </span>

          <div
            className={`flex max-w-[180px] flex-wrap justify-center gap-1 rounded-xl bg-white p-2 shadow-2xs ${
              challenge.operator === '-' ? 'opacity-55 line-through' : ''
            }`}
          >
            {rightItems.map((i) => (
              <span key={`r-${i}`} className="text-2xl sm:text-3xl" aria-hidden="true">
                {challenge.item.emoji}
              </span>
            ))}
          </div>

          <span className="font-display text-3xl font-black text-[#0F766E]">
            = {solved ? challenge.answer : '?'}
          </span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-[#E2E8F0] bg-white/95 p-4 shadow-sm phone-landscape:col-span-6! phone-landscape:p-3!">
        {gentleNotice && !solved && (
          <div
            role="status"
            className="rounded-2xl border border-[#FDE68A] bg-[#FEF7E6] px-4 py-2 text-xs font-extrabold text-[#B45309]"
          >
            {gentleNotice}
          </div>
        )}

        <div className="grid w-full max-w-lg grid-cols-2 gap-4">
          {challenge.options.map((num) => {
            const isCorrect = solved && num === challenge.answer;
            const isShaking = shakeChoice === num;
            return (
              <button
                key={num}
                type="button"
                disabled={solved}
                data-testid={`hitung-choice-${num}`}
                onClick={() => handleArithmeticPick(num)}
                className={`sdp-pressable relative flex items-center justify-between gap-2 rounded-3xl border-2 border-b-[7px] px-5 py-3 font-display shadow-sm transition-all ${
                  childTouchZone ? 'min-h-[84px]' : 'min-h-[74px]'
                } phone-landscape:min-h-[60px]! ${
                  isCorrect
                    ? 'border-[#059669] bg-[#ECFDF5] text-[#047857]'
                    : 'border-[#CBD5E1] border-b-[#94A3B8] bg-white text-[#151B26] hover:border-[#10B981] hover:bg-[#ECFDF5]'
                } ${isShaking ? 'translate-x-1.5 border-[#F59E0B] bg-[#FEF7E6]' : ''}`}
              >
                <div className="flex items-center gap-2">
                  {isCorrect && <CheckCircle2 className="h-6 w-6 text-[#059669]" />}
                  <span className="text-3xl font-black tabular-nums sm:text-4xl">
                    {num}
                  </span>
                </div>
                {renderDicePips(num)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
