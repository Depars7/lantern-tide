// Drawing fish from species shape data: body, tail style, pattern, fins, eye.
// A fish is drawn facing +x, centered on the origin, `length` px nose-to-tail.
// `flop` (0..1) bends the body like a fish thrashing; `silhouette` draws the
// dark underwater shadow version.

export function fishLengthForKg(kg) {
  return 34 + Math.cbrt(kg) * 52; // a 0.1 kg minnow ~58px, a 20 kg legend ~175px
}

function bodyPath(ctx, len, h, bend) {
  const nose = len * 0.5;
  const tailBase = -len * 0.34;
  ctx.beginPath();
  ctx.moveTo(nose, bend * 4);
  ctx.quadraticCurveTo(len * 0.18, -h * 0.62 + bend * 10, tailBase, -h * 0.16 + bend * 22);
  ctx.quadraticCurveTo(tailBase - len * 0.04, bend * 26, tailBase, h * 0.16 + bend * 22);
  ctx.quadraticCurveTo(len * 0.18, h * 0.62 + bend * 10, nose, bend * 4);
  ctx.closePath();
}

function drawTail(ctx, shape, len, h, bend, fill) {
  const x = -len * 0.34;
  const y = bend * 24;
  ctx.fillStyle = fill;
  ctx.beginPath();
  if (shape.tail === 'fork') {
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.24, y - h * 0.55);
    ctx.lineTo(x - len * 0.15, y);
    ctx.lineTo(x - len * 0.24, y + h * 0.55);
  } else if (shape.tail === 'fan') {
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - len * 0.3, y - h * 0.7, x - len * 0.26, y);
    ctx.quadraticCurveTo(x - len * 0.3, y + h * 0.7, x, y);
  } else if (shape.tail === 'ribbon') {
    ctx.moveTo(x, y - h * 0.1);
    ctx.quadraticCurveTo(x - len * 0.22, y - h * 0.5, x - len * 0.3, y + h * 0.1);
    ctx.quadraticCurveTo(x - len * 0.18, y + h * 0.35, x, y + h * 0.12);
  } else if (shape.tail === 'whip') {
    ctx.moveTo(x, y - 2);
    ctx.quadraticCurveTo(x - len * 0.4, y - h * 0.4, x - len * 0.52, y - h * 0.9);
    ctx.lineTo(x - len * 0.5, y - h * 0.82);
    ctx.quadraticCurveTo(x - len * 0.36, y - h * 0.25, x, y + 3);
  } else { // round
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - len * 0.22, y - h * 0.5, x - len * 0.2, y);
    ctx.quadraticCurveTo(x - len * 0.22, y + h * 0.5, x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPattern(ctx, shape, len, h, bend) {
  ctx.save();
  bodyPath(ctx, len, h, bend);
  ctx.clip();
  ctx.fillStyle = shape.mark;
  if (shape.pattern === 'bands') {
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 4; i++) {
      const x = len * (0.28 - i * 0.17);
      ctx.beginPath();
      ctx.ellipse(x, bend * 12, len * 0.045, h * 0.62, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (shape.pattern === 'stripe') {
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.ellipse(len * 0.02, bend * 12, len * 0.42, h * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape.pattern === 'spots' || shape.pattern === 'glowdots') {
    const glow = shape.pattern === 'glowdots';
    ctx.globalAlpha = glow ? 0.95 : 0.6;
    if (glow) { ctx.shadowColor = shape.mark; ctx.shadowBlur = 9; }
    const spots = [[0.3, -0.2], [0.12, 0.18], [-0.02, -0.28], [-0.16, 0.12], [0.2, 0.3], [-0.24, -0.15], [0.38, 0.08]];
    for (const [fx, fy] of spots) {
      ctx.beginPath();
      ctx.arc(len * fx, h * fy + bend * 14, Math.max(2.2, h * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (shape.pattern === 'patches') {
    ctx.globalAlpha = 0.85;
    const patches = [[0.26, -0.18, 0.13], [-0.05, 0.2, 0.16], [-0.22, -0.12, 0.1]];
    for (const [fx, fy, fr] of patches) {
      ctx.beginPath();
      ctx.ellipse(len * fx, h * fy + bend * 14, len * fr, h * fr * 1.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawFish(ctx, species, { x, y, length, angle = 0, flop = 0, silhouette = false, flip = false }) {
  const shape = species.shape;
  const h = length / shape.ratio;
  const bend = Math.sin(flop * Math.PI * 2) * (flop > 0 ? 0.5 : 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  if (silhouette) {
    ctx.fillStyle = 'rgba(3,14,26,0.72)';
    drawTail(ctx, shape, length, h, bend, ctx.fillStyle);
    bodyPath(ctx, length, h, bend);
    ctx.fill();
    ctx.restore();
    return;
  }
  drawTail(ctx, shape, length, h, bend, shape.fin);
  // Dorsal fin
  ctx.fillStyle = shape.fin;
  ctx.beginPath();
  ctx.moveTo(length * 0.16, -h * 0.42 + bend * 8);
  ctx.quadraticCurveTo(-length * 0.02, -h * 0.95 + bend * 14, -length * 0.2, -h * 0.3 + bend * 18);
  ctx.quadraticCurveTo(-length * 0.02, -h * 0.45 + bend * 12, length * 0.16, -h * 0.42 + bend * 8);
  ctx.fill();
  // Body with belly gradient
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, shape.body);
  grad.addColorStop(0.62, shape.body);
  grad.addColorStop(1, shape.belly);
  bodyPath(ctx, length, h, bend);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawPattern(ctx, shape, length, h, bend);
  // Pectoral fin, gill curve, eye, mouth
  ctx.fillStyle = shape.fin;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(length * 0.14, h * 0.22 + bend * 8, length * 0.09, h * 0.16, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.arc(length * 0.3, bend * 6, h * 0.34, -1.1, 1.1);
  ctx.stroke();
  const eyeX = length * 0.36;
  const eyeY = -h * 0.14 + bend * 5;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(eyeX, eyeY, Math.max(2.4, h * 0.075), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#10131c';
  ctx.beginPath(); ctx.arc(eyeX + 1, eyeY, Math.max(1.4, h * 0.042), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.arc(length * 0.47, bend * 4 + h * 0.06, h * 0.09, 0.4, 2.4);
  ctx.stroke();
  ctx.restore();
}
