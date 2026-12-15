// ---------------------------------------------------------------- zombies & combat
function waveList(n) {
  const k = S.meta.sector, L = [], cm = (S.hard ? 1.4 : 1) * (dmod('swarm') ? 1.5 : 1);
  const sh = Math.floor((3 + 1.5 * n + (k - 1)) * cm);
  for (let i = 0; i < sh; i++) L.push('shambler');
  if (n >= 3) for (let i = 0; i < Math.floor((n - 1) / 2 * cm); i++) L.push('runner');
  if (n >= 7) for (let i = 0; i < Math.floor((n - 5) / 3 * cm); i++) L.push('bloater');
  if (n >= 4) for (let i = 0; i < Math.floor((n - 2) / 3 * cm); i++) L.push('crawler');
  if (n >= 6) for (let i = 0; i < Math.floor((n - 4) / 3 * cm); i++) L.push('spitter');
  if (n >= 8) for (let i = 0; i < Math.floor((n - 6) / 4 * cm); i++) L.push('screamer');
  shuffle(L);
  let br = 0;
  if (n >= 9) br += Math.floor((n - 5) / 4);
  if (S.mod === 'iron' && n >= 3) br += Math.floor((n - 1) / 3);
  if (n % 5 === 0) br += Math.floor(n / 10);
  if (dmod('brutes')) br = br * 2 + (n >= 3 ? 1 : 0);
  for (let i = 0; i < Math.round(br * cm); i++) L.push('brute');
  if (n % 5 === 0) for (let i = 0; i < 1 + Math.floor(n / 20); i++) L.push('behemoth');   // boss night
  return L;
}
function waveCounts(n) { const c = {}; for (const t of waveList(n)) c[t] = (c[t] || 0) + 1; return c; }
function rollHordeDir() { S.hordeDir = S.wave < 3 ? -1 : (Math.random() < 0.75 ? Math.floor(Math.random() * 4) : -1); }
function spawnZombie(type) {
  const d = ZT[type], m = waveHpMult();
  let a = Math.random() * TAU;
  if (S.hordeDir >= 0 && (d.boss || Math.random() < 0.75)) a = SIDE_ANG[S.hordeDir] + rand(-0.6, 0.6);
  const ca = Math.abs(Math.cos(a)) || 1e-6, sa = Math.abs(Math.sin(a)) || 1e-6;
  const k = Math.min((W / 2 + 18) / ca, (H / 2 + 18) / sa);
  Z.push({
    type, x: CX + Math.cos(a) * k, y: CY + Math.sin(a) * k, hp: d.hp * m, max: d.hp * m,
    spd: d.spd * rand(0.9, 1.12) * (S.mod === 'blood' ? 1.2 : 1), r: d.r, st: 'walk', inside: false, side: -1,
    tx: CX + rand(-110, 110), ty: CY + rand(-110, 110), wob: rand(0, 6), hit: 0, atk: 0, dead: false,
  });
  if (d.boss) { toast(`A ${d.name} approaches from the ${SIDE_NAME[sideOf(Z[Z.length - 1].x, Z[Z.length - 1].y)]}!`, 'warn'); sfx('horn'); }
}
function touchingWall(z) {
  return z.x > WALL.x0 - z.r - 3 && z.x < WALL.x1 + z.r + 3 && z.y > WALL.y0 - z.r - 3 && z.y < WALL.y1 + z.r + 3;
}
function hurtNear(x, y, r, amt) {
  for (const s of S.survivors.slice()) if (!s.dead && dist(s.x, s.y, x, y) < r) hurtSurvivor(s, amt);
}
function updZombie(z, dt) {
  const d = ZT[z.type], sc = zDmgScale();
  z.wob += dt * (z.type === 'runner' ? 12 : 4);
  if (z.hit > 0) z.hit -= dt;
  if (z.stun > 0) { z.stun -= dt; return; }
  const spd = z.spd * (z.buff ? 1.4 : 1) * (S.weather === 'rain' ? 0.9 : 1);
  if (z.st === 'walk') {
    const tx = z.inside ? CX : z.tx, ty = z.inside ? CY : z.ty;
    const dx = tx - z.x, dy = ty - z.y, dd = Math.hypot(dx, dy);
    if (z.inside && dd < 30 + z.r) { if (d.burst) return explode(z, 'hq'); z.st = 'hq'; return; }
    if (d.ranged && !z.inside && distToWall(z.x, z.y) < 70) {
      z.side = sideOf(z.x, z.y);
      if (S.walls[z.side] > 0) { z.st = 'spit'; z.atk = rand(0, 1); return; }
    }
    if (!z.inside && touchingWall(z)) {
      z.side = sideOf(z.x, z.y);
      if (S.walls[z.side] > 0) { if (d.burst) return explode(z, z.side); z.st = 'wall'; return; }
      z.inside = true;
    }
    if (z.inside && d.dps) hurtNear(z.x, z.y, 16, d.dps * sc * 0.4 * dt);
    if (dd > 1) { z.x += dx / dd * spd * dt; z.y += dy / dd * spd * dt; }
  } else if (z.st === 'spit') {
    if (S.walls[z.side] <= 0) { z.st = 'walk'; return; }
    z.atk += dt * (z.buff ? 1.3 : 1);
    if (z.atk >= 1.6) { z.atk = 0; const p = nearestWallPoint(z.x, z.y); EP.push({ x: z.x, y: z.y, tx: p.x, ty: p.y, side: z.side, dmg: d.spit * sc, done: false }); }
  } else if (z.st === 'wall') {
    const k = z.side;
    if (S.walls[k] <= 0) { z.st = 'walk'; z.inside = true; return; }
    const dps = Math.max(d.dps * 0.25, d.dps - 0.5 * sideArmor(k)) * sc * (z.buff ? 1.25 : 1);
    S.walls[k] = Math.max(0, S.walls[k] - dps * dt);
    hurtNear(z.x, z.y, 24, d.dps * sc * 0.12 * dt);
    z.atk += dt;
    if (z.atk > 0.7) { z.atk = 0; dust(z.x, z.y); juiceWallHit(z); if (d.dps > 10) shake = Math.max(shake, d.boss ? 4 : 2.5); sfx('thud'); }
    if (S.walls[k] <= 0 && !breachAnnounced[k]) {
      breachAnnounced[k] = true;
      toast(`The ${SIDE_NAME[k]} wall is BREACHED!`, 'warn'); log(`${SIDE_NAME[k][0].toUpperCase() + SIDE_NAME[k].slice(1)} wall breached!`, 'warn'); sfx('alarm');
    }
  } else if (z.st === 'hq') {
    S.hqHp -= d.dps * sc * dt;
    hurtNear(z.x, z.y, 30, d.dps * sc * 0.3 * dt);
    breachFlash = 1;
    z.atk += dt;
    if (z.atk > 0.6) { z.atk = 0; dust(z.x, z.y); }
    if (S.hqHp <= 0) overrun();
  }
}
function explode(z, target) {
  const dmg = ZT[z.type].burst * Math.sqrt(waveHpMult());
  if (target === 'hq') { S.hqHp -= dmg; breachFlash = 1; }
  else S.walls[target] = Math.max(0, S.walls[target] - dmg);
  hurtNear(z.x, z.y, 45, 45);
  z.dead = true;
  for (let i = 0; i < 26; i++) {
    const a = rand(0, TAU), v = rand(30, 140);
    FX.push({ x: z.x, y: z.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.4, 0.9), max: 0.9, col: i % 3 ? '#b07ad8' : '#e0c3ff', sz: rand(2, 4.5) });
  }
  addText(z.x, z.y - 14, '-' + Math.round(dmg), '#ff8080');
  ring(z.x, z.y, 6, 55, 0.45, '#d9a8ff');
  shake = Math.max(shake, 6); sfx('boom');
  if (target === 'hq' && S.hqHp <= 0) overrun();
}
function nearestZombie(x, y, r) {
  let best = null, bd = r;
  for (const z of Z) { if (z.dead) continue; const d = dist(x, y, z.x, z.y) - z.r; if (d < bd) { bd = d; best = z; } }
  return best;
}
function toughestZombie(x, y, r) {
  let best = null;
  for (const z of Z) { if (z.dead || dist(x, y, z.x, z.y) - z.r > r) continue; if (!best || z.hp > best.hp) best = z; }
  return best;
}
function fire(x, y, t, dmg, col, splash, pierce, owner) {
  P.push({ x, y, px: x, py: y, t, tx: t.x, ty: t.y, dmg, col, splash, pierce, owner, spd: pierce ? 1400 : 560, done: false });
  FX.push({ x, y, vx: 0, vy: 0, life: 0.06, max: 0.06, col: '#fff3c4', sz: 4 });
  if (!pierce) casing(x, y, Math.atan2(t.y - y, t.x - x));
}
function firePellet(x, y, ang, dmg, range) {
  P.push({ pellet: true, x, y, px: x, py: y, vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520, left: range, dmg, col: '#ffc37a', done: false });
}
function updProjectile(p, dt) {
  p.px = p.x; p.py = p.y;
  if (p.pellet) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.left -= 520 * dt;
    for (const z of Z) if (!z.dead && dist(z.x, z.y, p.x, p.y) < z.r + 3) { hitZ(z, p.dmg); p.done = true; return; }
    if (p.left <= 0) p.done = true;
    return;
  }
  if (p.t && !p.t.dead) { p.tx = p.t.x; p.ty = p.t.y; }
  const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), sp = p.spd * dt;
  if (d <= sp + 2) {
    p.done = true;
    if (p.t && !p.t.dead) {
      const dg = ZT[p.t.type].dodge;
      if (dg && !p.pierce && Math.random() < dg) { addText(p.t.x, p.t.y - 10, 'miss', '#9aa3ad'); return; }
      const killed = hitZ(p.t, p.dmg, p.pierce ? { pierce: true } : null);
      if (p.owner && !p.owner.dead) addXp(p.owner, 'guard', killed ? 4 : 1);
    }
    if (p.splash) {
      for (const z of Z) if (z !== p.t && !z.dead && dist(z.x, z.y, p.tx, p.ty) < p.splash) hitZ(z, p.dmg * 0.4);
      ring(p.tx, p.ty, 4, p.splash, 0.3, '#ffb35a');
      for (let i = 0; i < 6; i++) { const a = rand(0, TAU), v = rand(20, 70); FX.push({ x: p.tx, y: p.ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4, max: 0.4, col: i % 2 ? '#ff9d3c' : '#ffd36b', sz: 2.5 }); }
    }
    return;
  }
  p.x += dx / d * sp; p.y += dy / d * sp;
}
// returns true if this hit killed the zombie
function hitZ(z, dmg, o) {
  if (z.dead) return false;
  const d = ZT[z.type];
  let e = dmg;
  if ((z.type === 'brute' || z.type === 'behemoth') && has('incendiary')) e *= 1.6;
  if (o && o.dot) e = e * (d.armor ? 0.7 : 1);
  else e = (o && o.pierce) ? e : Math.max(1, e - (d.armor || 0));
  z.hp -= e;
  if (!(o && o.dot)) { z.hit = 0.08; juiceHit(z, e, !!(o && o.pierce) || e >= 25); }
  if (z.hp <= 0) { killZ(z); return true; }
  return false;
}
function killZ(z) {
  z.dead = true;
  S.stats.kills++;
  if (!S.daily) life().kills++;
  const d = ZT[z.type];
  const amt = Math.max(1, Math.round(d.drop * Math.sqrt(waveHpMult()) * prodMult() * (S.mod === 'blood' ? 1.5 : 1)));
  gain({ scrap: amt });
  addText(z.x, z.y - 10, '+' + amt, RI.scrap.c);
  if (d.boss) {
    S.stats.bosses++;
    if (!S.daily) life().bosses++;
    const iv = 10 + S.wave; gain({ intel: iv });
    toast(`${d.name} destroyed! +${amt} Scrap, +${iv} Intel`, 'good'); log(`${d.name} destroyed on wave ${S.wave}.`, 'good');
    shake = 8;
  }
  const n = z.type === 'bloater' ? 22 : d.boss ? 40 : z.type === 'brute' ? 18 : 10;
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = rand(15, z.type === 'bloater' || d.boss ? 120 : 60);
    FX.push({ x: z.x, y: z.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.8), max: 0.8, col: i % 2 ? d.col : '#3b4a24', sz: rand(1.5, 3.5) });
  }
  FX.push({ x: z.x, y: z.y, vx: 0, vy: 0, life: 6, max: 6, col: 'rgba(40,52,22,0.55)', sz: z.r + 2, decal: true });
  juiceKill(z);
  sfx('die');
}
function updDefense(dt) {
  const pe = econ.pe, rate = (has('artillery') ? 1.25 : 1) * Math.max(0.2, pe) * (buffs.barrage > 0 ? 2 : 1);
  for (let i = 0; i < 25; i++) {
    const b = S.slots[i];
    if (!b || !isTurret(b.t)) continue;
    const tt = TURRET[b.t];
    const st = T[i] || (T[i] = { cool: rand(0, 0.5), ang: -Math.PI / 2, flash: 0, firing: false });
    st.cool -= dt; st.flash = Math.max(0, st.flash - dt); st.firing = false;
    const c = slotC(i), rng = towerRange(b.t, b.l);
    const t = tt.pierce ? toughestZombie(c.x, c.y, rng) : nearestZombie(c.x, c.y, rng);
    if (!t) continue;
    const ta = Math.atan2(t.y - c.y, t.x - c.x);
    st.ang = lerpAng(st.ang, ta, Math.min(1, dt * (tt.pierce ? 6 : 12)));
    const mx = c.x + Math.cos(st.ang) * 14, my = c.y - 6 + Math.sin(st.ang) * 14;
    if (tt.tesla) {
      const pc = tt.power * b.l;
      if (st.cool <= 0 && S.res.power >= pc + caps().power * 0.1) {   // keeps a 10% reserve for the base
        S.res.power -= pc;
        teslaStrike(c.x, c.y - 8, t, towerDmg(b.t, b.l), teslaChain(b.l));
        st.cool = tt.cd / rate; st.flash = 0.12; sfx('zap');
      }
      continue;
    }
    if (tt.flame) {
      if (S.res.ammo <= 0) continue;
      const use = Math.min(S.res.ammo, tt.ammo * dt * b.l);
      S.res.ammo -= use; ammoUsed += use; st.firing = true;
      const dmg = towerDmg(b.t, b.l) * dt * pe;
      for (const z of Z) if (!z.dead && dist(c.x, c.y, z.x, z.y) - z.r < rng && angDiff(st.ang, Math.atan2(z.y - c.y, z.x - c.x)) < 0.45) hitZ(z, dmg, { dot: true });
      for (let k = 0; k < 3; k++) {
        const a = st.ang + rand(-0.35, 0.35), v = rng * rand(1.2, 1.9);
        FX.push({ x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.55), max: 0.55, col: pick(['#ff5a3c', '#ff9d3c', '#ffd36b']), sz: rand(2.5, 5), fl: true });
      }
      if (Math.random() < dt * 3) sfx('flame');
      continue;
    }
    if (st.cool <= 0 && S.res.ammo >= tt.ammo) {
      S.res.ammo -= tt.ammo; ammoUsed += tt.ammo;
      const dmg = towerDmg(b.t, b.l);
      if (tt.pellets) for (let k = 0; k < tt.pellets; k++) firePellet(mx, my, st.ang + rand(-0.28, 0.28), dmg, rng + 10);
      else fire(mx, my, t, dmg, tt.pierce ? '#c9f0ff' : '#ffe08a', b.t === 'tower' && has('incendiary') ? 28 : 0, !!tt.pierce);
      st.cool = tt.cd / rate; st.flash = 0.07; sfx(tt.pierce ? 'snipe' : 'shot');
    }
  }
  hqGun.cool -= dt; hqGun.flash = Math.max(0, hqGun.flash - dt);
  const t = nearestZombie(CX, CY, hqRange());
  if (t) {
    hqGun.ang = lerpAng(hqGun.ang, Math.atan2(t.y - CY, t.x - CX), Math.min(1, dt * 10));
    if (hqGun.cool <= 0) {
      fire(CX + Math.cos(hqGun.ang) * 16, CY + Math.sin(hqGun.ang) * 16, t, hqDmg(), '#ffffff', 0, false);
      hqGun.cool = buffs.barrage > 0 ? 0.4 : 0.8; hqGun.flash = 0.07; sfx('shot');
    }
  }
}
// chain lightning: jumps to the nearest unhit zombie, losing 15% per jump, ignores armor
function teslaStrike(x, y, first, dmg, n) {
  const hit = new Set(); let cur = first, px = x, py = y, d = dmg;
  for (let k = 0; k < n && cur; k++) {
    ARCS.push({ x0: px, y0: py, x1: cur.x, y1: cur.y, life: 0.18, max: 0.18, seed: Math.random() * 99 });
    hit.add(cur); px = cur.x; py = cur.y;
    hitZ(cur, d, { pierce: true });
    d *= 0.85;
    let best = null, bd = 95;
    for (const z of Z) if (!z.dead && !hit.has(z)) { const dd = dist(z.x, z.y, px, py); if (dd < bd) { bd = dd; best = z; } }
    cur = best;
  }
  if (ARCS.length > 40) ARCS.splice(0, ARCS.length - 40);
}
// rough defense estimate used by the auto-trigger
function defenseDPS() {
  let d = hqDmg() / 0.8;
  S.slots.forEach(b => {
    if (!b || !isTurret(b.t)) return;
    const tt = TURRET[b.t], dm = towerDmg(b.t, b.l);
    d += tt.flame ? dm * 1.5 : tt.tesla ? dm * teslaChain(b.l) * 0.7 / tt.cd : dm * (tt.pellets ? tt.pellets * 0.6 : 1) / tt.cd;
  });
  for (const s of S.survivors) if (s.role === 'guard') d += 5 * dmgMult() * workMult(s, 'guard') * 0.7;
  return d;
}
function hordeHP() { const m = waveHpMult(); return waveList(S.wave).reduce((a, t) => a + ZT[t].hp * m, 0); }
function autoReady() {
  if (minWallRatio() < 0.85) return 'walls under 85%';
  if (S.hqHp < hqMax() * 0.85) return 'HQ under 85%';
  if (S.res.ammo < Math.min(40, caps().ammo * 0.3)) return 'low ammo';
  if (S.survivors.some(s => s.role === 'guard' && (s.st === 'toHeal' || s.st === 'heal'))) return 'guards injured';
  if (defenseDPS() * 35 < hordeHP()) return 'defenses too weak for this wave';
  return '';
}
function autoUnlocked() { return S.wave >= 3 || S.meta.evacs > 0; }

function distToWall(x, y) { const dx = Math.max(WALL.x0 - x, 0, x - WALL.x1), dy = Math.max(WALL.y0 - y, 0, y - WALL.y1); return Math.hypot(dx, dy); }
function nearestWallPoint(x, y) { return { x: clamp(x, WALL.x0, WALL.x1), y: clamp(y, WALL.y0, WALL.y1) }; }
// spitter globs fly to the wall and splash
function updEP(dt) {
  for (const p of EP) {
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), sp = 220 * dt;
    if (d <= sp) {
      p.done = true;
      S.walls[p.side] = Math.max(0, S.walls[p.side] - p.dmg);
      hurtNear(p.tx, p.ty, 26, p.dmg * 0.4);
      for (let i = 0; i < 7; i++) { const a = rand(0, TAU), v = rand(15, 55); FX.push({ x: p.tx, y: p.ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45, max: 0.45, col: i % 2 ? '#c8d94a' : '#86a02a', sz: 2.5 }); }
      continue;
    }
    p.x += dx / d * sp; p.y += dy / d * sp;
  }
  EP = EP.filter(p => !p.done);
}
// screamers speed up and enrage zombies around them
function updAura() {
  for (const z of Z) z.buff = false;
  for (const s of Z) {
    const a = ZT[s.type].aura;
    if (!a || s.dead) continue;
    for (const z of Z) if (z !== s && dist(z.x, z.y, s.x, s.y) < a) z.buff = true;
  }
}
