// ---------------------------------------------------------------- v3 content: weather, heroes, expeditions, daily mods, achievements
const DAILY_KEY = 'holdfast_daily_v1';
const SPEEDS = [1, 2, 4];

const WEATHER = {
  clear: { name: 'Clear',    icon: '☀', desc: 'No effects.' },
  rain:  { name: 'Rain',     icon: '☔', desc: 'Food +20%, zombies 10% slower.' },
  fog:   { name: 'Fog',      icon: '☁', desc: 'Turret range -25%.' },
  storm: { name: 'Storm',    icon: '⚡', desc: 'Generators -30%. Lightning strikes zombies at night.' },
  heat:  { name: 'Heatwave', icon: '♨', desc: 'Survivors eat 50% more, scavengers +20%.' },
};
const WEATHER_ODDS = [['clear', 40], ['rain', 20], ['fog', 15], ['storm', 12], ['heat', 13]];

const HEROES = {
  reyes:  { name: 'Sgt. Reyes', role: 'guard',  trait: 'sharp',     ability: 'Barrage',       key: 'z', cd: 90,  wave: 5,
            desc: 'All turrets and guards fire twice as fast for 10 seconds.' },
  okafor: { name: 'Dr. Okafor', role: 'repair', trait: 'hands',     ability: 'Field Surgery', key: 'x', cd: 120, wave: 10,
            desc: 'Fully heals every survivor and restores 25% of every wall side and the HQ.' },
  rook:   { name: 'Rook',       role: 'scav',   trait: 'scrounger', ability: 'Flashbang',     key: 'c', cd: 100, wave: 15,
            desc: 'Stuns every zombie on the map for 5 seconds.' },
};
const HERO_IDS = Object.keys(HEROES);

const EXPEDITIONS = {
  mall:     { name: 'Ruined Mall',        time: 120, risk: 0.15, desc: 'Scrap and Ammo.',
              loot: n => ({ scrap: 60 + 25 * n, ammo: 30 + 10 * n }) },
  hospital: { name: 'Abandoned Hospital', time: 180, risk: 0.20, desc: 'Food and Intel. Survivors who return unhurt come back fully healed.',
              loot: n => ({ food: 80 + 30 * n, intel: 10 + 4 * n }) },
  depot:    { name: 'Military Depot',     time: 240, risk: 0.30, desc: 'Lots of Ammo, and an 8% chance of a Beacon relic.',
              loot: n => ({ ammo: 120 + 35 * n, scrap: 40 + 15 * n }), relic: 0.08 },
};
const TEAM_MULT = [0, 1, 1.7, 2.3];

const DAILY_MODS = {
  brutes: { name: 'Brute Force', desc: 'Twice as many Brutes, starting from wave 3.' },
  glass:  { name: 'Glass Walls', desc: 'Walls have 50% HP.' },
  famine: { name: 'Famine',      desc: 'Food production -40%.' },
  swarm:  { name: 'Swarm',       desc: '+50% zombies with 30% less HP.' },
  rich:   { name: 'Stockpile',   desc: 'Start with +300 Scrap and +150 Ammo.' },
  short:  { name: 'Short Days',  desc: 'Days are 40% shorter.' },
  sharp:  { name: 'Marksmen',    desc: 'Turrets deal +40% damage.' },
  fog:    { name: 'Eternal Fog', desc: 'Fog every day.' },
};

const ACH = [
  { id: 'blood',  name: 'First Blood',         desc: 'Destroy a zombie',                        check: () => life().kills >= 1 },
  { id: 'k100',   name: 'Exterminator',        desc: 'Destroy 100 zombies',                     check: () => life().kills >= 100 },
  { id: 'k1000',  name: 'Undertaker',          desc: 'Destroy 1,000 zombies',                   check: () => life().kills >= 1000 },
  { id: 'w10',    name: 'Holding Out',         desc: 'Clear wave 10',                           check: () => S.meta.bestWave >= 10 },
  { id: 'w25',    name: 'Veteran Commander',   desc: 'Clear wave 25',                           check: () => S.meta.bestWave >= 25 },
  { id: 'w50',    name: 'Sector Secured',      desc: 'Clear wave 50',                           check: () => S.meta.bestWave >= 50 },
  { id: 'boss',   name: 'Giant Slayer',        desc: 'Destroy a Behemoth',                      check: () => life().bosses >= 1 },
  { id: 'boss10', name: 'Titan Hunter',        desc: 'Destroy 10 Behemoths',                    check: () => life().bosses >= 10 },
  { id: 'clean',  name: 'Not One Step Back',   desc: 'Clear wave 10 or later without a breach', check: () => !!life().cleanWave },
  { id: 'evac',   name: 'Exodus',              desc: 'Evacuate to a new sector',                check: () => S.meta.evacs >= 1 },
  { id: 'hard',   name: 'Iron Will',           desc: 'Clear wave 10 in Hard mode',              check: () => S.hard && S.wave >= 11 },
  { id: 'pop20',  name: 'Town Builder',        desc: 'Have 20 survivors',                       check: () => S.survivors.length >= 20 },
  { id: 'master', name: 'Master of the Trade', desc: 'Get a survivor to job level 10',          check: () => S.survivors.some(s => ROLE_ORDER.some(r => jobLv(s, r) >= 10)) },
  { id: 'maxb',   name: 'Peak Engineering',    desc: 'Upgrade a building to level X',           check: () => S.slots.some(b => b && b.t !== 'hq' && b.l >= 10) },
  { id: 'allres', name: 'Think Tank',          desc: 'Complete every research',                 check: () => RS.every(r => has(r.id)) },
  { id: 'exp3',   name: 'Into the Wastes',     desc: 'Complete 3 expeditions',                  check: () => life().expeditions >= 3 },
  { id: 'heroes', name: 'Assemble',            desc: 'Have all three heroes at once',           check: () => HERO_IDS.every(h => S.survivors.some(s => s.hero === h)) },
  { id: 'daily',  name: 'Daily Grind',         desc: 'Clear wave 10 in a daily challenge',      check: () => Object.values(S.meta.dailyBest || {}).some(v => v >= 10) },
];
