// Sunset Coast Grand Prix — synthesized sound: engine hum, skid, nitro,
// countdown beeps and the finish fanfare. WebAudio only, no audio files.

export function newAudio() {
  return {
    ctx: null,
    muted: false,
    engine: null,
    engineGain: null,
    engineFilter: null,
    wind: null,
    windGain: null,
    started: false,
  };
}

function ensure(a) {
  if (a.ctx) return true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    a.ctx = new Ctx();
  } catch {
    return false;
  }
  // Engine: two detuned saws through a low-pass, pitch follows speed.
  a.engine = a.ctx.createOscillator();
  a.engine.type = 'sawtooth';
  a.engine.frequency.value = 55;
  const sub = a.ctx.createOscillator();
  sub.type = 'square';
  sub.frequency.value = 28;
  a.engineFilter = a.ctx.createBiquadFilter();
  a.engineFilter.type = 'lowpass';
  a.engineFilter.frequency.value = 420;
  a.engineGain = a.ctx.createGain();
  a.engineGain.gain.value = 0;
  a.engine.connect(a.engineFilter);
  sub.connect(a.engineFilter);
  a.engineFilter.connect(a.engineGain);
  a.engineGain.connect(a.ctx.destination);
  a.engine.start();
  sub.start();
  a.sub = sub;
  // Wind: looped noise whose level follows speed.
  const len = a.ctx.sampleRate * 1.2;
  const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = a.ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const band = a.ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 900;
  band.Q.value = 0.6;
  a.windGain = a.ctx.createGain();
  a.windGain.gain.value = 0;
  noise.connect(band);
  band.connect(a.windGain);
  a.windGain.connect(a.ctx.destination);
  noise.start();
  a.started = true;
  return true;
}

export function resumeAudio(a) {
  if (!ensure(a)) return;
  if (a.ctx.state === 'suspended') void a.ctx.resume();
}

export function setMuted(a, muted) {
  a.muted = muted;
  if (a.ctx) void a.ctx.resume();
  if (a.engineGain) a.engineGain.gain.value = 0;
  if (a.windGain) a.windGain.gain.value = 0;
}

// Called every frame while racing: engine pitch + wind from the speed ratio.
export function updateEngine(a, speedRatio, racing, nitro) {
  if (!a.ctx || a.muted) return;
  const target = racing ? 0.045 + speedRatio * 0.05 : 0;
  a.engineGain.gain.setTargetAtTime(target, a.ctx.currentTime, 0.08);
  const freq = 52 + speedRatio * 165 + (nitro ? 55 : 0);
  a.engine.frequency.setTargetAtTime(freq, a.ctx.currentTime, 0.06);
  a.sub.frequency.setTargetAtTime(freq / 2, a.ctx.currentTime, 0.06);
  a.engineFilter.frequency.setTargetAtTime(380 + speedRatio * 1400, a.ctx.currentTime, 0.1);
  a.windGain.gain.setTargetAtTime(racing ? speedRatio * speedRatio * 0.05 : 0, a.ctx.currentTime, 0.15);
}

function blip(a, freq, dur, type = 'sine', vol = 0.16, when = 0) {
  if (!a.ctx || a.muted) return;
  const t0 = a.ctx.currentTime + when;
  const o = a.ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g);
  g.connect(a.ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export function beep(a, freq) {
  if (!ensure(a)) return;
  blip(a, freq, 0.22, 'sine', 0.2);
}

export function chime(a) {
  if (!ensure(a)) return;
  blip(a, 660, 0.18, 'triangle', 0.16);
  blip(a, 990, 0.28, 'triangle', 0.14, 0.09);
}

export function bumpSound(a) {
  if (!ensure(a)) return;
  blip(a, 90, 0.16, 'square', 0.2);
  blip(a, 60, 0.2, 'sawtooth', 0.12, 0.02);
}

export function nitroSound(a) {
  if (!ensure(a)) return;
  if (!a.ctx || a.muted) return;
  const t0 = a.ctx.currentTime;
  const len = a.ctx.sampleRate * 0.7;
  const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const band = a.ctx.createBiquadFilter();
  band.type = 'highpass';
  band.frequency.value = 1200;
  const g = a.ctx.createGain();
  g.gain.value = 0.22;
  src.connect(band);
  band.connect(g);
  g.connect(a.ctx.destination);
  src.start(t0);
}

export function fanfare(a) {
  if (!ensure(a)) return;
  const notes = [523, 659, 784, 1047, 784, 1047];
  notes.forEach((f, i) => blip(a, f, 0.32, 'triangle', 0.18, i * 0.13));
}
