// ---------------------------------------------------------------- survivors AI
const GATES = [
  { x: CX, y: WALL.y0, nx: 0, ny: -1 }, { x: WALL.x1, y: CY, nx: 1, ny: 0 },
  { x: CX, y: WALL.y1, nx: 0, ny: 1 }, { x: WALL.x0, y: CY, nx: -1, ny: 0 },
];
function sideOf(x, y) {
  const dx = (x - CX) / (WALL.x1 - WALL.x0), dy = (y - CY) / (WALL.y1 - WALL.y0);
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 3 : 1) : (dy < 0 ? 0 : 2);
}
function gateFor(x, y) {
  const g = GATES[sideOf(x, y)];
  return { in: { x: g.x - g.nx * 16, y: g.y - g.ny * 16 }, out: { x: g.x + g.nx * 16, y: g.y + g.ny * 16 } };
}
function pathTo(s, x, y) {
  const a = isInside(s.x, s.y), b = isInside(x, y);
  s.path = [];
  if (a && !b) { const g = gateFor(x, y); s.path.push(g.in, g.out); }
  else if (!a && b) { const g = gateFor(s.x, s.y); s.path.push(g.out, g.in); }
  s.path.push({ x, y });
}
function moveAlong(s, dt) {
  if (!s.path.length) return true;
  const p = s.path[0], dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy), sp = s.spd * dt;
  if (d <= sp) { s.x = p.x; s.y = p.y; s.path.shift(); return s.path.length === 0; }
  s.x += dx / d * sp; s.y += dy / d * sp;
  return false;
}
function nearHQ() { const a = rand(0, TAU), r = rand(36, 60); return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r }; }
function sidePoint(k, t, inset) {
  const { x0, y0, x1, y1 } = WALL;
  if (k === 0) return { x: x0 + t * (x1 - x0), y: y0 + inset };
  if (k === 1) return { x: x1 - inset, y: y0 + t * (y1 - y0) };
  if (k === 2) return { x: x0 + t * (x1 - x0), y: y1 - inset };
  return { x: x0 + inset, y: y0 + t * (y1 - y0) };
}
function perimPoint(t, inset) {
  t = ((t % 1) + 1) % 1;
  const k = Math.floor(t * 4), u = t * 4 - k;
  return sidePoint(k, k === 2 || k === 3 ? 1 - u : u, inset);
}
function guardPost(s) {
  const gs = S.survivors.filter(q => q.role === 'guard' && q.st !== 'toHeal' && q.st !== 'heal');
  const i = Math.max(0, gs.indexOf(s)), n = Math.max(1, gs.length);
  const dir = S.hordeDir;
  if (dir >= 0 && S.phase === 'night') {        // concentrate 60% of guards on the threatened side
    const focus = Math.max(1, Math.ceil(n * 0.6));
    if (i < focus) return sidePoint(dir, (i + 0.5) / focus * 0.8 + 0.1, 9);
    return perimPoint((i - focus + 0.5) / Math.max(1, n - focus) + 0.125, 9);
  }
  return perimPoint((i + 0.5) / n + 0.125, 9);
}
function refreshGuards() {
  for (const s of S.survivors) if (s.role === 'guard' && (s.st === 'guard' || s.st === 'toPost')) {
    const p = guardPost(s); s.st = 'toPost'; pathTo(s, p.x, p.y);
  }
}
function startScav(s) {
  let x, y, tries = 0;
  do {
    const a = rand(0, TAU), r = rand(210, 300);
    x = clamp(CX + Math.cos(a) * r * 1.35, 24, W - 24);
    y = clamp(CY + Math.sin(a) * r, 24, H - 24);
  } while (isInside(x - 20, y - 20) && isInside(x + 20, y + 20) && ++tries < 20);
  s.st = 'scavOut'; pathTo(s, x, y);
}
function goFarm(s) {
  const farms = [];
  S.slots.forEach((b, i) => { if (b && b.t === 'farm') farms.push(i); });
  let p;
  if (farms.length) { const c = slotC(pick(farms)); p = { x: c.x + rand(-15, 15), y: c.y + rand(-12, 16) }; }
  else p = { x: CX + rand(-24, 24), y: CY + rand(34, 42) };
  s.st = 'toFarm'; pathTo(s, p.x, p.y);
}
function chooseRepair(s) {
  let worst = -1, wr = 0.999;
  for (let k = 0; k < 4; k++) { const r = wallRatio(k); if (r < wr) { wr = r; worst = k; } }
  const hr = S.hqHp / hqMax();
  if (hr < 0.999 && (worst < 0 || hr < wr)) { s.st = 'toRepair'; s.rt = 'hq'; const p = nearHQ(); pathTo(s, p.x, p.y); }
  else if (worst >= 0) { s.st = 'toRepair'; s.rt = worst; const p = sidePoint(worst, rand(0.12, 0.88), 9); pathTo(s, p.x, p.y); }
  else { s.st = 'standby'; s.timer = 3; const p = nearHQ(); pathTo(s, p.x, p.y); }
}
function restSpot(s) {
  const sh = [];
  S.slots.forEach((b, i) => { if (b && b.t === 'shelter') sh.push(i); });
  if (!sh.length) return nearHQ();
  let best = sh[0], bd = 1e9;
  for (const i of sh) { const c = slotC(i), d = dist(c.x, c.y, s.x, s.y); if (d < bd) { bd = d; best = i; } }
  const c = slotC(best); return { x: c.x + rand(-12, 12), y: c.y + rand(-8, 14) };
}
function goRest(s) { const p = restSpot(s); s.st = 'toRest'; pathTo(s, p.x, p.y); }
function goHeal(s) { const p = restSpot(s); s.st = 'toHeal'; pathTo(s, p.x, p.y); if (s.role === 'guard') refreshGuards(); }
function assign(s) {
  s.path = []; s.timer = 0;
  if (s.away) { s.st = 'away'; s.x = -999; s.y = -999; return; }
  if (s.hp < 35) return goHeal(s);
  switch (s.role) {
    case 'scav':
      if (S.phase === 'night') { s.st = 'shelter'; const p = nearHQ(); pathTo(s, p.x, p.y); }
      else startScav(s);
      break;
    case 'farm': goFarm(s); break;
    case 'guard': { s.st = 'toPost'; const p = guardPost(s); pathTo(s, p.x, p.y); break; }
    case 'repair': chooseRepair(s); break;
    default: { s.st = 'idle'; s.timer = rand(1, 3); const p = nearHQ(); pathTo(s, p.x, p.y); }
  }
}
function addXp(s, r, amt) {
  const before = jobLv(s, r);
  s.xp[r] = (s.xp[r] || 0) + amt;
  const after = jobLv(s, r);
  if (after > before) { addText(s.x, s.y - 20, `${ROLES[r].name} Lv ${after}!`, '#f2c14e'); log(`${s.name} reached ${ROLES[r].name} level ${after}.`, 'good'); }
}
function hurtSurvivor(s, amt) {
  if (s.trait === 'coward' || s.dead || s.away) return;
  s.hp -= amt * (s.trait === 'tough' ? 0.5 : 1);
  s.hurtT = 0.15;
  if (amt >= 5) coachTip('hurt');
  if (s.hp <= 0) {
    const deathChance = has('triage') ? 0.25 : 0.5;
    if (S.survivors.length > 1 && !s.hero && Math.random() < deathChance) return killSurvivor(s);
    s.hp = 5;
  }
  if (s.hp < 35 && s.st !== 'toHeal' && s.st !== 'heal') { goHeal(s); log(`${s.name} was injured and is falling back to recover.`, 'warn'); }
}
function killSurvivor(s) {
  s.dead = true;
  S.survivors = S.survivors.filter(q => q !== s);
  S.stats.deaths++;
  for (let i = 0; i < 14; i++) { const a = rand(0, TAU), v = rand(15, 60); FX.push({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7, max: 0.7, col: '#b33', sz: 2.5 }); }
  toast(`${s.name} was killed.`, 'warn'); log(`${s.name} (${ROLES[s.role].name}) died defending the compound.`, 'warn');
  if (s.role === 'guard') refreshGuards();
}
function updSurvivor(s, dt) {
  const se = econ.starving ? 0.5 : 1;
  s.anim += dt; s.flash = Math.max(0, s.flash - dt); s.hurtT = Math.max(0, s.hurtT - dt);
  if (WORK_ST[s.st]) {
    s.energy -= dt / 90 * (has('medicine') ? 0.75 : 1) * (s.trait === 'tireless' ? 0.6 : 1);
    addXp(s, s.role, s.role === 'guard' && S.phase === 'day' ? dt * 0.3 : dt);
  } else if (s.st !== 'rest' && s.st !== 'toRest') s.energy = Math.min(1, s.energy + dt / 90);
  if (WORK_ST[s.st] && s.energy < (S.phase === 'night' && s.role === 'guard' ? 0.03 : 0.15)) goRest(s);
  s.spd = s.role === 'scav' ? 50 : 44;
  if (s.st === 'toHeal') s.spd = 28;
  const arrived = moveAlong(s, dt);
  switch (s.st) {
    case 'idle':
      if (arrived) { s.timer -= dt; if (s.timer <= 0) { s.timer = rand(2, 5); const p = nearHQ(); pathTo(s, p.x, p.y); } }
      break;
    case 'scavOut': if (arrived) { s.st = 'scavSearch'; s.timer = rand(3, 5); } break;
    case 'scavSearch':
      s.timer -= dt;
      if (s.timer <= 0) { s.st = 'scavBack'; pathTo(s, CX + rand(-16, 16), CY + rand(28, 36)); }
      break;
    case 'scavBack': if (arrived) { addText(s.x, s.y - 12, '+loot', '#f0954a'); startScav(s); } break;
    case 'shelter': break;
    case 'toFarm': if (arrived) { s.st = 'farm'; s.timer = rand(6, 10); } break;
    case 'farm': s.timer -= dt; if (s.timer <= 0) goFarm(s); break;
    case 'toPost': if (arrived) s.st = 'guard'; break;
    case 'guard': guardAct(s, dt, se); break;
    case 'toRepair': if (arrived) s.st = 'repair'; break;
    case 'repair': {
      const amt = 4 * se * workMult(s) * dt;
      if (s.rt === 'hq') { S.hqHp = Math.min(hqMax(), S.hqHp + amt); if (S.hqHp >= hqMax() - 0.01) chooseRepair(s); }
      else { const k = s.rt; S.walls[k] = Math.min(sideMax(k), S.walls[k] + amt); if (S.walls[k] >= sideMax(k) - 0.01) chooseRepair(s); }
      if (Math.random() < dt * 5) sparks(s.x + rand(-4, 4), s.y - 4, '#ffe066', 3);
      break;
    }
    case 'standby': s.timer -= dt; if (s.timer <= 0) chooseRepair(s); break;
    case 'toRest': if (arrived) s.st = 'rest'; break;
    case 'rest':
      s.energy += dt * restRate();
      if (s.energy >= 1) { s.energy = 1; assign(s); }
      break;
    case 'toHeal': if (arrived) s.st = 'heal'; break;
    case 'heal':
      s.hp += dt * (100 / 60) * (has('triage') ? 3 : 1) * (lv('shelter') ? 1.5 : 1);
      s.energy = Math.min(1, s.energy + dt * restRate());
      if (s.hp >= 100) { s.hp = 100; assign(s); if (s.role === 'guard') refreshGuards(); }
      break;
  }
}
function guardAct(s, dt, se) {
  s.cool -= dt;
  if (s.cool > 0) return;
  const t = nearestZombie(s.x, s.y, 140);
  if (!t) { s.cool = 0.2; return; }
  s.ang = Math.atan2(t.y - s.y, t.x - s.x);
  const dmg = 5 * dmgMult() * se * workMult(s, 'guard');
  if (S.res.ammo >= 1) {
    S.res.ammo -= 1; ammoUsed += 1;
    fire(s.x, s.y, t, dmg, '#a9d4ff', 0, false, s);
    s.cool = buffs.barrage > 0 ? 0.5 : 1; s.flash = 0.08; sfx('shot2');
  } else if (dist(s.x, s.y, t.x, t.y) < 38) {
    hitZ(t, dmg * 0.4); s.cool = buffs.barrage > 0 ? 0.5 : 1; s.flash = 0.08; addXp(s, 'guard', 1);
  } else s.cool = 0.25;
}

