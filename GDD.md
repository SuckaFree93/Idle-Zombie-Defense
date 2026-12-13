# HOLDFAST: Idle Zombie Defense
### Game Design Document (v1.0, prototype)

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
