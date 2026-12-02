// Track geometry: a closed Catmull-Rom spline through the centreline
// points, sampled every few pixels, with cumulative distance, tangents and
// curvature per sample. Pure math — no DOM, importable in Node.
// Checkpoints at 1/4, 1/2 and 3/4 of the lap stop corner-cutting: a lap
// only counts after all three gates are crossed in order.

import { mulberry32 } from './random.js';

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function buildTrack(def, seed = 11) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.max(6, Math.round(segLen / 6));
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      samples.push({ x: catmull(p0.x, p1.x, p2.x, p3.x, t), y: catmull(p0.y, p1.y, p2.y, p3.y, t) });
    }
  }
  // Cumulative distance + tangent + curvature per sample.
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    s.tx = next.x - prev.x;
    s.ty = next.y - prev.y;
    const tl = Math.hypot(s.tx, s.ty) || 1;
    s.tx /= tl;
    s.ty /= tl;
    if (i > 0) length += Math.hypot(s.x - prev.x, s.y - prev.y);
    s.s = length;
    s.angle = Math.atan2(s.ty, s.tx);
  }
  // Close the loop: the last sample connects back to the first.
  const total = length + Math.hypot(samples[0].x - samples[samples.length - 1].x, samples[0].y - samples[samples.length - 1].y);
  for (let i = 0; i < samples.length; i++) {
    const next = samples[(i + 1) % samples.length];
    const a0 = samples[i].angle;
    let a1 = next.angle;
    while (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
    while (a1 - a0 < -Math.PI) a1 += Math.PI * 2;
    samples[i].curve = (a1 - a0) / Math.max(1, (next.s - samples[i].s) || 6);
  }
  const m = samples.length;

  // Checkpoints at 25/50/75% of lap length (sample indices).
  const checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(f * m));

  // Decorations: trees and tyre stacks placed off the racing line.
  const rng = mulberry32(seed);
  const decor = [];
  const bounds = { minX: 120, minY: 100, maxX: 2400, maxY: 1760 };
  let guard = 0;
  while (decor.length < 90 && guard++ < 4000) {
    const x = bounds.minX + rng() * (bounds.maxX - bounds.minX);
    const y = bounds.minY + rng() * (bounds.maxY - bounds.minY);
    const near = nearest(samples, x, y, 0, m);
    if (near.dist < def.halfWidth + 46) continue; // keep the track clear
    decor.push({
      x, y,
      r: 10 + rng() * 16,
      kind: rng() < 0.72 ? 'tree' : 'tyres',
      shade: 0.75 + rng() * 0.45,
    });
  }

  // Start-line sample and grid slots (staggered, behind the line).
  const start = samples[0];

  function sampleAt(dist) {
    let d = ((dist % total) + total) % total;
    // Binary search on cumulative distance.
    let lo = 0;
    let hi = m - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].s < d) lo = mid + 1;
      else hi = mid;
    }
    return samples[lo % m];
  }

  // Nearest sample to (x, y), searching a window around a hint index
  // (cars move continuously, so the hint stays close). Falls back to a
  // full scan when the hint is stale (e.g. after a reset).
  function nearest(samplesArr, x, y, hint, count) {
    const w = 160;
    let best = null;
    let bestIdx = -1;
    let bestD = Infinity;
    const scan = (i) => {
      const idx = ((i % count) + count) % count;
      const s = samplesArr[idx];
      const dx = s.x - x;
      const dy = s.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = s; bestIdx = idx; }
    };
    if (hint >= 0) {
      for (let k = -w; k <= w; k++) scan(hint + k);
      if (bestD < 90000) return { sample: best, dist: Math.sqrt(bestD), index: bestIdx };
    }
    for (let i = 0; i < count; i++) scan(i);
    return { sample: best, dist: Math.sqrt(bestD), index: bestIdx };
  }

  return {
    def,
    samples,
    length: total,
    count: m,
    halfWidth: def.halfWidth,
    checkpoints,
    decor,
    start,
    sampleAt,
    nearestAt: (x, y, hint) => nearest(samples, x, y, hint, m),
    // Progress (0..1 of a lap) of the sample nearest (x, y).
    progressAt: (x, y, hint) => {
      const r = nearest(samples, x, y, hint, m);
      return { progress: r.sample.s / total, index: r.index, dist: r.dist, sample: r.sample };
    },
  };
}
