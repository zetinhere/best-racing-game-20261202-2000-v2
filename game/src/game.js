// Sunset Coast Grand Prix — the game loop: states, timing, drawing order,
// rival placement on the road, dust, and the keys that switch screens.

import { VIEW_W, VIEW_H, PLAYER_CARS, MAX_SPEED, SEG_LEN } from './config.js';
import { buildTrack, findSegment } from './track.js';
import { newRace, startRace, updateRace, PHASE, fmtTime, racePosition } from './race.js';
import { drawSky, drawRoad, drawPlayerCar, drawSpeedLines } from './render.js';
import { drawHud, drawTitle, drawResults, newParticles, spawnDust, updateParticles, drawParticles } from './hud.js';
import { newInput, attachInput, wasPressed, clearPressed } from './input.js';
import {
  newAudio, resumeAudio, setMuted, updateEngine,
  beep, chime, bumpSound, nitroSound, fanfare,
} from './audio.js';

export function createGame(canvas, statusEl) {
  const ctx = canvas.getContext('2d');
  const track = buildTrack();
  const race = newRace(track, 0);
  const input = newInput();
  const audio = newAudio();
  const particles = newParticles();
  attachInput(input, canvas);
  race.input = input; // the renderer reads the brake pedal for the lights

  let last = performance.now();
  let t = 0;
  let shotMode = null; // set by shots.js: {scene, seed} for staged screenshots

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(VIEW_W * dpr);
    canvas.height = Math.round(VIEW_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Put every rival (and the player, for the minimap) on the segment it is
  // standing on, so the renderer draws it at the right depth.
  function placeCars() {
    for (const seg of track.segments) seg.cars.length = 0;
    if (!race.player) return;
    for (const r of race.rivals) {
      const z = r.z < 0 ? r.z + track.length : r.z;
      findSegment(track, z).cars.push(r);
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;

    // A staged screenshot freezes the simulation the moment the scene is
    // ready, so the captured frame is the staged one, not a car-length
    // later. Rendering continues so the screenshot still lands.
    if (window.__shotReady) {
      render();
      requestAnimationFrame(frame);
      return;
    }

    handleKeys();
    if (shotMode) shotMode.tick(dt, race, input);

    if (race.phase === PHASE.RACING || race.phase === PHASE.COUNTDOWN) {
      const fx = {
        beep: (f) => beep(audio, f),
        chime: () => chime(audio),
        bump: () => bumpSound(audio),
        fanfare: () => fanfare(audio),
        rumble: () => {},
      };
      const nitroBefore = race.player ? race.player.nitro : 0;
      updateRace(race, input, dt, fx);
      if (race.player && race.player.nitro < nitroBefore) nitroSound(audio);
      placeCars();
      spawnRaceDust(dt);
      updateEngine(audio, race.player ? race.player.speed / MAX_SPEED : 0,
        race.phase === PHASE.RACING, race.player ? race.player.nitroActive : false);
    }
    updateParticles(particles, dt);

    render();
    announce();
    clearPressed(input);
    requestAnimationFrame(frame);
  }

  function spawnRaceDust(dt) {
    const p = race.player;
    if (!p || race.phase !== PHASE.RACING) return;
    const speedRatio = p.speed / MAX_SPEED;
    if (p.offroad && speedRatio > 0.2) {
      spawnDust(particles, VIEW_W / 2 - 130, VIEW_H - 12, 2, 'rgba(198,164,120,A)');
      spawnDust(particles, VIEW_W / 2 + 130, VIEW_H - 12, 2, 'rgba(198,164,120,A)');
    } else if (Math.abs(p.steer) > 0.85 && speedRatio > 0.6) {
      spawnDust(particles, VIEW_W / 2 + p.steer * 150, VIEW_H - 12, 1, 'rgba(220,220,230,A)');
    }
    void dt;
  }

  function handleKeys() {
    if (wasPressed(input, 'KeyM')) {
      setMuted(audio, !audio.muted);
    }
    if (race.phase === PHASE.TITLE) {
      if (wasPressed(input, 'ArrowLeft') || wasPressed(input, 'KeyA')) {
        race.carIndex = (race.carIndex + PLAYER_CARS.length - 1) % PLAYER_CARS.length;
        beep(audio, 520);
      }
      if (wasPressed(input, 'ArrowRight') || wasPressed(input, 'KeyD')) {
        race.carIndex = (race.carIndex + 1) % PLAYER_CARS.length;
        beep(audio, 520);
      }
      if (wasPressed(input, 'Enter') || wasPressed(input, 'Space') || input.clicked) {
        resumeAudio(audio);
        startRace(race, PLAYER_CARS);
      }
      return;
    }
    if (wasPressed(input, 'KeyP') && (race.phase === PHASE.RACING || race.phase === PHASE.COUNTDOWN)) {
      race.paused = !race.paused;
      if (!race.paused) last = performance.now();
    }
    if (wasPressed(input, 'KeyR')) {
      race.paused = false;
      startRace(race, PLAYER_CARS);
    }
    if (race.phase === PHASE.FINISHED && (wasPressed(input, 'Enter') || wasPressed(input, 'Space'))) {
      startRace(race, PLAYER_CARS);
    }
    if (input.clicked && race.phase === PHASE.FINISHED) {
      startRace(race, PLAYER_CARS);
    }
  }

  function render() {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    if (race.phase === PHASE.TITLE) {
      // The title shows the road rolling past under an autopilot camera.
      drawSky(ctx, race, t);
      drawTitleRoad(ctx);
      drawTitle(ctx, race, t);
      return;
    }
    drawSky(ctx, race, t);
    drawRoad(ctx, race);
    drawParticles(ctx, particles);
    drawPlayerCar(ctx, race, t);
    drawSpeedLines(ctx, race);
    drawHud(ctx, race);
    if (race.phase === PHASE.FINISHED) drawResults(ctx, race);
  }

  // Behind the title screen, the coast road scrolls by on its own.
  let titleZ = 0;
  function drawTitleRoad(ctx) {
    titleZ += 90;
    const ghost = {
      player: { z: titleZ % track.length, x: Math.sin(titleZ * 0.00012) * 0.3, speed: 0, steer: 0, offroad: false, nitroActive: false, bumped: 0 },
      track,
      input: {},
    };
    const keep = race.player;
    race.player = ghost.player;
    drawRoad(ctx, ghost);
    race.player = keep;
  }

  function announce() {
    if (!statusEl) return;
    if (race.phase === PHASE.TITLE) {
      statusEl.textContent = 'Sunset Coast Grand Prix. Choose a car and press Enter to race.';
    } else if (race.phase === PHASE.COUNTDOWN) {
      statusEl.textContent = `Race starting in ${race.countStep}.`;
    } else if (race.phase === PHASE.RACING && race.player) {
      statusEl.textContent = `Lap ${Math.min(race.player.lap + 1, 3)} of 3, position ${racePosition(race)} of 6, ${fmtTime(race.time)}.`;
    } else if (race.phase === PHASE.FINISHED && race.results) {
      const me = race.results.rows.find((r) => r.isPlayer);
      statusEl.textContent = `Finished ${me.position} of 6 in ${fmtTime(race.results.total)}.`;
    }
  }

  return {
    race,
    input,
    start: () => requestAnimationFrame(frame),
    setShotMode(mode) { shotMode = mode; },
  };
}
