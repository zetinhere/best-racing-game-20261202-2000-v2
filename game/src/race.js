// Sunset Coast Grand Prix — the race itself: countdown, laps, timing,
// positions, messages and the results table.

import { LAPS, RIVAL_COUNT, RIVALS, SEG_LEN } from './config.js';
import {
  newPlayer, newRivals, updatePlayer, updateRival, collidePlayerRivals,
  playerPosition, totalDistance,
} from './physics.js';
import { findSegment } from './track.js';

export const PHASE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  FINISHED: 'finished',
};

export function newRace(track, carIndex) {
  return {
    phase: PHASE.TITLE,
    track,
    carIndex,
    player: null,
    rivals: [],
    time: 0,            // race clock, seconds (runs only while racing)
    countT: 0,          // countdown timer
    countStep: 3,
    message: '',
    messageT: 0,
    results: null,
    paused: false,
  };
}

export function startRace(race, cars) {
  const player = newPlayer(cars[race.carIndex]);
  const rivals = newRivals();
  // Assign the five rival definitions (from config) in grid order.
  rivals.forEach((r, i) => { r.def = RIVALS[i]; });
  race.player = player;
  race.rivals = rivals;
  race.time = 0;
  race.countT = 3.6;
  race.countStep = 3;
  race.phase = PHASE.COUNTDOWN;
  race.results = null;
  race.message = '';
  race.messageT = 0;
  return race;
}

export function showMessage(race, text, seconds = 2.2) {
  race.message = text;
  race.messageT = seconds;
}

// Format seconds as M:SS.mmm.
export function fmtTime(t) {
  if (t == null || !Number.isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function fmtLap(t) {
  if (t == null || !Number.isFinite(t)) return '--:--.---';
  return fmtTime(t);
}

// One tick of the race. input is the live key state; sound hooks fire via
// the callbacks object the game passes in (beeps, chimes, fanfare).
export function updateRace(race, input, dt, fx) {
  if (race.phase === PHASE.TITLE) return;
  if (race.paused) return;

  if (race.messageT > 0) race.messageT -= dt;

  if (race.phase === PHASE.COUNTDOWN) {
    const prev = race.countStep;
    race.countT -= dt;
    race.countStep = race.countT > 2.4 ? 3 : race.countT > 1.2 ? 2 : race.countT > 0 ? 1 : 0;
    if (race.countStep !== prev && fx.beep) fx.beep(race.countStep === 0 ? 880 : 440);
    if (race.countT <= 0) {
      race.phase = PHASE.RACING;
      race.player.lapStart = 0;
      showMessage(race, 'GO!', 1.2);
    }
    return;
  }

  if (race.phase !== PHASE.RACING) return;

  const p = race.player;
  race.time += dt;

  // The player drives; rivals drive; then the field sorts itself out.
  const events = updatePlayer(p, input, dt, race.track, race.time);
  for (const r of race.rivals) updateRival(r, p, dt, race.track, race.time);
  if (collidePlayerRivals(p, race.rivals, race.track)) {
    if (fx.bump) fx.bump();
  }
  if (events.offroad && fx.rumble) fx.rumble();

  // Lap line: the player crossed the gantry.
  if (p.z >= race.track.length) {
    p.z -= race.track.length;
    p.lap += 1;
    const lapTime = race.time - p.lapStart;
    p.lapTimes.push(lapTime);
    p.lapStart = race.time;
    if (p.lap < LAPS) {
      p.nitro = Math.min(3, p.nitro + 1); // a fresh nitro charge every lap
      showMessage(race, p.lap === LAPS - 1 ? 'FINAL LAP' : `LAP ${p.lap + 1}`, 2.0);
      if (fx.chime) fx.chime();
    } else {
      p.finished = true;
      p.finishTime = race.time;
      race.phase = PHASE.FINISHED;
      race.results = buildResults(race);
      if (fx.fanfare) fx.fanfare();
    }
  }
}

// The results table: every car, its finish time, sorted by who covered
// the most road first. A rival still on track when the player finishes
// gets a projected finish time at its current pace, marked with a tilde —
// a winner's table that reads "DNF, DNF, DNF" is a bug, not a result.
export function buildResults(race) {
  const p = race.player;
  const rows = [];
  rows.push({
    name: 'YOU',
    color: p.car.color,
    time: p.finishTime,
    distance: totalDistance(p.lap, p.z, race.track.length),
    finished: true,
    projected: false,
    isPlayer: true,
  });
  for (const r of race.rivals) {
    const distance = totalDistance(r.lap, r.z, race.track.length);
    const remaining = race.track.length * LAPS - distance;
    const projected = r.finished
      ? null
      : race.time + remaining / Math.max(r.speed, 4000);
    rows.push({
      name: r.def.name,
      color: r.def.color,
      time: r.finished ? r.finishTime : projected,
      distance,
      finished: r.finished,
      projected: !r.finished,
      isPlayer: false,
    });
  }
  rows.sort((a, b) => a.time - b.time);
  rows.forEach((row, i) => { row.position = i + 1; });
  const best = p.lapTimes.length ? Math.min(...p.lapTimes) : null;
  return { rows, best, total: p.finishTime, laps: p.lapTimes };
}

export function racePosition(race) {
  return playerPosition(race.player, race.rivals, race.track);
}

// Distance through the current lap, 0..1, for the progress bar.
export function lapProgress(race) {
  return Math.max(0, Math.min(1, race.player.z / race.track.length));
}

export { RIVAL_COUNT, SEG_LEN, findSegment };
