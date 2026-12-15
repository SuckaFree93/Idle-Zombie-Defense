// ---------------------------------------------------------------- waves
function startNight(bonus) {
  S.phase = 'night'; S.earlyBonus = bonus;
  night.queue = waveList(S.wave);
  night.total = night.queue.length;
  night.interval = 12 / night.total; night.timer = 0;
  breachAnnounced = [false, false, false, false];
  S.nightBreached = false; lightningT = rand(3, 6);
  for (const s of S.survivors) if (s.role === 'scav' && WORK_ST[s.st]) { s.st = 'shelter'; const p = nearHQ(); pathTo(s, p.x, p.y); }
  refreshGuards();
  const types = [...new Set(night.queue)].map(t => ZT[t].name).join(', ');
  const from = S.hordeDir >= 0 ? ` from the ${SIDE_NAME[S.hordeDir]}` : ' from all sides';
  toast(`Night ${S.wave}: ${night.total} zombies${from}${S.wave % 5 === 0 ? '. BOSS NIGHT!' : ''}`, 'warn');
  log(`Wave ${S.wave} begins${from}: ${night.total} undead (${types})${bonus > 1.001 ? `, +${Math.round((bonus - 1) * 100)}% bonus` : ''}`, 'warn');
  sfx('horn');
  coachTip('night');
}
function endNight() {
  const n = S.wave, b = S.earlyBonus;
  if (!S.nightBreached && n >= 10 && !S.daily) life().cleanWave = true;
  const rm = (S.hard ? 1.5 : 1) * (S.mod === 'long' ? 1.3 : 1);
  const rw = { scrap: Math.round((20 + 7 * n) * b * prodMult() * rm), intel: Math.round((3 + n) * b * rm * (S.mod === 'iron' ? 1.25 : 1)) };
  gain(rw);
  S.stats.wavesCleared++; overrunStreak = 0; coachTip('cleared');
  S.meta.bestWave = Math.max(S.meta.bestWave, n);
  S.wave++;
  S.phase = 'day'; S.dayLen = dayLength(S.wave); S.dayTimer = S.dayLen; S.earlyBonus = 1;
  rollHordeDir();
  rollWeather(); planEvent();
  for (const s of S.survivors) if (s.st === 'shelter') assign(s);
  refreshGuards();
  toast(`Wave ${n} cleared! +${rw.scrap} Scrap, +${rw.intel} Intel`, 'good');
  log(`Dawn. Wave ${n} cleared: +${rw.scrap} Scrap, +${rw.intel} Intel`, 'good');
  if (S.hordeDir >= 0) log(`Scouts report the next horde will come from the ${SIDE_NAME[S.hordeDir]}.`, 'info');
  if (has('signal') && S.survivors.length < popCap()) {
    const s = makeSurvivor('idle'); S.survivors.push(s); assign(s);
    log(`${s.name} heard the radio signal and joined the compound.`, 'good');
  }
  heroArrivals();
  if (S.weather !== 'clear') log(`Weather today: ${WEATHER[S.weather].name}. ${WEATHER[S.weather].desc}`, 'info');
  checkVictory(n);
  sfx('win');
  save();
}
function updWave(dt) {
  if (S.phase === 'day') {
    S.dayTimer -= dt;
    if (S.dayTimer <= 0) startNight(1);
    else if (S.autoHorde && autoUnlocked() && S.dayTimer < S.dayLen - 5 && !autoReady()) triggerEarly();
  } else {
    if (night.queue.length) {
      night.timer -= dt;
      while (night.timer <= 0 && night.queue.length) { spawnZombie(night.queue.shift()); night.timer += night.interval; }
    } else if (Z.length === 0) endNight();
  }
}
function triggerEarly() {
  if (S.phase !== 'day') return;
  const bonus = 1 + 0.75 * clamp(S.dayTimer / S.dayLen, 0, 1);
  S.stats.early++;
  startNight(bonus);
}
function overrun() {
  if (S.phase !== 'night') return;
  if (S.daily) {
    const wv = S.wave, date = S.daily;
    Z = []; P = []; EP = []; night.queue = [];
    exitDaily(true);
    showModal('Daily run over', `<p>The compound fell on wave ${wv} of the ${esc(date)} daily challenge. You cleared <b>${wv - 1}</b> waves.</p><p>Best today: wave ${S.meta.dailyBest[date] || 0}. Come back tomorrow for new modifiers.</p>`, [{ label: 'Back to my compound', cls: 'pri' }]);
    return;
  }
  Z = []; P = []; EP = []; night.queue = [];
  const lost = {};
  for (const k of ['scrap', 'food', 'ammo']) { lost[k] = Math.floor(S.res[k] * 0.3); S.res[k] -= lost[k]; }
  for (let k = 0; k < 4; k++) S.walls[k] = sideMax(k) * 0.5;
  S.hqHp = hqMax() * 0.5;
  S.phase = 'day'; S.dayLen = 30; S.dayTimer = 30; S.earlyBonus = 1;
  S.stats.overruns++; overrunStreak++;
  const hurt = [];
  for (const s of S.survivors.slice()) if (Math.random() < 0.35) { const was = S.survivors.length; hurtSurvivor(s, rand(40, 90)); if (S.survivors.length < was) hurt.push(s.name + ' (killed)'); else hurt.push(s.name); }
  for (const s of S.survivors) if (s.st === 'shelter') assign(s);
  refreshGuards();
  shake = 10;
  log(`OVERRUN! Lost ${lost.scrap} Scrap, ${lost.food} Food, ${lost.ammo} Ammo. Wave ${S.wave} will return.`, 'warn');
  showModal('Compound Overrun', `<p>The horde broke through and the survivors scattered into the bunkers.</p>
    <div class="gain"><span>Scrap lost</span><b class="neg">-${fmt(lost.scrap)}</b></div>
    <div class="gain"><span>Food lost</span><b class="neg">-${fmt(lost.food)}</b></div>
    <div class="gain"><span>Ammo lost</span><b class="neg">-${fmt(lost.ammo)}</b></div>
    ${hurt.length ? `<div class="gain"><span>Casualties</span><b class="neg">${esc(hurt.join(', '))}</b></div>` : ''}
    <p>Wave ${S.wave} regroups in 30 seconds. Try more turrets, a Barricade on the side they hit, or a Repair crew.</p>
    ${overrunStreak >= 2 && canDo('evac') ? `<p><b style="color:var(--accent)">Stuck?</b> This sector may be at its limit. Evacuating now earns <b style="color:var(--accent)">${beaconsFor()} Beacons</b> for permanent upgrades that make every later sector easier (Sector tab).</p>` : ''}`,
    [{ label: 'Rebuild', cls: 'pri' }]);
  sfx('alarm');
  save();
}
function dayRegen(dt) {
  if (S.phase !== 'day') return;
  for (let k = 0; k < 4; k++) { const m = sideMax(k); S.walls[k] = Math.min(m, S.walls[k] + dt * (0.5 + (has('autorepair') ? m * 0.01 : 0))); }
  S.hqHp = Math.min(hqMax(), S.hqHp + dt * 2);
}

