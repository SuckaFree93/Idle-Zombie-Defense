// ---------------------------------------------------------------- loop
let lastT = performance.now(), uiAcc = 0;
function frame(now) {
  let raw = (now - lastT) / 1000; lastT = now;
  if (tabLocked) { requestAnimationFrame(frame); return; }
  try { step(raw); } catch (e) { reportCrash(e); }
  lastLiveAt = Date.now();
  requestAnimationFrame(frame);
}
function step(raw) {
  if (raw > 2) {                       // tab was hidden: catch the economy up, keep waves paused
    const before = S.res.scrap;
    simulateOffline(Math.min(raw, offlineCap()), 1);
    const g = Math.round(S.res.scrap - before);
    toast(`Caught up ${fmtTime(raw)} away${g > 0 ? `: +${fmt(g)} Scrap` : ''}`, 'good');
    raw = 0;
  }
  const dt = Math.min(raw, 0.1);       // delta-time clamp
  const steps = SPEEDS.includes(S.speed) ? S.speed : 1;
  for (let i = 0; i < steps; i++) update(dt);
  render();
  uiAcc += dt;
  if (uiAcc >= 0.2) { uiAcc = 0; uiTick(); }
}

