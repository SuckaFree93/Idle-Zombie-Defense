// ---------------------------------------------------------------- persistence
function serialize() {
  S.savedAt = lastLiveAt;
  const o = Object.assign({}, S, { survivors: S.survivors.map(s => ({ id: s.id, name: s.name, role: s.role, energy: s.energy, hp: s.hp, trait: s.trait, xp: s.xp, hero: s.hero || null, away: !!s.away })) });
  return JSON.stringify(o);
}
function save(loud) { return writeSave(loud); }
function hydrate(d) {
  if (!d || typeof d !== 'object' || ![1, 2, 3].includes(d.v) || !Array.isArray(d.slots) || d.slots.length !== 25) return null;
  const st = newState(d.meta && typeof d.meta === 'object' ? d.meta : null);
  const num = (v, def) => (typeof v === 'number' && isFinite(v)) ? v : def;
  st.meta.sector = Math.max(1, num(st.meta.sector, 1) | 0); st.meta.beacons = Math.max(0, num(st.meta.beacons, 0) | 0);
  st.meta.earned = num(st.meta.earned, 0); st.meta.evacs = num(st.meta.evacs, 0); st.meta.bestWave = num(st.meta.bestWave, 0);
  const perks = {};
  for (const p of PERKS) perks[p.id] = clamp(num(st.meta.perks[p.id], 0) | 0, 0, p.max);
  st.meta.perks = perks; st.meta.hardNext = !!st.meta.hardNext;
  st.nextSid = num(d.nextSid, 1); st.wave = Math.max(1, num(d.wave, 1) | 0);
  st.phase = d.phase === 'night' ? 'night' : 'day';
  st.dayTimer = num(d.dayTimer, 40); st.dayLen = Math.max(1, num(d.dayLen, 40));
  st.hqHp = num(d.hqHp, 300); st.goal = clamp(num(d.goal, 0) | 0, 0, GOALS.length);
  st.sound = !!d.sound; st.savedAt = num(d.savedAt, Date.now());
  st.hordeDir = [-1, 0, 1, 2, 3].includes(d.hordeDir) ? d.hordeDir : -1;
  st.mod = MODS[d.mod] ? d.mod : 'none'; st.hard = !!d.hard; st.autoHorde = !!d.autoHorde;
  st.tutorial = d.tutorial !== false;
  st.weather = WEATHER[d.weather] ? d.weather : 'clear';
  st.speed = SPEEDS.includes(d.speed) ? d.speed : 1;
  st.victory = !!d.victory; st.nightBreached = !!d.nightBreached;
  if (d.heroCd && typeof d.heroCd === 'object') for (const h of HERO_IDS) st.heroCd[h] = Math.max(0, num(d.heroCd[h], 0));
  if (d.heroJoined && typeof d.heroJoined === 'object') for (const h of HERO_IDS) if (d.heroJoined[h]) st.heroJoined[h] = true;
  st.daily = typeof d.daily === 'string' ? d.daily.slice(0, 10) : null;
  st.dailyMods = Array.isArray(d.dailyMods) ? d.dailyMods.filter(m => DAILY_MODS[m]).slice(0, 3) : [];
  st.resumeDaily = typeof d.resumeDaily === 'string' ? d.resumeDaily.slice(0, 10) : null;
  const ex = d.expedition;
  st.expedition = ex && typeof ex === 'object' && EXPEDITIONS[ex.dest] && Array.isArray(ex.ids)
    ? { dest: ex.dest, ids: ex.ids.filter(v => typeof v === 'number'), t: num(ex.t, 0), total: Math.max(1, num(ex.total, 1)) } : null;
  const lf = st.meta.life || {};
  st.meta.life = { kills: num(lf.kills, 0), bosses: num(lf.bosses, 0), expeditions: num(lf.expeditions, 0), cleanWave: !!lf.cleanWave };
  const ach = {}; for (const a of ACH) if (st.meta.ach && st.meta.ach[a.id]) ach[a.id] = true;
  st.meta.ach = ach;
  const tips = {}; for (const k in TIPS) if (st.meta.tips && st.meta.tips[k]) tips[k] = true;
  st.meta.tips = tips;
  const db = {}; for (const k in (st.meta.dailyBest || {})) if (/^\d{4}-\d\d-\d\d$/.test(k)) db[k] = num(st.meta.dailyBest[k], 0);
  st.meta.dailyBest = db;
  for (const k of RES) st.res[k] = Math.max(0, num(d.res && d.res[k], st.res[k]));
  for (const k in st.stats) st.stats[k] = num(d.stats && d.stats[k], 0);
  if (d.research && typeof d.research === 'object') for (const r of RS) if (d.research[r.id]) st.research[r.id] = true;
  if (d.proj && typeof d.proj === 'object') for (const p of PROJECTS) st.proj[p.id] = clamp(num(d.proj[p.id], 0) | 0, 0, 999);
  st.slots = d.slots.map(b => (b && (BD[b.t] || b.t === 'hq')) ? { t: b.t, l: clamp(num(b.l, 1) | 0, 1, b.t === 'hq' ? HQ_MAX : B_MAX) } : null);
  if (!st.slots[HQ_SLOT] || st.slots[HQ_SLOT].t !== 'hq') st.slots[HQ_SLOT] = { t: 'hq', l: 1 };
  st.survivors = (Array.isArray(d.survivors) ? d.survivors : []).slice(0, 200).map((s, i) => {
    const xp = {};
    if (s && s.xp && typeof s.xp === 'object') for (const r of ROLE_ORDER) xp[r] = Math.max(0, num(s.xp[r], 0));
    return {
      id: num(s && s.id, i + 1), name: String((s && s.name) || 'Survivor').slice(0, 20), role: ROLES[s && s.role] ? s.role : 'idle',
      energy: clamp(num(s && s.energy, 1), 0, 1), hp: clamp(num(s && s.hp, 100), 1, 100), trait: TRAITS[s && s.trait] ? s.trait : null, xp,
      hero: HEROES[s && s.hero] ? s.hero : null, away: !!(s && s.away),
    };
  });
  st.nextSid = Math.max(st.nextSid, ...st.survivors.map(s => s.id + 1), 1);
  if (d.hist && typeof d.hist === 'object') for (const k of RES) if (Array.isArray(d.hist[k])) st.hist[k] = d.hist[k].filter(v => typeof v === 'number' && isFinite(v)).slice(-180);
  if (!st.expedition) for (const s of st.survivors) s.away = false;
  st._walls = Array.isArray(d.walls) && d.walls.length === 4 ? d.walls.map(v => num(v, 0)) : null;
  return st;
}
function adopt(st) {
  const w = st._walls; delete st._walls;
  S = st;
  resetTransient();
  S.survivors.forEach(initSurvivor);
  for (let k = 0; k < 4; k++) S.walls[k] = w ? clamp(w[k], 0, sideMax(k)) : sideMax(k);
  if (S.phase === 'night') { S.phase = 'day'; S.dayLen = Math.max(15, S.dayLen); S.dayTimer = 15; }
  S.dayTimer = Math.min(S.dayTimer, S.dayLen);
  S.hqHp = clamp(S.hqHp, 1, hqMax());
}
function loadSave(key) {
  try { const raw = localStorage.getItem(key || SAVE_KEY); return raw ? hydrate(JSON.parse(raw)) : null; } catch (e) { return null; }
}
function encodeSave() { return 'HF2:' + btoa(unescape(encodeURIComponent(serialize()))); }
function decodeSave(code) {
  try {
    code = String(code).trim().replace(/\s+/g, '');
    if (code.startsWith('HF2:')) code = code.slice(4);
    return hydrate(JSON.parse(decodeURIComponent(escape(atob(code)))));
  } catch (e) { return null; }
}
function showExport() {
  const code = encodeSave();
  showModal('Export save code', `<p>Copy this code somewhere safe. Paste it into Import on any device or browser to continue.</p>
    <textarea id="expTxt" readonly>${esc(code)}</textarea>`,
    [{ label: 'Close', cls: '' }, { label: 'Copy code', cls: 'pri', fn: () => {
      const ta = $('#expTxt'); ta.select();
      const done = ok => toast(ok ? 'Save code copied' : 'Copy blocked: select the text and copy it manually', ok ? 'good' : 'warn');
      try { navigator.clipboard.writeText(code).then(() => done(true), () => done(false)); } catch (e) { done(false); }
      return false;
    } }]);
  setTimeout(() => { const ta = $('#expTxt'); if (ta) ta.select(); }, 30);
}
function showImport() {
  showModal('Import save code', `<p>Paste a save code. This replaces your current game.</p><textarea id="impTxt" placeholder="HF2:..."></textarea>`,
    [{ label: 'Cancel', cls: '' }, { label: 'Load save', cls: 'pri', fn: () => {
      const st = decodeSave($('#impTxt').value);
      if (!st) { toast('That code could not be read.', 'warn'); return false; }
      adopt(st); S.survivors.forEach(assign);
      save(); refreshPanel(true); uiTick();
      toast('Save imported', 'good'); log(`Save imported: Sector ${S.meta.sector}, wave ${S.wave}.`, 'good');
    } }]);
}

