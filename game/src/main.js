// APEX DRIFT — entry point. Owns the animation loop, the phase machine
// (title -> countdown -> race -> results) and the ?shot= staged scenes.
// Game rules live in world.js; drawing lives in render.js.

import { CFG, TRACKS } from './config.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { Particles } from './particles.js';
import { createWorld, startCountdown, selectTrack, setMode, updateWorld, debugSnapshot, PHASES, MODES } from './world.js';
import { render } from './render.js';
import { buildScene } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sr = document.getElementById('sr');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '7', 10) || 7;

const input = new Input(canvas);
const audio = new AudioEngine();
const particles = new Particles();

let world;
let staged = false;

if (shot) {
  // Staged screenshot scene: build it, draw one frame, signal readiness.
  world = buildScene(shot, params);
  world.particles = particles;
  world.audio = audio;
  world.trackDefs = TRACKS;
  staged = true;
  // Drift scene needs visible tyre smoke in the frame.
  if (shot === 'drift') {
    const p = world.cars[0];
    for (let i = 0; i < 26; i++) {
      particles.smoke(
        p.x - Math.cos(p.angle) * (18 + i * 3) + (Math.random() - 0.5) * 14,
        p.y - Math.sin(p.angle) * (18 + i * 3) + (Math.random() - 0.5) * 14,
        p,
      );
    }
    particles.sparks(p.x - Math.cos(p.angle) * 22, p.y - Math.sin(p.angle) * 22);
  }
} else {
  world = createWorld(seed);
  world.particles = particles;
  world.audio = audio;
  world.trackDefs = TRACKS;
}

// Expose live state for playtesting and debugging (read-only snapshot).
window.__game = {
  snapshot: () => debugSnapshot(world),
  world,
};

// Keep the screen-reader line in step with the game state.
function announce() {
  if (!sr) return;
  const p = world.cars[0];
  sr.textContent = `APEX DRIFT — ${world.phase}, lap ${p ? p.lap : 0}, position ${p ? p.position : 0}, time ${world.raceTime.toFixed(1)}`;
}

let last = performance.now();
let announcedAt = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!staged) {
    handlePhaseKeys();
    // Drain one frame of world events into audio/particles.
    updateWorld(world, input, dt);
    for (const ev of world.events) {
      if (ev.type === 'boost' && ev.car.isPlayer) audio.boost();
      if (ev.type === 'crash') {
        particles.addShake(0.7);
        particles.burst(ev.x, ev.y, '#ffd166', 16, 260);
      }
      if (ev.type === 'cut') audio.beep(180, 0.3);
    }
    world.events.length = 0;
    const p = world.cars[0];
    if (p && (world.phase === PHASES.RACE || world.phase === PHASES.COUNTDOWN)) {
      audio.setEngine(Math.min(1, Math.abs(p.speed) / CFG.topSpeed), p.drifting);
    }
    if (now - announcedAt > 2000) {
      announcedAt = now;
      announce();
    }
  } else {
    // Staged scenes animate their particles a touch so the render is
    // alive, but the staged state itself does not advance. (Particles get
    // their single update below, shared with the live path.)
    world.time += dt;
  }

  particles.update(dt);
  render(ctx, world);

  if (staged && !window.__shotReady) {
    window.__shotReady = true;
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

function handlePhaseKeys() {
  if (input.consume('Enter', ' ')) {
    audio.ensure();
    if (world.phase === PHASES.TITLE) startCountdown(world);
    else if (world.phase === PHASES.RESULTS) startCountdown(world);
  }
  if (input.consume('r', 'R')) {
    if (world.phase === PHASES.RACE || world.phase === PHASES.RESULTS || world.phase === PHASES.COUNTDOWN) {
      audio.ensure();
      startCountdown(world);
    }
  }
  if (input.consume('m', 'M')) audio.toggleMute();
  if (world.phase === PHASES.TITLE) {
    if (input.consume('1')) { selectTrack(world, 0); audio.click(); }
    if (input.consume('2')) { selectTrack(world, 1); audio.click(); }
    if (input.consume('t', 'T')) {
      setMode(world, world.mode === MODES.RACE ? MODES.TIME_TRIAL : MODES.RACE);
      audio.click();
    }
  }
  // Any first gesture unlocks audio (autoplay policy).
  if (input.down('ArrowUp', 'w', 'W', 'Enter', ' ')) audio.ensure();
}

requestAnimationFrame(frame);
