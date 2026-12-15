// ---------------------------------------------------------------- audio (synth, muted by default)
let AC = null, lastSfx = {}, amb = null, nextGroan = 0;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
}
// Layered synth voices: filtered noise for impacts and shots, oscillators for tone.
let noiseBuf = null;
function noise(A) {
  if (!noiseBuf || noiseBuf.sampleRate !== A.sampleRate) {
    noiseBuf = A.createBuffer(1, A.sampleRate, A.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
function nz(A, t, dur, type, f0, f1, vol, q) {           // noise burst through a sweeping filter
  const src = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
  src.buffer = noise(A); f.type = type; f.Q.value = q || 0.8;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(audioOut(A));
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}
function tone(A, t, dur, type, f0, f1, vol, attack) {    // oscillator with a pitch sweep
  const o = A.createOscillator(), g = A.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const at = attack || 0.005;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(audioOut(A)); o.start(t); o.stop(t + dur + 0.02);
}
const SFX = {
  shot:  (A, t) => { nz(A, t, 0.09, 'bandpass', 2600, 700, 0.22, 1.2); tone(A, t, 0.07, 'sine', 180, 60, 0.12); },
  shot2: (A, t) => { nz(A, t, 0.08, 'bandpass', 3200, 900, 0.15, 1.4); tone(A, t, 0.05, 'triangle', 260, 90, 0.06); },
  snipe: (A, t) => { nz(A, t, 0.05, 'highpass', 5000, 2500, 0.25); tone(A, t, 0.22, 'sine', 900, 70, 0.12); nz(A, t + 0.06, 0.35, 'lowpass', 1500, 200, 0.05); },
  die:   (A, t) => { nz(A, t, 0.22, 'lowpass', 900, 120, 0.18, 4); tone(A, t, 0.2, 'sawtooth', 140, 45, 0.04); },
  thud:  (A, t) => { tone(A, t, 0.16, 'sine', 110, 38, 0.22); nz(A, t, 0.1, 'lowpass', 600, 100, 0.12); },
  boom:  (A, t) => { tone(A, t, 0.6, 'sine', 90, 28, 0.35); nz(A, t, 0.7, 'lowpass', 1800, 60, 0.3); },
  flame: (A, t) => { nz(A, t, 0.28, 'bandpass', 700, 400, 0.14, 0.6); },
  zap:   (A, t) => { nz(A, t, 0.14, 'highpass', 6000, 3000, 0.12); tone(A, t, 0.16, 'sawtooth', 1900, 240, 0.05); tone(A, t + 0.03, 0.1, 'square', 1200, 600, 0.025); },
  build: (A, t) => { tone(A, t, 0.12, 'triangle', 523, 523, 0.08); tone(A, t + 0.07, 0.18, 'triangle', 784, 784, 0.08); nz(A, t, 0.05, 'bandpass', 1800, 900, 0.05); },
  win:   (A, t) => { [523, 659, 784, 1047].forEach((f, i) => tone(A, t + i * 0.07, 0.28, 'triangle', f, f, 0.07)); },
  horn:  (A, t) => { tone(A, t, 1.3, 'sawtooth', 98, 92, 0.06, 0.25); tone(A, t, 1.3, 'sawtooth', 98.8, 93, 0.05, 0.25); tone(A, t, 1.3, 'sine', 49, 46, 0.12, 0.2); },
  alarm: (A, t) => { for (let i = 0; i < 3; i++) tone(A, t + i * 0.18, 0.15, 'square', 880, 660, 0.045); },
};
function sfx(type) {
  if (!S || !S.sound) return;
  const now = performance.now();
  const gap = { shot: 70, shot2: 90, die: 60, thud: 120, flame: 200, snipe: 150, zap: 120 }[type] || 0;
  if (lastSfx[type] && now - lastSfx[type] < gap) return;
  lastSfx[type] = now;
  try {
    const A = audio(); if (!A || !SFX[type]) return;
    SFX[type](A, A.currentTime);
  } catch (e) { /* audio unavailable */ }
}
// night ambience: a low detuned drone plus distant groans, faded by darkness
function ambience() {
  const want = S.sound ? nightAmt : 0;
  if (!AC && want <= 0.02) return;
  try {
    const A = audio(); if (!A) return;
    if (!amb && want > 0.02) {
      const g = A.createGain(), f = A.createBiquadFilter(), o1 = A.createOscillator(), o2 = A.createOscillator();
      g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 170;
      o1.type = 'sawtooth'; o1.frequency.value = 55; o2.type = 'sawtooth'; o2.frequency.value = 55.9;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(audioOut(A)); o1.start(); o2.start();
      amb = { g };
    }
    if (amb) amb.g.gain.setTargetAtTime(0.028 * want, A.currentTime, 0.6);
    const now = performance.now();
    if (want > 0.3 && now > nextGroan) { nextGroan = now + rand(4000, 9000); groan(A); }
  } catch (e) { /* audio unavailable */ }
}
function groan(A) {
  const len = A.sampleRate * 1.1, buf = A.createBuffer(1, len, A.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime;
  src.buffer = buf; f.type = 'bandpass'; f.Q.value = 6;
  f.frequency.setValueAtTime(rand(380, 520), t); f.frequency.exponentialRampToValueAtTime(rand(180, 260), t + 1);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
  src.connect(f); f.connect(g); g.connect(audioOut(A)); src.start(t); src.stop(t + 1.1);
}

