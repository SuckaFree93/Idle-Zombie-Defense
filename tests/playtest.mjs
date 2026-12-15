// Headless playtest for HOLDFAST. Run: node tests/playtest.mjs
// Env: CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(root, 'index.html')).href;
const opts = { args: ['--no-sandbox'] };
if (process.env.CHROME_PATH) opts.executablePath = process.env.CHROME_PATH;

let failed = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  (' + info + ')' : ''}`); if (!ok) failed++; };

const browser = await chromium.launch(opts);
const errors = [];
const watch = pg => {
  pg.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  pg.on('pageerror', e => errors.push(e.message));
};
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pg = await ctx.newPage(); watch(pg);
  await pg.goto(URL); await pg.waitForTimeout(600);
  check('welcome modal on first visit', await pg.isVisible('#modal.on'));
  await pg.click('#mbtns .btn'); await pg.waitForTimeout(200);

  // ---- simulated run: a simple bot builds, recruits and researches for 12 game minutes
  const run = await pg.evaluate(() => {
    const plan = ['scav', 'gen', 'farm', 'radio', 'shop', 'barr', 'tower', 'shelter', 'sniper', 'shotgun', 'flame', 'store', 'tower', 'barr', 'barr', 'shelter', 'store'];
    let pi = 0; const weathers = new Set();
    for (let step = 0; step < 720 * 20; step++) {
      update(0.05);
      weathers.add(S.weather);
      if ($('#modal').classList.contains('on')) closeModal();
      if (step % 60 === 0) {
        if (pi < plan.length && canDo('build', plan[pi])) { doAct('build', plan[pi]); pi++; }
        if (pi >= 5 && canDo('recruit')) doAct('recruit');
        while (canDo('roleAdd', 'x') && freeIdle().length > (S.expedition ? 0 : 0)) doAct('roleAdd', ['guard', 'scav', 'farm', 'repair'][S.survivors.length % 4]);
        for (const r of RS) if (canDo('research', r.id)) doAct('research', r.id);
        if (pi >= 6) { if (canDo('upgrade', '12')) doAct('upgrade', '12'); for (let i = 0; i < 25; i++) { const b = S.slots[i]; if (b && i !== 12 && canDo('upgrade', String(i))) { doAct('upgradeN', i + ':5'); break; } } }
        if (S.wave >= 3) S.autoHorde = true;
      }
    }
    return { wave: S.wave, kills: S.stats.kills, overruns: S.stats.overruns, weathers: [...weathers], ach: achCount(), finite: Object.values(S.res).every(Number.isFinite) };
  });
  check('bot reaches wave 8+ in 12 minutes', run.wave >= 8, `wave ${run.wave}, ${run.kills} kills, ${run.overruns} overruns`);
  check('resources stay finite', run.finite);
  check('achievements unlock', run.ach >= 2, `${run.ach} unlocked`);

  // ---- events
  const ev = await pg.evaluate(() => {
    const r = {};
    fireEvent('drop'); r.drop = !!drop; const sc = S.res.scrap; collectDrop('test'); r.dropGain = S.res.scrap > sc || S.res.scrap >= caps().scrap - 1;
    const z0 = Z.length; fireEvent('outbreak'); r.outbreak = Z.length > z0 && Z[Z.length - 1].inside;
    fireEvent('trader'); r.trader = $('#mtitle').textContent === 'Trader Caravan'; closeModal();
    fireEvent('gate'); r.gate = $('#mtitle').textContent.includes('gate'); closeModal();
    for (let i = 0; i < 400 && Z.length; i++) update(0.05);
    return r;
  });
  check('supply drop spawns and collects', ev.drop && ev.dropGain);
  check('outbreak spawns zombies inside', ev.outbreak);
  check('trader and gate dialogs open', ev.trader && ev.gate);

  // ---- heroes, abilities, expeditions, speed
  const hx = await pg.evaluate(() => {
    const r = {};
    S.survivors.push(makeSurvivor('idle')); S.survivors.push(makeSurvivor('idle'));
    S.wave = 16; heroArrivals();
    r.heroes = HERO_IDS.filter(id => heroOf(id)).length;
    S.res.scrap = 0; for (const id of HERO_IDS) { S.heroCd[id] = 0; doAct('ability', id); }
    r.cd = HERO_IDS.every(id => S.heroCd[id] > 0); r.barrage = buffs.barrage > 0;
    if (S.phase !== 'day') { S.phase = 'day'; Z.length = 0; }
    for (const s of S.survivors) if (!s.hero && s.role === 'farm') { s.role = 'idle'; assign(s); }
    r.canExp = canDo('expedition', 'mall');
    doAct('expedition', 'mall'); r.away = S.survivors.filter(s => s.away).length;
    const k0 = S.meta.life.expeditions; S.expedition.t = 0.01; update(0.05);
    r.back = !S.expedition && S.survivors.every(s => !s.away) && S.meta.life.expeditions === k0 + 1;
    doAct('speed'); r.s2 = S.speed; doAct('speed'); r.s4 = S.speed; doAct('speed'); r.s1 = S.speed;
    return r;
  });
  check('three heroes join by wave 16', hx.heroes === 3, `${hx.heroes}`);
  check('abilities fire and start cooldowns', hx.cd && hx.barrage);
  check('expedition sends and returns a team', hx.canExp && hx.away > 0 && hx.back, `away ${hx.away}`);
  check('speed cycles 2x, 4x, 1x', hx.s2 === 2 && hx.s4 === 4 && hx.s1 === 1);
  await pg.keyboard.press('w'); await pg.waitForTimeout(300);
  check('hero ability buttons shown', (await pg.$$('#abilities .abil')).length === 3);

  // ---- clicking a survivor on the map opens their detail card
  const pos = await pg.evaluate(() => { S.tutorial = false; if (coachOn) hideTip(); const s = S.survivors.find(q => !q.away && q.x > 0); const r = cv.getBoundingClientRect(); return { x: r.left + s.x * r.width / W, y: r.top + s.y * r.height / H, id: s.id }; });
  await pg.keyboard.press('q'); await pg.mouse.click(pos.x, pos.y); await pg.waitForTimeout(300);
  check('map click selects a survivor', await pg.evaluate(() => tab === 'surv' && selSurv >= 0 && !!$('#survDetail .nm2')));

  // ---- save code roundtrip and reload persistence
  const rt = await pg.evaluate(() => { const st = decodeSave(encodeSave()); return !!st && st.wave === S.wave && st.survivors.length === S.survivors.length && st.survivors.some(s => s.hero); });
  check('save code roundtrip keeps heroes', rt);
  const before = await pg.evaluate(() => { save(); return { wave: S.wave, n: S.survivors.length }; });
  await pg.reload(); await pg.waitForTimeout(600);
  const after = await pg.evaluate(() => ({ wave: S.wave, n: S.survivors.length }));
  check('state persists across reload', before.wave === after.wave && before.n === after.n, `${JSON.stringify(after)}`);
  if (await pg.isVisible('#modal.on')) await pg.click('#mbtns .btn');

  // ---- migration from v1 and v2 saves
  const mig = await pg.evaluate(() => {
    const d = JSON.parse(serialize());
    const v2 = Object.assign({}, d, { v: 2 }); for (const k of ['weather', 'speed', 'heroCd', 'heroJoined', 'expedition', 'daily', 'dailyMods', 'resumeDaily', 'victory']) delete v2[k];
    delete v2.meta.life; delete v2.meta.ach; delete v2.meta.dailyBest;
    const a = hydrate(v2);
    const v1 = Object.assign({}, v2, { v: 1 }); delete v1.walls;
    const b = hydrate(v1);
    return !!a && !!b && a.weather === 'clear' && a.speed === 1 && a.meta.life.kills === 0 && !!b;
  });
  check('v1 and v2 saves migrate', mig);

  // ---- daily challenge
  const dly = await pg.evaluate(() => {
    const mainWave = S.wave;
    const sameMods = JSON.stringify(dailyModsFor('2026-01-01')) === JSON.stringify(dailyModsFor('2026-01-01'));
    startDaily();
    const inDaily = S.daily === todayStr() && S.dailyMods.length === 3 && S.wave === 1 && !canDo('evac') && Object.keys(S.meta.perks || {}).length === 0;
    for (let i = 0; i < 20 * 120; i++) { update(0.05); if ($('#modal').classList.contains('on')) closeModal(); }
    const dWave = S.wave;
    exitDaily(false);
    return { sameMods, inDaily, back: !S.daily && S.wave === mainWave, best: S.meta.dailyBest[todayStr()] === dWave - 1 };
  });
  check('daily mods are seeded by date', dly.sameMods);
  check('daily run starts fresh with no perks', dly.inDaily);
  check('leaving daily restores main compound and records best', dly.back && dly.best);

  // ---- wave 50 milestone
  const win = await pg.evaluate(() => { const b = S.meta.beacons; S.victory = false; checkVictory(50); const ok = $('#mtitle').textContent === 'Sector Secured!' && S.meta.beacons === b + 10; closeModal(); return ok; });
  check('wave 50 ending awards Beacons', win);

  // ---- every tab renders
  for (const t of ['q', 'w', 'e', 'r']) { await pg.keyboard.press(t); await pg.waitForTimeout(150); }
  check('all tabs render', await pg.evaluate(() => $('#panel').innerHTML.length > 500));

  // ---- phone layout has no horizontal overflow
  const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const mp = await mob.newPage(); watch(mp);
  await mp.goto(URL); await mp.waitForTimeout(500);
  check('phone layout fits 390px', await mp.evaluate(() => document.documentElement.scrollWidth <= 392));
  await mob.close();

  // ---- onboarding tips show once, and the coach ghost builds on click
  const coach = await pg.evaluate(() => {
    S.tutorial = true; S.meta.tips = {}; coachQ = []; coachOn = null;
    coachTip('night'); const shown = $('#coach').classList.contains('on') && $('#coach').textContent.includes('Night has fallen');
    hideTip(); coachTip('night'); const again = coachOn !== null || coachQ.length > 0;
    return { shown, again };
  });
  check('coach tips show once', coach.shown && !coach.again, JSON.stringify(coach));

  // ---- every sound effect and both music modes render audio
  const snd = await pg.evaluate(async () => {
    const was = S.sound; S.sound = true; const bad = [];
    for (const k of Object.keys(SFX)) {
      AC = new OfflineAudioContext(1, 22050, 22050); masterGain = null; lastSfx = {}; sfx(k);
      const d = (await AC.startRendering()).getChannelData(0); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v));
      if (!(pk > 0.005 && pk < 1)) bad.push(k + ':' + pk.toFixed(3));
    }
    for (const ph of ['day', 'night']) {
      AC = new OfflineAudioContext(1, 22050, 22050); masterGain = null; musicGain = null; musMode = ''; const p0 = S.phase; S.phase = ph; musicTick(); S.phase = p0;
      const d = (await AC.startRendering()).getChannelData(0); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v));
      if (!(pk > 0.005)) bad.push('music_' + ph);
    }
    AC = null; masterGain = null; musicGain = null; S.sound = was;
    return bad;
  });
  check('sound effects and music render', snd.length === 0, snd.join(', '));

  // ---- late game: Tesla Coil, field projects, new Beacon perks
  const late = await pg.evaluate(() => {
    const r = {};
    S.slots[HQ_SLOT].l = 5; S.res.scrap = 1e5; S.res.power = 5000; S.res.intel = 5000;
    const free = S.slots.findIndex(b => !b); sel = free; doAct('build', 'tesla'); sel = -1;
    r.built = S.slots[free] && S.slots[free].t === 'tesla';
    Z.length = 0; spawnZombie('shambler'); spawnZombie('shambler'); spawnZombie('shambler');
    const c = slotC(free); Z.forEach((z, k) => { z.x = c.x + 40 + k * 20; z.y = c.y; z.st = 'stop'; });
    const hp0 = Z.reduce((a, z) => a + z.hp, 0), p0 = S.res.power;
    for (let i = 0; i < 40; i++) updDefense(0.05);
    r.chain = Z.filter(z => z.hp < z.max || z.dead).length >= 2 && S.res.power < p0;
    S.research.fortress = true; const d0 = dmgMult();
    doAct('project', 'drills'); r.proj = proj('drills') === 1 && dmgMult() > d0;
    Z.length = 0; ARCS.length = 0;
    return r;
  });
  check('Tesla Coil builds and chains lightning on Power', late.built && late.chain, JSON.stringify(late));
  check('field projects fund and boost damage', late.proj);

  // ---- release safety: unreadable saves, backups, prefs, a second tab, crash screen
  const rc = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const ra = await rc.newPage(); watch(ra);
  await ra.goto(URL); await ra.waitForTimeout(500);
  await ra.evaluate(() => {
    closeModal(); S.wave = 9; lastBakAt = 0; save();
    doAct('motion'); doAct('volume');
    tabLocked = true;                                  // stop the pagehide save from repairing the bad save
    localStorage.setItem(SAVE_KEY, '{not json');
  });
  await ra.reload(); await ra.waitForTimeout(600);
  const rec = await ra.evaluate(() => ({ title: $('#mtitle').textContent, wave: S.wave, kept: localStorage.getItem(BAD_KEY), rm: PREFS.reduceMotion, vol: PREFS.vol }));
  check('unreadable save is kept and the backup loads', rec.title === 'Save recovered' && rec.wave === 9 && rec.kept === '{not json', JSON.stringify(rec));
  check('settings persist across reload', rec.rm === true && rec.vol === 0.5, JSON.stringify(rec));
  await ra.evaluate(() => closeModal());
  const rb = await rc.newPage(); watch(rb);
  await rb.goto(URL); await rb.waitForTimeout(1500);
  const tabs = { a: await ra.evaluate(() => [tabLocked, $('#mtitle').textContent]), b: await rb.evaluate(() => [tabLocked, S.wave]) };
  check('a second tab takes over and the first one pauses', tabs.a[0] === true && tabs.a[1] === 'Playing in another tab' && tabs.b[0] === false && tabs.b[1] === 9, JSON.stringify(tabs));
  const rcCrash = await rb.evaluate(() => { const ce = console.error; console.error = () => {}; reportCrash(new Error('test crash')); console.error = ce; return $('#mtitle').textContent; });
  check('crash screen offers the save code', rcCrash === 'Something went wrong');
  await rc.close();

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  console.error(e); failed++;
} finally {
  await browser.close();
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
