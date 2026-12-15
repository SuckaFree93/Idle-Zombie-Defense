// ---------------------------------------------------------------- derived stats
function lv(t) { let n = 0; for (const b of S.slots) if (b && b.t === t) n += b.l; return n; }
function hqL() { return S.slots[HQ_SLOT].l; }
function has(r) { return !!S.research[r]; }
function perk(id) { return (S.meta.perks && S.meta.perks[id]) || 0; }
function roleCount(r) { return S.survivors.filter(s => s.role === r).length; }
function proj(id) { return (S.proj && S.proj[id]) || 0; }
function projTotal() { return PROJECTS.reduce((a, p) => a + proj(p.id), 0); }
function teslaChain(l) { return 3 + Math.floor(l / 3); }
function prodMult() { return (1 + 0.1 * perk('prod')) * (1 + 0.06 * proj('logist')) * (S.mod === 'calm' ? 0.9 : 1) * (1 + 0.02 * achCount()); }
function dmgMult() { return (1 + 0.08 * perk('dmg')) * (1 + 0.06 * proj('drills')) * (has('ballistics') ? 1.3 : 1); }
function caps() {
  const m = (1 + 0.6 * lv('store')) * Math.pow(1.55, hqL() - 1) * (1 + 0.25 * perk('store'));
  return { scrap: 300 * m, food: 200 * m, ammo: 150 * m, power: 100 * m, intel: 200 * m };
}
// wall: four independent sides (0 N, 1 E, 2 S, 3 W)
const SLOT_SIDES = [];
for (let i = 0; i < 25; i++) {
  const r = Math.floor(i / GRID), c = i % GRID;
  const x = GX + c * CELL + CELL / 2, y = GY + r * CELL + CELL / 2;
  const d = [y - WALL.y0, WALL.x1 - x, WALL.y1 - y, x - WALL.x0], mn = Math.min(...d);
  SLOT_SIDES.push([0, 1, 2, 3].filter(k => d[k] <= mn + 0.5));
}
function barrSide(k) {
  let n = 0;
  S.slots.forEach((b, i) => { if (b && b.t === 'barr' && SLOT_SIDES[i].includes(k)) n += b.l * (SLOT_SIDES[i].length === 1 ? 1 : 0.75); });
  return n;
}
function wallMult() { return (has('walls') ? 1.4 : 1) * (has('fortress') ? 1.5 : 1) * (1 + 0.15 * perk('walls')) * (1 + 0.06 * proj('masonry')); }
function sideMax(k) { return (120 + 60 * (hqL() - 1) + 150 * barrSide(k)) * wallMult() * (dmod('glass') ? 0.5 : 1); }
function sideArmor(k) { return barrSide(k) + (has('fortress') ? 3 : 0); }
function wallRatio(k) { return clamp(S.walls[k] / sideMax(k), 0, 1); }
function minWallRatio() { return Math.min(wallRatio(0), wallRatio(1), wallRatio(2), wallRatio(3)); }
function hqMax() { return 300 * hqL(); }
function popCap() { return 4 + 2 * (hqL() - 1) + 3 * lv('shelter'); }
function maxLevel(t) { return t === 'hq' ? HQ_MAX : Math.min(B_MAX, hqL() + 1); }
function isTurret(t) { return !!TURRET[t]; }
function towerDmg(t, l) { const d = TURRET[t]; return d.dmg * Math.pow(d.g, l - 1) * dmgMult() * (has('artillery') ? 1.25 : 1) * (dmod('sharp') ? 1.4 : 1); }
function towerRange(t, l) { const d = TURRET[t]; return (d.rng + d.rg * (l - 1)) * (has('optics') ? 1.2 : 1) * (isFog() ? 0.75 : 1); }
function hqDmg() { return 6 * Math.pow(1.45, hqL() - 1) * dmgMult(); }
function hqRange() { return Math.min(340, 265 + 15 * (hqL() - 1)); }
function waveHpMult(n) {
  n = n || S.wave;
  return Math.pow(1.13, n - 1) * Math.pow(1.05, Math.max(0, n - 8)) * (1 + 0.12 * (S.meta.sector - 1))
    * (S.hard ? 1.6 : 1) * (S.mod === 'calm' ? 0.9 : 1) * (dmod('swarm') ? 0.7 : 1);
}
function zDmgScale() { return Math.pow(waveHpMult(), 0.6); }
function restRate() { return (1 + 0.5 * Math.min(lv('shelter'), 6)) / 20 * (has('medicine') ? 2 : 1); }
function recruitCost() { return { food: Math.ceil(20 * Math.pow(1.4, Math.max(0, S.survivors.length - 3)) * Math.pow(0.92, lv('radio'))) }; }
function dayLength(n) { return (n === 1 ? 40 : Math.min(60, 35 + 5 * n)) * (S.mod === 'long' ? 0.75 : 1) * (dmod('short') ? 0.6 : 1); }
function offlineCap() { return (8 + 2 * perk('watch')) * 3600; }
function offlineEff() { return (has('offline') ? 0.8 : 0.5) + 0.05 * perk('watch'); }
function buildCost(t, l) {
  if (t === 'hq') {
    const c = { scrap: Math.ceil(150 * Math.pow(2.05, l - 1)) };
    if (l >= 2) { c.food = Math.ceil(50 * Math.pow(2, l - 2)); c.power = Math.ceil(30 * Math.pow(1.9, l - 2)); }
    return c;
  }
  const c = {}, m = Math.pow(1.65, l);
  for (const k in BD[t].cost) c[k] = Math.ceil(BD[t].cost[k] * m);
  return c;
}
function refundOf(b) {
  const r = {};
  for (let l = 0; l < b.l; l++) { const c = buildCost(b.t, l); for (const k in c) r[k] = (r[k] || 0) + c[k] * 0.5; }
  return r;
}
function afford(c) { for (const k in c) if (S.res[k] + 1e-6 < c[k]) return false; return true; }
function pay(c) { for (const k in c) S.res[k] -= c[k]; }
function gain(c) { const cp = caps(); for (const k in c) S.res[k] = clamp(S.res[k] + c[k], 0, cp[k]); }
function costStr(c) { return Object.keys(c).map(k => `<span class="cost" data-r="${k}" data-a="${c[k]}" style="color:${RI[k].c}">${RI[k].ico} ${fmt(c[k])}</span>`).join(''); }
function slotC(i) { const r = Math.floor(i / GRID), c = i % GRID; return { x: GX + c * CELL + CELL / 2, y: GY + r * CELL + CELL / 2 }; }
function isInside(x, y) { return x > WALL.x0 && x < WALL.x1 && y > WALL.y0 && y < WALL.y1; }
function beaconsFor() { const c = S.wave - 1; return c >= 10 ? Math.floor(Math.pow(c, 1.5) / 10 * (S.hard ? 1.75 : 1) * (1 + 0.1 * perk('amp'))) : 0; }
function jobLv(s, r) { return Math.min(10, Math.floor(Math.sqrt((s.xp[r] || 0) / 30))); }
function traitMult(s, r) {
  const t = s.trait;
  if (r === 'scav') return t === 'scrounger' ? 1.5 : 1;
  if (r === 'farm') return t === 'green' ? 1.5 : 1;
  if (r === 'guard') return t === 'sharp' ? 1.6 : t === 'coward' ? 0.6 : 1;
  if (r === 'repair') return t === 'hands' ? 1.6 : 1;
  return 1;
}
function workMult(s, r) { r = r || s.role; return (1 + 0.08 * jobLv(s, r)) * traitMult(s, r) * (s.hero ? 1.5 : 1); }
// capture max-HP growth (wall sides + HQ) from an action and add it to current HP
function withMaxDelta(fn) {
  const before = [0, 1, 2, 3].map(sideMax), hb = hqMax();
  fn();
  for (let k = 0; k < 4; k++) S.walls[k] = clamp(S.walls[k] + Math.max(0, sideMax(k) - before[k]), 0, sideMax(k));
  S.hqHp = clamp(S.hqHp + Math.max(0, hqMax() - hb), 1, hqMax());
}

