import React, { useEffect, useRef } from 'react';

interface ConfettiCanvasProps {
  triggerKey: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  opacity: number;
}

const CONFETTI_COLORS = [
  '#f59e0b',
  '#10b981',
  '#6366f1',
  '#ec4899',
  '#0ea5e9',
  '#ef4444',
];

export const ConfettiCanvas: React.FC<ConfettiCanvasProps> = ({ triggerKey }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!triggerKey) return;
    if (typeof window === 'undefined') return;

    // Respect reduced motion preference
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particleCount = width < 640 ? 48 : 76;
    const particles: Particle[] = Array.from({ length: particleCount }, (_, i) => {
      const fromRight = i % 2 === 0;
      return {
        x: fromRight ? width * 0.85 : width * 0.15,
        y: height * 0.45,
        vx: (fromRight ? -1 : 1) * (2 + Math.random() * 6) + (Math.random() - 0.5) * 3,
        vy: -(5 + Math.random() * 8),
        size: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.24,
        opacity: 1,
      };
    });

    let rafId = 0;
    const startTime = performance.now();
    const maxDurationMs = 2600;

    const render = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed >= maxDurationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const fadeRatio = elapsed > 1800 ? 1 - (elapsed - 1800) / (maxDurationMs - 1800) : 1;

      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26; // gravity
        p.vx *= 0.992; // air drag
        p.rotation += p.vr;
        p.opacity = Math.max(0, fadeRatio);

        if (p.y < height + 30 && p.opacity > 0.02) {
          alive++;
          ctx.save();
          ctx.globalAlpha = p.opacity;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
          ctx.restore();
        }
      }

      if (alive > 0) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [triggerKey]);

  if (!triggerKey) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-50"
    />
  );
};
