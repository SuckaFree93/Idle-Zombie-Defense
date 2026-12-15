// ---------------------------------------------------------------- release safety: prefs, backups, tabs, crashes, updates
const GAME_VERSION = '3.2.0';
const PREFS_KEY = 'holdfast_prefs_v1';
const BAK_KEY = SAVE_KEY + '_bak';
const BAD_KEY = SAVE_KEY + '_unreadable';
const VOLUMES = [1, 0.75, 0.5, 0.25];

// Device settings live apart from the save, so they don't travel with save codes.
const PREFS = (() => {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}; } catch (e) { p = {}; }
  let sysReduce = false;
  try { sysReduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* no matchMedia */ }
  return {
    reduceMotion: typeof p.reduceMotion === 'boolean' ? p.reduceMotion : sysReduce,
    vol: VOLUMES.includes(p.vol) ? p.vol : 0.75,
    music: typeof p.music === 'boolean' ? p.music : true,
  };
})();
function savePrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify(PREFS)); } catch (e) { /* storage unavailable */ } }
function motionK() { return PREFS.reduceMotion ? 0 : 1; }

// Last wall-clock time the game actually simulated. Saves stamp this, not "now",
// so a save written from a hidden (paused) tab doesn't swallow offline progress.
let lastLiveAt = Date.now();
let saveWarnAt = 0, lastBakAt = 0, tabLocked = false, overrunStreak = 0;

function writeSave(loud) {
  if (tabLocked) return false;
  const key = S.daily ? DAILY_KEY : SAVE_KEY;
  try {
    const data = serialize();
    localStorage.setItem(key, data);
    const now = Date.now();
    if (!S.daily && now - lastBakAt > 60000) { lastBakAt = now; localStorage.setItem(BAK_KEY, data); }
    return true;
  } catch (e) {
    const now = Date.now();
    if (loud || now - saveWarnAt > 60000) { saveWarnAt = now; toast('Saving failed: browser storage is full or blocked. Export a save code from the Sector tab.', 'warn'); }
    return false;
  }
}

// Load the main save. A save that exists but can't be read is kept aside, never overwritten.
function loadMainSave() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return { st: null, note: null }; }
  if (!raw) return { st: null, note: null };
  let st = null;
  try { st = hydrate(JSON.parse(raw)); } catch (e) { st = null; }
  if (st) return { st, note: null };
  try { if (!localStorage.getItem(BAD_KEY)) localStorage.setItem(BAD_KEY, raw); } catch (e) { /* storage full */ }
  const bak = loadSave(BAK_KEY);
  return { st: bak, note: bak ? 'backup' : 'lost' };
}
function showSaveRecovery(note) {
  const body = note === 'backup'
    ? '<p>Your save could not be read, so HOLDFAST loaded the automatic backup from up to a minute earlier.</p>'
    : '<p>Your save could not be read and no backup was found, so a new compound was started.</p>';
  showModal('Save recovered', body + '<p>The unreadable save was kept in this browser. If you report the problem, use the button below to copy it.</p>',
    [{ label: 'Copy unreadable save', cls: '', fn: () => { copyText(localStorage.getItem(BAD_KEY) || ''); return false; } }, { label: 'Continue', cls: 'pri' }]);
}
function copyText(txt) {
  const done = ok => toast(ok ? 'Copied' : 'Copy blocked by the browser', ok ? 'good' : 'warn');
  try { navigator.clipboard.writeText(txt).then(() => done(true), () => done(false)); } catch (e) { done(false); }
}

// Save when the page is hidden or closed, so nothing between auto-saves is lost.
function setupLifecycle() {
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else lastT = performance.now(); });
  window.addEventListener('pagehide', () => save());
}

// Only one tab may own the save. A newly opened tab takes over; the older one saves and pauses.
const TAB_ID = Math.random().toString(36).slice(2);
let tabChan = null;
function setupTabGuard() {
  try { tabChan = new BroadcastChannel('holdfast'); } catch (e) { return; }
  tabChan.onmessage = e => {
    const m = e.data || {};
    if (m.from === TAB_ID) return;
    if (m.t === 'hello' && !tabLocked) {
      save(); tabLocked = true;
      tabChan.postMessage({ t: 'yield', from: TAB_ID, to: m.from });
      showModal('Playing in another tab', '<p>HOLDFAST was opened in another tab or window. This one is paused so the two don\'t overwrite each other\'s progress.</p>',
        [{ label: 'Play here instead', cls: 'pri', fn: () => { location.reload(); return false; } }]);
    } else if (m.t === 'yield' && m.to === TAB_ID) {
      // The other tab just saved newer progress than we loaded: reload once to pick it up.
      let last = 0;
      try { last = +sessionStorage.getItem('hf_tab_reload') || 0; sessionStorage.setItem('hf_tab_reload', String(Date.now())); } catch (er) { /* no session storage */ }
      if (Date.now() - last > 10000) { tabLocked = true; location.reload(); }
    }
  };
  tabChan.postMessage({ t: 'hello', from: TAB_ID });
}

// If something throws, keep the loop alive and offer the player their save code.
let crashShown = false;
function reportCrash(err) {
  if (crashShown) return;
  crashShown = true;
  try { console.error(err); } catch (e) { /* no console */ }
  let code = '';
  try { code = encodeSave(); } catch (e) { try { code = 'HF2:' + btoa(localStorage.getItem(SAVE_KEY) || ''); } catch (e2) { code = ''; } }
  const msg = String((err && (err.message || err.reason)) || err || 'Unknown error').slice(0, 200);
  try {
    showModal('Something went wrong', `<p>HOLDFAST hit an unexpected error. Your progress up to the last auto-save is safe. Copy your save code as a backup, then reload.</p>
      <p class="sub">${esc(msg)} (v${GAME_VERSION})</p><textarea readonly>${esc(code)}</textarea>`,
      [{ label: 'Copy save code', cls: '', fn: () => { copyText(code); return false; } }, { label: 'Keep playing', cls: '' }, { label: 'Reload', cls: 'pri', fn: () => { location.reload(); return false; } }]);
  } catch (e) { /* UI itself is broken */ }
}
window.addEventListener('error', e => reportCrash(e.error || e.message));
window.addEventListener('unhandledrejection', e => reportCrash(e.reason));

// A new deploy activated: offer a one-click reload.
function setupUpdatePrompt() {
  try {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const b = $('#btnUpdate'); if (!b) return;
      b.style.display = '';
      toast('A new version of HOLDFAST is ready. Click Update to reload.', 'good');
    });
    $('#btnUpdate').addEventListener('click', () => { save(); location.reload(); });
  } catch (e) { /* service workers unavailable */ }
}

// Audio master volume.
let masterGain = null;
function audioOut(A) {
  if (!masterGain || masterGain.context !== A) {
    masterGain = A.createGain();
    const comp = A.createDynamicsCompressor();      // glue the layered voices and stop clipping in big fights
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    masterGain.connect(comp); comp.connect(A.destination);
  }
  masterGain.gain.value = PREFS.vol;
  return masterGain;
}
