# HOLDFAST: Idle Zombie Defense
### Game Design Document (v3.0)

> **v2/v3 note:** Sections 8 and 9 describe the v2 and v3 systems. Where they disagree with Sections 1–7, the later section wins: the wall now has four sides, Beacons are spent instead of giving a flat bonus, buildings go up to level X, and the HQ goes up to IX.

---

## 1. Game Concept & Tone

| | |
|---|---|
| **Title** | HOLDFAST: Idle Zombie Defense |
| **Genre** | Idle / incremental base-builder with light tower defense |
| **Platform** | Desktop browser, single HTML file, no dependencies |
| **Session shape** | 2–10 minute active check-ins, hours of offline progress between them |

**Premise.** Months after the outbreak, a handful of survivors fortify an abandoned depot. By day they scavenge, farm and build. Every dusk the horde comes. If the compound holds, it grows. Once a sector is bled dry, the survivors evacuate to a fresh one, carrying their hard-won know-how (Beacons) with them.

**Tone.** Grim but warm. The world is dangerous, but the camp is cozy, readable and productive. There is no gore beyond simple particle splats.

**Visual style.**
- **UI:** Clean, high-contrast, minimalist dark theme. Near-black panels, one accent color per resource (Scrap = steel orange, Food = green, Ammo = brass, Power = cyan, Intel = violet). System font stack, tabular numerals, no images.
- **Map:** Top-down 2D canvas. The ground is procedural noise in desaturated olive. Buildings are flat geometric glyphs on a 5×5 slot grid. Survivors are colored discs with role rings and state tags. Zombies are sickly green or purple blobs with health bars. Night is a dark overlay pierced by tower and HQ light pools.
- **Feedback:** Muzzle flashes, tracer projectiles, hit sparks, death splats, floating reward numbers, wall shake when struck.

**Core loop (moment to moment → session → meta).**
1. **Gather:** Survivors produce Scrap, Food, Power and Ammo passively.
2. **Build / Upgrade:** Spend resources on structures in compound slots.
3. **Assign:** Move survivors between jobs to fix bottlenecks.
4. **Defend:** At night a horde attacks the wall. Towers, guards and the HQ gun fight back.
5. **Reward:** Clearing a wave pays Scrap and Intel. Triggering it early pays more.
6. **Research:** Intel unlocks permanent multipliers for the current sector.
7. **Evacuate:** From wave 10 on, prestige into a new sector for Beacons (a permanent global bonus) and a harder horde.

---

## 2. Core Mechanics & Base-Building Layout

### 2.1 Compound layout
```
            ┌───────── perimeter wall (shared HP pool) ─────────┐
            │  [ ]   [ ]   [ ]   [ ]   [ ]                      │
            │  [ ]   [ ]   [ ]   [ ]   [ ]                      │
            │  [ ]   [ ]  [HQ]   [ ]   [ ]     5×5 grid          │
            │  [ ]   [ ]   [ ]   [ ]   [ ]     24 build slots    │
            │  [ ]   [ ]   [ ]   [ ]   [ ]                      │
            └───────────────────────────────────────────────────┘
       zombies spawn off-map in a ring and walk to the nearest wall point
```
- **Command Post (HQ)** sits in the center slot. It has its own auto-gun, passive income, a population base, and HP. Its level caps every other building's level (max = HQ level + 1).
- **24 slots** take any building. Placement matters for **Watchtowers**: range is measured from the slot, so outer-ring towers reach zombies sooner.
- **Perimeter wall** is one HP pool drawn around the grid. Zombies stop at the wall and attack it. At 0 HP the wall is **breached**: zombies pour in and attack the HQ.
- **Overrun:** If the HQ falls, the night ends. The camp loses 30% of its stockpiled Scrap, Food and Ammo, the wall and HQ reset to 50%, and the wave is repeated. Nothing is permanently lost, which keeps the idle game forgiving.

### 2.2 Structures

| Building | Cost (L1) | Effect per level | Power |
|---|---|---|---|
| **Command Post (HQ)** | upgrade only | +1 Scrap/s, +0.5 Power/s, auto-gun, base 4 pop (+2 per tier), storage, building level cap | — |
| **Scavenger Post** | 30 Scrap | +0.6 Scrap/s, +25% Scavenger output | — |
| **Hydroponic Farm** | 25 Scrap | +0.5 Food/s, +25% Farmer output | −0.3/s |
| **Generator** | 40 Scrap | +2 Power/s | — |
| **Ammo Workshop** | 60 Scrap | Converts 1 Scrap → 1 Ammo per second | −0.5/s |
| **Watchtower** | 50 Scrap, 10 Ammo | Auto-turret: 9 dmg ×1.5 per level, range 180 + 15 per level, 0.5 Ammo/shot | −0.2/s |
| **Barricade** | 35 Scrap | +150 max wall HP, +1 wall armor | — |
| **Shelter** | 40 Scrap, 10 Food | +3 population cap, +50% rest speed | — |
| **Storage Depot** | 70 Scrap | +60% base storage for all resources | — |
| **Radio Tower** | 80 Scrap, 15 Power | +0.4 Intel/s, −8% recruit cost (multiplicative) | −0.6/s |

### 2.3 Upgrade tiers
- Every structure has **levels I–V**. Cost scales by **×1.65 per level**. Effects scale linearly, or geometrically for tower damage.
- **HQ tiers I–V** (cost 150 Scrap ×2.4 per level, plus Food and Power from tier III). Each HQ tier raises the building level cap, HQ gun damage and range, storage, population and HQ HP.
- Selling (demolishing) a building refunds 50% of what was spent on it.

---

## 3. Resource Generation Loops

| Resource | Produced by | Consumed by | Base cap |
|---|---|---|---|
| **Scrap** | HQ (1/s), Scavengers (1/s each), Scavenger Posts, kill drops, wave rewards | Construction, Ammo Workshop | 300 |
| **Food** | Farmers (0.7/s each), Farms | Every survivor eats 0.15/s, recruiting | 200 |
| **Ammo** | Ammo Workshop (Scrap→Ammo) | Watchtowers (0.5/shot), Guards (1/shot) | 150 |
| **Power** | HQ (0.5/s), Generators (2/s) | Farms, Workshops, Towers, Radio | 100 |
| **Intel** *(secondary)* | Radio Towers, wave rewards | Research | 200 |

**Production vs consumption.** All economy math lives in one pure function, `computeRates(state, workers)`, which the live loop and the offline calculation both use.
- **Power brownout:** If Power is at 0 and net power is negative, every power consumer runs at `efficiency = produced / demanded`. Towers fire slower, farms grow slower, workshops press less.
- **Starvation:** If Food is at 0 and net food is negative, non-farm workers run at 50% and guards hit for half damage. Farmers are exempt so the camp can recover.
- **Ammo dry:** Towers stop firing. Guards switch to melee (low damage, wall-contact only). The HQ gun never needs ammo, so the camp can always fight.
- **Storage caps:** Every resource clamps at its cap. Caps grow with HQ tier and Storage Depots. The UI shows `current / cap` and turns the counter amber at 90% so the player knows to spend.

---

## 4. Idle Progression Systems

### 4.1 Passive income
Every working survivor and building produces continuously in `update(dt)`. Survivors who are resting don't produce, so Shelters and the rest-speed research are real economy upgrades.

### 4.2 Offline progress
- The game auto-saves to `localStorage` every 5 s and on `beforeunload`, storing `savedAt = Date.now()`.
- On load, `elapsed = now − savedAt`, capped at **8 hours**. The economy is stepped in 10-second chunks with `computeRates`, using role counts × an 85% rest factor, at **50% efficiency** (80% with the *Offline Logistics* research). Caps, brownouts and starvation all apply during the catch-up.
- Waves don't resolve offline. The horde timer is paused, so the player never comes back to a disaster.
- A **Welcome Back** modal lists time away and the gains for each resource.
- **Tab switching:** `requestAnimationFrame` clamps `dt` to 0.1 s so physics never explode. Gaps over 2 s are caught up with the same economy routine at full efficiency, with a toast.

### 4.3 Research tree (paid in Intel)
```
Tier 1:  Scavenging Routes   Hydroponics II   Ballistics   Reinforced Walls
Tier 2:  Efficient Rations   Ammo Press       Night Optics  Auto-Repair   Field Medicine
Tier 3:  Signal Boost        Incendiary Rounds   Offline Logistics
```
| Node | Cost | Requires | Effect |
|---|---|---|---|
| Scavenging Routes | 15 | — | +30% Scrap production |
| Hydroponics II | 15 | — | +30% Food production |
| Ballistics | 20 | — | +30% tower & guard damage |
| Reinforced Walls | 20 | — | +40% max wall HP |
| Efficient Rations | 40 | Hydroponics II | −30% food eaten |
| Ammo Press | 40 | Scavenging Routes | +60% workshop output |
| Night Optics | 45 | Ballistics | +20% tower range |
| Auto-Repair | 45 | Reinforced Walls | Wall regenerates 1%/s between waves |
| Field Medicine | 35 | — | Survivors rest 2× faster, tire 25% slower |
| Signal Boost | 80 | Field Medicine | A free survivor arrives after each cleared wave (if there's room) |
| Incendiary Rounds | 90 | Ballistics + Ammo Press | +60% damage vs Brutes, towers splash |
| Offline Logistics | 70 | Scavenging Routes | Offline efficiency 50% → 80% |

### 4.4 Prestige: "Evacuate to New Sector"
- Unlocks at **wave 10**. It rewards `Beacons = floor(wave^1.5 / 10)` (wave 10 → 3, wave 20 → 8, wave 30 → 16).
- **Resets:** buildings, resources, research, survivors and wave count.
- **Keeps:** Beacons and lifetime stats. **Sector number +1.**
- Each Beacon gives **+10% all production and +5% all damage**, compounding additively. Each sector raises zombie HP by +12% and adds +1 zombie per wave, so every run starts faster and ends harder.

---

## 5. Survivor AI Behavior

Each survivor is an autonomous agent with a **role** (player-assigned job) and a **state** (what the agent is doing now). Energy (0–100%) drains while working and refills while resting.

| Role (assigned) | Color | Working state & behavior |
|---|---|---|
| Idle | grey | **RESTING**: wanders slowly near the HQ |
| Scavenge | orange | **SCAVENGING**: walks out through the wall to a random point in the wasteland, searches (pulsing ring), hauls a crate back to HQ. Shelters inside at night. |
| Farm | green | **FARMING**: walks to a random Farm (or the HQ garden), tends it with a bob animation |
| Guard | blue | **GUARDING**: takes an evenly spaced post on the wall and auto-fires at the nearest zombie in range (1 Ammo/shot). Melees at the wall when ammo is out. |
| Repair | yellow | **REPAIRING**: walks to the wall (or a damaged HQ) and restores HP with a spark effect. Goes to standby when everything is at full HP. |

**State machine (per survivor):**
```
          energy < 15%                    energy ≥ 100%
 WORKING ───────────────► GOING_TO_REST ─► RESTING ───────────► (back to role state)
   ▲                                          ▲
   │ dawn                    night & role=Scavenge
   └──────── SHELTERING ◄──────────────────────┘
```
- **Working states:** SCAVENGING (sub-phases: outbound → searching → returning), FARMING, GUARDING, REPAIRING.
- **RESTING** at the nearest Shelter (faster) or the HQ. Shown with a "Zz" tag.
- **SHELTERING:** Scavengers retreat behind the wall when night falls.
- **Night discipline:** At night, guards hold their posts until energy drops to 3% instead of 15%.
- **Visual indicators:** a body color for the role, a ring that flashes when acting, a short state tag above the head (SCAV, FARM, GRD, REP, Zz, HIDE), and an energy bar.
- **Controls:** The Survivors tab has −/+ buttons for each role, which move people to and from Idle. A **Recruit** button costs Food that scales by ×1.4 per recruit, and it needs free population cap. A live roster shows each survivor's name, role, state and energy.

---

## 6. Zombie Wave Logic

### 6.1 Day/Night cycle
- **Day:** a countdown (40 s before wave 1, then 45 s growing by 5 s per wave up to 60 s). The sky is bright and scavengers range freely.
- **Dusk → Night:** the horde spawns in a staggered stream over about 12 s from random angles. The sky darkens and light pools appear around the HQ and towers.
- **Dawn:** once every zombie is dead, the wave is cleared. The reward is paid and the next day starts.
- **Trigger Horde Early:** skips the rest of the day for a reward multiplier of `1 + 0.75 × (time left / day length)`. The button shows the live bonus.

### 6.2 Threat scaling (wave *n*, sector *k*)
- `hpMult = 1.13^(n−1) × (1 + 0.12 × (k−1))`
- Counts: Shamblers `3 + 1.5n + (k−1)`. Runners from wave 3: `floor((n−1)/2)`. Bloaters from wave 7: `floor((n−5)/3)`. Brutes appear on every 5th wave (`1 + floor(n/10)`) and from wave 9 (`floor((n−5)/4)`).
- Wave reward: `(20 + 7n)` Scrap and `(3 + n)` Intel × the early bonus. Kill drops scale with `√hpMult`.

### 6.3 Archetypes
| Archetype | Look | HP (base) | Speed | Wall dmg/s | Special |
|---|---|---|---|---|---|
| **Shambler** | small green blob | 20 | 23 px/s | 4 | Baseline fodder |
| **Runner** | thin, pale, motion streaks | 12 | 46 px/s | 3 | Arrives first, punishes slow towers |
| **Bloater** | large purple, pulsing | 45 | 17 px/s | — | Explodes on contact for 60 burst wall damage. Killing it early is the counterplay. |
| **Brute** | big dark-red square-ish, armored | 140 | 14 px/s | 16 | 3 flat armor per hit, heavy wall damage |

### 6.4 Perimeter combat
- **HQ gun:** free, 6 dmg every 0.8 s (×1.5 per HQ tier), range 265 (covers the whole wall, corners included). It always works.
- **Watchtowers:** target the closest zombie in range (Night Optics extends range). Projectiles are visible tracers, and with Incendiary Rounds they splash.
- **Guards:** fire from the wall line, so their effective reach is the area just outside it.
- **Wall:** zombies that touch it deal damage per second minus wall armor (minimum 25%). Repairers and Auto-Repair restore it, and the HQ adds 1 HP/s by day.
- **Breach:** zombies path to the HQ. HQ damage triggers a red vignette warning.

---

## 7. Technical Architecture (prototype)
- **State:** one serializable `S` object holding resources, buildings, survivors, research, wave and meta. Saved as JSON.
- **Simulation:** `update(dt)` → `econStep` (pure economy), `updateWave`, `updateSurvivors`, `updateZombies`, `updateDefenses`, `updateProjectiles` and particles.
- **Rendering:** `render()` reads state only. It draws a cached ground layer, compound, buildings, entities, effects and the night overlay. The DOM UI refreshes on a 4 Hz throttle, and clicks are delegated.
- **Loop:** `requestAnimationFrame`, `dt = min(elapsed, 0.1)`. Gaps over 2 s run an economy catch-up.
- **Audio:** Web Audio synthesized blips, muted by default, with a toggle.
- **Persistence:** `localStorage` key `holdfast_save_v1`, autosave every 5 s, a manual save, and a Reset Save button with confirmation.

---

## 8. Version 2 Systems

### 8.1 Mid-game pacing
- **Scaling:** `hpMult = 1.13^(n−1) × 1.05^max(0, n−8) × (1 + 0.12(k−1)) × hard × sector condition`. The extra 5% per wave after wave 8 keeps late waves dangerous.
- **Boss nights:** every 5th wave adds a **Behemoth**: 520 base HP, 4 armor, 9 px/s, 26 wall dmg/s, plus 1 more for every 20 waves. It always spawns from the horde's side and has its own health bar at the top of the map. Killing it pays 40 Scrap (scaled) and `10 + n` Intel.
- **Upgrade ceiling:** buildings go to **level X** and the HQ to **level IX**. The building cap is HQ level + 1. HQ cost is `150 × 2.2^(L−1)` Scrap, with Food and Power from tier III. Storage is `(1 + 0.6 × depot levels) × 1.4^(HQ−1)`, so late HQ tiers need Storage Depots.
- **Research tier IV:**

| Node | Cost | Requires | Effect |
|---|---|---|---|
| Fortress Doctrine | 200 | Auto-Repair | +50% wall HP, +3 armor on every side |
| Mechanized Salvage | 220 | Offline Logistics + Ammo Press | Scavengers +50%, Scavenger Posts ×2 |
| Artillery Doctrine | 250 | Night Optics + Incendiary | Turrets fire 25% faster, +25% dmg |
| Gene-Spliced Crops | 200 | Efficient Rations | +50% Food |
| Trauma Surgery | 180 | Signal Boost | Healing ×3, death chance halved |

- **Hard mode:** you choose it in the Evacuate dialog, so it's only available from the second sector on. Zombies get +60% HP and +40% count. Wave rewards are +50%, and Beacons from that sector are +75%.

### 8.2 Defense decisions
- **Turret variants:**

| Turret | Unlock | Cost | Behavior |
|---|---|---|---|
| Watchtower | HQ I | 50 Scrap, 10 Ammo | 9 dmg ×1.5/level, range 180, 0.5 Ammo/shot, targets the nearest |
| Scattergun | HQ II | 70 Scrap, 15 Ammo | 5 pellets × 4 dmg, range 115, 1 Ammo/volley. Pellets fly straight and hit the first zombie in their path. |
| Sniper Nest | HQ II | 90 Scrap, 10 Ammo | 40 dmg, ignores armor, range 300, 2.5 s reload, targets the zombie with the most HP |
| Flame Turret | HQ III | 110 Scrap, 20 Power | 14 dmg/s to everything in a ±25° cone, range 92, burns 0.4 Ammo/s per level |

- **Four-sided wall:** each side (N, E, S, W) has its own HP: `(120 + 60 × (HQ−1) + 150 × barricade levels on that side) × wall multipliers`. A zombie attacks the side it reaches, and only that side can be breached.
- **Barricades guard one side.** A Barricade reinforces the wall side nearest its slot. A slot that is equally close to two sides gives 75% to each. Selecting a Barricade highlights the sides it covers.
- Repairers fix whichever is weakest: the HQ or the most damaged wall side.
- **Directional hordes:** from wave 3, there's a 75% chance a horde has a focus side. 75% of its zombies, and the boss, come from that side. Scouts announce the side at dawn, and the map shows pulsing **HORDE** chevrons on that edge all day. At night, 60% of guards move to the threatened side.

### 8.3 Survivor personality
- **Traits:** 70% of recruits have one. Sharpshooter gives +60% guard damage. Green Thumb gives +50% farming. Scrounger gives +50% scavenging. Fast Hands gives +60% repair. Tireless drains energy 40% slower. Tough takes half damage. Coward does 40% less guard damage but never gets hurt. The three starting survivors are a Scrounger, a Green Thumb and a Sharpshooter.
- **Job levels:** survivors earn 1 XP per second working. Guards earn 0.3 XP/s by day, plus 1 per hit and 4 per kill. `Level = min(10, floor(√(XP/30)))`, and each level adds +8% output in that job. Levels are tracked per job.
- **Injury and death:**
  - Zombies at a wall hurt guards and repairers within 24 px.
  - Zombies inside the wall hurt anyone they touch.
  - A Bloater blast deals 45 damage to anyone within 45 px.
  - An overrun hurts each survivor with a 35% chance.
  - Below 35 HP a survivor falls back (state INJURED) and heals at 100 HP per minute. Shelters make that 1.5× and Trauma Surgery 3×.
  - At 0 HP a survivor dies with a 50% chance (25% with Trauma Surgery). Otherwise they drop to 5 HP. The last survivor never dies.

### 8.4 Prestige depth
- Beacons are now a currency spent on permanent upgrades. Unspent Beacons from v1 saves carry over.

| Upgrade | Max | Cost (level L→L+1) | Effect per level |
|---|---|---|---|
| Salvage Network | 10 | 1+L | +10% all production |
| Veteran Arsenal | 10 | 1+L | +8% all damage |
| Prefab Walls | 5 | 1+L | +15% wall HP |
| Supply Cache | 5 | 2 | Start each sector with +100 Scrap, +50 Food, +50 Ammo |
| Survivor Caravan | 3 | 3(L+1) | +1 starting survivor |
| Long Watch | 4 | 2+L | Offline cap +2 h, offline efficiency +5% |
| Field Notes | 1 | 8 | Start with all Tier I research done |

- **Sector conditions:** every sector after the first rolls one condition:
  - Toxic Rain: Food −20%.
  - Scrap-Rich Ruins: Scrap +30%.
  - Blood Moon: zombies 20% faster, kill drops +50%.
  - Ironclad Dead: Brutes from wave 3, wave Intel +25%.
  - Long Nights: days 25% shorter, wave rewards +30%.
  - Old Power Grid: Power +50%.
  - Calm Sector: zombie HP −10%, production −10%.

### 8.5 Idle quality of life
- **Auto-horde** unlocks at wave 3, or once you've evacuated, with a toggle in the wave bar. It triggers the horde early once 5 seconds of day have passed, but only when all of these hold:
  - Every wall side and the HQ are at 85% or more.
  - Ammo is at least min(40, 30% of the cap).
  - No guards are injured.
  - Estimated defense DPS × 35 s is at least the horde's total HP.

  The button shows *Waiting* with the reason in its tooltip.
- **Bulk upgrades:** the selected building has ×5 and Max buttons, which upgrade while you can afford it.
- **Rate breakdown:** hovering (or tapping) a resource shows each source and sink: HQ, buildings, workers, eating, each power consumer, workshop conversion and combat ammo use. It also shows brownout, starvation and storage-full warnings.
- **Save codes:** Export gives an `HF2:` base64 code of the full save. Import validates the code before replacing the game. This fixes progress in viewers where `localStorage` is unavailable.

### 8.6 Polish
- **Hotkeys:**

| Key | Action |
|---|---|
| Q W E R | Switch tabs |
| 1–9, 0, −, = | Build |
| Arrow keys | Move the selection |
| U / Shift+U | Upgrade / Max upgrade |
| Space | Trigger the horde early |
| A | Toggle auto-horde |
| M | Toggle sound |
| Esc | Close dialog / clear selection |
| ? | Show the shortcut list |

- **Tutorial highlights:** the current goal's target pulses: the button, the tab or the map slot. There are now 13 goals, including the Sniper Nest and the wave 5 boss. Highlights can be turned off in Settings.
- **Resource history:** the Sector tab shows one sparkline per resource, sampled every 10 s for the last 30 minutes. The history is saved.
- **Mobile layout:** below 980 px the sidebar stacks under the map. Below 640 px the chips go compact, the wave bar wraps, the legend hides and touch targets get larger. There's no horizontal overflow at 390 px.
- **Night ambience:** when sound is on, a low detuned drone (two sawtooths through a 170 Hz low-pass) fades in with the darkness. Band-passed noise "groans" play every 4–9 s.

---

## 9. Version 3 Systems

> Section 9 adds to Sections 1–8. The save format is now `v:3` (still under the `holdfast_save_v1` key). v1 and v2 saves load and gain the new fields with safe defaults.

### 9.1 Content and variety
- **Day events:** from wave 2 there is a 60% chance per day of one event, firing 30–70% of the way through the day.
  - **Supply drop** (30): a crate lands outside the walls. Click it within 40 s for Scrap and Ammo, or a working scavenger picks it up after 12 s.
  - **Trader caravan** (20): three random 1-for-1 trades, scaled by wave. Each can be made once.
  - **Survivor at the gate** (20): a free recruit with a trait if there's room. There's a 15% chance they're infected, which causes an outbreak 20 s later.
  - **Hidden cache** (15): instant Scrap and Intel.
  - **Outbreak** (15, from wave 3): 2 + wave/4 Shamblers appear inside the walls next to a building.
- **New zombies:**
  - **Crawler** (wave 4+): small and fast. It has a 50% chance to dodge homing, non-piercing turret shots.
  - **Spitter** (wave 6+): stops at range and lobs acid at the wall every 1.6 s. Guards and turrets have to reach it.
  - **Screamer** (wave 8+): zombies within 75 px move 40% faster and hit the wall 25% harder.
- **Expeditions:** send up to 3 idle survivors. The team size multiplies the loot (x1, x1.7, x2.3). Each survivor risks injury, and a quarter of that risk is death. Heroes can't die.

  | Destination | Time | Risk | Loot |
  |---|---|---|---|
  | Ruined Mall | 2:00 | 15% | Scrap, Ammo |
  | Abandoned Hospital | 3:00 | 20% | Food, Intel, full heal |
  | Military Depot | 4:00 | 30% | Ammo, Scrap, 8% Beacon relic |

- **Heroes** join after clearing waves 5, 10 and 15 (not in daily runs). They have a fixed trait, a 50% work bonus, and can't die.

  | Hero | Job | Ability (key) | Effect | Cooldown |
  |---|---|---|---|---|
  | Sgt. Reyes | Guard | Barrage (Z) | Turrets, guards and the HQ fire twice as fast for 10 s | 90 s |
  | Dr. Okafor | Repair | Field Surgery (X) | Heals everyone; +25% to every wall side and the HQ | 120 s |
  | Rook | Scavenge | Flashbang (C) | Stuns every zombie for 5 s | 100 s |

### 9.2 Long-term goals
- **Achievements:** 18, each worth +2% production for good (up to +36%). They track lifetime kills, bosses, expeditions and a clean (no breach) wave 10+.
- **Daily challenge:** a seeded run in a separate save slot with three of eight modifiers and a sector condition, the same for everyone on a given date. It has no Beacon upgrades and one life: an overrun ends the run. The best wave for each date is recorded in the main save. Leaving and coming back the same day resumes the run.
  - Modifiers: Brute Force, Glass Walls, Famine, Swarm, Stockpile, Short Days, Marksmen, Eternal Fog.
- **Wave 50 ending:** clearing wave 50 shows a "Sector Secured" screen and gives +10 Beacons once per sector. Play can continue. Two new goals cover waves 25 and 50.

### 9.3 Game feel
- **Lighting:** the sky blends through dawn (pink) and dusk (orange) instead of switching between day and night.
- **Weather** rolls each dawn from wave 2:

  | Weather | Odds | Effect |
  |---|---|---|
  | Clear | 40% | none |
  | Rain | 20% | Food +20%, zombies 10% slower |
  | Fog | 15% | turret range -25% |
  | Storm | 12% | generators -30%, lightning hits a zombie every 6–10 s at night |
  | Heatwave | 13% | food use +50%, scavenging +20% |

- **Survivor detail:** click a survivor on the map (or in the roster) to see their state, health, energy, trait, all job levels and buttons to change their job.
- **Speed:** 1x, 2x and 4x run the simulation 1, 2 or 4 times per frame, so physics stay stable.

### 9.4 Shipping and code health
- **Modules:** `src/js/*.js` are joined in file-name order into one script by `build.mjs`. There is no bundler and no runtime dependency. `--check` fails CI if `index.html` is stale.
- **Tests:** `tests/playtest.mjs` drives the real page in headless Chromium. It checks a 12-minute bot run, events, heroes, expeditions, speed, map selection, save codes, reload persistence, v1/v2 migration, the daily flow, the wave 50 ending, all tabs, the 390 px layout and the console for errors.
- **PWA:** a web manifest, icons and a service worker (network-first for the page, cache-first for assets) make the game installable and playable offline. The worker only registers on http(s).
- **Hosting:** a GitHub Actions workflow publishes `main` to GitHub Pages.

## 10. Release Hardening (v3.1)

- **Save safety:** the game saves when the tab is hidden or closed, not only every 5 seconds. A backup copy is written at most once a minute (`holdfast_save_v1_bak`). A save that exists but can't be read is moved to `holdfast_save_v1_unreadable` instead of being overwritten, the backup loads, and the player is told. Saves are stamped with the last time the game actually ran, so a hidden tab no longer eats offline progress.
- **One tab owns the save:** opening the game in a second tab makes the older tab save and pause, and the new tab reloads once to pick up that save.
- **Crash screen:** an error no longer stops the game loop. The player sees the error with their save code and can keep playing or reload.
- **Settings:** Reduce motion (follows the device setting by default; turns off screen shake and dims lightning) and a volume control, stored per device in `holdfast_prefs_v1`.
- **Updates:** when a new version's service worker takes over, an Update button appears in the header.
- **Stuck players:** after two overruns in a row, the overrun dialog points to evacuating and shows the Beacons it would earn.
- **Sharing:** Open Graph and Twitter card tags with a 1200x630 preview image, a 32 px favicon, and a canonical URL on the Vercel site.

## 11. Version 3.2: Feel, Depth, Onboarding, Sound

### 11.1 Look and feel
- Zombies are drawn as top-down figures with walk cycles: reaching arms, and wall-pounding when attacking. Each type has its own silhouette (bloated Bloaters, armored Brutes and Behemoths, Crawlers dragging themselves, Spitters with a glowing sac, Screamers with an open mouth).
- Hits flash white, knock the zombie back a few pixels (visual only) and spray blood. Big hits (25+ or armor-piercing) show damage numbers. Dead zombies fall over and leave corpses that fade after about 9 seconds.
- Survivors are small people with their own hair and skin tone. Guards carry rifles with a muzzle flash, farmers swing a hoe, scavengers wear packs.
- Turrets recoil and show a muzzle flash with a glow, guns eject casings, explosions and splash shots leave shockwave rings, and wall hits throw debris.

### 11.2 Depth past wave 28
- **Tesla Coil** (Command Post V, 600 Scrap + 200 Power): chain lightning that jumps through 3 + level/3 zombies, loses 15% per jump, ignores armor, and spends 2 Power per level per shot instead of Ammo. It always leaves a 10% Power reserve for the base.
- **Field Projects** (unlock after any Tier IV research): repeatable Intel sinks, each level +6%. Weapon Drills (damage), Masonry Crews (wall HP) and Supply Logistics (production). Cost 300 x 1.35^level. They reset on evacuation.
- **New Beacon perks:** Deep Storage (+25% storage per level, max 4), Veteran Recruits (new survivors start at job level 1 to 3), Forward Base (start at Command Post II or III), and Beacon Amplifier (+10% Beacons per level, max 5).
- **Curve:** Command Post upgrade cost grows x2.05 per level (was x2.2) and storage grows x1.55 per Command Post level (was x1.4). When an upgrade costs more than your storage can hold, the panel now says so.
- **Goals 14 to 18:** build a Tesla Coil, fund a Field Project, clear waves 30 and 40.

### 11.3 First minutes
- A shorter welcome with three cards (Day, Night, Goals).
- When the current goal is to build something, a ghost of it appears in the slot it will use, with a bouncing arrow. Clicking it builds it.
- Twelve one-time tips (night, wave cleared, injury, out of Ammo, Power shortage, starving, population cap, breach, boss night, supply drop, storage full, evacuation unlocked) appear at the top of the map when they first matter. They're kept in `meta.tips`, so they don't repeat after evacuating. Turning Tutorial hints off hides them.
- Goal completion plays a chime and pulses the goal card. The legend collapses after wave 3 and can be clicked to toggle.

### 11.4 Sound
- Effects are layered from filtered noise and oscillators (gunshots, sniper crack with a tail, squelchy deaths, thuds, explosions with a sub drop, electric zaps, chimes) through a master compressor.
- Procedural music: by day a slow Am-F-C-G pad with a soft arpeggio; by night a pulsing low ostinato, minor chords and a heartbeat that get louder and brighter as more zombies are on the field. Music has its own on/off toggle in Settings and follows the volume setting.
