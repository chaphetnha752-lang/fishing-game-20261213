// Drawing a fish from its species plan: a tapered body with a swimming bend, a tail
// shaped by kind (fork, fan, round, ribbon), dorsal and pectoral fins, gill curve,
// eye, and the species pattern — scale arcs, perch bars, trout spots, moss, or glow.
// The fish faces +x; callers flip with scale(-1, 1) and rotate for leaps and runs.

function bodyPath(ctx, len, depth, bend) {
  const nose = len * 0.5, tailBase = -len * 0.38;
  ctx.beginPath();
  ctx.moveTo(nose, bend * 2);
  ctx.bezierCurveTo(len * 0.28, -depth * 0.62 + bend, -len * 0.05, -depth * 0.58 - bend, tailBase, -depth * 0.16 - bend * 2);
  ctx.lineTo(tailBase, depth * 0.16 - bend * 2);
  ctx.bezierCurveTo(-len * 0.05, depth * 0.58 - bend, len * 0.28, depth * 0.6 + bend, nose, bend * 2);
  ctx.closePath();
}

function drawTail(ctx, species, len, depth, wag) {
  const x = -len * 0.38, spread = depth * (species.tail === 'fan' ? 0.78 : 0.66);
  const reach = len * (species.tail === 'ribbon' ? 0.34 : 0.26);
  ctx.fillStyle = species.back;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  if (species.tail === 'fork') {
    ctx.quadraticCurveTo(x - reach * 0.7, -spread + wag, x - reach, -spread * 1.05 + wag);
    ctx.quadraticCurveTo(x - reach * 0.55, wag * 0.4, x - reach, spread * 1.05 + wag);
    ctx.quadraticCurveTo(x - reach * 0.7, spread + wag, x, 0);
  } else if (species.tail === 'ribbon') {
    ctx.quadraticCurveTo(x - reach, -depth * 0.5 + wag, x - reach * 1.25, wag * 1.6);
    ctx.quadraticCurveTo(x - reach, depth * 0.5 + wag, x, 0);
  } else {
    ctx.quadraticCurveTo(x - reach, -spread + wag, x - reach * 1.05, wag);
    ctx.quadraticCurveTo(x - reach, spread + wag, x, 0);
  }
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPattern(ctx, species, len, depth, bend, seed) {
  ctx.save();
  bodyPath(ctx, len, depth, bend);
  ctx.clip();
  if (species.pattern === 'bars') {
    ctx.fillStyle = species.stripe; ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i += 1) {
      const x = len * 0.3 - i * len * 0.15;
      ctx.beginPath();
      ctx.moveTo(x, -depth); ctx.quadraticCurveTo(x - depth * 0.22, 0, x, depth);
      ctx.lineTo(x - depth * 0.3, depth); ctx.quadraticCurveTo(x - depth * 0.5, 0, x - depth * 0.3, -depth);
      ctx.fill();
    }
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = species.stripe; ctx.globalAlpha = 0.75;
    for (let i = 0; i < 26; i += 1) {
      const px = len * 0.42 - ((i * 37 + seed * 13) % 100) / 100 * len * 0.78;
      const py = (((i * 53 + seed * 7) % 100) / 100 - 0.5) * depth * 0.95;
      ctx.beginPath(); ctx.arc(px, py, depth * 0.055 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = species.stripe; ctx.globalAlpha = 0.4; ctx.lineWidth = 1.4;
    for (let row = -2; row <= 2; row += 1) {
      for (let i = 0; i < 7; i += 1) {
        const px = len * 0.34 - i * len * 0.11 + (row % 2) * 6;
        const py = row * depth * 0.2;
        ctx.beginPath(); ctx.arc(px, py, depth * 0.14, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
    }
  } else if (species.pattern === 'moss') {
    ctx.fillStyle = species.stripe; ctx.globalAlpha = 0.6;
    for (let i = 0; i < 16; i += 1) {
      const px = len * 0.4 - ((i * 41 + seed * 11) % 100) / 100 * len * 0.8;
      const py = -depth * 0.42 + ((i * 29) % 40) / 100 * depth;
      ctx.beginPath(); ctx.arc(px, py, depth * (0.1 + (i % 4) * 0.035), 0, Math.PI * 2); ctx.fill();
    }
  } else if (species.pattern === 'glow') {
    ctx.fillStyle = species.stripe; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 9; i += 1) {
      const px = len * 0.4 - i * len * 0.095;
      ctx.beginPath(); ctx.arc(px, Math.sin(i * 1.4 + seed) * depth * 0.16, depth * 0.09, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Lateral line, the bright seam every species carries.
  ctx.globalAlpha = 0.65; ctx.strokeStyle = species.stripe; ctx.lineWidth = Math.max(1.5, depth * 0.045);
  ctx.beginPath();
  ctx.moveTo(len * 0.44, bend * 1.6);
  ctx.quadraticCurveTo(0, depth * 0.05 - bend, -len * 0.38, -bend * 2);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

/**
 * Draw one fish centred at (x, y). `scale` sizes it, `wag` is the tail-beat phase,
 * `mouthOpen` 0..1 for the bite and the leap. Returns nothing; the caller owns transforms.
 */
export function drawFish(ctx, species, x, y, scale, wag, mouthOpen = 0, seed = 1) {
  const len = species.len * scale;
  const depth = len * species.depthRatio;
  const bend = Math.sin(wag) * depth * 0.16;
  ctx.save();
  ctx.translate(x, y);
  drawTail(ctx, species, len, depth, Math.sin(wag - 0.9) * depth * 0.34);
  // Dorsal fin.
  ctx.fillStyle = species.back; ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, -depth * 0.5);
  ctx.quadraticCurveTo(-len * 0.02, -depth * 0.8, -len * 0.24, -depth * 0.44);
  ctx.quadraticCurveTo(-len * 0.02, -depth * 0.56, len * 0.16, -depth * 0.5);
  ctx.fill(); ctx.globalAlpha = 1;
  // Body: back colour above, belly below, blended through the middle.
  const grad = ctx.createLinearGradient(0, -depth * 0.6, 0, depth * 0.6);
  grad.addColorStop(0, species.back);
  grad.addColorStop(0.52, species.back);
  grad.addColorStop(0.78, species.belly);
  grad.addColorStop(1, species.belly);
  bodyPath(ctx, len, depth, bend);
  ctx.fillStyle = grad; ctx.fill();
  drawPattern(ctx, species, len, depth, bend, seed);
  // Pectoral fin, rowing with the wag.
  ctx.fillStyle = species.stripe; ctx.globalAlpha = 0.75;
  ctx.save();
  ctx.translate(len * 0.18, depth * 0.22);
  ctx.rotate(0.7 + Math.sin(wag * 1.3) * 0.35);
  ctx.beginPath(); ctx.ellipse(0, depth * 0.16, depth * 0.09, depth * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore(); ctx.globalAlpha = 1;
  // Gill curve.
  ctx.strokeStyle = 'rgba(20,30,40,0.35)'; ctx.lineWidth = Math.max(1.2, depth * 0.04);
  ctx.beginPath();
  ctx.arc(len * 0.3, bend, depth * 0.42, Math.PI * 0.62, Math.PI * 1.38, true);
  ctx.stroke();
  // Whiskers for the catfish.
  if (species.whiskers) {
    ctx.strokeStyle = species.belly; ctx.lineWidth = 2; ctx.globalAlpha = 0.9;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.46, s * depth * 0.08);
      ctx.quadraticCurveTo(len * 0.66, s * depth * 0.3, len * 0.58, s * depth * 0.62 + Math.sin(wag) * 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Mouth: a small dark wedge that opens on the bite.
  if (mouthOpen > 0.05) {
    ctx.fillStyle = '#40222a';
    ctx.beginPath();
    ctx.moveTo(len * 0.5, bend * 2);
    ctx.lineTo(len * 0.38, bend * 2 - depth * 0.2 * mouthOpen);
    ctx.lineTo(len * 0.38, bend * 2 + depth * 0.2 * mouthOpen);
    ctx.closePath(); ctx.fill();
  }
  // Eye with a highlight.
  const ex = len * 0.34, ey = -depth * 0.16 + bend;
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath(); ctx.arc(ex, ey, depth * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16222e';
  ctx.beginPath(); ctx.arc(ex + depth * 0.015, ey, depth * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ex + depth * 0.03, ey - depth * 0.02, depth * 0.017, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
