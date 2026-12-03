// Sunset Coast Grand Prix — boot: canvas, status line, staged shots, go.

import { createGame } from './game.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const game = createGame(canvas, statusEl);

// A handle for headless play-testing (read race state, drive the input).
window.__game = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') ?? '1');
  game.setShotMode(applyShot(game, shot, seed));
}

game.start();
