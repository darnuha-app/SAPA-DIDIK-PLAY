import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Check, Eye, RotateCcw, Sparkles, Volume2} from 'lucide-react';
import {numberToIndonesianWord} from './calistungBank';
import {calistungSfx} from './calistungSfx';
import {
  createTracingProgress,
  evaluateTracingPointerPoint,
  type TracingStrokeProgress,
  type TulisConnectDotsChallenge,
  type TulisTraceChallenge,
} from './engine';
import {
  renderTracingCanvas,
  spawnTracingSparkles,
  stepTracingParticles,
  type TracingParticle,
} from './tracingCanvas';

interface TulisStationProps {
  challenge: TulisTraceChallenge | TulisConnectDotsChallenge;
  childTouchZone: boolean;
  reducedMotion: boolean;
  onSpeakText: (text: string) => void;
  onChallengeCompleted: (hadGentleRetry: boolean) => void;
}

export const TulisStation: React.FC<TulisStationProps> = ({
  challenge,
  childTouchZone,
  reducedMotion,
  onSpeakText,
  onChallengeCompleted,
}) => {
  const {glyph} = challenge;
  const [progress, setProgress] = useState<TracingStrokeProgress>(() =>
    createTracingProgress(glyph),
  );
  const [canvasSize, setCanvasSize] = useState(320);
  const [demoActive, setDemoActive] = useState(true);
  const [gentleNudge, setGentleNudge] = useState<string | null>(null);
  const [hadRetry, setHadRetry] = useState(false);

  // Connect Dots state
  const [nextDotNum, setNextDotNum] = useState(1);
  const [dotsComplete, setDotsComplete] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<TracingStrokeProgress>(progress);
  progressRef.current = progress;

  const activePointerIdRef = useRef<number | null>(null);
  const particlesRef = useRef<TracingParticle[]>([]);
  const demoTimerRef = useRef<number>(0);
  const demoActiveRef = useRef<boolean>(demoActive);
  demoActiveRef.current = demoActive;

  const gentleOffPathRef = useRef<boolean>(false);
  const completedSentRef = useRef<boolean>(false);

  // Reset on challenge change
  useEffect(() => {
    const fresh = createTracingProgress(glyph);
    setProgress(fresh);
    progressRef.current = fresh;
    particlesRef.current = [];
    activePointerIdRef.current = null;
    completedSentRef.current = false;
    setHadRetry(false);
    setGentleNudge(null);
    setDemoActive(true);
    setNextDotNum(1);
    setDotsComplete(false);
    demoTimerRef.current = 0;

    if (challenge.kind === 'connect_dots') {
      onSpeakText(
        `Ayo hubungkan titik bintang satu per satu membentuk ${glyph.label}!`,
      );
    } else {
      onSpeakText(glyph.phoneticPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id]);

  // Responsive square canvas sizing across all 5 breakpoints + phone-landscape
  useEffect(() => {
    const measure = () => {
      const wrap = containerRef.current;
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const side = Math.floor(
        Math.max(195, Math.min(rect.width - 8, rect.height - 8, 450)),
      );
      setCanvasSize(side);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      const ro = new ResizeObserver(measure);
      ro.observe(containerRef.current);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // 60fps Canvas animation loop for Magic Tracing mode
  useEffect(() => {
    if (challenge.kind !== 'magic_trace') return;
    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (!reducedMotion) {
        stepTracingParticles(particlesRef.current, dtSec);
      } else {
        particlesRef.current.length = 0;
      }

      if (demoActiveRef.current) {
        demoTimerRef.current += dtSec * 0.55;
        if (demoTimerRef.current >= 1.15) {
          demoTimerRef.current = 0;
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const pixelSize = Math.round(canvasSize * dpr);
        if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
          canvas.width = pixelSize;
          canvas.height = pixelSize;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderTracingCanvas({
            ctx,
            size: canvasSize,
            glyph,
            progress: progressRef.current,
            particles: particlesRef.current,
            timeSec: now / 1000,
            demoActive: demoActiveRef.current,
            demoProgressNorm: Math.min(1, demoTimerRef.current),
            reducedMotion,
            gentleOffPath: gentleOffPathRef.current,
          });
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [canvasSize, challenge.kind, glyph, reducedMotion]);

  const finishGlyphCelebration = useCallback(
    (wasRetry: boolean) => {
      if (completedSentRef.current) return;
      completedSentRef.current = true;
      calistungSfx.playGiftOpen();
      if (!reducedMotion) {
        spawnTracingSparkles(particlesRef.current, 0.5, 0.5, 18, 1.5);
      }
      onSpeakText(`Bagus sekali! ${glyph.label}!`);
      window.setTimeout(() => {
        onChallengeCompleted(wasRetry);
      }, reducedMotion ? 650 : 1150);
    },
    [glyph.label, onChallengeCompleted, onSpeakText, reducedMotion],
  );

  const processPointerCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

    const res = evaluateTracingPointerPoint(glyph, progressRef.current, {
      x: normX,
      y: normY,
    });
    progressRef.current = res.progress;
    setProgress(res.progress);

    if (res.event === 'advanced') {
      gentleOffPathRef.current = false;
      setGentleNudge(null);
      if (!reducedMotion && Math.random() > 0.45) {
        spawnTracingSparkles(particlesRef.current, normX, normY, 2, 0.7);
      }
    } else if (res.event === 'stroke_completed') {
      gentleOffPathRef.current = false;
      setGentleNudge(null);
      calistungSfx.playStrokeSparkle();
      if (!reducedMotion) {
        spawnTracingSparkles(particlesRef.current, normX, normY, 10, 1.2);
      }
      setDemoActive(true);
      demoTimerRef.current = 0;
    } else if (res.event === 'glyph_completed') {
      gentleOffPathRef.current = false;
      setGentleNudge(null);
      finishGlyphCelebration(hadRetry);
    } else if (res.event === 'off_path') {
      if (!gentleOffPathRef.current) {
        gentleOffPathRef.current = true;
        setHadRetry(true);
        setGentleNudge('Ikuti jalur lebah pelan-pelan ya!');
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (progressRef.current.isGlyphComplete) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    setDemoActive(false);
    processPointerCoords(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    processPointerCoords(e.clientX, e.clientY);
  };

  const handlePointerEndOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
      gentleOffPathRef.current = false;
    }
  };

  const handleReset = () => {
    const fresh = createTracingProgress(glyph);
    progressRef.current = fresh;
    setProgress(fresh);
    particlesRef.current = [];
    completedSentRef.current = false;
    setGentleNudge(null);
    setDemoActive(true);
    setNextDotNum(1);
    setDotsComplete(false);
    demoTimerRef.current = 0;
  };

  const handleDotTap = (dotIndex: number) => {
    if (challenge.kind !== 'connect_dots' || dotsComplete) return;
    if (dotIndex === nextDotNum) {
      calistungSfx.playCountChime(dotIndex);
      setGentleNudge(null);
      onSpeakText(numberToIndonesianWord(dotIndex));
      if (dotIndex >= challenge.dots.length) {
        setDotsComplete(true);
        finishGlyphCelebration(hadRetry);
      } else {
        setNextDotNum(dotIndex + 1);
      }
    } else if (dotIndex > nextDotNum) {
      setHadRetry(true);
      calistungSfx.playGentleBoing();
      setGentleNudge(`Cari bintang angka ${nextDotNum} dulu ya!`);
      onSpeakText(`Cari angka ${numberToIndonesianWord(nextDotNum)} dulu!`);
    }
  };

  return (
    <div
      data-testid="calistung-tulis-station"
      className="flex min-h-0 flex-1 flex-col gap-2.5 phone-landscape:grid! phone-landscape:grid-cols-12! phone-landscape:gap-2.5!"
    >
      {/* Header / Left Exemplar Guide Card */}
      <div className="flex shrink-0 items-center justify-between gap-3 rounded-3xl border-2 border-[#FDE68A] bg-white/95 px-4 py-2.5 shadow-xs phone-landscape:col-span-4! phone-landscape:flex-col! phone-landscape:justify-center! phone-landscape:p-3! phone-landscape:text-center!">
        <button
          type="button"
          onClick={() => onSpeakText(glyph.phoneticPrompt)}
          className="sdp-pressable flex items-center gap-3 text-left phone-landscape:flex-col! phone-landscape:text-center!"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#F59E0B] bg-[#FFFBEB] font-display text-3xl font-black text-[#B45309] shadow-xs phone-landscape:h-16! phone-landscape:w-16! phone-landscape:text-4xl!">
            {glyph.char}
          </div>
          <div>
            {challenge.sourceContextLabel && (
              <span className="mb-0.5 inline-block rounded-md bg-[#ECFAF8] px-2 py-0.5 text-[10px] font-extrabold text-[#0F766E]">
                {challenge.sourceContextLabel}
              </span>
            )}
            <p className="font-display text-base font-extrabold text-[#151B26] sm:text-lg">
              {glyph.label} · {glyph.wordAssoc} {glyph.emoji}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-[#1B4FD8]">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {challenge.kind === 'connect_dots'
                  ? 'Hubungkan titik bintang berurutan'
                  : 'Ketuk untuk dengar suara'}
              </span>
            </p>
          </div>
        </button>

        {/* Progress indicator: strokes OR numbered dots */}
        {challenge.kind === 'magic_trace' ? (
          <div className="flex flex-col items-end gap-1 phone-landscape:items-center!">
            <div className="flex items-center gap-1.5">
              {glyph.strokes.map((_, idx) => {
                const done = progress.completedStrokes[idx];
                const active =
                  idx === progress.activeStrokeIndex && !progress.isGlyphComplete;
                return (
                  <span
                    key={`st-${idx}`}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black transition-transform ${
                      done
                        ? 'bg-[#10B981] text-white'
                        : active
                          ? 'scale-110 border-2 border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                          : 'bg-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    {done ? '✓' : idx + 1}
                  </span>
                );
              })}
            </div>
            <span className="text-[11px] font-bold text-[#5F6A7B]">
              Tarikan {Math.min(progress.activeStrokeIndex + 1, glyph.strokes.length)}/
              {glyph.strokes.length}
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-end gap-1 phone-landscape:items-center!">
            <span className="rounded-xl bg-[#FEF3C7] px-3 py-1 font-display text-xs font-black text-[#B45309]">
              Titik {Math.min(nextDotNum - (dotsComplete ? 0 : 1), challenge.dots.length)}/
              {challenge.dots.length}
            </span>
          </div>
        )}
      </div>

      {/* Center-Bottom Magic Canvas (Tracing OR Connect-the-Dots) + Action Bar */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-2 rounded-3xl border-2 border-[#DFDCD4] bg-white/95 p-2.5 shadow-sm phone-landscape:col-span-8! phone-landscape:p-2!">
        <div
          ref={containerRef}
          className="relative flex min-h-0 w-full flex-1 items-center justify-center"
        >
          <div
            style={{width: canvasSize, height: canvasSize}}
            className="relative overflow-hidden rounded-3xl border-4 border-[#93C5FD] border-b-[8px] border-b-[#3B82F6] bg-[#FFFDF7] shadow-md"
          >
            {challenge.kind === 'magic_trace' ? (
              <canvas
                ref={canvasRef}
                data-testid="tulis-tracing-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEndOrCancel}
                onPointerCancel={handlePointerEndOrCancel}
                style={{
                  width: canvasSize,
                  height: canvasSize,
                  touchAction: 'none',
                }}
                className="block cursor-crosshair select-none"
              />
            ) : (
              <div
                data-testid="tulis-connect-dots-board"
                className="relative h-full w-full select-none"
              >
                {/* Ruled Buku Garis Tiga + Rainbow Connector Beams SVG */}
                <svg
                  viewBox="0 0 100 100"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <line x1="6" y1="22" x2="94" y2="22" stroke="#CBD5E1" strokeDasharray="2 2" strokeWidth="0.6" />
                  <line x1="6" y1="50" x2="94" y2="50" stroke="#93C5FD" strokeDasharray="2 2" strokeWidth="0.7" />
                  <line x1="6" y1="78" x2="94" y2="78" stroke="#CBD5E1" strokeDasharray="2 2" strokeWidth="0.6" />

                  {/* Faint ghost guide lines */}
                  {challenge.dots.slice(1).map((dot, idx) => {
                    const prev = challenge.dots[idx];
                    return (
                      <line
                        key={`ghost-${dot.index}`}
                        x1={prev.x * 100}
                        y1={prev.y * 100}
                        x2={dot.x * 100}
                        y2={dot.y * 100}
                        stroke="#E2E8F0"
                        strokeDasharray="3 2"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {/* Connected rainbow segments */}
                  {challenge.dots.slice(1).map((dot, idx) => {
                    const prev = challenge.dots[idx];
                    const isLit = dotsComplete || dot.index < nextDotNum;
                    if (!isLit) return null;
                    return (
                      <line
                        key={`lit-${dot.index}`}
                        x1={prev.x * 100}
                        y1={prev.y * 100}
                        x2={dot.x * 100}
                        y2={dot.y * 100}
                        stroke="#F59E0B"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>

                {/* Tappable Numbered Star Checkpoints */}
                {challenge.dots.map((dot) => {
                  const connected = dotsComplete || dot.index < nextDotNum;
                  const isCurrent = !dotsComplete && dot.index === nextDotNum;
                  return (
                    <button
                      key={`dot-${dot.index}`}
                      type="button"
                      data-testid={`tulis-dot-${dot.index}`}
                      onClick={() => handleDotTap(dot.index)}
                      style={{
                        left: `${dot.x * 100}%`,
                        top: `${dot.y * 100}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className={`sdp-pressable absolute flex h-11 w-11 items-center justify-center rounded-full border-2 font-display text-base font-black shadow-md transition-transform sm:h-12 sm:w-12 ${
                        connected
                          ? 'border-[#059669] bg-[#10B981] text-white'
                          : isCurrent
                            ? 'scale-115 border-[#B45309] bg-[#FDE047] text-[#92400E] ring-4 ring-[#F59E0B]/35'
                            : 'border-[#93C5FD] bg-white text-[#1D4ED8]'
                      }`}
                    >
                      {connected ? '★' : dot.index}
                    </button>
                  );
                })}
              </div>
            )}

            {gentleNudge &&
              !(progress.isGlyphComplete || dotsComplete) && (
                <div className="pointer-events-none absolute inset-x-3 top-2.5 flex justify-center">
                  <span className="rounded-xl border border-[#FDE68A] bg-[#FEF7E6]/95 px-3 py-1 text-xs font-extrabold text-[#B45309] shadow-xs">
                    {gentleNudge}
                  </span>
                </div>
              )}

            {(progress.isGlyphComplete || dotsComplete) && (
              <div className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-[#6EE7B7] bg-[#ECFDF5]/95 px-4 py-1.5 text-sm font-black text-[#047857] shadow-sm">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Pelangi Selesai!</span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Ergonomic Tracing Controls */}
        <div className="flex w-full max-w-lg shrink-0 items-center justify-center gap-2.5 phone-landscape:gap-2!">
          <button
            type="button"
            data-testid="tulis-reset-btn"
            onClick={handleReset}
            className={`sdp-pressable inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#CBD5E1] bg-white px-3 text-xs font-extrabold text-[#3D4756] hover:bg-[#F8FAFC] sm:text-sm ${
              childTouchZone ? 'min-h-[56px]' : 'min-h-[48px]'
            } phone-landscape:min-h-[40px]!`}
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Ulangi</span>
          </button>

          {challenge.kind === 'magic_trace' && (
            <button
              type="button"
              data-testid="tulis-demo-btn"
              onClick={() => {
                setDemoActive(true);
                demoTimerRef.current = 0;
                onSpeakText('Lihat lebah pemandu bergerak ya!');
              }}
              className={`sdp-pressable inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#FCD34D] bg-[#FFFBEB] px-3 text-xs font-extrabold text-[#B45309] hover:bg-[#FEF3C7] sm:text-sm ${
                childTouchZone ? 'min-h-[56px]' : 'min-h-[48px]'
              } phone-landscape:min-h-[40px]!`}
            >
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Contoh Lebah</span>
            </button>
          )}

          <button
            type="button"
            data-testid="tulis-finish-btn"
            onClick={() => finishGlyphCelebration(hadRetry)}
            className={`sdp-pressable inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#059669] bg-[#10B981] px-3 text-xs font-extrabold text-white hover:bg-[#059669] sm:text-sm ${
              childTouchZone ? 'min-h-[56px]' : 'min-h-[48px]'
            } phone-landscape:min-h-[40px]!`}
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Lanjut</span>
          </button>
        </div>
      </div>
    </div>
  );
};
