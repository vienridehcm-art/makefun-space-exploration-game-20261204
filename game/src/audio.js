// STARFARER: The Long Dark — all sound is synthesised with WebAudio.
// No audio files, no network: oscillators and filtered noise only.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.thrustOsc = null;
    this.thrustGain = null;
    this.ambientOn = false;
  }

  // Called from the first user gesture (click or keypress).
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  // A quiet two-note pad that loops under everything.
  startAmbient() {
    if (!this.ctx || this.ambientOn) return;
    this.ambientOn = true;
    const mk = (freq, detune) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      o.detune.value = detune;
      const g = this.ctx.createGain();
      g.gain.value = 0.035;
      o.connect(g).connect(this.master);
      o.start();
      return o;
    };
    mk(110, 0);
    mk(164.8, 4);
    mk(220, -3);
  }

  // Continuous engine hum while thrusting; gain follows thrust.
  setThrust(on) {
    if (!this.ctx) return;
    if (on && !this.thrustOsc) {
      this.thrustOsc = this.ctx.createOscillator();
      this.thrustOsc.type = 'sawtooth';
      this.thrustOsc.frequency.value = 68;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 320;
      this.thrustGain = this.ctx.createGain();
      this.thrustGain.gain.value = 0;
      this.thrustOsc.connect(filt).connect(this.thrustGain).connect(this.master);
      this.thrustOsc.start();
    }
    if (this.thrustGain) {
      this.thrustGain.gain.setTargetAtTime(on ? 0.12 : 0, this.ctx.currentTime, 0.08);
    }
  }

  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = filterFreq || 1200;
    const g = this.ctx.createGain();
    g.gain.value = vol || 0.2;
    src.connect(filt).connect(g).connect(this.master);
    src.start(t);
  }

  laser() { this.blip(880, 0.12, 'square', 0.08, 220); }
  pirateLaser() { this.blip(320, 0.14, 'square', 0.06, 140); }
  scanPing() { this.blip(1200, 0.5, 'sine', 0.14, 1800); }
  scanDone() { this.blip(660, 0.25, 'sine', 0.16); setTimeout(() => this.blip(990, 0.35, 'sine', 0.16), 140); }
  pickup() { this.blip(520, 0.12, 'triangle', 0.18, 780); }
  coin() { this.blip(880, 0.1, 'triangle', 0.16); setTimeout(() => this.blip(1320, 0.18, 'triangle', 0.16), 90); }
  warp() { this.blip(180, 0.9, 'sawtooth', 0.14, 1400); this.noise(0.8, 0.1, 2400); }
  explosion() { this.noise(0.7, 0.3, 700); this.blip(90, 0.5, 'sine', 0.2, 40); }
  hit() { this.noise(0.15, 0.18, 900); }
  click() { this.blip(700, 0.05, 'square', 0.07); }
  warn() { this.blip(440, 0.2, 'square', 0.1, 430); setTimeout(() => this.blip(440, 0.2, 'square', 0.1, 430), 240); }
  relic() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.blip(f, 0.5, 'sine', 0.15), i * 160));
  }
}
