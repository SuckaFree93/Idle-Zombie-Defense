// ---------------------------------------------------------------- boot
function boot() {
  setupCanvas();
  buildResbar();
  const main = loadMainSave();
  let loaded = main.st;
  let offlineReport = null;
  if (loaded && loaded.resumeDaily) {            // were we in a daily run when the page closed?
    const dsave = loadSave(DAILY_KEY);
    if (loaded.resumeDaily === todayStr() && dsave && dsave.daily === loaded.resumeDaily) loaded = dsave;
    else {
      if (dsave && dsave.daily) loaded.meta.dailyBest[dsave.daily] = Math.max(loaded.meta.dailyBest[dsave.daily] || 0, dsave.wave - 1);
      loaded.resumeDaily = null;
      try { localStorage.removeItem(DAILY_KEY); } catch (e) { /* storage unavailable */ }
    }
  }
  if (loaded) {
    adopt(loaded);
    const away = Math.max(0, (Date.now() - (S.savedAt || Date.now())) / 1000);
    if (away > 30) {
      const before = Object.assign({}, S.res);
      const eff = offlineEff(), secs = Math.min(away, offlineCap());
      simulateOffline(secs, eff);
      if (away > 120) { for (let k = 0; k < 4; k++) S.walls[k] = sideMax(k); S.hqHp = hqMax(); }
      for (const s of S.survivors) { s.energy = Math.max(s.energy, 0.8); if (away > 120) s.hp = 100; }
      offlineReport = { away, eff, gains: Object.fromEntries(RES.map(k => [k, S.res[k] - before[k]])) };
    }
    if (S.expedition && away > 0) S.expedition.t -= Math.min(away, offlineCap());
    S.survivors.forEach(assign);
    if (S.expedition && S.expedition.t <= 0) returnExpedition();
    if (S.phase === 'day' && S.dayTimer > S.dayLen * 0.3) planEvent();
    log(S.daily ? `Resuming daily challenge ${S.daily}.` : `Welcome back to Sector ${S.meta.sector}.`, 'info');
  } else {
    startSector(null, false);
    log('Tip: press ? for keyboard shortcuts.', 'info');
    log('Tip: follow the highlighted goal at the top of the sidebar.', 'info');
    log('Your survivors have claimed an abandoned depot. Night is coming.', 'info');
  }
  econ = computeRates(liveWorkers());
  refreshPanel(true);
  uiTick();
  if (offlineReport) {
    const o = offlineReport;
    const rows = RES.map(k => {
      const v = o.gains[k];
      return `<div class="gain"><span style="color:${RI[k].c}">${RI[k].ico} ${RI[k].name}</span><b class="${v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : 'zero'}">${v >= 0 ? '+' : ''}${fmt(v)}</b></div>`;
    }).join('');
    showModal('Welcome back, Commander', `<p>You were away for <b>${fmtTime(o.away)}</b>${o.away > offlineCap() ? ` (offline gains are capped at ${fmtTime(offlineCap())})` : ''}. Your survivors kept working at ${Math.round(o.eff * 100)}% efficiency.</p>
      ${rows}<p>The horde waited for you. ${o.away > 120 ? 'Walls are repaired and the wounded have recovered.' : 'Walls are holding.'}</p>`, [{ label: 'Collect', cls: 'pri' }]);
  } else if (!loaded) {
    showModal('HOLDFAST', `<p>The dead walk, but this depot has walls. Keep your survivors fed, armed and busy, and hold out night after night.</p>
      <p><b style="color:var(--text)">By day:</b> build in the slots around the Command Post and assign survivors to Scavenge, Farm, Guard or Repair.<br>
      <b style="color:var(--text)">By night:</b> the horde attacks a wall side. Scouts tell you which side it's coming from. Turrets, guards and the HQ gun defend it. Every 5th night a Behemoth comes.</p>
      <p>Hover a resource to see where it comes from. Progress saves automatically and continues while you're away. Press <kbd>?</kbd> for shortcuts.</p>`, [{ label: 'Hold the line', cls: 'pri' }]);
  }
  if (main.note) showSaveRecovery(main.note);
  save();
  setInterval(() => { if (!document.hidden) save(); }, 5000);
  setupLifecycle();
  setupTabGuard();
  setupPWA();
  setupUpdatePrompt();
  lastT = performance.now();
  requestAnimationFrame(frame);
}
function setupPWA() {
  try {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/claude|anthropic|itch\.(zone|io)$/.test(location.hostname))
      navigator.serviceWorker.register('sw.js').catch(() => {});
  } catch (e) { /* not available (sandboxed frame or file://) */ }
  let deferred = null;
  const bi = $('#btnInstall');
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; bi.style.display = ''; });
  bi.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) { /* dismissed */ }
    deferred = null; bi.style.display = 'none';
  });
  window.addEventListener('appinstalled', () => { bi.style.display = 'none'; toast('HOLDFAST installed', 'good'); });
}
boot();
