// Lantern Tide rules: casting, reading a bite, and fighting a fish on tension.
// The world is a plain state object stepped at a fixed rate; rendering only reads it.
// States: title -> aim -> charge -> flying -> waiting -> bite -> fighting -> caught,
// with shop / log / help as overlays and a day-end summary when the light runs out.

import { VIEW, WATER_Y, PIER, SPOTS, GEAR, DAY_SECONDS, phaseAt, clamp, lerp } from './config.js';
import { SPECIES, rollSpecies, rollWeight, fishValue } from './species.js';
import { sfx } from './audio.js';

export const S = {
  TITLE: 'title', AIM: 'aim', CHARGE: 'charge', FLYING: 'flying', WAITING: 'waiting',
  BITE: 'bite', FIGHT: 'fight', CAUGHT: 'caught', DAY_END: 'dayEnd',
};

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  constructor(seed = 20261213) {
    this.rand = mulberry(seed);
    this.time = 0;
    this.state = S.TITLE;
    this.overlay = null; // 'shop' | 'log' | 'help' | null
    this.spotIndex = 1;
    this.day = 1;
    this.dayT = 0.04;
    this.coins = 20;
    this.gear = { rod: 0, line: 0, lure: 0 };
    this.catchLog = [];        // every fish ever caught: {speciesId, name, kg, value, day, sold}
    this.dayCatch = 0;
    this.dayValue = 0;
    this.totalEarned = 0;
    this.bestKg = 0;
    this.message = '';
    this.messageT = 0;
    this.aimAngle = -0.62;
    this.power = 0;
    this.bobber = null;        // {x, y, vx, vy, landed}
    this.hook = null;          // {x, y} under the bobber
    this.suitor = null;        // fish circling the bait before it bites
    this.waitT = 0; this.nibblesLeft = 0; this.nextNibble = 0; this.biteWindow = 0;
    this.fight = null;         // hooked fish + tension/stamina/run state
    this.lastCatch = null;
    this.caughtT = 0;
    this.particles = [];
    this.ripples = [];
    this.ambient = [];
    this.reelClickT = 0;
    this.creakT = 0;
    this.spawnAmbient();
  }

  get spot() { return SPOTS[this.spotIndex]; }
  get rod() { return GEAR.rod[this.gear.rod]; }
  get line() { return GEAR.line[this.gear.line]; }
  get lure() { return GEAR.lure[this.gear.lure]; }
  get phase() { return phaseAt(this.dayT); }
  get creel() { return this.catchLog.filter((c) => !c.sold); }
  get creelValue() { return this.creel.reduce((sum, c) => sum + c.value, 0); }

  spawnAmbient() {
    this.ambient = [];
    for (let i = 0; i < 11; i += 1) {
      const species = SPECIES[Math.floor(this.rand() * 6)];
      this.ambient.push({
        species, x: 420 + this.rand() * 800, y: 440 + this.rand() * 220,
        dir: this.rand() < 0.5 ? -1 : 1, speed: 14 + this.rand() * 26,
        scale: 0.34 + this.rand() * 0.3, wag: this.rand() * 9, seed: i + 3,
        homeY: 0,
      });
      this.ambient[i].homeY = this.ambient[i].y;
    }
  }

  say(text, seconds = 3.2) { this.message = text; this.messageT = seconds; }

  startDay() {
    this.state = S.AIM;
    this.overlay = null;
    this.bobber = null; this.hook = null; this.fight = null; this.suitor = null;
    this.say(`Day ${this.day} — ${this.spot.name}. Hold to charge a cast, release to throw.`);
  }

  setSpot(index) {
    if (index === this.spotIndex || index < 0 || index >= SPOTS.length) return;
    if (![S.AIM, S.TITLE].includes(this.state)) { this.say('Reel in before moving spots.'); return; }
    this.spotIndex = index;
    this.say(`${this.spot.name}: ${this.spot.blurb}`);
  }

  // ---- casting ------------------------------------------------------------
  beginCharge() {
    if (this.state !== S.AIM || this.overlay) return;
    this.state = S.CHARGE;
    this.power = 0;
    sfx.castCharge();
  }

  releaseCast() {
    if (this.state !== S.CHARGE) return;
    const power = Math.max(0.12, this.power);
    // Power places the cast inside the chosen spot's water; a better rod stretches
    // the far edge of that water, so spot choice always matters.
    const farEdge = this.spot.castMin + (this.spot.castMax - this.spot.castMin) * this.rod.castPower;
    const targetX = clamp(this.spot.castMin + power * (farEdge - this.spot.castMin), 400, 1246);
    const flight = 0.85 + power * 0.55;
    const startX = PIER.rodHandX + 150, startY = PIER.rodHandY - 120;
    this.bobber = {
      x: startX, y: startY,
      vx: (targetX - startX) / flight,
      vy: (WATER_Y - startY) / flight - 0.5 * 900 * flight,
      landed: false, targetX,
    };
    this.state = S.FLYING;
    sfx.castRelease(power);
  }

  landBobber() {
    const b = this.bobber;
    b.landed = true; b.y = WATER_Y;
    // Which water did it land in? The nearest spot's fish answer, so a short cast
    // into the shallows never hooks a falls fish.
    let best = 0, bestDist = Infinity;
    SPOTS.forEach((spot, i) => {
      const mid = (spot.castMin + spot.castMax) / 2;
      const d = Math.abs(b.x - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    this.landedSpot = SPOTS[best];
    const depth = lerp(this.landedSpot.depth[0], this.landedSpot.depth[1], 0.35 + this.rand() * 0.4);
    this.hook = { x: b.x, y: depth };
    this.state = S.WAITING;
    this.beginWait();
    this.splash(b.x, WATER_Y, 16);
    this.ripples.push({ x: b.x, y: WATER_Y, r: 6, alpha: 0.8 });
    sfx.splash(false);
    if (best !== this.spotIndex) this.say(`Landed in ${this.landedSpot.name} water.`);
  }

  beginWait() {
    const appetite = this.lure.biteRate * this.phase.bite;
    this.waitT = (2.2 + this.rand() * 4.5) / appetite;
    this.nibblesLeft = Math.floor(this.rand() * 3); // 0-2 false nibbles to read through
    this.nextNibble = this.waitT * (0.35 + this.rand() * 0.3);
    const species = rollSpecies(this.landedSpot.id, this.lure.rareBoost, this.rand);
    this.suitor = {
      species, kg: rollWeight(species, this.rand),
      x: this.hook.x + (this.rand() < 0.5 ? -260 : 260), y: this.hook.y + 30,
      dir: 1, wag: this.rand() * 9, seed: 1 + Math.floor(this.rand() * 40),
      scale: 0.75 + Math.min(0.9, species.len / 160),
    };
    this.suitor.dir = this.suitor.x < this.hook.x ? 1 : -1;
  }

  // A click / space press, interpreted by state: hook the bite, or scare the fish.
  pressAction() {
    if (this.overlay) return;
    if (this.state === S.TITLE) { this.startDay(); return; }
    if (this.state === S.DAY_END) { this.nextDay(); return; }
    if (this.state === S.CAUGHT) { this.state = S.AIM; this.bobber = null; this.hook = null; return; }
    if (this.state === S.BITE) { this.hookFish(); return; }
    if (this.state === S.WAITING) {
      // Striking at a nibble (or at nothing) spooks the suitor: reading beats mashing.
      this.splash(this.bobber.x, WATER_Y, 8);
      this.say('Too soon — you spooked it. Wait for the real take.');
      sfx.escape();
      this.suitor.x += this.suitor.dir * -320;
      this.beginWait();
    }
  }

  startBite() {
    this.state = S.BITE;
    this.biteWindow = clamp(1.15 - this.suitor.species.speed * 0.22, 0.55, 1.0);
    this.splash(this.bobber.x, WATER_Y, 12);
    this.ripples.push({ x: this.bobber.x, y: WATER_Y, r: 8, alpha: 0.95 });
    sfx.bite();
  }

  hookFish() {
    const s = this.suitor;
    const strength = s.species.strength * (0.7 + s.kg / Math.max(1, s.species.kg[1]) * 0.7);
    this.fight = {
      species: s.species, kg: s.kg, seed: s.seed, scale: s.scale,
      x: this.hook.x, y: this.hook.y, dir: s.dir, wag: s.wag,
      stamina: 1, tension: 0.45, strength,
      runT: 0.6 + this.rand() * 1.2, running: 0, runDir: 1,
      slackT: 0, overT: 0, leapT: 0, mouth: 1,
    };
    this.suitor = null;
    this.state = S.FIGHT;
    this.splash(this.bobber.x, WATER_Y, 20);
    sfx.hook();
    this.say(`${s.species.name} on! Hold to reel — ease off when it runs.`, 2.6);
  }

  // ---- the fight ----------------------------------------------------------
  stepFight(dt, input) {
    const f = this.fight;
    f.runT -= dt;
    if (f.runT <= 0) {
      // The fish decides: a surge away, a dive, or a tired pause. Stronger fish
      // surge oftener; a tired fish mostly drifts.
      const surgeChance = clamp(0.25 + f.strength * 0.3 - (1 - f.stamina) * 0.35, 0.08, 0.8);
      f.running = this.rand() < surgeChance ? 0.9 + this.rand() * 0.9 : 0;
      f.runDir = this.rand() < 0.72 ? 1 : -1; // mostly away from the pier
      f.runT = f.running > 0 ? f.running + 0.5 + this.rand() : 0.8 + this.rand() * 1.4;
      if (f.running > 0 && f.y < WATER_Y + 90 && this.rand() < 0.4) f.leapT = 0.75;
    }
    if (f.running > 0) f.running -= dt;
    const surging = f.running > 0;
    // Leaning (A/D or mouse side) against the run bleeds tension.
    const leanHelp = input.lean * -f.runDir > 0 ? 0.22 : 0;
    let tensionTarget = 0.16 + f.strength * 0.16;
    if (input.reeling) tensionTarget += 0.42;
    if (surging) tensionTarget += 0.43 * f.strength;
    tensionTarget -= leanHelp;
    f.tension = clamp(lerp(f.tension, tensionTarget, dt * 3.2), 0, 1.6);
    const cap = this.line.tensionCap;
    if (f.tension > cap) {
      f.overT += dt;
      if (f.overT > 0.55) return this.loseFish('snap');
    } else f.overT = Math.max(0, f.overT - dt * 2);
    if (f.tension < 0.14) {
      f.slackT += dt;
      if (f.slackT > 2.4) return this.loseFish('spit');
    } else f.slackT = Math.max(0, f.slackT - dt * 2);
    // Stamina drains in the sweet zone, recovers on slack.
    const sweet = f.tension > 0.34 && f.tension < cap * 0.92;
    f.stamina = clamp(f.stamina - dt * (sweet ? (0.04 + f.tension * 0.04) / (0.7 + f.strength * 0.45) : -0.012), 0, 1);
    // Movement: reeling pulls toward the pier, a surge hauls away and down.
    const pull = input.reeling ? -(58 + (1 - f.stamina) * 66) : 10;
    const surge = surging ? f.runDir * (95 + f.strength * 70) * (0.4 + f.stamina * 0.6) : 0;
    f.x = clamp(f.x + (pull + surge) * dt, 392, 1246);
    const depthTarget = surging ? WATER_Y + 150 + f.strength * 60 : WATER_Y + 44 + f.stamina * 90;
    f.y = lerp(f.y, clamp(depthTarget, WATER_Y + 26, 660), dt * 1.6);
    f.dir = surge < -20 || pull < -30 && !surging ? -1 : 1;
    f.wag += dt * (7 + f.strength * 4 + (surging ? 6 : 0));
    if (f.leapT > 0) f.leapT -= dt;
    if (this.bobber) { this.bobber.x = f.x; this.bobber.y = WATER_Y; }
    if (input.reeling) {
      this.reelClickT -= dt;
      if (this.reelClickT <= 0) { sfx.reelClick(); this.reelClickT = 0.09; }
    }
    if (f.tension > cap * 0.8) {
      this.creakT -= dt;
      if (this.creakT <= 0) { sfx.creak(f.tension / cap); this.creakT = 0.16; }
    }
    // Landed: close to the pier and spent, or simply dragged to the boards.
    if ((f.x < 452 && f.stamina < 0.45) || f.x <= 398) this.landFish();
  }

  landFish() {
    const f = this.fight;
    const value = fishValue(f.species, f.kg);
    const entry = { speciesId: f.species.id, name: f.species.name, kg: f.kg, value, day: this.day, sold: false };
    this.catchLog.push(entry);
    this.dayCatch += 1;
    this.dayValue += value;
    this.bestKg = Math.max(this.bestKg, f.kg);
    this.lastCatch = entry;
    this.fight = null;
    this.state = S.CAUGHT;
    this.caughtT = 0;
    this.splash(430, WATER_Y, 30);
    this.ripples.push({ x: 430, y: WATER_Y, r: 10, alpha: 1 });
    sfx.splash(true);
    sfx.catchChime(f.species.weight < 15);
  }

  loseFish(how) {
    const name = this.fight.species.name;
    this.fight = null; this.bobber = null; this.hook = null;
    this.state = S.AIM;
    if (how === 'snap') { sfx.snap(); this.say(`The line snapped — the ${name} keeps your lure.`); }
    else { sfx.escape(); this.say(`Slack line — the ${name} shook the hook.`); }
  }

  // ---- shop ---------------------------------------------------------------
  sellCreel() {
    const value = this.creelValue;
    if (value <= 0) { sfx.deny(); return 0; }
    for (const c of this.catchLog) c.sold = true;
    this.coins += value;
    this.totalEarned += value;
    sfx.coin();
    this.say(`Sold the creel for ${value} coins.`);
    return value;
  }

  buyGear(kind) {
    const tier = this.gear[kind] + 1;
    const item = GEAR[kind][tier];
    if (!item) { sfx.deny(); return false; }
    if (this.coins < item.price) { sfx.deny(); this.say(`Need ${item.price} coins for the ${item.name}.`); return false; }
    this.coins -= item.price;
    this.gear[kind] = tier;
    sfx.buy();
    this.say(`Bought the ${item.name}. ${item.note}`);
    return true;
  }

  nextDay() {
    this.day += 1;
    this.dayT = 0.03;
    this.dayCatch = 0;
    this.dayValue = 0;
    this.startDay();
  }

  splash(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: x + (this.rand() - 0.5) * 22, y,
        vx: (this.rand() - 0.5) * 150, vy: -(70 + this.rand() * 190),
        life: 0.45 + this.rand() * 0.4, r: 1.6 + this.rand() * 2.8,
      });
    }
  }

  // ---- main step ----------------------------------------------------------
  step(dt, input) {
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt; }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const r of this.ripples) { r.r += dt * 46; r.alpha -= dt * 0.55; }
    this.ripples = this.ripples.filter((r) => r.alpha > 0);
    // Ambient fish cruise regardless of state; the lake never empties.
    for (const a of this.ambient) {
      a.x += a.dir * a.speed * dt;
      a.y = a.homeY + Math.sin(this.time * 0.5 + a.seed) * 14;
      a.wag += dt * 5.2;
      if (a.x > 1260) a.dir = -1;
      if (a.x < 400) a.dir = 1;
    }
    if (this.overlay || this.state === S.TITLE || this.state === S.DAY_END) return;
    // The day advances while fishing; dusk ends it after the current cast resolves.
    this.dayT += dt / DAY_SECONDS;
    if (this.dayT >= 1 && [S.AIM, S.CAUGHT].includes(this.state)) {
      this.state = S.DAY_END;
      this.bobber = null; this.hook = null;
      sfx.dayEnd();
      return;
    }
    this.dayT = Math.min(this.dayT, 1);
    this.aimAngle = clamp(input.aimAngle, -1.25, -0.12);

    if (this.state === S.CHARGE) {
      this.power = clamp(this.power + dt * 0.85, 0, 1);
    } else if (this.state === S.FLYING) {
      const b = this.bobber;
      b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 900 * dt;
      if (b.y >= WATER_Y && b.vy > 0) this.landBobber();
    } else if (this.state === S.WAITING) {
      const s = this.suitor;
      // The suitor circles in, nosing toward the hook as the wait runs down.
      const approach = clamp(1 - this.waitT / 6, 0.15, 1);
      const tx = this.hook.x + Math.sin(this.time * 0.9 + s.seed) * 64 * (1 - approach * 0.75);
      const ty = this.hook.y + Math.cos(this.time * 0.7 + s.seed) * 20;
      s.x = lerp(s.x, tx, dt * (0.5 + approach));
      s.y = lerp(s.y, ty, dt * 1.4);
      s.dir = tx >= s.x ? 1 : -1;
      s.wag += dt * 6;
      this.waitT -= dt;
      this.nextNibble -= dt;
      if (this.nibblesLeft > 0 && this.nextNibble <= 0 && this.waitT > 0.7) {
        this.nibblesLeft -= 1;
        this.nextNibble = 0.8 + this.rand() * 1.1;
        this.ripples.push({ x: this.bobber.x, y: WATER_Y, r: 4, alpha: 0.55 });
        this.bobberDip = 0.22;
        sfx.nibble();
      }
      if (this.bobberDip > 0) this.bobberDip -= dt;
      if (this.waitT <= 0) this.startBite();
    } else if (this.state === S.BITE) {
      this.biteWindow -= dt;
      const s = this.suitor;
      s.x = lerp(s.x, this.hook.x - 26 * s.dir, dt * 7);
      s.y = lerp(s.y, this.hook.y, dt * 7);
      s.wag += dt * 10;
      if (this.biteWindow <= 0) {
        this.say('It felt the hook and left. Watch for the plunge, then strike.');
        sfx.escape();
        this.state = S.WAITING;
        this.beginWait();
      }
    } else if (this.state === S.FIGHT) {
      this.stepFight(dt, input);
    } else if (this.state === S.CAUGHT) {
      this.caughtT += dt;
    }
  }
}
