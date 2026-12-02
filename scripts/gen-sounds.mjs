// Synthesizes every sound effect used by NIGHTFALL into client/public/sounds/*.wav.
// 100% procedural (oscillators + filtered noise), so there are no licensing concerns.
// Run: npm run sounds
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 22050;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../client/public/sounds');
mkdirSync(OUT, { recursive: true });

// ── tiny DSP toolkit ──────────────────────────────────────────
let seed = 1337;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const buf = (sec) => new Float32Array(Math.round(sec * SR));
const env = (t, a, d, total) => (t < a ? t / a : Math.max(0, 1 - (t - a) / Math.max(1e-4, d === undefined ? total - a : d)));
const exp = (t, k) => Math.exp(-t * k);

function addTone(out, { start = 0, dur, freq, freqEnd = freq, type = 'sine', gain = 0.5, attack = 0.005, decay = 8 }) {
  const s0 = Math.round(start * SR);
  let phase = 0;
  for (let i = 0; i < dur * SR && s0 + i < out.length; i++) {
    const t = i / SR;
    const f = freq + (freqEnd - freq) * (t / dur);
    phase += (2 * Math.PI * f) / SR;
    let v;
    switch (type) {
      case 'square': v = Math.sign(Math.sin(phase)) * 0.6; break;
      case 'saw': v = ((phase / Math.PI) % 2) - 1; break;
      case 'tri': v = (2 / Math.PI) * Math.asin(Math.sin(phase)); break;
      default: v = Math.sin(phase);
    }
    const a = Math.min(1, t / attack);
    out[s0 + i] += v * gain * a * exp(t, decay);
  }
}

/** Band-ish noise via a one-pole lowpass + highpass. */
function addNoise(out, { start = 0, dur, gain = 0.4, lp = 0.2, hp = 0.0, shape = (t) => 1 }) {
  const s0 = Math.round(start * SR);
  let low = 0, prev = 0, high = 0;
  for (let i = 0; i < dur * SR && s0 + i < out.length; i++) {
    const t = i / SR;
    const lpk = typeof lp === 'function' ? lp(t / dur) : lp;
    low += lpk * (rand() - low);
    high = hp ? 0.98 * (high + low - prev) : low;
    prev = low;
    out[s0 + i] += (hp ? high : low) * gain * shape(t / dur, t);
  }
}

function normalize(out, peak = 0.85) {
  let m = 0;
  for (const v of out) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < out.length; i++) out[i] = (out[i] / m) * peak;
  return out;
}

/** Short fades at both ends (and optionally crossfade for loops). */
function edges(out, fade = 0.01) {
  const n = Math.round(fade * SR);
  for (let i = 0; i < n; i++) {
    out[i] *= i / n;
    out[out.length - 1 - i] *= i / n;
  }
  return out;
}

function loopify(out, fadeSec = 0.6) {
  // Crossfade the tail into the head so the loop point is seamless.
  const n = Math.round(fadeSec * SR);
  const res = out.slice(0, out.length - n);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    res[i] = res[i] * k + out[out.length - n + i] * (1 - k);
  }
  return res;
}

function writeWav(name, data) {
  const pcm = Buffer.alloc(data.length * 2);
  for (let i = 0; i < data.length; i++) pcm.writeInt16LE(Math.max(-1, Math.min(1, data[i])) * 32767, i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  writeWav.total = (writeWav.total ?? 0) + pcm.length + 44;
  writeFileSync(join(OUT, `${name}.wav`), Buffer.concat([h, pcm]));
  console.log(`  ${name}.wav  ${(data.length / SR).toFixed(2)}s`);
}

// ── effects ───────────────────────────────────────────────────
const sounds = {
  click() {
    const o = buf(0.06);
    addTone(o, { dur: 0.06, freq: 1800, freqEnd: 900, gain: 0.5, decay: 60 });
    addNoise(o, { dur: 0.02, gain: 0.3, lp: 0.6, shape: (k) => 1 - k });
    return normalize(o, 0.6);
  },
  select() {
    const o = buf(0.25);
    addTone(o, { dur: 0.25, freq: 660, gain: 0.4, decay: 14 });
    addTone(o, { start: 0.05, dur: 0.2, freq: 990, gain: 0.3, decay: 16 });
    return normalize(o, 0.6);
  },
  tick() {
    const o = buf(0.05);
    addTone(o, { dur: 0.05, freq: 2400, gain: 0.5, decay: 90 });
    return normalize(o, 0.5);
  },
  whoosh() {
    const o = buf(0.7);
    addNoise(o, { dur: 0.7, gain: 1, lp: (k) => 0.02 + 0.25 * Math.sin(Math.PI * k), shape: (k) => Math.sin(Math.PI * k) ** 2 });
    return edges(normalize(o, 0.7));
  },
  flip() {
    const o = buf(0.28);
    addNoise(o, { dur: 0.12, gain: 1, lp: 0.5, hp: true, shape: (k) => (1 - k) ** 2 });
    addNoise(o, { start: 0.12, dur: 0.14, gain: 0.8, lp: 0.35, hp: true, shape: (k) => (1 - k) ** 3 });
    return edges(normalize(o, 0.7));
  },
  reveal() {
    const o = buf(1.6);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => addTone(o, { start: i * 0.07, dur: 1.5 - i * 0.07, freq: f, gain: 0.35, decay: 2.2, attack: 0.01 }));
    addNoise(o, { dur: 1.2, gain: 0.08, lp: 0.7, hp: true, shape: (k) => (1 - k) ** 2 });
    return edges(normalize(o, 0.75));
  },
  slash() {
    // Mafia reveal: sharp blade swish + low ominous hit
    const o = buf(1.4);
    addNoise(o, { dur: 0.25, gain: 1, lp: (k) => 0.1 + 0.8 * k, hp: true, shape: (k) => Math.sin(Math.PI * k) });
    addTone(o, { start: 0.2, dur: 1.2, freq: 82, freqEnd: 55, type: 'saw', gain: 0.6, decay: 2.5 });
    addTone(o, { start: 0.2, dur: 1.2, freq: 110, freqEnd: 73, gain: 0.5, decay: 3 });
    return edges(normalize(o, 0.8));
  },
  stamp() {
    const o = buf(0.5);
    addTone(o, { dur: 0.4, freq: 140, freqEnd: 50, gain: 1, decay: 12 });
    addNoise(o, { dur: 0.08, gain: 0.9, lp: 0.4, shape: (k) => 1 - k });
    return edges(normalize(o, 0.85));
  },
  heartbeat() {
    const o = buf(0.55);
    const beat = (s, g) => {
      addTone(o, { start: s, dur: 0.18, freq: 70, freqEnd: 40, gain: g, decay: 18, attack: 0.004 });
      addNoise(o, { start: s, dur: 0.05, gain: g * 0.3, lp: 0.08 });
    };
    beat(0, 1);
    beat(0.2, 0.7);
    return edges(normalize(o, 0.9));
  },
  drumroll() {
    const o = buf(2.6);
    for (let t = 0; t < 2.2; t += 0.045 - t * 0.006) {
      addNoise(o, { start: t, dur: 0.05, gain: 0.35 + t * 0.2, lp: 0.25, shape: (k) => (1 - k) ** 2 });
      addTone(o, { start: t, dur: 0.05, freq: 180, gain: 0.15, decay: 40 });
    }
    addTone(o, { start: 2.2, dur: 0.4, freq: 90, freqEnd: 45, gain: 1, decay: 8 });
    addNoise(o, { start: 2.2, dur: 0.35, gain: 0.8, lp: 0.6, shape: (k) => (1 - k) ** 2 });
    return edges(normalize(o, 0.85));
  },
  gong() {
    const o = buf(3.2);
    [[98, 0.8], [196.5, 0.4], [263, 0.3], [347, 0.2], [512, 0.12]].forEach(([f, g]) =>
      addTone(o, { dur: 3.2, freq: f, freqEnd: f * 0.985, gain: g, decay: 1.1, attack: 0.008 }),
    );
    addNoise(o, { dur: 0.1, gain: 0.4, lp: 0.3, shape: (k) => 1 - k });
    return edges(normalize(o, 0.85), 0.05);
  },
  shimmer() {
    const o = buf(2);
    for (let i = 0; i < 14; i++) addTone(o, { start: i * 0.07, dur: 1.2, freq: 880 * 2 ** ([0, 4, 7, 11, 12, 16, 19][i % 7] / 12), gain: 0.2, decay: 3 });
    return edges(normalize(o, 0.7), 0.05);
  },
  win() {
    const o = buf(2.4);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => addTone(o, { start: i * 0.14, dur: 0.5, freq: f, type: 'tri', gain: 0.45, decay: 5 }));
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => addTone(o, { start: 0.6, dur: 1.8, freq: f, type: 'tri', gain: 0.25, decay: 1.6 }));
    return edges(normalize(o, 0.8), 0.05);
  },
  lose() {
    const o = buf(2.4);
    [392, 369.99, 349.23, 293.66].forEach((f, i) => addTone(o, { start: i * 0.32, dur: i === 3 ? 1.4 : 0.4, freq: f, type: 'tri', gain: 0.45, decay: i === 3 ? 1.8 : 5 }));
    return edges(normalize(o, 0.75), 0.05);
  },

  // ── ambience loops ──
  'ambience-night'() {
    const len = 12.6;
    const o = buf(len);
    // soft wind bed
    addNoise(o, { dur: len, gain: 0.25, lp: 0.015, shape: (k, t) => 0.6 + 0.4 * Math.sin(t * 0.5) });
    // crickets: rapid chirp trains at ~4.5 kHz
    for (let t = 0.2; t < len - 1; t += 0.9 + Math.abs(rand()) * 0.8) {
      const f = 4300 + rand() * 300;
      for (let k = 0; k < 4; k++) addTone(o, { start: t + k * 0.035, dur: 0.025, freq: f, gain: 0.07, decay: 60 });
    }
    // owl hoots: "hoo… hoo-hoo"
    for (const t0 of [2.5, 8.4]) {
      [[0, 0.45], [0.75, 0.22], [1.05, 0.5]].forEach(([dt, d]) =>
        addTone(o, { start: t0 + dt, dur: d, freq: 400, freqEnd: 360, gain: 0.22, attack: 0.06, decay: 2.5 }),
      );
    }
    return loopify(normalize(o, 0.6));
  },
  'ambience-day'() {
    const len = 10.6;
    const o = buf(len);
    addNoise(o, { dur: len, gain: 0.18, lp: 0.02, shape: (k, t) => 0.6 + 0.4 * Math.sin(t * 0.7 + 1) });
    // bird chirps: fast upward/downward sweeps
    for (let t = 0.3; t < len - 1; t += 0.6 + Math.abs(rand()) * 1.4) {
      const base = 2200 + Math.abs(rand()) * 1600;
      const n = 2 + Math.floor(Math.abs(rand()) * 3);
      for (let k = 0; k < n; k++) addTone(o, { start: t + k * 0.11, dur: 0.08, freq: base, freqEnd: base * (rand() > 0 ? 1.4 : 0.7), gain: 0.12, decay: 25, attack: 0.008 });
    }
    return loopify(normalize(o, 0.55));
  },
};

console.log(`Generating ${Object.keys(sounds).length} sounds → ${OUT}`);
for (const [name, fn] of Object.entries(sounds)) writeWav(name, fn());
console.log(`Done (${(writeWav.total / 1024).toFixed(0)} KB).`);
