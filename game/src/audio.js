// WebAudio synth: every sound is generated, no assets. The context is created
// lazily on the first user gesture so browsers don't block it.

let ctx = null;
let master = null;
let wavesStarted = false;

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.15, gain = 0.2, delay = 0 }) {
  if (!ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.2, gain = 0.15, filterFreq = 1200, delay = 0, sweepTo = null }) {
  if (!ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// Ambient harbor: filtered noise swelling like slow waves, very quiet.
export function startAmbience() {
  if (wavesStarted || !ensureContext()) return;
  wavesStarted = true;
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; // brown-ish
    data[i] = last * 3;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
}

export const sfx = {
  unlock() { ensureContext(); startAmbience(); },
  castWhoosh() { noiseBurst({ dur: 0.35, gain: 0.12, filterFreq: 500, sweepTo: 2400 }); },
  plop() {
    tone({ freq: 320, end: 90, dur: 0.16, gain: 0.22 });
    noiseBurst({ dur: 0.12, gain: 0.06, filterFreq: 900 });
  },
  nibble() { tone({ freq: 900, end: 700, type: 'triangle', dur: 0.06, gain: 0.05 }); },
  bite() {
    tone({ freq: 1320, type: 'triangle', dur: 0.1, gain: 0.16 });
    tone({ freq: 1760, type: 'triangle', dur: 0.14, gain: 0.16, delay: 0.09 });
    noiseBurst({ dur: 0.18, gain: 0.1, filterFreq: 700 });
  },
  hookSet() { tone({ freq: 500, end: 980, type: 'triangle', dur: 0.12, gain: 0.18 }); },
  reelClick() { noiseBurst({ dur: 0.03, gain: 0.05, filterFreq: 3200 }); },
  surge() { tone({ freq: 180, end: 120, type: 'sawtooth', dur: 0.25, gain: 0.05 }); },
  counterGood() { tone({ freq: 880, type: 'triangle', dur: 0.09, gain: 0.12 }); },
  snap() {
    noiseBurst({ dur: 0.1, gain: 0.22, filterFreq: 2600 });
    tone({ freq: 1400, end: 200, dur: 0.2, gain: 0.12 });
  },
  splash() { noiseBurst({ dur: 0.4, gain: 0.16, filterFreq: 800, sweepTo: 300 }); },
  catchChime(legendary = false) {
    const notes = legendary ? [523, 659, 784, 1046, 1318] : [659, 784, 1046];
    notes.forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.35, gain: 0.14, delay: i * 0.09 }));
  },
  coin() {
    tone({ freq: 1568, type: 'square', dur: 0.07, gain: 0.05 });
    tone({ freq: 2093, type: 'square', dur: 0.16, gain: 0.05, delay: 0.07 });
  },
  denied() { tone({ freq: 220, end: 180, type: 'square', dur: 0.14, gain: 0.06 }); },
};
