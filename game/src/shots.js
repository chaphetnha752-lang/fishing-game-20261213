// Screenshot scenes (?shot=cover|fight|shop|dusk). Each stages a real moment of the
// game through the world's own methods — fish are hooked with hookFish(), catches
// land in the log exactly as landFish() records them — then the normal renderer
// draws the frame. Nothing is composited; the same seed gives the same frame.

import { WATER_Y } from './config.js';
import { speciesById, fishValue } from './species.js';
import { S } from './world.js';

function recordCatch(world, speciesId, kg, sold = false) {
  const species = speciesById(speciesId);
  const entry = { speciesId, name: species.name, kg, value: fishValue(species, kg), day: world.day, sold };
  world.catchLog.push(entry);
  world.dayCatch += 1;
  world.dayValue += entry.value;
  world.bestKg = Math.max(world.bestKg, kg);
  return entry;
}

function hookSpecies(world, speciesId, kg, x, y) {
  const species = speciesById(speciesId);
  world.hook = { x, y };
  world.bobber = { x, y: WATER_Y, landed: true };
  world.suitor = { species, kg, x, y, dir: 1, wag: 2.4, seed: 9, scale: 0.8 + Math.min(0.85, species.len / 170) };
  world.hookFish();
  world.message = ''; world.messageT = 0;
  return world.fight;
}

export function stageShot(name, world) {
  world.overlay = null;
  if (name === 'fight') {
    world.dayT = 0.34; world.time = 41.2; world.coins = 132;
    world.gear = { rod: 1, line: 1, lure: 1 };
    recordCatch(world, 'dace', 0.7); recordCatch(world, 'perch', 1.4);
    recordCatch(world, 'carp', 3.1); recordCatch(world, 'trout', 1.9);
    const f = hookSpecies(world, 'pike', 4.6, 838, WATER_Y + 118);
    f.tension = 1.02; f.stamina = 0.58; f.running = 0.7; f.runDir = 1; f.dir = 1;
    world.say('It runs — ease off!', 9);
    return;
  }
  if (name === 'shop') {
    world.dayT = 0.68; world.time = 88.5; world.coins = 214;
    world.gear = { rod: 1, line: 0, lure: 1 };
    recordCatch(world, 'perch', 1.2, true); recordCatch(world, 'dace', 0.5, true);
    recordCatch(world, 'trout', 2.6); recordCatch(world, 'catfish', 5.4);
    recordCatch(world, 'carp', 2.8); recordCatch(world, 'eel', 1.7);
    world.state = S.AIM;
    world.bobber = null; world.hook = null;
    world.overlay = 'shop';
    return;
  }
  if (name === 'dusk') {
    world.dayT = 0.93; world.time = 130.7; world.coins = 96; world.spotIndex = 2;
    world.gear = { rod: 2, line: 1, lure: 2 };
    recordCatch(world, 'trout', 2.2); recordCatch(world, 'perch', 1.1);
    recordCatch(world, 'eel', 2.4);
    const species = speciesById('mossback');
    world.state = S.BITE;
    world.bobber = { x: 1024, y: WATER_Y, landed: true };
    world.hook = { x: 1024, y: WATER_Y + 168 };
    world.suitor = { species, kg: 9.8, x: 972, y: WATER_Y + 168, dir: 1, wag: 3.1, seed: 14, scale: 1.35 };
    world.biteWindow = 0.8;
    world.say('Something old has taken the Moonmoth…', 9);
    return;
  }
  // Cover: dawn, an Amber Trout leaping on a taut line, the day's log beside it.
  world.dayT = 0.1; world.time = 18.4; world.coins = 74;
  world.gear = { rod: 1, line: 1, lure: 1 };
  recordCatch(world, 'dace', 0.8); recordCatch(world, 'perch', 1.6);
  recordCatch(world, 'carp', 2.9);
  const f = hookSpecies(world, 'trout', 2.8, 724, WATER_Y + 52);
  f.tension = 0.78; f.stamina = 0.44; f.leapT = 0.42; f.dir = 1; f.mouth = 1;
  world.say('Amber Trout on! Hold to reel — ease off when it runs.', 9);
}
