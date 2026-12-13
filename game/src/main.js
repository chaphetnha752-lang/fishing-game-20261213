// Lantern Tide entry point: canvas scaling, the fixed-step loop, and the optional
// screenshot scenes. The game itself lives in world.js; this file only feeds it time
// and input and hands each frame to render.js.

import { VIEW, STEP } from './config.js';
import { World } from './world.js';
import { Input } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;
const world = new World(seed);
const input = new Input(canvas, world, document.getElementById('status'));
const shot = params.get('shot');
if (shot) stageShot(shot, world);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function draw() {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const ox = (canvas.width - VIEW.width * scale) / 2;
  const oy = (canvas.height - VIEW.height * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1626';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  ctx.beginPath(); ctx.rect(0, 0, VIEW.width, VIEW.height); ctx.clip();
  render(ctx, world);
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) {
    // A staged screenshot frame: render the scene as staged, gently alive.
    world.time += elapsed * 0.12;
    if (world.fight) world.fight.wag += elapsed * 2;
    draw();
    requestAnimationFrame(frame);
    return;
  }
  if (!input.paused) {
    accumulator += elapsed;
    const verbs = input.frame();
    while (accumulator >= STEP) {
      world.step(STEP, verbs);
      accumulator -= STEP;
    }
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
