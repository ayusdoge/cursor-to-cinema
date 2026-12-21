// All sound is made in code: wind, a soft pad per act, a rising hum while holding, a whoosh on release.

const ACT_NOTES = [220, 196, 174.61, 246.94, 261.63];

export class Sound {
  constructor() {
    this.ctx = null;
    this.on = false;
  }

  start() {
    if (this.ctx) return;
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(ctx.destination);

    // brown noise, reused for wind and whooshes
    const len = ctx.sampleRate * 3;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }

    const wind = ctx.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 260;
    lfo.connect(lfoDepth).connect(lp.frequency);
    const windGain = ctx.createGain();
    windGain.gain.value = 0.5;
    wind.connect(lp).connect(windGain).connect(this.master);
    wind.start();
    lfo.start();

    this.pad = [0, 7].map((detune) => {
      const o = ctx.createOscillator();
      o.frequency.value = ACT_NOTES[0];
      o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = 0.035;
      o.connect(g).connect(this.master);
      o.start();
      return o;
    });

    this.hum = ctx.createOscillator();
    this.hum.type = 'triangle';
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.hum.connect(this.humGain).connect(this.master);
    this.hum.start();
    this.on = true;
  }

  setAct(i) {
    if (!this.ctx) return;
    for (const o of this.pad) o.frequency.setTargetAtTime(ACT_NOTES[i] ?? ACT_NOTES[0], this.ctx.currentTime, 1.5);
  }

  hold(p) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.humGain.gain.setTargetAtTime(p > 0 ? 0.05 : 0, t, 0.08);
    this.hum.frequency.setTargetAtTime(110 + p * 220, t, 0.05);
  }

  whoosh() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(3200, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.9, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 1.4);
  }

  toggle() {
    if (!this.ctx) {
      this.start();
      return true;
    }
    this.on = !this.on;
    this.master.gain.setTargetAtTime(this.on ? 0.6 : 0, this.ctx.currentTime, 0.2);
    return this.on;
  }
}
