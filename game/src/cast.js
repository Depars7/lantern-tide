// Casting: charge power, a swinging aim, projectile bobber, splash rings.
// The water surface is a gentle wave function shared with the renderer so the
// bobber always sits exactly on the drawn water.

import { ROD_TIP, HORIZON_Y, VIEW } from './config.js';
import { spotOf, gearOf } from './state.js';

export function waterSurfaceY(x, animTime, spotDepth = 0) {
  // Surface rises toward the horizon; waves are two summed sines.
  const perspective = HORIZON_Y + 46 + Math.max(0, (x - 430)) * 0.085;
  const wave = Math.sin(x * 0.021 + animTime * 1.7) * 2.6 + Math.sin(x * 0.047 - animTime * 2.6) * 1.4;
  return perspective + wave + spotDepth * 0.35;
}

export function beginCharge(state) {
  state.mode = 'charging';
  state.charge = 0;
  state.chargeDir = 1;
}

export function updateCharge(state, dt) {
  state.charge += state.chargeDir * dt * 0.85;
  if (state.charge >= 1) { state.charge = 1; state.chargeDir = -1; }
  if (state.charge <= 0) { state.charge = 0; state.chargeDir = 1; }
  // Aim swings while you hold: release timing picks the arc, not just power.
  state.aimAngle = -0.72 + Math.sin(state.animTime * 2.4) * 0.16;
}

export function releaseCast(state) {
  const rodBonus = gearOf(state, 'rod').castBonus;
  const power = 430 + state.charge * (520 + rodBonus);
  state.bobber = {
    x: ROD_TIP.x, y: ROD_TIP.y,
    vx: Math.cos(state.aimAngle) * power,
    vy: Math.sin(state.aimAngle) * power,
    dip: 0, landed: false,
  };
  state.castQuality = state.charge;
  state.mode = 'flying';
}

// Returns 'splash' on the frame the bobber hits the water, else null.
export function updateFlight(state, dt) {
  const b = state.bobber;
  b.vy += 980 * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const surface = waterSurfaceY(b.x, state.animTime, spotOf(state).depth);
  if (b.y >= surface && b.vy > 0) {
    b.y = surface;
    b.landed = true;
    // Quality is judged by where it actually landed, not the charge meter.
    state.castQuality = Math.max(0, Math.min(1, (b.x - 560) / 560));
    spawnRing(state, b.x, b.y, 1);
    spawnDroplets(state, b.x, b.y, 16, '#cfe6f7');
    return 'splash';
  }
  if (b.x > VIEW.width - 24) { b.x = VIEW.width - 24; b.vx = 0; }
  return null;
}

export function spawnRing(state, x, y, strength = 1) {
  state.rings.push({ x, y, r: 4, alpha: 0.75 * strength, speed: 46 * strength });
  if (strength > 0.7) state.rings.push({ x, y, r: 1, alpha: 0.5 * strength, speed: 30 * strength });
}

export function spawnDroplets(state, x, y, count, color) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + state.rng.range(-16, 16), y,
      vx: state.rng.range(-90, 90),
      vy: state.rng.range(-190, -40),
      life: state.rng.range(0.35, 0.8),
      color, size: state.rng.range(1.6, 3.6),
    });
  }
}

export function updateWaterFx(state, dt) {
  for (const ring of state.rings) {
    ring.r += ring.speed * dt;
    ring.alpha -= dt * 0.55;
  }
  state.rings = state.rings.filter((r) => r.alpha > 0.02);
  for (const p of state.particles) {
    p.vy += 620 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}
