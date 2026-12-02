// Synthesized WebAudio: engine hum pitched by speed, drift noise, and
// race SFX. No audio files, no network. The engine is two oscillators
// whose pitch follows the player's speed, plus a filtered noise loop
// that only sounds while drifting.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this._engineOsc1 = null;
    this._engineOsc2 = null;
    this._engineGain = null;
    this._driftSrc = null;
    this._driftGain = null;
    this._musicTimer = null;
    this._step = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this._startEngine();
    this._startMusic();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // Engine hum: pitch and loudness follow speed 0..1. The second
  // oscillator sits a fifth above the first for a fuller engine note.
  setEngine(speed01, drifting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 55 + speed01 * 165;
    if (this._engineOsc1) {
      this._engineOsc1.frequency.setTargetAtTime(f, t, 0.06);
      this._engineOsc2.frequency.setTargetAtTime(f * 1.5 + 2, t, 0.06);
      this._engineGain.gain.setTargetAtTime(0.05 + speed01 * 0.09, t, 0.1);
    }
    if (this._driftGain) {
      this._driftGain.gain.setTargetAtTime(drifting ? 0.16 : 0, t, 0.08);
    }
  }

  _startEngine() {
    const ctx = this.ctx;
    this._engineGain = ctx.createGain();
    this._engineGain.gain.value = 0.05;
    this._engineGain.connect(this.master);
    this._engineOsc1 = ctx.createOscillator();
    this._engineOsc1.type = 'sawtooth';
    this._engineOsc1.frequency.value = 55;
    this._engineOsc2 = ctx.createOscillator();
    this._engineOsc2.type = 'square';
    this._engineOsc2.frequency.value = 82;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    this._engineOsc1.connect(lp);
    this._engineOsc2.connect(lp);
    lp.connect(this._engineGain);
    this._engineOsc1.start();
    this._engineOsc2.start();
    // Drift noise: a looping noise buffer through a bandpass, gated.
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._driftSrc = ctx.createBufferSource();
    this._driftSrc.buffer = buf;
    this._driftSrc.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.8;
    this._driftGain = ctx.createGain();
    this._driftGain.gain.value = 0;
    this._driftSrc.connect(bp);
    bp.connect(this._driftGain);
    this._driftGain.connect(this.master);
    this._driftSrc.start();
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  beep(freq, dur = 0.18) { this._tone(freq, dur, 'square', 0.16); }
  checkpoint() { this._tone(660, 0.09, 'sine', 0.16); setTimeout(() => this._tone(990, 0.12, 'sine', 0.16), 70); }
  lap() { [523, 659, 784].forEach((f, i) => setTimeout(() => this._tone(f, 0.14, 'triangle', 0.16), i * 80)); }
  boost() { this._noise(0.45, 0.2, 2600); this._tone(220, 0.4, 'sawtooth', 0.12, 880); }
  crash() { this._noise(0.35, 0.32, 800); this._tone(140, 0.3, 'sawtooth', 0.2, 45); }
  finish() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this._tone(f, 0.22, 'triangle', 0.18), i * 110)); }
  click() { this._tone(700, 0.05, 'square', 0.08); }

  // A driving bass line under the race: Am – G – F – E, one step per
  // 0.38 s, low in the mix so the engine stays on top.
  _startMusic() {
    if (this._musicTimer) return;
    const roots = [110, 98, 87.31, 82.41];
    this._musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const root = roots[this._step % roots.length];
      this._musicNote(root, 0.36, 'triangle', 0.4);
      if (this._step % 2 === 0) this._musicNote(root * 2, 0.18, 'sine', 0.14);
      this._step += 1;
    }, 380);
  }

  _musicNote(freq, dur, type, vol) {
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
}
