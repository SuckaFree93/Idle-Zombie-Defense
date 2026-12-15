// ---------------------------------------------------------------- audio (synth, muted by default)
let AC = null, lastSfx = {}, amb = null, nextGroan = 0;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
}
function sfx(type) {
  if (!S || !S.sound) return;
  const now = performance.now();
  const gap = { shot: 70, shot2: 90, die: 60, thud: 120, flame: 200, snipe: 150, zap: 120 }[type] || 0;
  if (lastSfx[type] && now - lastSfx[type] < gap) return;
  lastSfx[type] = now;
  try {
    const A = audio(); if (!A) return;
    const t = A.currentTime, o = A.createOscillator(), g = A.createGain();
    o.connect(g); g.connect(audioOut(A));
    const P_ = {
      shot: ['square', 900, 200, 0.05, 0.035], shot2: ['square', 700, 250, 0.05, 0.03], die: ['sawtooth', 180, 60, 0.12, 0.04],
      thud: ['sine', 90, 40, 0.12, 0.08], boom: ['sawtooth', 120, 30, 0.45, 0.12], build: ['triangle', 440, 880, 0.12, 0.07],
      win: ['triangle', 520, 1040, 0.35, 0.08], horn: ['sawtooth', 110, 90, 1.0, 0.07], alarm: ['square', 660, 330, 0.5, 0.06],
      snipe: ['square', 1500, 120, 0.18, 0.05], zap: ['sawtooth', 2400, 300, 0.16, 0.04], flame: ['sawtooth', 160, 90, 0.2, 0.025],
    }[type];
    if (!P_) return;
    o.type = P_[0]; o.frequency.setValueAtTime(P_[1], t); o.frequency.exponentialRampToValueAtTime(P_[2], t + P_[3]);
    g.gain.setValueAtTime(P_[4], t); g.gain.exponentialRampToValueAtTime(0.0001, t + P_[3]);
    o.start(t); o.stop(t + P_[3] + 0.02);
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

