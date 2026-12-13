// Fish behaviour: who shows up at a spot and phase, how big they roll, and
// the nibble-vs-bite rhythm the player has to read.

import { SPECIES, RARITY_WEIGHT } from './config.js';
import { spotOf, phaseIndexOf, gearOf } from './state.js';

// Weight of a species for the next bite. Far casts (castQuality) and better
// lures both tilt the table toward bigger, rarer fish.
export function biteTable(state) {
  const spot = spotOf(state);
  const phase = phaseIndexOf(state);
  const lureBonus = gearOf(state, 'lure').rarityBonus;
  const entries = [];
  for (const species of SPECIES) {
    if (!species.spots.includes(spot.id)) continue;
    let weight = RARITY_WEIGHT[species.rarity] * species.activity[phase];
    if (species.rarity !== 'common') {
      weight *= 1 + lureBonus + state.castQuality * 1.1;
    }
    if (species.maxKg > 4) weight *= 0.45 + state.castQuality; // big fish live far out
    if (weight > 0.01) entries.push({ species, weight });
  }
  return entries;
}

export function rollFish(state) {
  const entry = state.rng.weighted(biteTable(state));
  const species = entry.species;
  // Skew small: most fish are modest, the top of the range is a story.
  const skew = Math.pow(state.rng.next(), 1.6);
  const kg = species.minKg + (species.maxKg - species.minKg) * skew;
  const value = Math.max(2, Math.round(kg * species.valuePerKg * (0.9 + state.rng.next() * 0.3)));
  return { species, kg, value };
}

// Seconds until something finds the bait. Rarer water is slower water.
export function rollWaitSeconds(state) {
  const spot = spotOf(state);
  const base = spot.id === 'pier' ? 3.2 : spot.id === 'reef' ? 4.4 : 5.2;
  return base * state.rng.range(0.55, 1.5);
}

// How many fake nibbles precede the real bite. Reading these is the game:
// striking at a nibble scares the fish off.
export function rollNibbleCount(state, species) {
  const shy = species.rarity === 'rare' || species.rarity === 'legendary' ? 1 : 0;
  return state.rng.int(1, 3) + shy;
}

// The real-bite window: lantern gear widens it, legendary fish are quick.
export function biteWindowSeconds(state, species) {
  const lantern = gearOf(state, 'lantern').biteWindow;
  const quick = species.rarity === 'legendary' ? -0.18 : species.rarity === 'rare' ? -0.08 : 0;
  return Math.max(0.45, 0.85 + lantern + quick);
}
