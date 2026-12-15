// ---------------------------------------------------------------- actions
function emptySlot() {
  if (sel >= 0 && !S.slots[sel]) return sel;
  const order = [6, 7, 8, 11, 13, 16, 17, 18, 0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24];
  for (const i of order) if (!S.slots[i]) return i;
  return -1;
}
function canDo(act, arg) {
  switch (act) {
    case 'build': return emptySlot() >= 0 && hqL() >= BD[arg].hq && afford(buildCost(arg, 0));
    case 'upgrade': case 'upgradeN': { const b = S.slots[parseInt(arg, 10)]; return !!b && b.l < maxLevel(b.t) && afford(buildCost(b.t, b.l)); }
    case 'sell': return !!S.slots[+arg] && +arg !== HQ_SLOT;
    case 'recruit': return S.survivors.length < popCap() && afford(recruitCost());
    case 'roleAdd': return freeIdle().length > 0;
    case 'roleSub': return roleCount(arg) > 0;
    case 'research': { const r = RSMAP[arg]; return !has(arg) && r.req.every(has) && S.res.intel >= r.cost; }
    case 'project': return projUnlocked() && S.res.intel >= projectCost(proj(arg));
    case 'perk': { const p = PERKMAP[arg], l = perk(arg); return !S.daily && l < p.max && S.meta.beacons >= p.cost(l); }
    case 'evac': return !S.daily && beaconsFor() > 0;
    case 'expedition': return canExpedition();
    case 'ability': return canAbility(arg);
    case 'setRole': { const [id, r] = String(arg).split(':'); const s = S.survivors.find(q => q.id === +id); return !!s && !s.away && s.role !== r && !!ROLES[r]; }
    case 'daily': return !S.daily;
    case 'dailyExit': return !!S.daily;
    default: return true;
  }
}
function upgradeOnce(i) {
  const b = S.slots[i], c = buildCost(b.t, b.l);
  withMaxDelta(() => { pay(c); b.l++; });
}
function doAct(act, arg) {
  if (!canDo(act, arg)) return;
  switch (act) {
    case 'build': {
      const i = emptySlot(), c = buildCost(arg, 0);
      withMaxDelta(() => { pay(c); S.slots[i] = { t: arg, l: 1 }; });
      sel = i;
      const sideTxt = arg === 'barr' ? ` It reinforces the ${SLOT_SIDES[i].map(k => SIDE_NAME[k]).join(' and ')} wall.` : '';
      log(`Built ${BD[arg].name}.${sideTxt}`, 'info'); sfx('build');
      const p = slotC(i); sparks(p.x, p.y, BD[arg].col, 14);
      break;
    }
    case 'upgrade': {
      const i = +arg, b = S.slots[i];
      upgradeOnce(i);
      log(`${b.t === 'hq' ? 'Command Post' : BD[b.t].name} upgraded to level ${roman(b.l)}.`, 'info'); sfx('build');
      break;
    }
    case 'upgradeN': {
      const [si, ns] = String(arg).split(':'), i = +si, n = +ns || 1, b = S.slots[i], from = b.l;
      for (let k = 0; k < n && canDo('upgrade', String(i)); k++) upgradeOnce(i);
      log(`${b.t === 'hq' ? 'Command Post' : BD[b.t].name} upgraded ${roman(from)} to ${roman(b.l)}.`, 'info'); sfx('build');
      break;
    }
    case 'sell': {
      const i = +arg, b = S.slots[i];
      gain(refundOf(b)); S.slots[i] = null; delete T[i];
      for (let k = 0; k < 4; k++) S.walls[k] = Math.min(S.walls[k], sideMax(k));
      log(`Demolished ${BD[b.t].name} (50% refund).`, 'info');
      break;
    }
    case 'recruit': {
      pay(recruitCost());
      const s = makeSurvivor('idle'); S.survivors.push(s); assign(s);
      log(`${s.name}${s.trait ? ` (${TRAITS[s.trait].name})` : ''} was recruited. Assign them a job!`, 'good'); sfx('build');
      break;
    }
    case 'roleAdd': {
      const s = S.survivors.find(q => q.role === 'idle' && !q.away);
      s.role = arg; assign(s);
      if (arg === 'guard') refreshGuards();
      break;
    }
    case 'roleSub': {
      const list = S.survivors.filter(q => q.role === arg);
      const s = list.find(q => q.st === 'rest' || q.st === 'standby' || q.st === 'shelter') || list[list.length - 1];
      s.role = 'idle';
      if (s.st !== 'toHeal' && s.st !== 'heal') assign(s);
      if (arg === 'guard') refreshGuards();
      break;
    }
    case 'research': {
      const r = RSMAP[arg];
      S.res.intel -= r.cost;
      withMaxDelta(() => { S.research[arg] = true; });
      log(`Research complete: ${r.name}.`, 'good'); sfx('win');
      break;
    }
    case 'project': {
      const l = proj(arg); S.res.intel -= projectCost(l);
      withMaxDelta(() => { S.proj[arg] = l + 1; });
      log(`Field project: ${PROJECTS.find(p => p.id === arg).name} level ${l + 1}.`, 'good'); sfx('win');
      break;
    }
    case 'perk': {
      const p = PERKMAP[arg], l = perk(arg);
      S.meta.beacons -= p.cost(l);
      withMaxDelta(() => { S.meta.perks[arg] = l + 1; });
      if (arg === 'notes') for (const r of RS) if (r.tier === 1) S.research[r.id] = true;
      log(`Beacon upgrade: ${p.name} level ${l + 1}.`, 'good'); sfx('win');
      break;
    }
    case 'evac': confirmEvac(); break;
    case 'reset': confirmReset(); break;
    case 'savenow': if (save(true)) toast('Game saved', 'good'); break;
    case 'export': showExport(); break;
    case 'import': showImport(); break;
    case 'tutorial': S.tutorial = !S.tutorial; break;
    case 'music': PREFS.music = !PREFS.music; savePrefs(); break;
    case 'motion': PREFS.reduceMotion = !PREFS.reduceMotion; savePrefs(); break;
    case 'volume': PREFS.vol = VOLUMES[(VOLUMES.indexOf(PREFS.vol) + 1) % VOLUMES.length]; savePrefs(); if (masterGain) masterGain.gain.value = PREFS.vol; if (S.sound) sfx('build'); break;
    case 'deselect': sel = -1; selSurv = -1; break;
    case 'expedition': startExpedition(arg); break;
    case 'ability': useAbility(arg); break;
    case 'setRole': {
      const [id, r] = String(arg).split(':'), s = S.survivors.find(q => q.id === +id), was = s.role;
      s.role = r;
      if (s.st !== 'toHeal' && s.st !== 'heal') assign(s);
      if (was === 'guard' || r === 'guard') refreshGuards();
      break;
    }
    case 'daily': confirmDaily(); break;
    case 'dailyExit': exitDaily(false); break;
    case 'speed': S.speed = SPEEDS[(SPEEDS.indexOf(S.speed) + 1) % SPEEDS.length]; break;
  }
  refreshPanel(true);
  uiTick();
}
function confirmEvac() {
  const b = beaconsFor();
  showModal('Evacuate to New Sector?', `<p>The survivors abandon this compound and relocate to <b>Sector ${S.meta.sector + 1}</b>, which will roll a random sector condition.</p>
    <div class="gain"><span>Beacons earned</span><b style="color:var(--accent)">+${b}</b></div>
    <div class="gain"><span>Unspent Beacons after</span><b>${S.meta.beacons + b}</b></div>
    <p><b>Resets:</b> buildings, resources, research, survivors and waves.<br><b>Keeps:</b> Beacons, Beacon upgrades and lifetime stats.<br>The new sector's horde is 12% tougher.</p>
    <label><input type="checkbox" id="hardChk" ${S.meta.hardNext ? 'checked' : ''}><span><b style="color:var(--text)">Hard mode</b><br><span class="sub">Zombies +60% HP and +40% count. Wave rewards +50%, Beacons from that sector +75%.</span></span></label>`,
    [{ label: 'Stay', cls: '' }, { label: 'Evacuate', cls: 'pri', fn: () => { const c = $('#hardChk'); evacuate(!!(c && c.checked)); } }]);
}
function startSector(meta, hard) {
  S = newState(meta);
  S.hard = !!hard;
  if (perk('hqstart')) S.slots[HQ_SLOT].l = 1 + perk('hqstart');
  if (S.meta.sector > 1) S.mod = pick(Object.keys(MODS).filter(k => k !== 'none'));
  const st = perk('start');
  if (st) gain({ scrap: 100 * st, food: 50 * st, ammo: 50 * st });
  if (perk('notes')) for (const r of RS) if (r.tier === 1) S.research[r.id] = true;
  S.dayLen = S.dayTimer = dayLength(1);
  resetTransient();
  for (let k = 0; k < 4; k++) S.walls[k] = sideMax(k);
  S.hqHp = hqMax();
  seedSurvivors();
}
function evacuate(hard) {
  const b = beaconsFor();
  const meta = Object.assign({}, S.meta, { perks: Object.assign({}, S.meta.perks) });
  meta.beacons += b; meta.earned = (meta.earned || 0) + b; meta.sector++; meta.evacs++; meta.hardNext = hard;
  const sound = S.sound, auto = S.autoHorde;
  startSector(meta, hard);
  S.sound = sound; S.autoHorde = auto; S.tutorial = false; S.goal = GOALS.length - 1;
  log(`Evacuated! Welcome to Sector ${S.meta.sector}${S.hard ? ' (HARD)' : ''}: ${MODS[S.mod].name}. ${MODS[S.mod].desc}`, 'good');
  toast(`Sector ${S.meta.sector}: ${MODS[S.mod].name}`, 'good');
  save(); refreshPanel(true);
}
function confirmReset() {
  showModal('Reset all progress?', '<p>This erases your save, including Beacons and sector progress. It cannot be undone. Consider exporting a save code first.</p>',
    [{ label: 'Cancel', cls: '' }, { label: 'Reset Save', cls: 'red', fn: hardReset }]);
}
function hardReset() {
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(DAILY_KEY); } catch (e) { /* storage unavailable */ }
  startSector(null, false);
  logLines = []; log('A new compound. Good luck, commander.', 'info');
  save(); refreshPanel(true);
}
function resetTransient() {
  Z = []; P = []; FX = []; TXT = []; T = {}; sel = -1;
  ammoUsed = 0; ammoUseEMA = 0; histAcc = 0;
  EP = []; CORPSES = []; RINGS = []; ARCS = []; drop = null; eventPlan = null; infectTimer = 0; buffs = { barrage: 0 }; selSurv = -1; flashT = 0;
  night = { queue: [], timer: 0, interval: 1, total: 0 };
  hqGun = { cool: 0, ang: -Math.PI / 2, flash: 0 };
  econ = computeRates({ scav: 0, farm: 0, nScav: 0, nFarm: 0 });
}
function seedSurvivors() {
  S.survivors = [makeSurvivor('scav', 'Mara', 'scrounger'), makeSurvivor('farm', 'Theo', 'green'), makeSurvivor('idle', 'Juno', 'sharp')];
  for (let i = 0; i < perk('caravan'); i++) S.survivors.push(makeSurvivor('idle'));
  S.survivors.forEach(assign);
}

