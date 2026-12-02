// APEX DRIFT — race state, car physics, AI rivals, lap/checkpoint rules.
// Pure logic (no DOM, no canvas): importable in Node for the logic test.
// The skill hook is DRIFT → BOOST: hold Space through a corner and the
// tail steps out, charging the boost meter; release with a charged meter
// and the car surges. Tucking into a rival's slipstream adds speed, and
// leaving the asphalt caps your top speed, so the racing line matters.

import { CFG, RACERS } from './config.js';
import { buildTrack } from './track.js';
import { mulberry32 } from './random.js';

export const PHASES = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACE: 'race',
  RESULTS: 'results',
};

export const MODES = { RACE: 'race', TIME_TRIAL: 'time-trial' };

export function createWorld(seed = 7) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    rng,
    phase: PHASES.TITLE,
    trackIndex: 0,
    mode: MODES.RACE,
    track: buildTrack(TRACKS[0], seed),
    trackDefs: TRACKS,
    cars: [],
    time: 0,
    raceTime: 0,
    countdown: 0,
    countdownStep: -1,
    finishedCount: 0,
    winner: null,
    bestLap: null,
    bestLapEver: null, // best lap across runs this session (title screen)
    shake: 0,
    banner: '',
    bannerTimer: 0,
    particles: null, // set by main.js (Particles) or a stub in tests
    audio: null, // set by main.js (AudioEngine) or a stub in tests
    events: [], // transient event flags the renderer/audio consume
  };
  resetGrid(world);
  return world;
}

function __trackDef(i) {
  // Kept for the logic test, which swaps layouts through setTrackDefs.
  return TRACK_DEFS[i];
}

// Track layouts are read from config at module load (see bottom of file).
let TRACK_DEFS = [];

export function setTrackDefs(defs) { TRACK_DEFS = defs; }

function makeCar(world, i, isPlayer) {
  const def = RACERS[i];
  return {
    index: i,
    name: def.name,
    color: def.color,
    dark: def.dark,
    num: def.num,
    isPlayer,
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0, // velocity components (world frame)
    speed: 0, // forward speed along heading
    steer: 0,
    drifting: false,
    driftTime: 0,
    boost: isPlayer ? 0 : 20 + world.rng() * 30,
    boosting: false,
    boostTime: 0,
    offTrack: false,
    slipstream: false,
    lap: 1,
    checkpoint: 0, // next checkpoint index to hit (0..2)
    started: false, // false until the car crosses the line for the first time (lap 1 begins)
    progress: 0, // 0..1 of current lap
    sampleIndex: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    position: i + 1,
    // AI tuning
    skill: 0.82 + world.rng() * 0.16,
    lineOffset: (world.rng() - 0.5) * 44,
    aiDriftSkill: 0.3 + world.rng() * 0.5,
    aiThrottle: 1,
    spin: 0, // brief loss of control after a hard hit
  };
}

// Place every car on the grid, staggered behind the start line.
export function resetGrid(world) {
  const track = world.track;
  const start = track.start;
  const nx = -start.ty;
  const ny = start.tx;
  const count = world.mode === MODES.TIME_TRIAL ? 1 : CFG.racers;
  world.cars = [];
  for (let i = 0; i < count; i++) {
    const car = makeCar(world, i, i === 0);
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const back = 26 + row * 34;
    car.x = start.x - start.tx * back + nx * side * 26;
    car.y = start.y - start.ty * back + ny * side * 26;
    car.angle = start.angle;
    car.sampleIndex = 0;
    car.progress = 0;
    world.cars.push(car);
  }
  world.raceTime = 0;
  world.finishedCount = 0;
  world.winner = null;
  world.bestLap = null;
}

export function selectTrack(world, i) {
  world.trackIndex = i;
  world.track = buildTrack(TRACK_DEFS[i], world.seed + i * 13);
  resetGrid(world);
}

export function setMode(world, mode) {
  world.mode = mode;
  resetGrid(world);
}

export function startCountdown(world) {
  resetGrid(world);
  world.phase = PHASES.COUNTDOWN;
  world.countdown = CFG.countdownStep * 4; // 3, 2, 1, GO
  world.countdownStep = -1;
  world.events.push({ type: 'countdown' });
}

export function startRace(world) {
  world.phase = PHASES.RACE;
  world.raceTime = 0;
  for (const car of world.cars) car.lapStart = 0;
}

// --- physics -------------------------------------------------------------

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function updateCar(world, car, ctl, dt) {
  const track = world.track;
  const fwdX = Math.cos(car.angle);
  const fwdY = Math.sin(car.angle);

  // Spin recovery after a hard collision.
  if (car.spin > 0) {
    car.spin -= dt;
    ctl = { up: false, down: false, left: false, right: false, drift: false };
  }

  // Steering authority falls with speed; drifting adds lock.
  const speedAbs = Math.abs(car.speed);
  const steerAuthority = 1 - (1 - CFG.steerAtSpeed) * Math.min(1, speedAbs / CFG.topSpeed);
  const wantDrift = ctl.drift && speedAbs > CFG.driftMinSpeed && car.speed > 0;
  const steerTarget = (ctl.left ? -1 : 0) + (ctl.right ? 1 : 0);
  const steerRate = CFG.steerRate * steerAuthority * (wantDrift ? CFG.driftSteerBoost : 1);
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 10);
  car.angle += car.steer * steerRate * dt * (car.speed >= 0 ? 1 : -1) * (speedAbs > 4 ? 1 : 0);

  // Longitudinal forces.
  let accel = 0;
  const boosting = car.boosting && car.boost > 0;
  if (ctl.up) accel += CFG.engineAccel;
  if (ctl.down) accel += car.speed > 20 ? -CFG.brakeAccel : -CFG.engineAccel * 0.55;
  if (boosting) accel += CFG.boostAccel;
  if (car.slipstream && ctl.up) accel += CFG.slipstreamBonus;

  const top = car.offTrack
    ? CFG.offTrackTopSpeed
    : boosting ? CFG.boostTopSpeed : CFG.topSpeed;
  car.speed += accel * dt;
  // Drag: proportional + rolling.
  car.speed -= car.speed * CFG.drag * dt;
  car.speed -= Math.sign(car.speed) * CFG.rollingDrag * dt;
  if (Math.abs(car.speed) < 3 && !ctl.up && !ctl.down) car.speed = 0;
  if (car.speed > top) car.speed = Math.max(top, car.speed - 900 * dt);
  if (car.speed < -CFG.reverseMax) car.speed = -CFG.reverseMax;

  // Velocity: forward component plus lateral slide; grip kills the slide.
  const grip = wantDrift ? CFG.driftGrip : CFG.grip;
  const fwdSpeed = car.vx * fwdX + car.vy * fwdY;
  const latX = car.vx - fwdX * fwdSpeed;
  const latY = car.vy - fwdY * fwdSpeed;
  const decay = Math.exp(-grip * dt);
  car.vx = fwdX * car.speed + latX * decay;
  car.vy = fwdY * car.speed + latY * decay;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Drift state + boost meter.
  const wasDrifting = car.drifting;
  car.drifting = wantDrift && Math.abs(car.steer) > 0.25;
  if (car.drifting) {
    car.driftTime += dt;
    car.boost = Math.min(100, car.boost + CFG.driftChargeRate * dt);
  } else {
    car.driftTime = 0;
  }
  if (car.boosting) {
    car.boost -= CFG.boostDrain * dt;
    car.boostTime += dt;
    if (car.boost <= 0) { car.boost = 0; car.boosting = false; }
  }
  // Releasing the handbrake with a charged meter fires the boost.
  if (wasDrifting && !car.drifting && car.boost >= CFG.boostMinToFire && !car.boosting) {
    car.boosting = true;
    car.boostTime = 0;
    world.events.push({ type: 'boost', car });
  }

  // Track position: nearest sample, off-track check, checkpoint/lap logic.
  const p = track.progressAt(car.x, car.y, car.sampleIndex);
  car.sampleIndex = p.index;
  car.offTrack = p.dist > track.halfWidth;
  const prevProgress = car.progress;
  car.progress = p.progress;
  // Crossed the start line (progress wrapped 1 -> 0).
  if (prevProgress > 0.9 && car.progress < 0.1) {
    if (!car.started) {
      // First crossing after the lights: lap 1 begins here, it is not
      // a lap completed (the grid sits behind the line).
      car.started = true;
      car.lapStart = world.raceTime;
    } else if (car.checkpoint >= 3) {
      completeLap(world, car);
    } else {
      // Cut the course: the lap does not count. The car keeps its
      // position and must go around again — the detour only costs time.
      // (Progress is NOT rewound: rewinding poisons the racing-line
      // lookahead and traps the car circling the start.)
      if (car.isPlayer && world.bannerTimer <= 0) {
        world.events.push({ type: 'cut', car });
        world.banner = 'CORNER CUT — LAP NOT COUNTED';
        world.bannerTimer = 2.2;
      }
    }
  }
  // Checkpoints must be crossed in order.
  const cpIndex = track.checkpoints[car.checkpoint];
  if (car.checkpoint < 3) {
    const idx = car.sampleIndex;
    const prev = ((car._prevSample ?? idx) + track.count) % track.count;
    const crossed = (a, b, target) => {
      // Did the car pass `target` moving forward between samples a -> b?
      const d = ((b - a) % track.count + track.count) % track.count;
      const t = ((target - a) % track.count + track.count) % track.count;
      return t <= d && d < track.count / 2;
    };
    if (crossed(prev, idx, cpIndex)) {
      car.checkpoint += 1;
      if (car.isPlayer) {
        world.events.push({ type: 'checkpoint', car, n: car.checkpoint });
        if (world.audio) world.audio.checkpoint();
      }
    }
    car._prevSample = idx;
  }

  // Slipstream: a rival directly ahead, close, same heading.
  car.slipstream = false;
  for (const other of world.cars) {
    if (other === car || other.finished) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist < CFG.slipstreamRange && dist > 18) {
      const ahead = (dx * fwdX + dy * fwdY) / dist;
      if (ahead > 0.86) { car.slipstream = true; break; }
    }
  }
}

function completeLap(world, car) {
  const lapTime = world.raceTime - car.lapStart;
  car.lapTimes.push(lapTime);
  car.lapStart = world.raceTime;
  car.checkpoint = 0;
  if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
  if (car.isPlayer) {
    if (!world.bestLap || lapTime < world.bestLap) world.bestLap = lapTime;
    if (!world.bestLapEver || lapTime < world.bestLapEver) world.bestLapEver = lapTime;
    world.events.push({ type: 'lap', car, lapTime, lap: car.lap });
    if (world.audio) world.audio.lap();
  }
  car.lap += 1;
  if (car.lap > CFG.laps) {
    car.finished = true;
    car.finishTime = world.raceTime;
    world.finishedCount += 1;
    if (!world.winner) world.winner = car;
    if (car.isPlayer) {
      world.events.push({ type: 'finish', car });
      if (world.audio) world.audio.finish();
    }
  }
}

// --- collisions ----------------------------------------------------------

function collide(world) {
  const cars = world.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 34; // car footprint diameter
      if (d > 0.01 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
        // Exchange a slice of forward speed along the impact normal.
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = -rel * CFG.collisionBounce;
          a.vx -= nx * imp;
          a.vy -= ny * imp;
          b.vx += nx * imp;
          b.vy += ny * imp;
          const hard = -rel > 260;
          if (hard) {
            const p = a.isPlayer ? a : b.isPlayer ? b : null;
            if (p) {
              p.spin = 0.35;
              world.shake = Math.min(1, world.shake + 0.6);
              world.events.push({ type: 'crash', car: p, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
              if (world.audio) world.audio.crash();
            }
          }
        }
      }
    }
  }
}

// --- AI ------------------------------------------------------------------

function aiControl(world, car, dt) {
  const track = world.track;
  const look = track.sampleAt(car.progress * track.length + CFG.aiLookahead + car.speed * 0.25);
  // Aim at a point on the racing line, offset to this car's line.
  const nx = -look.ty;
  const ny = look.tx;
  const tx = look.x + nx * car.lineOffset;
  const ty = look.y + ny * car.lineOffset;
  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // Corner speed: slow for the curvature just ahead.
  const ahead = track.sampleAt(car.progress * track.length + 260);
  const corner = Math.abs(ahead.curve);
  let targetSpeed = CFG.topSpeed * car.skill;
  if (corner > 0.0016) targetSpeed *= CFG.aiCornerSlow;
  else if (corner > 0.0009) targetSpeed *= 0.82;
  // Rubber-banding: keep the pack honest around the player.
  const player = world.cars[0];
  if (player && !car.isPlayer) {
    const gap = raceScore(car) - raceScore(player);
    targetSpeed *= 1 + clamp(-gap / 400, -CFG.aiRubberBand, CFG.aiRubberBand);
  }
  const ctl = { up: false, down: false, left: false, right: false, drift: false };
  if (car.speed < targetSpeed) ctl.up = true;
  else if (car.speed > targetSpeed + 60) ctl.down = true;
  if (diff > 0.08) ctl.right = true;
  else if (diff < -0.08) ctl.left = true;
  // Drift the sharp corners when skilled enough.
  if (corner > 0.0016 && car.speed > CFG.driftMinSpeed && world.rng() < car.aiDriftSkill * 0.5) {
    ctl.drift = true;
  }
  if (car.speed < -20) { ctl.down = false; ctl.up = true; }
  return ctl;
}

function raceScore(car) {
  return (car.finished ? 1000 - (car.finishTime ?? 9999) * 0.001 : 0)
    + (car.lap - 1) + car.progress;
}

function computePositions(world) {
  const order = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return raceScore(b) - raceScore(a);
  });
  order.forEach((car, i) => { car.position = i + 1; });
}

// --- main update ---------------------------------------------------------

export function updateWorld(world, input, dt) {
  world.time += dt;
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 1.8);

  if (world.phase === PHASES.COUNTDOWN) {
    const prevStep = world.countdownStep;
    world.countdown -= dt;
    const step = Math.floor(world.countdown / CFG.countdownStep);
    world.countdownStep = step;
    if (step !== prevStep && step >= 0 && step < 3 && world.audio) {
      world.audio.beep(step === 0 ? 880 : 440);
    }
    if (world.countdown <= 0) {
      startRace(world);
      if (world.audio) world.audio.beep(1320, 0.5);
    }
    // Cars sit on the grid, engines revving.
    return;
  }

  if (world.phase !== PHASES.RACE) return;

  world.raceTime += dt;

  // Player control from the keyboard.
  const player = world.cars[0];
  const ctl = {
    up: input.down('w', 'W', 'ArrowUp'),
    down: input.down('s', 'S', 'ArrowDown'),
    left: input.down('a', 'A', 'ArrowLeft'),
    right: input.down('d', 'D', 'ArrowRight'),
    drift: input.down(' ', 'Space'),
  };
  if (player && !player.finished) updateCar(world, player, ctl, dt);
  else if (player && player.finished) updateCar(world, player, { up: false, down: false, left: false, right: false, drift: false }, dt);

  for (let i = 1; i < world.cars.length; i++) {
    const car = world.cars[i];
    if (car.finished) {
      updateCar(world, car, { up: false, down: false, left: false, right: false, drift: false }, dt);
    } else {
      updateCar(world, car, aiControl(world, car, dt), dt);
    }
  }

  collide(world);
  computePositions(world);

  // Drift smoke + boost sparks for the player (and nearby AI).
  if (world.particles) {
    for (const car of world.cars) {
      if (car.drifting && car.speed > 200) {
        const bx = car.x - Math.cos(car.angle) * 16;
        const by = car.y - Math.sin(car.angle) * 16;
        world.particles.smoke(bx, by, car);
      }
      if (car.boosting) {
        world.particles.sparks(car.x - Math.cos(car.angle) * 18, car.y - Math.sin(car.angle) * 18);
      }
    }
  }

  // Race ends when the player finishes, or when everyone has.
  const allDone = world.cars.every((c) => c.finished);
  if ((player && player.finished) || allDone) {
    world.phase = PHASES.RESULTS;
    world.events.push({ type: 'results' });
  }
}

export function debugSnapshot(world) {
  const player = world.cars[0];
  return {
    phase: world.phase,
    track: world.track.def.name,
    mode: world.mode,
    raceTime: +world.raceTime.toFixed(2),
    lap: player ? player.lap : 0,
    position: player ? player.position : 0,
    speed: player ? Math.round(player.speed * 0.45) : 0, // px/s -> ~km/h
    boost: player ? Math.round(player.boost) : 0,
    checkpoint: player ? player.checkpoint : 0,
    progress: player ? +player.progress.toFixed(3) : 0,
    offTrack: player ? player.offTrack : false,
    drifting: player ? player.drifting : false,
    boosting: player ? player.boosting : false,
    finished: world.cars.map((c) => ({ name: c.name, lap: c.lap, finished: c.finished, finishTime: c.finishTime })),
    bestLap: world.bestLap,
    winner: world.winner ? world.winner.name : null,
  };
}

// Track layouts are wired in from config.js at the bottom so world.js
// stays importable from the logic test without a DOM.
import { TRACKS } from './config.js';
TRACK_DEFS = TRACKS;
