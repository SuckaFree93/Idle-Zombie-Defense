// ---------------------------------------------------------------- onboarding: one-time tips and an on-map coach arrow
// Each tip shows once per player (kept in meta, so it survives evacuations). "Tutorial hints" off hides them.
const TIPS = {
  night:   ['Night has fallen', 'Zombies attack the wall. Turrets, Guards and the HQ gun shoot on their own. Watch the % on each wall side.'],
  cleared: ['Wave cleared', 'Each night pays Scrap and Intel. Trigger the next horde early for a bigger bonus once your defenses feel solid.'],
  hurt:    ['Survivor hurt', 'Injured survivors stop working until they heal. Shelters and Field Medicine speed up recovery.'],
  ammo:    ['Out of Ammo', 'Turrets stopped firing. Build an Ammo Workshop to press Scrap into Ammo, or keep a Guard less busy.'],
  power:   ['Power shortage', 'Buildings marked ϟ! are running slow. Build or upgrade a Generator.'],
  food:    ['Survivors are starving', 'Food ran out, so everyone works slower. Assign a Farmer or build a Hydroponic Farm.'],
  pop:     ['No room for more survivors', 'Build a Shelter or upgrade the Command Post to raise the population cap.'],
  breach:  ['Wall breached', 'Zombies are inside! Put survivors on Repair, and build Barricades next to the side that keeps falling.'],
  boss:    ['Boss night ahead', 'Every 5th night a Behemoth comes. Sniper Nests pierce its armor.'],
  drop:    ['Supply drop', 'A crate landed outside the walls. Click it before it disappears.'],
  storage: ['Storage full', 'Scrap is at its cap, so new income is wasted. Spend it, or build a Storage Depot to hold more.'],
  evac:    ['Evacuation unlocked', 'You can now evacuate from the Sector tab to earn Beacons, permanent upgrades for every future sector.'],
};
let coachQ = [], coachOn = null, coachT = 0;
function coachTip(id) {
  if (!S || !S.tutorial || !TIPS[id]) return;
  const seen = S.meta.tips || (S.meta.tips = {});
  if (seen[id]) return;
  seen[id] = true;
  coachQ.push(id);
  showNextTip();
}
function showNextTip() {
  const el = $('#coach'); if (!el || coachOn || !coachQ.length) return;
  coachOn = coachQ.shift(); coachT = 9;
  const [t, b] = TIPS[coachOn];
  el.innerHTML = `<b>${esc(t)}</b><span>${esc(b)}</span><button class="btn sm" data-coach="1">Got it</button>`;
  el.classList.add('on');
}
function hideTip() { const el = $('#coach'); if (el) el.classList.remove('on'); coachOn = null; setTimeout(showNextTip, 400); }
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-coach]')) hideTip(); });
// polled from uiTick (5 Hz)
function coachTick(dt) {
  if (coachOn) { coachT -= dt; if (coachT <= 0) hideTip(); }
  if (!S.tutorial) return;
  if (S.phase === 'night' && S.res.ammo < 1 && lv('tower') + lv('shotgun') + lv('sniper') + lv('flame') > 0) coachTip('ammo');
  if (econ && econ.pe < 0.95 && S.wave >= 2) coachTip('power');
  if (econ && econ.starving) coachTip('food');
  if (S.survivors.length >= popCap() && S.wave >= 3) coachTip('pop');
  if (S.phase === 'night' && S.walls.some(v => v <= 0)) coachTip('breach');
  if (S.phase === 'day' && S.wave % 5 === 0) coachTip('boss');
  if (drop) coachTip('drop');
  if (S.wave >= 4 && S.res.scrap >= caps().scrap - 1) coachTip('storage');
  if (S.wave >= 11 && !S.daily) coachTip('evac');
}

function coachTarget() {
  const g = S.tutorial ? GOALS[S.goal] : null;
  if (!g) return { idx: -1, ghost: null };
  if (g.b && lv(g.b) === 0 && hqL() >= BD[g.b].hq) return { idx: emptySlot(), ghost: g.b };
  return { idx: g.slot ? g.slot() : -1, ghost: null };
}
// Ghost of the goal's building where it will be placed, with a bouncing arrow.
function drawCoach() {
  if (!S.tutorial || $('#modal').classList.contains('on')) return;
  const { idx, ghost } = coachTarget();
  if (idx < 0) return;
  const bob = Math.sin(performance.now() / 220) * 4;
  const c = slotC(idx);
  if (ghost) {
    ctx.save(); ctx.globalAlpha = 0.35 + 0.15 * Math.sin(performance.now() / 300);
    rr(c.x - 25, c.y - 25, 50, 50, 7); ctx.fillStyle = '#20252c'; ctx.fill();
    ctx.strokeStyle = BD[ghost].col; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
    ctx.translate(c.x, c.y); drawIcon(ghost, BD[ghost].col, performance.now() / 1000, idx, false);
    ctx.restore();
  }
  const y = c.y - 46 + bob;
  ctx.fillStyle = '#f2c14e'; ctx.strokeStyle = '#1b1910'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(c.x, y + 14); ctx.lineTo(c.x - 9, y + 2); ctx.lineTo(c.x - 4, y + 2); ctx.lineTo(c.x - 4, y - 8); ctx.lineTo(c.x + 4, y - 8); ctx.lineTo(c.x + 4, y + 2); ctx.lineTo(c.x + 9, y + 2); ctx.closePath();
  ctx.stroke(); ctx.fill();
  const label = ghost ? (afford(buildCost(ghost, 0)) ? 'Click to build' : 'Builds here') : 'Click';
  ctx.font = '700 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const tw = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(11,13,16,0.85)'; ctx.fillRect(c.x - tw / 2, y - 23, tw, 13);
  ctx.fillStyle = '#f2c14e'; ctx.fillText(label, c.x, y - 13);
}
