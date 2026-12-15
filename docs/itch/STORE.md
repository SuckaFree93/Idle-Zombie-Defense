# HOLDFAST on itch.io: upload guide and page text

## 1. Build the upload

```
npm run itch
```

This writes `dist/holdfast-itch.zip` (index.html at the root, no service worker or web manifest, since itch runs the game in its own frame).

## 2. Create the project (itch.io > Dashboard > Create new project)

| Field | Value |
|---|---|
| Title | HOLDFAST: Idle Zombie Defense |
| Project URL | holdfast |
| Short description | Build a walled compound, put survivors to work, and hold the walls against a bigger horde every night. |
| Classification | Games |
| Kind of project | HTML |
| Release status | Released (or In development for a soft launch) |
| Pricing | No payments, or Donate if you want a tip jar |
| Uploads | `holdfast-itch.zip`, tick **This file will be played in the browser** |
| Embed options | Embed in page, Manually set size: **1280 x 760** |
| Frame options | Tick **Mobile friendly** (orientation: Default), **Automatically start on page load**, **Fullscreen button** |
| Genre | Strategy |
| Tags | idle, incremental, zombies, tower-defense, base-building, survival, singleplayer, 2D, offline |
| AI generation disclosure | Answer this honestly for the code and the art |
| Cover image | `docs/itch/cover.png` (630 x 500) |
| Screenshots | `docs/night.png`, `docs/day.png`, `docs/survivors.png`, `docs/sector.png`, `docs/mobile.png` |
| Gameplay video or GIF | `docs/night.gif` can go in the description |

## 3. Page description (paste into the description box)

**The dead walk, but this depot has walls.**

HOLDFAST is an idle zombie survival base-builder. By day you build and put survivors to work. At night the horde comes for one side of your wall, and everything you built has to hold. It keeps working while you're away.

**Build** a compound from 12 structure types, four kinds of turret and a research tree.

**Lead your survivors.** Each one has a trait and job levels, gets tired, and can be hurt or killed. Assign them to Scavenge, Farm, Guard or Repair, or send a team on an expedition to the mall, the hospital or the military depot.

**Hold the walls** against Shamblers, Runners, Bloaters, Brutes, Crawlers, Spitters, Screamers and a Behemoth boss every fifth night. Your scouts tell you which side they'll hit.

**Call in heroes.** Sgt. Reyes, Dr. Okafor and Rook join as you survive longer, each with an active ability.

**Evacuate and come back stronger.** Abandon the sector to earn Beacons for permanent upgrades, then take on a tougher sector with a new condition. Reach wave 50 to secure a sector for good.

**Also:** day events, weather, 18 achievements, a daily challenge with the same rules for everyone, 1x/2x/4x speed and offline progress for up to 8 hours.

*Controls:* mouse or touch. Keyboard shortcuts too: press **?** in game.

*Saves:* your progress saves automatically in your browser. Use **Export save** in the Sector tab to back it up or move it to another device. The game collects no data.

Also playable at https://holdfast-zombie-defense.vercel.app, where you can install it as an app that works offline.

## 4. Before you publish

- Open the itch page in a private window and play the first night on desktop and on a phone.
- Check that the cover and the first screenshot look right in the itch.io preview.
- Saves on itch are separate from the Vercel site (different domain). Players can move a save with Export and Import.
