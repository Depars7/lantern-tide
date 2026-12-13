// Lantern Tide — main loop and the fishing state machine.
// idle → charging → flying → waiting → bite → fight → landing → idle,
// with title and day-ledger screens around it. ?seed=N makes a run
// reproducible; ?shot=cover|bite|fight|ledger stages real game states
// (same code paths, pre-seeded) for the entry screenshots.

import { VIEW, SPOTS, SPECIES, GEAR, BAIT_PACK, DAY_LENGTH_SECONDS } from './config.js';
import { seedFromUrl } from './random.js';
import { createState, spotOf, say, recordCatch, startNextDay } from './state.js';
import { beginCharge, updateCharge, releaseCast, updateFlight, waterSurfaceY, spawnRing, spawnDroplets, updateWaterFx } from './cast.js';
import { rollFish, rollWaitSeconds, rollNibbleCount, biteWindowSeconds } from './fish.js';
import { beginFight, updateFight } from './reel.js';
import { renderScene } from './render.js';
import {
  drawTopBar, drawPromptAndMessage, drawChargeMeter, drawFightMeter, drawCatchCard,
  drawShopPanel, drawLogPanel, drawTitle, drawLedger, drawPause, drawSpotBlurb,
  spotButtonRect, SHOP_ITEMS,
} from './hud.js';
import { createInput } from './input.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = createState(seedFromUrl());
const input = createInput(canvas, VIEW);

function announce(text) { if (statusEl) statusEl.textContent = text; }

// ------------------------------------------------------------------ actions

function switchSpot(index) {
  if (state.mode !== 'idle' || index === state.spotIndex) return;
  state.spotIndex = index;
  say(state, `${SPOTS[index].name} — ${SPOTS[index].blurb}`, 3.2);
  announce(`Moved to ${SPOTS[index].name}`);
}

function tryStartCharge() {
  if (state.panel) return;
  if (state.bait <= 0) {
    say(state, 'Out of bait! Press B and buy some from the shop.');
    sfx.denied();
    return;
  }
  beginCharge(state);
}

function onSplash() {
  sfx.plop();
  const spot = spotOf(state);
  if (state.rng.chance(spot.snagChance)) {
    state.bait -= 1;
    state.mode = 'idle';
    say(state, 'Snagged on the reef! The bait is gone.');
    sfx.snap();
    return;
  }
  state.mode = 'waiting';
  state.hooked = rollFish(state);
  state.waitTimer = rollWaitSeconds(state);
  state.nibblesLeft = rollNibbleCount(state, state.hooked.species);
  state.nibbleTimer = state.waitTimer * state.rng.range(0.3, 0.55);
  state.fishShadow = {
    species: state.hooked.species, kg: state.hooked.kg,
    x: state.bobber.x + 130, dir: -1, phase: state.rng.range(0, 6),
  };
}

function scareFish() {
  state.mode = 'idle';
  state.hooked = null;
  state.fishShadow = null;
  say(state, 'Too eager — you scared it off. Wait for the plunge.');
  sfx.splash();
}

function loseBait() {
  state.bait -= 1;
  state.mode = 'idle';
  state.hooked = null;
  state.fishShadow = null;
  say(state, 'Too slow — it took the bait and left.');
}

function setHook() {
  sfx.hookSet();
  sfx.splash();
  spawnRing(state, state.bobber.x, state.bobber.y, 1.4);
  spawnDroplets(state, state.bobber.x, state.bobber.y, 22, '#e8f4ff');
  state.shake = 0.5;
  beginFight(state, state.hooked);
  say(state, `Hooked! Something ${state.hooked.kg > 3 ? 'heavy' : 'lively'} is on.`, 1.8);
  announce('Fish hooked');
}

function onLineSnap() {
  sfx.snap();
  state.shake = 0.8;
  state.mode = 'idle';
  state.fight = null;
  state.hooked = null;
  state.fishShadow = null;
  state.bait -= 1;
  say(state, 'The line snapped! Ease off when it runs red.');
  announce('Line snapped');
}

function beginLanding() {
  const f = state.fight;
  state.landing = {
    t: 0, x: f.fishX, y: f.fishY, angle: -0.6,
    fromX: f.fishX, fromY: f.fishY,
  };
  state.mode = 'landing';
  sfx.splash();
  spawnDroplets(state, f.fishX, f.fishY, 26, '#e8f4ff');
}

function finishCatch() {
  const { species, kg, value } = state.hooked;
  const isRecord = recordCatch(state, species, kg, value);
  state.catchCard = { species, kg, value, timer: 3.4, isRecord };
  state.mode = 'idle';
  state.fight = null;
  state.landing = null;
  state.hooked = null;
  state.fishShadow = null;
  state.bait -= 1;
  sfx.catchChime(species.rarity === 'legendary');
  sfx.coin();
  announce(`Caught ${species.name}, ${kg.toFixed(2)} kilograms, worth ${value} shells`);
}

function buySelected() {
  const kind = SHOP_ITEMS[state.shopCursor];
  if (kind === 'bait') {
    if (state.shells < BAIT_PACK.cost) { sfx.denied(); say(state, 'Not enough shells.'); return false; }
    state.shells -= BAIT_PACK.cost;
    state.bait += BAIT_PACK.count;
    sfx.coin();
    say(state, `Bought ${BAIT_PACK.name}. Bait: ${state.bait}`);
    return true;
  }
  const next = GEAR[kind][state.gearTier[kind] + 1];
  if (!next) { sfx.denied(); return false; }
  if (state.shells < next.cost) { sfx.denied(); say(state, `Not enough shells for the ${next.name}.`); return false; }
  state.shells -= next.cost;
  state.gearTier[kind] += 1;
  sfx.coin();
  say(state, `${next.name} equipped!`);
  announce(`Bought ${next.name}`);
  return true;
}

function endDay() {
  state.screen = 'ledger';
  state.mode = 'idle';
  state.panel = null;
  state.hooked = null;
  state.fight = null;
  announce(`Day ${state.day} over. ${state.catchesToday} caught, ${state.earnedToday} shells earned.`);
}

// ------------------------------------------------------------------ update

function updateWaiting(dt) {
  const b = state.bobber;
  const spot = spotOf(state);
  b.x += spot.current * dt;
  b.x = Math.max(452, Math.min(VIEW.width - 40, b.x));
  b.y = waterSurfaceY(b.x, state.animTime, spot.depth);
  state.nibbleDip = Math.max(0, state.nibbleDip - dt * 3.2);
  if (state.fishShadow) {
    const s = state.fishShadow;
    const target = b.x + Math.sin(state.animTime * 0.8 + s.phase) * 46;
    s.dir = target < s.x ? -1 : 1;
    s.x += (target - s.x) * Math.min(1, dt * 1.1);
  }
  state.waitTimer -= dt;
  state.nibbleTimer -= dt;
  if (state.nibblesLeft > 0 && state.nibbleTimer <= 0 && state.waitTimer > 0.5) {
    state.nibblesLeft -= 1;
    state.nibbleDip = 1;
    state.nibbleTimer = state.rng.range(0.7, 1.6);
    spawnRing(state, b.x, b.y, 0.55);
    sfx.nibble();
  }
  if (state.waitTimer <= 0) {
    state.mode = 'bite';
    state.biteWindowTotal = biteWindowSeconds(state, state.hooked.species);
    state.biteWindowLeft = state.biteWindowTotal;
    spawnRing(state, b.x, b.y, 1.5);
    spawnDroplets(state, b.x, b.y, 14, '#e8f4ff');
    sfx.bite();
    announce('Bite! Strike now');
  }
}

function updatePlay(dt) {
  // Spot switching + panels only between casts
  if (state.mode === 'idle') {
    for (let i = 0; i < 3; i++) if (input.keyPressed(`Digit${i + 1}`)) switchSpot(i);
    if (input.click) {
      for (let i = 0; i < 3; i++) {
        const r = spotButtonRect(i);
        if (input.click.x >= r.x && input.click.x <= r.x + r.w && input.click.y >= r.y && input.click.y <= r.y + r.h) {
          switchSpot(i);
          input.click = null;
          input.pressed = input.pressed.filter((p) => p !== 'action');
          input.held.delete('action');
        }
      }
    }
    if (input.keyPressed('KeyB')) state.panel = state.panel === 'shop' ? null : 'shop';
    if (input.keyPressed('KeyL')) state.panel = state.panel === 'log' ? null : 'log';
    if (state.panel === 'shop') {
      if (input.keyPressed('ArrowUp') || input.keyPressed('KeyW')) state.shopCursor = (state.shopCursor + SHOP_ITEMS.length - 1) % SHOP_ITEMS.length;
      if (input.keyPressed('ArrowDown') || input.keyPressed('KeyS')) state.shopCursor = (state.shopCursor + 1) % SHOP_ITEMS.length;
      if (input.keyPressed('Enter')) buySelected();
      if (input.click) {
        for (let i = 0; i < SHOP_ITEMS.length; i++) {
          const ry = 120 + 82 + i * 80;
          if (input.click.x >= 742 && input.click.x <= 1212 && input.click.y >= ry && input.click.y <= ry + 70) {
            state.shopCursor = i;
            buySelected();
            input.pressed = input.pressed.filter((p) => p !== 'action');
            input.held.delete('action');
          }
        }
      }
    }
  }

  const pressedAction = input.wasPressed('action');
  switch (state.mode) {
    case 'idle':
      if (pressedAction && !state.panel) tryStartCharge();
      break;
    case 'charging':
      updateCharge(state, dt);
      if (input.wasReleased('action')) {
        releaseCast(state);
        sfx.castWhoosh();
      }
      break;
    case 'flying':
      if (updateFlight(state, dt) === 'splash') onSplash();
      break;
    case 'waiting':
      updateWaiting(dt);
      if (pressedAction) scareFish();
      break;
    case 'bite':
      state.bobber.y = waterSurfaceY(state.bobber.x, state.animTime, spotOf(state).depth);
      state.biteWindowLeft -= dt;
      if (pressedAction) setHook();
      else if (state.biteWindowLeft <= 0) loseBait();
      break;
    case 'fight': {
      const events = [];
      updateFight(state, dt, { reeling: input.held.has('action'), counter: input.counter }, events);
      for (const e of events) {
        if (e === 'click') sfx.reelClick();
        else if (e === 'surge') { sfx.surge(); state.shake = Math.max(state.shake, 0.35); }
        else if (e === 'counter') sfx.counterGood();
        else if (e === 'snap') onLineSnap();
        else if (e === 'caught') beginLanding();
      }
      break;
    }
    case 'landing': {
      const l = state.landing;
      l.t += dt / 0.85;
      const t = Math.min(1, l.t);
      // Arc from the water onto the pier deck, landing with a flop
      l.x = l.fromX + (372 - l.fromX) * t;
      l.y = l.fromY + (492 - l.fromY) * t - Math.sin(t * Math.PI) * 150;
      l.angle = -0.7 + t * 1.15;
      if (l.t >= 1) {
        spawnDroplets(state, 372, 500, 10, '#ffe9a8');
        finishCatch();
      }
      break;
    }
    default:
      break;
  }

  // Rod bend follows the action
  const bendTarget = state.mode === 'fight' && state.fight
    ? 0.35 + state.fight.tension * 0.55
    : state.mode === 'charging' ? state.charge * 0.5
    : state.mode === 'bite' ? 0.45 : 0.08;
  state.rodBend += (bendTarget - state.rodBend) * Math.min(1, dt * 7);
}

function update(dt) {
  if (state.shotMode) return; // staged screenshot: hold the frame
  state.animTime += dt;
  state.shake = Math.max(0, state.shake - dt * 2.2);
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  if (state.catchCard) {
    state.catchCard.timer -= dt;
    if (state.catchCard.timer <= 0) state.catchCard = null;
  }
  updateWaterFx(state, dt);

  if (input.wasPressed('action') || input.keyPressed('Enter')) sfx.unlock();

  if (state.screen === 'title') {
    if (input.keyPressed('Enter') || input.wasPressed('action')) {
      state.screen = 'play';
      say(state, 'Dusk. Hold SPACE to charge your first cast.', 3.4);
      announce('Lantern Tide. Fishing started.');
    }
    return;
  }
  if (state.screen === 'ledger') {
    if (input.keyPressed('ArrowUp') || input.keyPressed('KeyW')) state.shopCursor = (state.shopCursor + SHOP_ITEMS.length - 1) % SHOP_ITEMS.length;
    if (input.keyPressed('ArrowDown') || input.keyPressed('KeyS')) state.shopCursor = (state.shopCursor + 1) % SHOP_ITEMS.length;
    if (input.click) {
      for (let i = 0; i < SHOP_ITEMS.length; i++) {
        const ry = 120 + 82 + i * 80;
        if (input.click.x >= 742 && input.click.x <= 1212 && input.click.y >= ry && input.click.y <= ry + 70) {
          state.shopCursor = i;
          buySelected();
        }
      }
    }
    if (input.keyPressed('Enter')) startNextDay(state);
    return;
  }
  // play screen
  if (input.keyPressed('KeyP') || input.keyPressed('Escape')) state.paused = !state.paused;
  if (state.paused) return;
  state.dayClock += dt;
  if (state.dayClock >= DAY_LENGTH_SECONDS) { endDay(); return; }
  updatePlay(dt);
}

function draw() {
  renderScene(ctx, state);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  if (state.screen === 'ledger') {
    drawLedger(ctx, state);
    drawPromptAndMessage(ctx, state);
    return;
  }
  drawTopBar(ctx, state);
  drawSpotBlurb(ctx, state);
  drawChargeMeter(ctx, state);
  drawFightMeter(ctx, state);
  drawCatchCard(ctx, state);
  if (state.panel === 'shop') drawShopPanel(ctx, state);
  if (state.panel === 'log') drawLogPanel(ctx, state);
  drawPromptAndMessage(ctx, state);
  if (state.paused) drawPause(ctx);
}

// ------------------------------------------------------- staged shot states
// Same state machine, pre-seeded mid-moment, timers frozen for the camera.

function seedProgress(state, { shells, catches, earned, logEntries }) {
  state.shells = shells;
  state.catchesToday = catches;
  state.totalCatches = catches + 9;
  state.earnedToday = earned;
  for (const [id, count, bestKg] of logEntries) state.log[id] = { count, bestKg };
}

function applyShot(name) {
  state.shotMode = true;
  state.screen = 'play';
  state.animTime = 14.2;
  if (name === 'cover') {
    // Dusk, a Gilded Grouper leaping on a taut line, counter already at 7.
    state.dayClock = 34;
    state.spotIndex = 1; // Reef Shelf
    seedProgress(state, { shells: 186, catches: 7, earned: 214,
      logEntries: [['cinder', 5, 0.41], ['brass', 4, 1.38], ['lantern', 2, 2.21], ['cobalt', 1, 2.9]] });
    state.bestTodayKg = 2.9;
    state.castQuality = 0.8;
    state.hooked = { species: SPECIES.find((s) => s.id === 'gilded'), kg: 6.84, value: 331 };
    state.bobber = { x: 812, y: 512, vx: 0, vy: 0, dip: 0, landed: true };
    beginFight(state, state.hooked);
    Object.assign(state.fight, { distance: 9.4, tension: 0.63, stamina: 0.58, fishX: 812, leap: 0.62, surge: 0 });
    state.rodBend = 0.72;
    state.message = 'Hooked! Something heavy is on.';
    state.messageTimer = 3;
    spawnRing(state, 812, waterSurfaceY(812, state.animTime, 26) + 4, 1.3);
    spawnDroplets(state, 812, waterSurfaceY(812, state.animTime, 26), 22, '#e8f4ff');
    updateWaterFx(state, 0.3);
  } else if (name === 'bite') {
    // Night at the Moon Buoy: bobber plunged, rings bursting, strike window open.
    state.dayClock = 118;
    state.spotIndex = 2;
    seedProgress(state, { shells: 142, catches: 5, earned: 158,
      logEntries: [['cinder', 4, 0.38], ['velvet', 2, 1.94], ['cobalt', 2, 3.1]] });
    state.bestTodayKg = 3.1;
    state.gearTier.lantern = 1;
    state.hooked = { species: SPECIES.find((s) => s.id === 'moonkoi'), kg: 3.42, value: 255 };
    const bx = 884;
    state.bobber = { x: bx, y: waterSurfaceY(bx, state.animTime, 12), vx: 0, vy: 0, dip: 0, landed: true };
    state.mode = 'bite';
    state.biteWindowTotal = 1.07;
    state.biteWindowLeft = 0.9;
    state.fishShadow = { species: state.hooked.species, kg: 3.42, x: bx - 30, dir: 1, phase: 2.1 };
    state.rodBend = 0.45;
    spawnRing(state, bx, state.bobber.y, 1.6);
    spawnDroplets(state, bx, state.bobber.y, 16, '#e8f4ff');
    updateWaterFx(state, 0.32);
  } else if (name === 'fight') {
    // Deep night: tension in the red, fish surging right, counter prompt up.
    state.dayClock = 196;
    state.spotIndex = 2;
    seedProgress(state, { shells: 268, catches: 9, earned: 342,
      logEntries: [['cinder', 6, 0.44], ['brass', 3, 1.52], ['velvet', 3, 2.4], ['moonkoi', 1, 4.12]] });
    state.bestTodayKg = 4.12;
    state.gearTier = { rod: 1, line: 1, lure: 1, lantern: 1 };
    state.castQuality = 0.9;
    state.hooked = { species: SPECIES.find((s) => s.id === 'velvet'), kg: 2.38, value: 84 };
    state.bobber = { x: 946, y: 520, vx: 0, vy: 0, dip: 0, landed: true };
    beginFight(state, state.hooked);
    Object.assign(state.fight, { distance: 16.8, tension: 1.04, stamina: 0.66, fishX: 946, leap: 0.3, surge: 1, surgeLeft: 1.1 });
    state.rodBend = 0.95;
    spawnRing(state, 946, waterSurfaceY(946, state.animTime, 12) + 4, 1.2);
    spawnDroplets(state, 946, waterSurfaceY(946, state.animTime, 12), 16, '#e8f4ff');
    updateWaterFx(state, 0.32);
  } else if (name === 'ledger') {
    // Dawn ledger: log + shop + the day's worth, gear half-upgraded.
    state.dayClock = 292;
    state.spotIndex = 0;
    seedProgress(state, { shells: 412, catches: 11, earned: 486,
      logEntries: [['cinder', 7, 0.44], ['brass', 5, 1.57], ['cobalt', 3, 3.22], ['velvet', 2, 2.41],
        ['lantern', 2, 2.73], ['gilded', 1, 6.84], ['moonkoi', 1, 4.12]] });
    state.bestTodayKg = 6.84;
    state.gearTier = { rod: 1, line: 1, lure: 0, lantern: 1 };
    state.shopCursor = 2;
    state.screen = 'ledger';
  }
}

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) applyShot(shotName);

// Playtest hooks: drive the real state machine from a script.
window.__game = {
  state,
  start() { state.screen = 'play'; },
  castNow(power = 0.8) {
    state.charge = power;
    state.aimAngle = -0.72;
    releaseCast(state);
  },
  forceBite() {
    if (state.mode === 'waiting') state.waitTimer = 0;
  },
  strike() { input.pressed.push('action'); },
  setReeling(on) { if (on) input.held.add('action'); else input.held.delete('action'); },
  counter(dir) { input.counter = dir; },
  buy: buySelected,
  switchSpot,
  species: SPECIES.map((s) => s.id),
};

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
