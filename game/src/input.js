// Keyboard and mouse, translated into the few verbs the world understands:
// aim, charge/release, strike, reel, lean, and panel toggles. Pointer coordinates
// are converted into the 1280x720 logical frame the renderer draws.

import { VIEW, PIER, clamp } from './config.js';
import { ensureAudio, toggleMute } from './audio.js';
import { shopButtons, spotTabRects } from './ui.js';
import { S } from './world.js';

export class Input {
  constructor(canvas, world, statusEl) {
    this.canvas = canvas;
    this.world = world;
    this.statusEl = statusEl;
    this.mouse = { x: 760, y: 240, down: false };
    this.keys = new Set();
    this.paused = false;
    canvas.addEventListener('pointermove', (e) => { this.mouse = { ...this.mouse, ...this.toLogical(e) }; });
    canvas.addEventListener('pointerdown', (e) => {
      ensureAudio();
      this.mouse = { ...this.toLogical(e), down: true };
      this.press();
    });
    window.addEventListener('pointerup', () => {
      if (this.mouse.down && world.state === S.CHARGE) world.releaseCast();
      this.mouse.down = false;
    });
    window.addEventListener('keydown', (e) => this.keyDown(e));
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space' && world.state === S.CHARGE) world.releaseCast();
    });
  }

  toLogical(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const ox = (rect.width - VIEW.width * scale) / 2;
    const oy = (rect.height - VIEW.height * scale) / 2;
    return {
      x: clamp((e.clientX - rect.left - ox) / scale, 0, VIEW.width),
      y: clamp((e.clientY - rect.top - oy) / scale, 0, VIEW.height),
    };
  }

  press() {
    const world = this.world;
    const { x, y } = this.mouse;
    if (world.overlay === 'shop') {
      for (const b of shopButtons(world)) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          if (b.action === 'sell') world.sellCreel();
          else if (b.action === 'buy') world.buyGear(b.kind);
          else if (b.action === 'close') world.overlay = null;
          return;
        }
      }
      return;
    }
    if (world.overlay) { world.overlay = null; return; }
    for (const tab of spotTabRects()) {
      if (x >= tab.x && x <= tab.x + tab.w && y >= tab.y && y <= tab.y + tab.h) {
        world.setSpot(tab.index);
        return;
      }
    }
    if (world.state === S.AIM) world.beginCharge();
    else world.pressAction();
    this.announce();
  }

  keyDown(e) {
    const world = this.world;
    ensureAudio();
    if (['Space', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(e.code);
    if (e.code === 'Digit1') world.setSpot(0);
    else if (e.code === 'Digit2') world.setSpot(1);
    else if (e.code === 'Digit3') world.setSpot(2);
    else if (e.code === 'KeyB') world.overlay = world.overlay === 'shop' ? null : 'shop';
    else if (e.code === 'KeyL') world.overlay = world.overlay === 'log' ? null : 'log';
    else if (e.code === 'KeyH') world.overlay = world.overlay === 'help' ? null : 'help';
    else if (e.code === 'KeyP') { this.paused = !this.paused; world.say(this.paused ? 'Paused — press P to resume.' : 'Back to the water.'); }
    else if (e.code === 'KeyM') world.say(toggleMute() ? 'Sound off.' : 'Sound on.');
    else if (e.code === 'Escape') world.overlay = null;
    else if (e.code === 'Space' || e.code === 'Enter') {
      if (world.overlay) world.overlay = null;
      else if (world.state === S.AIM) world.beginCharge();
      else world.pressAction();
    }
    this.announce();
  }

  announce() {
    if (this.statusEl) this.statusEl.textContent = this.world.message || this.world.state;
  }

  /** The per-step verb bundle the world consumes. */
  frame() {
    const aimAngle = Math.atan2(this.mouse.y - PIER.rodHandY, Math.max(60, this.mouse.x - PIER.rodHandX));
    let lean = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) lean -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) lean += 1;
    return {
      aimAngle,
      reeling: this.mouse.down || this.keys.has('Space'),
      lean,
    };
  }
}
