// ---------------------------------------------------------------- v3 features: weather, events, heroes, expeditions, achievements, daily
let EP = [];                    // enemy (spitter) projectiles
let drop = null;                // active supply drop
let eventPlan = null;           // { at: dayTimer threshold, type }
let infectTimer = 0;            // delayed outbreak from an infected newcomer
let buffs = { barrage: 0 };
let lightningT = 6, flashT = 0;
let selSurv = -1;

function life() { return S.meta.life; }
function dmod(id) { return !!(S.dailyMods && S.dailyMods.includes(id)); }
function isFog() { return S.weather === 'fog' || dmod('fog'); }
function achCount() { return Object.keys(S.meta.ach || {}).length; }
function freeIdle() { return S.survivors.filter(s => s.role === 'idle' && !s.away); }

// ---- weather
function rollWeather() {
  if (dmod('fog')) { S.weather = 'fog'; return; }
  if (S.wave < 2) { S.weather = 'clear'; return; }
  let r = Math.random() * 100;
  for (const [k, w] of WEATHER_ODDS) { if ((r -= w) < 0) { S.weather = k; return; } }
  S.weather = 'clear';
}
function updWeather(dt) {
  flashT = Math.max(0, flashT - dt * 3);
  if (S.weather !== 'storm' || S.phase !== 'night') return;
  lightningT -= dt;
  if (lightningT > 0) return;
  lightningT = rand(6, 10);
  const alive = Z.filter(z => !z.dead);
  if (!alive.length) return;
  const z = pick(alive);
  for (let i = 0; i < 8; i++) FX.push({ x: z.x + rand(-6, 6), y: z.y - i * 30, vx: 0, vy: 0, life: 0.15, max: 0.15, col: '#e8f0ff', sz: 4 });
  hitZ(z, 60 * Math.sqrt(waveHpMult()), { pierce: true });
  addText(z.x, z.y - 16, 'ZAP', '#cfe0ff');
  flashT = 1; shake = Math.max(shake, 3); sfx('boom');
}

// ---- random day events
function planEvent() {
  eventPlan = null;
  if (S.daily && S.wave < 2) return;
  if (S.wave < 2 || Math.random() > 0.6) return;
  const opts = [['drop', 30], ['trader', 20], ['gate', 20], ['cache', 15]];
  if (S.wave >= 3) opts.push(['outbreak', 15]);
  let r = Math.random() * opts.reduce((a, o) => a + o[1], 0), type = 'cache';
  for (const [k, w] of opts) { if ((r -= w) < 0) { type = k; break; } }
  eventPlan = { at: S.dayLen * rand(0.3, 0.7), type };
}
function updEvents(dt) {
  if (S.phase === 'day' && eventPlan && S.dayTimer <= eventPlan.at) { const t = eventPlan.type; eventPlan = null; fireEvent(t); }
  if (drop) {
    drop.t -= dt; drop.age += dt;
    if (drop.age > 12 && S.survivors.some(s => s.role === 'scav' && WORK_ST[s.st])) collectDrop('Your scavengers recovered the supply drop');
    else if (drop.t <= 0 || S.phase === 'night') { log('The supply drop was lost to the wasteland.', 'info'); drop = null; }
  }
  if (infectTimer > 0) { infectTimer -= dt; if (infectTimer <= 0) outbreak(true); }
}
function fireEvent(type) {
  const n = S.wave;
  if (type === 'drop') {
    const a = rand(0, TAU), r = rand(220, 280);
    drop = { x: clamp(CX + Math.cos(a) * r * 1.3, 30, W - 30), y: clamp(CY + Math.sin(a) * r, 30, H - 30), t: 40, age: 0,
      loot: { scrap: Math.round((30 + 12 * n) * prodMult()), ammo: Math.round((15 + 6 * n) * prodMult()) } };
    toast('Supply drop spotted! Click the crate to collect it.', 'good'); log('A supply drop landed outside the walls.', 'good'); sfx('build');
  } else if (type === 'cache') {
    const g = { scrap: Math.round((20 + 10 * n) * prodMult()), intel: 2 + n };
    gain(g); toast(`Scavengers found a hidden cache: +${g.scrap} Scrap, +${g.intel} Intel`, 'good'); log('A hidden cache was found.', 'good');
  } else if (type === 'outbreak') outbreak(false);
  else if (type === 'trader') showTrader(makeOffers());
  else if (type === 'gate') showGate();
}
function collectDrop(msg) {
  if (!drop) return;
  gain(drop.loot);
  addText(drop.x, drop.y - 14, `+${drop.loot.scrap} Scrap +${drop.loot.ammo} Ammo`, '#f2c14e');
  sparks(drop.x, drop.y, '#f2c14e', 16);
  log(`${msg}: +${drop.loot.scrap} Scrap, +${drop.loot.ammo} Ammo.`, 'good'); sfx('win');
  drop = null;
}
function outbreak(infected) {
  const n = 2 + Math.floor(S.wave / 4), built = S.slots.map((b, i) => b ? i : -1).filter(i => i >= 0);
  const c = slotC(pick(built));
  for (let i = 0; i < n; i++) {
    spawnZombie('shambler');
    const z = Z[Z.length - 1];
    z.x = c.x + rand(-20, 20); z.y = c.y + rand(-20, 20); z.inside = true;
  }
  const msg = infected ? 'The newcomer was infected! Zombies inside the walls!' : 'Outbreak inside the walls!';
  toast(msg, 'warn'); log(`${msg} ${n} infected near a building.`, 'warn'); sfx('alarm');
}
function makeOffers() {
  const m = 1 + 0.15 * S.wave;
  const all = [
    { give: { food: Math.round(100 * m) }, get: { scrap: Math.round(90 * m) } },
    { give: { scrap: Math.round(60 * m) }, get: { ammo: Math.round(55 * m) } },
    { give: { intel: Math.round(30 * m) }, get: { scrap: Math.round(160 * m) } },
    { give: { scrap: Math.round(80 * m) }, get: { food: Math.round(110 * m) } },
    { give: { ammo: Math.round(60 * m) }, get: { intel: Math.round(18 * m) } },
    { give: { power: Math.round(50 * m) }, get: { scrap: Math.round(70 * m) } },
  ];
  return shuffle(all).slice(0, 3);
}
function offerStr(o) { return Object.keys(o).map(k => `${fmt(o[k])} ${RI[k].name}`).join(' + '); }
function showTrader(offers) {
  log('A trader caravan stopped at the gate.', 'info');
  showModal('Trader Caravan', `<p>A caravan offers trades until it leaves. Each deal can be made once.</p>` +
    offers.map((o, i) => `<div class="gain"><span>${i + 1}. Give <b style="color:var(--text)">${offerStr(o.give)}</b></span><b class="pos">get ${offerStr(o.get)}</b></div>`).join(''),
  offers.map((o, i) => ({ label: o.used ? `Deal ${i + 1} done` : `Deal ${i + 1}`, cls: o.used ? '' : 'pri', fn: () => {
    if (o.used) return false;
    if (!afford(o.give)) { toast('You can\'t afford that trade.', 'warn'); return false; }
    pay(o.give); gain(o.get); o.used = true; sfx('build');
    log(`Traded ${offerStr(o.give)} for ${offerStr(o.get)}.`, 'good');
    showTrader(offers); return false;
  } })).concat([{ label: 'Leave', cls: '' }]));
}
function showGate() {
  const s = makeSurvivor('idle'), room = S.survivors.length < popCap();
  showModal('A survivor at the gate', `<p><b style="color:var(--text)">${esc(s.name)}</b>${s.trait ? `, a <b style="color:#c9a96a">${TRAITS[s.trait].name}</b> (${TRAITS[s.trait].desc}),` : ''} asks to join the compound.</p>
    <p>${room ? 'There is room for one more. Strangers are sometimes infected.' : 'There is no room. Build a Shelter or upgrade the HQ first.'}</p>`,
  [{ label: 'Turn away', cls: '' }].concat(room ? [{ label: 'Let them in', cls: 'pri', fn: () => {
    if (S.survivors.length >= popCap()) { toast('No room left.', 'warn'); return; }
    S.survivors.push(s); assign(s);
    log(`${s.name} joined the compound.`, 'good');
    if (Math.random() < 0.15) infectTimer = 20;
    refreshPanel(true);
  } }] : []));
}

// ---- heroes
function heroArrivals() {
  if (S.daily) return;
  for (const id of HERO_IDS) {
    const h = HEROES[id];
    if (S.wave - 1 < h.wave || S.survivors.some(s => s.hero === id) || (S.heroJoined && S.heroJoined[id])) continue;
    if (S.survivors.length >= popCap()) { log(`${h.name} is waiting outside: make room to let them in.`, 'warn'); continue; }
    const s = makeSurvivor(h.role, h.name, h.trait);
    s.hero = id; s.energy = 1;
    S.survivors.push(s); assign(s);
    S.heroJoined = Object.assign({}, S.heroJoined, { [id]: true });
    toast(`Hero joined: ${h.name}! Ability: ${h.ability} (${h.key.toUpperCase()})`, 'good');
    log(`${h.name} joined. Use ${h.ability} from the wave bar or press ${h.key.toUpperCase()}.`, 'good');
    if (h.role === 'guard') refreshGuards();
  }
}
function heroOf(id) { return S.survivors.find(s => s.hero === id); }
function canAbility(id) { const s = heroOf(id); return !!s && !s.away && (S.heroCd[id] || 0) <= 0; }
function useAbility(id) {
  if (!canAbility(id)) return;
  const h = HEROES[id];
  S.heroCd[id] = h.cd;
  if (id === 'reyes') { buffs.barrage = 10; }
  else if (id === 'okafor') {
    for (const s of S.survivors) { s.hp = 100; if (s.st === 'heal' || s.st === 'toHeal') assign(s); }
    for (let k = 0; k < 4; k++) S.walls[k] = Math.min(sideMax(k), S.walls[k] + sideMax(k) * 0.25);
    S.hqHp = Math.min(hqMax(), S.hqHp + hqMax() * 0.25);
    refreshGuards();
  } else if (id === 'rook') {
    for (const z of Z) z.stun = 5;
    flashT = 0.8;
  }
  toast(`${h.name}: ${h.ability}!`, 'good'); log(`${h.name} used ${h.ability}.`, 'good'); sfx('win');
}
function updHeroes(dt) {
  for (const id in S.heroCd) S.heroCd[id] = Math.max(0, S.heroCd[id] - dt);
  buffs.barrage = Math.max(0, buffs.barrage - dt);
}

// ---- expeditions
function canExpedition() { return !S.expedition && freeIdle().length > 0 && S.phase === 'day'; }
function startExpedition(dest) {
  const team = freeIdle().slice(0, 3);
  for (const s of team) { s.away = true; s.st = 'away'; s.path = []; s.x = -999; s.y = -999; }
  S.expedition = { dest, ids: team.map(s => s.id), t: EXPEDITIONS[dest].time, total: EXPEDITIONS[dest].time };
  log(`${team.map(s => s.name).join(', ')} set out for the ${EXPEDITIONS[dest].name}.`, 'info'); sfx('build');
}
function updExpedition(dt) {
  if (!S.expedition) return;
  S.expedition.t -= dt;
  if (S.expedition.t <= 0) returnExpedition();
}
function returnExpedition() {
  const ex = S.expedition, def = EXPEDITIONS[ex.dest];
  S.expedition = null;
  const team = S.survivors.filter(s => ex.ids.includes(s.id));
  const mult = TEAM_MULT[Math.min(3, team.length)] * prodMult();
  const raw = def.loot(S.wave), loot = {};
  for (const k in raw) loot[k] = Math.round(raw[k] * mult);
  gain(loot);
  const notes = [];
  for (const s of team) {
    s.away = false; s.x = CX + rand(-10, 10); s.y = WALL.y1 + 24;
    const r = Math.random();
    if (r < def.risk * 0.25 && !s.hero && S.survivors.length > 1) { s.hp = 0; killSurvivor(s); notes.push(`${s.name} did not make it back`); continue; }
    if (r < def.risk) { s.hp = 20; notes.push(`${s.name} was injured`); }
    else if (ex.dest === 'hospital') s.hp = 100;
    assign(s);
  }
  let relic = false;
  if (def.relic && !S.daily && Math.random() < def.relic) { relic = true; S.meta.beacons++; S.meta.earned = (S.meta.earned || 0) + 1; }
  if (!S.daily) life().expeditions++;
  const lootTxt = Object.keys(loot).map(k => `+${fmt(loot[k])} ${RI[k].name}`).join(', ');
  toast(`Expedition back from the ${def.name}: ${lootTxt}`, 'good');
  log(`Expedition returned: ${lootTxt}${relic ? ', and a Beacon relic!' : ''}${notes.length ? '. ' + notes.join('. ') : ''}.`, notes.length ? 'warn' : 'good');
  sfx('win');
}

// ---- achievements
function checkAch() {
  if (S.daily) return;
  for (const a of ACH) {
    if (S.meta.ach[a.id] || !a.check()) continue;
    S.meta.ach[a.id] = true;
    toast(`Achievement: ${a.name} (+2% production)`, 'good'); log(`Achievement unlocked: ${a.name}. ${a.desc}.`, 'good'); sfx('win');
  }
}

// ---- wave 50 milestone
function checkVictory(n) {
  if (n !== 50 || S.victory) return;
  S.victory = true;
  const b = S.daily ? 0 : 10;
  if (b) { S.meta.beacons += b; S.meta.earned = (S.meta.earned || 0) + b; }
  showModal('Sector Secured!', `<p>Fifty nights. The horde breaks against your walls and the sector is finally safe.</p>
    <div class="gain"><span>Zombies destroyed</span><b>${fmt(S.stats.kills)}</b></div>
    <div class="gain"><span>Behemoths destroyed</span><b>${S.stats.bosses}</b></div>
    <div class="gain"><span>Survivors lost</span><b>${S.stats.deaths}</b></div>
    ${b ? `<div class="gain"><span>Bonus Beacons</span><b style="color:var(--accent)">+${b}</b></div>` : ''}
    <p>You can keep going for endless waves, or evacuate with a huge Beacon haul.</p>`, [{ label: 'Keep fighting', cls: 'pri' }]);
  sfx('win');
}

// ---- daily challenge (separate save slot; one life)
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}
function dailyModsFor(date) {
  const r = seeded(date), ids = Object.keys(DAILY_MODS), out = [];
  while (out.length < 3) { const id = ids[Math.floor(r() * ids.length)]; if (!out.includes(id)) out.push(id); }
  return out;
}
function dailyCondFor(date) { const r = seeded(date + '#c'), ks = Object.keys(MODS).filter(k => k !== 'none'); r(); return ks[Math.floor(r() * ks.length)]; }
function startDaily() {
  const date = todayStr();
  S.resumeDaily = date; save();
  const existing = loadSave(DAILY_KEY);
  if (existing && existing.daily === date) { adopt(existing); S.survivors.forEach(assign); }
  else {
    startSector(null, false);
    S.daily = date; S.dailyMods = dailyModsFor(date); S.mod = dailyCondFor(date);
    S.tutorial = false; S.goal = GOALS.length;
    for (let k = 0; k < 4; k++) S.walls[k] = sideMax(k);
    if (dmod('rich')) gain({ scrap: 300, ammo: 150 });
    rollWeather();
  }
  logLines = []; log(`Daily challenge ${date}: ${S.dailyMods.map(m => DAILY_MODS[m].name).join(', ')}, ${MODS[S.mod].name}. One life!`, 'warn');
  save(); setTab('sector');
}
function exitDaily(gameOver) {
  const date = S.daily, cleared = S.wave - 1;
  if (gameOver) { try { localStorage.removeItem(DAILY_KEY); } catch (e) { /* storage unavailable */ } }
  else save();
  const main = loadSave(SAVE_KEY);
  if (main) { adopt(main); S.survivors.forEach(assign); }
  else startSector(null, false);
  S.resumeDaily = null;
  S.meta.dailyBest[date] = Math.max(S.meta.dailyBest[date] || 0, cleared);
  logLines = []; log(`Back at your main compound. Daily best for ${date}: wave ${S.meta.dailyBest[date]}.`, 'info');
  save(); setTab('sector');
}
function confirmDaily() {
  const date = todayStr(), mods = dailyModsFor(date), cond = dailyCondFor(date);
  showModal(`Daily challenge: ${date}`, `<p>Everyone gets the same modifiers today. You start a fresh compound with no Beacon upgrades and <b>one life</b>: an overrun ends the run. Your main compound is saved and waits for you.</p>
    ${mods.map(m => `<div class="gain"><span>${DAILY_MODS[m].name}</span><span class="sub">${DAILY_MODS[m].desc}</span></div>`).join('')}
    <div class="gain"><span>${MODS[cond].name}</span><span class="sub">${MODS[cond].desc}</span></div>
    <p>Best today: wave ${S.meta.dailyBest[date] || 0}.</p>`,
  [{ label: 'Not now', cls: '' }, { label: 'Start daily run', cls: 'pri', fn: startDaily }]);
}
