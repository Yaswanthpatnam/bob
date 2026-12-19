import { useEffect, useRef } from 'react';
import gsap from 'gsap';

// Interactive video links for "SOME OF MY WORK."
const WORK_COLLAGE_ITEMS = [
  {
    id: 'work-1',
    word: 'SOME',
    tone: 'black',
    rot: '-2.6deg',
    url: 'https://drive.google.com/file/d/1GiJqFoYuf_VQvKhh2sHWWXkL18pAGSeK/view?usp=sharing',
  },
  {
    id: 'work-2',
    word: 'OF',
    tone: 'maroon',
    rot: '2.1deg',
    url: 'https://drive.google.com/file/d/15aXuIB_KH00uwNPnX0SJY-lWRrLgJn2Y/view?usp=sharing',
  },
  {
    id: 'work-3',
    word: 'MY',
    tone: 'yellow',
    rot: '-1.8deg',
    url: 'https://drive.google.com/file/d/1CPo_9E2NsnRxjQpHZ3P59GELdRldHKiy/view?usp=sharing',
  },
  {
    id: 'work-4',
    word: 'WORK.',
    tone: 'dark-cream',
    rot: '1.6deg',
    url: 'https://drive.google.com/file/d/1ReHi9Kkwez2ZaTIcb8ETzQTGacpNIqcw/view?usp=sharing',
  },
];

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildRoughTornPolygon(x, y, w, h, seed) {
  const rand = seededRandom(seed);
  const pts = [];
  const step = 9;

  for (let px = x; px <= x + w; px += step) {
    const notch = rand() < 0.14 ? (rand() - 0.5) * 11 : (rand() - 0.5) * 5.2;
    pts.push([px, y + notch]);
  }
  for (let py = y; py <= y + h; py += step) {
    const notch = rand() < 0.14 ? (rand() - 0.5) * 11 : (rand() - 0.5) * 5.6;
    pts.push([x + w + notch, py]);
  }
  for (let px = x + w; px >= x; px -= step) {
    const wave = Math.sin((px - x) * 0.032) * 4.5;
    const notch = rand() < 0.16 ? (rand() - 0.5) * 13 : (rand() - 0.5) * 6.0;
    pts.push([px, y + h + wave + notch]);
  }
  for (let py = y + h; py >= y; py -= step) {
    const notch = rand() < 0.14 ? (rand() - 0.5) * 11 : (rand() - 0.5) * 5.4;
    pts.push([x + notch, py]);
  }
  return pts;
}

function tracePoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function drawCreaseLine(ctx, x0, y0, x1, y1, lightSide = 1) {
  // Shadow side of physical paper fold
  ctx.strokeStyle = 'rgba(92, 86, 74, 0.22)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  // Sharp fold ridge highlight
  ctx.strokeStyle = 'rgba(255, 253, 246, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0 + lightSide * 2, y0 + lightSide * 1.5);
  ctx.lineTo(x1 + lightSide * 2, y1 + lightSide * 1.5);
  ctx.stroke();
}

function drawTapeStrip(ctx, cx, cy, w, h, angleRad, seed) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  const pts = buildRoughTornPolygon(-w / 2, -h / 2, w, h, seed);
  tracePoly(ctx, pts);

  const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  grad.addColorStop(0, 'rgba(227, 206, 86, 0.90)');
  grad.addColorStop(0.5, 'rgba(208, 186, 64, 0.86)');
  grad.addColorStop(1, 'rgba(232, 212, 98, 0.90)');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(2, 16, 40, 0.28)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Crinkle highlights inside masking tape
  ctx.strokeStyle = 'rgba(255, 250, 212, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h * 0.15);
  ctx.lineTo(w * 0.28, h * 0.12);
  ctx.moveTo(-w * 0.22, h * 0.22);
  ctx.lineTo(w * 0.34, -h * 0.08);
  ctx.stroke();
  ctx.restore();
}

/**
 * Rustic, folded, torn-edge collage poster taped onto the #024d95 blue background.
 * Uses strictly yellow, maroon, black, and aged rustic off-white paper—zero subtext.
 * Hovering or clicking any torn word scrap lifts it out of its mask and opens the video.
 */
export default function WorkCollageBoard() {
  const sheetCanvasRef = useRef(null);
  const scrapRefs = useRef([]);

  useEffect(() => {
    const canvas = sheetCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const W = 460;
    const H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const padX = 28;
    const padY = 34;
    const sheetW = W - padX * 2;
    const sheetH = H - padY * 2;
    const tornPts = buildRoughTornPolygon(padX, padY, sheetW, sheetH, 8181);

    // 1. Soft physical drop shadow behind the torn paper sheet (native shadowBlur, faster than ctx.filter)
    ctx.save();
    tracePoly(ctx, tornPts);
    ctx.shadowColor = 'rgba(2, 16, 40, 0.48)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#e6e0d0';
    ctx.fill();
    ctx.restore();

    // 2. Clip inside rough torn paper polygon & paint rich rustic folded paper
    ctx.save();
    tracePoly(ctx, tornPts);
    ctx.clip();

    // Aged rustic rag-paper gradient
    const baseGrad = ctx.createLinearGradient(padX, padY, padX + sheetW, padY + sheetH);
    baseGrad.addColorStop(0, '#eee9dc');
    baseGrad.addColorStop(0.5, '#e6e0d0');
    baseGrad.addColorStop(1, '#dcd5c3');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    const rand = seededRandom(3091);

    // Mottled weathered paper stains & pulp grain
    for (let i = 0; i < 820; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const rx = 5 + rand() * 24;
      const ry = 4 + rand() * 16;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = rand() > 0.45 ? 'rgba(135, 125, 106, 0.085)' : 'rgba(255, 253, 245, 0.14)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fine rustic tooth specks + pressed paper fibers
    for (let i = 0; i < 5800; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const s = 0.7 + rand() * 1.4;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(110, 102, 88, 0.22)' : 'rgba(255, 253, 245, 0.34)';
      ctx.fillRect(x, y, s, s);
    }

    ctx.lineWidth = 0.65;
    for (let i = 0; i < 1100; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const ang = rand() * Math.PI * 2;
      const len = 3 + rand() * 9;
      ctx.strokeStyle = rand() > 0.48 ? 'rgba(118, 110, 96, 0.25)' : 'rgba(255, 254, 248, 0.36)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Physical paper fold facets (subtle light/shadow shift across fold lines!)
    // Horizontal center fold
    const midFoldY = padY + sheetH * 0.48;
    const lowerFacet = ctx.createLinearGradient(0, midFoldY, 0, midFoldY + 42);
    lowerFacet.addColorStop(0, 'rgba(85, 78, 66, 0.13)');
    lowerFacet.addColorStop(1, 'rgba(85, 78, 66, 0)');
    ctx.fillStyle = lowerFacet;
    ctx.fillRect(padX, midFoldY, sheetW, 42);
    drawCreaseLine(ctx, padX - 8, midFoldY, padX + sheetW + 8, midFoldY + 6, -1);

    // Vertical crease fold
    const vertFoldX = padX + sheetW * 0.44;
    drawCreaseLine(ctx, vertFoldX, padY - 8, vertFoldX - 8, padY + sheetH + 8, 1);

    // Top-right corner diagonal crease
    drawCreaseLine(ctx, padX + sheetW * 0.72, padY - 6, padX + sheetW + 6, padY + sheetH * 0.24, -1);

    // Subtle torn newsprint grid scrap pasted on right
    ctx.save();
    ctx.translate(padX + sheetW * 0.56, padY + sheetH * 0.16);
    ctx.rotate(0.03);
    ctx.strokeStyle = 'rgba(28, 30, 35, 0.16)';
    ctx.lineWidth = 0.8;
    const gw = 135;
    const gh = 210;
    for (let gx = 0; gx <= gw; gx += 12) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, gh);
      ctx.stroke();
    }
    for (let gy = 0; gy <= gh; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(gw, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle maroon torn accent scrap tucked at bottom-left
    ctx.save();
    const mPts = buildRoughTornPolygon(padX + 26, padY + sheetH - 130, 92, 92, 4911);
    tracePoly(ctx, mPts);
    ctx.fillStyle = 'rgba(111, 22, 31, 0.90)';
    ctx.fill();
    ctx.restore();

    // Inner torn-edge deckle wear & subtle blue-ink rub along perimeter
    ctx.strokeStyle = 'rgba(92, 85, 74, 0.34)';
    ctx.lineWidth = 4;
    tracePoly(ctx, tornPts);
    ctx.stroke();

    ctx.restore();

    // 3. Yellow masking tape strips physically sticking the rustic sheet to the blue wall!
    drawTapeStrip(ctx, W * 0.50, padY + 2, 76, 30, -0.08, 701);
    drawTapeStrip(ctx, padX + 12, padY + 20, 48, 22, -0.78, 702);
    drawTapeStrip(ctx, padX + sheetW - 14, padY + sheetH - 16, 52, 22, -0.68, 703);

    ctx.restore();
  }, []);

  const handleLiftEnter = (idx) => {
    const el = scrapRefs.current[idx];
    if (!el) return;
    gsap.to(el, {
      y: -16,
      scale: 1.09,
      rotation: 0,
      duration: 0.28,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  };

  const handleLiftLeave = (idx, baseRot) => {
    const el = scrapRefs.current[idx];
    if (!el) return;
    gsap.to(el, {
      y: 0,
      scale: 1,
      rotation: parseFloat(baseRot),
      duration: 0.34,
      ease: 'power2.inOut',
      overwrite: 'auto',
    });
  };

  const handleClick = (idx, baseRot) => {
    const el = scrapRefs.current[idx];
    if (!el) return;
    gsap
      .timeline()
      .to(el, { y: -22, scale: 1.12, rotation: 0, duration: 0.2, ease: 'power2.out' })
      .to(el, { y: -10, scale: 1.04, rotation: parseFloat(baseRot) * 0.4, duration: 0.25, ease: 'power2.inOut' });
  };

  return (
    <div className="collage-poster-wrap">
      <div className="collage-poster-stage">
        <canvas ref={sheetCanvasRef} className="collage-sheet-canvas" aria-hidden="true" />

        {/* 4 Interactive Torn Collage Scraps — ONLY "SOME OF MY WORK.", zero subtext */}
        <div className="collage-scraps-stack">
          {WORK_COLLAGE_ITEMS.map((item, idx) => (
            <div key={item.id} className={`collage-mask-slot slot-${idx + 1}`}>
              <a
                ref={(el) => {
                  scrapRefs.current[idx] = el;
                }}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`collage-scrap tone-${item.tone}`}
                style={{ transform: `rotate(${item.rot})` }}
                onMouseEnter={() => handleLiftEnter(idx)}
                onMouseLeave={() => handleLiftLeave(idx, item.rot)}
                onFocus={() => handleLiftEnter(idx)}
                onBlur={() => handleLiftLeave(idx, item.rot)}
                onClick={() => handleClick(idx, item.rot)}
                aria-label={`Open video: ${item.word}`}
              >
                <span className="collage-word">{item.word}</span>
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
