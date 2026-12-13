// The reel fight. Hold to reel: distance closes but tension climbs. Ease off
// and tension bleeds away while the fish takes line back. Fish surge left or
// right — counter with A/D (or arrows) to knock tension down and tire them.
// Keeping tension in the green zone drains stamina fastest. Pin the tension
// at the cap and the line snaps.

import { gearOf } from './state.js';

export const GREEN_ZONE = [0.34, 0.74];

export function beginFight(state, hooked) {
  const startDistance = 14 + state.castQuality * 16 + hooked.kg * 0.7;
  state.fight = {
    distance: startDistance,
    startDistance,
    tension: 0.3,
    stamina: 1,
    surge: 0,            // -1 left, 0 none, +1 right
    surgeTimer: state.rng.range(1.2, 2.2),
    surgeLeft: 0,        // seconds left in the current surge
    countered: false,
    strain: 0,           // seconds spent pinned at max tension
    fishX: state.bobber.x,
    fishY: state.bobber.y + 26,
    leap: 0,             // 0..1 leap arc when the fish breaks the surface
    reelClickTimer: 0,
  };
  state.mode = 'fight';
}

// events: array the caller drains for sound ('click' | 'surge' | 'counter' | 'snap' | 'caught')
export function updateFight(state, dt, input, events) {
  const f = state.fight;
  const hooked = state.hooked;
  const cap = gearOf(state, 'line').tensionCap;
  const strength = hooked.species.strength * (0.75 + Math.min(0.6, hooked.kg * 0.05));

  // Surge scheduling: stronger fish surge more often and pull harder.
  f.surgeTimer -= dt;
  if (f.surge === 0 && f.surgeTimer <= 0) {
    f.surge = state.rng.chance(0.5) ? -1 : 1;
    f.surgeLeft = state.rng.range(0.9, 1.5);
    f.countered = false;
    events.push('surge');
  }
  if (f.surge !== 0) {
    f.surgeLeft -= dt;
    if (input.counter === f.surge && !f.countered) {
      f.countered = true;
      f.tension = Math.max(0.08, f.tension - 0.34);
      f.stamina = Math.max(0, f.stamina - 0.09);
      f.surge = 0;
      f.surgeTimer = state.rng.range(1.6, 2.8);
      events.push('counter');
    } else if (input.counter === -f.surge && !f.countered) {
      f.countered = true; // leaned the wrong way: the fish gains
      f.tension += 0.16;
      f.distance += 1.6;
    } else if (f.surgeLeft <= 0) {
      f.surge = 0;
      f.surgeTimer = state.rng.range(1.4, 2.6);
    }
  }

  const surging = f.surge !== 0;
  if (input.reeling) {
    const pull = (surging ? 0.34 : 0.16) * strength + 0.1;
    f.tension += pull * dt * 1.9;
    const closeRate = (2.6 + f.stamina * -0.8) * (surging ? 0.35 : 1);
    f.distance -= Math.max(0.7, closeRate) * dt;
    f.reelClickTimer -= dt;
    if (f.reelClickTimer <= 0) { f.reelClickTimer = 0.09; events.push('click'); }
  } else {
    f.tension -= dt * 0.85;
    f.distance += dt * (surging ? 2.4 * strength : 0.55) * (0.4 + f.stamina);
  }
  if (surging) f.tension += dt * 0.22 * strength;

  f.tension = Math.max(0, Math.min(cap, f.tension));
  const inGreen = f.tension >= GREEN_ZONE[0] && f.tension <= GREEN_ZONE[1];
  f.stamina -= dt * (inGreen ? 0.075 : 0.022) * (input.reeling ? 1.25 : 0.7);
  f.stamina = Math.max(0, f.stamina);

  if (f.tension >= cap - 0.001) {
    f.strain += dt;
    if (f.strain > 0.85) { events.push('snap'); return; }
  } else {
    f.strain = Math.max(0, f.strain - dt * 2);
  }

  // Fish position: distance maps to screen x; surges drag it sideways and
  // a tired fish wallows near the surface, occasionally leaping.
  const targetX = 470 + (f.distance / f.startDistance) * 560 + f.surge * 46;
  f.fishX += (targetX - f.fishX) * Math.min(1, dt * 3.2);
  if (f.leap > 0) f.leap = Math.max(0, f.leap - dt * 1.5);
  else if (state.rng.chance(dt * (f.stamina < 0.55 ? 0.22 : 0.07))) f.leap = 1;

  if (f.distance <= 1.1 || f.stamina <= 0) events.push('caught');
}
