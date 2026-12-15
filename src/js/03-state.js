// ---------------------------------------------------------------- state
let S;                          // persistent game state
let Z = [], P = [], FX = [], TXT = [], T = {};   // transient sim objects
let hqGun = { cool: 0, ang: -Math.PI / 2, flash: 0 };
let night = { queue: [], timer: 0, interval: 1, total: 0 };
let econ = null;
let sel = -1, hover = -1;
let shake = 0, nightAmt = 0, breachFlash = 0;
let ammoUsed = 0, ammoUseEMA = 0, histAcc = 0;
let breachAnnounced = [false, false, false, false];
let logLines = [];

function newState(meta) {
  const m = Object.assign({ sector: 1, beacons: 0, earned: 0, evacs: 0, bestWave: 0 }, meta || {});
  m.perks = Object.assign({}, (meta && meta.perks) || {});
  m.life = Object.assign({ kills: 0, bosses: 0, expeditions: 0, cleanWave: false }, (meta && meta.life) || {});
  m.ach = Object.assign({}, (meta && meta.ach) || {});
  m.tips = Object.assign({}, (meta && meta.tips) || {});
  m.dailyBest = Object.assign({}, (meta && meta.dailyBest) || {});
  const st = {
    v: 3,
    res: { scrap: 80, food: 40, ammo: 60, power: 20, intel: 0 },
    slots: Array(25).fill(null),
    survivors: [], nextSid: 1, research: {}, proj: {},
    wave: 1, phase: 'day', dayTimer: 40, dayLen: 40, earlyBonus: 1,
    walls: [0, 0, 0, 0], hqHp: 300,
    goal: 0, hordeDir: -1, mod: 'none', hard: false, autoHorde: false, tutorial: true,
    weather: 'clear', speed: 1, heroCd: {}, heroJoined: {}, expedition: null, victory: false, nightBreached: false,
    daily: null, dailyMods: [], resumeDaily: null,
    hist: { scrap: [], food: [], ammo: [], power: [], intel: [] },
    stats: { kills: 0, wavesCleared: 0, overruns: 0, playTime: 0, early: 0, deaths: 0, bosses: 0 },
    meta: m, sound: false, savedAt: Date.now(),
  };
  st.slots[HQ_SLOT] = { t: 'hq', l: 1 };
  return st;
}
function makeSurvivor(role, name, trait) {
  const used = new Set(S.survivors.map(s => s.name));
  const pool = NAMES.filter(n => !used.has(n));
  const s = {
    id: S.nextSid++, name: name || (pool.length ? pick(pool) : 'Survivor ' + S.nextSid), role: role || 'idle',
    energy: rand(0.75, 1), hp: 100, xp: perk('vets') ? Object.fromEntries(ROLE_ORDER.map(r => [r, 30 * perk('vets') * perk('vets')])) : {},
    trait: trait !== undefined ? trait : (Math.random() < 0.7 ? pick(TRAIT_IDS) : null),
  };
  initSurvivor(s);
  return s;
}
function initSurvivor(s) {
  s.x = CX + rand(-24, 24); s.y = CY + rand(28, 40);
  s.path = []; s.st = 'idle'; s.timer = 0; s.cool = rand(0, 1); s.anim = rand(0, 6); s.ang = 0; s.flash = 0;
  s.spd = 44; s.rt = null; s.hurtT = 0;
  if (!s.xp) s.xp = {};
  if (!(s.hp > 0)) s.hp = 100;
}

