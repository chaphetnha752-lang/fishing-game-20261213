// Interface over the water: a slim top bar (day, phase, coins, catch count), a
// catch log card that always shows what the day is worth, tension and cast-power
// meters, and the shop / log / help / title / day-end panels. Buttons are laid out
// by pure functions so the input handler hit-tests exactly what was drawn.

import { VIEW, SPOTS, GEAR, clamp } from './config.js';
import { SPECIES } from './species.js';
import { drawFish } from './fish-art.js';
import { S } from './world.js';

const INK = '#f4ecd8';
const PANEL = 'rgba(13,26,42,0.86)';
const GOLD = '#e8b13c';

export function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = 'rgba(232,177,60,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}

export function drawHud(ctx, world) {
  // Top bar.
  ctx.fillStyle = 'rgba(10,20,36,0.72)';
  ctx.fillRect(0, 0, VIEW.width, 54);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 54, VIEW.width, 2);
  text(ctx, 'LANTERN TIDE', 22, 28, 23, GOLD, 'left', 700);
  text(ctx, `Day ${world.day} · ${world.phase.name}`, 252, 28, 19);
  // Day arc with a travelling sun dot.
  ctx.strokeStyle = 'rgba(244,236,216,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(500, 44, 30, Math.PI, Math.PI * 2); ctx.stroke();
  const a = Math.PI + world.dayT * Math.PI;
  ctx.fillStyle = world.dayT > 0.85 ? '#f4ead0' : '#ffd76a';
  ctx.beginPath(); ctx.arc(500 + Math.cos(a) * 30, 44 + Math.sin(a) * 30, 6, 0, Math.PI * 2); ctx.fill();
  text(ctx, `Coins ${world.coins}`, 566, 28, 20, '#ffd76a', 'left', 700);
  text(ctx, `Caught today: ${world.dayCatch}`, 716, 28, 21, INK, 'left', 700);
  text(ctx, `Creel worth ${world.creelValue}c`, 944, 28, 19, '#a8e0c8');
  text(ctx, 'B shop · L log · H help', 1258, 28, 16, 'rgba(244,236,216,0.75)', 'right');
  drawSpotTabs(ctx, world);
  drawLogCard(ctx, world);
  if (world.messageT > 0 && world.message) {
    ctx.font = '600 19px Georgia, serif';
    const w = ctx.measureText(world.message).width + 36;
    panel(ctx, VIEW.width / 2 - w / 2, 120, w, 38, 19);
    text(ctx, world.message, VIEW.width / 2, 140, 19, INK, 'center');
  }
  drawHint(ctx, world);
}

function drawSpotTabs(ctx, world) {
  SPOTS.forEach((spot, i) => {
    const x = 22 + i * 196, y = 66, w = 184, h = 46;
    const active = i === world.spotIndex;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10);
    ctx.fillStyle = active ? 'rgba(232,177,60,0.92)' : 'rgba(13,26,42,0.78)';
    ctx.fill();
    ctx.strokeStyle = active ? '#fff0c0' : 'rgba(244,236,216,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, `${spot.key}  ${spot.name}`, x + w / 2, y + 23, 17, active ? '#2a1e08' : INK, 'center', 700);
  });
}

export function spotTabRects() {
  return SPOTS.map((spot, i) => ({ x: 22 + i * 196, y: 66, w: 184, h: 46, action: 'spot', index: i }));
}

// The always-on catch log: last fish, the count, and what the day is worth so far.
function drawLogCard(ctx, world) {
  const x = 986, y = 66, w = 272, h = 196;
  panel(ctx, x, y, w, h);
  text(ctx, 'TODAY\u2019S LOG', x + 16, y + 24, 17, GOLD, 'left', 700);
  text(ctx, `${world.dayCatch} fish · ${world.dayValue}c`, x + w - 16, y + 24, 17, INK, 'right', 700);
  const recent = world.catchLog.filter((c) => c.day === world.day).slice(-5).reverse();
  if (recent.length === 0) {
    text(ctx, 'No catch yet — the lake', x + 16, y + 62, 16, 'rgba(244,236,216,0.8)');
    text(ctx, 'is holding its breath.', x + 16, y + 86, 16, 'rgba(244,236,216,0.8)');
  }
  recent.forEach((c, i) => {
    const ry = y + 56 + i * 24;
    const species = SPECIES.find((s) => s.id === c.speciesId);
    if (species) drawFish(ctx, species, x + 40, ry, 0.3, world.time * 4 + i, 0, i + 2);
    text(ctx, c.name, x + 66, ry, 15.5);
    text(ctx, `${c.kg.toFixed(1)}kg · ${c.value}c${c.sold ? ' · sold' : ''}`, x + w - 14, ry, 15, '#a8e0c8', 'right');
  });
  ctx.strokeStyle = 'rgba(232,177,60,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + 14, y + h - 36); ctx.lineTo(x + w - 14, y + h - 36); ctx.stroke();
  text(ctx, `Unsold creel: ${world.creel.length} fish`, x + 16, y + h - 18, 15.5);
  text(ctx, `${world.creelValue}c`, x + w - 16, y + h - 18, 16, '#ffd76a', 'right', 700);
}

function drawHint(ctx, world) {
  const hints = {
    [S.AIM]: 'Aim with mouse · hold mouse / Space to charge · release to cast · 1/2/3 spots',
    [S.CHARGE]: 'Release to cast — fuller bar, farther water',
    [S.FLYING]: '…',
    [S.WAITING]: 'Watch the bobber: small dips are nibbles — strike only on the plunge',
    [S.BITE]: 'STRIKE! Click or press Space now!',
    [S.FIGHT]: 'Hold mouse / Space to reel · release on the surge · A/D lean against the run',
    [S.CAUGHT]: 'Click or press Space to cast again · B to sell at the shop',
  };
  const hint = hints[world.state];
  if (!hint || world.overlay) return;
  ctx.font = '600 17px Georgia, serif';
  const w = ctx.measureText(hint).width + 34;
  panel(ctx, VIEW.width / 2 - w / 2, VIEW.height - 44, w, 34, 17);
  text(ctx, hint, VIEW.width / 2, VIEW.height - 26, 17, INK, 'center');
}

export function drawPowerMeter(ctx, world) {
  if (world.state !== S.CHARGE) return;
  const x = 440, y = 596, w = 400, h = 22;
  panel(ctx, x - 14, y - 34, w + 28, 72, 12);
  text(ctx, 'CAST POWER', x, y - 16, 15, GOLD, 'left', 700);
  const reach = world.spot.castMin + world.power * (world.spot.castMax - world.spot.castMin);
  text(ctx, world.power > 0.82 ? 'falls water!' : world.power > 0.5 ? 'deep water' : 'the shallows', x + w, y - 16, 15, INK, 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#5aa7e8'); grad.addColorStop(0.6, '#7fd4a8'); grad.addColorStop(1, '#e8b13c');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * world.power), h, 8); ctx.fill();
  void reach;
}

// Tension: green sweet zone, amber warning, red past the line's cap. The fish's
// stamina drains underneath so the player can see the fight turning.
export function drawTensionMeter(ctx, world) {
  if (world.state !== S.FIGHT || !world.fight) return;
  const f = world.fight;
  const x = 40, y = 592, w = 470, h = 20;
  const cap = world.line.tensionCap;
  panel(ctx, x - 16, y - 40, w + 32, 104, 12);
  text(ctx, `LINE TENSION — ${f.species.name} ${f.kg.toFixed(1)}kg`, x, y - 20, 16, GOLD, 'left', 700);
  text(ctx, f.running > 0 ? 'IT RUNS — ease off!' : f.tension < 0.16 ? 'slack… reel!' : 'steady…', x + w, y - 20, 16,
    f.running > 0 ? '#ff9a7a' : '#a8e0c8', 'right', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  const scale = w / 1.7;
  ctx.fillStyle = 'rgba(110,220,150,0.35)';
  ctx.fillRect(x + 0.34 * scale, y, (cap * 0.92 - 0.34) * scale, h);
  ctx.fillStyle = 'rgba(255,80,60,0.4)';
  ctx.fillRect(x + cap * scale, y, w - cap * scale, h);
  const ratio = clamp(f.tension / 1.7, 0, 1);
  ctx.fillStyle = f.tension > cap ? '#ff5040' : f.tension > cap * 0.8 ? '#ffb13c' : '#7fe0a8';
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * ratio), h, 8); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + cap * scale, y - 4); ctx.lineTo(x + cap * scale, y + h + 4); ctx.stroke();
  text(ctx, 'FISH STAMINA', x, y + 40, 13.5, 'rgba(244,236,216,0.8)', 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath(); ctx.roundRect(x + 118, y + 32, w - 118, 13, 6); ctx.fill();
  ctx.fillStyle = '#5aa7e8';
  ctx.beginPath(); ctx.roundRect(x + 118, y + 32, Math.max(8, (w - 118) * f.stamina), 13, 6); ctx.fill();
}

// ---- panels ---------------------------------------------------------------
export function shopButtons(world) {
  const buttons = [];
  const x = 300, y = 118;
  buttons.push({ x: x + 24, y: y + 92, w: 632, h: 52, action: 'sell' });
  ['rod', 'line', 'lure'].forEach((kind, i) => {
    buttons.push({ x: x + 24, y: y + 196 + i * 92, w: 632, h: 80, action: 'buy', kind });
  });
  buttons.push({ x: x + 560, y: y + 486, w: 96, h: 40, action: 'close' });
  return buttons;
}

export function drawShop(ctx, world) {
  const x = 300, y = 118, w = 680, h = 548;
  ctx.fillStyle = 'rgba(6,12,24,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'THE LANTERN SHOP', x + 28, y + 38, 28, GOLD, 'left', 700);
  text(ctx, `Coins ${world.coins}`, x + w - 28, y + 38, 22, '#ffd76a', 'right', 700);
  text(ctx, 'Old Mara buys every fish and sells gear that changes the cast.', x + 28, y + 68, 16, 'rgba(244,236,216,0.85)');
  const buttons = shopButtons(world);
  const sell = buttons[0];
  ctx.beginPath(); ctx.roundRect(sell.x, sell.y, sell.w, sell.h, 12);
  ctx.fillStyle = world.creelValue > 0 ? 'rgba(80,160,110,0.9)' : 'rgba(70,84,96,0.7)'; ctx.fill();
  text(ctx, world.creelValue > 0
    ? `Sell the creel — ${world.creel.length} fish for ${world.creelValue} coins`
    : 'Creel is empty — catch something first', sell.x + sell.w / 2, sell.y + 26, 20, '#fff', 'center', 700);
  ['rod', 'line', 'lure'].forEach((kind, i) => {
    const b = buttons[1 + i];
    const owned = GEAR[kind][world.gear[kind]];
    const next = GEAR[kind][world.gear[kind] + 1];
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.strokeStyle = 'rgba(244,236,216,0.25)'; ctx.stroke();
    text(ctx, kind.toUpperCase(), b.x + 18, b.y + 22, 14, GOLD, 'left', 700);
    text(ctx, `Now: ${owned.name}`, b.x + 18, b.y + 50, 19);
    if (next) {
      const afford = world.coins >= next.price;
      text(ctx, `${next.name} — ${next.price}c`, b.x + b.w - 18, b.y + 26, 20, afford ? '#ffd76a' : '#ff9a7a', 'right', 700);
      text(ctx, next.note, b.x + b.w - 18, b.y + 54, 15.5, 'rgba(244,236,216,0.85)', 'right');
    } else {
      text(ctx, 'Best in the shop ✓', b.x + b.w - 18, b.y + 40, 18, '#a8e0c8', 'right', 700);
    }
  });
  const close = buttons[4];
  ctx.beginPath(); ctx.roundRect(close.x, close.y, close.w, close.h, 10);
  ctx.fillStyle = 'rgba(232,177,60,0.9)'; ctx.fill();
  text(ctx, 'Close (B)', close.x + close.w / 2, close.y + 20, 17, '#2a1e08', 'center', 700);
  text(ctx, `Day ${world.day} so far: ${world.dayCatch} fish worth ${world.dayValue}c · best ${world.bestKg.toFixed(1)}kg`,
    x + 28, y + 506, 16, 'rgba(244,236,216,0.85)');
}

export function drawLogPanel(ctx, world) {
  const x = 330, y = 104, w = 620, h = 560;
  ctx.fillStyle = 'rgba(6,12,24,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'CATCH LOG', x + 28, y + 38, 28, GOLD, 'left', 700);
  text(ctx, `${world.catchLog.length} fish all time`, x + w - 28, y + 38, 18, INK, 'right');
  const counts = {};
  for (const c of world.catchLog) counts[c.speciesId] = (counts[c.speciesId] || 0) + 1;
  SPECIES.forEach((species, i) => {
    const ry = y + 92 + i * 52;
    const caught = counts[species.id] || 0;
    drawFish(ctx, species, x + 74, ry, 0.62, world.time * 4 + i, 0, i + 5);
    text(ctx, caught ? species.name : '??? — not yet caught', x + 140, ry - 8, 19, caught ? INK : 'rgba(244,236,216,0.55)', 'left', 700);
    text(ctx, caught ? `${species.blurb}  ×${caught}` : 'Somewhere in the lake…', x + 140, ry + 15, 15, 'rgba(244,236,216,0.8)');
  });
  text(ctx, `Earned all time: ${world.totalEarned}c · heaviest: ${world.bestKg.toFixed(1)}kg · press L to close`,
    x + w / 2, y + h - 26, 16, '#a8e0c8', 'center');
}

export function drawHelp(ctx) {
  const x = 320, y = 128, w = 640, h = 470;
  ctx.fillStyle = 'rgba(6,12,24,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'HOW TO FISH', x + 28, y + 40, 28, GOLD, 'left', 700);
  const lines = [
    'Aim with the mouse. Hold mouse / Space to charge the cast,',
    'release to throw. Fuller bar reaches farther, rarer water.',
    '',
    'Small bobber dips are nibbles — striking early spooks the fish.',
    'When it plunges with a “!”, click / Space at once to hook.',
    '',
    'Hold to reel. When the fish surges, ease off or the line snaps',
    'past the white mark. Too much slack and it shakes free.',
    'Lean with A / D against the run to bleed tension.',
    '',
    '1 / 2 / 3 choose a spot · B shop · L log · P pause · M mute',
    'Dawn and lantern dusk bite best. Sell fish, buy better gear.',
  ];
  lines.forEach((line, i) => text(ctx, line, x + 32, y + 92 + i * 30, 18));
}

export function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,16,32,0.34)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'LANTERN TIDE', VIEW.width / 2, 168, 84, '#fff3cf', 'center', 700);
  text(ctx, 'a fishing day on a lake that keeps its secrets', VIEW.width / 2, 222, 24, INK, 'center');
  panel(ctx, 390, 262, 500, 178, 16);
  const lines = [
    'Cast into three waters, read the nibble,',
    'fight the run on a singing line, and sell',
    'the day\u2019s catch before the lanterns fade.',
    '',
    'Mouse aim · hold & release to cast · click to strike',
    'Hold to reel · A/D lean · B shop · L log',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, 296 + i * 27, 18, INK, 'center'));
  const pulse = 0.75 + Math.sin(world.time * 3) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Space to start fishing', VIEW.width / 2, 496, 26, GOLD, 'center', 700);
  ctx.globalAlpha = 1;
}

export function drawCaughtCard(ctx, world) {
  if (world.state !== S.CAUGHT || !world.lastCatch) return;
  const c = world.lastCatch;
  const species = SPECIES.find((s) => s.id === c.speciesId);
  const pop = clamp(world.caughtT * 3.2, 0, 1);
  const w = 460, h = 252, x = VIEW.width / 2 - w / 2, y = 150 - (1 - pop) * 26;
  ctx.save(); ctx.globalAlpha = pop;
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'CAUGHT!', x + w / 2, y + 34, 30, GOLD, 'center', 700);
  if (species) {
    ctx.save();
    ctx.translate(x + w / 2, y + 104);
    ctx.rotate(Math.sin(world.time * 2.2) * 0.06);
    drawFish(ctx, species, 0, 0, 1.55, world.time * 9, 0.35, 7);
    ctx.restore();
  }
  text(ctx, `${c.name} — ${c.kg.toFixed(1)} kg`, x + w / 2, y + 168, 25, INK, 'center', 700);
  text(ctx, species ? species.blurb : '', x + w / 2, y + 196, 16.5, 'rgba(244,236,216,0.85)', 'center');
  text(ctx, `Worth ${c.value} coins · fish #${world.dayCatch} today · creel ${world.creelValue}c`,
    x + w / 2, y + 226, 17, '#a8e0c8', 'center', 700);
  ctx.restore();
}

export function drawDayEnd(ctx, world) {
  ctx.fillStyle = 'rgba(6,10,24,0.5)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 360, y = 150, w = 560, h = 400;
  panel(ctx, x, y, w, h, 18);
  text(ctx, `DAY ${world.day} — LANTERNS OUT`, x + w / 2, y + 48, 32, GOLD, 'center', 700);
  const rows = [
    ['Fish caught today', `${world.dayCatch}`],
    ['Worth of the day', `${world.dayValue} coins`],
    ['Unsold in the creel', `${world.creel.length} fish · ${world.creelValue}c`],
    ['Coins in pocket', `${world.coins}`],
    ['Heaviest fish ever', `${world.bestKg.toFixed(1)} kg`],
    ['Species in the log', `${new Set(world.catchLog.map((c) => c.speciesId)).size} of ${SPECIES.length}`],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, x + 52, y + 112 + i * 40, 20);
    text(ctx, value, x + w - 52, y + 112 + i * 40, 20, '#ffd76a', 'right', 700);
  });
  text(ctx, 'Press B to sell & shop, or click for the next dawn', x + w / 2, y + h - 34, 18, INK, 'center');
}
