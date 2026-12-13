// ---------------------------------------------------------------- effects
function sparks(x, y, col, n) {
  for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(20, 70); FX.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.15, 0.35), max: 0.35, col, sz: rand(1, 2.2) }); }
}
function dust(x, y) {
  for (let i = 0; i < 4; i++) { const a = rand(0, TAU), v = rand(10, 40); FX.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.6), max: 0.6, col: '#a39a86', sz: rand(1.5, 3) }); }
}
function addText(x, y, t, col) { TXT.push({ x, y, t, col, life: 1.2 }); if (TXT.length > 40) TXT.shift(); }
function updFX(dt) {
  for (const f of FX) { f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; const fr = f.fl ? 0.94 : 0.9; f.vx *= fr; f.vy *= fr; }
  FX = FX.filter(f => f.life > 0);
  if (FX.length > 900) FX.splice(0, FX.length - 900);
  for (const t of TXT) { t.life -= dt; t.y -= 18 * dt; }
  TXT = TXT.filter(t => t.life > 0);
}

