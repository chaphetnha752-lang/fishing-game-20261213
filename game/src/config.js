// Lantern Tide — shared numbers: the frame, the pier, the day, and the gear ladder.
// The whole game is drawn in a 1280x720 logical frame and scaled to the window, so a
// screenshot and a fullscreen monitor show the same composition.

export const VIEW = { width: 1280, height: 720 };
export const WATER_Y = 392;            // the surface line; below it the lake is a cutaway
export const LAKE_FLOOR = 692;
export const PIER = { x: 96, deckY: 356, fisherX: 252, rodHandX: 286, rodHandY: 296 };
export const DAY_SECONDS = 360;        // one fishing day, dawn to lantern-light
export const STEP = 1 / 120;           // fixed simulation step

// Three spots along the shore. Depth and cover decide which fish cruise there and how
// far a cast must travel; the far rocks pay best and snag hardest.
export const SPOTS = [
  { id: 'reeds', name: 'Reed Shallows', key: '1', castMin: 430, castMax: 760, depth: [430, 560],
    blurb: 'Warm shallows. Quick bites, small fish.', tint: '#7fd4c1' },
  { id: 'deep', name: 'Lantern Deep', key: '2', castMin: 620, castMax: 1020, depth: [470, 650],
    blurb: 'The old channel. Patient fish, honest weight.', tint: '#5aa7e8' },
  { id: 'rocks', name: 'Mistfall Rocks', key: '3', castMin: 820, castMax: 1210, depth: [500, 672],
    blurb: 'Cold falls water. Rare mouths, hard runs.', tint: '#b49ae8' },
];

// Gear ladder. Each tier is bought once at the shop with coins from sold fish and
// changes the cast or the fight in a way the player can feel, not just a bigger number.
export const GEAR = {
  rod: [
    { name: 'Bamboo Rod', price: 0, castPower: 1.0, note: 'Your grandfather\u2019s. Honest flex.' },
    { name: 'Split-Cane Rod', price: 90, castPower: 1.18, note: 'Longer casts, softer tip.' },
    { name: 'Glassfiber Rod', price: 240, castPower: 1.38, note: 'Reaches the falls pool.' },
    { name: 'Lanternwood Rod', price: 520, castPower: 1.62, note: 'Casts like a thrown spark.' },
  ],
  line: [
    { name: 'Hemp Line', price: 0, tensionCap: 1.0, note: 'Snaps if you bully it.' },
    { name: 'Braided Line', price: 70, tensionCap: 1.3, note: 'Forgives a hard surge.' },
    { name: 'Silksteel Line', price: 200, tensionCap: 1.65, note: 'Holds a Mossback\u2019s run.' },
  ],
  lure: [
    { name: 'Bread Crumb', price: 0, biteRate: 1.0, rareBoost: 0, note: 'Everything nibbles bread.' },
    { name: 'Firefly Lure', price: 110, biteRate: 1.35, rareBoost: 0.6, note: 'Glows. Night fish notice.' },
    { name: 'Moonmoth Lure', price: 300, biteRate: 1.6, rareBoost: 1.4, note: 'Wings that hum on the water.' },
  ],
};

// The day in four moods. `light` drives the sky gradient, `bite` the fish appetite.
export const PHASES = [
  { name: 'Dawn', until: 0.25, bite: 1.25 },
  { name: 'Morning', until: 0.5, bite: 1.0 },
  { name: 'Afternoon', until: 0.75, bite: 0.85 },
  { name: 'Lantern Dusk', until: 1.01, bite: 1.35 },
];

export function phaseAt(dayT) {
  return PHASES.find((p) => dayT < p.until) || PHASES[PHASES.length - 1];
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
