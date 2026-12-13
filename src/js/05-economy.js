// ---------------------------------------------------------------- economy (pure; shared by live + offline)
function liveWorkers() {
  const w = { scav: 0, farm: 0, nScav: 0, nFarm: 0 };
  for (const s of S.survivors) if (WORK_ST[s.st]) {
    if (s.role === 'scav') { w.scav += workMult(s); w.nScav++; }
    else if (s.role === 'farm') { w.farm += workMult(s); w.nFarm++; }
  }
  return w;
}
function offlineWorkers() {
  const w = { scav: 0, farm: 0, nScav: 0, nFarm: 0 };
  for (const s of S.survivors) {
    if (s.away) continue;
    if (s.role === 'scav') { w.scav += workMult(s) * 0.85; w.nScav++; }
    else if (s.role === 'farm') { w.farm += workMult(s) * 0.85; w.nFarm++; }
  }
  return w;
}
function computeRates(w) {
  const pm = prodMult(), hl = hqL();
  const sv = lv('scav'), fm = lv('farm'), gn = lv('gen'), sh = lv('shop'), rd = lv('radio');
  const pMul = pm * (S.mod === 'grid' ? 1.5 : 1);
  const pHQ = hl * 0.5 * pMul, pGen = gn * 2 * pMul * (S.weather === 'storm' ? 0.7 : 1), pProd = pHQ + pGen;
  const consList = []; let pCons = 0;
  for (const t in BD) { const c = BD[t].pw * lv(t); if (c > 0) { consList.push([BD[t].name, -c]); pCons += c; } }
  const pNet = pProd - pCons;
  const pe = (S.res.power <= 0.01 && pNet < 0) ? (pCons > 0 ? pProd / pCons : 1) : 1;
  const fMul = (has('hydro') ? 1.3 : 1) * (has('biotech') ? 1.5 : 1) * pm * (S.mod === 'toxic' ? 0.8 : 1) * (S.weather === 'rain' ? 1.2 : 1) * (dmod('famine') ? 0.6 : 1);
  const fFarm = fm * 0.5 * pe * fMul, fWork = w.farm * 0.7 * (1 + 0.25 * fm) * fMul;
  const foodCons = S.survivors.length * 0.15 * (has('rations') ? 0.7 : 1) * (S.weather === 'heat' ? 1.5 : 1);
  const fNet = fFarm + fWork - foodCons;
  const starving = S.res.food <= 0.01 && fNet < 0;
  const se = starving ? 0.5 : 1;
  const sMul = (has('routes') ? 1.3 : 1) * pm * (S.mod === 'rich' ? 1.3 : 1);
  const sHQ = hl * sMul, sPost = sv * 0.6 * sMul * (has('mechanized') ? 2 : 1);
  const sWork = w.scav * (1 + 0.25 * sv) * se * sMul * (has('mechanized') ? 1.5 : 1) * (S.weather === 'heat' ? 1.2 : 1);
  const ammoRate = sh * pe * (has('press') ? 1.6 : 1) * pm;
  const intel = rd * 0.4 * pe * pm;
  return {
    scrapProd: sHQ + sPost + sWork, ammoRate, food: fNet, power: pNet, intel, pe, starving,
    br: {
      scrap: [['Command Post', sHQ], ['Scavenger Posts', sPost], [`Scavengers (${w.nScav} working)`, sWork]],
      food: [['Farms', fFarm], [`Farmers (${w.nFarm} working)`, fWork], [`${S.survivors.length} survivors eating`, -foodCons]],
      power: [['Command Post', pHQ], ['Generators', pGen], ...consList],
      ammo: [['Ammo Workshop', ammoRate]],
      intel: [['Radio Towers', intel]],
    },
  };
}
function econStep(dt, w) {
  const r = computeRates(w), c = caps(), R = S.res;
  R.scrap = clamp(R.scrap + r.scrapProd * dt, 0, c.scrap);
  const conv = Math.max(0, Math.min(r.ammoRate * dt, R.scrap, c.ammo - R.ammo));
  R.scrap -= conv; R.ammo += conv;
  r.ammoEff = dt > 0 ? conv / dt : 0;
  R.food = clamp(R.food + r.food * dt, 0, c.food);
  R.power = clamp(R.power + r.power * dt, 0, c.power);
  R.intel = clamp(R.intel + r.intel * dt, 0, c.intel);
  return r;
}
function simulateOffline(sec, eff) {
  const w = offlineWorkers();
  let rem = sec * eff;
  while (rem > 0) { const d = Math.min(10, rem); econStep(d, w); rem -= d; }
}

