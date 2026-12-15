// ---------------------------------------------------------------- input
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
function slotAt(x, y) {
  const c = Math.floor((x - GX) / CELL), r = Math.floor((y - GY) / CELL);
  if (c < 0 || c >= GRID || r < 0 || r >= GRID) return -1;
  return r * GRID + c;
}
cv.addEventListener('mousemove', e => { const p = canvasPos(e); hover = slotAt(p.x, p.y); });
cv.addEventListener('mouseleave', () => { hover = -1; });
cv.addEventListener('click', e => {
  const p = canvasPos(e);
  if (drop && Math.hypot(p.x - drop.x, p.y - drop.y) < 22) { collectDrop('Supply drop collected'); return; }
  let best = null, bd = 10;
  for (const s of S.survivors) { if (s.away) continue; const d = Math.hypot(p.x - s.x, p.y - s.y); if (d < bd) { bd = d; best = s; } }
  if (best) { selSurv = best.id; if (tab !== 'surv') setTab('surv'); else { refreshPanel(true); uiTick(); } const sd = $('#survDetail'); if (sd) sd.scrollIntoView({ block: 'nearest' }); return; }
  const i = slotAt(p.x, p.y);
  const ct = coachTarget();
  if (ct.ghost && i === ct.idx && canDo('build', ct.ghost)) { sel = i; doAct('build', ct.ghost); return; }
  sel = (i === sel) ? -1 : i;
  if (tab !== 'build') setTab('build');
  refreshPanel(true); uiTick();
});
document.addEventListener('click', e => {
  const tb = e.target.closest('[data-tab]');
  if (tb) { setTab(tb.dataset.tab); return; }
  const mb = e.target.closest('[data-mi]');
  if (mb) {
    const b = modalBtns[+mb.dataset.mi], gen = modalGen;
    const r = b && b.fn ? b.fn() : undefined;
    if (r !== false && modalGen === gen) closeModal();
    return;
  }
  const sv = e.target.closest('[data-surv]');
  if (sv) { selSurv = +sv.dataset.surv; uiTick(); return; }
  const a = e.target.closest('[data-act]');
  if (a && !a.disabled) doAct(a.dataset.act, a.dataset.arg);
  if (tipRes && !e.target.closest('.chip')) { tipRes = null; renderTip(); }
});
document.addEventListener('keydown', e => {
  const typing = e.target.closest && e.target.closest('textarea,input');
  const modalOn = $('#modal').classList.contains('on');
  if (e.key === 'Escape') { if (modalOn) closeModal(); else { sel = -1; selSurv = -1; refreshPanel(true); } return; }
  if (typing || modalOn || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  const tabs = { q: 'build', w: 'surv', e: 'research', r: 'sector' };
  if (tabs[k.toLowerCase()] && !e.shiftKey) { setTab(tabs[k.toLowerCase()]); return; }
  const bi = BUILD_KEYS.indexOf(k);
  if (bi >= 0) { doAct('build', BUILD_ORDER[bi]); return; }
  if (k === ' ') { e.preventDefault(); triggerEarly(); uiTick(); return; }
  if (k === 'u' && sel >= 0) { doAct('upgrade', String(sel)); return; }
  if (k === 'U' && sel >= 0) { doAct('upgradeN', `${sel}:99`); return; }
  if (k.toLowerCase() === 'a' && autoUnlocked()) { S.autoHorde = !S.autoHorde; toast('Auto-horde ' + (S.autoHorde ? 'on' : 'off')); uiTick(); return; }
  if (k.toLowerCase() === 'm') { toggleSound(); return; }
  const hk = HERO_IDS.find(id => HEROES[id].key === k.toLowerCase());
  if (hk) { if (canDo('ability', hk)) doAct('ability', hk); return; }
  if (k === '.' || k === '>') { doAct('speed'); return; }
  if (k === '?' || k.toLowerCase() === 'h') { showKeys(); return; }
  const mv = { ArrowUp: -GRID, ArrowDown: GRID, ArrowLeft: -1, ArrowRight: 1 }[k];
  if (mv) {
    e.preventDefault();
    if (sel < 0) sel = HQ_SLOT;
    else {
      const r = Math.floor(sel / GRID), c = sel % GRID;
      if ((mv === -1 && c > 0) || (mv === 1 && c < GRID - 1) || (mv === -GRID && r > 0) || (mv === GRID && r < GRID - 1)) sel += mv;
    }
    if (tab !== 'build') setTab('build'); else refreshPanel(true);
    uiTick();
  }
});
function setTab(t) {
  tab = t;
  document.querySelectorAll('.tab').forEach(el => el.classList.toggle('on', el.dataset.tab === t));
  refreshPanel(true); uiTick();
}
function toggleSound() { S.sound = !S.sound; if (S.sound) sfx('build'); uiTick(); }
$('#btnEarly').addEventListener('click', () => { triggerEarly(); uiTick(); });
$('#btnAuto').addEventListener('click', () => { S.autoHorde = !S.autoHorde; uiTick(); });
$('#btnSave').addEventListener('click', () => { const ok = save(true); if (ok) toast('Game saved', 'good'); });
$('#btnSound').addEventListener('click', toggleSound);
$('#btnKeys').addEventListener('click', showKeys);
$('#btnSpeed').addEventListener('click', () => doAct('speed'));
window.addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

$('#legend').addEventListener('click', e => e.currentTarget.classList.toggle('min'));
