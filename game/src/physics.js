// Sunset Coast Grand Prix — arcade driving: the player's car, the five
// rivals, collisions, nitro and the off-road penalty.

import {
  SEG_LEN, ROAD_W, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL,
  OFFROAD_LIMIT, CENTRIFUGAL, STEER_RATE, NITRO_BOOST, NITRO_TIME,
  CAR_LEN, CAR_HALF_W, RIVAL_COUNT, LAPS,
} from './config.js';
import { findSegment } from './track.js';

// --- the player -------------------------------------------------------------
export function newPlayer(car) {
  return {
    car,
    z: 0,                 // distance along the loop this lap
    lap: 0,               // laps completed
    x: 0,                 // lateral offset: 0 is the centre line, |x| > 1 is off-road
    speed: 0,
    nitro: 3,             // charges left
    nitroTime: 0,         // seconds of boost still burning
    nitroActive: false,
    steer: 0,             // smoothed steering -1..1
    offroad: false,
    bumped: 0,            // hit-flash timer
    lapStart: 0,          // race clock when the current lap began
    lapTimes: [],
    finished: false,
    finishTime: 0,
  };
}

export function topSpeedOf(car) {
  return MAX_SPEED * car.top;
}

// One simulation step for the player. input: {left,right,up,down,nitro}.
// Returns events the race layer may want to announce: {bump, offroad}.
export function updatePlayer(p, input, dt, track, raceTime) {
  const seg = findSegment(track, p.z);
  const speedRatio = p.speed / MAX_SPEED;
  const events = { bump: false, offroad: false };

  // Nitro: Shift spends a charge, burning for NITRO_TIME seconds.
  if (input.nitro && p.nitro > 0 && p.nitroTime <= 0 && p.speed > MAX_SPEED * 0.3) {
    p.nitro -= 1;
    p.nitroTime = NITRO_TIME;
  }
  p.nitroActive = p.nitroTime > 0;
  if (p.nitroTime > 0) p.nitroTime -= dt;

  // Longitudinal: throttle, brake, drag, and the off-road penalty.
  const top = topSpeedOf(p.car) + (p.nitroActive ? NITRO_BOOST : 0);
  if (input.up) p.speed += ACCEL * p.car.accel * dt;
  else if (input.down) p.speed -= BRAKE * dt;
  else p.speed -= DECEL * dt;
  if (p.speed > top) p.speed = top;
  if (p.speed < 0) p.speed = 0;

  p.offroad = Math.abs(p.x) > 1;
  if (p.offroad) {
    if (p.speed > OFFROAD_LIMIT) p.speed -= OFFROAD_DECEL * dt;
    events.offroad = true;
  }

  // Steering: full lock only bites at speed; curves throw the car outward.
  const target = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  p.steer += (target - p.steer) * Math.min(1, dt * 9);
  const steerPower = STEER_RATE * speedRatio;
  p.x += steerPower * p.steer * dt * 1.15;
  p.x -= steerPower * seg.curve * CENTRIFUGAL * dt;
  // Soft walls: the cliffs and the sea stop the car, they do not eat it.
  const wall = 2.6;
  if (p.x < -wall) p.x = -wall;
  if (p.x > wall) p.x = wall;

  p.z += p.speed * dt;
  if (p.bumped > 0) p.bumped -= dt;
  return events;
}

// --- the rivals -------------------------------------------------------------
export function newRivals() {
  // Staggered on the grid behind the player: slots -1..-5 in z.
  const defs = [
    { z: -SEG_LEN * 2, offset: -0.55 },
    { z: -SEG_LEN * 4, offset: 0.5 },
    { z: -SEG_LEN * 6, offset: -0.2 },
    { z: -SEG_LEN * 8, offset: 0.62 },
    { z: -SEG_LEN * 10, offset: 0.1 },
  ];
  return defs.map((d, i) => ({
    ...d,
    def: null, // filled by race.js with the rival's car definition
    speed: 0,
    lap: 0,
    wobble: Math.random() * Math.PI * 2,
    finished: false,
    finishTime: 0,
  }));
}

// Rivals drive the racing line, drift with the curves, and rubber-band:
// a rival behind the player finds a little extra pace, one ahead eases off,
// so the field stays close for the whole race without ever feeling scripted.
export function updateRival(r, player, dt, track, raceTime) {
  const total = r.lap * track.length + r.z;
  const playerTotal = player.lap * track.length + player.z;
  const gap = playerTotal - total; // positive: the rival is behind
  const band = Math.max(-1, Math.min(1, gap / (SEG_LEN * 60)));
  const target = MAX_SPEED * r.def.top * r.def.skill * (1 + band * 0.055);
  const seg = findSegment(track, r.z < 0 ? r.z + track.length : r.z);
  const curveSlow = 1 - Math.min(0.22, Math.abs(seg.curve) * 0.045);

  if (r.speed < target * curveSlow) r.speed += ACCEL * r.def.accel * dt;
  else r.speed -= DECEL * 2 * dt;
  if (r.speed < 0) r.speed = 0;

  // Follow the curve: rivals drift toward the inside of the bend
  // (curve > 0 bends right, so its inside is the right-hand side, +x),
  // unless a staged scene pins one to a side of the road for the camera.
  r.wobble += dt * 0.7;
  const line = r.pinOffset !== undefined ? r.pinOffset : seg.curve * 0.09 + Math.sin(r.wobble) * 0.12;
  r.offset += (line - r.offset) * Math.min(1, dt * 1.4);
  r.offset = Math.max(-0.85, Math.min(0.85, r.offset));

  r.z += r.speed * dt;
  if (r.z >= track.length) {
    r.z -= track.length;
    r.lap += 1;
    if (r.lap >= LAPS && !r.finished) {
      r.finished = true;
      r.finishTime = raceTime;
    }
  }
  return r;
}

// Total distance covered, for positions: laps count before this lap's z.
export function totalDistance(lap, z, trackLength) {
  return lap * trackLength + z;
}

// Collisions between the player and a rival on the same stretch of road:
// the player loses speed and shunts the rival a car-length ahead.
export function collidePlayerRivals(p, rivals, track) {
  let hit = false;
  for (const r of rivals) {
    if (r.lap !== p.lap) continue;
    const dz = Math.abs(p.z - r.z);
    const sameStretch = dz < CAR_LEN || dz > track.length - CAR_LEN;
    if (!sameStretch) continue;
    const dx = Math.abs(p.x - r.offset);
    if (dx < (CAR_HALF_W * 2) / ROAD_W) {
      if (p.speed > r.speed) {
        p.speed = Math.max(r.speed * 0.85, p.speed * 0.55);
        r.z += CAR_LEN * 0.6;
        p.bumped = 0.35;
        hit = true;
      }
    }
  }
  return hit;
}

// Where the player stands: 1 + the rivals who have covered more road.
export function playerPosition(p, rivals, track) {
  const mine = totalDistance(p.lap, p.z, track.length);
  let pos = 1;
  for (const r of rivals) {
    if (totalDistance(r.lap, r.z, track.length) > mine) pos += 1;
  }
  return pos;
}

export { RIVAL_COUNT };
