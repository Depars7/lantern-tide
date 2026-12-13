// Lantern Tide — static tables: species, spots, gear, day phases.
// Everything balance-related lives here so the rest of the code reads as rules.

export const VIEW = { width: 1280, height: 720 };
export const HORIZON_Y = 408;          // where sky meets sea
export const PIER_DECK_Y = 512;        // top of the pier planks
export const FISHER_X = 292;           // where the fisher stands
export const ROD_TIP = { x: 438, y: 352 };
export const DAY_LENGTH_SECONDS = 300; // one dusk-to-dawn shift, five minutes

// The four watches of the night. `sky`/`sea` are [top, bottom] gradient stops,
// `glow` tints lantern light and the moon path on the water.
export const PHASES = [
  { id: 'dusk',      name: 'Dusk',       sky: ['#2b2a55', '#c65d3b'], sea: ['#274b63', '#12283c'], glow: '#ffb35c', stars: 0.25, moon: 0.35 },
  { id: 'night',     name: 'Night',      sky: ['#101736', '#3a3566'], sea: ['#173a52', '#0a1e30'], glow: '#ffc978', stars: 0.8,  moon: 0.8 },
  { id: 'deepnight', name: 'Deep Night', sky: ['#060a24', '#1c2450'], sea: ['#0e2c44', '#051626'], glow: '#ffd28a', stars: 1,    moon: 1 },
  { id: 'dawn',      name: 'Dawn',       sky: ['#3a3a6b', '#e08a52'], sea: ['#2c5468', '#16303f'], glow: '#ffbe78', stars: 0.15, moon: 0.2 },
];

// Species table. shape: body proportions for draw-fish.js
// (length/height ratio, tail style, pattern). activity[phase] multiplies bite
// weight; spots lists where the species can be hooked at all.
export const SPECIES = [
  { id: 'cinder',   name: 'Cinder Minnow',    rarity: 'common',    minKg: 0.08, maxKg: 0.45, valuePerKg: 14, strength: 0.25,
    spots: ['pier', 'reef', 'buoy'], activity: [1.2, 0.8, 0.5, 1.1],
    shape: { ratio: 3.4, tail: 'fork', pattern: 'stripe', body: '#e07b39', belly: '#f6c177', fin: '#b34a24', mark: '#7a2d16' } },
  { id: 'brass',    name: 'Brass Perch',      rarity: 'common',    minKg: 0.3,  maxKg: 1.6,  valuePerKg: 18, strength: 0.4,
    spots: ['pier', 'reef'], activity: [1.1, 0.9, 0.6, 1.0],
    shape: { ratio: 2.5, tail: 'round', pattern: 'bands', body: '#c9a13b', belly: '#ecd28a', fin: '#8a6a1f', mark: '#5f4712' } },
  { id: 'cobalt',   name: 'Cobalt Runner',    rarity: 'uncommon',  minKg: 0.8,  maxKg: 3.4,  valuePerKg: 26, strength: 0.62,
    spots: ['pier', 'buoy'], activity: [0.9, 1.1, 0.8, 0.9],
    shape: { ratio: 3.8, tail: 'fork', pattern: 'stripe', body: '#2e6fb7', belly: '#cfe6f7', fin: '#1c4a80', mark: '#123a66' } },
  { id: 'velvet',   name: 'Velvet Ribbon Eel', rarity: 'uncommon', minKg: 0.5,  maxKg: 2.6,  valuePerKg: 34, strength: 0.55,
    spots: ['pier', 'buoy'], activity: [0.4, 1.2, 1.3, 0.3],
    shape: { ratio: 4.2, tail: 'ribbon', pattern: 'spots', body: '#5b3a8c', belly: '#b79ae0', fin: '#3c2566', mark: '#e8d9ff' } },
  { id: 'lantern',  name: 'Reef Lanternfish', rarity: 'uncommon',  minKg: 0.6,  maxKg: 2.9,  valuePerKg: 38, strength: 0.58,
    spots: ['reef'], activity: [0.7, 1.2, 1.1, 0.6],
    shape: { ratio: 2.7, tail: 'round', pattern: 'glowdots', body: '#175263', belly: '#7fc4bd', fin: '#0d3542', mark: '#ffd97a' } },
  { id: 'gilded',   name: 'Gilded Grouper',   rarity: 'rare',      minKg: 2.5,  maxKg: 9.5,  valuePerKg: 46, strength: 0.85,
    spots: ['reef', 'buoy'], activity: [0.8, 0.9, 0.7, 0.8],
    shape: { ratio: 2.2, tail: 'round', pattern: 'spots', body: '#a8742c', belly: '#e8cf9a', fin: '#6e4a18', mark: '#54380e' } },
  { id: 'stingray', name: 'Dusk Stingray',    rarity: 'rare',      minKg: 3.0,  maxKg: 11.0, valuePerKg: 44, strength: 0.9,
    spots: ['reef', 'buoy'], activity: [1.0, 0.8, 0.6, 0.9],
    shape: { ratio: 1.7, tail: 'whip', pattern: 'spots', body: '#4a5d75', belly: '#c3cfdd', fin: '#33445a', mark: '#e8eef6' } },
  { id: 'moonkoi',  name: 'Moon Koi',         rarity: 'rare',      minKg: 1.2,  maxKg: 4.8,  valuePerKg: 72, strength: 0.7,
    spots: ['buoy'], activity: [0.15, 0.9, 1.4, 0.2],
    shape: { ratio: 3.0, tail: 'fan', pattern: 'patches', body: '#f2ead8', belly: '#fffaf0', fin: '#d8c9a8', mark: '#c4503c' } },
  { id: 'aurora',   name: 'Aurora Leviathan', rarity: 'legendary', minKg: 14,   maxKg: 32,   valuePerKg: 130, strength: 1.25,
    spots: ['buoy'], activity: [0.02, 0.25, 1.0, 0.02],
    shape: { ratio: 3.1, tail: 'fan', pattern: 'glowdots', body: '#1d7a6e', belly: '#bfe8d8', fin: '#0f4f47', mark: '#8affd1' } },
];

export const RARITY_WEIGHT = { common: 100, uncommon: 42, rare: 13, legendary: 1.6 };
export const RARITY_COLOR = { common: '#c8d2dc', uncommon: '#7fd4a8', rare: '#ffc978', legendary: '#8affd1' };

// Three places to stand. depth pushes the bobber's resting line lower on
// screen; current drifts the bobber sideways while you wait.
export const SPOTS = [
  { id: 'pier', name: 'Lantern Pier', key: '1', depth: 0,  current: 2,  snagChance: 0,
    blurb: 'Calm water under the lamps. Honest fish, no surprises.' },
  { id: 'reef', name: 'Reef Shelf',   key: '2', depth: 26, current: 7,  snagChance: 0.16,
    blurb: 'Rocks below, grouper among them. Mind the snags.' },
  { id: 'buoy', name: 'Moon Buoy',    key: '3', depth: 12, current: -5, snagChance: 0.05,
    blurb: 'Far water, strange hours. Night rarities gather here.' },
];

// Gear ladders. Each tier is bought once, in order, from the shop panel.
export const GEAR = {
  rod: [
    { name: 'Bamboo Rod',    cost: 0,   castBonus: 0,    blurb: 'Bent, beloved, short.' },
    { name: 'Harbor Rod',    cost: 90,  castBonus: 90,   blurb: '+cast distance' },
    { name: 'Tidecaller Rod', cost: 260, castBonus: 190, blurb: '++cast distance' },
  ],
  line: [
    { name: 'Twine Line',    cost: 0,   tensionCap: 1.0,  blurb: 'Snaps if you bully it.' },
    { name: 'Braided Line',  cost: 80,  tensionCap: 1.22, blurb: '+tension headroom' },
    { name: 'Silksteel Line', cost: 240, tensionCap: 1.5, blurb: '++tension headroom' },
  ],
  lure: [
    { name: 'Bread Bait',    cost: 0,   rarityBonus: 0,    blurb: 'The minnows approve.' },
    { name: 'Glow Shrimp',   cost: 110, rarityBonus: 0.9,  blurb: 'Rare fish notice you sooner' },
    { name: 'Aurora Lure',   cost: 340, rarityBonus: 1.9,  blurb: 'Legends turn their heads' },
  ],
  lantern: [
    { name: 'Candle Jar',    cost: 0,   biteWindow: 0,    blurb: 'You squint at the bobber.' },
    { name: 'Harbor Lantern', cost: 70, biteWindow: 0.22, blurb: '+bite window, wider light' },
    { name: 'Moon Lantern',  cost: 210, biteWindow: 0.45, blurb: '++bite window, the pier glows' },
  ],
};

export const BAIT_PACK = { name: 'Bait ×10', cost: 25, count: 10 };
export const STARTING_SHELLS = 40;
export const STARTING_BAIT = 24;
