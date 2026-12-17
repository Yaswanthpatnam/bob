/**
 * Procedural 38-frame (0..37) side-angle ink-and-gray storyboard renderer.
 * Tells the lifelong running story on white paper in pure black ink + gray depth:
 *   0-3   : Birth & survival (crawling on all fours)
 *   4-7   : First wobbly steps -> childhood run
 *   8-13  : School (ties backpack, races past poles & students)
 *   14-19 : College (books & flying exam pages, racing for grades)
 *   20-25 : Employment (briefcase sprint, overtaking commuters)
 *   26-30 : Settling (suit + briefcase, car & house silhouettes passing)
 *   31-34 : Running for children (smaller silhouettes behind him)
 *   35-37 : Old age & final fade into quiet horizon
 */

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function inkLine(ctx, x0, y0, x1, y1, width = 2.4, color = '#0b0d12', wobbleSeed = 1) {
  const rand = seededRandom(wobbleSeed);
  const mx = (x0 + x1) * 0.5 + (rand() - 0.5) * 1.6;
  const my = (y0 + y1) * 0.5 + (rand() - 0.5) * 1.6;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx, my, x1, y1);
  ctx.stroke();
}

function drawWorldEnvironment(ctx, W, H, frameIdx, scrollSpeed, stage) {
  const groundY = H * 0.77;
  const worldShift = (frameIdx * scrollSpeed) % 140;

  // Road horizon & subtle asphalt dashes
  inkLine(ctx, 18, groundY, W - 18, groundY, 2.0, 'rgba(20, 24, 30, 0.75)', 101 + frameIdx);
  ctx.strokeStyle = 'rgba(110, 118, 128, 0.45)';
  ctx.lineWidth = 1.4;
  for (let x = -worldShift; x < W - 20; x += 54) {
    if (x < 22) continue;
    ctx.beginPath();
    ctx.moveTo(x, groundY + 12);
    ctx.lineTo(Math.min(W - 22, x + 22), groundY + 12);
    ctx.stroke();
  }

  // Side-angle street poles rushing past right-to-left (from school onwards)
  if (stage >= 2 && frameIdx < 36) {
    for (let k = 0; k < 3; k++) {
      const poleX = W - ((frameIdx * scrollSpeed * 1.15 + k * 145) % (W + 80));
      if (poleX < 24 || poleX > W - 22) continue;
      inkLine(ctx, poleX, groundY, poleX, groundY - 128, 2.2, 'rgba(95, 102, 112, 0.55)', 300 + k);
      inkLine(ctx, poleX, groundY - 126, poleX + 14, groundY - 122, 1.8, 'rgba(95, 102, 112, 0.5)', 350 + k);
    }
  }

  // Gray silhouettes of passing people being overtaken (school -> employment)
  if (stage >= 2 && stage <= 4) {
    const crowdX = W - ((frameIdx * scrollSpeed * 1.38 + 40) % (W + 60));
    if (crowdX > 28 && crowdX < W - 28) {
      const cScale = stage === 2 ? 0.78 : 0.92;
      const gy = groundY;
      ctx.strokeStyle = 'rgba(128, 134, 142, 0.55)';
      ctx.fillStyle = 'rgba(128, 134, 142, 0.55)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(crowdX, gy - 68 * cScale, 7.5 * cScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(crowdX, gy - 60 * cScale);
      ctx.lineTo(crowdX - 2, gy - 26 * cScale);
      ctx.lineTo(crowdX - 10, gy);
      ctx.moveTo(crowdX - 2, gy - 26 * cScale);
      ctx.lineTo(crowdX + 8, gy);
      ctx.moveTo(crowdX, gy - 50 * cScale);
      ctx.lineTo(crowdX + 10, gy - 34 * cScale);
      ctx.stroke();
    }
  }

  // Settle stage (frames 26-30): Car & House outlines zipping past in gray background
  if (stage === 5) {
    const objShift = (frameIdx - 26) * 52;
    // House silhouette
    const hx = W - 65 - objShift * 0.55;
    if (hx > 30 && hx < W - 30) {
      ctx.strokeStyle = 'rgba(105, 112, 122, 0.6)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(hx - 24, groundY - 46, 48, 46);
      ctx.beginPath();
      ctx.moveTo(hx - 30, groundY - 46);
      ctx.lineTo(hx, groundY - 72);
      ctx.lineTo(hx + 30, groundY - 46);
      ctx.closePath();
      ctx.stroke();
    }
    // Car silhouette
    const cx = W - 15 - objShift * 0.85;
    if (cx > 35 && cx < W - 25) {
      ctx.strokeStyle = 'rgba(90, 96, 106, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 26, groundY - 8);
      ctx.lineTo(cx - 22, groundY - 22);
      ctx.lineTo(cx - 8, groundY - 32);
      ctx.lineTo(cx + 12, groundY - 32);
      ctx.lineTo(cx + 24, groundY - 20);
      ctx.lineTo(cx + 28, groundY - 8);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 14, groundY - 7, 6, 0, Math.PI * 2);
      ctx.arc(cx + 15, groundY - 7, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Wind speed-shear lines trailing behind the runner
  if (frameIdx >= 4 && frameIdx < 37) {
    const rand = seededRandom(700 + frameIdx * 17);
    const windCount = stage >= 2 ? 6 : 3;
    for (let i = 0; i < windCount; i++) {
      const wy = groundY - 20 - rand() * 88;
      const wx1 = W * 0.42 - rand() * 55;
      const wx0 = wx1 - (26 + rand() * 48);
      inkLine(ctx, Math.max(20, wx0), wy, wx1, wy, 1.35, 'rgba(90, 96, 106, 0.55)', 900 + i + frameIdx);
    }
  }
}

function drawRunnerSideProfile(ctx, W, H, frameIdx) {
  const groundY = H * 0.77;
  const cx = W * 0.46;

  // Phase 0 (0-3): Birth -> Crawling on all fours
  if (frameIdx <= 3) {
    const crawlPhase = frameIdx * 1.4;
    const bounce = Math.sin(crawlPhase) * 2;
    const bx = cx - 22 + frameIdx * 10;
    const by = groundY - 14 + bounce;

    // Spine horizontal
    inkLine(ctx, bx - 18, by, bx + 14, by - 4, 2.8, '#0b0d12', frameIdx + 10);
    // Baby head looking right
    ctx.strokeStyle = '#0b0d12';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(bx + 22, by - 8, 9, 0, Math.PI * 2);
    ctx.stroke();

    // 4 crawling limbs alternating
    const legA = Math.sin(crawlPhase) * 9;
    const legB = -legA;
    inkLine(ctx, bx + 12, by - 2, bx + 14 + legA, groundY, 2.2, '#0b0d12', frameIdx + 20);
    inkLine(ctx, bx + 10, by - 2, bx + 8 + legB, groundY, 2.2, '#444a54', frameIdx + 21);
    inkLine(ctx, bx - 16, by, bx - 18 + legB, groundY, 2.2, '#0b0d12', frameIdx + 22);
    inkLine(ctx, bx - 14, by, bx - 12 + legA, groundY, 2.2, '#444a54', frameIdx + 23);
    return;
  }

  // Phase 7 end (frame 37): Final stillness / fading horizon
  if (frameIdx === 37) {
    ctx.globalAlpha = 0.28;
    inkLine(ctx, cx - 10, groundY - 38, cx + 18, groundY - 38, 2.2, '#3c424c', 999);
    ctx.beginPath();
    ctx.arc(cx + 26, groundY - 38, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }

  // Compute life stage parameters (Frames 4..36)
  let heightScale = 0.72;
  let lean = 0.24;
  let strideSpeed = 1.15;
  let stage = 1; // 1: toddler, 2: school, 3: college, 4: employment, 5: suit/settle, 6: children, 7: elderly

  if (frameIdx <= 7) {
    stage = 1;
    heightScale = 0.68 + (frameIdx - 4) * 0.04;
    lean = frameIdx === 4 ? 0.06 : 0.26;
    strideSpeed = 1.1;
  } else if (frameIdx <= 13) {
    stage = 2; // School + backpack
    heightScale = 0.85;
    lean = 0.34;
    strideSpeed = 1.35;
  } else if (frameIdx <= 19) {
    stage = 3; // College + flying papers
    heightScale = 0.96;
    lean = 0.38;
    strideSpeed = 1.48;
  } else if (frameIdx <= 25) {
    stage = 4; // Employment + briefcase
    heightScale = 1.02;
    lean = 0.35;
    strideSpeed = 1.45;
  } else if (frameIdx <= 30) {
    stage = 5; // Suit + settle
    heightScale = 1.04;
    lean = 0.32;
    strideSpeed = 1.38;
  } else if (frameIdx <= 34) {
    stage = 6; // Children
    heightScale = 1.0;
    lean = 0.36;
    strideSpeed = 1.25;
  } else {
    stage = 7; // Elderly
    heightScale = 0.92;
    lean = 0.46;
    strideSpeed = 0.85;
  }

  const phase = frameIdx * strideSpeed;
  const bounce = Math.abs(Math.sin(phase)) * (stage === 7 ? 3 : 7);
  const torsoLen = 38 * heightScale;
  const thighLen = 23 * heightScale;
  const shinLen = 23 * heightScale;
  const upperArm = 18 * heightScale;
  const foreArm = 17 * heightScale;

  const hipX = cx;
  const hipY = groundY - (thighLen + shinLen) * 0.86 - bounce;

  const shoulderX = hipX + Math.sin(lean) * torsoLen;
  const shoulderY = hipY - Math.cos(lean) * torsoLen;

  const headX = shoulderX + Math.sin(lean * 0.7) * 14 * heightScale;
  const headY = shoulderY - Math.cos(lean * 0.7) * 14 * heightScale;

  // Background leg & arm in dark gray for crisp side-angle depth
  const drawLeg = (angOffset, color) => {
    const swing = Math.sin(phase + angOffset) * (stage === 7 ? 0.55 : 0.92);
    const kneeX = hipX + Math.sin(swing + 0.22) * thighLen;
    const kneeY = hipY + Math.cos(swing + 0.22) * thighLen;
    const bend = Math.max(0.15, -Math.cos(phase + angOffset) * 0.85 + 0.45);
    const footX = kneeX + Math.sin(swing - bend) * shinLen;
    const footY = Math.min(groundY, kneeY + Math.cos(swing - bend) * shinLen);

    inkLine(ctx, hipX, hipY, kneeX, kneeY, 3.0, color, 400 + frameIdx);
    inkLine(ctx, kneeX, kneeY, footX, footY, 2.7, color, 420 + frameIdx);
    // Foot stroke
    inkLine(ctx, footX, footY, footX + 7 * heightScale, footY, 2.5, color, 440 + frameIdx);
  };

  const drawArm = (angOffset, color, holdBriefcase = false) => {
    const swing = holdBriefcase ? -0.18 + Math.sin(phase) * 0.14 : Math.sin(phase + angOffset) * 0.9;
    const elbowX = shoulderX + Math.sin(swing - 0.1) * upperArm;
    const elbowY = shoulderY + Math.cos(swing - 0.1) * upperArm;
    const handX = elbowX + Math.sin(swing + (holdBriefcase ? 0.1 : 1.05)) * foreArm;
    const handY = elbowY + Math.cos(swing + (holdBriefcase ? 0.1 : 1.05)) * foreArm;

    inkLine(ctx, shoulderX, shoulderY, elbowX, elbowY, 2.5, color, 500 + frameIdx);
    inkLine(ctx, elbowX, elbowY, handX, handY, 2.3, color, 520 + frameIdx);

    if (holdBriefcase) {
      ctx.fillStyle = '#0b0d12';
      ctx.strokeStyle = '#0b0d12';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(handX - 9, handY + 2, 18, 12);
      ctx.fillRect(handX - 9, handY + 2, 18, 12);
      // Handle
      ctx.beginPath();
      ctx.moveTo(handX - 4, handY + 2);
      ctx.lineTo(handX - 4, handY - 2);
      ctx.lineTo(handX + 4, handY - 2);
      ctx.lineTo(handX + 4, handY + 2);
      ctx.stroke();
    }
    return { handX, handY };
  };

  // Children trailing behind in stage 6 (Frames 31-34)
  if (stage === 6) {
    const childX = hipX - 48;
    const cp = phase + 0.8;
    const cy = groundY - 26 - Math.abs(Math.sin(cp)) * 4;
    ctx.strokeStyle = 'rgba(40, 44, 52, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(childX + 6, cy - 22, 6, 0, Math.PI * 2);
    ctx.stroke();
    inkLine(ctx, childX, cy, childX + 5, cy - 16, 2, '#282c34', frameIdx + 610);
    inkLine(ctx, childX, cy, childX + Math.sin(cp) * 11, groundY, 1.9, '#282c34', frameIdx + 611);
    inkLine(ctx, childX, cy, childX - Math.sin(cp) * 11, groundY, 1.9, '#5e646e', frameIdx + 612);
  }

  // Far-side limbs (gray depth)
  drawLeg(Math.PI, '#525864');
  drawArm(0, '#525864', false);

  // School backpack (Stage 2)
  if (stage === 2) {
    ctx.fillStyle = '#1d2129';
    ctx.beginPath();
    ctx.roundRect(
      shoulderX - 15,
      shoulderY + 2,
      13,
      20,
      3
    );
    ctx.fill();
  }

  // Torso (Suit silhouette in Stage 5, thick ink line otherwise)
  if (stage === 5) {
    ctx.fillStyle = '#0b0d12';
    ctx.beginPath();
    ctx.moveTo(shoulderX - 5, shoulderY - 2);
    ctx.lineTo(shoulderX + 6, shoulderY);
    ctx.lineTo(hipX + 7, hipY + 3);
    ctx.lineTo(hipX - 6, hipY + 2);
    ctx.closePath();
    ctx.fill();
  } else {
    inkLine(ctx, hipX, hipY, shoulderX, shoulderY, 3.4, '#0b0d12', 600 + frameIdx);
  }

  // Head
  ctx.fillStyle = '#f5f3ee';
  ctx.strokeStyle = '#0b0d12';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(headX, headY, 9.5 * heightScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // College flying exam sheets (Stage 3)
  if (stage === 3) {
    for (let s = 0; s < 2; s++) {
      const px = shoulderX - 24 - s * 22 - ((frameIdx % 3) * 6);
      const py = shoulderY - 10 + s * 14;
      ctx.strokeStyle = '#1c2028';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(px, py, 10, 12);
    }
  }

  // Near-side limbs (pure black ink)
  drawLeg(0, '#0b0d12');
  const frontHand = drawArm(Math.PI, '#0b0d12', stage === 4 || stage === 5);

  // Elderly cane (Stage 7)
  if (stage === 7) {
    inkLine(ctx, frontHand.handX, frontHand.handY, frontHand.handX + 8, groundY, 2.0, '#1f232b', 777);
  }
}

export function renderStoryFrame(ctx, W, H, frameIndex) {
  const idx = Math.max(0, Math.min(37, Math.round(frameIndex)));
  const stage =
    idx <= 3 ? 0 : idx <= 7 ? 1 : idx <= 13 ? 2 : idx <= 19 ? 3 : idx <= 25 ? 4 : idx <= 30 ? 5 : idx <= 34 ? 6 : 7;
  const scrollSpeed = stage === 0 ? 8 : stage === 7 ? 14 : 26 + stage * 4;

  drawWorldEnvironment(ctx, W, H, idx, scrollSpeed, stage);
  drawRunnerSideProfile(ctx, W, H, idx);
}
