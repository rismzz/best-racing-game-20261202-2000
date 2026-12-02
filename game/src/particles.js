// Tyre smoke, boost sparks and screen shake. Pure state + canvas drawing;
// the world pushes events in, render.js draws the list.

export class Particles {
  constructor() {
    this.list = [];
    this.shake = 0;
  }

  smoke(x, y, car) {
    if (this.list.length > 420) return;
    // Two puffs per call: one at each rear wheel, so the trail reads
    // as tyre smoke rather than a single blob.
    for (let k = 0; k < 2; k++) {
      this.list.push({
        kind: 'smoke',
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: -Math.cos(car.angle) * 30 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(car.angle) * 30 + (Math.random() - 0.5) * 40,
        life: 0,
        max: 0.7 + Math.random() * 0.5,
        size: 7 + Math.random() * 9,
      });
    }
  }

  sparks(x, y) {
    if (this.list.length > 420) return;
    for (let i = 0; i < 2; i++) {
      this.list.push({
        kind: 'spark',
        x, y,
        vx: (Math.random() - 0.5) * 260,
        vy: (Math.random() - 0.5) * 260,
        life: 0,
        max: 0.25 + Math.random() * 0.25,
        size: 2 + Math.random() * 2.5,
      });
    }
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      this.list.push({
        kind: 'debris',
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0,
        max: 0.4 + Math.random() * 0.4,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  addShake(amount) {
    this.shake = Math.min(1, this.shake + amount);
  }

  update(dt) {
    for (const p of this.list) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') {
        p.size += dt * 14;
        p.vx *= 1 - dt * 1.5;
        p.vy *= 1 - dt * 1.5;
      } else {
        p.vx *= 1 - dt * 2.5;
        p.vy *= 1 - dt * 2.5;
      }
    }
    this.list = this.list.filter((p) => p.life < p.max);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.6);
  }

  draw(ctx) {
    for (const p of this.list) {
      const t = 1 - p.life / p.max;
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(215, 215, 215, ${0.5 * t})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = `rgba(255, 209, 102, ${t})`;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = t;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.globalAlpha = 1;
      }
    }
  }

  shakeOffset(max) {
    if (this.shake <= 0) return { x: 0, y: 0 };
    const m = max * this.shake * this.shake;
    return { x: (Math.random() - 0.5) * m * 2, y: (Math.random() - 0.5) * m * 2 };
  }
}
