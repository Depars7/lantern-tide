// Scene rendering: sky, sea, pier, lanterns, fisher, line, bobber, fish.
// The palette cross-fades between day phases so dusk melts into deep night.

import { VIEW, HORIZON_Y, PIER_DECK_Y, FISHER_X, ROD_TIP, PHASES } from './config.js';
import { phaseIndexOf, phaseBlend, spotOf, gearOf } from './state.js';
import { waterSurfaceY } from './cast.js';
import { drawFish, fishLengthForKg } from './draw-fish.js';

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = hexRgb(a), cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}

// Current palette: this phase blended toward the next in its last stretch.
export function paletteOf(state) {
  const i = phaseIndexOf(state);
  const cur = PHASES[i];
  const next = PHASES[(i + 1) % PHASES.length];
  const t = Math.max(0, (phaseBlend(state) - 0.72) / 0.28);
  return {
    skyTop: mix(cur.sky[0], next.sky[0], t),
    skyBot: mix(cur.sky[1], next.sky[1], t),
    seaTop: mix(cur.sea[0], next.sea[0], t),
    seaBot: mix(cur.sea[1], next.sea[1], t),
    glow: mix(cur.glow, next.glow, t),
    stars: cur.stars + (next.stars - cur.stars) * t,
    moon: cur.moon + (next.moon - cur.moon) * t,
  };
}

// Deterministic star field (hash of index, no RNG stream consumed).
function starAt(i) {
  let h = (i * 2654435761) >>> 0;
  h ^= h >> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >> 15;
  return { x: (h % 1280), y: ((h >> 8) % 330) + 8, r: 0.7 + ((h >> 16) % 10) / 7, tw: (h >> 20) % 6 };
}

function drawSky(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(1, pal.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, HORIZON_Y + 2);
  if (pal.stars > 0.03) {
    for (let i = 0; i < 150; i++) {
      const s = starAt(i);
      const twinkle = 0.55 + 0.45 * Math.sin(state.animTime * 1.6 + s.tw);
      ctx.globalAlpha = pal.stars * twinkle;
      ctx.fillStyle = '#eaf2ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Moon, climbing as the night deepens
  const moonX = 1015, moonY = 168 - pal.moon * 52;
  const halo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 120);
  halo.addColorStop(0, `rgba(240,244,255,${0.35 * pal.moon + 0.08})`);
  halo.addColorStop(1, 'rgba(240,244,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 130, moonY - 130, 260, 260);
  ctx.fillStyle = '#f4f1e2';
  ctx.beginPath(); ctx.arc(moonX, moonY, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,190,175,0.5)';
  for (const [dx, dy, r] of [[-9, -6, 6], [8, 9, 4.5], [11, -11, 3.4]]) {
    ctx.beginPath(); ctx.arc(moonX + dx, moonY + dy, r, 0, Math.PI * 2); ctx.fill();
  }
  // Far headland + lighthouse silhouette
  ctx.fillStyle = 'rgba(10,16,34,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.quadraticCurveTo(180, HORIZON_Y - 64, 420, HORIZON_Y - 26);
  ctx.quadraticCurveTo(700, HORIZON_Y - 8, 1280, HORIZON_Y - 20);
  ctx.lineTo(1280, HORIZON_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(1186, HORIZON_Y - 92, 17, 74);
  ctx.beginPath();
  ctx.moveTo(1182, HORIZON_Y - 92); ctx.lineTo(1194, HORIZON_Y - 108); ctx.lineTo(1207, HORIZON_Y - 92);
  ctx.closePath(); ctx.fill();
  const beam = 0.5 + 0.5 * Math.sin(state.animTime * 0.45);
  ctx.fillStyle = `rgba(255,230,160,${0.1 + beam * 0.14})`;
  ctx.beginPath();
  ctx.moveTo(1194, HORIZON_Y - 96);
  ctx.lineTo(880, HORIZON_Y - 60 - beam * 26);
  ctx.lineTo(880, HORIZON_Y - 18 - beam * 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(1194, HORIZON_Y - 96, 4.5, 0, Math.PI * 2); ctx.fill();
}

function drawSea(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW.height);
  grad.addColorStop(0, pal.seaTop);
  grad.addColorStop(1, pal.seaBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, HORIZON_Y, VIEW.width, VIEW.height - HORIZON_Y);
  // Moon path: shimmering dashes under the moon
  ctx.fillStyle = `rgba(240,244,255,${0.05 + pal.moon * 0.13})`;
  for (let row = 0; row < 11; row++) {
    const y = HORIZON_Y + 16 + row * 26;
    const spread = 26 + row * 7;
    for (let i = 0; i < 5; i++) {
      const wob = Math.sin(state.animTime * 1.8 + row * 1.7 + i * 2.3) * spread * 0.4;
      const x = 1015 + wob + (i - 2) * spread * 0.42;
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(row * 2.1 + i));
      ctx.fillRect(x - 10 - row, y, 20 + row * 2, 2.2);
    }
  }
  ctx.globalAlpha = 1;
  // Wave strokes
  ctx.strokeStyle = 'rgba(200,228,250,0.16)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const yBase = HORIZON_Y + 34 + row * 40;
    ctx.beginPath();
    for (let x = 360; x <= VIEW.width; x += 26) {
      const y = yBase + Math.sin(x * 0.02 + state.animTime * (1.2 + row * 0.14) + row * 2) * 3;
      if (x === 360) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Lantern light spilling on the water near the pier
  const spill = ctx.createRadialGradient(430, 540, 10, 430, 540, 330);
  spill.addColorStop(0, 'rgba(255,180,92,0.20)');
  spill.addColorStop(1, 'rgba(255,180,92,0)');
  ctx.fillStyle = spill;
  ctx.fillRect(90, HORIZON_Y, 680, VIEW.height - HORIZON_Y);
  // Lantern reflections: broken vertical shimmers under each pier lamp
  ctx.fillStyle = 'rgba(255,190,100,0.16)';
  for (const lx of [72, 188, 392]) {
    for (let i = 0; i < 7; i++) {
      const wob = Math.sin(state.animTime * 2.4 + i * 1.9 + lx) * (4 + i * 2);
      ctx.fillRect(lx + wob - 9 + i, 528 + i * 24, 18 - i, 3);
    }
  }
  // Foreground swell silhouette for depth
  ctx.fillStyle = 'rgba(4,14,26,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let x = 0; x <= VIEW.width; x += 32) {
    ctx.lineTo(x, VIEW.height - 26 + Math.sin(x * 0.008 + state.animTime * 0.9) * 9);
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath(); ctx.fill();
}

function drawSpotProps(ctx, state) {
  const spot = spotOf(state);
  if (spot.id === 'reef') {
    // Jagged reef rocks breaking the surface on the right
    ctx.fillStyle = '#26313f';
    for (const [x, w, h] of [[880, 150, 46], [1010, 190, 64], [1150, 140, 40]]) {
      const baseY = waterSurfaceY(x + w / 2, state.animTime, spot.depth) + 26;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x + w * 0.22, baseY - h);
      ctx.lineTo(x + w * 0.48, baseY - h * 0.55);
      ctx.lineTo(x + w * 0.7, baseY - h * 0.9);
      ctx.lineTo(x + w, baseY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(220,240,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x + w / 2, baseY + 2, w * 0.55, 7, 0, 0, Math.PI);
      ctx.stroke();
    }
  }
  if (spot.id === 'buoy') {
    // The moon buoy: striped, bell-topped, bobbing far out
    const bx = 1085;
    const by = waterSurfaceY(bx, state.animTime, spot.depth) + 6 + Math.sin(state.animTime * 1.4) * 3;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(state.animTime * 1.1) * 0.07);
    ctx.fillStyle = '#8c3b32';
    ctx.beginPath();
    ctx.moveTo(-34, 12); ctx.lineTo(-20, -34); ctx.lineTo(20, -34); ctx.lineTo(34, 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2d2';
    ctx.fillRect(-26, -16, 52, 11);
    ctx.fillStyle = '#5d2a24';
    ctx.fillRect(-4, -58, 8, 26);
    const lampGlow = ctx.createRadialGradient(0, -64, 2, 0, -64, 46);
    lampGlow.addColorStop(0, 'rgba(255,214,130,0.85)');
    lampGlow.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = lampGlow;
    ctx.fillRect(-48, -112, 96, 96);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(0, -64, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (spot.id === 'pier') {
    // Moored rowboat, asleep
    const bx = 905, by = waterSurfaceY(bx, state.animTime, 0) + 16 + Math.sin(state.animTime * 1.2) * 2.5;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(state.animTime * 0.9) * 0.025);
    ctx.fillStyle = '#3d2c20';
    ctx.beginPath();
    ctx.moveTo(-86, 0); ctx.lineTo(86, 0); ctx.lineTo(58, 26); ctx.lineTo(-58, 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a4230';
    ctx.fillRect(-86, -6, 172, 8);
    ctx.fillRect(-30, -14, 60, 7);
    ctx.restore();
  }
}

function drawLantern(ctx, x, y, scale, flicker, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (lit) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 74);
    glow.addColorStop(0, `rgba(255,190,100,${0.5 * flicker})`);
    glow.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-76, -76, 152, 152);
  }
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(-11, -17, 22, 4);
  ctx.fillRect(-11, 13, 22, 4);
  ctx.fillStyle = lit ? '#ffca7a' : '#6b5a44';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,20,0.65)';
  ctx.lineWidth = 1.4;
  for (const fx of [-6, 0, 6]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.abs(fx) + 2.5, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff3d0';
  ctx.beginPath(); ctx.arc(0, 1, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPier(ctx, state) {
  const deckY = PIER_DECK_Y;
  // Posts going into the water
  ctx.fillStyle = '#2e2119';
  for (const x of [26, 128, 232, 336]) ctx.fillRect(x, deckY, 17, 150);
  ctx.fillRect(0, deckY + 66, 392, 10);
  // Deck planks
  ctx.fillStyle = '#4a3626';
  ctx.fillRect(0, deckY - 8, 404, 16);
  ctx.fillStyle = '#5d4630';
  ctx.fillRect(0, deckY - 8, 404, 5);
  ctx.strokeStyle = 'rgba(20,12,6,0.55)';
  ctx.lineWidth = 2;
  for (let x = 34; x < 404; x += 42) {
    ctx.beginPath(); ctx.moveTo(x, deckY - 8); ctx.lineTo(x, deckY + 8); ctx.stroke();
  }
  // Lantern posts: more of them lit as lantern gear improves
  const lanternTier = state.gearTier.lantern;
  const posts = [52, 168, 372];
  posts.forEach((x, i) => {
    ctx.fillStyle = '#33261b';
    ctx.fillRect(x - 4, deckY - 128, 8, 122);
    ctx.fillRect(x - 4, deckY - 128, 26, 6);
    const lit = i === 1 || lanternTier >= 1 || (lanternTier >= 2);
    const flicker = 0.86 + 0.14 * Math.sin(state.animTime * 7 + i * 2.4);
    drawLantern(ctx, x + 20, deckY - 106, 1, flicker, lit || i === 1);
  });
  // Crates, bucket, coiled rope
  ctx.fillStyle = '#54402c';
  ctx.fillRect(66, deckY - 46, 46, 38);
  ctx.fillRect(80, deckY - 78, 38, 34);
  ctx.strokeStyle = 'rgba(24,15,8,0.6)';
  ctx.strokeRect(66, deckY - 46, 46, 38);
  ctx.strokeRect(80, deckY - 78, 38, 34);
  ctx.fillStyle = '#37505e';
  ctx.beginPath();
  ctx.moveTo(150, deckY - 30); ctx.lineTo(186, deckY - 30); ctx.lineTo(180, deckY - 6); ctx.lineTo(156, deckY - 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9b18a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(222, deckY - 12, 20, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(222, deckY - 16, 14, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
}

// The fisher: oilskin coat, sou'wester hat, both hands on the rod.
// Returns the live rod tip (it moves as the rod bends).
function drawFisherAndRod(ctx, state) {
  const x = FISHER_X, deckY = PIER_DECK_Y - 8;
  const bend = state.rodBend;
  const lean = bend * 10 + (state.mode === 'charging' ? -state.charge * 7 : 0);
  const hipY = deckY - 62, shoulderY = deckY - 118;
  // Legs + boots
  ctx.strokeStyle = '#2c3242';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 4, hipY); ctx.lineTo(x - 16, deckY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, hipY); ctx.lineTo(x + 22, deckY - 4); ctx.stroke();
  ctx.fillStyle = '#1c1f28';
  ctx.fillRect(x - 28, deckY - 8, 24, 8);
  ctx.fillRect(x + 12, deckY - 8, 26, 8);
  // Coat
  ctx.fillStyle = '#b5762f';
  ctx.beginPath();
  ctx.moveTo(x - 24, hipY + 16);
  ctx.quadraticCurveTo(x - 28 + lean * 0.4, shoulderY + 18, x - 12 + lean, shoulderY);
  ctx.lineTo(x + 20 + lean, shoulderY + 4);
  ctx.quadraticCurveTo(x + 30 + lean * 0.4, hipY - 6, x + 26, hipY + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,170,0.35)';
  ctx.fillRect(x + 2 + lean * 0.7, shoulderY + 8, 5, 66);
  // Head + hat
  const headX = x + 5 + lean, headY = shoulderY - 20;
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(headX, headY, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a24';
  ctx.beginPath(); ctx.ellipse(headX, headY - 9, 23, 6.5, -0.12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX - 1, headY - 15, 13, 9, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath(); ctx.arc(headX + 8, headY + 1, 2, 0, Math.PI * 2); ctx.fill();
  // Rod: quadratic from hands, tip pulled down/right by bend
  const handX = x + 42 + lean, handY = shoulderY + 34;
  const tipX = ROD_TIP.x + bend * 26;
  const tipY = ROD_TIP.y + bend * 58 - (state.mode === 'charging' ? state.charge * 26 : 0);
  const ctrlX = (handX + tipX) / 2 + 8;
  const ctrlY = (handY + tipY) / 2 - 26 + bend * 44;
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 18 + lean, shoulderY + 48);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,230,200,0.5)';
  ctx.lineWidth = 1.6;
  for (const t of [0.45, 0.68, 0.88]) {
    const px = (1 - t) * (1 - t) * (x + 18 + lean) + 2 * (1 - t) * t * ctrlX + t * t * tipX;
    const py = (1 - t) * (1 - t) * (shoulderY + 48) + 2 * (1 - t) * t * ctrlY + t * t * tipY;
    ctx.beginPath(); ctx.arc(px, py + 4, 3, 0, Math.PI * 2); ctx.stroke();
  }
  // Arms to the grip
  ctx.strokeStyle = '#a06828';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(x + 14 + lean, shoulderY + 16); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 10 + lean, shoulderY + 22); ctx.lineTo(handX - 16, handY + 13); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(handX, handY, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(handX - 16, handY + 13, 6, 0, Math.PI * 2); ctx.fill();
  return { x: tipX, y: tipY };
}

function drawLine(ctx, state, tip) {
  let end = null;
  let tension = 0.12;
  if (state.mode === 'flying' || state.mode === 'waiting' || state.mode === 'bite') {
    end = { x: state.bobber.x, y: state.bobber.y - 4 };
  } else if (state.mode === 'fight' && state.fight) {
    end = { x: state.fight.fishX - 34, y: state.fight.fishY - 2 };
    tension = state.fight.tension;
  } else if (state.mode === 'landing' && state.landing) {
    end = { x: state.landing.x, y: state.landing.y };
    tension = 0.5;
  }
  if (!end) return;
  const sag = Math.max(2, 90 * (1 - Math.min(1, tension)) - Math.abs(end.x - tip.x) * 0.04);
  const midX = (tip.x + end.x) / 2;
  const midY = (tip.y + end.y) / 2 + sag;
  const hot = tension > 0.78;
  ctx.strokeStyle = hot ? 'rgba(255,120,90,0.95)' : 'rgba(235,242,250,0.85)';
  ctx.lineWidth = hot ? 2.4 : 1.7;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, end.x, end.y);
  ctx.stroke();
}

function drawBobber(ctx, state) {
  if (!['flying', 'waiting', 'bite'].includes(state.mode)) return;
  const b = state.bobber;
  const dip = state.mode === 'bite' ? 19 : state.nibbleDip * 6;
  const y = b.y + dip;
  ctx.save();
  ctx.translate(b.x, y);
  ctx.scale(1.4, 1.4);
  ctx.rotate(Math.sin(state.animTime * 2.2) * 0.14);
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d64541';
  ctx.beginPath(); ctx.arc(0, -1, 8, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-1.6, -20, 3.2, 13);
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(0, -21, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (state.mode === 'bite') {
    // The exclamation that reads across the whole frame
    const pulse = 1 + Math.sin(state.animTime * 14) * 0.12;
    ctx.save();
    ctx.translate(b.x, y - 58);
    ctx.scale(pulse, pulse);
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(20,10,4,0.85)';
    ctx.strokeText('!', 0, 0);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('!', 0, 0);
    ctx.restore();
  }
}

function drawFishInWater(ctx, state) {
  const spot = spotOf(state);
  // The shadow circling your bait while you wait
  if ((state.mode === 'waiting' || state.mode === 'bite') && state.fishShadow) {
    const s = state.fishShadow;
    const surface = waterSurfaceY(s.x, state.animTime, spot.depth);
    drawFish(ctx, s.species, {
      x: s.x, y: surface + 30 + Math.sin(state.animTime * 2 + s.phase) * 5,
      length: fishLengthForKg(s.kg) * 0.92,
      angle: Math.sin(state.animTime * 1.4 + s.phase) * 0.1,
      flip: s.dir < 0, silhouette: true,
    });
  }
  if (state.mode === 'fight' && state.fight && state.hooked) {
    const f = state.fight;
    const surface = waterSurfaceY(f.fishX, state.animTime, spot.depth);
    const leapLift = Math.sin(Math.min(1, f.leap) * Math.PI) * 44;
    const y = surface + 20 - leapLift - (1 - f.stamina) * 10;
    f.fishY = y;
    const len = fishLengthForKg(state.hooked.kg) * 1.22;
    if (leapLift < 26) {
      // Half-submerged: wake + back breaking the surface
      ctx.strokeStyle = 'rgba(225,243,255,0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(f.fishX, surface + 4, len * 0.55, 8, 0, 0, Math.PI);
      ctx.stroke();
    }
    drawFish(ctx, state.hooked.species, {
      x: f.fishX, y,
      length: len,
      angle: f.leap > 0 ? -0.34 + f.leap * 0.55 : Math.sin(state.animTime * 6) * 0.08,
      flop: state.animTime * 2.2 % 1,
      flip: true,
    });
  }
  if (state.mode === 'landing' && state.landing && state.hooked) {
    const l = state.landing;
    drawFish(ctx, state.hooked.species, {
      x: l.x, y: l.y,
      length: fishLengthForKg(state.hooked.kg),
      angle: l.angle,
      flop: state.animTime * 3 % 1,
      flip: true,
    });
  }
}

function drawFx(ctx, state) {
  for (const ring of state.rings) {
    ctx.strokeStyle = `rgba(220,242,255,${Math.max(0, ring.alpha)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y + 3, ring.r, ring.r * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2.4);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Aim guide while charging: dotted arc preview
function drawAimGuide(ctx, state, tip) {
  if (state.mode !== 'charging') return;
  const rodBonus = gearOf(state, 'rod').castBonus;
  const power = 430 + state.charge * (520 + rodBonus);
  let x = tip.x, y = tip.y;
  let vx = Math.cos(state.aimAngle) * power;
  let vy = Math.sin(state.aimAngle) * power;
  ctx.fillStyle = 'rgba(255,233,168,0.85)';
  for (let i = 0; i < 26; i++) {
    const dt = 0.055;
    vy += 980 * dt; x += vx * dt; y += vy * dt;
    if (y > waterSurfaceY(x, state.animTime, spotOf(state).depth)) break;
    if (i % 2 === 0) {
      ctx.beginPath(); ctx.arc(x, y, 3.2 - i * 0.07, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function renderScene(ctx, state) {
  const pal = paletteOf(state);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 9, (Math.random() - 0.5) * state.shake * 7);
  }
  drawSky(ctx, state, pal);
  drawSea(ctx, state, pal);
  drawSpotProps(ctx, state);
  drawFishInWater(ctx, state);
  drawPier(ctx, state);
  const tip = drawFisherAndRod(ctx, state);
  drawAimGuide(ctx, state, tip);
  drawLine(ctx, state, tip);
  drawBobber(ctx, state);
  drawFx(ctx, state);
  ctx.restore();
  return pal;
}
