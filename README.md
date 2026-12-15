# HOLDFAST: Idle Zombie Defense

An idle zombie survival base-builder that runs in your browser. Build a walled compound, put survivors to work, and hold the walls against a bigger horde every night. It keeps working while you're away.

**[Play it here](https://holdfast-zombie-defense.vercel.app)**. It's one HTML file with no dependencies, and you can install it as an app that plays offline.

![A night attack on the compound](docs/night.gif)

| Day | Survivors | Sector |
|---|---|---|
| ![Day view with a supply drop](docs/day.png) | ![Survivor detail and expeditions](docs/survivors.png) | ![Daily challenge and achievements](docs/sector.png) |

## How to play

- **By day,** build structures in the 24 slots around the Command Post, and assign survivors to Scavenge, Farm, Guard or Repair.
- **At night,** the horde attacks one wall side, and your scouts tell you which one. Turrets, guards and the HQ gun defend it. Every 5th night a Behemoth comes.
- **Trigger the horde early** for bonus rewards, or turn on auto-horde once your defenses are ready.
- **Evacuate** after wave 10 to start a new sector and earn Beacons for permanent upgrades.
- **Wave 50** secures the sector and gives a big Beacon bonus. You can keep going after that.

## What's in it

- **Economy:** five resources (Scrap, Food, Ammo, Power, Intel), 13 structure types up to level X (including the late-game Tesla Coil), a 4-tier research tree plus repeatable Field Projects, and offline progress for up to 8+ hours.
- **Survivors:** traits, per-job levels, energy, injuries and death. Click anyone on the map to see their details and change their job.
- **Heroes:** Sgt. Reyes (wave 5), Dr. Okafor (wave 10) and Rook (wave 15) join with active abilities: Barrage, Field Surgery and Flashbang.
- **Zombies:** Shamblers, Runners, Bloaters, Brutes, Behemoth bosses, Crawlers that dodge turret fire, Spitters that hit the wall from range, and Screamers that speed up the zombies around them.
- **Day events:** supply drops to click, trader caravans, survivors at the gate (sometimes infected), hidden caches and outbreaks inside the walls.
- **Weather:** rain, fog, storms with lightning, and heatwaves, each with a gameplay effect. Lighting shifts smoothly through dawn and dusk.
- **Expeditions:** send up to 3 idle survivors to the Mall, the Hospital or the Military Depot for loot, with some risk.
- **Long-term goals:** 18 achievements, each worth +2% production, and a daily challenge with fixed modifiers and a best-wave record for each day.
- **Onboarding:** an arrow on the map shows where each goal's building goes (click it to build), and one-time tips explain night, ammo, power, breaches and more as they come up.
- **Sound:** layered synthesized effects and procedural music that turns tense at night. Sound is muted until you turn it on.
- **Quality of life:** 1x/2x/4x speed, save codes, automatic backups, a reduce-motion option, volume control, hotkeys, tutorial highlights, a resource history chart, a phone layout, and synthesized sound that's muted by default.

## Controls

| Key | Action |
|---|---|
| Q W E R | Build, Survivors, Research, Sector tabs |
| 1–9, 0, -, =, T | Build a structure |
| Arrow keys | Move the slot selection |
| U / Shift+U | Upgrade the selected building once / as far as you can afford |
| Space | Trigger the horde early |
| A | Toggle auto-horde |
| Z X C | Hero abilities |
| . | Change game speed |
| M | Toggle sound |
| Esc | Close a dialog or clear the selection |
| ? | Show all shortcuts |

On a phone, tap instead of clicking. The layout stacks below 980 px wide.

## Install as an app

Open the game page in Chrome, Edge or Safari and use **Install** in the header (or "Add to Home Screen" on iOS). A service worker caches the game, so it plays offline. Your save stays in the browser's local storage. Use **Export save** in the Sector tab to back it up.

![Phone layout](docs/mobile.png)

## Publish on itch.io

Run `npm run itch` to build `dist/holdfast-itch.zip`, then follow [docs/itch/STORE.md](docs/itch/STORE.md) for the upload settings and page text.

## Development

The game ships as one `index.html`, built from modules in `src/`:

```
src/template.html   page markup with /*@STYLE@*/ and /*@SCRIPT@*/ markers
src/style.css       all styles
src/js/*.js         game code, joined in file-name order (00-header ... 18-boot)
build.mjs           zero-dependency build script
tests/playtest.mjs  headless Playwright playtest
```

```bash
node build.mjs           # rebuild index.html
node build.mjs --check   # fail if index.html is out of date
npm install && npx playwright install chromium
npm test                 # run the headless playtest
```

Always edit `src/`, not `index.html`, then rebuild. CI runs the build check and the playtest on every push and pull request. The Pages workflow publishes the game from `main`. When you change the game, bump `VERSION` in `sw.js` so installed copies pick up the update.

The full design is in [GDD.md](GDD.md).

## License

All code and graphics are original. The graphics are drawn procedurally on a canvas, and the sounds are synthesized with Web Audio.
