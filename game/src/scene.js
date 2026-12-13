// The lake itself: sky that travels from dawn gold to lantern dusk, layered pine
// ridges, a waterfall at the far rocks, the wooden pier with its fisher and lanterns,
// and below the surface a cutaway of light rays, weed beds, rocks and rising bubbles.
// Everything is painted with paths and gradients — no image files.

import { VIEW, WATER_Y, LAKE_FLOOR, PIER, clamp, lerp } from './config.js';

const SKY_STOPS = [
  { t: 0.0, top: '#2c3e63', mid: '#e8906a', low: '#ffd9a0', sun: '#fff0c0', waterTop: '#3d7d8c', waterDeep: '#123a4d' },
  { t: 0.3, top: '#4a90c4', mid: '#a8d4e8', low: '#eaf6ee', sun: '#fffbe8', waterTop: '#4fa8b8', waterDeep: '#17506b' },
  { t: 0.62, top: '#3f7fb8', mid: '#9cc8e0', low: '#f2ecd8', sun: '#fff6d8', waterTop: '#4598ac', waterDeep: '#144a63' },
  { t: 0.86, top: '#2e3468', mid: '#c46a7d', low: '#ffb37a', sun: '#ffd9a0', waterTop: '#33627f', waterDeep: '#0e2c47' },
  { t: 1.0, top: '#131c3d', mid: '#3c4478', low: '#8a6a8f', sun: '#f4ead0', waterTop: '#224a66', waterDeep: '#0a2138' },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mixColor(a, b, t) {
  const ca = hexRgb(a), cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(lerp(v, cb[i], t))).join(',')})`;
}
export function skyAt(dayT) {
  let i = 0;
  while (i < SKY_STOPS.length - 2 && dayT > SKY_STOPS[i + 1].t) i += 1;
  const a = SKY_STOPS[i], b = SKY_STOPS[i + 1];
  const t = clamp((dayT - a.t) / (b.t - a.t), 0, 1);
  const out = {};
  for (const k of ['top', 'mid', 'low', 'sun', 'waterTop', 'waterDeep']) out[k] = mixColor(a[k], b[k], t);
  out.night = clamp((dayT - 0.8) / 0.2, 0, 1);
  return out;
}

// Deterministic scatter so the shore never reshuffles between frames.
function scatter(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function pine(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - h * 0.02, y - h * 0.18, h * 0.04, h * 0.18);
  for (let i = 0; i < 3; i += 1) {
    const w = h * (0.42 - i * 0.1), top = y - h * (0.32 + i * 0.26);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + h * 0.3); ctx.lineTo(x, top); ctx.lineTo(x + w / 2, top + h * 0.3);
    ctx.closePath(); ctx.fill();
  }
}

function ridge(ctx, baseY, amp, color, seed, treeColor, treeH) {
  const rand = scatter(seed);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, WATER_Y + 4);
  const peaks = [];
  for (let x = 0; x <= VIEW.width; x += 80) {
    const y = baseY - Math.abs(Math.sin(x * 0.004 + seed)) * amp - rand() * amp * 0.35;
    peaks.push([x, y]); ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.width, WATER_Y + 4); ctx.closePath(); ctx.fill();
  if (treeColor) {
    for (const [x, y] of peaks) {
      for (let i = 0; i < 3; i += 1) pine(ctx, x + (rand() - 0.5) * 70, y + 14 + rand() * 22, treeH * (0.7 + rand() * 0.6), treeColor);
    }
  }
}

export function drawSky(ctx, dayT, time) {
  const sky = skyAt(dayT);
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, sky.top); grad.addColorStop(0.55, sky.mid); grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.width, WATER_Y + 2);
  // Stars fade in with the dusk.
  if (sky.night > 0.05) {
    const rand = scatter(777);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 110; i += 1) {
      const x = rand() * VIEW.width, y = rand() * 250;
      ctx.globalAlpha = sky.night * (0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i)));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Sun travels an arc; at dusk it hands over to the moon.
  const sunX = lerp(180, 1120, dayT), sunY = 300 - Math.sin(dayT * Math.PI) * 215;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, sky.sun); glow.addColorStop(0.25, 'rgba(255,230,170,0.55)'); glow.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = sky.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, dayT > 0.9 ? 24 : 34, 0, Math.PI * 2); ctx.fill();
  if (dayT > 0.9) { ctx.fillStyle = sky.top; ctx.beginPath(); ctx.arc(sunX + 13, sunY - 7, 21, 0, Math.PI * 2); ctx.fill(); }
  // Drifting clouds, lit from below.
  ctx.fillStyle = 'rgba(255,250,240,0.75)';
  for (let i = 0; i < 6; i += 1) {
    const cx = ((i * 263 + time * (5 + i)) % 1450) - 90, cy = 52 + (i % 3) * 44;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -13, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, r * 1.5, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Birds heading home, more of them at dusk.
  ctx.strokeStyle = 'rgba(30,40,60,0.75)'; ctx.lineWidth = 2;
  const birds = dayT > 0.75 ? 9 : 4;
  for (let i = 0; i < birds; i += 1) {
    const bx = ((i * 197 + time * 26) % 1400) - 60, by = 92 + (i % 4) * 26 + Math.sin(time + i) * 5;
    const flap = Math.sin(time * 6 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap); ctx.quadraticCurveTo(bx, by - 3, bx, by);
    ctx.quadraticCurveTo(bx, by - 3, bx + 9, by + flap); ctx.stroke();
  }
  ridge(ctx, 318, 130, mixColor('#5a7d9c', '#232c52', sky.night), 41, null, 0);
  ridge(ctx, 352, 84, mixColor('#3d6b5e', '#1a2c44', sky.night), 97, mixColor('#2c5546', '#14253a', sky.night), 46);
  drawWaterfall(ctx, time, sky.night);
  return sky;
}

function drawWaterfall(ctx, time, night) {
  const x = 1152, top = 238;
  ctx.fillStyle = mixColor('#4a5d6e', '#1c2742', night);
  ctx.beginPath();
  ctx.moveTo(x - 78, WATER_Y); ctx.lineTo(x - 40, top); ctx.lineTo(x + 58, top + 16); ctx.lineTo(x + 96, WATER_Y);
  ctx.closePath(); ctx.fill();
  const grad = ctx.createLinearGradient(x, top, x, WATER_Y);
  grad.addColorStop(0, 'rgba(220,245,255,0.9)'); grad.addColorStop(1, 'rgba(170,225,245,0.55)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 13, top + 8); ctx.lineTo(x + 15, top + 12); ctx.lineTo(x + 24, WATER_Y); ctx.lineTo(x - 24, WATER_Y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const fx = x - 12 + i * 7, off = (time * 130 + i * 37) % 140;
    ctx.beginPath(); ctx.moveTo(fx, top + 14 + off); ctx.lineTo(fx + 3, top + 44 + off); ctx.stroke();
  }
  // Mist where the falls land.
  ctx.fillStyle = 'rgba(240,250,255,0.35)';
  for (let i = 0; i < 5; i += 1) {
    const mx = x + Math.sin(time * 0.8 + i * 2.1) * 26, my = WATER_Y - 8 - (i % 3) * 9;
    ctx.beginPath(); ctx.ellipse(mx, my, 34 + i * 5, 11, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawWater(ctx, sky, dayT, time) {
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, LAKE_FLOOR + 30);
  grad.addColorStop(0, sky.waterTop); grad.addColorStop(0.35, mixColor('#2a7d94', '#123a5c', sky.night));
  grad.addColorStop(1, sky.waterDeep);
  ctx.fillStyle = grad; ctx.fillRect(0, WATER_Y, VIEW.width, VIEW.height - WATER_Y);
  // Sun glitter path on the surface.
  const sunX = lerp(180, 1120, dayT);
  ctx.fillStyle = 'rgba(255,240,190,0.5)';
  const rand = scatter(31);
  for (let i = 0; i < 46; i += 1) {
    const y = WATER_Y + 4 + rand() * 46;
    const spread = 26 + (y - WATER_Y) * 2.4;
    const x = sunX + (rand() - 0.5) * spread * 2 + Math.sin(time * 2 + i) * 5;
    ctx.globalAlpha = 0.14 + rand() * 0.4;
    ctx.fillRect(x, y, 12 + rand() * 26, 2);
  }
  ctx.globalAlpha = 1;
  // Light rays slanting into the cutaway.
  ctx.save();
  ctx.beginPath(); ctx.rect(0, WATER_Y, VIEW.width, VIEW.height - WATER_Y); ctx.clip();
  for (let i = 0; i < 7; i += 1) {
    const x = 240 + i * 150 + Math.sin(time * 0.24 + i * 1.8) * 22;
    const ray = ctx.createLinearGradient(x, WATER_Y, x - 90, LAKE_FLOOR);
    ray.addColorStop(0, `rgba(255,246,200,${0.13 - sky.night * 0.08})`); ray.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y); ctx.lineTo(x + 52, WATER_Y); ctx.lineTo(x - 30, LAKE_FLOOR); ctx.lineTo(x - 110, LAKE_FLOOR);
    ctx.closePath(); ctx.fill();
  }
  drawLakeBed(ctx, time, sky.night);
  ctx.restore();
  // Lily pads and reed clumps along the near shore.
  const randPads = scatter(2024);
  for (let i = 0; i < 9; i += 1) {
    const x = 440 + randPads() * 720, y = WATER_Y + 10 + randPads() * 30, r = 13 + randPads() * 15;
    ctx.fillStyle = mixColor('#3d8a5f', '#1d4038', sky.night);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.34, 0, 0.35, Math.PI * 2 - 0.35); ctx.lineTo(x, y); ctx.fill();
    if (i % 3 === 0) {
      ctx.fillStyle = '#f2a8c0';
      for (let p = 0; p < 5; p += 1) {
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(p * 1.26) * 5, y - 4 + Math.sin(p * 1.26) * 2.4, 5, 3.4, p, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(x, y - 4, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = mixColor('#2e7d5b', '#173d3a', sky.night); ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const baseX of [36, 58, 1216, 1242]) {
    for (let i = 0; i < 6; i += 1) {
      const x = baseX + i * 7, h = 52 + ((i * 37) % 44);
      const sway = Math.sin(time * 0.8 + x * 0.08) * 6;
      ctx.beginPath(); ctx.moveTo(x, WATER_Y + 16);
      ctx.quadraticCurveTo(x + sway * 0.4, WATER_Y - h * 0.55, x + sway, WATER_Y - h); ctx.stroke();
      if (i % 2 === 0) { ctx.fillStyle = '#7a5a34'; ctx.fillRect(x + sway - 3, WATER_Y - h - 12, 6, 16); }
    }
  }
  // Surface line with a travelling ripple highlight.
  ctx.strokeStyle = 'rgba(235,252,255,0.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= VIEW.width; x += 16) {
    const y = WATER_Y + Math.sin(x * 0.02 + time * 1.7) * 1.8;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawLakeBed(ctx, time, night) {
  // Sandy floor with soft dunes.
  const grad = ctx.createLinearGradient(0, LAKE_FLOOR - 26, 0, VIEW.height);
  grad.addColorStop(0, mixColor('#c9b183', '#4d4a5e', night)); grad.addColorStop(1, mixColor('#8a744e', '#2c2c40', night));
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.moveTo(0, VIEW.height); ctx.lineTo(0, LAKE_FLOOR);
  for (let x = 0; x <= VIEW.width; x += 64) ctx.lineTo(x, LAKE_FLOOR - Math.abs(Math.sin(x * 0.006 + 2)) * 16);
  ctx.lineTo(VIEW.width, VIEW.height); ctx.closePath(); ctx.fill();
  // Rocks, bigger toward the falls.
  const rand = scatter(1234);
  for (let i = 0; i < 15; i += 1) {
    const x = 60 + rand() * 1180, r = 12 + rand() * 30 + (x > 1000 ? 16 : 0);
    ctx.fillStyle = mixColor('#5d6b72', '#2a3247', night);
    ctx.beginPath(); ctx.ellipse(x, LAKE_FLOOR + 4, r, r * 0.55, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.25, LAKE_FLOOR - r * 0.3, r * 0.45, r * 0.2, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  // Weed beds swaying, and a sunken log the catfish calls home.
  ctx.strokeStyle = mixColor('#2e7d5b', '#173d3a', night); ctx.lineWidth = 4; ctx.lineCap = 'round';
  const rand2 = scatter(555);
  for (let i = 0; i < 42; i += 1) {
    const x = 40 + rand2() * 1200, h = 34 + rand2() * 74;
    const sway = Math.sin(time * 0.9 + x * 0.05) * 9;
    ctx.beginPath(); ctx.moveTo(x, LAKE_FLOOR + 2);
    ctx.quadraticCurveTo(x + sway * 0.4, LAKE_FLOOR - h * 0.6, x + sway, LAKE_FLOOR - h); ctx.stroke();
  }
  ctx.fillStyle = mixColor('#5a4632', '#2e2a3d', night);
  ctx.save(); ctx.translate(700, LAKE_FLOOR - 8); ctx.rotate(-0.06);
  ctx.fillRect(-86, -13, 172, 26);
  ctx.fillStyle = mixColor('#8a6d4a', '#453f55', night);
  ctx.beginPath(); ctx.ellipse(-86, 0, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Rising bubbles.
  ctx.strokeStyle = 'rgba(220,245,255,0.55)'; ctx.lineWidth = 1.4;
  const rand3 = scatter(88);
  for (let i = 0; i < 26; i += 1) {
    const x = 80 + rand3() * 1140;
    const y = LAKE_FLOOR - ((time * (14 + (i % 5) * 5) + i * 53) % 260);
    ctx.beginPath(); ctx.arc(x + Math.sin(time * 2 + i) * 3, y, 2 + (i % 3), 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawPier(ctx, time, night, fisherPose) {
  const { deckY } = PIER;
  // Posts going into the water, with ripple rings.
  ctx.fillStyle = '#4d3a28';
  for (const x of [120, 210, 300, 386]) {
    ctx.fillRect(x, deckY, 13, WATER_Y - deckY + 46);
    ctx.strokeStyle = 'rgba(230,250,255,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(x + 6, WATER_Y + 3, 17 + Math.sin(time * 1.6 + x) * 3, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // Deck planks with gaps and grain.
  for (let x = 84; x < 424; x += 34) {
    ctx.fillStyle = (x / 34) % 2 ? '#7a5a3a' : '#86643f';
    ctx.fillRect(x, deckY, 31, 13);
    ctx.strokeStyle = 'rgba(60,40,22,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 4, deckY + 6); ctx.lineTo(x + 27, deckY + 5); ctx.stroke();
  }
  ctx.fillStyle = '#5d4429'; ctx.fillRect(80, deckY + 13, 348, 7);
  // Lantern posts at both ends; they light up as the day fades.
  for (const x of [104, 404]) {
    ctx.fillStyle = '#4d3a28'; ctx.fillRect(x, deckY - 74, 7, 74);
    const lit = 0.35 + night * 0.65 + Math.sin(time * 7 + x) * 0.05;
    const glow = ctx.createRadialGradient(x + 3, deckY - 84, 2, x + 3, deckY - 84, 62);
    glow.addColorStop(0, `rgba(255,196,96,${0.75 * lit})`); glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + 3, deckY - 84, 62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e2a26'; ctx.fillRect(x - 6, deckY - 97, 19, 5);
    ctx.fillStyle = `rgb(255,${Math.round(190 + lit * 40)},110)`;
    ctx.fillRect(x - 4, deckY - 92, 15, 17);
    ctx.strokeStyle = '#2e2a26'; ctx.lineWidth = 2; ctx.strokeRect(x - 4, deckY - 92, 15, 17);
  }
  drawFisher(ctx, time, fisherPose);
  // Creel basket and a bucket on the deck.
  ctx.fillStyle = '#a87c4a';
  ctx.beginPath(); ctx.moveTo(150, deckY); ctx.lineTo(158, deckY - 26); ctx.lineTo(196, deckY - 26); ctx.lineTo(204, deckY); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.65)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(154, deckY - 7 - i * 7); ctx.lineTo(200, deckY - 7 - i * 7); ctx.stroke(); }
  ctx.fillStyle = '#7d8a94';
  ctx.beginPath(); ctx.moveTo(338, deckY); ctx.lineTo(343, deckY - 24); ctx.lineTo(371, deckY - 24); ctx.lineTo(376, deckY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#bfe6f2'; ctx.fillRect(343, deckY - 24, 28, 4);
}

// The fisher: straw hat, teal coat, seated on a stool. `pose` carries the rod angle
// and a lean so casting, waiting and fighting all read in the silhouette.
function drawFisher(ctx, time, pose) {
  const x = PIER.fisherX, deckY = PIER.deckY;
  const lean = pose.lean || 0;
  ctx.fillStyle = '#5d4429'; ctx.fillRect(x - 20, deckY - 26, 44, 8); // stool
  ctx.fillRect(x - 16, deckY - 18, 7, 18); ctx.fillRect(x + 13, deckY - 18, 7, 18);
  // Legs: one stretched, one bent, boots.
  ctx.strokeStyle = '#3c4a5e'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 4, deckY - 30); ctx.lineTo(x + 42, deckY - 16); ctx.lineTo(x + 58, deckY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 4, deckY - 30); ctx.lineTo(x + 16, deckY - 6); ctx.stroke();
  ctx.fillStyle = '#2e2a26';
  ctx.fillRect(x + 52, deckY - 9, 20, 8); ctx.fillRect(x + 10, deckY - 6, 18, 7);
  // Coat body leaning with the fight.
  ctx.save(); ctx.translate(x, deckY - 28); ctx.rotate(lean);
  const coat = ctx.createLinearGradient(0, -70, 0, 0);
  coat.addColorStop(0, '#2e7d86'); coat.addColorStop(1, '#1f5a66');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17, 2); ctx.quadraticCurveTo(-21, -44, -9, -62);
  ctx.quadraticCurveTo(4, -72, 15, -60); ctx.quadraticCurveTo(22, -34, 17, 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b13c'; ctx.fillRect(-17, -8, 34, 6); // belt
  // Head, scarf, straw hat.
  ctx.fillStyle = '#eec39a'; ctx.beginPath(); ctx.arc(4, -76, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c4553b'; ctx.fillRect(-8, -66, 24, 8);
  ctx.fillStyle = '#e3c078';
  ctx.beginPath(); ctx.ellipse(4, -86, 27, 7, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(4, -91, 15, 9, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b4552f'; ctx.fillRect(-11, -90, 30, 4);
  ctx.restore();
  // Arms to the rod handle.
  const handX = PIER.rodHandX, handY = PIER.rodHandY + Math.sin(time * 1.3) * 1.5;
  ctx.strokeStyle = '#256b76'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(x + 12 + lean * 40, deckY - 82); ctx.quadraticCurveTo(x + 30, deckY - 70, handX, handY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6 + lean * 40, deckY - 78); ctx.quadraticCurveTo(x + 26, deckY - 58, handX - 12, handY + 9); ctx.stroke();
  ctx.fillStyle = '#eec39a';
  ctx.beginPath(); ctx.arc(handX, handY, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(handX - 12, handY + 9, 6, 0, Math.PI * 2); ctx.fill();
  return { handX, handY };
}

/** Rod from the fisher's hands to a tip bent by `bend` (0 straight, 1 doubled over). */
export function rodTip(angle, bend) {
  const len = 238;
  const tipAngle = angle + bend * 0.85;
  return {
    x: PIER.rodHandX + Math.cos(tipAngle) * len * (1 - bend * 0.16),
    y: PIER.rodHandY + Math.sin(tipAngle) * len * (1 - bend * 0.16),
  };
}
export function drawRod(ctx, angle, bend) {
  const tip = rodTip(angle, bend);
  const hx = PIER.rodHandX, hy = PIER.rodHandY;
  const midX = hx + Math.cos(angle) * 130, midY = hy + Math.sin(angle) * 130 + bend * 26;
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx - 26, hy + 12); ctx.quadraticCurveTo(midX, midY, tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(midX, midY, tip.x, tip.y); ctx.stroke();
  // Guides along the blank and the reel under the handle.
  ctx.fillStyle = '#d8d8d8';
  for (const t of [0.35, 0.55, 0.75, 0.92]) {
    const gx = (1 - t) * (1 - t) * hx + 2 * (1 - t) * t * midX + t * t * tip.x;
    const gy = (1 - t) * (1 - t) * hy + 2 * (1 - t) * t * midY + t * t * tip.y;
    ctx.beginPath(); ctx.arc(gx, gy + 3, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#3c4652'; ctx.beginPath(); ctx.arc(hx - 4, hy + 14, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c8d2da'; ctx.beginPath(); ctx.arc(hx - 4, hy + 14, 5.5, 0, Math.PI * 2); ctx.fill();
  return tip;
}
