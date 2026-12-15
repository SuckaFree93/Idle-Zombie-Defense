// ---------------------------------------------------------------- procedural music (plays when Sound and Music are on)
// Day: a slow minor-key pad with a soft plucked arpeggio. Night: a pulsing low ostinato and a heartbeat
// that grows with the number of zombies on the field. Notes are scheduled a little ahead of the audio clock.
let musicGain = null, musStep = 0, musNext = 0, musMode = '';
const MUS_DAY = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];     // Am F C G
const MUS_NIGHT = [[45, 48, 52], [46, 50, 53], [45, 48, 52], [44, 48, 51]];   // Am Bb Am Ab
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function musVoice(A, t, f, dur, type, vol, cutoff, attack) {
  const o = A.createOscillator(), g = A.createGain(), lp = A.createBiquadFilter();
  o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(musicGain); o.start(t); o.stop(t + dur + 0.05);
}
function musicTick() {
  const want = !!(S && S.sound && PREFS.music);
  if (!want && !musicGain) return;
  const A = audio(); if (!A) return;
  if (!musicGain || musicGain.context !== A) { musicGain = A.createGain(); musicGain.gain.value = 0; musicGain.connect(audioOut(A)); }
  musicGain.gain.setTargetAtTime(want ? 0.55 : 0, A.currentTime, 0.8);
  if (!want) return;
  const night = S.phase === 'night', mode = night ? 'night' : 'day';
  const bpm = night ? 96 : 72, eighth = 60 / bpm / 2;
  if (musNext < A.currentTime - 0.5 || mode !== musMode) { musNext = A.currentTime + 0.05; musStep = 0; musMode = mode; }
  const threat = clamp(Z.length / 40, 0, 1);
  while (musNext < A.currentTime + 0.6) {
    const t = musNext, bar = Math.floor(musStep / 8), beat = musStep % 8;
    const prog = night ? MUS_NIGHT : MUS_DAY, chord = prog[Math.floor(bar / 2) % prog.length];
    if (!night) {
      if (beat === 0 && bar % 2 === 0) for (const n of chord) musVoice(A, t, midi(n), eighth * 16, 'triangle', 0.035, 900, 1.2);
      if (beat === 0 && bar % 2 === 0) musVoice(A, t, midi(chord[0] - 12), eighth * 16, 'sine', 0.05, 400, 0.8);
      if (beat % 2 === 0 && Math.random() < 0.55) musVoice(A, t, midi(pick(chord) + 12), eighth * 3, 'triangle', 0.022, 2400, 0.01);
    } else {
      musVoice(A, t, midi(chord[0] - 12), eighth * 0.9, 'sawtooth', 0.03 + 0.02 * threat, 300 + 500 * threat, 0.01);
      if (beat === 0 || beat === 1) musVoice(A, t, 55, 0.25, 'sine', 0.08 + 0.06 * threat, 200, 0.005);   // heartbeat
      if (beat === 0 && bar % 2 === 0) for (const n of chord) musVoice(A, t, midi(n), eighth * 16, 'sawtooth', 0.012 + 0.01 * threat, 700, 1.5);
      if (threat > 0.4 && beat % 2 === 1 && Math.random() < threat * 0.6) musVoice(A, t, midi(pick(chord) + 24), eighth * 1.5, 'square', 0.01, 1800, 0.005);
    }
    musNext += eighth; musStep++;
  }
}
