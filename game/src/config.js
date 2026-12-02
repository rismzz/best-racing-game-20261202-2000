// APEX DRIFT — every tuning number and both track layouts in one place.
// Canvas is 1280 x 720 logical pixels; the page scales it to the window.
// World units are pixels on a track roughly 2600 x 1800; the camera
// follows the player car.

export const CFG = {
  width: 1280,
  height: 720,
  laps: 3,
  racers: 6,

  // Car physics (speed in px/s; a lap is ~5200 px, so top speed ~620 px/s
  // laps the circuit in about 55 s of clean driving).
  engineAccel: 340,
  brakeAccel: 520,
  reverseMax: 140,
  topSpeed: 620,
  offTrackTopSpeed: 240, // gravel/grass cap — cutting the corner costs you
  drag: 0.55, // 1/s proportional drag
  rollingDrag: 26,
  steerRate: 2.6, // rad/s at full lock, scaled down as speed rises
  steerAtSpeed: 0.45, // steering authority left at top speed
  grip: 7.5, // how fast lateral velocity is killed (higher = grippier)
  driftGrip: 2.6, // grip while handbraking — the tail steps out
  driftSteerBoost: 1.45, // extra lock while drifting
  driftChargeRate: 38, // boost meter (0-100) gained per second of drift
  driftMinSpeed: 240, // need this much speed before a drift can start
  boostAccel: 420, // extra acceleration while boosting
  boostTopSpeed: 800, // boosted top speed (was 780; a full meter deserves a real surge)
  boostDrain: 55, // meter per second while boosting
  boostMinToFire: 25, // need this much meter to trigger a boost
  slipstreamBonus: 55, // extra accel when tucked behind a rival
  slipstreamRange: 90,
  collisionBounce: 0.35,

  // AI
  aiLookahead: 150, // px ahead on the racing line the AI steers at
  aiCornerSlow: 0.62, // speed factor on the sharpest corners
  aiRubberBand: 0.10, // +/- speed shift per 100 px of gap to the player

  // Feel
  shakeMax: 10,
  countdownStep: 0.8, // seconds per count (3-2-1-GO)
};

// Two circuits. Points are the track centreline (closed loop, clockwise).
// Sunset Loop: fast, flowing, one hairpin. Neon Night: tighter, technical,
// run under floodlights with headlight cones.
export const TRACKS = [
  {
    id: 'sunset',
    name: 'SUNSET LOOP',
    sub: 'Fast & flowing · 5.2 km · daylight',
    halfWidth: 52,
    grass: '#3d7a34',
    grassDark: '#356b2d',
    asphalt: '#3a3f46',
    asphaltEdge: '#e8e8e8',
    night: false,
    points: [
      { x: 420, y: 300 }, { x: 700, y: 210 }, { x: 1080, y: 180 },
      { x: 1480, y: 200 }, { x: 1860, y: 260 }, { x: 2160, y: 380 },
      { x: 2300, y: 620 }, { x: 2240, y: 900 }, { x: 2050, y: 1080 },
      { x: 1780, y: 1180 }, { x: 1560, y: 1380 }, { x: 1480, y: 1620 },
      { x: 1180, y: 1680 }, { x: 860, y: 1600 }, { x: 620, y: 1420 },
      { x: 420, y: 1240 }, { x: 260, y: 980 }, { x: 220, y: 700 },
      { x: 280, y: 480 },
    ],
  },
  {
    id: 'neon',
    name: 'NEON NIGHT',
    sub: 'Tight & technical · 4.6 km · floodlights',
    halfWidth: 48,
    grass: '#14291f',
    grassDark: '#0f2018',
    asphalt: '#23262e',
    asphaltEdge: '#ffd166',
    night: true,
    points: [
      { x: 500, y: 320 }, { x: 900, y: 220 }, { x: 1300, y: 260 },
      { x: 1620, y: 420 }, { x: 1980, y: 380 }, { x: 2240, y: 560 },
      { x: 2180, y: 860 }, { x: 1900, y: 980 }, { x: 1960, y: 1240 },
      { x: 1680, y: 1480 }, { x: 1300, y: 1560 }, { x: 1020, y: 1400 },
      { x: 760, y: 1520 }, { x: 480, y: 1380 }, { x: 340, y: 1080 },
      { x: 520, y: 900 }, { x: 420, y: 620 }, { x: 300, y: 460 },
    ],
  },
];

// Racer liveries: player first, then the five AI rivals.
export const RACERS = [
  { name: 'YOU', color: '#ff5c1a', dark: '#c23a08', num: '07' },
  { name: 'VEX', color: '#00c2ff', dark: '#0077a3', num: '12' },
  { name: 'NOVA', color: '#ffe14d', dark: '#c9a400', num: '23' },
  { name: 'ORION', color: '#7dff5c', dark: '#3da31c', num: '34' },
  { name: 'BLITZ', color: '#c26bff', dark: '#7d34b8', num: '45' },
  { name: 'JUNO', color: '#ff4d6d', dark: '#b81e3e', num: '56' },
];

export const PALETTE = {
  text: '#f2f7ff',
  dim: '#9fb0c8',
  hudBg: 'rgba(6, 10, 18, 0.72)',
  hudLine: 'rgba(255, 255, 255, 0.16)',
  boost: '#00e5a0',
  boostHot: '#ffb020',
  speed: '#ffe14d',
  warn: '#ff3b30',
  smoke: 'rgba(220, 220, 220, 0.55)',
  spark: '#ffd166',
  grassLine: 'rgba(255,255,255,0.05)',
};
