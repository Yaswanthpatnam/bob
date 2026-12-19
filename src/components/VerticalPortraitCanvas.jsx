import { useEffect, useRef } from 'react';
import stripsData from '../data/portraitStrips.json';

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Draws an organic hand-drawn porous chalk line between (x0, y0) and (x1, y1),
 * matching the hand-drawn chalk border style.
 */
function drawHandDrawnChalkSegment(ctx, x0, y0, x1, y1, nx, ny, progress, seed, alpha) {
  if (progress <= 0.01 || alpha <= 0.01) return;
  const rand = seededRandom(seed);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const steps = Math.max(28, Math.floor(len / 3));
  const maxStep = Math.floor(progress * steps);

  const p1 = rand() * 10;
  const p2 = rand() * 10;

  let prevX = x0;
  let prevY = y0;

  for (let i = 1; i <= maxStep; i++) {
    const t = i / steps;
    const wobble =
      Math.sin(t * Math.PI * 5 + p1) * 2.4 +
      Math.sin(t * Math.PI * 13 + p2) * 1.15 +
      (rand() - 0.5) * 1.1;

    const x = x0 + dx * t + nx * wobble;
    const y = y0 + dy * t + ny * wobble;

    const gap = rand() < 0.13 ? 0.2 : 0.65 + rand() * 0.35;
    ctx.strokeStyle = `rgba(244, 242, 236, ${alpha * gap})`;
    ctx.lineWidth = 1.7 + rand() * 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(x, y);
    ctx.stroke();

    if (rand() < 0.45) {
      ctx.fillStyle = `rgba(244, 242, 236, ${alpha * 0.3})`;
      ctx.fillRect(x + (rand() - 0.5) * 4.5, y + (rand() - 0.5) * 4.5, 1.5, 1.5);
    }

    prevX = x;
    prevY = y;
  }
}

/**
 * Draws a small hand-sketched chalk knot/tassel at the end of the pull-thread.
 */
function drawHandDrawnBead(ctx, cx, cy, alpha) {
  if (alpha <= 0.02) return;
  const rand = seededRandom(3341);
  ctx.strokeStyle = `rgba(244, 242, 236, ${0.9 * alpha})`;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2.3; a += 0.35) {
    const r = 4.8 + (rand() - 0.5) * 1.6;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

/**
 * Vertical window-blind louver reveal with a hand-drawn chalk pull-thread on the left.
 */
export default function VerticalPortraitCanvas({ progressRef, active = true }) {
  const canvasRef = useRef(null);
  const detailImgRef = useRef(null);

  useEffect(() => {
    const img = new Image();
    img.src = `${import.meta.env.BASE_URL}portrait-detail.png`;
    img.onload = () => {
      detailImgRef.current = img;
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width: dataW, height: dataH, stepY, cols } = stripsData;

    const cordGutter = 46;
    const W = dataW + cordGutter;
    const H = dataH;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let rafId = 0;
    let lastDrawn = -1;

    const render = () => {
      const p = Math.max(0, Math.min(1, progressRef.current));
      if (Math.abs(p - lastDrawn) > 0.0005) {
        lastDrawn = p;
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, W, H);

        if (p > 0.005) {
          const appear = Math.min(1, p / 0.22);
          const pull = Math.max(0, Math.min(1, (p - 0.18) / 0.82));
          const easedPull = pull < 0.5 ? 2 * pull * pull : 1 - Math.pow(-2 * pull + 2, 2) / 2;

          // 1. Hand-drawn chalk top blind rail & downward pull-thread
          const railY = 58;
          const cordX = cordGutter * 0.56;

          drawHandDrawnChalkSegment(
            ctx,
            cordX - 8,
            railY,
            W - 38,
            railY,
            0,
            1,
            appear,
            5123,
            0.55 * appear
          );

          const startLen = H * 0.16;
          const endLen = H * 0.68;
          const cordBottomY = railY + startLen + easedPull * (endLen - startLen);
          const sway = Math.sin(pull * Math.PI * 3) * (1 - pull) * 5;

          drawHandDrawnChalkSegment(
            ctx,
            cordX,
            railY - 5,
            cordX + sway * 0.35,
            cordBottomY,
            1,
            0,
            1,
            8821,
            0.9 * appear
          );

          drawHandDrawnBead(ctx, cordX + sway * 0.35, cordBottomY + 6, appear);

          // 2. Vertical blind slats rotating open in sync with the downward pull
          const totalCols = cols.length;
          for (let c = 0; c < totalCols; c++) {
            const normIdx = c / (totalCols - 1);
            const delay = normIdx * 0.36;
            const localPull = Math.max(0, Math.min(1, (pull - delay) / (1 - delay)));
            const twist =
              localPull < 0.5
                ? 2 * localPull * localPull
                : 1 - Math.pow(-2 * localPull + 2, 2) / 2;

            const col = cols[c];
            const cx = cordGutter + col.x * dataW;
            const maxW = col.w * dataW;
            const ratios = col.r;

            const closedSlatW = 2.2 * appear;
            const midTurnSheen = Math.sin(twist * Math.PI) * 0.25;

            for (let i = 0; i < ratios.length; i++) {
              const r = ratios[i];
              const y = i * stepY;
              if (y < railY + 10) continue;

              const targetW = r > 0.05 ? r * maxW : 0;
              const slatW = closedSlatW * (1 - twist) + targetW * twist;
              if (slatW <= 0.15) continue;

              const slatAlpha =
                r > 0.05
                  ? appear * Math.min(1, 0.28 + twist * 0.72 + midTurnSheen)
                  : appear * Math.max(0, (1 - twist) * 0.26);

              if (slatAlpha <= 0.02) continue;

              ctx.fillStyle = `rgba(240, 239, 237, ${slatAlpha})`;
              ctx.fillRect(cx - slatW * 0.5, y, slatW, stepY + 0.35);
            }
          }

          // 3. Crisp facial detail highlights lock in as blinds finish opening
          if (detailImgRef.current && pull > 0.55) {
            const detailAlpha = Math.max(0, Math.min(1, (pull - 0.55) / 0.45));
            ctx.globalAlpha = detailAlpha * 0.92;
            ctx.drawImage(detailImgRef.current, cordGutter, 0, dataW, dataH);
            ctx.globalAlpha = 1;
          }
        }

        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, [progressRef, active]);

  return (
    <canvas
      ref={canvasRef}
      className="portrait-screenprint-canvas"
      aria-label="Vertical window-blind screenprint portrait of Yaswanth"
    />
  );
}
