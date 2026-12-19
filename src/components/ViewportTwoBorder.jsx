import { useEffect, useRef } from 'react';

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Hand-drawn porous chalk border rendered on a high-DPI Canvas.
 * Driven directly by progressRef (0 -> 1) with zero React re-renders per frame.
 * All four sides draw live simultaneously with natural hand wobble, dry-brush
 * chalk speckles, and slight corner crossings matching the chalk paragraph style.
 */
export default function ViewportTwoBorder({ progressRef, active = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let w = 0;
    let h = 0;
    let dpr = 1;
    let strokes = [];
    let lastDrawn = -1;

    const buildHandDrawnSides = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;

      const rand = seededRandom(99173);
      const minDim = Math.min(w, h);
      const pad = Math.round(Math.max(12, Math.min(36, minDim * 0.025)));
      const over = Math.round(pad * 0.66);
      const strokeScale = Math.max(0.9, Math.min(1.55, minDim / 880));

      // Helper to generate organic chalk-dust particles along a slightly hand-wobbled segment
      const makeSide = (x0, y0, x1, y1, nx, ny) => {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const len = Math.hypot(dx, dy);
        const steps = Math.min(320, Math.max(75, Math.floor(len / 5)));
        const pts = [];

        const p1 = rand() * 10;
        const p2 = rand() * 10;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          // Gentle organic wrist wobble across the span
          const wobble =
            Math.sin(t * Math.PI * 5 + p1) * 1.9 +
            Math.sin(t * Math.PI * 13 + p2) * 0.85 +
            (rand() - 0.5) * 0.9;

          const x = x0 + dx * t + nx * wobble;
          const y = y0 + dy * t + ny * wobble;

          // Porous chalk skips + grain particles
          const gap = rand() < 0.08 ? 0.18 : 0.65 + rand() * 0.35;
          const size = (1.6 + rand() * 2.4) * strokeScale;
          const dustOffset = (rand() - 0.5) * 4.5;

          pts.push({ t, x, y, gap, size, dustOffset, hasDust: rand() < 0.45 });
        }
        return pts;
      };

      strokes = [
        // Top (left -> right)
        makeSide(pad - over, pad, w - pad + over, pad, 0, 1),
        // Right (top -> bottom)
        makeSide(w - pad, pad - over, w - pad, h - pad + over, -1, 0),
        // Bottom (right -> left)
        makeSide(w - pad + over, h - pad, pad - over, h - pad, 0, -1),
        // Left (bottom -> top)
        makeSide(pad, h - pad + over, pad, pad - over, 1, 0),
      ];
      lastDrawn = -1;
    };

    buildHandDrawnSides();
    window.addEventListener('resize', buildHandDrawnSides);

    let rafId = 0;

    const render = () => {
      if (!document.hidden) {
        const p = Math.max(0, Math.min(1, progressRef.current));
        if (Math.abs(p - lastDrawn) > 0.0005) {
          lastDrawn = p;
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, w, h);

          if (p > 0.005) {
            for (let s = 0; s < strokes.length; s++) {
              const pts = strokes[s];
              const maxIdx = Math.floor(p * (pts.length - 1));

              for (let i = 1; i <= maxIdx; i++) {
                const prev = pts[i - 1];
                const cur = pts[i];

                ctx.strokeStyle = `rgba(244, 242, 236, ${cur.gap * 0.88})`;
                ctx.lineWidth = cur.size;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(prev.x, prev.y);
                ctx.lineTo(cur.x, cur.y);
                ctx.stroke();

                if (cur.hasDust) {
                  ctx.fillStyle = `rgba(244, 242, 236, ${0.28 * cur.gap})`;
                  ctx.fillRect(
                    cur.x + (s % 2 === 1 ? cur.dustOffset : cur.dustOffset * 0.4),
                    cur.y + (s % 2 === 0 ? cur.dustOffset : cur.dustOffset * 0.4),
                    1.5,
                    1.5
                  );
                }
              }
            }
          }

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    render();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', buildHandDrawnSides);
    };
  }, [progressRef, active]);

  return <canvas ref={canvasRef} className="vp2-border-canvas" aria-hidden="true" />;
}
