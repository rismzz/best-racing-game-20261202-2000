// Staged screenshot scenes, driven by ?shot=start|race|drift|results.
// Each scene builds its picture through the game's own rules (real cars,
// real HUD, real state) with a fixed seed, so a screenshot is a
// deterministic render of the game itself — never a mock-up. The staged
// world does not advance in main.js; only particles animate a touch.

import { CFG } from './config.js';
import { createWorld, startRace, PHASES } from './world.js';

function seedFromQuery(params) {
  const s = parseInt(params.get('seed') || '1', 10);
  return Number.isFinite(s) ? s : 1;
}

// Put the cars at plausible mid-race spots: progress 0..1 around the lap.
function placeMidRace(world, specs) {
  const track = world.track;
  specs.forEach((spec, i) => {
    const car = world.cars[i];
    if (!car) return;
    const s = track.sampleAt(spec.progress * track.length);
    const nx = -s.ty;
    const ny = s.tx;
    car.x = s.x + nx * spec.offset;
    car.y = s.y + ny * spec.offset;
    car.angle = s.angle + (spec.angleOff || 0);
    car.speed = spec.speed;
    car.vx = Math.cos(car.angle) * spec.speed;
    car.vy = Math.sin(car.angle) * spec.speed;
    car.lap = spec.lap;
    car.checkpoint = spec.checkpoint ?? 3;
    car.progress = spec.progress;
    car.sampleIndex = track.samples.indexOf(s);
    car.boost = spec.boost ?? 0;
    car.drifting = !!spec.drifting;
    car.boosting = !!spec.boosting;
    car.bestLap = spec.bestLap ?? null;
    car.lapTimes = spec.lapTimes ?? [];
    car.offTrack = !!spec.offTrack;
  });
  // Recompute positions from the staged lap/progress.
  const order = [...world.cars].sort((a, b) => (b.lap + b.progress) - (a.lap + a.progress));
  order.forEach((car, i) => { car.position = i + 1; });
}

export function buildScene(shot, params) {
  const seed = seedFromQuery(params);
  const world = createWorld(seed);
  world.phase = PHASES.TITLE;

  if (shot === 'start') {
    world.time = 6;
    return world;
  }

  if (shot === 'race') {
    startRace(world);
    world.raceTime = 74.213;
    world.bestLap = 61.482;
    placeMidRace(world, [
      { progress: 0.62, offset: 0, speed: 540, lap: 2, boost: 42, bestLap: 61.482, lapTimes: [62.104, 61.482] },
      { progress: 0.66, offset: -20, speed: 560, lap: 2, boost: 30, bestLap: 62.9, lapTimes: [63.4] },
      { progress: 0.58, offset: 24, speed: 520, lap: 2, boost: 61, bestLap: 63.1 },
      { progress: 0.55, offset: -18, speed: 500, lap: 2, boost: 12 },
      { progress: 0.51, offset: 14, speed: 480, lap: 2, boost: 78 },
      { progress: 0.47, offset: -26, speed: 470, lap: 2, boost: 5 },
    ]);
    world.cars[0].slipstream = true;
    return world;
  }

  if (shot === 'drift') {
    startRace(world);
    world.raceTime = 118.907;
    world.bestLap = 59.873;
    placeMidRace(world, [
      { progress: 0.31, offset: 8, speed: 430, lap: 3, boost: 96, drifting: true, angleOff: 0.55, bestLap: 59.873, lapTimes: [62.1, 59.873] },
      { progress: 0.36, offset: -22, speed: 470, lap: 3, boost: 40, bestLap: 61.2 },
      { progress: 0.28, offset: 20, speed: 410, lap: 3, boost: 20, drifting: true, angleOff: -0.4 },
      { progress: 0.24, offset: -14, speed: 400, lap: 3, boost: 55 },
      { progress: 0.20, offset: 26, speed: 390, lap: 3, boost: 10 },
      { progress: 0.16, offset: -24, speed: 380, lap: 3, boost: 70 },
    ]);
    const p = world.cars[0];
    return world;
  }

  if (shot === 'results') {
    startRace(world);
    world.phase = PHASES.RESULTS;
    world.raceTime = 189.432;
    world.bestLap = 59.873;
    const times = [189.432, 191.208, 193.955, 196.410, 198.077, 201.664];
    const bests = [59.873, 60.412, 61.033, 61.890, 62.204, 63.118];
    world.cars.forEach((car, i) => {
      car.finished = true;
      car.finishTime = times[i];
      car.bestLap = bests[i];
      car.lap = 4;
      car.position = i + 1;
      car.lapTimes = [bests[i], bests[i] + 1.2, bests[i] + 0.8];
    });
    world.winner = world.cars[0];
    world.finishedCount = 6;
    return world;
  }

  return world;
}
