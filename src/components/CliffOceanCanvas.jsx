import { useEffect, useRef } from 'react';

const FRAME_COUNT = 8;
const FRAME_INTERVAL_MS = 250; // Calm ~4 fps hand-inked woodcut rhythm
const INK = '#0a0c10';
const PAPER = '#f2ede1';

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Shared physical wave field so the ocean hatches, breaking crests, foam swirls,
 * and empty rowboat pitch/heave stay 100% locked across all 8 loop frames.
 */
function sampleOceanField(x, depthNorm, w, phase) {
  const nx = x / Math.max(1, w);
  const amp = 2.0 + Math.pow(depthNorm, 1.38) * 14.0;
  const swellA = Math.sin(nx * 10.2 + depthNorm * 9.5 - phase);
  const swellB = Math.sin(nx * 18.5 - depthNorm * 13.5 - phase * 2.0 + 1.1) * 0.45;
  const chop = Math.cos(nx * 30.0 + depthNorm * 18.0 + phase) * 0.22;
  const combined = (swellA + swellB + chop) / 1.67;
  return {
    dy: combined * amp,
    crest: combined,
  };
}

function strokeInkSegment(ctx, x0, y0, x1, y1, width, alpha, rand, boilAmp = 0.5) {
  const mx = (x0 + x1) * 0.5 + (rand() - 0.5) * boilAmp * 1.4;
  const my = (y0 + y1) * 0.5 + (rand() - 0.5) * boilAmp * 1.4;
  ctx.strokeStyle = `rgba(10, 12, 16, ${alpha})`;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx, my, x1, y1);
  ctx.stroke();
}

/**
 * Subtle organic cumulus contour clouds in the #024d95 blue sky (kept clear of top-left copy).
 */
function drawWoodcutClouds(ctx, layout, phase, rand) {
  const { w, h, horizonY, clipL, clipR } = layout;
  const drift = Math.sin(phase) * 8;

  const cloudDefs = [
    { x: w * 0.56 + drift, y: horizonY * 0.68, scale: Math.min(w * 0.14, 150) },
    { x: w * 0.83 - drift * 0.6, y: horizonY * 0.46, scale: Math.min(w * 0.12, 130) },
    { x: w * 0.4 + drift * 0.4, y: horizonY * 0.82, scale: Math.min(w * 0.08, 90) },
  ];

  ctx.save();
  cloudDefs.forEach((c) => {
    // Sculpted scalloped cloud crown without overlapping circle wireframes
    const pts = [
      [-0.7, 0.2],
      [-0.56, 0.04],
      [-0.36, -0.03],
      [-0.18, -0.22],
      [0.06, -0.28],
      [0.28, -0.14],
      [0.48, -0.02],
      [0.66, 0.14],
      [0.74, 0.22],
    ];
    ctx.strokeStyle = 'rgba(242, 237, 225, 0.42)';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.x + pts[0][0] * c.scale, c.y + pts[0][1] * c.scale);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const mx = c.x + (p0[0] + p1[0]) * 0.5 * c.scale - 3;
      const my = c.y + (p0[1] + p1[1]) * 0.5 * c.scale - 7 * (i % 2 === 1 ? 1.3 : 0.7);
      ctx.quadraticCurveTo(
        mx + (rand() - 0.5) * 1.2,
        my + (rand() - 0.5) * 1.2,
        c.x + p1[0] * c.scale,
        c.y + p1[1] * c.scale
      );
    }
    ctx.stroke();

    // Subtle dark stippled shadow hatch along bottom rim
    for (let i = 0; i < 6; i++) {
      const hx = c.x + (-0.42 + i * 0.16) * c.scale;
      const hy = c.y + (0.14 + (i % 2) * 0.04) * c.scale;
      strokeInkSegment(ctx, hx, hy, hx + 11, hy + (rand() - 0.5), 0.75, 0.34, rand, 0.25);
    }
  });

  // Gentle horizontal horizon-band ink hatch in lower sky
  const skyBandTop = Math.max(26, horizonY - h * 0.07);
  for (let y = skyBandTop; y < horizonY - 2; y += 5.5) {
    const rowAlpha = 0.07 + ((y - skyBandTop) / Math.max(1, horizonY - skyBandTop)) * 0.1;
    let x = clipL + rand() * 34;
    while (x < clipR - 14) {
      const segLen = 20 + rand() * 64;
      if (rand() > 0.4) {
        const j = (rand() - 0.5) * 0.7;
        strokeInkSegment(ctx, x, y + j, Math.min(x + segLen, clipR), y + j, 0.7, rowAlpha, rand, 0.25);
      }
      x += segLen + 18 + rand() * 32;
    }
  }
  ctx.restore();
}

/**
 * Monochrome woodcut ocean stretching seamlessly behind the cliff across the full width
 * so there is never an empty blank paper strip behind Bob or the cliff headland.
 */
function drawMonochromeOcean(ctx, layout, phase, rand) {
  const { clipL, clipR, clipB, horizonY, w, h, cliffWallAtY } = layout;
  const oceanH = clipB - horizonY;

  ctx.fillStyle = PAPER;
  ctx.fillRect(clipL, horizonY, clipR - clipL, oceanH);

  // Perspective wave rows span the full ocean width behind the cliff polygon
  const rowCount = w < 760 ? 40 : 52;
  for (let r = 0; r < rowCount; r++) {
    const t = r / (rowCount - 1);
    const depth = Math.pow(t, 1.62);
    const baseY = horizonY + depth * oceanH;

    // Draw full-width near horizon/ledge depth; clip left of cliff base further down for speed
    const maxWaterX = baseY < horizonY + oceanH * 0.22 ? clipR : Math.min(clipR, cliffWallAtY(baseY) + 28);
    if (maxWaterX <= clipL + 8) continue;

    const stepX = 15 + depth * 14;
    const strokeW = 0.7 + depth * 1.95;
    let prevX = clipL;
    let prevY = baseY + sampleOceanField(prevX, depth, w, phase).dy;

    for (let x = clipL + stepX; x <= maxWaterX + stepX; x += stepX) {
      const cx = Math.min(x, maxWaterX);
      const sample = sampleOceanField(cx, depth, w, phase);
      const cy = baseY + sample.dy + (rand() - 0.5) * 0.6;

      const inTrough = sample.crest < 0.24 + Math.sin(depth * 13 - phase) * 0.14;
      if (inTrough || depth < 0.14) {
        const inkAlpha = depth < 0.1 ? 0.84 : Math.min(0.94, 0.58 + (0.38 - sample.crest) * 0.52);
        const wScaled = strokeW * (0.76 + Math.max(0, -sample.crest) * 0.82);
        strokeInkSegment(ctx, prevX, prevY, cx, cy, wScaled, inkAlpha, rand, 0.42);

        if (sample.crest < -0.16 && depth > 0.18 && rand() < 0.78) {
          strokeInkSegment(
            ctx,
            prevX + 2,
            prevY + 2.1 + depth * 1.8,
            cx - 1,
            cy + 2.3 + depth * 1.8,
            strokeW * 0.66,
            0.78,
            rand,
            0.35
          );
        }
      }

      prevX = cx;
      prevY = cy;
    }

    // Breaking whitecap ridges across foreground swells
    if (depth > 0.42 && r % 3 === 0) {
      const waveLeft = clipL + w * 0.02;
      const waveRight = Math.max(waveLeft + 30, maxWaterX - 8);
      const bandShift = Math.sin(phase + depth * 4.2) * 15;
      ctx.strokeStyle = 'rgba(10, 12, 16, 0.86)';
      ctx.lineWidth = 1.1 + depth * 0.9;
      ctx.beginPath();
      let started = false;
      for (let x = waveLeft; x < waveRight; x += 13) {
        const s = sampleOceanField(x + bandShift, depth, w, phase);
        if (s.crest > 0.33) {
          const y = baseY + s.dy - 1.5;
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        } else if (started) {
          ctx.stroke();
          ctx.beginPath();
          started = false;
        }
      }
      if (started) ctx.stroke();
    }
  }

  // Natural craggy reef rocks + swirling white foam near foreground surf (left of cliff base)
  const surfBaseX = cliffWallAtY(clipB - oceanH * 0.22);
  const surfRocks = [
    { rx: surfBaseX - w * 0.19, ry: horizonY + oceanH * 0.63, rw: w * 0.036, rh: h * 0.018, seed: 1 },
    { rx: surfBaseX - w * 0.095, ry: horizonY + oceanH * 0.69, rw: w * 0.044, rh: h * 0.022, seed: 2 },
    { rx: surfBaseX - w * 0.24, ry: horizonY + oceanH * 0.81, rw: w * 0.034, rh: h * 0.019, seed: 3 },
  ];

  surfRocks.forEach((rk, idx) => {
    const pulse = Math.sin(phase + idx * 1.4);
    // Bright lacy white surf collar around rock base
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 4.2 + pulse * 1.4;
    ctx.beginPath();
    ctx.ellipse(rk.rx, rk.ry + 2, rk.rw * (1.28 + pulse * 0.08), rk.rh * 1.25, 0.04, 0, Math.PI * 2);
    ctx.stroke();

    // Jagged rocky outline (craggy multi-point contour, not a flat hexagon)
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(rk.rx - rk.rw * 1.05, rk.ry + rk.rh * 0.35);
    ctx.lineTo(rk.rx - rk.rw * 0.78, rk.ry - rk.rh * 0.25);
    ctx.lineTo(rk.rx - rk.rw * 0.42, rk.ry - rk.rh * 0.82);
    ctx.lineTo(rk.rx - rk.rw * 0.08, rk.ry - rk.rh * 0.56);
    ctx.lineTo(rk.rx + rk.rw * 0.22, rk.ry - rk.rh * 0.94);
    ctx.lineTo(rk.rx + rk.rw * 0.64, rk.ry - rk.rh * 0.38);
    ctx.lineTo(rk.rx + rk.rw * 1.02, rk.ry + rk.rh * 0.38);
    ctx.quadraticCurveTo(rk.rx, rk.ry + rk.rh * 0.52, rk.rx - rk.rw * 1.05, rk.ry + rk.rh * 0.35);
    ctx.closePath();
    ctx.fill();

    // Exposed rock ridge highlight & wet ink ripples
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(rk.rx - rk.rw * 0.35, rk.ry - rk.rh * 0.55);
    ctx.lineTo(rk.rx - rk.rw * 0.08, rk.ry - rk.rh * 0.26);
    ctx.moveTo(rk.rx + rk.rw * 0.14, rk.ry - rk.rh * 0.68);
    ctx.lineTo(rk.rx + rk.rw * 0.48, rk.ry - rk.rh * 0.22);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(10, 12, 16, 0.82)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(rk.rx, rk.ry + rk.rh * 0.36, rk.rw * (1.35 + pulse * 0.14), rk.rh * (0.64 + pulse * 0.08), 0, 0.12, Math.PI - 0.12);
    ctx.stroke();
  });

  // Full-width crisp inked horizon dividing #024d95 sky from black-and-white ocean
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(clipL, horizonY);
  ctx.lineTo(clipR, horizonY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(10, 12, 16, 0.65)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(clipL, horizonY + 2.5);
  ctx.lineTo(clipR, horizonY + 2.5);
  ctx.stroke();
}

/**
 * Tiny empty dry-brush wooden rowboat in mid-ocean, scaled to ocean expanse & rocking with wave slope.
 */
function drawEmptyBoat(ctx, layout, phase, rand) {
  const { w, clipB, horizonY } = layout;
  const oceanH = clipB - horizonY;
  const boatDepth = 0.25;
  const baseX = layout.isPortrait ? w * 0.25 : w * 0.27;
  const baseY = horizonY + oceanH * boatDepth;

  const boatLen = Math.max(34, Math.min(130, Math.min(w * 0.042, oceanH * 0.13)));
  const boatH = boatLen * 0.34;

  const sL = sampleOceanField(baseX - boatLen * 0.5, boatDepth, w, phase);
  const sC = sampleOceanField(baseX, boatDepth, w, phase);
  const sR = sampleOceanField(baseX + boatLen * 0.5, boatDepth, w, phase);

  const boatY = baseY + sC.dy * 0.92 - boatH * 0.22;
  const boatX = baseX + Math.sin(phase) * 3.0;
  const slopeAngle = Math.atan2(sR.dy - sL.dy, boatLen) * 1.15;

  ctx.save();
  ctx.translate(boatX, boatY);
  ctx.rotate(slopeAngle);

  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(-boatLen * 0.54, -boatH * 0.32);
  ctx.quadraticCurveTo(0, -boatH * 0.05, boatLen * 0.54, -boatH * 0.44);
  ctx.quadraticCurveTo(boatLen * 0.46, boatH * 0.48, boatLen * 0.16, boatH * 0.52);
  ctx.quadraticCurveTo(-boatLen * 0.22, boatH * 0.54, -boatLen * 0.42, boatH * 0.22);
  ctx.closePath();
  ctx.fill();

  // Empty shaded interior bench
  ctx.fillStyle = 'rgba(10, 12, 16, 0.22)';
  ctx.beginPath();
  ctx.moveTo(-boatLen * 0.46, -boatH * 0.26);
  ctx.quadraticCurveTo(0, -boatH * 0.44, boatLen * 0.46, -boatH * 0.36);
  ctx.quadraticCurveTo(0, -boatH * 0.04, -boatLen * 0.46, -boatH * 0.26);
  ctx.fill();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(-boatLen * 0.06, -boatH * 0.22, boatLen * 0.12, boatH * 0.1, -0.06, 0, Math.PI * 2);
  ctx.fill();

  const strokes = [
    [-0.53, -0.32, 0.0, -0.45, 0.52, -0.43, 1.4],
    [-0.55, -0.3, 0.02, -0.02, 0.54, -0.44, 2.15],
    [-0.46, -0.08, 0.02, 0.22, 0.44, -0.04, 1.05],
    [-0.44, 0.2, -0.04, 0.54, 0.36, 0.42, 2.4],
    [0.36, 0.42, 0.49, 0.02, 0.54, -0.46, 2.25],
    [-0.54, -0.33, -0.5, -0.05, -0.43, 0.22, 2.0],
  ];

  strokes.forEach(([x0, y0, cx, cy, x1, y1, lw]) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 * boatLen, y0 * boatH);
    ctx.quadraticCurveTo(
      cx * boatLen + (rand() - 0.5) * 0.5,
      cy * boatH + (rand() - 0.5) * 0.4,
      x1 * boatLen,
      y1 * boatH
    );
    ctx.stroke();
  });

  ctx.restore();
  ctx.save();
  ctx.translate(boatX, boatY + boatH * 0.58);
  for (let i = 0; i < 6; i++) {
    const ry = i * 2.4;
    const rLen = boatLen * (1.15 - i * 0.13) + Math.sin(phase + i * 1.1) * 4;
    const rxOff = Math.cos(phase + i) * 3;
    strokeInkSegment(
      ctx,
      -rLen * 0.5 + rxOff,
      ry,
      rLen * 0.5 + rxOff,
      ry + (rand() - 0.5) * 0.7,
      Math.max(0.85, 2.0 - i * 0.22),
      0.88 - i * 0.08,
      rand,
      0.35
    );
  }
  ctx.restore();
}

function drawInkGull(ctx, x, y, scale, wingPhase, bankRad, rand) {
  const flap = Math.sin(wingPhase);
  const elbowBend = Math.cos(wingPhase) * 0.2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bankRad);
  ctx.scale(scale, scale);

  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.quadraticCurveTo(-13, -10 * flap - 4, -24, -14 * flap + 2);
  ctx.lineTo(-14, -3 * flap + 3.5);
  ctx.lineTo(0, 2);
  ctx.lineTo(14, -3 * flap + 3);
  ctx.lineTo(25, -13 * flap + 2);
  ctx.quadraticCurveTo(13, -9 * flap - 3.5, 2, -0.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-1.5, 0);
  ctx.quadraticCurveTo(-11, -11 * flap - 2.5 + elbowBend * 6, -24, -14 * flap + 2);
  ctx.moveTo(1.5, -0.2);
  ctx.quadraticCurveTo(12, -10 * flap - 2.5 + elbowBend * 6, 25, -13 * flap + 2);
  ctx.stroke();

  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-22, -13 * flap + 2.5);
  ctx.quadraticCurveTo(-12, -4 * flap + 3.5, -2, 1.8);
  ctx.moveTo(23, -12 * flap + 2.5);
  ctx.quadraticCurveTo(13, -4 * flap + 3.5, 2, 1.8);
  ctx.stroke();

  for (let f = -18; f <= 18; f += 5) {
    if (Math.abs(f) < 4) continue;
    const t = Math.abs(f) / 24;
    const wy = -12 * t * flap + (rand() - 0.5) * 0.5;
    strokeInkSegment(ctx, f, wy, f * 0.92, wy + 2.8, 0.82, 0.85, rand, 0.2);
  }

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0.5, 0.8, 4.2, 1.9, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-3.2, 0.2);
  ctx.lineTo(-7.2, 0.9);
  ctx.lineTo(-3.2, 1.8);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(4.0, 0.8);
  ctx.lineTo(9.0, 0.0);
  ctx.lineTo(8.3, 2.7);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawSeagulls(ctx, layout, frameIdx, rand, layer = 'far') {
  const { w, h, clipL, horizonY, cliffWallAtY, minDim } = layout;
  const phase = (frameIdx / FRAME_COUNT) * Math.PI * 2;
  const gullBase = Math.max(0.75, Math.min(2.15, minDim / 820));

  if (layer === 'far') {
    const slots = 5;
    for (let i = 0; i < slots; i++) {
      const u = (i + frameIdx / FRAME_COUNT) / slots;
      const gx = clipL - 28 * gullBase + u * (w * 0.64);
      const gy = horizonY * (0.76 + Math.sin(u * Math.PI * 1.4) * 0.14) + Math.sin(u * Math.PI * 4 + phase) * 4.5 * gullBase;
      const scale = gullBase * (0.55 + u * 0.24);
      const wingPhase = phase + i * 1.35;
      const bank = -0.08 + Math.cos(u * Math.PI * 2) * 0.11;
      drawInkGull(ctx, gx, gy, scale, wingPhase, bank, rand);
    }
    return;
  }

  // Surf-skimming gulls restricted strictly over open ocean/surf (left of the cliff face)
  const surfSlots = 4;
  for (let i = 0; i < surfSlots; i++) {
    const u = (i + frameIdx / FRAME_COUNT) / surfSlots;
    const waveDepth = 0.6 - Math.sin(u * Math.PI) * 0.13;
    const baseY = horizonY + (h - horizonY) * waveDepth;
    const maxSurfX = cliffWallAtY(baseY) - 42 * gullBase;
    const gx = maxSurfX - u * Math.max(220, maxSurfX - clipL + 42 * gullBase);
    const waveLift = sampleOceanField(gx, waveDepth, w, phase).dy * 0.45;
    const swoopY = baseY + waveLift - (16 + Math.sin(u * Math.PI * 2.5) * 14) * gullBase;
    const scale = gullBase * (0.85 + Math.sin(u * Math.PI) * 0.34);
    const wingPhase = phase + i * 1.7 + 0.5;
    const bank = 0.12 - Math.cos(u * Math.PI * 2) * 0.12;
    drawInkGull(ctx, gx, swoopY, scale, wingPhase, bank, rand);
  }
}

/**
 * Right-side rugged woodcut cliff (dense organic rock ribs & cross-hatching without any flat geometric bar)
 * + Bob sitting naturally on the upper edge with casual t-shirt, trousers, and messy curly hair.
 */
function drawCliffAndBob(ctx, layout, phase, rand) {
  const { w, h, clipR, clipB, horizonY, cliffWallAtY, isPortrait, minDim } = layout;

  const ledgeX = isPortrait ? w * 0.55 : w * 0.565;
  const ledgeY = horizonY + (h - horizonY) * 0.13;
  const shoulderRightX = clipR;
  const shoulderRightY = ledgeY - h * 0.045;

  const stepX = ledgeX + (clipR - ledgeX) * 0.42;
  const stepY = ledgeY + (clipB - ledgeY) * 0.36;

  ctx.save();
  // 1. Main sunlit rocky headland polygon
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(ledgeX, ledgeY);
  ctx.lineTo(ledgeX + (clipR - ledgeX) * 0.18, ledgeY - 8);
  ctx.lineTo(ledgeX + (clipR - ledgeX) * 0.42, ledgeY - 6);
  ctx.lineTo(ledgeX + (clipR - ledgeX) * 0.72, ledgeY - 16);
  ctx.lineTo(shoulderRightX, shoulderRightY);
  ctx.lineTo(clipR, clipB);
  for (let y = clipB; y >= ledgeY; y -= 12) {
    ctx.lineTo(cliffWallAtY(y), y);
  }
  ctx.closePath();
  ctx.fill();

  // 2. Sculpted left vertical cliff face — textured with chiseled irregular dark rock columns (no solid trapezoid)
  ctx.beginPath();
  ctx.moveTo(ledgeX, ledgeY);
  ctx.lineTo(ledgeX + (clipR - ledgeX) * 0.27, ledgeY + 28);
  ctx.lineTo(stepX - 6, stepY);
  ctx.lineTo(stepX + 18, clipB);
  for (let y = clipB; y >= ledgeY; y -= 12) {
    ctx.lineTo(cliffWallAtY(y), y);
  }
  ctx.closePath();
  ctx.save();
  ctx.clip();

  // Jagged fractured ink rock flutes descending down the shadow face (matching ref 2 engraving texture)
  for (let x = cliffWallAtY(clipB) - 10; x < stepX + 26; x += 4.5) {
    const startY = ledgeY + (x - ledgeX) * 0.62 + (rand() - 0.5) * 10;
    if (startY >= clipB) continue;

    // Alternating deep shadow columns and bright carved limestone faces
    const normAcross = Math.max(0, (x - cliffWallAtY(clipB)) / Math.max(1, stepX - cliffWallAtY(clipB)));
    const ridgeWave = Math.sin(x * 0.085) + Math.cos(x * 0.21) * 0.5;
    const density = (normAcross < 0.34 || ridgeWave > 0.35) ? 0.92 : 0.62;

    for (let y = Math.max(ledgeY + 2, startY); y < clipB; y += 10 + rand() * 14) {
      const segH = 11 + rand() * 24;
      const inShadowPocket =
        Math.sin(x * 0.07 + y * 0.014) > 0.15 || (x < cliffWallAtY(y) + 18);
      if (inShadowPocket || rand() < density) {
        const lw = inShadowPocket ? 1.85 + rand() * 1.35 : 0.95 + rand() * 0.65;
        strokeInkSegment(ctx, x, y, x - 1.4, Math.min(clipB, y + segH), lw, 0.94, rand, 0.45);
      }
      // Cross-fracture horizontal rock shelf hatch
      if (rand() < 0.14) {
        strokeInkSegment(ctx, x - 5, y + segH * 0.4, x + 7, y + segH * 0.4 + 2, 1.1, 0.82, rand, 0.35);
      }
    }
  }
  ctx.restore();

  // 3. Lower foreground terraced cliff buttress on bottom right
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(stepX - 18, stepY);
  ctx.lineTo(stepX + 18, stepY - 12);
  ctx.lineTo(clipR, stepY - 22);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(stepX - 18, stepY);
  ctx.lineTo(stepX - 42, clipB);
  ctx.lineTo(clipR, clipB);
  ctx.lineTo(clipR, stepY - 22);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  for (let x = stepX - 38; x < clipR; x += 4.6) {
    for (let y = stepY + 4; y < clipB; y += 16 + rand() * 22) {
      const darkRib = x < stepX + 36 || Math.sin(x * 0.09 + y * 0.01) > 0.4;
      strokeInkSegment(
        ctx,
        x,
        y,
        x - 1.5,
        Math.min(clipB, y + 17 + rand() * 22),
        darkRib ? 2.15 : 1.05,
        darkRib ? 0.92 : 0.72,
        rand,
        0.45
      );
    }
  }
  ctx.restore();

  // 4. Sunlit top terrace cracks & horizontal strata markings
  for (let i = 0; i < 48; i++) {
    const t = rand();
    const sx = ledgeX + 16 + t * (clipR - ledgeX - 28);
    const sy = ledgeY + 5 + rand() * (stepY - ledgeY - 24);
    if (sy > ledgeY + (sx - ledgeX) * 0.36 + 22) continue;
    const len = 8 + rand() * 34;
    strokeInkSegment(ctx, sx, sy, Math.min(clipR - 4, sx + len), sy + (rand() - 0.5) * 3.5, 0.95 + rand() * 0.85, 0.82, rand, 0.38);
  }

  // Hand-drawn rocky edge contour along cliff lip and craggy face
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cliffWallAtY(clipB), clipB);
  for (let y = clipB - 12; y >= ledgeY; y -= 12) {
    ctx.lineTo(cliffWallAtY(y), y);
  }
  ctx.lineTo(ledgeX + (clipR - ledgeX) * 0.18, ledgeY - 8);
  ctx.lineTo(ledgeX + (clipR - ledgeX) * 0.42, ledgeY - 6);
  ctx.lineTo(ledgeX + (clipR - ledgeX) * 0.72, ledgeY - 16);
  ctx.lineTo(shoulderRightX, shoulderRightY);
  ctx.stroke();

  // ---------------------------------------------------------------------------
  // BOB SITTING ON THE CLIFF EDGE (natural ink anatomy + casual t-shirt, trousers, curly messy hair)
  // ---------------------------------------------------------------------------
  const scale = Math.max(0.66, Math.min(2.35, minDim / 780));
  const seatX = ledgeX + 38 * scale;
  const seatY = ledgeY + 3 * scale;
  const breath = Math.sin(phase) * 0.9;
  const footSway = Math.sin(phase - 0.6) * 1.4;
  const curlA = Math.sin(phase) * 1.9;
  const curlB = Math.cos(phase + 0.9) * 2.1;

  ctx.save();
  ctx.translate(seatX, seatY);
  ctx.scale(scale, scale);

  // Cast shadow on sunlit stone beside Bob
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(22, 3, 25, 3.4, 0.04, 0, Math.PI * 2);
  ctx.fill();

  // Far dangling leg in dark inked trousers
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-28, -2);
  ctx.quadraticCurveTo(-38, 12, -34 + footSway * 0.6, 36);
  ctx.lineTo(-25 + footSway * 0.6, 36);
  ctx.quadraticCurveTo(-24, 15, -16, 2);
  ctx.closePath();
  ctx.fill();

  // Near dangling leg in dark inked trousers + crisp knee/shin rim highlight
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.quadraticCurveTo(-34, 12, -29 + footSway, 42);
  ctx.lineTo(-18 + footSway, 42);
  ctx.quadraticCurveTo(-19, 16, -7, 3);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(-16, -1);
  ctx.quadraticCurveTo(-29, 12, -26 + footSway, 38);
  ctx.stroke();

  // Casual sneakers hanging over edge
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-35 + footSway * 0.6, 36);
  ctx.quadraticCurveTo(-43 + footSway * 0.6, 40, -39 + footSway * 0.6, 42);
  ctx.lineTo(-24 + footSway * 0.6, 42);
  ctx.lineTo(-25 + footSway * 0.6, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-30 + footSway, 42);
  ctx.quadraticCurveTo(-40 + footSway, 46, -36 + footSway, 48);
  ctx.lineTo(-18 + footSway, 48);
  ctx.lineTo(-18 + footSway, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Relaxed casual T-shirt torso leaning gently forward
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-17, 0);
  ctx.quadraticCurveTo(-20, -21 + breath, -12, -37 + breath);
  ctx.quadraticCurveTo(-3, -42 + breath, 7, -37 + breath);
  ctx.quadraticCurveTo(16, -23 + breath, 12, 1);
  ctx.quadraticCurveTo(0, 3.5, -17, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shirt crease shading along spine/underarm
  strokeInkSegment(ctx, 2, -25 + breath, 9, -4, 1.25, 0.85, rand, 0.25);
  strokeInkSegment(ctx, -7, -15 + breath, 6, -12 + breath, 1.0, 0.78, rand, 0.25);

  // Near arm resting casually forward on knee + sleeve hem
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(-5, -32 + breath);
  ctx.lineTo(1, -18 + breath);
  ctx.lineTo(-17, -7);
  ctx.lineTo(-21, -12);
  ctx.lineTo(-8, -21 + breath);
  ctx.lineTo(-11, -32 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-11, -24 + breath);
  ctx.lineTo(-2, -21 + breath);
  ctx.stroke();

  // Back hand resting on ledge
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(9, -29 + breath);
  ctx.quadraticCurveTo(18, -14, 21, 1);
  ctx.stroke();

  // Neck & tilted head gazing toward the sea & tiny boat (left)
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-6, -38 + breath);
  ctx.lineTo(-7, -47 + breath);
  ctx.lineTo(1, -47 + breath);
  ctx.lineTo(2, -38 + breath);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-3, -57 + breath, 8.8, 10.0, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle left-facing nose bridge & chin
  ctx.beginPath();
  ctx.moveTo(-11.0, -58 + breath);
  ctx.lineTo(-13.3, -55 + breath);
  ctx.lineTo(-10.8, -53.5 + breath);
  ctx.stroke();

  // Messy scalloped wavy hair crown & wind-tousled curls (organic curls, no spiky sticks)
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-10.5, -59 + breath);
  ctx.quadraticCurveTo(-15 + curlA * 0.4, -67 + breath, -7 + curlA * 0.25, -70 + breath);
  ctx.quadraticCurveTo(-3 + curlB * 0.4, -75 + breath, 4 + curlB * 0.4, -70 + breath);
  ctx.quadraticCurveTo(11 + curlA * 0.5, -72 + breath, 12 + curlA * 0.4, -63 + breath);
  ctx.quadraticCurveTo(14 + curlB * 0.45, -56 + breath, 9 + curlB * 0.35, -50 + breath);
  ctx.quadraticCurveTo(5, -45 + breath, 1, -46 + breath);
  ctx.quadraticCurveTo(0, -54 + breath, -2.5, -56 + breath);
  ctx.quadraticCurveTo(-7, -58 + breath, -10.5, -59 + breath);
  ctx.closePath();
  ctx.fill();

  // Soft curved wind-lifted curls along back of head/crown
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, -69 + breath);
  ctx.quadraticCurveTo(10 + curlA, -74 + breath, 14 + curlA, -68 + breath);
  ctx.moveTo(9, -62 + breath);
  ctx.quadraticCurveTo(15 + curlB, -63 + breath, 16 + curlB, -57 + breath);
  ctx.moveTo(-5, -69 + breath);
  ctx.quadraticCurveTo(-10 + curlA * 0.6, -74 + breath, -13 + curlA * 0.7, -69 + breath);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function buildSceneLayout(w, h) {
  const minDim = Math.min(w, h);
  const isPortrait = h > w;
  const pad = Math.round(Math.max(12, Math.min(36, minDim * 0.025)));
  const clipL = pad + 2;
  const clipT = pad + 2;
  const clipR = w - pad - 2;
  const clipB = h - pad - 2;
  const horizonY = isPortrait ? h * 0.44 : (h < 500 ? h * 0.46 : h * 0.42);

  const ledgeY = horizonY + (h - horizonY) * 0.13;
  const topWallX = isPortrait ? w * 0.55 : w * 0.565;
  const bottomWallX = isPortrait ? w * 0.39 : w * 0.42;

  const cliffWallAtY = (y) => {
    if (y <= ledgeY) return topWallX;
    const t = Math.min(1, (y - ledgeY) / Math.max(1, clipB - ledgeY));
    const base = topWallX + (bottomWallX - topWallX) * Math.pow(t, 0.85);
    const crag = Math.sin(t * Math.PI * 5.8) * (11 * (w / 1200)) + Math.cos(t * Math.PI * 12) * (4.5 * (w / 1200));
    return base + crag;
  };

  return {
    w,
    h,
    minDim,
    isPortrait,
    pad,
    clipL,
    clipT,
    clipR,
    clipB,
    horizonY,
    cliffWallAtY,
  };
}

/**
 * Viewport 5 full-stage 8-frame cel-animated pen-and-ink ocean, cliff, tiny empty boat,
 * Bob sitting on the edge, and skimming seagulls over the shared #024d95 blue background.
 * Defers offscreen frame baking until needed so cold initial load / Ctrl+Shift+R on VP1 stays instant.
 */
export default function CliffOceanCanvas({ active = false, canPreload = false }) {
  const canvasRef = useRef(null);
  const activeRef = useRef(active);
  const stateRef = useRef({
    w: 0,
    h: 0,
    dpr: 1,
    layout: null,
    frames: [],
    nextBakeIdx: 0,
    frameIdx: 0,
  });
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const st = stateRef.current;

    let bakeTimer = 0;
    let rafId = 0;
    let lastSwap = performance.now();

    const bakeSingleFrame = (idx) => {
      const { w, h, dpr, layout } = st;
      const off = document.createElement('canvas');
      off.width = w * dpr;
      off.height = h * dpr;
      const octx = off.getContext('2d');
      const rand = seededRandom(5017 + idx * 7919);
      const phase = (idx / FRAME_COUNT) * Math.PI * 2;

      octx.save();
      octx.scale(dpr, dpr);

      octx.beginPath();
      octx.rect(layout.clipL, layout.clipT, layout.clipR - layout.clipL, layout.clipB - layout.clipT);
      octx.clip();

      drawWoodcutClouds(octx, layout, phase, rand);
      drawMonochromeOcean(octx, layout, phase, rand);
      drawEmptyBoat(octx, layout, phase, rand);
      drawSeagulls(octx, layout, idx, rand, 'far');
      drawCliffAndBob(octx, layout, phase, rand);
      drawSeagulls(octx, layout, idx, rand, 'near');

      octx.restore();
      return off;
    };

    const drawCurrent = () => {
      const frame = st.frames[st.frameIdx];
      if (!frame) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frame, 0, 0);
      canvas.dataset.frame = String(st.frameIdx);
    };

    const initLayout = () => {
      st.w = window.innerWidth;
      st.h = window.innerHeight;
      st.dpr = Math.min(window.devicePixelRatio || 1, st.w > 1600 ? 1.2 : 1.35);
      canvas.width = st.w * st.dpr;
      canvas.height = st.h * st.dpr;
      st.layout = buildSceneLayout(st.w, st.h);
      st.frames = new Array(FRAME_COUNT).fill(null);
      st.nextBakeIdx = 0;
      st.frameIdx = 0;
    };

    const scheduleIdleBake = (delayMs = 45) => {
      window.clearTimeout(bakeTimer);
      if (st.nextBakeIdx >= FRAME_COUNT) return;
      bakeTimer = window.setTimeout(() => {
        if (st.frames.length === 0) initLayout();
        if (st.nextBakeIdx < FRAME_COUNT) {
          st.frames[st.nextBakeIdx] = bakeSingleFrame(st.nextBakeIdx);
          if (st.nextBakeIdx === 0) drawCurrent();
          st.nextBakeIdx += 1;
          scheduleIdleBake(activeRef.current ? 32 : 85);
        }
      }, delayMs);
    };

    // Wait cleanly past VP4's reveal (~3.1s) before idle background pre-baking VP5 frames
    if (canPreload && st.nextBakeIdx < FRAME_COUNT) {
      scheduleIdleBake(3100);
    }

    let resizeTimer = 0;
    const onResize = () => {
      if (st.frames.length === 0) return;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        initLayout();
        scheduleIdleBake(20);
      }, 160);
    };
    window.addEventListener('resize', onResize);

    const loop = (now) => {
      if (!document.hidden && activeRef.current) {
        if (st.frames.length === 0) {
          initLayout();
          st.frames[0] = bakeSingleFrame(0);
          st.nextBakeIdx = 1;
          drawCurrent();
          lastSwap = now;
          scheduleIdleBake(35);
        } else if (now - lastSwap >= FRAME_INTERVAL_MS) {
          const next = (st.frameIdx + 1) % FRAME_COUNT;
          if (st.frames[next]) {
            st.frameIdx = next;
            lastSwap = now;
            drawCurrent();
          }
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(bakeTimer);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [canPreload]);

  return (
    <canvas
      ref={canvasRef}
      className="vp5-scene-canvas"
      aria-label="Animated black-and-white ink drawing of a rocky cliff on the right with Bob sitting on the edge overlooking an ocean with waves, an empty boat, and seagulls"
    />
  );
}
