// Sunset Coast Grand Prix — staged screenshot scenes. Each scene is real
// play: the game runs, an autopilot drives, and the shot is taken when the
// frame is the one the scene wants. ?shot=cover|play|duel|results&seed=N

import { PLAYER_CARS, MAX_SPEED, SEG_LEN } from './config.js';
import { startRace, PHASE } from './race.js';
import { findSegment } from './track.js';

function setReady(label) {
  window.__shotReady = true;
  window.__staged = label;
}

function setError(message) {
  window.__shotError = message;
  window.__shotReady = true;
}

// Steer the car toward the racing line: inside of the bend, centre of the
// road on a straight. Returns nothing; it writes straight into the input.
function autopilot(race, input, dt) {
  const p = race.player;
  if (!p || race.phase !== PHASE.RACING) return;
  const seg = findSegment(race.track, p.z);
  // A staged scene may pin the car to one side of the road (a duel); the
  // racing line is the inside of the bend, centre of the road on a straight.
  // (curve > 0 bends right, so its inside is the right-hand side, +x.)
  const target = race.holdX !== undefined ? race.holdX : seg.curve * 0.12;
  const err = target - p.x;
  input.left = err < -0.06;
  input.right = err > 0.06;
  // Brake for the hard corners, like a driver would: a |curve| of 4 or
  // more at full speed throws the car off the road.
  const hardCorner = Math.abs(seg.curve) >= 4 && p.speed > MAX_SPEED * 0.55;
  input.up = !hardCorner;
  input.down = hardCorner;
  // Nitro on a straight, once the car is up to speed (a staged scene may
  // forbid it, so a duel holds its formation for the camera).
  input.nitro = !race.noNitro && Math.abs(seg.curve) < 1 && p.speed > MAX_SPEED * 0.75 && p.nitro > 0;
  void dt;
}

function warp(race, lap, z, time, speedRatio) {
  const p = race.player;
  p.lap = lap;
  p.z = z;
  p.speed = MAX_SPEED * speedRatio;
  p.lapStart = time - 55 * lap;
  race.time = time;
}

// Place rivals around a point on the road: deltas in segments from the
// player's z, offsets across the road. All on the player's lap. A delta may
// carry finished/finishTime to stage a rival that already crossed the line.
function placeRivals(race, deltas) {
  race.rivals.forEach((r, i) => {
    const d = deltas[i % deltas.length];
    if (d.finished) {
      r.lap = 3;
      r.z = 0;
      r.finished = true;
      r.finishTime = d.finishTime;
      r.offset = d.offset;
      r.speed = 0;
      return;
    }
    let z = race.player.z + d.segments * SEG_LEN;
    let lap = race.player.lap;
    if (z >= race.track.length) { z -= race.track.length; lap += 1; }
    if (z < 0) { z += race.track.length; lap -= 1; }
    r.z = z;
    r.lap = Math.max(0, lap);
    r.offset = d.offset;
    // A pace override pins the rival's cruise (a staged duel holds
    // formation); otherwise it cruises at its own top speed.
    if (d.def) r.def = d.def;
    if (d.pace) r.def = { ...r.def, top: d.pace, skill: 1.0 };
    if (d.pin !== undefined) r.pinOffset = d.pin;
    r.speed = MAX_SPEED * r.def.top * r.def.skill;
  });
}

export function applyShot(game, scene, seed) {
  const { race, input } = game;
  let elapsed = 0;
  let staged = false;
  let done = false;

  function begin() {
    if (race.phase !== PHASE.TITLE) return;
    // A fixed car for every shot: the red Comet GT.
    race.carIndex = 0;
    startRace(race, PLAYER_CARS);
    staged = true;
  }

  const modes = {
    cover(dt) {
      begin();
      if (!staged) return;
      // The grid ahead under the gantry, lights counting down: rivals
      // spread over a long run-up so the pack reads as a grid, not a jam.
      if (race.phase === PHASE.COUNTDOWN) {
        placeRivals(race, [
          { segments: 10, offset: -0.5 },
          { segments: 16, offset: 0.45 },
          { segments: 22, offset: -0.1 },
          { segments: 28, offset: 0.6 },
          { segments: 34, offset: 0.2 },
        ]);
        if (race.countStep === 2) setReady('cover: countdown 2, grid ahead under the gantry');
      }
    },
    play(dt) {
      begin();
      if (!staged) return;
      if (race.phase === PHASE.COUNTDOWN) {
        // Jump to the cliff-top right-hander, mid-race, pack around us.
        // The player warps in at top speed and the car ahead cruises a
        // touch slower, so the shot catches the overtake closing in —
        // and fires before the gap closes enough to fill the frame.
        race.phase = PHASE.RACING;
        warp(race, 1, race.track.length * 0.25, 68.4, 0.97);
        // Lap 1 took 54.650 s; 13.75 s into lap 2 at a quarter of the lap.
        race.player.lapTimes = [54.650];
        race.player.lapStart = 54.650;
        placeRivals(race, [
          { segments: 14, offset: -0.5, pace: 0.9 },
          { segments: 18, offset: 0.55 },
          { segments: -12, offset: -0.2 },
          { segments: -18, offset: 0.55 },
          { segments: -24, offset: 0.1 },
        ]);
      }
      if (race.phase === PHASE.RACING) {
        autopilot(race, input, dt);
        elapsed += dt;
        // Fire when a rival is framed ahead of us — close enough to read
        // as an overtake, far enough not to fill the screen (a car under
        // ~1,500 units ahead is wider than the frame) — or after 5 s, so
        // the scene can never hang.
        const ahead = race.rivals
          .filter((r) => r.lap === race.player.lap && r.z > race.player.z)
          .map((r) => r.z - race.player.z);
        const nearest = ahead.length ? Math.min(...ahead) : Infinity;
        if ((elapsed > 0.4 && nearest > 2400 && nearest < 4200) || elapsed > 5) {
          setReady('play: lap 2, overtaking on the coast sweeper');
        }
      }
    },
    duel(dt) {
      begin();
      if (!staged) return;
      if (race.phase === PHASE.COUNTDOWN) {
        // Door to door with VEX through the hard left at the headland:
        // VEX holds the player's pace twelve segments ahead on the
        // outside, the player cuts the inside, nitro off so the pair
        // stays framed. (A left-hander's inside is the left, -x.)
        // VEX's pace 0.70 matches the player's braking speed through
        // the corner once the corner slow-down applies, so the gap holds.
        race.phase = PHASE.RACING;
        warp(race, 1, race.track.length * 0.65, 90.8, 0.97);
        // Lap 1 took 55.000 s; 35.8 s into lap 2 at two-thirds of the lap.
        race.player.lapTimes = [55.000];
        race.player.lapStart = 55.000;
        race.player.x = -0.42;
        race.holdX = -0.42;
        race.noNitro = true;
        placeRivals(race, [
          { segments: 12, offset: 0.45, pace: 0.7, pin: 0.45 },
          { segments: 16, offset: -0.5 },
          { segments: -20, offset: -0.3 },
          { segments: -26, offset: 0.4 },
          { segments: -32, offset: -0.1 },
        ]);
      }
      if (race.phase === PHASE.RACING) {
        autopilot(race, input, dt);
        elapsed += dt;
        if (elapsed > 1.0) setReady('duel: side by side with VEX into the headland left-hander');
      }
    },
    results(dt) {
      begin();
      if (!staged) return;
      if (race.phase === PHASE.COUNTDOWN) {
        // A car-length from the line on the final lap; drive it home.
        // The rivals are staged as already finished, seconds behind,
        // so the table reads as a race, not a walkover.
        race.phase = PHASE.RACING;
        warp(race, 2, race.track.length - SEG_LEN * 1.5, 168.2, 0.9);
        race.player.lapTimes = [55.214, 56.083];
        race.player.lapStart = 111.297; // laps 1+2: 55.214 + 56.083
        placeRivals(race, [
          { finished: true, finishTime: 170.4, offset: -0.4 },
          { finished: true, finishTime: 172.9, offset: 0.45 },
          { finished: true, finishTime: 175.6, offset: 0.1 },
          { finished: true, finishTime: 178.2, offset: -0.55 },
          { finished: true, finishTime: 181.5, offset: 0.3 },
        ]);
      }
      if (race.phase === PHASE.RACING) {
        autopilot(race, input, dt);
      }
      if (race.phase === PHASE.FINISHED) {
        elapsed += dt;
        if (elapsed > 1.0) setReady('results: finish — results table over the sunset');
      }
      if (race.time > 200) setError('results: race never finished');
    },
  };

  const tick = modes[scene];
  if (!tick) {
    setError(`unknown shot scene: ${scene}`);
    return { tick() {} };
  }
  void seed;
  return {
    tick(dt, raceArg, inputArg) {
      if (done || window.__shotReady) return;
      try {
        tick(dt);
      } catch (err) {
        setError(String(err && err.message ? err.message : err));
      }
      if (window.__shotReady) done = true;
      void raceArg;
      void inputArg;
    },
  };
}
