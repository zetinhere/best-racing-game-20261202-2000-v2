// Sunset Coast Grand Prix — the pseudo-3D world: sunset sky, sea, mountains,
// the road itself, roadside sprites and the cars on it.

import {
  VIEW_W, VIEW_H, SEG_LEN, RUMBLE, LANES, ROAD_W, CAM_HEIGHT, CAM_DEPTH,
  DRAW_DIST, PLAYER_Z, MAX_SPEED, CAR_HALF_W, ROAD, SKY,
} from './config.js';
import { findSegment, project, fogMix, hexRgb, shade } from './track.js';

const TAU = Math.PI * 2;

// --- helpers ----------------------------------------------------------------
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function groundColor(seg) {
  const stripe = Math.floor(seg.index / RUMBLE) % 2 === 0;
  return stripe ? seg.ground : seg.groundAlt;
}

function roadColor(seg) {
  const stripe = Math.floor(seg.index / RUMBLE) % 2 === 0;
  return stripe ? ROAD.light : ROAD.dark;
}

// --- sky, sea and mountains --------------------------------------------------
export function drawSky(ctx, race, t) {
  const W = VIEW_W;
  const H = VIEW_H;
  const horizon = Math.round(H * 0.52);
  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, SKY.top);
  g.addColorStop(0.55, SKY.mid);
  g.addColorStop(0.85, SKY.low);
  g.addColorStop(1, SKY.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, horizon + 2);

  // The sun, low over the sea, sliding a little with the road's bend.
  const bend = race && race.player ? -race.player.x * 14 : 0;
  const sunX = W * 0.68 + bend;
  const sunY = horizon - 58;
  const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 150);
  glow.addColorStop(0, SKY.sunGlow);
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = SKY.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, TAU);
  ctx.fill();
  // Sun stripes: the classic sunset slats.
  ctx.fillStyle = SKY.low;
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(sunX - 36, sunY - 8 + i * 13, 72, 5);
  }

  // The sea: a glittering band on the right of the horizon.
  ctx.fillStyle = SKY.sea;
  ctx.fillRect(W * 0.52, horizon - 16, W * 0.48, 18);
  ctx.fillStyle = SKY.seaLight;
  for (let i = 0; i < 14; i += 1) {
    const x = W * 0.54 + ((i * 53 + Math.floor(t * 30) * 7) % Math.floor(W * 0.44));
    ctx.fillRect(x, horizon - 13 + (i % 3) * 5, 26 - (i % 3) * 6, 2);
  }

  // Two mountain ridges, parallaxed by the player's steering.
  ridge(ctx, W, horizon, 0.16, SKY.mountainFar, 0.9 + bend * 0.02, 42);
  ridge(ctx, W, horizon, 0.32, SKY.mountainNear, 1.6 + bend * 0.05, 26);
}

function ridge(ctx, W, horizon, base, color, phase, amp) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let x = 0; x <= W; x += 16) {
    const y = horizon - base * 120
      - Math.abs(Math.sin(x * 0.006 + phase)) * amp
      - Math.abs(Math.sin(x * 0.013 + phase * 2)) * amp * 0.5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, horizon + 2);
  ctx.closePath();
  ctx.fill();
}

// --- the road ----------------------------------------------------------------
export function drawRoad(ctx, race) {
  const track = race.track;
  const p = race.player;
  const W = VIEW_W;
  const H = VIEW_H;
  const N = track.segments.length;

  const base = findSegment(track, p.z);
  const basePct = (p.z % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(track, p.z + PLAYER_Z);
  const playerPct = ((p.z + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.y, playerSeg.p2.y, playerPct);
  const playerX = p.x * ROAD_W;

  let maxY = H;
  let x = 0;
  let dx = -(base.curve * basePct);

  for (let n = 0; n < DRAW_DIST; n += 1) {
    const seg = track.segments[(base.index + n) % N];
    seg.looped = seg.index < base.index;
    seg.fog = 1 - Math.pow(1 - n / DRAW_DIST, 2.2);
    const camZ = p.z - (seg.looped ? track.length : 0);
    seg.p1s = project(seg.p1, playerX - x, playerY + CAM_HEIGHT, camZ, W, H);
    seg.p2s = project(seg.p2, playerX - x - dx, playerY + CAM_HEIGHT, camZ, W, H);
    x += dx;
    dx += seg.curve;
    seg.clip = maxY;
    seg.hidden = seg.p1s.z <= CAM_DEPTH || seg.p2s.y >= seg.p1s.y || seg.p2s.y >= maxY;
    if (seg.hidden) continue;
    drawSegment(ctx, seg, W);
    maxY = seg.p1s.y;
  }

  // Back to front: sprites and cars, clipped by the hill in front of them.
  // A car close to the camera sits on a segment the road pass already
  // culled (its far edge is below the screen), so cars are culled only
  // when they are behind the camera — otherwise a rival alongside the
  // player would vanish the moment it drew level.
  for (let n = DRAW_DIST - 1; n >= 0; n -= 1) {
    const seg = track.segments[(base.index + n) % N];
    if (seg.p1s.z <= CAM_DEPTH) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clip);
    ctx.clip();
    for (const sprite of seg.sprites) drawSprite(ctx, seg, sprite, W);
    for (const car of seg.cars) drawRivalCar(ctx, seg, car, W, H);
    ctx.restore();
  }
}

function drawSegment(ctx, seg, W) {
  const p1 = seg.p1s;
  const p2 = seg.p2s;
  const fog = seg.fog;

  // Ground: the land on either side of the road.
  ctx.fillStyle = fogMix(hexRgb(groundColor(seg)), fog);
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);

  // Rumble strips, then the asphalt.
  const r1 = p1.w * 1.16;
  const r2 = p2.w * 1.16;
  const stripe = Math.floor(seg.index / RUMBLE) % 2 === 0;
  poly(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y,
    fogMix(hexRgb(stripe ? ROAD.edgeLight : ROAD.edgeDark), fog));
  poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
    fogMix(hexRgb(roadColor(seg)), fog));

  // Lane dashes, only on the light stripes so they read as dashes.
  if (stripe) {
    const lw1 = (p1.w * 2) / 32;
    const lw2 = (p2.w * 2) / 32;
    for (let lane = 1; lane < LANES; lane += 1) {
      const lx1 = p1.x - p1.w + (p1.w * 2 * lane) / LANES;
      const lx2 = p2.x - p2.w + (p2.w * 2 * lane) / LANES;
      poly(ctx, lx1 - lw1, p1.y, lx1 + lw1, p1.y, lx2 + lw2, p2.y, lx2 - lw2, p2.y,
        fogMix(hexRgb(ROAD.lineLight), fog));
    }
  }

  // The start/finish line: a chequered band across the asphalt.
  if (seg.index === 2) {
    const cells = 12;
    for (let i = 0; i < cells; i += 1) {
      const f0 = i / cells;
      const f1 = (i + 1) / cells;
      const ax = lerp(p1.x - p1.w, p1.x + p1.w, f0);
      const bx = lerp(p1.x - p1.w, p1.x + p1.w, f1);
      const cx = lerp(p2.x - p2.w, p2.x + p2.w, f1);
      const ddx = lerp(p2.x - p2.w, p2.x + p2.w, f0);
      poly(ctx, ax, p1.y, bx, p1.y, cx, p2.y, ddx, p2.y, i % 2 === 0 ? '#111111' : '#f5f5f5');
    }
  }
}

// --- roadside sprites ----------------------------------------------------------
function spriteScreen(seg, sprite, W) {
  const scale = seg.p1s.scale;
  const destX = seg.p1s.x + scale * sprite.offset * ROAD_W * (W / 2);
  const destY = seg.p1s.y;
  return { x: destX, y: destY, scale };
}

export function drawSprite(ctx, seg, sprite, W) {
  const s = spriteScreen(seg, sprite, W);
  const u = s.scale * (W / 2); // one world unit on screen, at this depth
  switch (sprite.kind) {
    case 'palm': drawPalm(ctx, s.x, s.y, u); break;
    case 'pine': drawPine(ctx, s.x, s.y, u); break;
    case 'rock': drawRock(ctx, s.x, s.y, u); break;
    case 'umbrella': drawUmbrella(ctx, s.x, s.y, u); break;
    case 'billboard': drawBillboard(ctx, s.x, s.y, u); break;
    case 'lamp': drawLamp(ctx, s.x, s.y, u); break;
    case 'sign': drawChevron(ctx, s.x, s.y, u); break;
    case 'gantry': drawGantry(ctx, seg, W); break;
    default: break;
  }
}

// Sprite sizes are in world units: u is screen pixels per world unit at
// this depth, so a palm (~2,600 tall) stands a little taller than half the
// road is wide (ROAD_W 2,200), the way it should.
function drawPalm(ctx, x, y, u) {
  const trunkH = u * 2600;
  const topX = x + u * 400;
  const topY = y - trunkH;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = Math.max(1, u * 170);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + u * 160, y - trunkH * 0.6, topX, topY);
  ctx.stroke();
  ctx.strokeStyle = '#2f9e5f';
  ctx.lineWidth = Math.max(1, u * 120);
  for (let i = 0; i < 6; i += 1) {
    const a = (-Math.PI / 6) - (i * Math.PI) / 7;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(a) * u * 1150, topY + Math.sin(a) * u * 700 - u * 230,
      topX + Math.cos(a) * u * 2000, topY + Math.sin(a) * u * 1100 + u * 380,
    );
    ctx.stroke();
  }
}

function drawPine(ctx, x, y, u) {
  const h = u * 3000;
  ctx.fillStyle = '#2c6e4f';
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x - u * 1100, y - h * 0.45);
  ctx.lineTo(x - u * 550, y - h * 0.45);
  ctx.lineTo(x - u * 1300, y);
  ctx.lineTo(x + u * 1300, y);
  ctx.lineTo(x + u * 550, y - h * 0.45);
  ctx.lineTo(x + u * 1100, y - h * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - u * 140, y - h * 0.12, u * 280, h * 0.12);
}

function drawRock(ctx, x, y, u) {
  ctx.fillStyle = '#8d8578';
  ctx.beginPath();
  ctx.moveTo(x - u * 1000, y);
  ctx.lineTo(x - u * 700, y - u * 900);
  ctx.lineTo(x + u * 200, y - u * 1200);
  ctx.lineTo(x + u * 1000, y - u * 500);
  ctx.lineTo(x + u * 900, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a89e8d';
  ctx.beginPath();
  ctx.moveTo(x - u * 700, y - u * 900);
  ctx.lineTo(x + u * 200, y - u * 1200);
  ctx.lineTo(x + u * 500, y - u * 600);
  ctx.lineTo(x - u * 200, y - u * 400);
  ctx.closePath();
  ctx.fill();
}

function drawUmbrella(ctx, x, y, u) {
  ctx.strokeStyle = '#8a6b4a';
  ctx.lineWidth = Math.max(1, u * 80);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - u * 1600);
  ctx.stroke();
  ctx.fillStyle = '#ff5d73';
  ctx.beginPath();
  ctx.moveTo(x - u * 1400, y - u * 1600);
  ctx.quadraticCurveTo(x, y - u * 3000, x + u * 1400, y - u * 1600);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.moveTo(x - u * 450, y - u * 1600);
  ctx.quadraticCurveTo(x, y - u * 2500, x + u * 450, y - u * 1600);
  ctx.closePath();
  ctx.fill();
}

function drawBillboard(ctx, x, y, u) {
  const w = u * 3200;
  const h = u * 1600;
  const top = y - u * 3400;
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(x - u * 150, y - u * 1800, u * 300, u * 1800);
  ctx.fillStyle = '#20202c';
  ctx.fillRect(x - w / 2 - u * 120, top - u * 120, w + u * 240, h + u * 240);
  const g = ctx.createLinearGradient(x - w / 2, top, x + w / 2, top);
  g.addColorStop(0, '#ff7a3d');
  g.addColorStop(1, '#ff2e63');
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2, top, w, h);
  // Far away the board is a speck: leave its text off until it is big
  // enough to read, or it renders as a smudge on the horizon.
  if (w < 60) return;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(6, u * 620)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET GP', x, top + h * 0.38);
  ctx.font = `${Math.max(5, u * 360)}px sans-serif`;
  ctx.fillText('COAST · 3 LAPS', x, top + h * 0.74);
}

function drawLamp(ctx, x, y, u) {
  ctx.strokeStyle = '#2c2c38';
  ctx.lineWidth = Math.max(1, u * 100);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - u * 3400);
  ctx.quadraticCurveTo(x + u * 700, y - u * 3600, x + u * 900, y - u * 3100);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(x + u * 900, y - u * 3000, u * 280, 0, TAU);
  ctx.fill();
}

function drawChevron(ctx, x, y, u) {
  const w = u * 1600;
  const h = u * 1100;
  const top = y - u * 2600;
  ctx.fillStyle = '#f5f0e0';
  ctx.fillRect(x - w / 2, top, w, h);
  ctx.fillStyle = '#d23c3c';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.28, top + h * 0.18);
  ctx.lineTo(x + w * 0.05, top + h * 0.5);
  ctx.lineTo(x - w * 0.28, top + h * 0.82);
  ctx.lineTo(x - w * 0.02, top + h * 0.82);
  ctx.lineTo(x + w * 0.3, top + h * 0.5);
  ctx.lineTo(x - w * 0.02, top + h * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(x - u * 80, top + h, u * 160, u * 1400);
}

function drawGantry(ctx, seg, W) {
  const p1 = seg.p1s;
  const p2 = seg.p2s;
  // Right overhead the arch is wider than the screen and reads as abstract
  // triangles: leave it out until the car is far enough back to see it.
  if (p1.w > 1000) return;
  const top1 = p1.y - p1.w * 0.42;
  const top2 = p2.y - p2.w * 0.42;
  // Two posts and a chequered beam across the road.
  ctx.fillStyle = '#23232e';
  ctx.fillRect(p1.x - p1.w * 1.18, top1, p1.w * 0.1, p1.y - top1);
  ctx.fillRect(p1.x + p1.w * 1.08, top1, p1.w * 0.1, p1.y - top1);
  const cells = 14;
  for (let i = 0; i < cells; i += 1) {
    const f0 = i / cells;
    const f1 = (i + 1) / cells;
    const ax = lerp(p1.x - p1.w * 1.08, p1.x + p1.w * 1.08, f0);
    const bx = lerp(p1.x - p1.w * 1.08, p1.x + p1.w * 1.08, f1);
    const cx = lerp(p2.x - p2.w * 1.08, p2.x + p2.w * 1.08, f1);
    const ddx = lerp(p2.x - p2.w * 1.08, p2.x + p2.w * 1.08, f0);
    poly(ctx, ax, top1, bx, top1, cx, top2, ddx, top2, i % 2 === 0 ? '#14141c' : '#f5f5f5');
  }
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold ${Math.max(8, p1.w * 0.09)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('SUNSET COAST GP', p1.x, top1 - 4);
}

// --- cars --------------------------------------------------------------------
const SILHOUETTES = {
  wedge: { roof: 0.52, window: 0.34, spoiler: true, wide: 1.06 },
  coupe: { roof: 0.58, window: 0.4, spoiler: false, wide: 1.0 },
  hatch: { roof: 0.66, window: 0.46, spoiler: true, wide: 0.94 },
};

// Draw a rival from behind, standing on the road at its segment. car is a
// rival object {offset, def}; seg is the segment it sits on.
export function drawRivalCar(ctx, seg, car, W, H) {
  const scale = seg.p1s.scale;
  const x = seg.p1s.x + scale * car.offset * ROAD_W * (W / 2);
  const y = seg.p1s.y;
  const w = CAR_HALF_W * 2 * scale * (W / 2);
  if (w < 3) return;
  drawCarBody(ctx, x, y, w, car.def, false, 0);
  void H;
}

function drawCarBody(ctx, x, y, w, def, isPlayer, tilt) {
  const shape = SILHOUETTES[def.silhouette] ?? SILHOUETTES.coupe;
  const bodyW = w * shape.wide;
  const bodyH = w * 0.42;
  const wheelH = w * 0.085;
  ctx.save();
  ctx.translate(x, y);
  if (tilt) ctx.rotate(tilt);
  ctx.translate(-x, -y);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y - wheelH * 0.2, bodyW * 0.52, wheelH * 0.7, 0, 0, TAU);
  ctx.fill();

  // Wheels.
  ctx.fillStyle = '#14141a';
  const wheelW = bodyW * 0.13;
  ctx.fillRect(x - bodyW * 0.5, y - wheelH, wheelW, wheelH);
  ctx.fillRect(x + bodyW * 0.5 - wheelW, y - wheelH, wheelW, wheelH);

  // Body: a wide wedge with a tapered nose-up rear.
  const top = y - bodyH;
  const roofTop = top - bodyH * shape.roof;
  const mid = y - bodyH * 0.72;
  ctx.fillStyle = shade(def.color, 0.92);
  ctx.beginPath();
  ctx.moveTo(x - bodyW * 0.5, y - wheelH * 0.4);
  ctx.lineTo(x - bodyW * 0.46, mid);
  ctx.lineTo(x - bodyW * 0.34, roofTop + bodyH * 0.22);
  ctx.lineTo(x - bodyW * 0.3, roofTop);
  ctx.lineTo(x + bodyW * 0.3, roofTop);
  ctx.lineTo(x + bodyW * 0.34, roofTop + bodyH * 0.22);
  ctx.lineTo(x + bodyW * 0.46, mid);
  ctx.lineTo(x + bodyW * 0.5, y - wheelH * 0.4);
  ctx.closePath();
  ctx.fill();

  // Rear window.
  ctx.fillStyle = '#1d2733';
  ctx.beginPath();
  ctx.moveTo(x - bodyW * 0.27, roofTop + bodyH * 0.06);
  ctx.lineTo(x + bodyW * 0.27, roofTop + bodyH * 0.06);
  ctx.lineTo(x + bodyW * 0.31, roofTop + bodyH * 0.22);
  ctx.lineTo(x - bodyW * 0.31, roofTop + bodyH * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x - bodyW * 0.24, roofTop + bodyH * 0.08, bodyW * 0.1, bodyH * 0.12);

  // Spoiler, where the silhouette has one.
  if (shape.spoiler) {
    ctx.fillStyle = def.dark;
    ctx.fillRect(x - bodyW * 0.42, roofTop + bodyH * 0.3, bodyW * 0.84, bodyH * 0.07);
    ctx.fillRect(x - bodyW * 0.4, roofTop + bodyH * 0.37, bodyW * 0.05, bodyH * 0.1);
    ctx.fillRect(x + bodyW * 0.35, roofTop + bodyH * 0.37, bodyW * 0.05, bodyH * 0.1);
  }

  // Tail lights, bumper and plate.
  const lightY = y - bodyH * 0.34;
  ctx.fillStyle = '#ff2a3c';
  ctx.fillRect(x - bodyW * 0.44, lightY, bodyW * 0.16, bodyH * 0.1);
  ctx.fillRect(x + bodyW * 0.28, lightY, bodyW * 0.16, bodyH * 0.1);
  ctx.fillStyle = def.dark;
  ctx.fillRect(x - bodyW * 0.5, y - bodyH * 0.16, bodyW, bodyH * 0.14);
  ctx.fillStyle = '#e8ecf2';
  ctx.fillRect(x - bodyW * 0.09, y - bodyH * 0.3, bodyW * 0.18, bodyH * 0.11);
  ctx.fillStyle = '#23232e';
  ctx.font = `bold ${Math.max(5, bodyH * 0.08)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isPlayer ? 'YOU' : def.name ?? '', x, y - bodyH * 0.245);

  ctx.restore();
}

// The player's car, big at the bottom centre, leaning into the steering.
export function drawPlayerCar(ctx, race, t) {
  const p = race.player;
  if (!p) return;
  const W = VIEW_W;
  const H = VIEW_H;
  const speedRatio = p.speed / MAX_SPEED;
  const bounce = p.offroad ? Math.sin(t * 55) * 3 * speedRatio : Math.sin(t * 31) * 1.2 * speedRatio;
  const shakeX = p.offroad ? (Math.random() - 0.5) * 6 : 0;
  const x = W / 2 + p.steer * 46 + shakeX;
  const y = H + 26 + bounce;
  const w = 400 * (1 + speedRatio * 0.04);
  const tilt = -p.steer * 0.045;
  drawCarBody(ctx, x, y, w, p.car, true, tilt);

  // Brake lights flare.
  const braking = race.input && race.input.down;
  if (braking || p.bumped > 0) {
    ctx.fillStyle = 'rgba(255,42,60,0.85)';
    ctx.beginPath();
    ctx.ellipse(x - w * 0.24, y - w * 0.16, w * 0.05, w * 0.02, 0, 0, TAU);
    ctx.ellipse(x + w * 0.24, y - w * 0.16, w * 0.05, w * 0.02, 0, 0, TAU);
    ctx.fill();
  }

  // Nitro flame.
  if (p.nitroActive) {
    const flick = 0.7 + Math.random() * 0.5;
    ctx.fillStyle = `rgba(90,200,255,${0.75 * flick})`;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.16, y - w * 0.05);
    ctx.lineTo(x, y + w * 0.22 * flick);
    ctx.lineTo(x + w * 0.16, y - w * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255,220,120,${0.8 * flick})`;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.08, y - w * 0.05);
    ctx.lineTo(x, y + w * 0.13 * flick);
    ctx.lineTo(x + w * 0.08, y - w * 0.05);
    ctx.closePath();
    ctx.fill();
  }
}

// Speed streaks at the screen edges when the car is flat out.
export function drawSpeedLines(ctx, race) {
  const p = race.player;
  if (!p) return;
  const ratio = p.speed / MAX_SPEED;
  if (ratio < 0.72) return;
  const alpha = (ratio - 0.72) / 0.28;
  ctx.strokeStyle = `rgba(255,255,255,${0.28 * alpha})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const side = i % 2 === 0 ? 0 : 1;
    const x = side === 0 ? 20 + (i * 37) % 160 : VIEW_W - 20 - ((i * 53) % 160);
    const y = ((i * 173 + performance.now() * 0.9) % (VIEW_H + 120)) - 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (side === 0 ? -14 : 14), y + 90);
    ctx.stroke();
  }
}
