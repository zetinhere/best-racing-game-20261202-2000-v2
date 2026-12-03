// Sunset Coast Grand Prix — the interface: lap counter, speed, position,
// progress bar, messages, title screen, results, and dust particles.

import { VIEW_W, VIEW_H, LAPS, MAX_SPEED, PLAYER_CARS, RIVAL_COUNT } from './config.js';
import { fmtTime, racePosition, lapProgress, PHASE } from './race.js';
import { totalDistance } from './physics.js';

const FONT = 'sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(12, 8, 26, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function shadowText(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// --- the race HUD -------------------------------------------------------------
export function drawHud(ctx, race) {
  const p = race.player;
  if (!p) return;
  const W = VIEW_W;
  const H = VIEW_H;

  // Top-left: lap and time.
  panel(ctx, 16, 14, 250, 92);
  text(ctx, 'LAP', 32, 40, 13, '#ffb347', 'left', 'bold');
  text(ctx, `${Math.min(p.lap + 1, LAPS)} / ${LAPS}`, 78, 42, 26, '#ffffff');
  text(ctx, `TIME  ${fmtTime(race.time)}`, 32, 70, 15, '#e8e2f2');
  const best = p.lapTimes.length ? Math.min(...p.lapTimes) : null;
  text(ctx, `BEST  ${best ? fmtTime(best) : '--:--.---'}`, 32, 92, 15, '#9fe8c8');

  // Top-right: position.
  const pos = racePosition(race);
  panel(ctx, W - 216, 14, 200, 92);
  text(ctx, 'POSITION', W - 200, 40, 13, '#ffb347');
  text(ctx, `${pos}${ordinal(pos)}`, W - 116, 44, 30, pos === 1 ? '#ffd76a' : '#ffffff', 'center');
  text(ctx, `OF ${RIVAL_COUNT + 1}`, W - 116, 70, 14, '#e8e2f2', 'center');
  text(ctx, p.nitroActive ? 'NITRO!' : `NITRO x${p.nitro}`, W - 116, 92, 14, p.nitroActive ? '#5cc8ff' : '#9fb4d8', 'center');

  // Bottom-right: the speed readout.
  const kmh = Math.round((p.speed / MAX_SPEED) * 312);
  panel(ctx, W - 236, H - 108, 220, 92);
  text(ctx, `${kmh}`, W - 66, H - 44, 52, '#ffffff', 'right');
  text(ctx, 'km/h', W - 58, H - 44, 16, '#ffb347', 'left');
  // Nitro pips under the speed.
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < p.nitro ? '#5cc8ff' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(W - 216 + i * 34, H - 34, 26, 10, 5);
    ctx.fill();
  }
  text(ctx, 'SHIFT = NITRO', W - 30, H - 24, 11, '#9fb4d8', 'right', 'normal');

  // Bottom-centre: progress through the lap, with every car as a dot.
  const barW = 460;
  const barX = (W - barW) / 2;
  const barY = H - 34;
  panel(ctx, barX - 14, barY - 14, barW + 28, 40, 0.45);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(barX, barY, barW, 5);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(barX, barY, barW * lapProgress(race), 5);
  // Start/finish tick.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(barX - 2, barY - 4, 4, 13);
  const all = [
    { d: totalDistance(p.lap, p.z, race.track.length), color: '#ffd76a', r: 7, me: true },
    ...race.rivals.map((r) => ({
      d: totalDistance(r.lap, r.z, race.track.length), color: r.def.color, r: 5, me: false,
    })),
  ];
  // Dots sit on the bar by distance covered in the whole race.
  const span = LAPS * race.track.length;
  for (const car of all) {
    const fx = barX + (car.d / span) * barW;
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(Math.max(barX, Math.min(barX + barW, fx)), barY + 2, car.r, 0, Math.PI * 2);
    ctx.fill();
    if (car.me) {
      ctx.strokeStyle = '#14141c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Off-road warning, above the player's car where it stays readable.
  if (p.offroad && p.speed > MAX_SPEED * 0.15) {
    shadowText(ctx, 'OFF ROAD!', W / 2, H - 300, 22, '#ff8a5c', 'center');
  }

  // Centre messages: countdown, GO, lap calls.
  if (race.phase === PHASE.COUNTDOWN) {
    const step = race.countStep;
    const label = step > 0 ? String(step) : 'GO!';
    const scale = step > 0 ? 1 + (race.countT % 1.2) * 0.12 : 1.15;
    ctx.save();
    ctx.translate(W / 2, H * 0.36);
    ctx.scale(scale, scale);
    shadowText(ctx, label, 0, 0, 110, step > 0 ? '#ffffff' : '#7dff9e', 'center');
    ctx.restore();
    shadowText(ctx, 'Hold UP to launch', W / 2, H * 0.36 + 64, 18, '#e8e2f2', 'center', 'normal');
  } else if (race.messageT > 0 && race.message) {
    const a = Math.min(1, race.messageT / 0.4);
    ctx.save();
    ctx.globalAlpha = a;
    shadowText(ctx, race.message, W / 2, H * 0.3, 54, '#ffd76a', 'center');
    ctx.restore();
  }

  // Pause veil.
  if (race.paused) {
    ctx.fillStyle = 'rgba(10, 6, 22, 0.6)';
    ctx.fillRect(0, 0, W, H);
    shadowText(ctx, 'PAUSED', W / 2, H / 2 - 10, 64, '#ffffff', 'center');
    shadowText(ctx, 'P to resume · R to restart', W / 2, H / 2 + 34, 18, '#e8e2f2', 'center', 'normal');
  }
}

function ordinal(n) {
  if (n === 1) return 'st';
  if (n === 2) return 'nd';
  if (n === 3) return 'rd';
  return 'th';
}

// --- title screen ---------------------------------------------------------------
export function drawTitle(ctx, race, t) {
  const W = VIEW_W;
  const H = VIEW_H;
  ctx.fillStyle = 'rgba(14, 7, 30, 0.45)';
  ctx.fillRect(0, 0, W, H);

  const bob = Math.sin(t * 1.6) * 4;
  shadowText(ctx, 'SUNSET COAST', W / 2, 128 + bob, 72, '#ffd76a', 'center');
  shadowText(ctx, 'GRAND PRIX', W / 2, 192 + bob, 72, '#ffffff', 'center');
  shadowText(ctx, 'Three laps of coastal highway at golden hour. Six cars. One sunset.', W / 2, 232, 19, '#ffe9c4', 'center', 'normal');

  // Car select: three cards, arrows to pick.
  const cardW = 250;
  const gap = 26;
  const total = cardW * 3 + gap * 2;
  const x0 = (W - total) / 2;
  PLAYER_CARS.forEach((car, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 268;
    const picked = i === race.carIndex;
    ctx.fillStyle = picked ? 'rgba(255, 215, 106, 0.18)' : 'rgba(12, 8, 26, 0.6)';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, 190, 14);
    ctx.fill();
    ctx.strokeStyle = picked ? '#ffd76a' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = picked ? 3 : 1;
    ctx.stroke();
    // Colour swatch: a little rear view of the car.
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(x + 55, y + 26, 140, 54, 10);
    ctx.fill();
    ctx.fillStyle = '#1d2733';
    ctx.fillRect(x + 85, y + 36, 80, 20);
    ctx.fillStyle = '#ff2a3c';
    ctx.fillRect(x + 61, y + 62, 22, 8);
    ctx.fillRect(x + 167, y + 62, 22, 8);
    text(ctx, car.name, x + cardW / 2, y + 112, 22, '#ffffff', 'center');
    statBar(ctx, 'TOP SPEED', car.top, x + 24, y + 132, cardW - 48);
    statBar(ctx, 'ACCEL', car.accel, x + 24, y + 152, cardW - 48);
    statBar(ctx, 'GRIP', car.grip, x + 24, y + 172, cardW - 48);
    if (picked) text(ctx, '◀ SELECTED ▶', x + cardW / 2, y + 208, 13, '#ffd76a', 'center');
  });

  shadowText(ctx, '◀ ▶ choose your car   ·   ENTER to race', W / 2, 512, 20, '#ffffff', 'center');
  shadowText(ctx, 'Arrows / WASD drive · SHIFT nitro · P pause · R restart · M mute', W / 2, 546, 16, '#cbbfe0', 'center', 'normal');
  shadowText(ctx, 'Beat VEX, JUNO, KIP, ROOK and MIRA over 3 laps — mind the cliffs, use the nitro.', W / 2, 576, 15, '#cbbfe0', 'center', 'normal');
}

function statBar(ctx, label, value, x, y, w) {
  text(ctx, label, x, y, 10, '#9fb4d8', 'left', 'normal');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 82, y - 9, w - 82, 7);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(x + 82, y - 9, (w - 82) * value, 7);
}

// --- results screen ---------------------------------------------------------------
export function drawResults(ctx, race) {
  const W = VIEW_W;
  const H = VIEW_H;
  const res = race.results;
  if (!res) return;
  ctx.fillStyle = 'rgba(10, 6, 22, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const me = res.rows.find((r) => r.isPlayer);
  shadowText(ctx, 'FINISH', W / 2, 96, 64, '#ffd76a', 'center');
  shadowText(
    ctx,
    me.position === 1 ? 'You won the Sunset Coast Grand Prix!' : `You finished ${me.position}${ordinal(me.position)} — ${res.rows[0].name} takes the win.`,
    W / 2, 136, 20, '#ffffff', 'center', 'normal',
  );

  const x = W / 2 - 300;
  const y = 176;
  panel(ctx, x - 20, y - 16, 640, 66 + res.rows.length * 36, 0.6);
  text(ctx, 'POS', x, y + 12, 13, '#ffb347');
  text(ctx, 'DRIVER', x + 70, y + 12, 13, '#ffb347');
  text(ctx, 'TIME', x + 420, y + 12, 13, '#ffb347', 'right');
  res.rows.forEach((row, i) => {
    const ry = y + 44 + i * 36;
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(x + 14, ry - 5, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${row.position}${ordinal(row.position)}`, x + 34, ry, 17, row.isPlayer ? '#ffd76a' : '#ffffff');
    text(ctx, row.name, x + 70, ry, 17, row.isPlayer ? '#ffd76a' : '#ffffff');
    text(ctx, row.projected ? `~${fmtTime(row.time)}` : fmtTime(row.time), x + 420, ry, 17, '#e8e2f2', 'right');
  });
  const ly = y + 44 + res.rows.length * 36 + 8;
  text(ctx, `TOTAL  ${fmtTime(res.total)}`, x, ly, 16, '#ffffff');
  text(ctx, `BEST LAP  ${fmtTime(res.best)}`, x + 250, ly, 16, '#9fe8c8');
  text(ctx, `LAPS  ${res.laps.map((l) => fmtTime(l)).join('  ·  ')}`, x, ly + 28, 14, '#cbbfe0', 'left', 'normal');

  shadowText(ctx, 'ENTER to race again · R to restart', W / 2, H - 56, 18, '#ffffff', 'center');
}

// --- dust and spark particles -------------------------------------------------------
export function newParticles() {
  return [];
}

export function spawnDust(particles, x, y, n, color) {
  for (let i = 0; i < n; i += 1) {
    particles.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 40,
      vy: -20 - Math.random() * 50,
      life: 0.5 + Math.random() * 0.4,
      max: 0.9,
      size: 5 + Math.random() * 9,
      color,
    });
  }
  if (particles.length > 90) particles.splice(0, particles.length - 90);
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 12 * dt;
    p.size += 14 * dt;
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.fillStyle = p.color.replace('A', String(Math.max(0, Math.min(0.5, (p.life / p.max) * 0.5)).toFixed(2)));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}
