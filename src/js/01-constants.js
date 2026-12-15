// ---------------------------------------------------------------- constants
const W = 960, H = 640, CELL = 60, GRID = 5;
const GX = W / 2 - CELL * GRID / 2, GY = H / 2 - CELL * GRID / 2;
const CX = W / 2, CY = H / 2;
const WALL = { x0: GX - 18, y0: GY - 18, x1: GX + CELL * GRID + 18, y1: GY + CELL * GRID + 18 };
const HQ_SLOT = 12, HQ_MAX = 9, B_MAX = 10;
const SAVE_KEY = 'holdfast_save_v1';
const TAU = Math.PI * 2;
const SIDE_NAME = ['north', 'east', 'south', 'west'];
const SIDE_ANG = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

const RES = ['scrap', 'food', 'ammo', 'power', 'intel'];
const RI = {
  scrap: { name: 'Scrap', c: '#e08a3c', ico: '⚙︎' },
  food:  { name: 'Food',  c: '#5fc46a', ico: '✿' },
  ammo:  { name: 'Ammo',  c: '#d9b44a', ico: '▲' },
  power: { name: 'Power', c: '#47c6e6', ico: 'ϟ' },
  intel: { name: 'Intel', c: '#a983f0', ico: '◈' },
};

const ROLES = {
  idle:   { name: 'Idle',     c: '#9aa3ad', desc: 'Rests near the HQ. Produces nothing.' },
  scav:   { name: 'Scavenge', c: '#f0954a', desc: '+1.0 Scrap/s each. Leaves the walls by day.' },
  farm:   { name: 'Farm',     c: '#62d26f', desc: '+0.7 Food/s each. Works at Farms.' },
  guard:  { name: 'Guard',    c: '#5aa8ff', desc: 'Shoots from the wall: 5 dmg, 1 Ammo/shot. Risky.' },
  repair: { name: 'Repair',   c: '#f5d547', desc: 'Restores 4 HP/s to the weakest wall or the HQ.' },
};
const ROLE_ORDER = ['scav', 'farm', 'guard', 'repair'];

const TRAITS = {
  sharp:     { name: 'Sharpshooter', desc: '+60% guard damage' },
  green:     { name: 'Green Thumb',  desc: '+50% farming' },
  scrounger: { name: 'Scrounger',    desc: '+50% scavenging' },
  hands:     { name: 'Fast Hands',   desc: '+60% repair speed' },
  tireless:  { name: 'Tireless',     desc: 'Tires 40% slower' },
  tough:     { name: 'Tough',        desc: 'Takes half damage' },
  coward:    { name: 'Coward',       desc: '-40% guard damage, never gets hurt' },
};
const TRAIT_IDS = Object.keys(TRAITS);

const STATE_INFO = {
  idle: ['IDLE', 'Idle'], scavOut: ['SCAV', 'Heading out'], scavSearch: ['SCAV', 'Scavenging'],
  scavBack: ['SCAV', 'Hauling loot'], shelter: ['HIDE', 'Sheltering'], toFarm: ['FARM', 'To farm'],
  farm: ['FARM', 'Farming'], toPost: ['GRD', 'To post'], guard: ['GRD', 'Guarding'],
  toRepair: ['REP', 'To repair'], repair: ['REP', 'Repairing'], standby: ['STBY', 'Standby'],
  toRest: ['Zz', 'Tired'], rest: ['Zz', 'Resting'], toHeal: ['INJ', 'Injured'], heal: ['INJ', 'Recovering'], away: ['EXP', 'On expedition'],
};
const WORK_ST = { scavOut: 1, scavSearch: 1, scavBack: 1, toFarm: 1, farm: 1, toPost: 1, guard: 1, toRepair: 1, repair: 1 };

// turret stats: dmg (lvl I), growth per level, range, range per level, cooldown, ammo per shot (flame: per second)
const TURRET = {
  tower:   { dmg: 9,  g: 1.5,  rng: 180, rg: 15, cd: 0.8, ammo: 0.5 },
  shotgun: { dmg: 4,  g: 1.45, rng: 115, rg: 8,  cd: 1.2, ammo: 1, pellets: 5 },
  sniper:  { dmg: 40, g: 1.5,  rng: 300, rg: 20, cd: 2.5, ammo: 1, pierce: true },
  flame:   { dmg: 14, g: 1.45, rng: 92,  rg: 6,  cd: 0,   ammo: 0.4, flame: true },
  tesla:   { dmg: 60, g: 1.45, rng: 150, rg: 8,  cd: 1.5, ammo: 0, power: 2, tesla: true },
};
const BD = {
  scav:    { name: 'Scavenger Post',  cost: { scrap: 30 }, col: '#e08a3c', pw: 0,   abbr: 'SC', hq: 1,
             info: l => `+${f1(0.6 * l)} Scrap/s, +${25 * l}% scavenger yield` },
  farm:    { name: 'Hydroponic Farm', cost: { scrap: 25 }, col: '#5fc46a', pw: 0.3, abbr: 'FM', hq: 1,
             info: l => `+${f1(0.5 * l)} Food/s, +${25 * l}% farmer yield` },
  gen:     { name: 'Generator',       cost: { scrap: 40 }, col: '#47c6e6', pw: 0,   abbr: 'GN', hq: 1,
             info: l => `+${f1(2 * l)} Power/s` },
  tower:   { name: 'Watchtower',      cost: { scrap: 50, ammo: 10 }, col: '#d6dde5', pw: 0.2, abbr: 'WT', hq: 1,
             info: l => `${f1(towerDmg('tower', l))} dmg, range ${Math.round(towerRange('tower', l))}, 0.5 Ammo/shot` },
  barr:    { name: 'Barricade',       cost: { scrap: 35 }, col: '#b08a5e', pw: 0,   abbr: 'BR', hq: 1,
             info: l => `+${150 * l} HP and +${l} armor on the nearest wall side` },
  shop:    { name: 'Ammo Workshop',   cost: { scrap: 60 }, col: '#d9b44a', pw: 0.5, abbr: 'AW', hq: 1,
             info: l => `Presses ${f1(l * (has('press') ? 1.6 : 1))} Scrap into Ammo per second` },
  shelter: { name: 'Shelter',         cost: { scrap: 40, food: 10 }, col: '#c08cf0', pw: 0, abbr: 'SH', hq: 1,
             info: l => `+${3 * l} population cap, faster rest and healing` },
  radio:   { name: 'Radio Tower',     cost: { scrap: 80, power: 15 }, col: '#a983f0', pw: 0.6, abbr: 'RT', hq: 1,
             info: l => `+${f1(0.4 * l)} Intel/s, recruits ${Math.round((1 - Math.pow(0.92, l)) * 100)}% cheaper` },
  store:   { name: 'Storage Depot',   cost: { scrap: 70 }, col: '#8fa3b8', pw: 0,   abbr: 'SD', hq: 1,
             info: l => `+${60 * l}% storage for all resources` },
  shotgun: { name: 'Scattergun',      cost: { scrap: 70, ammo: 15 }, col: '#ff9a5c', pw: 0.2, abbr: 'SG', hq: 2,
             info: l => `5 pellets x ${f1(towerDmg('shotgun', l))} dmg, short range ${Math.round(towerRange('shotgun', l))}` },
  sniper:  { name: 'Sniper Nest',     cost: { scrap: 90, ammo: 10 }, col: '#7fd4ff', pw: 0.3, abbr: 'SN', hq: 2,
             info: l => `${f1(towerDmg('sniper', l))} armor-piercing dmg, range ${Math.round(towerRange('sniper', l))}, targets the toughest` },
  flame:   { name: 'Flame Turret',    cost: { scrap: 110, power: 20 }, col: '#ff5a3c', pw: 0.5, abbr: 'FT', hq: 3,
             info: l => `${f1(towerDmg('flame', l))} dmg/s to everything in a cone, range ${Math.round(towerRange('flame', l))}` },
  tesla:   { name: 'Tesla Coil',      cost: { scrap: 600, power: 200 }, col: '#9ef0ff', pw: 1.2, abbr: 'TC', hq: 5,
             info: l => `Lightning arcs through ${teslaChain(l)} zombies for ${f1(towerDmg('tesla', l))} dmg, ignores armor, ${TURRET.tesla.power * l} Power/shot, no Ammo` },
};
const BUILD_ORDER = ['scav', 'farm', 'gen', 'tower', 'barr', 'shop', 'shelter', 'radio', 'store', 'shotgun', 'sniper', 'flame', 'tesla'];
const BUILD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 't'];

const ZT = {
  shambler: { name: 'Shambler', hp: 20,  spd: 23, dps: 4,  r: 7,   col: '#7fae4e', drop: 1 },
  runner:   { name: 'Runner',   hp: 12,  spd: 46, dps: 3,  r: 5.5, col: '#cbdc8c', drop: 1 },
  bloater:  { name: 'Bloater',  hp: 45,  spd: 17, dps: 0,  r: 11,  col: '#a768d0', drop: 3, burst: 60 },
  brute:    { name: 'Brute',    hp: 140, spd: 14, dps: 16, r: 12,  col: '#9a3a30', drop: 8, armor: 3 },
  crawler:  { name: 'Crawler',  hp: 16,  spd: 34, dps: 3,  r: 5,   col: '#8a9a6a', drop: 1, dodge: 0.5 },
  spitter:  { name: 'Spitter',  hp: 18,  spd: 20, dps: 0,  r: 7,   col: '#c8d94a', drop: 2, ranged: true, spit: 9 },
  screamer: { name: 'Screamer', hp: 30,  spd: 19, dps: 2,  r: 8,   col: '#e05a8a', drop: 3, aura: 75 },
  behemoth: { name: 'Behemoth', hp: 520, spd: 9,  dps: 26, r: 19,  col: '#5a2d6e', drop: 40, armor: 4, boss: true },
};

const RS = [
  { id: 'routes',     tier: 1, cost: 15, req: [], name: 'Scavenging Routes', desc: '+30% Scrap production' },
  { id: 'hydro',      tier: 1, cost: 15, req: [], name: 'Hydroponics II',    desc: '+30% Food production' },
  { id: 'ballistics', tier: 1, cost: 20, req: [], name: 'Ballistics',        desc: '+30% turret, guard and HQ damage' },
  { id: 'walls',      tier: 1, cost: 20, req: [], name: 'Reinforced Walls',  desc: '+40% wall HP on every side' },
  { id: 'rations',    tier: 2, cost: 40, req: ['hydro'],      name: 'Efficient Rations', desc: 'Survivors eat 30% less' },
  { id: 'press',      tier: 2, cost: 40, req: ['routes'],     name: 'Ammo Press',        desc: '+60% workshop output' },
  { id: 'optics',     tier: 2, cost: 45, req: ['ballistics'], name: 'Night Optics',      desc: '+20% turret range' },
  { id: 'autorepair', tier: 2, cost: 45, req: ['walls'],      name: 'Auto-Repair',       desc: 'Walls regenerate 1% per second by day' },
  { id: 'medicine',   tier: 2, cost: 35, req: [],             name: 'Field Medicine',    desc: 'Rest 2x faster, tire 25% slower' },
  { id: 'signal',     tier: 3, cost: 80, req: ['medicine'],   name: 'Signal Boost',      desc: 'A free survivor arrives after each cleared wave' },
  { id: 'incendiary', tier: 3, cost: 90, req: ['ballistics', 'press'], name: 'Incendiary Rounds', desc: '+60% dmg vs Brutes and Behemoths, Watchtower shots splash' },
  { id: 'offline',    tier: 3, cost: 70, req: ['routes'],     name: 'Offline Logistics', desc: 'Offline efficiency 50% to 80%' },
  { id: 'fortress',   tier: 4, cost: 200, req: ['autorepair'],           name: 'Fortress Doctrine',     desc: '+50% wall HP, +3 armor on every side' },
  { id: 'mechanized', tier: 4, cost: 220, req: ['offline', 'press'],     name: 'Mechanized Salvage',    desc: 'Scavengers +50%, Scavenger Posts produce 2x' },
  { id: 'artillery',  tier: 4, cost: 250, req: ['optics', 'incendiary'], name: 'Artillery Doctrine',    desc: 'Turrets fire 25% faster and hit 25% harder' },
  { id: 'biotech',    tier: 4, cost: 200, req: ['rations'],              name: 'Gene-Spliced Crops',    desc: '+50% Food production' },
  { id: 'triage',     tier: 4, cost: 180, req: ['signal'],               name: 'Trauma Surgery',        desc: 'Injured survivors heal 3x faster, death chance halved' },
];
const RSMAP = Object.fromEntries(RS.map(r => [r.id, r]));

const PERKS = [
  { id: 'prod',    name: 'Salvage Network',  max: 10, cost: l => 1 + l, desc: l => `+${10 * l}% all production` },
  { id: 'dmg',     name: 'Veteran Arsenal',  max: 10, cost: l => 1 + l, desc: l => `+${8 * l}% all damage` },
  { id: 'walls',   name: 'Prefab Walls',     max: 5,  cost: l => 1 + l, desc: l => `+${15 * l}% wall HP` },
  { id: 'start',   name: 'Supply Cache',     max: 5,  cost: () => 2,    desc: l => `Start each sector with +${100 * l} Scrap, +${50 * l} Food, +${50 * l} Ammo` },
  { id: 'caravan', name: 'Survivor Caravan', max: 3,  cost: l => 3 * (l + 1), desc: l => `Start each sector with +${l} survivor${l === 1 ? '' : 's'}` },
  { id: 'watch',   name: 'Long Watch',       max: 4,  cost: l => 2 + l, desc: l => `Offline cap +${2 * l}h, offline efficiency +${5 * l}%` },
  { id: 'notes',   name: 'Field Notes',      max: 1,  cost: () => 8,    desc: () => 'Start each sector with all Tier I research done' },
  { id: 'store',   name: 'Deep Storage',     max: 4,  cost: l => 2 + l, desc: l => `+${25 * l}% storage for all resources` },
  { id: 'vets',    name: 'Veteran Recruits', max: 3,  cost: l => 3 + 2 * l, desc: l => `New survivors start at job level ${l} in every job` },
  { id: 'hqstart', name: 'Forward Base',     max: 2,  cost: l => 6 + 4 * l, desc: l => `Start each sector with the Command Post at level ${roman(l + 1)}` },
  { id: 'amp',     name: 'Beacon Amplifier', max: 5,  cost: l => 3 + l, desc: l => `+${10 * l}% Beacons from evacuating` },
];
// Repeatable late-game Intel projects (unlock after any Tier IV research; reset on evacuation)
const PROJECTS = [
  { id: 'drills',  name: 'Weapon Drills',   desc: l => `+${6 * l}% all damage` },
  { id: 'masonry', name: 'Masonry Crews',   desc: l => `+${6 * l}% wall HP` },
  { id: 'logist',  name: 'Supply Logistics', desc: l => `+${6 * l}% all production` },
];
function projectCost(l) { return Math.ceil(300 * Math.pow(1.35, l)); }
const PERKMAP = Object.fromEntries(PERKS.map(p => [p.id, p]));

const MODS = {
  none:  { name: 'Quiet Sector',     desc: 'No special conditions.' },
  toxic: { name: 'Toxic Rain',       desc: 'Food production -20%.' },
  rich:  { name: 'Scrap-Rich Ruins', desc: 'Scrap production +30%.' },
  blood: { name: 'Blood Moon',       desc: 'Zombies move 20% faster, kill drops +50%.' },
  iron:  { name: 'Ironclad Dead',    desc: 'Brutes appear from wave 3, wave Intel +25%.' },
  long:  { name: 'Long Nights',      desc: 'Days are 25% shorter, wave rewards +30%.' },
  grid:  { name: 'Old Power Grid',   desc: 'Power production +50%.' },
  calm:  { name: 'Calm Sector',      desc: 'Zombies have 10% less HP, production -10%.' },
};

const NAMES = ['Mara', 'Theo', 'Juno', 'Ravi', 'Ines', 'Cole', 'Nadia', 'Booker', 'Yuki', 'Silas', 'Pia', 'Dante',
  'Odette', 'Ezra', 'Lena', 'Marcus', 'Wren', 'Hollis', 'Tamsin', 'Kofi', 'Rosa', 'Idris', 'Vera', 'Abel',
  'Greer', 'Otto', 'Sana', 'Lucan', 'Fern', 'Bram', 'Cass', 'Mika', 'Noor', 'Rufus', 'Tove', 'Zane'];

const tabSel = t => `.tab[data-tab="${t}"]`;
const buildHL = t => tab !== 'build' ? tabSel('build') : `[data-act="build"][data-arg="${t}"]`;
const GOALS = [
  { text: 'Build a Scavenger Post', done: () => lv('scav') > 0, reward: { scrap: 15 }, b: 'scav', hl: () => buildHL('scav') },
  { text: 'Assign your idle survivor to Guard', done: () => roleCount('guard') > 0, reward: { ammo: 15 },
    hl: () => tab !== 'surv' ? tabSel('surv') : '[data-act="roleAdd"][data-arg="guard"]' },
  { text: 'Build a Watchtower', done: () => lv('tower') > 0, reward: { scrap: 20 }, b: 'tower', hl: () => buildHL('tower') },
  { text: 'Survive the first horde (or trigger it early)', done: () => S.wave >= 2, reward: { food: 20 }, hl: () => S.phase === 'day' ? '#btnEarly' : null },
  { text: 'Build a Generator for Power', done: () => lv('gen') > 0, reward: { scrap: 25 }, b: 'gen', hl: () => buildHL('gen') },
  { text: 'Build a Radio Tower to gather Intel', done: () => lv('radio') > 0, reward: { intel: 10 }, b: 'radio', hl: () => buildHL('radio') },
  { text: 'Complete any research', done: () => Object.keys(S.research).length > 0, reward: { scrap: 30 },
    hl: () => tab !== 'research' ? tabSel('research') : '[data-act="research"]:not(:disabled)' },
  { text: 'Select a building on the map and upgrade it to level II', done: () => S.slots.some((b, i) => b && i !== HQ_SLOT && b.l >= 2), reward: { scrap: 30 },
    hl: () => (sel >= 0 && sel !== HQ_SLOT && S.slots[sel] && tab === 'build') ? '[data-act="upgrade"]' : '#cv',
    slot: () => S.slots.findIndex((b, i) => b && i !== HQ_SLOT) },
  { text: 'Recruit a new survivor', done: () => S.survivors.length >= 4 + perk('caravan'), reward: { food: 25 },
    hl: () => tab !== 'surv' ? tabSel('surv') : '[data-act="recruit"]' },
  { text: 'Select the Command Post and upgrade it', done: () => hqL() >= 2, reward: { scrap: 60 },
    hl: () => (sel === HQ_SLOT && tab === 'build') ? '[data-act="upgrade"]' : '#cv', slot: () => HQ_SLOT },
  { text: 'Build a Sniper Nest to counter armored zombies', done: () => lv('sniper') > 0, reward: { intel: 15 }, b: 'sniper', hl: () => buildHL('sniper') },
  { text: 'Survive the boss night on wave 5', done: () => S.wave >= 6, reward: { intel: 30 }, hl: () => null },
  { text: 'Clear wave 10 to unlock Evacuation', done: () => S.wave >= 11, reward: { scrap: 150 }, hl: () => null },
  { text: 'Clear wave 25', done: () => S.wave >= 26, reward: { scrap: 500, intel: 60 }, hl: () => null },
  { text: 'Build a Tesla Coil (needs Command Post V)', done: () => lv('tesla') > 0, reward: { power: 300, intel: 100 }, b: 'tesla', hl: () => buildHL('tesla') },
  { text: 'Fund a Field Project in the Research tab', done: () => projTotal() > 0, reward: { intel: 150 },
    hl: () => tab !== 'research' ? tabSel('research') : '[data-act="project"]:not(:disabled)' },
  { text: 'Clear wave 30', done: () => S.wave >= 31, reward: { scrap: 2000, intel: 200 }, hl: () => null },
  { text: 'Clear wave 40', done: () => S.wave >= 41, reward: { scrap: 6000, intel: 500 }, hl: () => null },
  { text: 'Clear wave 50 to secure the sector', done: () => S.wave >= 51, reward: { intel: 200 }, hl: () => null },
];

