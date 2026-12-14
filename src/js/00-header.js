'use strict';
/* =====================================================================
   HOLDFAST: Idle Zombie Defense (v3.1)
   Architecture:
     STATE      -> S (serializable) + transient arrays (Z, P, FX, TXT, T)
     SIMULATION -> update(dt): econStep, updWave, updSurvivor, updZombie,
                   updDefense, projectiles, particles
     RENDER     -> render(): canvas only reads state
     UI         -> uiTick(): DOM refresh at ~5 Hz with delegated clicks
   ===================================================================== */

