// Game state: one plain object the whole game reads and mutates.
// Screens: 'title' | 'play' | 'ledger'. Inside play, `mode` is the fishing
// state machine: idle → charging → flying → waiting → bite → fight → landing.

import { PHASES, SPOTS, GEAR, STARTING_SHELLS, STARTING_BAIT, DAY_LENGTH_SECONDS } from './config.js';
import { createRng } from './random.js';

export function createState(seed) {
  return {
    rng: createRng(seed),
    seed,
    screen: 'title',
    mode: 'idle',
    paused: false,
    shotMode: false,          // staged screenshot state: timers frozen
    animTime: 0,              // seconds, drives waves/lantern flicker
    day: 1,
    dayClock: 0,              // seconds into the shift
    spotIndex: 0,
    shells: STARTING_SHELLS,
    bait: STARTING_BAIT,
    gearTier: { rod: 0, line: 0, lure: 0, lantern: 0 },
    catchesToday: 0,
    earnedToday: 0,
    bestTodayKg: 0,
    totalCatches: 0,
    log: {},                  // speciesId -> {count, bestKg}
    panel: null,              // null | 'shop' | 'log'
    shopCursor: 0,
    message: '',
    messageTimer: 0,
    // Casting / bobber
    charge: 0, chargeDir: 1, aimAngle: -0.7,
    bobber: { x: 0, y: 0, vx: 0, vy: 0, dip: 0, landed: false },
    castQuality: 0,           // 0..1, how far the cast reached
    rings: [],                // expanding splash rings {x,y,r,alpha}
    particles: [],            // droplets {x,y,vx,vy,life,color,size}
    // Waiting / bite
    waitTimer: 0, nibbleTimer: 0, nibbleDip: 0, fishShadow: null,
    hooked: null,             // {species, kg, value} once hooked
    biteWindowLeft: 0, biteWindowTotal: 0,
    // Fight
    fight: null,              // {distance, tension, stamina, surge, surgeTimer, strain, fishX, fishY, leap}
    landing: null,            // {t, fromX, fromY}
    catchCard: null,          // {species, kg, value, timer, isRecord}
    rodBend: 0,               // 0..1, how hard the rod is working (rendering)
    shake: 0,
  };
}

export const spotOf = (state) => SPOTS[state.spotIndex];
export const phaseIndexOf = (state) =>
  Math.min(PHASES.length - 1, Math.floor((state.dayClock / DAY_LENGTH_SECONDS) * PHASES.length));
export const phaseOf = (state) => PHASES[phaseIndexOf(state)];

// Blend factor 0..1 through the current phase, for palette cross-fades.
export function phaseBlend(state) {
  const per = DAY_LENGTH_SECONDS / PHASES.length;
  return (state.dayClock % per) / per;
}

export const gearOf = (state, kind) => GEAR[kind][state.gearTier[kind]];

export function say(state, text, seconds = 2.6) {
  state.message = text;
  state.messageTimer = seconds;
}

export function recordCatch(state, species, kg, value) {
  const entry = state.log[species.id] ?? { count: 0, bestKg: 0 };
  const isRecord = kg > entry.bestKg && entry.count > 0;
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, kg);
  state.log[species.id] = entry;
  state.catchesToday += 1;
  state.totalCatches += 1;
  state.earnedToday += value;
  state.shells += value;
  state.bestTodayKg = Math.max(state.bestTodayKg, kg);
  return isRecord;
}

export function startNextDay(state) {
  state.day += 1;
  state.dayClock = 0;
  state.catchesToday = 0;
  state.earnedToday = 0;
  state.bestTodayKg = 0;
  state.bait = Math.max(state.bait, 8); // the harbor leaves you a few worms
  state.screen = 'play';
  state.mode = 'idle';
  state.panel = null;
  state.hooked = null;
  state.fight = null;
  say(state, `Day ${state.day}. The lanterns are lit again.`);
}
