// ---------------------------------------------------------------- utils
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const f1 = n => (Math.round(n * 10) / 10).toString();
const pick = a => a[Math.floor(Math.random() * a.length)];
function fmt(n) {
  n = Math.floor(n + 1e-9);
  const a = Math.abs(n);
  if (a < 10000) return String(n);
  const u = ['K', 'M', 'B', 'T']; let v = a, i = -1;
  while (v >= 1000 && i < 3) { v /= 1000; i++; }
  return (n < 0 ? '-' : '') + v.toFixed(v < 100 ? 1 : 0) + u[i];
}
function fmtR(n) {
  const a = Math.abs(n);
  const s = n > 0.005 ? '+' : n < -0.005 ? '−' : '';
  return s + (a < 10 ? a.toFixed(2) : a < 100 ? a.toFixed(1) : fmt(a)) + '/s';
}
function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}h ${m}m` : `${m}:${String(s).padStart(2, '0')}`;
}
function lerpAng(a, b, t) { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * t; }
function angDiff(a, b) { return Math.abs(((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function roman(n) { return ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || String(n); }

