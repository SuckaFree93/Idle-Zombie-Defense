// ---------------------------------------------------------------- main update
function update(dt) {
  if (dt <= 0) return;
  econ = econStep(dt, liveWorkers());
  updWave(dt);
  updEvents(dt); updWeather(dt); updHeroes(dt); updExpedition(dt);
  dayRegen(dt);
  for (const s of S.survivors.slice()) if (!s.dead && !s.away) updSurvivor(s, dt);
  updAura();
  for (const z of Z) if (!z.dead) updZombie(z, dt);
  Z = Z.filter(z => !z.dead);
  updDefense(dt);
  for (const p of P) updProjectile(p, dt);
  P = P.filter(p => !p.done);
  updEP(dt);
  if (S.phase === 'night' && S.walls.some(v => v <= 0)) S.nightBreached = true;
  Z = Z.filter(z => !z.dead);
  updFX(dt); updJuice(dt);
  shake = Math.max(0, shake - dt * 18);
  breachFlash = Math.max(0, breachFlash - dt * 1.5);
  const k = 1 - Math.exp(-dt / 3);
  ammoUseEMA += (ammoUsed / dt - ammoUseEMA) * k; ammoUsed = 0;
  const target = S.phase === 'night' ? 1 : (S.dayTimer < 8 ? (8 - S.dayTimer) / 8 * 0.6 : 0);
  nightAmt += (target - nightAmt) * Math.min(1, dt * 1.5);
  S.stats.playTime += dt;
  histAcc += dt;
  if (histAcc >= 10) { histAcc = 0; for (const r of RES) { const a = S.hist[r]; a.push(Math.round(S.res[r])); if (a.length > 180) a.shift(); } }
}

