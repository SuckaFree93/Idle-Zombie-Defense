// ---------------------------------------------------------------- rendering
const cv = $('#cv'), ctx = cv.getContext('2d');
let DPR = 1, ground = null;
function setupCanvas() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * DPR; cv.height = H * DPR;
  ground = document.createElement('canvas');
  ground.width = W * DPR; ground.height = H * DPR;
  const g = ground.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#262d22'; g.fillRect(0, 0, W, H);
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 70; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(60,52,38,0.35)' : 'rgba(40,52,32,0.4)';
    g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 20 + rnd() * 60, 10 + rnd() * 30, rnd() * 3, 0, TAU); g.fill();
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '200,210,170' : '10,12,8'},${0.05 + rnd() * 0.08})`;
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
  }
  g.strokeStyle = 'rgba(70,64,50,0.55)'; g.lineWidth = 18; g.lineCap = 'round';
  for (const gt of GATES) { g.beginPath(); g.moveTo(gt.x, gt.y); g.lineTo(gt.x + gt.nx * 600, gt.y + gt.ny * 600); g.stroke(); }
  for (let i = 0; i < 40; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (x > WALL.x0 - 30 && x < WALL.x1 + 30 && y > WALL.y0 - 30 && y < WALL.y1 + 30) continue;
    if (rnd() < 0.5) { g.fillStyle = '#3d4038'; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 7, 3 + rnd() * 5, rnd() * 3, 0, TAU); g.fill(); }
    else {
      g.strokeStyle = '#3e3626'; g.lineWidth = 1.5;
      for (let k = 0; k < 5; k++) { const a = rnd() * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); g.stroke(); }
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (x > WALL.x0 - 50 && x < WALL.x1 + 50 && y > WALL.y0 - 50 && y < WALL.y1 + 50) continue;
    g.save(); g.translate(x, y); g.rotate(rnd() * TAU);
    g.fillStyle = '#4a3b33'; g.fillRect(-14, -7, 28, 14); g.fillStyle = '#2a2420'; g.fillRect(-6, -6, 12, 12);
    g.restore();
  }
  g.fillStyle = '#30343a'; g.fillRect(WALL.x0, WALL.y0, WALL.x1 - WALL.x0, WALL.y1 - WALL.y0);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(255,255,255,${0.015 + rnd() * 0.03})`;
    g.fillRect(WALL.x0 + rnd() * (WALL.x1 - WALL.x0), WALL.y0 + rnd() * (WALL.y1 - WALL.y0), 2, 2);
  }
}
function rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.save();
  if (shake > 0 && !PREFS.reduceMotion) ctx.translate(rand(-shake, shake), rand(-shake, shake));
  ctx.drawImage(ground, 0, 0, W, H);
  drawSlots();
  drawDecals();
  drawWall();
  drawBuildings();
  drawSky();
  drawNight();
  drawDirection();
  drawZombies();
  drawSurvivors();
  drawProjectiles();
  drawFX();
  drawEP();
  drawDrop();
  drawWeather();
  drawSelection();
  drawCoach();
  drawTexts();
  ctx.restore();
  drawFlash();
  drawBossBar();
  const breached = S.phase === 'night' && S.walls.some(v => v <= 0);
  if (breachFlash > 0.01 || breached) {
    const a = 0.25 * Math.max(breachFlash, breached ? 0.4 + 0.3 * Math.sin(performance.now() / 180) : 0);
    const gr = ctx.createRadialGradient(CX, CY, 220, CX, CY, 560);
    gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(255,30,30,${a})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
}
function drawSlots() {
  const gs = goalSlotIdx();
  for (let i = 0; i < 25; i++) {
    const c = slotC(i);
    rr(c.x - 27, c.y - 27, 54, 54, 7);
    if (!S.slots[i]) {
      ctx.fillStyle = i === hover ? 'rgba(242,193,78,0.10)' : 'rgba(255,255,255,0.025)'; ctx.fill();
      ctx.setLineDash([4, 4]); ctx.strokeStyle = i === hover ? 'rgba(242,193,78,0.6)' : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
      if (i === hover) { ctx.fillStyle = 'rgba(242,193,78,0.8)'; ctx.font = '600 18px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', c.x, c.y); }
    }
  }
  if (gs >= 0 && sel !== gs) {
    const c = slotC(gs), a = 0.5 + 0.5 * Math.sin(performance.now() / 180);
    ctx.strokeStyle = `rgba(242,193,78,${0.35 + 0.6 * a})`; ctx.lineWidth = 3; rr(c.x - 31, c.y - 31, 62, 62, 9); ctx.stroke();
  }
}
function goalSlotIdx() {
  if (!S.tutorial) return -1;
  const g = GOALS[S.goal];
  return g && g.slot ? g.slot() : -1;
}
function drawDecals() { for (const f of FX) if (f.decal) { ctx.globalAlpha = Math.min(1, f.life / 2); ctx.fillStyle = f.col; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.sz, f.sz * 0.7, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
function drawWall() {
  const { x0, y0, x1, y1 } = WALL;
  const seg = [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]];
  ctx.lineCap = 'square';
  for (let k = 0; k < 4; k++) {
    const ratio = wallRatio(k), s = seg[k];
    const r = Math.round(140 + (1 - ratio) * 90), gch = Math.round(150 * ratio + 50), b = Math.round(160 * ratio + 50);
    ctx.lineWidth = 8; ctx.strokeStyle = '#15171a';
    ctx.beginPath(); ctx.moveTo(s[0], s[1] + 2); ctx.lineTo(s[2], s[3] + 2); ctx.stroke();
    if (S.walls[k] <= 0) ctx.setLineDash([14, 12]);
    ctx.strokeStyle = `rgb(${r},${gch},${b})`;
    ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke();
    ctx.setLineDash([]);
    const brl = barrSide(k);
    if (brl > 0) {
      ctx.strokeStyle = '#7a6040'; ctx.lineWidth = 2;
      const n = Math.round(8 + 3 * brl);
      for (let i = 0; i < n; i++) {
        const p = sidePoint(k, (i + 0.5) / n, -9);
        ctx.beginPath(); ctx.moveTo(p.x - 4, p.y - 4); ctx.lineTo(p.x + 4, p.y + 4); ctx.moveTo(p.x + 4, p.y - 4); ctx.lineTo(p.x - 4, p.y + 4); ctx.stroke();
      }
    }
    if (ratio < 0.5) {
      ctx.strokeStyle = 'rgba(20,10,10,0.7)'; ctx.lineWidth = 1.2;
      const n = Math.floor((1 - ratio) * 6);
      for (let i = 0; i < n; i++) { const p = sidePoint(k, (i * 0.17 + 0.07) % 1, 0); ctx.beginPath(); ctx.moveTo(p.x - 3, p.y - 2); ctx.lineTo(p.x + 1, p.y + 1); ctx.lineTo(p.x + 3, p.y - 3); ctx.stroke(); }
    }
    if (ratio < 0.999) {
      const p = sidePoint(k, 0.25, -22);
      ctx.font = '700 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(10,12,15,0.75)'; ctx.fillRect(p.x - 18, p.y - 7, 36, 14);
      ctx.fillStyle = ratio > 0.5 ? '#c9d4e2' : ratio > 0.2 ? '#f2c14e' : '#ff5d5d';
      ctx.fillText(Math.round(ratio * 100) + '%', p.x, p.y);
    }
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#55606c';
  for (let t = 0; t < 1; t += 1 / 24) { const p = perimPoint(t, 0); ctx.fillRect(p.x - 3, p.y - 3, 6, 6); }
  for (const g of GATES) {
    const hz = g.ny !== 0;
    ctx.fillStyle = '#6b5232';
    ctx.fillRect(g.x - (hz ? 14 : 5), g.y - (hz ? 5 : 14), hz ? 28 : 10, hz ? 10 : 28);
    ctx.strokeStyle = '#3a2b18'; ctx.lineWidth = 1;
    ctx.strokeRect(g.x - (hz ? 14 : 5), g.y - (hz ? 5 : 14), hz ? 28 : 10, hz ? 10 : 28);
  }
}
function drawDirection() {
  const d = S.hordeDir;
  if (d < 0) return;
  const t = performance.now() / 1000, a = 0.45 + 0.35 * Math.sin(t * 4);
  const ang = SIDE_ANG[d];
  const ex = CX + Math.cos(ang) * (W / 2 - 34), ey = CY + Math.sin(ang) * (H / 2 - 30);
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang + Math.PI);
  ctx.fillStyle = `rgba(255,93,93,${a})`;
  for (let i = 0; i < 3; i++) {
    const o = i * 12 - ((t * 20) % 12);
    ctx.beginPath(); ctx.moveTo(o + 10, 0); ctx.lineTo(o, -10); ctx.lineTo(o + 4, 0); ctx.lineTo(o, 10); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.font = '800 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lx = CX + Math.cos(ang) * (W / 2 - 74), ly = CY + Math.sin(ang) * (H / 2 - 56);
  ctx.fillStyle = 'rgba(10,12,15,0.7)'; ctx.fillRect(lx - 34, ly - 8, 68, 16);
  ctx.fillStyle = `rgba(255,140,140,${0.6 + a * 0.4})`; ctx.fillText('HORDE', lx, ly);
}
function drawBossBar() {
  const b = Z.find(z => ZT[z.type].boss && !z.dead);
  if (!b) return;
  const w = 360, x = CX - w / 2, y = 14, r = clamp(b.hp / b.max, 0, 1);
  ctx.fillStyle = 'rgba(10,12,15,0.85)'; ctx.fillRect(x - 6, y - 4, w + 12, 26);
  ctx.fillStyle = '#2a1a33'; ctx.fillRect(x, y + 10, w, 8);
  ctx.fillStyle = '#b25ad8'; ctx.fillRect(x, y + 10, w * r, 8);
  ctx.font = '800 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e8d2ff';
  ctx.fillText(`BEHEMOTH  ${fmt(b.hp)} / ${fmt(b.max)}`, CX, y + 3);
}
function drawBuildings() {
  const t = performance.now() / 1000;
  for (let i = 0; i < 25; i++) {
    const b = S.slots[i]; if (!b) continue;
    const c = slotC(i);
    if (b.t === 'hq') { drawHQ(c.x, c.y, b.l, t); continue; }
    const col = BD[b.t].col;
    rr(c.x - 25, c.y - 25, 50, 50, 7);
    ctx.fillStyle = '#20252c'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.globalAlpha = 0.65; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(c.x, c.y);
    const unpowered = BD[b.t].pw > 0 && econ && econ.pe < 0.99;
    drawIcon(b.t, col, t, i, unpowered);
    ctx.restore();
    drawPips(c.x, c.y + 19, b.l);
    if (unpowered && Math.sin(t * 6) > 0) { ctx.fillStyle = '#47c6e6'; ctx.font = '700 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ϟ!', c.x + 17, c.y - 17); }
  }
}
function drawPips(x, y, l) {
  const n = Math.min(l, 5);
  for (let k = 0; k < n; k++) { ctx.fillStyle = 'rgba(242,193,78,0.95)'; ctx.fillRect(x - 20 + k * 6, y, 4, 3); }
  if (l > 5) { ctx.fillStyle = '#ff8a5c'; for (let k = 0; k < l - 5; k++) ctx.fillRect(x - 20 + k * 6, y - 4, 4, 3); }
}
function muzzle(x, w) {
  const s = 4 + w * 0.6;
  ctx.fillStyle = 'rgba(255,220,140,0.35)'; ctx.beginPath(); ctx.arc(x + s * 0.4, 0, s * 1.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff2a8'; ctx.beginPath();
  ctx.moveTo(x - 1, -s * 0.5); ctx.lineTo(x + s * 1.8, 0); ctx.lineTo(x - 1, s * 0.5); ctx.lineTo(x + s * 0.5, s * 1.1); ctx.lineTo(x + s * 0.3, 0); ctx.lineTo(x + s * 0.5, -s * 1.1); ctx.closePath(); ctx.fill();
}
function turretHead(i, base, barrel, len, w) {
  const st = T[i] || { ang: -Math.PI / 2, flash: 0 };
  ctx.fillStyle = base; ctx.beginPath(); ctx.arc(0, -6, 9, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(0, -6); ctx.rotate(st.ang);
  const rk = st.flash > 0 ? -3 * st.flash / 0.07 : 0;   // recoil
  ctx.fillStyle = barrel; ctx.fillRect(rk, -w / 2, len, w);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(rk, w / 2 - 1.5, len, 1.5);
  if (st.flash > 0) muzzle(len + 2, w);
  ctx.restore();
}
function drawIcon(type, col, t, i, unpowered) {
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 2;
  switch (type) {
    case 'scav':
      ctx.fillStyle = '#7a5530'; ctx.fillRect(-12, -4, 18, 16);
      ctx.strokeStyle = '#3d2a17'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(6, 12); ctx.moveTo(6, -4); ctx.lineTo(-12, 12); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, 14); ctx.lineTo(10, -14); ctx.lineTo(-6, -14); ctx.lineTo(-6, -8); ctx.stroke();
      break;
    case 'farm':
      ctx.fillStyle = '#3a2c1e'; ctx.fillRect(-16, -14, 32, 28);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
        const s = 2.5 + Math.sin(t * 2 + r + k) * 0.6 * (unpowered ? 0 : 1);
        ctx.fillStyle = unpowered ? '#4c7a4f' : col; ctx.beginPath(); ctx.arc(-11 + k * 7.3, -8 + r * 8, s, 0, TAU); ctx.fill();
      }
      break;
    case 'gen':
      ctx.fillStyle = '#2b3a42'; ctx.fillRect(-14, -12, 28, 24);
      ctx.fillStyle = col; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5);
      ctx.beginPath(); ctx.moveTo(3, -11); ctx.lineTo(-6, 2); ctx.lineTo(0, 2); ctx.lineTo(-3, 11); ctx.lineTo(7, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      break;
    case 'shop': {
      ctx.save(); ctx.rotate(unpowered ? 0 : t * 1.5); ctx.fillStyle = col;
      for (let k = 0; k < 8; k++) { ctx.rotate(TAU / 8); ctx.fillRect(-2.5, -14, 5, 6); }
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = '#20252c'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }
    case 'tower':
      ctx.fillStyle = '#4b535d'; ctx.fillRect(-15, -15, 30, 30);
      ctx.strokeStyle = '#2c3138'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-15, -15); ctx.lineTo(15, 15); ctx.moveTo(15, -15); ctx.lineTo(-15, 15); ctx.stroke();
      turretHead(i, '#8a95a3', '#d6dde5', 16, 5);
      break;
    case 'shotgun':
      ctx.fillStyle = '#5a4434'; ctx.beginPath(); ctx.arc(0, 2, 15, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2c2018'; ctx.lineWidth = 1; ctx.stroke();
      turretHead(i, '#a87a55', '#ffb27a', 12, 9);
      break;
    case 'sniper':
      ctx.fillStyle = '#2f3d4a'; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(15, 14); ctx.lineTo(-15, 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 1; ctx.stroke();
      turretHead(i, '#4f6b80', '#c9f0ff', 22, 3);
      break;
    case 'flame': {
      ctx.fillStyle = '#4a2a22'; ctx.fillRect(-14, -10, 28, 24);
      ctx.fillStyle = '#d9b44a'; ctx.fillRect(-12, 4, 8, 8); ctx.fillRect(4, 4, 8, 8);
      turretHead(i, '#8a3b2c', '#ff7a4c', 14, 7);
      const st = T[i];
      if (st && st.firing) { ctx.fillStyle = 'rgba(255,140,60,0.5)'; ctx.beginPath(); ctx.arc(0, -6, 11 + Math.random() * 3, 0, TAU); ctx.fill(); }
      break;
    }
    case 'tesla': {
      const st = T[i], on = !unpowered && st && st.flash > 0;
      ctx.fillStyle = '#26323c'; ctx.beginPath(); ctx.arc(0, 4, 15, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#b87333'; ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(0, 6 - k * 4.5, 7 - k, 2.4, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = on ? '#ffffff' : '#9ef0ff'; ctx.globalAlpha = on ? 1 : 0.6 + 0.3 * Math.sin(t * 7 + i);
      ctx.beginPath(); ctx.arc(0, -10, 4.5, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      if (!unpowered && Math.sin(t * 13 + i * 3) > 0.7) { ctx.strokeStyle = 'rgba(200,245,255,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(rand(-9, 9), rand(-16, -4)); ctx.stroke(); }
      break;
    }
    case 'barr':
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(14, 12); ctx.moveTo(14, -12); ctx.lineTo(-14, 12); ctx.stroke();
      ctx.strokeStyle = '#b8c0c8'; ctx.lineWidth = 1.5;
      for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * 6, -3); ctx.lineTo(k * 6, -9); ctx.stroke(); }
      break;
    case 'shelter':
      ctx.fillStyle = '#5b4573'; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(16, 12); ctx.lineTo(-16, 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#1a1420'; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(5, 12); ctx.lineTo(-5, 12); ctx.closePath(); ctx.fill();
      break;
    case 'store':
      ctx.fillStyle = '#5c6b7b'; ctx.fillRect(-15, 0, 14, 12); ctx.fillRect(1, 0, 14, 12); ctx.fillStyle = '#7d8fa3'; ctx.fillRect(-7, -12, 14, 12);
      ctx.strokeStyle = '#2b333c'; ctx.lineWidth = 1; ctx.strokeRect(-15, 0, 14, 12); ctx.strokeRect(1, 0, 14, 12); ctx.strokeRect(-7, -12, 14, 12);
      break;
    case 'radio': {
      ctx.strokeStyle = '#b5bdc7'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-9, 14); ctx.lineTo(0, -14); ctx.lineTo(9, 14); ctx.moveTo(-6, 5); ctx.lineTo(6, 5); ctx.moveTo(-3, -4); ctx.lineTo(3, -4); ctx.stroke();
      if (!unpowered) {
        const ph = (t * 0.8) % 1;
        ctx.strokeStyle = col; ctx.globalAlpha = 1 - ph; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, -14, 4 + ph * 14, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#ff5050'; ctx.beginPath(); ctx.arc(0, -14, 2, 0, TAU); ctx.fill();
      break;
    }
  }
}
function drawHQ(x, y, l, t) {
  rr(x - 27, y - 27, 54, 54, 8);
  ctx.fillStyle = '#3b4250'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  ctx.fillStyle = '#2a2f38'; ctx.fillRect(x - 18, y - 18, 36, 36);
  ctx.strokeStyle = '#59606e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 18, y - 18); ctx.lineTo(x + 18, y + 18); ctx.moveTo(x + 18, y - 18); ctx.lineTo(x - 18, y + 18); ctx.stroke();
  ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 20, y - 20); ctx.lineTo(x + 20, y - 34); ctx.stroke();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(x + 20, y - 34); ctx.lineTo(x + 31 + Math.sin(t * 4) * 1.5, y - 30); ctx.lineTo(x + 20, y - 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8b2bf'; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(hqGun.ang);
  const rk = hqGun.flash > 0 ? -3 * hqGun.flash / 0.07 : 0;
  ctx.fillStyle = '#e8edf2'; ctx.fillRect(rk, -3, 18, 6);
  if (hqGun.flash > 0) muzzle(20, 6);
  ctx.restore();
  drawPips(x, y + 21, l);
  const hm = hqMax();
  if (S.hqHp < hm - 1) {
    const r = clamp(S.hqHp / hm, 0, 1);
    ctx.fillStyle = '#111'; ctx.fillRect(x - 24, y - 33, 48, 4);
    ctx.fillStyle = r > 0.5 ? '#5fc46a' : r > 0.25 ? '#f2c14e' : '#ff5d5d'; ctx.fillRect(x - 24, y - 33, 48 * r, 4);
  }
}
function drawProjectiles() {
  ctx.lineCap = 'round';
  for (const p of P) {
    ctx.strokeStyle = p.col; ctx.lineWidth = p.pierce ? 1.5 : 2;
    const k = p.pierce ? 4 : 1.5;
    ctx.beginPath(); ctx.moveTo(p.px - (p.x - p.px) * k, p.py - (p.y - p.py) * k); ctx.lineTo(p.x, p.y); ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
function drawFX() {
  for (const f of FX) {
    if (f.decal) continue;
    ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
    ctx.fillStyle = f.col;
    if (f.fl) { ctx.beginPath(); ctx.arc(f.x, f.y, f.sz * (0.6 + f.life / f.max), 0, TAU); ctx.fill(); }
    else ctx.fillRect(f.x - f.sz / 2, f.y - f.sz / 2, f.sz, f.sz);
  }
  ctx.globalAlpha = 1;
}
function drawNight() {
  if (nightAmt < 0.01) return;
  ctx.fillStyle = `rgba(6,10,28,${0.55 * nightAmt})`; ctx.fillRect(-20, -20, W + 40, H + 40);
  ctx.globalCompositeOperation = 'lighter';
  const light = (x, y, r, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,190,110,${a})`); g.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  };
  light(CX, CY, 150, 0.16 * nightAmt);
  for (let i = 0; i < 25; i++) { const b = S.slots[i]; if (b && isTurret(b.t)) { const c = slotC(i); light(c.x, c.y, 85, 0.13 * nightAmt); } }
  for (const g of GATES) light(g.x, g.y, 40, 0.08 * nightAmt);
  ctx.globalCompositeOperation = 'source-over';
}
function drawSelection() {
  if (sel < 0) return;
  const c = slotC(sel), b = S.slots[sel];
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; rr(c.x - 29, c.y - 29, 58, 58, 8); ctx.stroke();
  let range = 0;
  if (b && isTurret(b.t)) range = towerRange(b.t, b.l);
  if (b && b.t === 'hq') range = hqRange();
  if (range) {
    ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(242,193,78,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(c.x, c.y, range, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(242,193,78,0.04)'; ctx.fill();
  }
  if (b && b.t === 'barr') {
    ctx.strokeStyle = 'rgba(242,193,78,0.8)'; ctx.lineWidth = 4;
    for (const k of SLOT_SIDES[sel]) { const a = sidePoint(k, 0, -1), z = sidePoint(k, 1, -1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke(); }
  }
}
function drawTexts() {
  ctx.textAlign = 'center'; ctx.font = '700 11px system-ui';
  for (const t of TXT) {
    ctx.globalAlpha = clamp(t.life, 0, 1);
    ctx.fillStyle = '#000'; ctx.fillText(t.t, t.x + 1, t.y + 1);
    ctx.fillStyle = t.col; ctx.fillText(t.t, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

