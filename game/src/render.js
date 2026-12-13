// Composing a frame: sky and shore, the cutaway lake with its ambient fish, the
// pier and fisher, the rod and line (sagging slack, singing straight under tension),
// the bobber and lure, the suitor circling the bait, the hooked fish mid-fight —
// then the interface on top.

import { VIEW, WATER_Y, PIER, clamp, lerp } from './config.js';
import { drawSky, drawWater, drawPier, drawRod, rodTip } from './scene.js';
import { drawFish } from './fish-art.js';
import * as ui from './ui.js';
import { S } from './world.js';

function drawLine(ctx, tip, end, tension) {
  const sag = lerp(64, 4, clamp(tension, 0, 1));
  const midX = (tip.x + end.x) / 2, midY = (tip.y + end.y) / 2 + sag;
  ctx.strokeStyle = tension > 0.85 ? 'rgba(255,120,90,0.95)' : 'rgba(245,250,255,0.88)';
  ctx.lineWidth = tension > 0.7 ? 2.2 : 1.6;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, end.x, end.y);
  ctx.stroke();
}

function drawBobber(ctx, x, y, dip, time) {
  const bobY = y + Math.sin(time * 2.1 + x * 0.02) * 2 + dip * 26;
  ctx.save(); ctx.translate(x, bobY); ctx.rotate(Math.sin(time * 1.7) * 0.14);
  ctx.fillStyle = '#e8483c';
  ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6e8';
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#2e2a26'; ctx.fillRect(-1.6, -20, 3.2, 12);
  ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, -21, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  return bobY;
}

function drawLure(ctx, world) {
  if (!world.hook || world.state === S.FIGHT) return;
  const { x, y } = world.hook;
  const glowKind = world.gear.lure;
  if (glowKind > 0) {
    const r = glowKind === 2 ? 44 : 30;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, r);
    glow.addColorStop(0, glowKind === 2 ? 'rgba(210,225,255,0.75)' : 'rgba(255,220,130,0.75)');
    glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = glowKind === 0 ? '#e8dcc0' : glowKind === 1 ? '#ffcf5a' : '#dfe9ff';
  ctx.beginPath(); ctx.ellipse(x, y, 7, 5, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#cfd8de'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + 5, y + 6, 6, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
}

function drawAimGuide(ctx, world) {
  if (![S.AIM, S.CHARGE].includes(world.state) || world.overlay) return;
  const power = world.state === S.CHARGE ? Math.max(0.12, world.power) : 0.45;
  const farEdge = world.spot.castMin + (world.spot.castMax - world.spot.castMin) * world.rod.castPower;
  const targetX = clamp(world.spot.castMin + power * (farEdge - world.spot.castMin), 400, 1246);
  const startX = PIER.rodHandX + 150, startY = PIER.rodHandY - 120;
  ctx.fillStyle = 'rgba(255,243,207,0.8)';
  for (let i = 1; i <= 12; i += 1) {
    const t = i / 13;
    const x = lerp(startX, targetX, t);
    const y = lerp(startY, WATER_Y, t) - Math.sin(t * Math.PI) * (90 + power * 90);
    ctx.globalAlpha = 0.25 + t * 0.55;
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,215,106,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(targetX, WATER_Y + 3, 26, 7, 0, 0, Math.PI * 2); ctx.stroke();
  // Spot zone band on the water so the choice of spot is visible.
  const spot = world.spot;
  ctx.fillStyle = 'rgba(255,215,106,0.13)';
  ctx.fillRect(spot.castMin, WATER_Y + 8, spot.castMax - spot.castMin, 26);
  ctx.fillStyle = 'rgba(255,243,207,0.85)';
  ctx.font = '600 14px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(spot.name, (spot.castMin + spot.castMax) / 2, WATER_Y + 25);
  ctx.textAlign = 'left';
}

export function render(ctx, world) {
  const sky = drawSky(ctx, world.dayT, world.time);
  drawWater(ctx, sky, world.dayT, world.time);
  // Ambient fish, dimmed by depth, behind everything the player cares about.
  for (const a of world.ambient) {
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.translate(a.x, a.y); ctx.scale(a.dir, 1); ctx.translate(-a.x, -a.y);
    drawFish(ctx, a.species, a.x, a.y, a.scale, a.wag, 0, a.seed);
    ctx.restore();
  }
  // The suitor circling the bait.
  if (world.suitor && [S.WAITING, S.BITE].includes(world.state)) {
    const s = world.suitor;
    ctx.save();
    ctx.translate(s.x, s.y); ctx.scale(s.dir, 1); ctx.translate(-s.x, -s.y);
    drawFish(ctx, s.species, s.x, s.y, s.scale, s.wag, world.state === S.BITE ? 1 : 0.15, s.seed);
    ctx.restore();
  }
  drawPier(ctx, world.time, sky.night, {
    lean: world.state === S.FIGHT ? clamp(world.fight.tension * 0.16, 0, 0.2)
      : world.state === S.CHARGE ? -world.power * 0.14 : 0,
  });
  // Rod angle follows aim, charge pull-back, and fight strain.
  let rodAngle = world.aimAngle;
  let bend = 0.04;
  if (world.state === S.CHARGE) { rodAngle = -0.62 - world.power * 0.55; bend = world.power * 0.4; }
  if (world.state === S.FLYING) { rodAngle = -0.28; bend = 0.18; }
  if (world.state === S.FIGHT) { rodAngle = -0.5; bend = clamp(world.fight.tension * 0.62, 0.1, 0.95); }
  if ([S.WAITING, S.BITE].includes(world.state)) { rodAngle = -0.46; bend = world.state === S.BITE ? 0.3 : 0.08; }
  const tip = drawRod(ctx, rodAngle, bend);
  drawAimGuide(ctx, world);
  // Line, bobber, lure, hooked fish.
  const b = world.bobber;
  if (b && world.state === S.FLYING) {
    drawLine(ctx, tip, b, 0.25);
    drawBobber(ctx, b.x, b.y, 0, world.time);
  } else if (b && [S.WAITING, S.BITE].includes(world.state)) {
    const dip = world.state === S.BITE ? 0.85 : (world.bobberDip > 0 ? 0.4 : 0.05);
    drawLine(ctx, tip, { x: b.x, y: WATER_Y }, world.state === S.BITE ? 0.55 : 0.12);
    const bobY = drawBobber(ctx, b.x, WATER_Y, dip, world.time);
    if (world.hook) {
      ctx.strokeStyle = 'rgba(245,250,255,0.55)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(b.x, bobY + 8);
      ctx.quadraticCurveTo(b.x + 14, (WATER_Y + world.hook.y) / 2, world.hook.x, world.hook.y);
      ctx.stroke();
    }
    drawLure(ctx, world);
    if (world.state === S.BITE) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '700 54px Georgia, serif'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(20,26,40,0.85)'; ctx.lineWidth = 6;
      const bounce = Math.abs(Math.sin(world.time * 9)) * 10;
      ctx.strokeText('!', b.x, WATER_Y - 52 - bounce);
      ctx.fillText('!', b.x, WATER_Y - 52 - bounce);
      ctx.textAlign = 'left';
    }
  } else if (world.state === S.FIGHT && world.fight) {
    const f = world.fight;
    const leap = f.leapT > 0 ? Math.sin((0.75 - f.leapT) / 0.75 * Math.PI) : 0;
    const fy = f.y - leap * 150;
    const mouthX = f.x + f.dir * f.species.len * f.scale * 0.5;
    drawLine(ctx, tip, { x: mouthX, y: fy }, clamp(f.tension, 0, 1.2));
    ctx.save();
    ctx.translate(f.x, fy);
    ctx.rotate(leap > 0 ? -f.dir * 0.48 * leap : clamp((f.y - WATER_Y) * 0.001, 0, 0.2) * f.dir);
    ctx.scale(f.dir, 1); ctx.translate(-f.x, -fy);
    drawFish(ctx, f.species, f.x, fy, f.scale * 1.12, f.wag, f.mouth, f.seed);
    ctx.restore();
    if (leap > 0.25 && Math.random() < 0.5) world.splash(f.x, WATER_Y, 2);
  }
  // Ripples and splash particles.
  for (const r of world.ripples) {
    ctx.strokeStyle = `rgba(235,252,255,${Math.max(0, r.alpha)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y + 3, r.r, r.r * 0.24, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(230,248,255,0.9)';
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life * 1.8, 0, 1);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Interface.
  if (world.state !== S.TITLE) ui.drawHud(ctx, world);
  ui.drawPowerMeter(ctx, world);
  ui.drawTensionMeter(ctx, world);
  ui.drawCaughtCard(ctx, world);
  if (world.state === S.TITLE) ui.drawTitle(ctx, world);
  if (world.state === S.DAY_END && !world.overlay) ui.drawDayEnd(ctx, world);
  if (world.overlay === 'shop') ui.drawShop(ctx, world);
  if (world.overlay === 'log') ui.drawLogPanel(ctx, world);
  if (world.overlay === 'help') ui.drawHelp(ctx);
  void rodTip;
}
