// The fish of Lantern Lake. Every species has its own body plan (length, depth, tail,
// fin), its own paint (back, belly, stripe, spots) and its own temper in a fight, so a
// hooked fish can be read at a glance: a long low shape runs, a round one bulldogs.

export const SPECIES = [
  { id: 'dace', name: 'Sunscale Dace', spots: ['reeds', 'deep'], weight: 46, kg: [0.2, 0.9],
    coinsPerKg: 14, strength: 0.35, speed: 1.15, len: 54, depthRatio: 0.34, tail: 'fork',
    back: '#e8a13c', belly: '#f7e3b0', stripe: '#fff3cf', pattern: 'scales', blurb: 'A coin of sunlight with fins.' },
  { id: 'perch', name: 'Mist Perch', spots: ['reeds', 'deep'], weight: 34, kg: [0.4, 1.8],
    coinsPerKg: 18, strength: 0.55, speed: 1.0, len: 68, depthRatio: 0.46, tail: 'fan',
    back: '#4d8f6a', belly: '#dcebc8', stripe: '#2e5c42', pattern: 'bars', blurb: 'Striped like rain on reeds.' },
  { id: 'carp', name: 'Velvet Carp', spots: ['reeds', 'deep'], weight: 22, kg: [1.2, 5.5],
    coinsPerKg: 16, strength: 0.8, speed: 0.8, len: 96, depthRatio: 0.5, tail: 'fan',
    back: '#9c5a78', belly: '#f2d7c9', stripe: '#e8b4c8', pattern: 'scales', blurb: 'Slow, round, and worth the wait.' },
  { id: 'trout', name: 'Amber Trout', spots: ['deep', 'rocks'], weight: 24, kg: [0.6, 3.2],
    coinsPerKg: 30, strength: 0.95, speed: 1.35, len: 88, depthRatio: 0.36, tail: 'fork',
    back: '#8a5a34', belly: '#f4dfae', stripe: '#e08a3c', pattern: 'spots', blurb: 'Leaps first, thinks later.' },
  { id: 'pike', name: 'Reed Pike', spots: ['reeds', 'rocks'], weight: 13, kg: [1.5, 6.5],
    coinsPerKg: 26, strength: 1.15, speed: 1.5, len: 128, depthRatio: 0.26, tail: 'fork',
    back: '#3f6b4f', belly: '#e6ecc0', stripe: '#cfe08a', pattern: 'spots', blurb: 'A green arrow with teeth.' },
  { id: 'catfish', name: 'Lantern Catfish', spots: ['deep'], weight: 12, kg: [2.5, 9.0],
    coinsPerKg: 24, strength: 1.3, speed: 0.7, len: 122, depthRatio: 0.42, tail: 'round',
    back: '#4a4a72', belly: '#c9c4de', stripe: '#8f8fc0', pattern: 'plain', whiskers: true,
    blurb: 'Feels the world through its whiskers.' },
  { id: 'eel', name: 'Moon Eel', spots: ['deep', 'rocks'], weight: 8, kg: [0.8, 3.8],
    coinsPerKg: 44, strength: 1.05, speed: 1.25, len: 142, depthRatio: 0.18, tail: 'ribbon',
    back: '#7d8fb8', belly: '#eef2ff', stripe: '#ffffff', pattern: 'glow', blurb: 'A ribbon of moonlight, mostly muscle.' },
  { id: 'mossback', name: 'Old Mossback', spots: ['rocks'], weight: 2.2, kg: [7.0, 14.0],
    coinsPerKg: 60, strength: 1.9, speed: 0.95, len: 168, depthRatio: 0.52, tail: 'fan',
    back: '#39543e', belly: '#d8e2b8', stripe: '#7fae5a', pattern: 'moss', blurb: 'Older than the pier. The lake\u2019s landlord.' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

/** Pick a species for a spot; lure rareBoost and dusk tilt the table toward the rare. */
export function rollSpecies(spotId, rareBoost, rand) {
  const pool = SPECIES.filter((s) => s.spots.includes(spotId));
  let total = 0;
  const weights = pool.map((s) => {
    const rare = s.weight < 15 ? 1 + rareBoost : 1;
    const w = s.weight * rare;
    total += w;
    return w;
  });
  let r = rand() * total;
  for (let i = 0; i < pool.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** Weight in kg, skewed small: most fish are modest, a few are stories. */
export function rollWeight(species, rand) {
  const [lo, hi] = species.kg;
  const t = Math.pow(rand(), 1.6);
  return Math.round((lo + (hi - lo) * t) * 10) / 10;
}

export function fishValue(species, kg) {
  return Math.max(2, Math.round(species.coinsPerKg * kg));
}
