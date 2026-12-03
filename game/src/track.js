// Sunset Coast Grand Prix — the coastal loop: segment table, curves, hills,
// roadside sprites and the camera projection the renderer uses.

import {
  SEG_LEN, RUMBLE, ROAD_W, CAM_DEPTH, TRACK_SECTIONS, THEMES,
} from './config.js';

function easeInOut(a, b, t) {
  return a + (b - a) * ((-Math.cos(t * Math.PI) / 2) + 0.5);
}

// A deterministic little RNG so the track is the same every load.
function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPRITE_KINDS = {
  coast: ['palm', 'umbrella', 'rock', 'sign'],
  palms: ['palm', 'palm', 'sign', 'rock'],
  hills: ['rock', 'rock', 'pine', 'sign'],
  town: ['billboard', 'lamp', 'billboard', 'palm'],
};

// One segment of road: its two end points in world space, its curve, the
// theme of the land it crosses, and the sprites standing beside it.
export function buildTrack() {
  const segments = [];
  let y = 0;
  let totalLen = 0;
  const rand = mulberry(20261202);

  for (const [length, curve, hill, theme] of TRACK_SECTIONS) {
    const themeInfo = THEMES[theme];
    for (let n = 0; n < length; n += 1) {
      const seg = {
        index: segments.length,
        curve,
        theme,
        ground: themeInfo.ground,
        groundAlt: themeInfo.groundAlt,
        sprites: [],
        cars: [],
        p1: { x: 0, y, z: totalLen },
        p2: { x: 0, y: y + hill, z: totalLen + SEG_LEN },
        clip: 0,
        fog: 0,
      };
      // x stays 0 in the table: the renderer accumulates the bend from the
      // curve of each segment as it walks forward, so the road is a loop.
      y += hill;
      totalLen += SEG_LEN;
      segments.push(seg);
    }
  }

  // The loop must close flat: ease the last stretch back to y = 0 so the
  // start/finish line sits level with the first segment.
  const tail = Math.min(160, segments.length);
  for (let i = 0; i < tail; i += 1) {
    const seg = segments[segments.length - tail + i];
    const t = i / tail;
    seg.p1.y = easeInOut(seg.p1.y, 0, t);
    seg.p2.y = easeInOut(seg.p2.y, 0, Math.min(1, t + 1 / tail));
  }

  // Sprites: deterministic per segment, denser on straights, sparser in
  // hard corners so the road stays readable — and none right on the start
  // line, where they would hang over the camera. Billboards are throttled
  // to every 24th segment: at full size they are wide, and a wall of them
  // drowns the road. The gantry stands on segment 2.
  const pickKind = (theme, seg) => {
    const kinds = SPRITE_KINDS[theme];
    let kind = kinds[Math.floor(rand() * kinds.length)];
    if (kind === 'billboard' && seg.index % 24 !== 0) kind = 'lamp';
    return kind;
  };
  for (const seg of segments) {
    if (seg.index < 8) continue;
    const info = THEMES[seg.theme];
    const gap = info.spriteGap;
    if (seg.index % gap === 0 && Math.abs(seg.curve) < 5) {
      const kind = pickKind(seg.theme, seg);
      const side = rand() > 0.5 ? 1 : -1;
      seg.sprites.push({ kind, offset: side * (1.6 + rand() * 2.2) });
    }
    if (seg.index % (gap * 3) === 1 && Math.abs(seg.curve) < 4) {
      const kind = seg.theme === 'town' && seg.index % 24 !== 0 ? 'lamp' : SPRITE_KINDS[seg.theme][0];
      seg.sprites.push({ kind, offset: (rand() > 0.5 ? 1 : -1) * (1.5 + rand() * 2.6) });
    }
  }
  segments[2].sprites.push({ kind: 'gantry', offset: 0 });
  segments[2].sprites.push({ kind: 'sign', offset: -2.4 });

  return { segments, length: totalLen };
}

// The segment the camera is inside, given a distance along the loop.
export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}

// Project a world point into screen space from the camera. Returns screen
// x/y plus a scale factor (1 at the camera, shrinking with distance).
export function project(p, cameraX, cameraY, cameraZ, width, height) {
  const dz = p.z - cameraZ;
  const scale = CAM_DEPTH / Math.max(1, dz);
  return {
    x: Math.round((width / 2) + scale * (p.x - cameraX) * (width / 2)),
    y: Math.round((height / 2) - scale * (p.y - cameraY) * (height / 2)),
    w: Math.round(scale * ROAD_W * (width / 2)),
    scale,
    z: dz,
  };
}

// Warm haze: mix an rgb triplet toward the fog colour by factor 0..1.
export function fogMix(rgb, fog) {
  const f = Math.min(1, Math.max(0, fog));
  return `rgb(${Math.round(rgb[0] + (232 - rgb[0]) * f)},${Math.round(rgb[1] + (122 - rgb[1]) * f)},${Math.round(rgb[2] + (74 - rgb[2]) * f)})`;
}

export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Shade a hex colour by a factor (1 = unchanged, <1 darker).
export function shade(hex, factor) {
  const [r, g, b] = hexRgb(hex);
  const m = (v) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
