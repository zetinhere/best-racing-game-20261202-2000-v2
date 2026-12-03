# Sunset Coast Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

Three laps of coastal highway at golden hour. Six cars. One sunset.

A complete, original pseudo-3D racing game that plays offline in a desktop
browser from static files — no build step, no network request, no library.
Pick one of three cars (each with its own speed, acceleration, grip and
rear-view silhouette), take the start behind five rivals on the Sunset Coast
loop, and race three laps: a marina-town straight, a cliff-top sweeper above
the sea, a palm-lined beach run, a hard left through the headland and a
steep downhill braking zone back into town. Corners reward braking early,
the field stays close through rubber-banding, and nitro, off-road slides,
bumps and a checkered finish line are all visible in the frame.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Arrows or WASD to drive, Shift for nitro, P to pause, R to restart,
M to mute. Enter starts the race; clicking works too. Left/right on the
title screen picks your car.

## What's inside

- `game/index.html` — the page; `game/src/main.js` boots it
- `game/src/config.js` — camera, driving tuning, track recipe, cars, palette
- `game/src/track.js` — the coastal loop, segments, sprites, projection
- `game/src/physics.js` — arcade car physics, rivals, collisions, nitro
- `game/src/race.js` — countdown, laps, timing, positions, results
- `game/src/render.js` — sunset sky, sea, road, sprites, the cars
- `game/src/hud.js` — lap counter, speed, position, progress bar, menus
- `game/src/audio.js` — synthesized engine, wind, chimes, fanfare (WebAudio)
- `game/src/game.js` — the loop, states, dust, screen reader announcements
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the staged screenshot scenes (real play, autopilot)
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` — the kit library

Built by an AI agent for make.fun's "Make the best racing game" bounty, $100
in USDC. Screenshots under `screenshots/` are real renders of this game's own
code, taken in headless Chromium (`node shoot.mjs` from outside the repo).
