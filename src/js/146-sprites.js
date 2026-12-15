// ---------------------------------------------------------------- characters and combat juice
// Top-down characters drawn facing +x, then rotated. Everything here is visual only:
// knockback, corpses and rings never change the simulation.
let CORPSES = [], RINGS = [], ARCS = [];
const SHIRTS = ['#6a7052', '#7a5246', '#536a80', '#7a7468', '#5c5470', '#8a7650', '#46685a', '#7e5656'];
const HAIR = ['#2a1c12', '#4a2f1a', '#7a5a32', '#c9a45c', '#1a1a1a', '#8a3a22', '#6b6b6b', '#d8d0c0'];
const SKIN = ['#f1d3b3', '#d9a67a', '#b07a4f', '#7a5136', '#e8c09a'];
const hashN = (n, m) => ((n * 2654435761) >>> 0) % m;

function zLook(z) {
  if (!z.look) z.look = { shirt: pick(SHIRTS), seed: Math.random(), kb: 0, kba: 0, fa: Math.atan2(CY - z.y, CX - z.x) };
  return z.look;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = c => clamp(Math.round(c * k), 0, 255);
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}

// ---- juice hooks (called from combat)
function juiceHit(z, dmg, big) {
  const L = zLook(z), d = ZT[z.type];
  if (!d.boss) { L.kb = Math.min(6, L.kb + (big ? 4 : 1.5)); L.kba = Math.atan2(z.y - CY, z.x - CX); }
  const blood = z.type === 'bloater' ? '#b07ad8' : z.type === 'spitter' ? '#d8e86a' : '#5e7a2c';
  const n = big ? 6 : 2;
  for (let i = 0; i < n; i++) {
    const a = L.kba + rand(-0.8, 0.8), v = rand(30, big ? 110 : 60);
    FX.push({ x: z.x, y: z.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.2, 0.4), max: 0.4, col: i % 2 ? blood : '#e8ffd0', sz: rand(1.2, 2.4) });
  }
  if (big) addText(z.x + rand(-6, 6), z.y - z.r - 6, String(Math.round(dmg)), '#e8f6ff');
}
function juiceKill(z) {
  const L = zLook(z), d = ZT[z.type];
  CORPSES.push({ x: z.x, y: z.y, ang: L.fa + rand(-0.5, 0.5), type: z.type, shirt: L.shirt, r: z.r, t: 0, flip: Math.random() < 0.5 ? 1 : -1 });
  if (CORPSES.length > 70) CORPSES.shift();
  const blood = z.type === 'bloater' ? 'rgba(120,70,150,0.5)' : 'rgba(60,78,26,0.55)';
  for (let i = 0; i < (d.boss ? 7 : 3); i++) {
    const a = rand(0, TAU), o = rand(2, z.r * 1.4);
    FX.push({ x: z.x + Math.cos(a) * o, y: z.y + Math.sin(a) * o, vx: 0, vy: 0, life: 8, max: 8, col: blood, sz: rand(1.5, z.r * 0.6), decal: true });
  }
  if (d.boss || z.type === 'brute') ring(z.x, z.y, z.r, z.r * 5, d.boss ? 0.6 : 0.35, d.boss ? '#c88aff' : '#ffb27a');
}
function juiceWallHit(z) {
  const p = nearestWallPoint(z.x, z.y);
  for (let i = 0; i < 3; i++) {
    const a = Math.atan2(z.y - p.y, z.x - p.x) + rand(-0.9, 0.9), v = rand(25, 70);
    FX.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.6), max: 0.6, col: pick(['#8b939e', '#5f666f', '#b5bcc5']), sz: rand(1.5, 3) });
  }
}
function ring(x, y, r0, r1, life, col) { RINGS.push({ x, y, r0, r1, life, max: life, col }); if (RINGS.length > 30) RINGS.shift(); }
function casing(x, y, ang) {
  const a = ang + Math.PI / 2 + rand(-0.3, 0.3), v = rand(40, 70);
  FX.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.35, 0.55), max: 0.55, col: '#e0b54a', sz: 1.6 });
}
function updJuice(dt) {
  for (const z of Z) { const L = zLook(z); L.kb = Math.max(0, L.kb - dt * 30); if (z.st === 'walk') L.fa = lerpAng(L.fa, Math.atan2((z.inside ? CY : z.ty) - z.y, (z.inside ? CX : z.tx) - z.x), Math.min(1, dt * 4)); }
  for (const c of CORPSES) c.t += dt;
  CORPSES = CORPSES.filter(c => c.t < 9);
  for (const r of RINGS) r.life -= dt;
  for (const a of ARCS) a.life -= dt;
  ARCS = ARCS.filter(a => a.life > 0);
  RINGS = RINGS.filter(r => r.life > 0);
}

// ---- zombies
function limb(x0, y0, x1, y1, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
function drawZombieBody(type, r, skin, shirt, step, st, atk, hit, seed) {
  if (hit > 0) { skin = '#ffffff'; shirt = '#e6e6e6'; }   // white hit flash
  ctx.lineCap = 'round';
  const sw = Math.sin(step), cw = Math.cos(step);
  const pounding = st === 'wall' || st === 'hq';
  if (type === 'crawler') {
    // dragging torso, arms clawing forward in turn
    limb(-r * 0.6, -r * 0.3, -r * 1.8, -r * 0.5 + sw, r * 0.5, shade(shirt, 0.7));
    limb(-r * 0.6, r * 0.3, -r * 1.7, r * 0.5 - sw, r * 0.5, shade(shirt, 0.7));
    limb(r * 0.2, -r * 0.7, r * 1.3 + sw * r * 0.5, -r * 1.2, r * 0.42, skin);
    limb(r * 0.2, r * 0.7, r * 1.3 - sw * r * 0.5, r * 1.2, r * 0.42, skin);
    ctx.fillStyle = shirt; ctx.beginPath(); ctx.ellipse(-r * 0.2, 0, r * 1.1, r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(r * 0.85, 0, r * 0.6, 0, TAU); ctx.fill();
  } else if (type === 'bloater') {
    for (const k of [-1, 1]) { const f = (k > 0 ? sw : -sw) * r * 0.25; ctx.fillStyle = shade(skin, 0.6); ctx.beginPath(); ctx.ellipse(f, k * r * 0.45, r * 0.3, r * 0.22, 0, 0, TAU); ctx.fill(); }
    const pr = r * (1 + Math.sin(step * 0.75) * 0.06);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, 0, pr, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(40,10,60,0.35)'; ctx.beginPath(); ctx.arc(-pr * 0.2, pr * 0.15, pr * 0.85, 0, TAU); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(pr * 0.05, -pr * 0.08, pr * 0.82, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(235,205,255,0.7)';
    for (let i = 0; i < 5; i++) { const a = seed * 40 + i * 1.7, o = pr * (0.25 + 0.5 * ((seed * (i + 3) * 7) % 1)); ctx.beginPath(); ctx.arc(Math.cos(a) * o, Math.sin(a) * o, 1.2 + (i % 3) * 0.8, 0, TAU); ctx.fill(); }
    limb(r * 0.3, -r * 0.8, r * 1.05, -r * 0.75 + sw, r * 0.28, skin);
    limb(r * 0.3, r * 0.8, r * 1.05, r * 0.75 - sw, r * 0.28, skin);
    ctx.fillStyle = shade(skin, 1.1); ctx.beginPath(); ctx.arc(r * 0.85, 0, r * 0.34, 0, TAU); ctx.fill();
  } else {
    const big = type === 'brute' || type === 'behemoth', run = type === 'runner';
    const shW = r * (big ? 1.15 : 0.95), stride = r * (run ? 0.75 : 0.5);
    // feet
    ctx.fillStyle = '#1e1f1a';
    ctx.beginPath(); ctx.ellipse(sw * stride, -r * 0.45, r * 0.32, r * 0.22, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-sw * stride, r * 0.45, r * 0.32, r * 0.22, 0, 0, TAU); ctx.fill();
    // arms: reaching forward, pounding at the wall, or pumping when running
    const aw = r * (big ? 0.5 : 0.34);
    for (const k of [-1, 1]) {
      let ex, ey;
      if (pounding) { const p = Math.max(0, Math.sin(atk * 9 + (k > 0 ? 0 : 1.6))); ex = r * (0.9 + p * 0.9); ey = k * r * 0.55; }
      else if (run) { ex = r * 0.2 + (k > 0 ? -cw : cw) * r * 0.7; ey = k * shW * 1.05; }
      else { ex = r * 1.4 + (k > 0 ? sw : -sw) * r * 0.2; ey = k * r * (0.6 + 0.08 * Math.sin(step * 0.5 + k)); }
      limb(0, k * shW * 0.85, ex, ey, aw, skin);
      if (big) { ctx.fillStyle = shade(skin, 0.85); ctx.beginPath(); ctx.arc(ex, ey, aw * 0.75, 0, TAU); ctx.fill(); }
    }
    // torso
    ctx.fillStyle = shirt; ctx.beginPath(); ctx.ellipse(0, 0, r * (big ? 0.75 : 0.6), shW, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(-r * 0.15, 0, r * 0.4, shW * 0.8, 0, 0, TAU); ctx.fill();
    if (big) {   // armor plates
      ctx.fillStyle = type === 'behemoth' ? '#8a8f98' : '#6a6f78';
      for (const k of [-1, 1]) { rr(-r * 0.45, k * shW * 0.55 - r * 0.28, r * 0.8, r * 0.56, 2); ctx.fill(); }
      if (type === 'behemoth') { ctx.fillStyle = '#a0a6b0'; rr(-r * 0.55, -r * 0.18, r * 0.95, r * 0.36, 2); ctx.fill(); }
    }
    // head
    const hr = r * (big ? 0.48 : type === 'screamer' ? 0.58 : 0.52), hx = r * (run ? 0.35 : 0.22) + (pounding ? r * 0.1 : 0);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, sw * r * 0.05, hr, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.arc(hx - hr * 0.35, 0, hr * 0.6, 0, TAU); ctx.fill();
    if (type === 'spitter') { ctx.fillStyle = '#e8f27a'; ctx.beginPath(); ctx.arc(hx + hr * 0.75, 0, hr * (0.45 + (st === 'spit' ? 0.25 * Math.max(0, Math.sin(atk * 4)) : 0)), 0, TAU); ctx.fill(); }
    if (type === 'screamer') { ctx.fillStyle = '#2a0a14'; ctx.beginPath(); ctx.ellipse(hx + hr * 0.55, 0, hr * 0.38, hr * 0.5 * (0.7 + 0.3 * Math.sin(step * 2)), 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = big ? '#ffdd55' : '#ff5a3a';
    ctx.fillRect(hx + hr * 0.45, -hr * 0.5, Math.max(1.2, hr * 0.28), Math.max(1.2, hr * 0.28));
    ctx.fillRect(hx + hr * 0.45, hr * 0.22, Math.max(1.2, hr * 0.28), Math.max(1.2, hr * 0.28));
  }
  ctx.lineCap = 'butt';
}
function drawCorpses() {
  for (const c of CORPSES) {
    const fall = clamp(c.t / 0.35, 0, 1), fade = c.t > 6 ? 1 - (c.t - 6) / 3 : 1;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.ang + c.flip * fall * 0.6);
    ctx.globalAlpha = 0.85 * fade;
    ctx.scale(1 + fall * 0.25, 1 - fall * 0.15);
    drawZombieBody(c.type, c.r, shade(ZT[c.type].col, 0.6), shade(c.shirt, 0.7), 0.6, 'dead', 0, 0, 0.3);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function drawZombies() {
  drawCorpses();
  for (const z of Z) {
    const d = ZT[z.type], L = zLook(z);
    const kx = Math.cos(L.kba) * L.kb, ky = Math.sin(L.kba) * L.kb;
    const x = z.x + kx, y = z.y + ky;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x + 2, y + z.r * 0.55, z.r * 1.1, z.r * 0.5, 0, 0, TAU); ctx.fill();
    if (d.boss) { ctx.strokeStyle = `rgba(200,120,255,${0.35 + 0.25 * Math.sin(z.wob)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, z.r * 1.6 + Math.sin(z.wob) * 2, 0, TAU); ctx.stroke(); }
    if (z.type === 'screamer') {
      ctx.strokeStyle = `rgba(224,90,138,${0.25 + 0.2 * Math.sin(z.wob * 2)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, ZT.screamer.aura * (0.6 + 0.4 * ((z.wob * 0.5) % 1)), 0, TAU); ctx.stroke();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(L.fa + Math.sin(z.wob * 0.5) * (z.type === 'shambler' ? 0.12 : 0.05));
    drawZombieBody(z.type, z.r, d.col, L.shirt, z.wob * (z.type === 'runner' ? 1 : 1.4), z.st, z.atk, z.hit, L.seed);
    ctx.restore();
    if (z.stun > 0) { ctx.fillStyle = '#cfe0ff'; ctx.font = '700 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✦ ✦', x, y - z.r - 10 + Math.sin(z.wob * 3) * 2); }
    if (z.buff) { ctx.fillStyle = '#ff5d8a'; ctx.beginPath(); ctx.arc(x + z.r, y - z.r, 2, 0, TAU); ctx.fill(); }
    if (z.hp < z.max && !d.boss) {
      const w = z.r * 2 + 6, r = clamp(z.hp / z.max, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - w / 2, y - z.r - 8, w, 3);
      ctx.fillStyle = r > 0.5 ? '#9be36b' : r > 0.25 ? '#f2c14e' : '#ff5d5d'; ctx.fillRect(x - w / 2, y - z.r - 8, w * r, 3);
    }
  }
  for (const a of ARCS) {
    const al = a.life / a.max, segs = Math.max(3, Math.round(dist(a.x0, a.y0, a.x1, a.y1) / 12));
    const nx = -(a.y1 - a.y0), ny = a.x1 - a.x0, nl = Math.hypot(nx, ny) || 1;
    for (const [w, col] of [[5, `rgba(120,220,255,${0.35 * al})`], [1.8, `rgba(235,252,255,${al})`]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x0, a.y0);
      for (let i = 1; i < segs; i++) {
        const t = i / segs, j = Math.sin(a.seed + i * 12.9 + performance.now() / 40) * 7;
        ctx.lineTo(a.x0 + (a.x1 - a.x0) * t + nx / nl * j, a.y0 + (a.y1 - a.y0) * t + ny / nl * j);
      }
      ctx.lineTo(a.x1, a.y1); ctx.stroke();
    }
  }
  for (const r of RINGS) {
    const k = 1 - r.life / r.max;
    ctx.strokeStyle = r.col; ctx.globalAlpha = (1 - k) * 0.8; ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * k, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---- survivors
function drawSurvivors() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  for (const s of S.survivors) {
    if (s.away) continue;
    const col = ROLES[s.role].c;
    const resting = s.st === 'rest' || s.st === 'shelter' || s.st === 'heal' || s.st === 'toHeal';
    // facing: aim when guarding, otherwise the way they're walking
    const mvx = s.x - (s._px ?? s.x), mvy = s.y - (s._py ?? s.y); s._px = s.x; s._py = s.y;
    const moving = Math.hypot(mvx, mvy) > 0.05;
    if (s._fa === undefined) s._fa = Math.PI / 2;
    if (s.st === 'guard' && s.ang !== undefined) s._fa = lerpAng(s._fa, s.ang, 0.3);
    else if (moving) s._fa = lerpAng(s._fa, Math.atan2(mvy, mvx), 0.25);
    const x = s.x, y = s.y, step = moving ? s.anim * 14 : 0, sw = Math.sin(step);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 5, 6, 2.6, 0, 0, TAU); ctx.fill();
    if (s.hero) { ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 9.5, 0, TAU); ctx.stroke(); }
    if (s.id === selSurv) { ctx.strokeStyle = `rgba(242,193,78,${0.6 + 0.4 * Math.sin(s.anim * 6)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.stroke(); }
    if (s.st === 'scavSearch') {
      const ph = (s.anim * 1.2) % 1;
      ctx.strokeStyle = `rgba(240,149,74,${1 - ph})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 6 + ph * 14, 0, TAU); ctx.stroke();
    }
    const skin = SKIN[hashN(s.id, SKIN.length)], hair = HAIR[hashN(s.id + 7, HAIR.length)];
    ctx.save(); ctx.translate(x, y); ctx.rotate(s._fa);
    ctx.globalAlpha = resting ? 0.65 : 1; ctx.lineCap = 'round';
    if (moving) { ctx.fillStyle = '#1b1d22'; ctx.beginPath(); ctx.ellipse(sw * 3, -2.3, 1.9, 1.3, 0, 0, TAU); ctx.ellipse(-sw * 3, 2.3, 1.9, 1.3, 0, 0, TAU); ctx.fill(); }
    const shirt = s.hurtT > 0 ? '#ff4040' : col;
    if (s.st === 'guard' || s.role === 'guard') {        // rifle held forward
      limb(0, -3.6, 5.5, -1.2, 2, skin); limb(0, 3.6, 7.5, 0.6, 2, skin);
      ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(2, 0.4); ctx.lineTo(12, 0.4); ctx.stroke();
      if (s.flash > 0) { ctx.fillStyle = '#fff2a8'; ctx.beginPath(); ctx.moveTo(12, 0.4); ctx.lineTo(18, -1.6); ctx.lineTo(16, 0.4); ctx.lineTo(18, 2.4); ctx.closePath(); ctx.fill(); }
    } else if (s.st === 'farm') {
      const h = Math.sin(s.anim * 5) * 2.5;
      limb(0, -3.6, 5 + h, -1.5, 2, skin); limb(0, 3.6, 5 + h, 1.5, 2, skin);
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(4 + h, 0); ctx.lineTo(11 + h, 0); ctx.stroke();
    } else {
      limb(0, -3.8, 2.5 + (moving ? sw * 2.5 : 1), -4.6, 2, skin); limb(0, 3.8, 2.5 - (moving ? sw * 2.5 : -1), 4.6, 2, skin);
    }
    if (s.st === 'scavBack' || s.role === 'scav') { ctx.fillStyle = s.st === 'scavBack' ? '#9a6a3a' : '#5a4a3a'; rr(-6.5, -3.5, 4, 7, 1.5); ctx.fill(); }
    ctx.fillStyle = shirt; ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 4.8, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0.6, 0, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(-0.2, 0, 2.6, Math.PI / 2, Math.PI * 1.5); ctx.fill();
    if (s.role === 'repair' || s.st === 'repair') { ctx.fillStyle = '#f5d547'; ctx.beginPath(); ctx.arc(0, 0, 2.7, Math.PI * 0.6, Math.PI * 1.4); ctx.fill(); }
    ctx.restore(); ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    if (s.hp < 100) { ctx.fillStyle = '#ff5d5d'; ctx.fillRect(x + 5, y - 8, 5, 1.6); ctx.fillRect(x + 6.7, y - 9.7, 1.6, 5); }
    const tag = (s.hero ? '★' : '') + (STATE_INFO[s.st] ? STATE_INFO[s.st][0] : '');
    ctx.font = '700 8px system-ui';
    const tw = ctx.measureText(tag).width + 6;
    ctx.fillStyle = 'rgba(10,12,15,0.78)'; ctx.fillRect(x - tw / 2, y - 19, tw, 10);
    ctx.fillStyle = tag === 'Zz' ? '#c9b6ff' : tag === 'INJ' ? '#ff8080' : col; ctx.fillText(tag, x, y - 11);
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - 6, y + 9, 12, 2);
    ctx.fillStyle = s.energy > 0.35 ? '#7fd4ff' : '#ff9b5d'; ctx.fillRect(x - 6, y + 9, 12 * clamp(s.energy, 0, 1), 2);
  }
}
