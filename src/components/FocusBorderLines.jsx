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
 * Smooth, slow-pulsing 4-border radial focus lines rendered on a high-DPI Canvas.
 * Moves continuously at full 60fps with reduced speed for a deliberate, hypnotic feel.
 */
export default function FocusBorderLines({ gustRef, active = true }) {
  const canvasRef = useRef(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let spikes = [];
    let w = 0;
    let h = 0;
    let dpr = 1;

    const buildSpikes = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;

      const isPortrait = h > w;
      const minDim = Math.min(w, h);
      const scaleDim = minDim / 900;
      const rand = seededRandom(40291);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rx = w * (isPortrait ? 0.47 : 0.35);
      const ry = h * (isPortrait ? 0.25 : 0.29);

      const list = [];
      const total = isPortrait ? 105 : 156;
      let angle = 0;

      for (let i = 0; i < total; i++) {
        const cluster = i % 3 === 0 ? 0.44 : 1.24;
        angle += ((Math.PI * 2) / total) * (0.42 + rand() * 1.15) * cluster;
        if (angle > Math.PI * 2) break;

        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const tx = cos !== 0 ? ((cos > 0 ? w : 0) - cx) / cos : 1e9;
        const ty = sin !== 0 ? ((sin > 0 ? h : 0) - cy) / sin : 1e9;
        const tOuter = Math.min(Math.abs(tx), Math.abs(ty)) + Math.max(44, minDim * 0.06);
        const tEllipse = 1 / Math.sqrt((cos * cos) / (rx * rx) + (sin * sin) / (ry * ry));
        const tInner = Math.max(tEllipse * ((isPortrait ? 0.88 : 0.82) + rand() * 0.3), tOuter * 0.48);

        list.push({
          angle,
          tOuter,
          tInner,
          halfBase: Math.max(2.2, (isPortrait ? 2.6 : 3.6) * scaleDim) + rand() * (rand() > 0.68 ? 11 * scaleDim : 6 * scaleDim),
          phase: rand() * Math.PI * 2,
          // Slow, smooth pulse speed (~3.5x slower than before)
          speed: 1.25 + rand() * 1.65,
          thrustAmp: minDim * (0.036 + rand() * 0.038),
          shakeAmp: 0.002 + rand() * 0.004,
        });
      }
      spikes = list;
    };

    buildSpikes();
    window.addEventListener('resize', buildSpikes);

    let rafId = 0;

    const drawFrame = (now) => {
      const gust = gustRef ? gustRef.current : 0;
      if (document.hidden || (!activeRef.current && gust > 0.995)) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      if (!activeRef.current && gust <= 0.005) {
        // Keep idle VP1 paused when another viewport is active
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      if (gust > 0.995) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      const t = now * 0.001;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5 - gust * h * 0.36;
      const alpha = Math.max(0, 1 - gust * 1.18);

      if (alpha > 0.01) {
        ctx.fillStyle = `rgba(5, 17, 36, ${0.93 * alpha})`;
        const motionScale = reducedMotion ? 0.6 : 1;

        for (let i = 0; i < spikes.length; i++) {
          const s = spikes[i];
          const speed = reducedMotion ? s.speed * 0.65 : s.speed;
          const surge =
            Math.sin(t * speed + s.phase) * 0.72 +
            Math.sin(t * (speed * 1.7) + s.phase * 2.1) * 0.28;

          // Smooth gentle sway instead of abrupt frame-jitter
          const sway = reducedMotion ? 0 : Math.sin(t * 2.2 + i * 1.37) * s.shakeAmp;
          const ang = s.angle + sway;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);

          const gustPush = gust * (w * 0.48);
          const innerR = s.tInner - surge * s.thrustAmp * motionScale + gustPush;
          const outerR = s.tOuter + gustPush * 0.6;

          if (innerR >= outerR) continue;

          const px = -sin;
          const py = cos;
          const widthPulse = s.halfBase * (0.86 + 0.24 * Math.abs(surge));

          const ox = cx + cos * outerR;
          const oy = cy + sin * outerR;
          const ix = cx + cos * innerR;
          const iy = cy + sin * innerR;

          ctx.beginPath();
          ctx.moveTo(ox + px * widthPulse, oy + py * widthPulse);
          ctx.lineTo(ix, iy);
          ctx.lineTo(ox - px * widthPulse, oy - py * widthPulse);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', buildSpikes);
    };
  }, [gustRef]);

  return <canvas ref={canvasRef} className="focus-border-canvas" aria-hidden="true" />;
}
