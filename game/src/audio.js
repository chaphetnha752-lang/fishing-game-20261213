// Original synthesized sound: no audio files, everything is oscillators and filtered
// noise shaped at play time — cast whoosh, splash, nibble plips, reel clicks, the
// tension creak, and a little five-note catch chime. M toggles mute.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startAmbience();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.15, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, filterFreq, gain = 0.2, type = 'lowpass', delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = filterFreq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// Gentle looping water: slow filtered noise breathing under everything.
function startAmbience() {
  if (!ctx) return;
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; data[i] = last * 3; }
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start(); lfo.start();
}

export const sfx = {
  castCharge() { tone(180, 0.25, 'triangle', 0.05, 320); },
  castRelease(power) { noiseBurst(0.35, 900 + power * 1400, 0.12, 'bandpass'); tone(520, 0.3, 'sine', 0.04, 180); },
  splash(big = false) { noiseBurst(big ? 0.5 : 0.3, big ? 700 : 1100, big ? 0.3 : 0.16); tone(big ? 140 : 220, 0.25, 'sine', 0.1, 70); },
  nibble() { tone(880, 0.09, 'sine', 0.08, 660); },
  bite() { tone(1180, 0.14, 'triangle', 0.16, 880); noiseBurst(0.18, 1600, 0.1); },
  hook() { tone(340, 0.16, 'triangle', 0.16, 620); noiseBurst(0.25, 900, 0.16); },
  reelClick() { noiseBurst(0.03, 2600, 0.05, 'highpass'); },
  creak(tension) { tone(90 + tension * 130, 0.12, 'sawtooth', 0.02 + tension * 0.035); },
  snap() { noiseBurst(0.12, 3200, 0.25, 'highpass'); tone(720, 0.3, 'sine', 0.12, 140); },
  escape() { tone(440, 0.35, 'sine', 0.1, 220); },
  catchChime(rare) {
    const notes = rare ? [523, 659, 784, 1046, 1318] : [523, 659, 784, 1046];
    notes.forEach((n, i) => tone(n, 0.5, 'triangle', 0.13, null, i * 0.09));
  },
  coin() { tone(1568, 0.12, 'square', 0.05); tone(2093, 0.22, 'square', 0.05, null, 0.07); },
  buy() { tone(784, 0.15, 'triangle', 0.12); tone(1175, 0.3, 'triangle', 0.12, null, 0.1); },
  deny() { tone(196, 0.2, 'triangle', 0.1, 147); },
  dayEnd() { [392, 523, 659, 523].forEach((n, i) => tone(n, 0.7, 'sine', 0.1, null, i * 0.22)); },
};
