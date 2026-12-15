// ---------------------------------------------------------------- UI
let tab = 'build', lastPanel = '', lastLog = '', tipRes = null, lastHL = null, histT = 0;
const chipEls = {};
function buildResbar() {
  const bar = $('#resbar');
  bar.innerHTML = RES.map(k => `<div class="chip" id="chip-${k}" data-res="${k}" style="--c:${RI[k].c}">
      <div class="top"><span class="ico">${RI[k].ico}</span><span class="nm">${RI[k].name}</span><span class="val">0</span></div>
      <div class="bot"><span class="cap">/ 0</span><span class="rate zero">+0/s</span></div></div>`).join('');
  for (const k of RES) {
    const el = $('#chip-' + k);
    chipEls[k] = { el, val: el.querySelector('.val'), cap: el.querySelector('.cap'), rate: el.querySelector('.rate') };
    el.addEventListener('mouseenter', () => { tipRes = k; renderTip(); });
    el.addEventListener('mouseleave', () => { tipRes = null; renderTip(); });
    el.addEventListener('click', () => { tipRes = tipRes === k ? null : k; renderTip(); });
  }
}
function displayRates() {
  const r = econ, c = caps();
  const ammoEff = S.res.ammo >= c.ammo - 0.01 ? 0 : (S.res.scrap <= 0.01 ? Math.min(r.ammoRate, r.scrapProd) : r.ammoRate);
  return {
    scrap: (S.res.scrap >= c.scrap - 0.01 ? 0 : r.scrapProd) - ammoEff, ammoEff,
    food: r.food, ammo: ammoEff - ammoUseEMA, power: r.power, intel: r.intel,
  };
}
function renderTip() {
  const tip = $('#tip');
  if (!tipRes) { tip.style.display = 'none'; return; }
  const k = tipRes, dr = displayRates(), c = caps();
  let lines = econ.br[k].filter(l => Math.abs(l[1]) > 0.004);
  if (k === 'scrap' && dr.ammoEff > 0.004) lines = lines.concat([['Ammo Workshop (converting)', -dr.ammoEff]]);
  if (k === 'ammo') { lines = [['Ammo Workshop', dr.ammoEff]]; if (ammoUseEMA > 0.004) lines.push(['Turrets and guards firing', -ammoUseEMA]); }
  const notes = [];
  if (k === 'power' && econ.pe < 0.99) notes.push(`Brownout: power users run at ${Math.round(econ.pe * 100)}%.`);
  if (k === 'food' && econ.starving) notes.push('Starving: scavenging and fighting at 50%.');
  if (S.res[k] >= c[k] * 0.999) notes.push('Storage full: production is being wasted. Build a Storage Depot or upgrade the HQ.');
  if (k === 'intel') notes.push('Cleared waves and Behemoth kills also give Intel.');
  const pm = prodMult();
  if (pm !== 1 && k !== 'ammo') notes.push(`Includes x${pm.toFixed(2)} from Beacons and sector conditions.`);
  tip.innerHTML = `<div class="tt" style="color:${RI[k].c}">${RI[k].name}: ${fmtR(dr[k])}</div>` +
    (lines.length ? lines.map(l => `<div class="tl"><span>${esc(l[0])}</span><b class="${l[1] >= 0 ? 'pos' : 'neg'}">${fmtR(l[1])}</b></div>`).join('') : '<div class="tl sub">No sources yet</div>') +
    notes.map(n => `<div class="tn">${esc(n)}</div>`).join('');
  const r = chipEls[k].el.getBoundingClientRect();
  tip.style.display = 'block';
  tip.style.left = Math.min(r.left, window.innerWidth - tip.offsetWidth - 8) + 'px';
  tip.style.top = (r.bottom + 6) + 'px';
}
function uiTick() {
  coachTick(0.2);
  const lg = $('#legend'); if (lg && S.wave > 3 && !lg.dataset.auto) { lg.dataset.auto = '1'; lg.classList.add('min'); }
  const c = caps(), dr = displayRates();
  for (const k of RES) {
    const e = chipEls[k], v = S.res[k];
    e.val.textContent = fmt(v);
    e.cap.textContent = '/ ' + fmt(c[k]) + (v >= c[k] * 0.999 ? ' FULL' : '');
    const rv = dr[k];
    e.rate.textContent = fmtR(rv);
    e.rate.className = 'rate ' + (rv > 0.005 ? 'pos' : rv < -0.005 ? 'neg' : 'zero');
    e.el.classList.toggle('full', v >= c[k] * 0.9);
  }
  chipEls.power.el.style.borderColor = econ.pe < 0.99 ? 'var(--danger)' : '';
  chipEls.food.el.style.borderColor = econ.starving ? 'var(--danger)' : '';
  if (tipRes) renderTip();
  // wave bar
  const ph = $('#phase'), wt = $('#wtext'), wp = $('#wprog'), be = $('#btnEarly'), ba = $('#btnAuto');
  const badge = (S.hard ? '<small>HARD MODE</small>' : '') + (S.wave % 5 === 0 ? '<small>BOSS NIGHT</small>' : '');
  const from = S.hordeDir >= 0 ? `from the <b style="color:#ff9c9c">${SIDE_NAME[S.hordeDir].toUpperCase()}</b>` : 'from <b>all sides</b>';
  if (S.phase === 'day') {
    const phH = '☀ DAY ' + S.wave + badge;
    if (ph.dataset.h !== phH) { ph.innerHTML = phH; ph.dataset.h = phH; }
    ph.className = 'day';
    const counts = waveCounts(S.wave);
    const desc = Object.keys(counts).map(t => `${counts[t]} ${ZT[t].name}${counts[t] > 1 ? 's' : ''}`).join(', ');
    wt.innerHTML = `Horde ${from} in <b>${fmtTime(S.dayTimer)}</b> <span style="opacity:.75">(${desc})</span>`;
    wp.style.width = (100 * (1 - S.dayTimer / S.dayLen)).toFixed(1) + '%';
    wp.style.background = 'var(--accent)';
    const bonus = Math.round(75 * clamp(S.dayTimer / S.dayLen, 0, 1));
    be.disabled = false; be.textContent = `Trigger Horde Early (+${bonus}%)`;
  } else {
    const phH = '☾ NIGHT ' + S.wave + badge;
    if (ph.dataset.h !== phH) { ph.innerHTML = phH; ph.dataset.h = phH; }
    ph.className = 'night';
    const left = Z.length + night.queue.length;
    const br = [0, 1, 2, 3].filter(k => S.walls[k] <= 0).map(k => SIDE_NAME[k].toUpperCase());
    wt.innerHTML = `<b>${left}</b> zombies remaining, ${from}${S.earlyBonus > 1.001 ? ` <span style="color:var(--accent)">(+${Math.round((S.earlyBonus - 1) * 100)}% reward)</span>` : ''}${br.length ? ` <b style="color:var(--danger)">${br.join(' + ')} WALL BREACHED</b>` : ''}`;
    wp.style.width = (100 * (1 - left / Math.max(1, night.total))).toFixed(1) + '%';
    wp.style.background = '#8fa8ff';
    be.disabled = true; be.textContent = 'Horde in progress';
  }
  ba.style.display = autoUnlocked() ? '' : 'none';
  ba.classList.toggle('on', S.autoHorde);
  const why = S.autoHorde && S.phase === 'day' ? autoReady() : '';
  ba.textContent = 'Auto: ' + (S.autoHorde ? (why ? 'Waiting' : 'On') : 'Off');
  ba.title = S.autoHorde ? (why ? `Auto-horde is waiting: ${why}.` : 'Auto-horde will start the next horde early once 5 seconds of day have passed.') : 'Automatically start the horde early when your defenses are ready (A)';
  const wx = $('#weather'), W0 = WEATHER[S.weather] || WEATHER.clear;
  const wxh = `${W0.icon} ${W0.name}`;
  if (wx.dataset.h !== wxh) { wx.textContent = wxh; wx.dataset.h = wxh; wx.title = `Weather: ${W0.name}. ${W0.desc}`; }
  $('#btnSpeed').textContent = S.speed + 'x';
  $('#btnSpeed').classList.toggle('on', S.speed > 1);
  abilityBar();
  const wr = minWallRatio(), hr = clamp(S.hqHp / hqMax(), 0, 1);
  $('#wallbar').style.width = (wr * 100).toFixed(1) + '%';
  $('#wallbar').style.background = wr > 0.5 ? '#9aa6b4' : wr > 0.2 ? '#f2c14e' : '#ff5d5d';
  $('#hqbar').style.width = (hr * 100).toFixed(1) + '%';
  $('#hqbar').style.background = hr > 0.5 ? '#5fc46a' : hr > 0.25 ? '#f2c14e' : '#ff5d5d';
  checkGoals();
  checkAch();
  refreshPanel(false);
  for (const el of document.querySelectorAll('#panel [data-act]')) el.disabled = !canDo(el.dataset.act, el.dataset.arg);
  for (const el of document.querySelectorAll('#panel .cost')) el.classList.toggle('lack', S.res[el.dataset.r] + 1e-6 < +el.dataset.a);
  const ro = $('#roster'); if (ro) { const rh = rosterHTML(); if (ro.dataset.h !== rh) { ro.innerHTML = rh; ro.dataset.h = rh; } }
  const sd = $('#survDetail'); if (sd) { const dh = survDetailHTML(); if (sd.dataset.h !== dh) { sd.innerHTML = dh; sd.dataset.h = dh; } for (const el of sd.querySelectorAll('[data-act]')) el.disabled = !canDo(el.dataset.act, el.dataset.arg); }
  const xb = $('#expBox'); if (xb) { const eh = expStatusHTML(); if (xb.dataset.h !== eh) { xb.innerHTML = eh; xb.dataset.h = eh; } }
  const stt = $('#statsbox'); if (stt) stt.innerHTML = statsHTML();
  const hc = $('#histcv'); if (hc && performance.now() - histT > 1000) { histT = performance.now(); drawHist(hc); }
  const rdot = document.querySelector('[data-tab="research"]');
  const rh = 'Research' + (RS.some(r => canDo('research', r.id)) ? '<span class="dot"></span>' : '');
  if (rdot.innerHTML !== rh) rdot.innerHTML = rh;
  const sdot = document.querySelector('[data-tab="sector"]');
  const sh = 'Sector' + (S.daily ? '<small class="dtag">DAILY</small>' : '') + (PERKS.some(p => canDo('perk', p.id)) || canDo('evac') ? '<span class="dot"></span>' : '');
  if (sdot.innerHTML !== sh) sdot.innerHTML = sh;
  const logH = logLines.map(l => `<div class="${l.cls}">${esc(l.msg)}</div>`).join('');
  if (logH !== lastLog) { $('#log').innerHTML = logH; lastLog = logH; }
  $('#btnSound').textContent = 'Sound: ' + (S.sound ? 'On' : 'Off');
  applyHighlight();
  ambience(); musicTick();
}
function abilityBar() {
  const box = $('#abilities');
  const ids = HERO_IDS.filter(id => heroOf(id));
  const h = ids.map(id => {
    const hd = HEROES[id], cd = Math.ceil(S.heroCd[id] || 0), s = heroOf(id);
    const lab = s.away ? 'away' : cd > 0 ? fmtTime(cd) : 'ready';
    return `<button class="btn abil${cd > 0 || s.away ? '' : ' ready'}" data-act="ability" data-arg="${id}" title="${esc(hd.name)}: ${esc(hd.ability)} (${hd.key.toUpperCase()}). ${esc(hd.desc)} Cooldown ${hd.cd}s.">${esc(hd.ability)}<small>${hd.key.toUpperCase()} · ${lab}</small></button>`;
  }).join('');
  if (box.dataset.h !== h) { box.innerHTML = h; box.dataset.h = h; }
  for (const el of box.querySelectorAll('[data-act]')) el.disabled = !canDo('ability', el.dataset.arg);
}
function survDetailHTML() {
  const s = S.survivors.find(q => q.id === selSurv);
  if (!s) return '<div class="sub">Click a survivor on the map or in the roster to see their details.</div>';
  const si = STATE_INFO[s.st] || ['', s.st], hd = s.hero ? HEROES[s.hero] : null;
  const lv = ROLE_ORDER.map(r => `<span>${ROLES[r].name}</span><span>Lv ${jobLv(s, r)}</span>`).join('');
  return `<div class="row"><div class="grow"><div class="nm2">${hd ? '★ ' : ''}${esc(s.name)}${s.trait ? `<span class="tr">${TRAITS[s.trait].name}</span>` : ''}</div>
    <div class="sub">${si[1]}, ${Math.round(clamp(s.hp, 0, 100))}% health, ${Math.round(clamp(s.energy, 0, 1) * 100)}% energy</div>
    ${s.trait ? `<div class="sub" style="color:#c9a96a">${TRAITS[s.trait].desc}</div>` : ''}
    ${hd ? `<div class="sub" style="color:var(--accent)">Hero ability: ${esc(hd.ability)} (${hd.key.toUpperCase()}). ${esc(hd.desc)}</div>` : ''}</div>
    <button class="btn sm" data-act="deselect" title="Esc">✕</button></div>
    <div class="kv" style="margin-top:6px">${lv}</div>
    <div class="btnrow" style="margin-top:6px;flex-wrap:wrap">${['idle'].concat(ROLE_ORDER).map(r => `<button class="btn sm${s.role === r ? ' on' : ''}" data-act="setRole" data-arg="${s.id}:${r}">${ROLES[r].name}</button>`).join('')}</div>`;
}
function expStatusHTML() {
  const ex = S.expedition;
  if (!ex) return `<div class="sub">${freeIdle().length ? `Up to 3 idle survivors (${Math.min(3, freeIdle().length)} available) will go. Expeditions leave by day and keep going at night.` : 'Set survivors to Idle to send them on an expedition.'}</div>`;
  const def = EXPEDITIONS[ex.dest], names = S.survivors.filter(s => ex.ids.includes(s.id)).map(s => esc(s.name)).join(', ');
  return `<div class="nm2">${def.name}</div><div class="sub">${names}: back in ${fmtTime(Math.max(0, ex.t))}</div>
    <div class="bar" style="margin-top:4px"><i style="width:${(100 * (1 - ex.t / ex.total)).toFixed(1)}%;background:var(--accent)"></i></div>`;
}
function applyHighlight() {
  if (lastHL && !lastHL.isConnected) lastHL = null;
  let target = null;
  if (S.tutorial && !$('#modal').classList.contains('on')) {
    const g = GOALS[S.goal];
    const selr = g && g.hl ? g.hl() : null;
    if (selr) target = document.querySelector(selr);
  }
  if (target === lastHL) return;
  if (lastHL) lastHL.classList.remove('hl');
  if (target) {
    target.classList.add('hl');
    if (target.closest('#panel')) { const pr = $('#panel').getBoundingClientRect(), tr = target.getBoundingClientRect(); if (tr.top < pr.top || tr.bottom > pr.bottom) target.scrollIntoView({ block: 'nearest' }); }
  }
  lastHL = target;
}
function checkGoals() {
  const g = GOALS[S.goal];
  const el = $('#goal');
  if (!g) { el.style.display = 'none'; return; }
  el.style.display = '';
  if (g.done()) {
    gain(g.reward);
    const rw = Object.keys(g.reward).map(k => `+${g.reward[k]} ${RI[k].name}`).join(', ');
    toast(`Goal complete: ${rw}`, 'good'); log(`Goal complete: ${g.text} (${rw})`, 'good'); sfx('win');
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    S.goal++;
    return checkGoals();
  }
  const rw = Object.keys(g.reward).map(k => `<span style="color:${RI[k].c}">+${g.reward[k]} ${RI[k].name}</span>`).join(', ');
  const h = `<b>GOAL ${S.goal + 1}/${GOALS.length}:</b> ${esc(g.text)} <span class="sub">(reward ${rw})</span>`;
  if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
}
function refreshPanel(force) {
  const h = panelHTML();
  if (force || h !== lastPanel) { $('#panel').innerHTML = h; lastPanel = h; }
}
function panelHTML() {
  if (tab === 'build') return buildHTML();
  if (tab === 'surv') return survHTML();
  if (tab === 'research') return researchHTML();
  return sectorHTML();
}
function buildHTML() {
  let h = '';
  if (sel >= 0 && S.slots[sel]) {
    const b = S.slots[sel], isHQ = b.t === 'hq';
    const name = isHQ ? 'Command Post (HQ)' : BD[b.t].name;
    const ml = maxLevel(b.t), top = isHQ ? HQ_MAX : B_MAX;
    const cur = isHQ ? hqInfo(b.l) : BD[b.t].info(b.l);
    const nxt = b.l < top ? (isHQ ? hqInfo(b.l + 1) : BD[b.t].info(b.l + 1)) : null;
    const pw = !isHQ && BD[b.t].pw ? `<div class="sub">Uses ${f1(BD[b.t].pw * b.l)} Power/s</div>` : '';
    const sides = b.t === 'barr' ? `<div class="sub" style="color:var(--accent)">Protects the ${SLOT_SIDES[sel].map(k => SIDE_NAME[k]).join(' and ')} wall${SLOT_SIDES[sel].length > 1 ? ' (75% each)' : ''}.</div>` : '';
    h += `<div class="card sel"><div class="row"><div class="grow"><div class="nm2">${name}<span class="lvl">LV ${roman(b.l)}</span></div>
      <div class="sub">${cur}</div>${pw}${sides}</div><button class="btn sm" data-act="deselect" title="Esc">✕</button></div>`;
    if (nxt) {
      h += `<div class="sub" style="margin-top:6px">Next: <span style="color:var(--text)">${nxt}</span></div>`;
      if (b.l >= ml) h += `<div class="sub" style="color:var(--accent)">Requires Command Post level ${roman(b.l)} to upgrade further.</div>`;
      const cc = buildCost(b.t, b.l), cp = caps(), over = Object.keys(cc).filter(k => cc[k] > cp[k]);
      if (over.length) h += `<div class="sub" style="color:var(--danger)">Costs more ${over.map(k => RI[k].name).join(' and ')} than you can store. Build or upgrade Storage Depots.</div>`;
      h += `<div class="row" style="margin-top:6px"><div class="grow costs">${costStr(buildCost(b.t, b.l))}</div>
        <div class="btnrow"><button class="btn pri sm" data-act="upgrade" data-arg="${sel}" title="U">Upgrade to ${roman(b.l + 1)}</button>
        <button class="btn sm" data-act="upgradeN" data-arg="${sel}:5" title="Upgrade up to 5 levels while affordable">x5</button>
        <button class="btn sm" data-act="upgradeN" data-arg="${sel}:99" title="Shift+U: upgrade as far as you can afford">Max</button></div></div>`;
    } else h += `<div class="sub" style="margin-top:6px;color:var(--accent)">Maximum level reached.</div>`;
    if (!isHQ) h += `<div class="row" style="margin-top:6px"><div class="grow sub">Refund: ${Object.entries(refundOf(b)).map(([k, v]) => `${fmt(v)} ${RI[k].name}`).join(', ')}</div><button class="btn red sm" data-act="sell" data-arg="${sel}">Demolish</button></div>`;
    h += `</div>`;
  } else if (sel >= 0) {
    const sides = SLOT_SIDES[sel].map(k => SIDE_NAME[k]).join(' and ');
    h += `<div class="card sel"><div class="row"><div class="grow"><div class="nm2">Empty slot selected</div><div class="sub">Pick a structure below to build it here. A Barricade here would protect the ${sides} wall.</div></div><button class="btn sm" data-act="deselect">✕</button></div></div>`;
  } else {
    h += `<div class="sub" style="margin-bottom:8px">Click a slot on the map to choose where to build, or click a structure to see its upgrades. With no slot selected, Build uses the next free slot. Keys 1-9, 0, -, =, T build.</div>`;
  }
  h += `<h3>Structures</h3>`;
  BUILD_ORDER.forEach((t, idx) => {
    const d = BD[t], n = S.slots.filter(b => b && b.t === t).length, locked = hqL() < d.hq;
    h += `<div class="card${locked ? ' locked' : ''}"><div class="row"><div class="sw" style="background:${d.col}">${d.abbr}</div>
      <div class="grow"><div class="nm2">${d.name}${n ? ` <span class="sub">x${n}</span>` : ''} <kbd>${BUILD_KEYS[idx].toUpperCase()}</kbd></div><div class="sub">${d.info(1)}${d.pw ? `, uses ${d.pw} Power/s` : ''}</div>
      ${locked ? `<div class="sub" style="color:var(--accent)">Requires Command Post level ${roman(d.hq)}</div>` : `<div class="costs">${costStr(buildCost(t, 0))}</div>`}</div>
      <button class="btn sm" data-act="build" data-arg="${t}">Build</button></div></div>`;
  });
  return h;
}
function hqInfo(l) {
  return `+${l} Scrap/s, +${f1(0.5 * l)} Power/s, gun ${f1(6 * Math.pow(1.45, l - 1) * dmgMult())} dmg, ${300 * l} HP, buildings up to LV ${roman(Math.min(B_MAX, l + 1))}`;
}
function survHTML() {
  const cap = popCap(), n = S.survivors.length;
  let h = `<div class="card"><div class="row"><div class="grow"><div class="nm2">Population ${n} / ${cap}</div>
    <div class="sub">${n >= cap ? 'Build a Shelter or upgrade the HQ for more room.' : 'Recruit survivors with Food. Most arrive with a trait.'}</div>
    <div class="costs">${costStr(recruitCost())}</div></div><button class="btn pri sm" data-act="recruit">Recruit</button></div></div>`;
  h += `<h3>Job assignments</h3><div class="card">`;
  h += `<div class="roleRow"><span class="pip" style="background:${ROLES.idle.c}"></span><div class="grow"><div class="nm2">Idle</div><div class="sub">${ROLES.idle.desc}</div></div><div class="cnt">${freeIdle().length}</div></div>`;
  if (S.expedition) h += `<div class="roleRow"><span class="pip" style="background:#c9a96a"></span><div class="grow"><div class="nm2">On expedition</div><div class="sub">Away from the compound.</div></div><div class="cnt">${S.survivors.filter(s => s.away).length}</div></div>`;
  for (const r of ROLE_ORDER) {
    h += `<div class="roleRow"><span class="pip" style="background:${ROLES[r].c}"></span><div class="grow"><div class="nm2">${ROLES[r].name}</div><div class="sub">${ROLES[r].desc}</div></div>
      <button class="btn sm" data-act="roleSub" data-arg="${r}">−</button><div class="cnt">${roleCount(r)}</div><button class="btn sm" data-act="roleAdd" data-arg="${r}">+</button></div>`;
  }
  h += `</div><h3>Selected survivor</h3><div class="card" id="survDetail"></div>`;
  h += `<h3>Expeditions</h3><div class="card" id="expBox"></div>`;
  for (const id in EXPEDITIONS) {
    const d = EXPEDITIONS[id], lt = d.loot(S.wave);
    h += `<div class="card"><div class="row"><div class="grow"><div class="nm2">${d.name} <span class="sub">${fmtTime(d.time)}, ${Math.round(d.risk * 100)}% risk</span></div>
      <div class="sub">${d.desc} Solo haul: ${Object.keys(lt).map(k => `${fmt(lt[k] * prodMult())} ${RI[k].name}`).join(', ')} (x1.7 for 2, x2.3 for 3).</div></div>
      <button class="btn sm" data-act="expedition" data-arg="${id}">Send</button></div></div>`;
  }
  h += `<h3>Roster</h3><div class="card roster" id="roster"></div>
    <div class="sub">Survivors gain job levels (+8% output each, up to 10) by working. They tire and rest below 15% energy. Zombies at the wall or inside it can injure guards and repairers. Badly hurt survivors may die.</div>
    <h3 style="margin-top:10px">Traits</h3><div class="card sub">${TRAIT_IDS.map(t => `<b style="color:#c9a96a">${TRAITS[t].name}</b>: ${TRAITS[t].desc}`).join('<br>')}</div>`;
  return h;
}
function rosterHTML() {
  return S.survivors.map(s => {
    const si = STATE_INFO[s.st] || ['', s.st];
    const e = clamp(s.energy, 0, 1), hp = clamp(s.hp, 0, 100) / 100;
    const jl = s.role === 'idle' ? '' : ` Lv ${jobLv(s, s.role)}`;
    return `<div class="r${s.id === selSurv ? ' on' : ''}" data-surv="${s.id}"><span><span class="pip" style="background:${s.away ? '#c9a96a' : ROLES[s.role].c}"></span>${s.hero ? '★ ' : ''}${esc(s.name)}${s.trait ? `<span class="tr">${TRAITS[s.trait].name}</span>` : ''}</span>
      <span class="sub">${s.away ? 'Expedition' : ROLES[s.role].name + jl}</span><span class="st">${si[1]}</span>
      <div title="Energy ${Math.round(e * 100)}%, Health ${Math.round(hp * 100)}%"><div class="ebar"><i style="width:${(e * 100).toFixed(0)}%;background:${e > 0.35 ? '#7fd4ff' : '#ff9b5d'}"></i></div>
      <div class="ebar"><i style="width:${(hp * 100).toFixed(0)}%;background:${hp > 0.5 ? '#5fc46a' : '#ff5d5d'}"></i></div></div></div>`;
  }).join('');
}
function researchHTML() {
  let h = `<div class="sub" style="margin-bottom:8px">Intel comes from Radio Towers, cleared waves and Behemoth kills. Research lasts until you evacuate.</div>`;
  for (const tier of [1, 2, 3, 4]) {
    h += `<div class="tier"><h3>Tier ${roman(tier)}</h3>`;
    for (const r of RS.filter(q => q.tier === tier)) {
      const done = has(r.id), unlocked = r.req.every(has);
      const req = r.req.length ? `Requires ${r.req.map(q => RSMAP[q].name).join(' + ')}` : '';
      h += `<div class="card"><div class="rnode ${done ? 'done' : unlocked ? '' : 'locked'}"><div class="grow"><div class="nm2">${r.name}</div><div class="sub">${r.desc}</div>
        ${!done && req ? `<div class="sub" style="color:${unlocked ? 'var(--ok)' : 'var(--danger)'}">${req}</div>` : ''}</div>
        ${done ? '<span class="tag done">DONE</span>' : `<div style="text-align:right">${costStr({ intel: r.cost })}<br><button class="btn sm" style="margin-top:4px" data-act="research" data-arg="${r.id}">Research</button></div>`}</div></div>`;
    }
    h += `</div>`;
  }
  h += `<div class="tier"><h3>Field Projects <span class="sub">repeatable</span></h3>`;
  if (!projUnlocked()) h += `<div class="sub">Unlocks after any Tier IV research. Turns spare Intel into permanent bonuses for this sector.</div>`;
  else for (const p of PROJECTS) {
    const l = proj(p.id);
    h += `<div class="card"><div class="rnode"><div class="grow"><div class="nm2">${p.name} <span class="sub">level ${l}</span></div><div class="sub">${l ? p.desc(l) : 'Not started'}<br>Next: <span style="color:var(--text)">${p.desc(l + 1)}</span></div></div>
      <div style="text-align:right">${costStr({ intel: projectCost(l) })}<br><button class="btn sm" style="margin-top:4px" data-act="project" data-arg="${p.id}">Fund</button></div></div></div>`;
  }
  h += `</div>`;
  return h;
}
function projUnlocked() { return RS.some(r => r.tier === 4 && has(r.id)); }
function sectorHTML() {
  const b = beaconsFor(), cleared = S.wave - 1, md = MODS[S.mod];
  let h = `<div class="card"><div class="nm2">Sector ${S.meta.sector}${S.hard ? '<span class="badge">HARD</span>' : ''}</div>
    <div class="sub" style="margin-top:2px"><b style="color:var(--accent)">${md.name}:</b> ${md.desc}</div>
    <div class="kv" style="margin-top:6px"><span>Unspent Beacons</span><span style="color:var(--accent)">${S.meta.beacons}</span>
    <span>Beacons earned (all time)</span><span>${S.meta.earned || 0}</span>
    <span>Horde toughness</span><span>+${Math.round((waveHpMult(1) - 1) * 100)}%</span><span>Evacuations</span><span>${S.meta.evacs}</span></div></div>`;
  const td = todayStr();
  h += `<h3>Daily challenge</h3><div class="card">`;
  if (S.daily) h += `<div class="nm2">Daily run ${S.daily}</div><div class="sub">${S.dailyMods.map(m => `<b style="color:var(--accent)">${DAILY_MODS[m].name}:</b> ${DAILY_MODS[m].desc}`).join('<br>')}</div>
    <div class="sub" style="margin-top:4px">One life: an overrun ends the run. Beacon upgrades are off and nothing here affects your main compound except the best-wave record.</div>
    <div class="row" style="margin-top:6px"><div class="grow">Wave ${S.wave}</div><button class="btn sm" data-act="dailyExit">Return to main compound</button></div>`;
  else {
    const past = Object.keys(S.meta.dailyBest || {}).sort().reverse().slice(0, 5);
    h += `<div class="sub">Today: ${dailyModsFor(td).map(m => DAILY_MODS[m].name).join(', ')}, ${MODS[dailyCondFor(td)].name}. Same modifiers for everyone, one life.</div>
    <div class="row" style="margin-top:6px"><div class="grow">Best today: <b style="color:var(--accent)">wave ${S.meta.dailyBest[td] || 0}</b></div><button class="btn pri sm" data-act="daily">Play daily</button></div>
    ${past.length ? `<div class="kv" style="margin-top:6px">${past.map(d => `<span>${d}</span><span>wave ${S.meta.dailyBest[d]}</span>`).join('')}</div>` : ''}`;
  }
  h += `</div>`;
  h += `<h3>Achievements <span class="sub">${achCount()}/${ACH.length}, +${2 * achCount()}% production</span></h3><div class="card ach">${ACH.map(a => `<div class="${S.meta.ach[a.id] ? 'got' : ''}" title="${esc(a.desc)}"><b>${S.meta.ach[a.id] ? '✓' : '○'} ${a.name}</b><span class="sub">${a.desc}</span></div>`).join('')}</div>`;
  h += `<h3>Beacon upgrades</h3><div class="sub" style="margin-bottom:6px">Permanent across all sectors. Earn Beacons by evacuating.</div>`;
  for (const p of PERKS) {
    const l = perk(p.id), maxed = l >= p.max;
    h += `<div class="card"><div class="row"><div class="grow"><div class="nm2">${p.name} <span class="sub">${l}/${p.max}</span></div>
      <div class="sub">${l ? p.desc(l) : 'Not purchased'}${maxed ? '' : `<br>Next: <span style="color:var(--text)">${p.desc(l + 1)}</span>`}</div></div>
      ${maxed ? '<span class="tag done">MAX</span>' : `<button class="btn sm" data-act="perk" data-arg="${p.id}">✦ ${p.cost(l)}</button>`}</div></div>`;
  }
  h += `<h3>Evacuate to New Sector</h3><div class="card"><div class="sub">Relocate to a fresh sector with a random condition. You lose buildings, resources, research and survivors, but earn <b>Beacons</b> to spend above. Unlocks after clearing wave 10. You can pick Hard mode for the next sector when you evacuate.</div>
    <div class="row" style="margin-top:8px"><div class="grow">${cleared >= 10 ? `Evacuating now earns <b style="color:var(--accent)">${b} Beacon${b === 1 ? '' : 's'}</b>` : `<span class="sub">Waves cleared: ${cleared} / 10</span>`}</div>
    <button class="btn pri sm" data-act="evac">Evacuate</button></div></div>`;
  h += `<h3>Resources over time</h3><div class="card"><canvas id="histcv" width="680" height="300"></canvas><div class="sub">Last ${fmtTime(Math.max(1, S.hist.scrap.length) * 10)} of play, sampled every 10 seconds.</div></div>`;
  h += `<h3>Statistics</h3><div class="card" id="statsbox"></div>`;
  h += `<h3>Settings</h3><div class="card"><div class="row" style="flex-wrap:wrap;gap:6px">
    <button class="btn sm" data-act="savenow">Save now</button>
    <button class="btn sm" data-act="export">Export save</button>
    <button class="btn sm" data-act="import">Import save</button>
    <button class="btn sm" data-act="tutorial">Tutorial hints: ${S.tutorial ? 'On' : 'Off'}</button>
    <button class="btn sm" data-act="motion" title="Turns off screen shake and dims lightning and flashes">Reduce motion: ${PREFS.reduceMotion ? 'On' : 'Off'}</button>
    <button class="btn sm" data-act="music" title="Procedural background music (plays when sound is on)">Music: ${PREFS.music ? 'On' : 'Off'}</button>
    <button class="btn sm" data-act="volume" title="Sound effects volume (turn sound on with M or the header button)">Volume: ${Math.round(PREFS.vol * 100)}%</button>
    <button class="btn red sm" data-act="reset">Reset Save</button></div>
    <div class="sub" style="margin-top:6px">The game auto-saves every 5 seconds in this browser. Use Export to keep a save code you can load anywhere. Offline progress runs for up to ${8 + 2 * perk('watch')} hours at ${Math.round(offlineEff() * 100)}% efficiency, and waves pause while you're away.</div>
    <div class="sub" style="margin-top:6px">HOLDFAST v${GAME_VERSION}. Your save stays in this browser: no account, no ads, no tracking.</div></div>`;
  return h;
}
function drawHist(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, rowH = h / RES.length;
  g.clearRect(0, 0, w, h);
  g.font = '600 20px system-ui'; g.textBaseline = 'middle';
  RES.forEach((k, i) => {
    const a = S.hist[k], y0 = i * rowH, top = y0 + 8, bot = y0 + rowH - 8;
    g.fillStyle = '#9aa3ad'; g.textAlign = 'left'; g.fillText(RI[k].name, 0, y0 + rowH / 2);
    g.fillStyle = RI[k].c; g.textAlign = 'right'; g.fillText(fmt(S.res[k]), w, y0 + rowH / 2);
    g.strokeStyle = '#262c35'; g.lineWidth = 1; g.beginPath(); g.moveTo(110, bot); g.lineTo(w - 90, bot); g.stroke();
    if (a.length < 2) return;
    const mx = Math.max(1, ...a), x0 = 110, x1 = w - 90;
    g.strokeStyle = RI[k].c; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath();
    a.forEach((v, j) => { const x = x0 + (x1 - x0) * j / (a.length - 1), y = bot - (bot - top) * v / mx; if (j) g.lineTo(x, y); else g.moveTo(x, y); });
    g.stroke();
  });
}
function statsHTML() {
  return `<div class="kv"><span>Current wave</span><span>${S.wave}</span><span>Waves cleared</span><span>${S.stats.wavesCleared}</span>
    <span>Best wave (all sectors)</span><span>${S.meta.bestWave}</span><span>Zombies destroyed</span><span>${fmt(S.stats.kills)}</span>
    <span>Behemoths destroyed</span><span>${S.stats.bosses}</span><span>Early hordes triggered</span><span>${S.stats.early}</span>
    <span>Overruns</span><span>${S.stats.overruns}</span><span>Survivors lost</span><span>${S.stats.deaths}</span>
    <span>Time played (this sector)</span><span>${fmtTime(S.stats.playTime)}</span>
    <span>Zombies destroyed (lifetime)</span><span>${fmt(life().kills)}</span><span>Expeditions completed</span><span>${life().expeditions}</span></div>`;
}
function log(msg, cls) { logLines.unshift({ msg, cls: cls || 'info' }); if (logLines.length > 8) logLines.length = 8; }
function toast(msg, cls) {
  const el = document.createElement('div');
  el.className = 'toast ' + (cls || ''); el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3200);
  const all = $('#toasts').children; if (all.length > 4) all[0].remove();
}
let modalBtns = [], modalGen = 0;
function showModal(title, body, btns) {
  modalGen++;
  $('#mtitle').textContent = title; $('#mbody').innerHTML = body;
  modalBtns = btns;
  $('#mbtns').innerHTML = btns.map((b, i) => `<button class="btn ${b.cls || ''}" data-mi="${i}">${esc(b.label)}</button>`).join('');
  $('#modal').classList.add('on');
  if (lastHL) { lastHL.classList.remove('hl'); lastHL = null; }
}
function closeModal() { if (tabLocked) return; $('#modal').classList.remove('on'); }
function showKeys() {
  const rows = [['Q W E R', 'Build, Survivors, Research, Sector tabs'], ['1-9, 0, -, =, T', 'Build a structure (into the selected or next free slot)'],
    ['Arrow keys', 'Move the slot selection'], ['U', 'Upgrade the selected building'], ['Shift + U', 'Upgrade the selected building as far as you can afford'],
    ['Space', 'Trigger the horde early'], ['Z X C', 'Hero abilities (Barrage, Field Surgery, Flashbang)'], ['.', 'Change game speed (1x, 2x, 4x)'], ['Click a survivor', 'Show their details and change their job'], ['A', 'Toggle auto-horde'], ['M', 'Toggle sound'], ['Esc', 'Close a dialog or clear the selection'], ['?', 'Show this list']];
  showModal('Keyboard shortcuts', `<div class="keys">${rows.map(r => `<span><kbd>${r[0]}</kbd></span><span>${r[1]}</span>`).join('')}</div>`, [{ label: 'Close', cls: 'pri' }]);
}

