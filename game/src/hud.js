// HUD and panels: top status bar, spot signs, prompts, tension meter,
// catch card, shop, catch log, title and day-ledger screens.
// Panels live at the frame edges so the water stays clear.

import { VIEW, SPOTS, SPECIES, GEAR, BAIT_PACK, RARITY_COLOR, DAY_LENGTH_SECONDS } from './config.js';
import { phaseOf, spotOf, gearOf } from './state.js';
import { GREEN_ZONE } from './reel.js';
import { drawFish } from './draw-fish.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const INK = '#f4ecd9';
const DIM = '#b9c4cf';
const PANEL = 'rgba(13,20,34,0.88)';
const EDGE = 'rgba(255,201,120,0.35)';

export function spotButtonRect(i) { return { x: 636 + i * 168, y: 14, w: 158, h: 40 }; }
export function shopRowRect(i) { return { x: 742, y: 196 + i * 74, w: 470, h: 64 }; }
export const SHOP_ITEMS = ['rod', 'line', 'lure', 'lantern', 'bait'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function clockLabel(state) {
  // Map the shift onto 18:00 → 06:00
  const frac = state.dayClock / DAY_LENGTH_SECONDS;
  const hours = 18 + frac * 12;
  const hh = Math.floor(hours) % 24;
  const mm = Math.floor((hours % 1) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function drawTopBar(ctx, state) {
  panel(ctx, 14, 14, 604, 40);
  text(ctx, `Day ${state.day}`, 30, 35, 17, '#ffc978', 'left', 800);
  text(ctx, `${phaseOf(state).name} ${clockLabel(state)}`, 104, 35, 16);
  text(ctx, `Shells ${state.shells}`, 252, 35, 16, '#ffe9a8');
  text(ctx, `Caught ${state.catchesToday}`, 372, 35, 16);
  text(ctx, `Bait ${state.bait}`, 492, 35, 16, state.bait <= 3 ? '#ff9d7a' : INK);
  // Spot signs
  SPOTS.forEach((spot, i) => {
    const r = spotButtonRect(i);
    const active = i === state.spotIndex;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fillStyle = active ? 'rgba(122,74,28,0.92)' : 'rgba(13,20,34,0.78)';
    ctx.fill();
    ctx.strokeStyle = active ? '#ffc978' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = active ? 2.2 : 1.2;
    ctx.stroke();
    text(ctx, `${spot.key} ${spot.name}`, r.x + r.w / 2, r.y + 21, 15.5, active ? '#ffe9a8' : DIM, 'center', 700);
  });
  // Day progress thread under the bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(14, 60, 604, 4);
  ctx.fillStyle = '#ffc978';
  ctx.fillRect(14, 60, 604 * (state.dayClock / DAY_LENGTH_SECONDS), 4);
}

const PROMPTS = {
  idle: 'Hold SPACE / mouse to charge your cast · 1/2/3 spots · B shop · L log',
  charging: 'Release to cast — the arc swings, time it!',
  flying: '…',
  waiting: 'Wait for the plunge. Nibbles are lies — do not strike early.',
  bite: 'NOW! SPACE / click to set the hook!',
  fight: 'Hold SPACE to reel · ease off in the red · A/D counters a surge',
  landing: 'Got it!',
};

export function drawPromptAndMessage(ctx, state) {
  if (state.screen !== 'play') return;
  const prompt = PROMPTS[state.mode] ?? '';
  if (prompt && prompt !== '…') {
    panel(ctx, 14, VIEW.height - 52, 640, 38);
    text(ctx, prompt, 30, VIEW.height - 32, 15.5, state.mode === 'bite' ? '#ffd23e' : INK);
  }
  if (state.messageTimer > 0 && state.message) {
    ctx.font = `700 19px ${FONT}`;
    const w = ctx.measureText(state.message).width + 44;
    panel(ctx, (VIEW.width - w) / 2, 84, w, 42);
    text(ctx, state.message, VIEW.width / 2, 106, 19, '#ffe9a8', 'center', 700);
  }
}

export function drawChargeMeter(ctx, state) {
  if (state.mode !== 'charging') return;
  const x = 470, y = 640, w = 340, h = 20;
  panel(ctx, x - 14, y - 34, w + 28, 74);
  text(ctx, 'CAST POWER', x + w / 2, y - 16, 13, DIM, 'center', 800);
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fd4a8');
  grad.addColorStop(0.7, '#ffc978');
  grad.addColorStop(1, '#ff8a5c');
  roundRect(ctx, x, y, Math.max(14, w * state.charge), h, 9);
  ctx.fillStyle = grad;
  ctx.fill();
}

export function drawFightMeter(ctx, state) {
  if (state.mode !== 'fight' || !state.fight) return;
  const f = state.fight;
  const cap = gearOf(state, 'line').tensionCap;
  const x = 390, y = 612, w = 500, h = 22;
  panel(ctx, x - 18, y - 46, w + 36, 118);
  text(ctx, 'LINE TENSION', x, y - 28, 13, DIM, 'left', 800);
  text(ctx, `${f.distance.toFixed(1)} m`, x + w, y - 28, 15, INK, 'right', 800);
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  // Green zone
  ctx.fillStyle = 'rgba(96,220,150,0.4)';
  ctx.fillRect(x + w * (GREEN_ZONE[0] / cap), y + 2, w * ((GREEN_ZONE[1] - GREEN_ZONE[0]) / cap), h - 4);
  // Tension fill
  const frac = f.tension / cap;
  ctx.fillStyle = frac > 0.82 ? '#ff5c4a' : frac > 0.62 ? '#ffb35c' : '#7fd4a8';
  roundRect(ctx, x, y, Math.max(16, w * frac), h, 10);
  ctx.fill();
  // Green-zone brackets stay visible over the fill
  ctx.strokeStyle = 'rgba(140,255,190,0.95)';
  ctx.lineWidth = 2.4;
  for (const edge of GREEN_ZONE) {
    const ex = x + w * (edge / cap);
    ctx.beginPath(); ctx.moveTo(ex, y - 3); ctx.lineTo(ex, y + h + 3); ctx.stroke();
  }
  if (f.strain > 0.05) text(ctx, 'LINE STRAINING!', x + w / 2, y + h / 2 + 1, 14, '#fff', 'center', 900);
  // Fish stamina
  text(ctx, 'FISH', x, y + 44, 12, DIM, 'left', 800);
  roundRect(ctx, x + 52, y + 36, w - 52, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  roundRect(ctx, x + 52, y + 36, Math.max(10, (w - 52) * f.stamina), 13, 6);
  ctx.fillStyle = '#6db7e8';
  ctx.fill();
  // Surge prompt: big arrow the player must counter
  if (f.surge !== 0) {
    const dir = f.surge < 0 ? '◀ A' : 'D ▶';
    const pulse = 1 + Math.sin(state.animTime * 12) * 0.08;
    ctx.save();
    ctx.translate(VIEW.width / 2, 150);
    ctx.scale(pulse, pulse);
    panel(ctx, -150, -34, 300, 68);
    text(ctx, `SURGE ${f.surge < 0 ? 'LEFT' : 'RIGHT'} — press ${dir}`, 0, 2, 20, '#ffd23e', 'center', 900);
    ctx.restore();
  }
}

export function drawCatchCard(ctx, state) {
  if (!state.catchCard) return;
  const card = state.catchCard;
  const slide = Math.min(1, (3.4 - card.timer) * 3);
  const x = 880 + (1 - slide) * 380, y = 96, w = 372, h = 196;
  panel(ctx, x, y, w, h);
  text(ctx, card.isRecord ? 'NEW RECORD!' : 'CAUGHT', x + 22, y + 30, 15, '#ffc978', 'left', 900);
  text(ctx, `+${card.value} shells`, x + w - 22, y + 30, 17, '#ffe9a8', 'right', 800);
  drawFish(ctx, card.species, { x: x + w / 2, y: y + 96, length: 215, flop: state.animTime * 1.6 % 1 });
  text(ctx, card.species.name, x + 22, y + h - 40, 23, INK, 'left', 800);
  text(ctx, `${card.kg.toFixed(2)} kg`, x + w - 22, y + h - 40, 21, DIM, 'right', 700);
  text(ctx, card.species.rarity.toUpperCase(), x + 22, y + h - 14, 13, RARITY_COLOR[card.species.rarity], 'left', 800);
  text(ctx, `Caught today: ${state.catchesToday}`, x + w - 22, y + h - 14, 14, DIM, 'right', 600);
}

function shopRowData(state, kind) {
  if (kind === 'bait') {
    return { title: BAIT_PACK.name, blurb: 'Worms, still wriggling.', cost: BAIT_PACK.cost, owned: null };
  }
  const tier = state.gearTier[kind];
  const next = GEAR[kind][tier + 1];
  const current = GEAR[kind][tier];
  if (!next) return { title: current.name, blurb: 'Best the harbor sells.', cost: null, owned: 'MAX' };
  return { title: next.name, blurb: `${current.name} → ${next.blurb}`, cost: next.cost, owned: null };
}

export function drawShopPanel(ctx, state, x = 728, y = 120) {
  panel(ctx, x, y, 498, 500);
  text(ctx, 'HARBOR SHOP', x + 26, y + 36, 24, '#ffc978', 'left', 900);
  text(ctx, `${state.shells} shells`, x + 472, y + 36, 19, '#ffe9a8', 'right', 800);
  text(ctx, '↑↓ choose · ENTER / click buy · B close', x + 26, y + 64, 14, DIM);
  SHOP_ITEMS.forEach((kind, i) => {
    const row = shopRowData(state, kind);
    const rx = x + 14, ry = y + 82 + i * 80, rw = 470, rh = 70;
    const selected = i === state.shopCursor;
    roundRect(ctx, rx, ry, rw, rh, 10);
    ctx.fillStyle = selected ? 'rgba(255,201,120,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffc978' : 'rgba(255,255,255,0.1)';
    ctx.lineWidth = selected ? 2.2 : 1.2;
    ctx.stroke();
    text(ctx, row.title, rx + 18, ry + 24, 19, INK, 'left', 800);
    text(ctx, row.blurb, rx + 18, ry + 50, 14.5, DIM);
    if (row.cost === null) text(ctx, row.owned, rx + rw - 18, ry + 36, 17, '#7fd4a8', 'right', 900);
    else text(ctx, `${row.cost} shells`, rx + rw - 18, ry + 36, 17,
      state.shells >= row.cost ? '#ffe9a8' : '#ff9d7a', 'right', 800);
  });
}

export function drawLogPanel(ctx, state, x = 54, y = 120) {
  panel(ctx, x, y, 560, 500);
  text(ctx, 'CATCH LOG', x + 26, y + 36, 24, '#ffc978', 'left', 900);
  text(ctx, `${state.totalCatches} all time`, x + 534, y + 36, 16, DIM, 'right', 700);
  SPECIES.forEach((species, i) => {
    const entry = state.log[species.id];
    const ry = y + 78 + i * 46;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(x + 14, ry - 21, 532, 42);
    }
    if (entry) {
      drawFish(ctx, species, { x: x + 74, y: ry, length: 92 });
      text(ctx, species.name, x + 140, ry - 8, 17, INK, 'left', 700);
      text(ctx, species.rarity, x + 140, ry + 12, 12.5, RARITY_COLOR[species.rarity], 'left', 700);
      text(ctx, `×${entry.count}`, x + 420, ry, 17, INK, 'right', 700);
      text(ctx, `best ${entry.bestKg.toFixed(2)} kg`, x + 534, ry, 15.5, DIM, 'right', 600);
    } else {
      drawFish(ctx, species, { x: x + 74, y: ry, length: 92, silhouette: true });
      text(ctx, '— not yet caught —', x + 140, ry, 16, 'rgba(185,196,207,0.55)', 'left', 600);
      text(ctx, species.rarity, x + 534, ry, 13, RARITY_COLOR[species.rarity], 'right', 700);
    }
  });
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,24,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 330, 92, 620, 520);
  text(ctx, 'LANTERN TIDE', 640, 168, 58, '#ffe9a8', 'center', 900);
  text(ctx, 'one pier · one lantern · the whole night to fish', 640, 212, 18, DIM, 'center', 600);
  const lines = [
    ['Hold SPACE / mouse', 'charge the cast, release on the arc'],
    ['Wait, then read', 'nibbles are lies — strike only on the plunge'],
    ['Hold to reel', 'keep tension in the green, ease off in the red'],
    ['A / D', 'counter the fish when it surges'],
    ['1 · 2 · 3', 'Lantern Pier, Reef Shelf, Moon Buoy'],
    ['B shop · L log', 'rods, line, lures, lanterns, bait'],
  ];
  lines.forEach(([key, desc], i) => {
    const y = 272 + i * 40;
    text(ctx, key, 618, y, 17.5, '#ffc978', 'right', 800);
    text(ctx, desc, 640, y, 17.5, INK, 'left', 600);
  });
  const pulse = 0.75 + 0.25 * Math.sin(state.animTime * 3);
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click to light the lantern', 640, 548, 21, '#ffd23e', 'center', 900);
  ctx.globalAlpha = 1;
}

export function drawLedger(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,24,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, `DAY ${state.day} LEDGER`, 640, 52, 36, '#ffe9a8', 'center', 900);
  text(ctx,
    `${state.catchesToday} caught · ${state.earnedToday} shells earned · best ${state.bestTodayKg.toFixed(2)} kg · ${state.shells} shells in purse`,
    640, 90, 19, INK, 'center', 700);
  drawLogPanel(ctx, state, 54, 120);
  drawShopPanel(ctx, state, 728, 120);
  const pulse = 0.75 + 0.25 * Math.sin(state.animTime * 3);
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER — sleep, then fish Day ' + (state.day + 1), 640, 668, 21, '#ffd23e', 'center', 900);
  ctx.globalAlpha = 1;
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,10,24,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'PAUSED', 640, 330, 44, '#ffe9a8', 'center', 900);
  text(ctx, 'P or ESC to keep fishing', 640, 382, 18, DIM, 'center', 600);
}

export function drawSpotBlurb(ctx, state) {
  if (state.screen !== 'play' || state.mode !== 'idle' || state.panel) return;
  const spot = spotOf(state);
  panel(ctx, 880, 640, 386, 64);
  text(ctx, spot.name, 900, 660, 16, '#ffc978', 'left', 800);
  text(ctx, spot.blurb, 900, 686, 13.5, DIM);
}
