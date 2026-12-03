// Sunset Coast Grand Prix — tuning, track recipe, cars and palettes.
// A pseudo-3D highway racer: one coastal loop, 3 laps, 6 cars on the grid.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// --- pseudo-3D camera -------------------------------------------------------
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per light/dark road stripe
export const LANES = 3;              // lanes across the road
export const ROAD_W = 2200;          // half-width of the road in world units
export const CAM_HEIGHT = 1080;      // camera height above the road
export const FOV = 100;              // field of view in degrees
export const CAM_DEPTH = 1 / Math.tan(((FOV / 2) * Math.PI) / 180);
export const DRAW_DIST = 200;        // segments drawn ahead of the camera
export const PLAYER_Z = CAM_HEIGHT * CAM_DEPTH; // camera sits this far behind the player car

// --- driving ----------------------------------------------------------------
export const MAX_SPEED = SEG_LEN * 62;      // top speed, world units per second
export const ACCEL = MAX_SPEED / 4.5;       // full-throttle acceleration
export const BRAKE = MAX_SPEED * 0.95;      // braking force
export const DECEL = MAX_SPEED / 6;         // lift-off drag
export const OFFROAD_DECEL = MAX_SPEED * 0.9;
export const OFFROAD_LIMIT = MAX_SPEED / 3.2; // fastest you can go on the sand
export const CENTRIFUGAL = 0.2;            // how hard curves throw the car out
export const STEER_RATE = 3.2;              // lateral speed factor
export const NITRO_BOOST = MAX_SPEED * 0.38;
export const NITRO_TIME = 2.6;              // seconds of boost per charge
export const CAR_LEN = SEG_LEN * 0.9;       // collision length of a car
export const CAR_HALF_W = 620;              // collision half-width of a car

export const LAPS = 3;
export const RIVAL_COUNT = 5;

// --- track recipe -----------------------------------------------------------
// Each entry: [length in segments, curve (-6..6), hill, theme].
// curve: negative bends left, positive bends right. hill: rise (+) / fall (-)
// in world units per segment. theme picks the roadside scenery.
// The loop is 2,520 segments (504,000 units): about a minute a lap at
// racing speed, so each corner gets time to matter.
export const TRACK_SECTIONS = [
  [336, 0, 0, 'town'],     // start/finish straight through the marina town
  [288, 2, 6, 'coast'],    // gentle right, climbing along the cliff
  [240, 4, 0, 'coast'],    // sweeping right above the sea
  [192, 0, -10, 'coast'],  // downhill run to the beach
  [360, -3, 0, 'palms'],   // long left sweeper under the palms
  [168, 0, 14, 'palms'],   // climb out of the beach road
  [264, -5, 0, 'hills'],   // hard left through the headland
  [144, 0, -16, 'hills'],  // steep drop, braking zone
  [312, 3, 4, 'town'],     // right-hander back into town
  [216, 0, 0, 'town'],     // home straight, gantry in sight
];

// Scenery themes: what lines each side of the road.
export const THEMES = {
  coast: { ground: '#c98a4b', groundAlt: '#bd7f42', side: 'sea', spriteGap: 5 },
  palms: { ground: '#7da95c', groundAlt: '#74a054', side: 'palms', spriteGap: 4 },
  hills: { ground: '#6f8f5a', groundAlt: '#678653', side: 'hills', spriteGap: 6 },
  town: { ground: '#8a7f8d', groundAlt: '#837784', side: 'town', spriteGap: 4 },
};

// --- cars -------------------------------------------------------------------
// The three cars the player can pick, and the five rivals. silhouette picks
// the rear-view body shape the renderer draws; top/accel/grip are 0..1.
export const PLAYER_CARS = [
  { id: 'comet', name: 'Comet GT', color: '#ff4d6d', dark: '#b3122f', top: 0.97, accel: 0.9, grip: 0.92, silhouette: 'wedge' },
  { id: 'marlin', name: 'Marlin S', color: '#2fb7ff', dark: '#0a5f9e', top: 1.0, accel: 0.82, grip: 0.86, silhouette: 'coupe' },
  { id: 'turtle', name: 'Tortuga', color: '#ffc53d', dark: '#a67c00', top: 0.92, accel: 1.0, grip: 1.0, silhouette: 'hatch' },
];

export const RIVALS = [
  { name: 'VEX', color: '#9b5cff', dark: '#5b21b6', top: 0.965, accel: 0.9, grip: 0.9, silhouette: 'wedge', skill: 0.97 },
  { name: 'JUNO', color: '#2ee6a8', dark: '#0a7a52', top: 0.955, accel: 0.88, grip: 0.94, silhouette: 'coupe', skill: 0.95 },
  { name: 'KIP', color: '#ff8a3d', dark: '#a34d00', top: 0.945, accel: 0.92, grip: 0.88, silhouette: 'hatch', skill: 0.93 },
  { name: 'ROOK', color: '#e8e8f0', dark: '#6d6d80', top: 0.935, accel: 0.86, grip: 0.96, silhouette: 'coupe', skill: 0.9 },
  { name: 'MIRA', color: '#ff5ce1', dark: '#8f1d7c', top: 0.925, accel: 0.84, grip: 0.9, silhouette: 'wedge', skill: 0.88 },
];

// --- sunset palette ---------------------------------------------------------
export const SKY = {
  top: '#241145',
  mid: '#7a2d63',
  low: '#e85d3d',
  horizon: '#ffb347',
  sun: '#ffd76a',
  sunGlow: 'rgba(255, 190, 90, 0.55)',
  sea: '#274b7a',
  seaLight: '#4d8fd1',
  mountainFar: '#5b2a63',
  mountainNear: '#3c1c50',
};
export const FOG_COLOR = [232, 122, 74]; // warm haze the road melts into
export const ROAD = {
  light: '#4a4a58',
  dark: '#454550',
  lineLight: '#f2ede0',
  lineDark: '#e8e2d0',
  edgeLight: '#ff5d73',
  edgeDark: '#f2f2f2',
};
