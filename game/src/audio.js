// Tiny WebAudio sound effects, synthesized on the spot — no audio files.
// The context wakes on the first user gesture; every call is safe before that.

let ctx = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.07); },
  card() { noise(0.12, 0.06); tone(440, 0.08, 'triangle', 0.05, 620); },
  hit() { noise(0.14, 0.12); tone(150, 0.14, 'square', 0.07, 70); },
  block() { tone(880, 0.1, 'triangle', 0.08, 660); tone(1320, 0.08, 'sine', 0.05, null, 0.03); },
  hurt() { tone(220, 0.2, 'sawtooth', 0.09, 110); },
  heal() { tone(523, 0.14, 'sine', 0.08); tone(659, 0.14, 'sine', 0.08, null, 0.09); tone(784, 0.2, 'sine', 0.08, null, 0.18); },
  power() { tone(392, 0.16, 'triangle', 0.09); tone(587, 0.22, 'triangle', 0.09, null, 0.1); },
  turn() { tone(330, 0.09, 'triangle', 0.06); },
  reward() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.09, null, i * 0.09)); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.26, 'triangle', 0.1, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.06, null, i * 0.16)); },
  step() { noise(0.07, 0.05); },
};
