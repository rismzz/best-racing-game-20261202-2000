// APEX DRIFT — all drawing: the circuit, the cars, particles, HUD,
// minimap, and the title / countdown / results screens. Canvas 2D only,
// procedural shapes, no images.

import { CFG, PALETTE } from './config.js';
import { PHASES } from './world.js';

function fmtTime(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function render(ctx, world) {
  const W = CFG.width;
  const H = CFG.height;
  const player = world.cars[0];
  const track = world.track;
  const night = track.def.night;

  ctx.save();
  ctx.fillStyle = night ? '#070b08' : '#0a0e14';
  ctx.fillRect(0, 0, W, H);

  // Camera: follow the player, clamped to the world bounds.
  let camX = player ? player.x : track.start.x;
  let camY = player ? player.y : track.start.y;
  if (world.phase === PHASES.TITLE) {
    // Slow orbit around the circuit on the title screen.
    const t = world.time * 0.05;
    camX = 1300 + Math.cos(t) * 500;
    camY = 900 + Math.sin(t * 1.3) * 320;
  }
  const shake = world.particles ? world.particles.shakeOffset(CFG.shakeMax) : { x: 0, y: 0 };
  camX = Math.max(W / 2 - 80, Math.min(2520 - W / 2 + 80, camX));
  camY = Math.max(H / 2 - 60, Math.min(1800 - H / 2 + 60, camY));

  // Blit only the visible window of the static layer (screen space, so
  // the source rect is clipped to the layer — a full-layer blit costs
  // 4x the pixels in a software renderer for nothing).
  let sx = camX - W / 2 + shake.x;
  let sy = camY - H / 2 + shake.y;
  let dx = 0;
  let dy = 0;
  let sw = W;
  let sh = H;
  if (sx < 0) { dx = -sx; sw += sx; sx = 0; }
  if (sy < 0) { dy = -sy; sh += sy; sy = 0; }
  if (sx + sw > 2600) sw = 2600 - sx;
  if (sy + sh > 1840) sh = 1840 - sy;
  ctx.drawImage(getStaticLayer(world), sx, sy, sw, sh, dx, dy, sw, sh);

  ctx.translate(W / 2 - camX + shake.x, H / 2 - camY + shake.y);

  // The circuit, grass and decorations never move: they are painted once
  // per track onto an offscreen layer and blitted above, so a frame costs
  // a blit plus the cars instead of re-stroking a 950-point path four
  // times. (Software renderers crawl on the wide strokes otherwise.)
  if (world.particles) world.particles.draw(ctx);
  drawCars(ctx, world);
  if (night) drawHeadlights(ctx, world);
  ctx.restore();

  // Screen-space overlays.
  if (night) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(4,6,10,0)');
    g.addColorStop(1, 'rgba(4,6,10,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  drawHUD(ctx, world);
  if (world.phase === PHASES.TITLE) drawTitle(ctx, world);
  if (world.phase === PHASES.COUNTDOWN) drawCountdown(ctx, world);
  if (world.phase === PHASES.RESULTS) drawResults(ctx, world);
  if (world.bannerTimer > 0 && world.banner) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff3b30';
    ctx.fillText(world.banner, W / 2, 120);
  }
}

// Pre-rendered static layer: the whole world (2600 x 1840) painted once
// per track — grass, circuit, curbs, gates, decorations — then blitted.
// Rebuilt whenever the track object changes (track select / new world).
let staticLayer = null;
let staticTrack = null;

function getStaticLayer(world) {
  if (staticLayer && staticTrack === world.track) return staticLayer;
  const layer = document.createElement('canvas');
  layer.width = 2600;
  layer.height = 1840;
  const lctx = layer.getContext('2d');
  drawGround(lctx, world);
  drawTrack(lctx, world);
  drawDecor(lctx, world);
  staticLayer = layer;
  staticTrack = world.track;
  return layer;
}

function drawGround(ctx, world) {
  const track = world.track;
  ctx.fillStyle = track.def.grass;
  ctx.fillRect(0, 0, 2600, 1840);
  // Mown stripes across the whole infield for texture.
  ctx.fillStyle = track.def.grassDark;
  const stripe = 90;
  for (let x = 0; x < 2600; x += stripe * 2) {
    ctx.fillRect(x, 0, stripe, 1840);
  }
}

function traceSamples(ctx, track, close = true) {
  const s = track.samples;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  if (close) ctx.closePath();
}

function drawTrack(ctx, world) {
  const track = world.track;
  const w = track.halfWidth;
  // Grass shoulder, then asphalt, then centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = track.def.night ? '#0d1a12' : '#2c5c26';
  ctx.lineWidth = (w + 14) * 2;
  traceSamples(ctx, track);
  ctx.stroke();
  ctx.strokeStyle = track.def.asphalt;
  ctx.lineWidth = w * 2;
  traceSamples(ctx, track);
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = track.def.asphaltEdge;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.85;
  traceSamples(ctx, track);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Red/white curbs on the outside edge, dashed along the line.
  const s = track.samples;
  const step = 14;
  for (let i = 0; i < s.length; i += step) {
    const a = s[i];
    const b = s[(i + step) % s.length];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const nx = -a.ty;
    const ny = a.tx;
    ctx.strokeStyle = (Math.floor(i / step) % 2 === 0) ? '#e63946' : '#f1faee';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(mx + nx * (w + 2), my + ny * (w + 2));
    ctx.lineTo(mx + nx * (w + 9), my + ny * (w + 9));
    ctx.stroke();
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  traceSamples(ctx, track);
  ctx.stroke();
  ctx.setLineDash([]);
  // Start line: checkered strip across the track.
  const st = track.start;
  const nx = -st.ty;
  const ny = st.tx;
  for (let k = -5; k < 5; k++) {
    for (let r = 0; r < 2; r++) {
      ctx.fillStyle = (k + r) % 2 === 0 ? '#f1faee' : '#111111';
      const px = st.x + nx * (k * 10 + 5) - st.tx * (r * 6);
      const py = st.y + ny * (k * 10 + 5) - st.ty * (r * 6);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(st.angle);
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  }
  // Checkpoint gates: translucent banners across the track.
  const cols = ['#00c2ff', '#ffe14d', '#c26bff'];
  track.checkpoints.forEach((ci, i) => {
    const a = track.samples[ci];
    ctx.strokeStyle = cols[i];
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(a.x - a.ty * w, a.y + a.tx * w);
    ctx.lineTo(a.x + a.ty * w, a.y - a.tx * w);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  });
}

function drawDecor(ctx, world) {
  const track = world.track;
  for (const d of track.decor) {
    if (d.kind === 'tree') {
      ctx.fillStyle = track.def.night ? '#0d2b1a' : `rgba(20, 70, 25, ${d.shade})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = track.def.night ? '#123a22' : `rgba(34, 110, 40, ${d.shade})`;
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.2, d.y - d.r * 0.2, d.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tyre stack: three dark rings.
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = k === 0 ? '#181818' : '#222';
        ctx.beginPath();
        ctx.arc(d.x + (k - 1) * d.r * 0.9, d.y, d.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#444';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }
  // Grandstand block near the start line.
  const st = track.start;
  ctx.save();
  ctx.translate(st.x - st.tx * 120, st.y - st.ty * 120);
  ctx.rotate(st.angle);
  ctx.fillStyle = '#1c2433';
  roundRect(ctx, -70, -120, 140, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#ff5c1a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('APEX GRANDSTAND', 0, -102);
  ctx.restore();
}

function drawCars(ctx, world) {
  // Furthest first so nearer cars overlap correctly.
  const order = [...world.cars].sort((a, b) => (a.y - b.y));
  for (const car of order) drawCar(ctx, car, world);
}

function drawCar(ctx, car, world) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Slipstream shimmer behind a car being drafted.
  if (car.slipstream) {
    ctx.fillStyle = 'rgba(0, 194, 255, 0.18)';
    ctx.beginPath();
    ctx.ellipse(-30, 0, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -19, -11, 40, 24, 7);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -20, -12, 40, 24, 7);
  ctx.fill();
  ctx.fillStyle = car.dark;
  roundRect(ctx, -20, -12, 40, 24, 7);
  ctx.globalAlpha = 0.25;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Nose stripe + cockpit + rear wing.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(2, -3, 14, 6);
  ctx.fillStyle = '#10141c';
  roundRect(ctx, -6, -8, 12, 16, 4);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.fillRect(-22, -13, 5, 26);
  // Wheels.
  ctx.fillStyle = '#0c0c0c';
  ctx.fillRect(-14, -15, 9, 4);
  ctx.fillRect(8, -15, 9, 4);
  ctx.fillRect(-14, 11, 9, 4);
  ctx.fillRect(8, 11, 9, 4);
  // Number + name tag.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(car.num, -13, 4);
  ctx.restore();
  // Floating name tag (screen-aligned, above the car).
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = car.isPlayer ? '#ffffff' : 'rgba(255,255,255,0.75)';
  ctx.fillText(car.isPlayer ? 'YOU' : car.name, car.x, car.y - 26);
  if (car.isPlayer) {
    ctx.strokeStyle = '#ff5c1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Boost flame.
  if (car.boosting) {
    const bx = car.x - Math.cos(car.angle) * 24;
    const by = car.y - Math.sin(car.angle) * 24;
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, 18);
    g.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    g.addColorStop(0.5, 'rgba(255, 120, 40, 0.7)');
    g.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, 18, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHeadlights(ctx, world) {
  // Night track: a soft light cone ahead of every car.
  for (const car of world.cars) {
    const hx = car.x + Math.cos(car.angle) * 20;
    const hy = car.y + Math.sin(car.angle) * 20;
    const g = ctx.createRadialGradient(hx, hy, 4, hx + Math.cos(car.angle) * 90, hy + Math.sin(car.angle) * 90, 120);
    g.addColorStop(0, 'rgba(255, 240, 180, 0.20)');
    g.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(hx + Math.cos(car.angle) * 60, hy + Math.sin(car.angle) * 60, 110, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHUD(ctx, world) {
  if (world.phase === PHASES.TITLE) return;
  const W = CFG.width;
  const player = world.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * 0.45);
  ctx.font = 'bold 20px system-ui, sans-serif';

  // Top bar: LAP / POSITION / TIME / BEST.
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, 16, 14, 560, 56, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('LAP', 32, 32);
  ctx.fillText('POSITION', 150, 32);
  ctx.fillText('TIME', 300, 32);
  ctx.fillText('BEST LAP', 440, 32);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${Math.min(player.lap, CFG.laps)}/${CFG.laps}`, 32, 60);
  ctx.fillStyle = player.position === 1 ? '#ffe14d' : PALETTE.text;
  ctx.fillText(`${player.position}/${world.cars.length}`, 150, 60);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(fmtTime(world.raceTime), 300, 60);
  ctx.fillText(fmtTime(world.bestLap), 440, 60);

  // Speedometer + boost, bottom-left.
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, 16, CFG.height - 96, 300, 80, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SPEED', 32, CFG.height - 74);
  ctx.fillStyle = PALETTE.speed;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(String(kmh), 32, CFG.height - 36);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('km/h', 110, CFG.height - 36);
  // Boost bar.
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(player.boosting ? 'BOOST!' : 'BOOST — drift (SPACE) to charge', 150, CFG.height - 74);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, 150, CFG.height - 62, 150, 14, 7);
  ctx.fill();
  ctx.fillStyle = player.boosting ? PALETTE.boostHot : PALETTE.boost;
  if (player.boost > 0) {
    roundRect(ctx, 150, CFG.height - 62, 150 * (player.boost / 100), 14, 7);
    ctx.fill();
  }
  if (player.slipstream) {
    ctx.fillStyle = '#00c2ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    // x=215 clears the "km/h" label (ends ~x=160); same row, no overlap.
    ctx.fillText('SLIPSTREAM +SPEED', 215, CFG.height - 34);
  }
  if (player.offTrack) {
    ctx.fillStyle = PALETTE.warn;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOW', 32, CFG.height - 108);
  }
  if (player.drifting) {
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('DRIFTING…', 32, CFG.height - 108);
  }

  drawMinimap(ctx, world);
}

// Pre-rendered minimap outline (190 x 190), rebuilt per track.
let minimapLayer = null;
let minimapTrack = null;

function getMinimapLayer(world) {
  if (minimapLayer && minimapTrack === world.track) return minimapLayer;
  const track = world.track;
  const size = 190;
  const layer = document.createElement('canvas');
  layer.width = size;
  layer.height = size;
  const lctx = layer.getContext('2d');
  const sx = size / 2520;
  const sy = size / 1800;
  lctx.strokeStyle = 'rgba(255,255,255,0.55)';
  lctx.lineWidth = 5;
  lctx.lineJoin = 'round';
  lctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = s.x * sx;
    const py = s.y * sy;
    if (i === 0) lctx.moveTo(px, py);
    else lctx.lineTo(px, py);
  });
  lctx.closePath();
  lctx.stroke();
  minimapLayer = layer;
  minimapTrack = track;
  return layer;
}

function drawMinimap(ctx, world) {
  const track = world.track;
  const size = 190;
  const x0 = CFG.width - size - 16;
  const y0 = CFG.height - size - 16;
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, x0 - 8, y0 - 8, size + 16, size + 16, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();
  // The track outline is pre-rendered once per track (stroking 950
  // points every frame is the slowest thing the HUD does).
  ctx.drawImage(getMinimapLayer(world), x0, y0);
  const sx = size / 2520;
  const sy = size / 1800;
  for (const car of world.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x0 + car.x * sx, y0 + car.y * sy, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(track.def.name, x0, y0 - 14);
}

function drawTitle(ctx, world) {
  const W = CFG.width;
  const H = CFG.height;
  ctx.fillStyle = 'rgba(4, 8, 16, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5c1a';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('APEX DRIFT', W / 2, 170);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('TURBO CIRCUIT RACER', W / 2, 212);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('6 cars · 3 laps · drift to charge boost · slipstream your rivals', W / 2, 252);

  // Track cards.
  const tracks = world.trackDefs || [];
  tracks.forEach((t, i) => {
    const x = W / 2 - 330 + i * 340;
    const sel = i === world.trackIndex;
    ctx.fillStyle = sel ? 'rgba(255, 92, 26, 0.22)' : PALETTE.hudBg;
    roundRect(ctx, x, 300, 320, 110, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? '#ff5c1a' : PALETTE.hudLine;
    ctx.lineWidth = sel ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`[${i + 1}] ${t.name}`, x + 160, 340);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(t.sub, x + 160, 372);
    if (sel) {
      ctx.fillStyle = '#ff5c1a';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('● SELECTED', x + 160, 398);
    }
  });

  // Mode + best lap.
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  const modeLabel = world.mode === 'race' ? 'RACE — 6 cars' : 'TIME TRIAL — solo';
  ctx.fillText(`[T] Mode: ${modeLabel}`, W / 2, 460);
  if (world.bestLapEver) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`Session best lap: ${fmtTime(world.bestLapEver)}`, W / 2, 494);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('Press ENTER to race', W / 2, 556);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('↑/W accelerate · ↓/S brake · ←/→ steer · SPACE drift/boost · R restart · M mute', W / 2, 596);
  ctx.fillText('Drift through corners to charge BOOST — release SPACE with a full meter to surge.', W / 2, 626);
}

function drawCountdown(ctx, world) {
  const W = CFG.width;
  const H = CFG.height;
  const n = Math.ceil(world.countdown / CFG.countdownStep);
  const label = n > 0 ? String(n) : 'GO!';
  ctx.textAlign = 'center';
  ctx.fillStyle = n > 0 ? '#ffe14d' : '#00e5a0';
  ctx.font = '900 150px system-ui, sans-serif';
  ctx.fillText(label, W / 2, H / 2 + 50);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${world.track.def.name} — ${CFG.laps} laps · ${world.cars.length} cars`, W / 2, H / 2 + 110);
}

function drawResults(ctx, world) {
  const W = CFG.width;
  const H = CFG.height;
  ctx.fillStyle = 'rgba(4, 8, 16, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const player = world.cars[0];
  const order = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return (b.lap + b.progress) - (a.lap + a.progress);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = player.position === 1 ? '#ffe14d' : PALETTE.text;
  ctx.font = '900 56px system-ui, sans-serif';
  const title = player.position === 1 ? '🏆 YOU WIN!' : player.finished ? `P${player.position} — RACE COMPLETE` : 'RACE OVER';
  ctx.fillText(title, W / 2, 130);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`${world.track.def.name} · ${world.mode === 'race' ? 'Race' : 'Time Trial'} · ${CFG.laps} laps`, W / 2, 168);

  // Results table.
  const x0 = W / 2 - 320;
  const y0 = 210;
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, x0, y0, 640, 56 + order.length * 44, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('POS', x0 + 24, y0 + 34);
  ctx.fillText('DRIVER', x0 + 110, y0 + 34);
  ctx.fillText('BEST LAP', x0 + 300, y0 + 34);
  ctx.fillText('TOTAL', x0 + 460, y0 + 34);
  order.forEach((car, i) => {
    const y = y0 + 56 + i * 44 + 20;
    ctx.fillStyle = car.isPlayer ? '#ff5c1a' : PALETTE.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`P${i + 1}`, x0 + 24, y);
    ctx.fillStyle = car.color;
    ctx.fillText(`${car.name}  #${car.num}`, x0 + 110, y);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(fmtTime(car.bestLap), x0 + 300, y);
    ctx.fillText(car.finished ? fmtTime(car.finishTime) : 'DNF', x0 + 460, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`Your best lap: ${fmtTime(world.bestLap)}`, W / 2, y0 + 56 + order.length * 44 + 46);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R to race again · ENTER for a new race', W / 2, y0 + 56 + order.length * 44 + 88);
}
