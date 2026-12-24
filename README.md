# KINTSUGI REACH — mend the broken sky

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/mist260314/open-world-game/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/mist260314/open-world-game/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Entry for the make.fun bounty **Make the best open world game**:
https://make.fun/bounty/best-open-world-game-20261224-0000

Play it: https://mist260314.github.io/open-world-game/game/

## The game

Five fractured **Titan Spires** stand over a sea of black glass,
leaking ash into a solar eclipse. You pilot a winged **solar
skimmer** across the whole open Reach — no levels, no walls, any
spire in any order — and mend the broken sky with gold.

- **Sea-skim slipstream** — fly inches above the mirror sea and
  aether charges fast, spray bursting off the glass; spend it on
  Shift-boost with speed lines and widening wake ribbons.
- **Thermal fissures** — fourteen glowing vents scattered across
  the Reach convert speed into a skyward vault toward high rings.
- **Orbital fracture weaving** — every spire is orbited by three
  gold **ring-shards**. Thread all three and molten gold floods the
  spire's kintsugi veins, a light pillar fires into the eclipse,
  the ash stops, and your boost capacity permanently grows.
- **A living open world** — 145 basalt monoliths veined with gold
  and mirrored in the glass sea, 90 floating shards, crown shards
  orbiting every spire peak, drifting ash plumes, eclipse corona,
  gold reflection column on the water, compass with spire bearings,
  circular minimap, eight achievements and a best-time chase.
- **Fully synthesised audio** — wind that rises with speed, skim
  hiss, ring chimes that climb with your streak, mend chords.

Controls: **A/D** or drag to steer, **W/S** climb/dive,
**Shift/Space** boost, **B** brake, **P** pause, **M** mute,
**H** help, **R** restart. Touch buttons on coarse pointers.

## Structure

- `game/index.html` — page, menu, help, touch controls
- `game/src/engine.js` — pure world/flight logic (deterministic
  world gen, skim/thermal/ring/mend rules, autopilot)
- `game/src/render.js` — software-3D painter renderer (Canvas 2D,
  zero assets)
- `game/src/sound.js` — WebAudio synthesis
- `game/src/main.js` — input, loop, toasts, screenshot presets
- `main.ts` — verifier + dossier hand-in (Node 22, stdlib only):
  the autopilot flies the real engine until all five spires are
  mended before the entry is handed in.

Run the hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
