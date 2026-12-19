import React, {useEffect, useRef} from 'react';

export interface GameConfettiCanvasProps {
  /** Whether confetti celebration is active */
  active: boolean;
  /** Freezes confetti physics cleanly in place when teacher pauses */
  paused?: boolean;
  /** Completely disables particle canvas when Reduced Motion is ON */
  reducedMotion?: boolean;
  /** Optional custom palette; defaults to cheerful Indonesian school celebration colors */
  colors?: readonly string[];
  className?: string;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rotation: number;
  vRot: number;
  swayPhase: number;
  swaySpeed: number;
  colorIndex: number;
  opacity: number;
  shape: 'rect' | 'circle';
}

const DEFAULT_PALETTE = [
  '#DC2626', // Merah SD
  '#1D4ED8', // Biru Sekolah
  '#F59E0B', // Emas Prestasi
  '#10B981', // Hijau Lapangan
  '#FBBF24', // Kuning Cerah
  '#FFFFFF', // Putih Bersih
] as const;

const PARTICLE_COUNT = 64;

/**
 * Shared Lightweight 60fps Confetti Canvas (Core Game Utilities — reusable across 20+ games).
 * Uses a pre-allocated particle pool (zero GC per frame), clamped dt <= 0.05s,
 * pauses cleanly on `paused`, and renders nothing when `reducedMotion` is enabled.
 */
export const GameConfettiCanvas: React.FC<GameConfettiCanvasProps> = ({
  active,
  paused = false,
  reducedMotion = false,
  colors = DEFAULT_PALETTE,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (!active || reducedMotion) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(1, canvas.clientWidth);
    let height = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      if (!canvas) return;
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resizeCanvas);
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', resizeCanvas);
    }

    // Pre-allocate pooled particles once (Zero GC during animation frames)
    const pool: ConfettiParticle[] = Array.from(
      {length: PARTICLE_COUNT},
      (_, idx) => {
        const fromLeft = idx % 2 === 0;
        const spreadX = fromLeft
          ? width * (0.12 + Math.random() * 0.36)
          : width * (0.52 + Math.random() * 0.36);
        return {
          x: spreadX,
          y: -12 - Math.random() * height * 0.35,
          vx: (Math.random() - 0.5) * 95,
          vy: 58 + Math.random() * 115,
          w: 7 + Math.random() * 6,
          h: 4.5 + Math.random() * 4.5,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 5.2,
          swayPhase: Math.random() * Math.PI * 2,
          swaySpeed: 2.2 + Math.random() * 2.4,
          colorIndex: idx % colors.length,
          opacity: 0.92,
          shape: idx % 5 === 0 ? 'circle' : 'rect',
        };
      },
    );

    let rafId = 0;
    let lastTime = performance.now();

    const drawParticles = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = colors[p.colorIndex % colors.length];
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.36, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
        }
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      // Clamped dt <= 0.05s prevents jumpy bursts on tab switches
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (!pausedRef.current) {
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          p.swayPhase += p.swaySpeed * dt;
          p.x += (p.vx + Math.sin(p.swayPhase) * 34) * dt;
          p.y += p.vy * dt;
          p.vy = Math.min(p.vy + 75 * dt, 185);
          p.rotation += p.vRot * dt;

          // Wrap recycled particles softly from the top while celebration is active
          if (p.y > height + 16) {
            p.y = -12 - Math.random() * 28;
            p.x = width * (0.08 + Math.random() * 0.84);
            p.vy = 55 + Math.random() * 95;
          }
        }
      }

      drawParticles();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener('resize', resizeCanvas);
      }
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, reducedMotion, colors]);

  if (!active || reducedMotion) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      data-testid="shared-confetti-canvas"
      data-paused={paused ? 'true' : 'false'}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
};
