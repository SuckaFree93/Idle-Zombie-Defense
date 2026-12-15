// ---------------------------------------------------------------- v3 rendering: sky tint, weather, drops, spitter globs
function drawSky() {
  if (S.phase !== 'day') return;
  const el = S.dayLen - S.dayTimer;
  const dawn = clamp(1 - el / 6, 0, 1), dusk = clamp((15 - S.dayTimer) / 15, 0, 1);
  if (dawn > 0.01 && S.wave > 1) { ctx.fillStyle = `rgba(255,150,190,${0.12 * dawn})`; ctx.fillRect(0, 0, W, H); }
  if (dusk > 0.01) { ctx.fillStyle = `rgba(255,120,40,${0.13 * dusk})`; ctx.fillRect(0, 0, W, H); }
  if (S.weather === 'heat') { ctx.fillStyle = 'rgba(255,140,40,0.07)'; ctx.fillRect(0, 0, W, H); }
}
function drawWeather() {
  const t = performance.now() / 1000;
  if (S.weather === 'rain' || S.weather === 'storm') {
    const n = S.weather === 'storm' ? 170 : 110;
    ctx.strokeStyle = 'rgba(170,190,220,0.35)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sx = (i * 97.13) % W, sp = 380 + (i % 7) * 40;
      const y = ((i * 53.7 + t * sp) % (H + 40)) - 20, x = (sx + y * 0.25) % W;
      ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 12);
    }
    ctx.stroke();
  }
  if (isFog()) {
    for (let i = 0; i < 7; i++) {
      const x = ((i * 173 + t * (8 + i * 2)) % (W + 300)) - 150, y = (i * 97) % H;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 220);
      g.addColorStop(0, 'rgba(200,210,215,0.22)'); g.addColorStop(1, 'rgba(200,210,215,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 220, y - 220, 440, 440);
    }
  }
}
function drawEP() {
  for (const p of EP) {
    ctx.fillStyle = 'rgba(200,217,74,0.35)'; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c8d94a'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, TAU); ctx.fill();
  }
}
function drawDrop() {
  if (!drop) return;
  const t = performance.now() / 1000, b = Math.sin(t * 3) * 1.5, x = drop.x, y = drop.y;
  ctx.strokeStyle = 'rgba(240,240,240,0.7)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - 8, y - 6 + b); ctx.lineTo(x - 12, y - 22 + b); ctx.moveTo(x + 8, y - 6 + b); ctx.lineTo(x + 12, y - 22 + b); ctx.stroke();
  ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.arc(x, y - 22 + b, 13, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#7a5530'; ctx.fillRect(x - 8, y - 7 + b, 16, 14);
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 8, y - 7 + b, 16, 14);
  if (Math.sin(t * 8) > 0) { ctx.fillStyle = '#ff5050'; ctx.beginPath(); ctx.arc(x, y - 9 + b, 2, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = `rgba(242,193,78,${0.5 + 0.5 * Math.sin(t * 4)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 20, 0, TAU); ctx.stroke();
}
function drawFlash() { if (flashT > 0.01) { ctx.fillStyle = `rgba(230,240,255,${(PREFS.reduceMotion ? 0.06 : 0.35) * flashT})`; ctx.fillRect(0, 0, W, H); } }
