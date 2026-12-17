import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { renderStoryFrame } from '../data/flipbookStory.js';

const TOTAL_FRAMES = 38;

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates an organic 4-side torn/deckled paper polygon matching the user's
 * torn-paper reference (never a perfect digital rectangle).
 */
function buildTornEdgePoints(x, y, w, h, seed) {
  const rand = seededRandom(seed);
  const pts = [];
  const step = 10;

  // Top edge (left -> right)
  for (let px = x; px <= x + w; px += step) {
    pts.push([px, y + (rand() - 0.5) * 3.8]);
  }
  // Right edge (top -> bottom)
  for (let py = y; py <= y + h; py += step) {
    pts.push([x + w + (rand() - 0.5) * 4.2, py]);
  }
  // Bottom edge (right -> left — slightly deeper natural tear like reference)
  for (let px = x + w; px >= x; px -= step) {
    const wave = Math.sin((px - x) * 0.04) * 3.2;
    pts.push([px, y + h + wave + (rand() - 0.5) * 5.2]);
  }
  // Left edge (bottom -> top)
  for (let py = y + h; py >= y; py -= step) {
    pts.push([x + (rand() - 0.5) * 4.0, py]);
  }
  return pts;
}

function tracePolygon(ctx, pts) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

/**
 * Creates a reusable offscreen fibrous white paper texture (matching the fibrous
 * feel of the user's paper reference, strictly in off-white + soft gray grain).
 */
function createWhitePaperPattern(w, h) {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');

  // Rich tactile white-to-ivory paper base
  const baseGrad = octx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, '#f4f2eb');
  baseGrad.addColorStop(0.55, '#efece3');
  baseGrad.addColorStop(1, '#e8e5db');
  octx.fillStyle = baseGrad;
  octx.fillRect(0, 0, w, h);

  const rand = seededRandom(5512);

  // 1. Multi-scale mottled fibrous tooth patches (inspired by rough handmade paper texture, in white/gray)
  for (let i = 0; i < 650; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 6 + rand() * 22;
    const ry = 4 + rand() * 16;
    octx.save();
    octx.translate(x, y);
    octx.rotate(rand() * Math.PI);
    octx.fillStyle = rand() > 0.45 ? 'rgba(176, 174, 165, 0.085)' : 'rgba(255, 255, 255, 0.14)';
    octx.beginPath();
    octx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    octx.fill();
    octx.restore();
  }

  // 2. Dense fine paper tooth grain
  for (let i = 0; i < 5200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 0.7 + rand() * 1.4;
    octx.fillStyle = rand() > 0.42 ? 'rgba(148, 146, 138, 0.21)' : 'rgba(255, 255, 255, 0.36)';
    octx.fillRect(x, y, s, s);
  }

  // 3. Cross-hatched pressed paper fibers & tiny organic pulp flecks
  octx.lineWidth = 0.65;
  for (let i = 0; i < 950; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const ang = rand() * Math.PI * 2;
    const len = 3 + rand() * 8;
    octx.strokeStyle = rand() > 0.48 ? 'rgba(140, 138, 130, 0.24)' : 'rgba(255, 255, 255, 0.38)';
    octx.beginPath();
    octx.moveTo(x, y);
    octx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    octx.stroke();
  }

  return off;
}

/**
 * Interactive 3/4 desk-perspective sturdy flipbook pad.
 * - Zero hint text: palpable stacked gray page thickness + subtle resting corner curl invite touch.
 * - Dragging upward (bottom -> top) flips through the 38 frames 1:1 with user motion.
 * - Stopping freezes on that exact frame; dragging down reverses.
 * - Releasing the scroll/thumb springs/flutters pages cleanly back to frame 0!
 */
export default function FlipbookPad({ active = true }) {
  const canvasRef = useRef(null);
  const framePosRef = useRef(0); // 0 .. 37
  const dragStateRef = useRef({ active: false, lastY: 0, startFrame: 0 });
  const returnTweenRef = useRef(null);
  const paperTexRef = useRef(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const W = 440;
    const H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    if (!paperTexRef.current) {
      paperTexRef.current = createWhitePaperPattern(W, H);
    }

    // Main torn sheet dimensions inside pad canvas
    const pageX = 48;
    const pageY = 74;
    const pageW = 326;
    const pageH = 420;
    const tornBasePts = buildTornEdgePoints(pageX, pageY, pageW, pageH, 4049);

    let rafId = 0;
    let renderedIdleOnce = false;

    const renderPad = (now) => {
      if (
        renderedIdleOnce &&
        (document.hidden || (!activeRef.current && !dragStateRef.current.active && framePosRef.current <= 0.01))
      ) {
        rafId = requestAnimationFrame(renderPad);
        return;
      }
      renderedIdleOnce = true;

      const pos = Math.max(0, Math.min(TOTAL_FRAMES - 1, framePosRef.current));
      const baseIdx = Math.floor(pos);
      const frac = pos - baseIdx;
      const nextIdx = Math.min(TOTAL_FRAMES - 1, baseIdx + 1);

      // Subtle natural bottom-right thumb-corner lift when idle at frame 0
      const idleBreath = pos < 0.02 && !dragStateRef.current.active
        ? 0.5 + 0.5 * Math.sin(now * 0.0024)
        : 0;
      const curlFrac = frac;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W, H);

      // 3/4 desk perspective drop shadow under the sturdy pad
      ctx.fillStyle = 'rgba(2, 18, 42, 0.45)';
      ctx.beginPath();
      ctx.roundRect(pageX + 18, pageY + 22, pageW + 10, pageH + 18, 6);
      ctx.fill();

      // Sturdy backing board (gray-charcoal edge showing beneath thick page stack)
      ctx.fillStyle = '#4f555f';
      ctx.beginPath();
      ctx.roundRect(pageX + 10, pageY + 12, pageW + 8, pageH + 14, 4);
      ctx.fill();

      // Visible thick stack of 38 paper pages in layered grays (bottom & right 3/4 perspective!)
      const remainingLayers = Math.max(6, Math.round((1 - pos / (TOTAL_FRAMES - 1)) * 22) + 8);
      for (let s = remainingLayers; s >= 1; s--) {
        const ox = s * 0.85;
        const oy = s * 0.95;
        const shade = 165 + Math.round((remainingLayers - s) * 3.1);
        ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade - 2})`;
        ctx.strokeStyle = 'rgba(105, 110, 118, 0.45)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.rect(pageX + ox, pageY + oy, pageW, pageH);
        ctx.fill();
        ctx.stroke();
      }

      // Active underlying white torn sheet (shows nextIdx when a page is mid-flip, or baseIdx at rest)
      const shownBehindIdx = frac > 0.02 ? nextIdx : baseIdx;
      ctx.save();
      tracePolygon(ctx, tornBasePts);
      ctx.clip();
      // Draw paper texture shifted subtly per page so each sheet feels distinct
      const sheetShiftX = ((shownBehindIdx * 17) % 24) - 12;
      const sheetShiftY = ((shownBehindIdx * 13) % 20) - 10;
      ctx.drawImage(paperTexRef.current, sheetShiftX, sheetShiftY);

      // Subtle warm-gray edge tooth inside the torn sheet
      ctx.strokeStyle = 'rgba(130, 128, 122, 0.25)';
      ctx.lineWidth = 3.5;
      tracePolygon(ctx, tornBasePts);
      ctx.stroke();

      // Draw stickman story scene on the sheet
      ctx.save();
      ctx.translate(pageX, pageY);
      renderStoryFrame(ctx, pageW, pageH, shownBehindIdx);
      ctx.restore();

      // Soft gray spine shadow near the top binding
      const topGrad = ctx.createLinearGradient(0, pageY, 0, pageY + 42);
      topGrad.addColorStop(0, 'rgba(90, 96, 104, 0.24)');
      topGrad.addColorStop(1, 'rgba(90, 96, 104, 0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(pageX - 10, pageY - 10, pageW + 20, 52);

      // Moving gray cast shadow swept upward as curling page lifts from bottom -> top
      if (curlFrac > 0.01) {
        const shadowY = pageY + pageH * (1 - curlFrac);
        const castGrad = ctx.createLinearGradient(0, shadowY - 24, 0, shadowY + 34);
        castGrad.addColorStop(0, 'rgba(60, 65, 74, 0)');
        castGrad.addColorStop(0.5, `rgba(60, 65, 74, ${0.22 * Math.sin(Math.min(1, curlFrac) * Math.PI * 0.85)})`);
        castGrad.addColorStop(1, 'rgba(60, 65, 74, 0.04)');
        ctx.fillStyle = castGrad;
        ctx.fillRect(pageX - 10, shadowY - 24, pageW + 20, 58);
      } else if (idleBreath > 0) {
        // Subtle bottom-right dog-ear corner shadow at rest
        const lift = 12 + idleBreath * 5;
        ctx.fillStyle = 'rgba(70, 75, 84, 0.22)';
        ctx.beginPath();
        ctx.moveTo(pageX + pageW - lift * 1.9, pageY + pageH + 2);
        ctx.lineTo(pageX + pageW + 2, pageY + pageH - lift * 1.6);
        ctx.lineTo(pageX + pageW + 2, pageY + pageH + 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Curling top sheet lifting from BOTTOM -> TOP (sleek asymmetric curl, never obscures center actor)
      if (curlFrac > 0.01) {
        const curlY = pageY + pageH * (1 - curlFrac);
        const foldThickness = 10 + Math.sin(curlFrac * Math.PI) * 24;
        const curlPeakY = Math.max(pageY + 4, curlY - foldThickness);

        // 1) Visible portion of the outgoing page (above the curl fold)
        ctx.save();
        ctx.beginPath();
        ctx.rect(pageX - 10, pageY - 10, pageW + 20, curlY - pageY + 10);
        ctx.clip();
        tracePolygon(ctx, tornBasePts);
        ctx.clip();
        // Draw paper texture shifted subtly per page so each sheet feels distinct
      const sheetShiftX = ((shownBehindIdx * 17) % 24) - 12;
      const sheetShiftY = ((shownBehindIdx * 13) % 20) - 10;
      ctx.drawImage(paperTexRef.current, sheetShiftX, sheetShiftY);

      // Subtle warm-gray edge tooth inside the torn sheet
      ctx.strokeStyle = 'rgba(130, 128, 122, 0.25)';
      ctx.lineWidth = 3.5;
      tracePolygon(ctx, tornBasePts);
      ctx.stroke();
        ctx.save();
        ctx.translate(pageX, pageY);
        renderStoryFrame(ctx, pageW, pageH, baseIdx);
        ctx.restore();
        ctx.restore();

        // 2) Sleek gray-shaded underside of the curled-up edge
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pageX - 1, curlY);
        ctx.quadraticCurveTo(pageX + pageW * 0.52, curlY - 6 * curlFrac, pageX + pageW + 3, curlY - 10 * curlFrac);
        ctx.lineTo(pageX + pageW + 7, curlPeakY - 6 * curlFrac);
        ctx.quadraticCurveTo(pageX + pageW * 0.52, curlPeakY + 4, pageX - 3, curlPeakY + 2);
        ctx.closePath();

        const curlGrad = ctx.createLinearGradient(0, curlPeakY, 0, curlY);
        curlGrad.addColorStop(0, '#cfd2d7');
        curlGrad.addColorStop(0.55, '#ebedf0');
        curlGrad.addColorStop(1, '#b6bbc4');
        ctx.fillStyle = curlGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 116, 126, 0.38)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      } else if (idleBreath > 0) {
        // Subtle curled bottom-right corner leaf at rest
        const lift = 12 + idleBreath * 5;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pageX + pageW - lift * 1.8, pageY + pageH);
        ctx.quadraticCurveTo(
          pageX + pageW - lift * 0.4,
          pageY + pageH - lift * 0.25,
          pageX + pageW,
          pageY + pageH - lift * 1.5
        );
        ctx.lineTo(pageX + pageW - lift * 1.15, pageY + pageH - lift * 1.05);
        ctx.closePath();
        const cornerGrad = ctx.createLinearGradient(
          pageX + pageW - lift * 1.8,
          pageY + pageH,
          pageX + pageW,
          pageY + pageH - lift * 1.5
        );
        cornerGrad.addColorStop(0, '#e3e4e7');
        cornerGrad.addColorStop(1, '#c3c7ce');
        ctx.fillStyle = cornerGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 116, 126, 0.35)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      }

      // Subtle dark/gray binder clips clamping the top edge
      const clipXs = [pageX + 64, pageX + pageW - 84];
      for (const cx of clipXs) {
        ctx.fillStyle = '#383d45';
        ctx.beginPath();
        ctx.roundRect(cx, pageY - 12, 22, 18, 2);
        ctx.fill();
        ctx.strokeStyle = '#8b919b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx + 11, pageY - 14, 6, Math.PI, 0);
        ctx.stroke();
      }

      // Crinkled yellow masking-tape sticker angled across the top center (from user's photo!)
      ctx.save();
      ctx.translate(pageX + pageW * 0.49, pageY - 2);
      ctx.rotate(-0.24);
      const tapeW = 68;
      const tapeH = 82;
      const tapePts = buildTornEdgePoints(-tapeW / 2, -tapeH / 2, tapeW, tapeH, 9201);
      tracePolygon(ctx, tapePts);
      const tapeGrad = ctx.createLinearGradient(-tapeW / 2, -tapeH / 2, tapeW / 2, tapeH / 2);
      tapeGrad.addColorStop(0, 'rgba(227, 206, 86, 0.92)');
      tapeGrad.addColorStop(0.48, 'rgba(210, 188, 66, 0.88)');
      tapeGrad.addColorStop(1, 'rgba(232, 214, 102, 0.90)');
      ctx.fillStyle = tapeGrad;
      ctx.fill();

      // Subtle masking-tape crinkle highlights
      ctx.strokeStyle = 'rgba(255, 250, 210, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-24, -12);
      ctx.lineTo(18, 8);
      ctx.moveTo(-16, 18);
      ctx.lineTo(24, -4);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(renderPad);
    };

    rafId = requestAnimationFrame(renderPad);
    return () => {
      cancelAnimationFrame(rafId);
      if (returnTweenRef.current) returnTweenRef.current.kill();
    };
  }, []);

  const springBackToStart = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    if (returnTweenRef.current) returnTweenRef.current.kill();

    const proxy = { val: framePosRef.current };
    const dist = proxy.val;
    if (dist <= 0.05) {
      framePosRef.current = 0;
      return;
    }
    returnTweenRef.current = gsap.to(proxy, {
      val: 0,
      duration: Math.min(0.95, 0.28 + dist * 0.022),
      ease: 'power2.inOut',
      onUpdate: () => {
        framePosRef.current = proxy.val;
      },
    });
  };

  const handlePointerDown = (e) => {
    e.stopPropagation();
    if (returnTweenRef.current) returnTweenRef.current.kill();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      lastY: e.clientY,
      startFrame: framePosRef.current,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragStateRef.current.active) return;
    e.stopPropagation();
    const dy = dragStateRef.current.lastY - e.clientY; // dragging bottom -> top is positive
    dragStateRef.current.lastY = e.clientY;

    // ~7.5px upward drag per flipbook frame -> ~280px smooth thumb drag covers all 38 frames
    const next = framePosRef.current + dy / 7.5;
    framePosRef.current = Math.max(0, Math.min(TOTAL_FRAMES - 1, next));
  };

  const handlePointerUp = (e) => {
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    springBackToStart();
  };

  return (
    <div className="flipbook-desk-stage">
      <canvas
        ref={canvasRef}
        className="flipbook-pad-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        aria-label="Interactive 38-page stickman flipbook"
      />
    </div>
  );
}
