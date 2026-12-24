// KINTSUGI REACH — fully synthesised WebAudio: wind, skim hiss,
// ring chimes, mend chords, boost hum. No audio assets.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // looping wind noise
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    this.wind = this.ctx.createBufferSource();
    this.wind.buffer = buf;
    this.wind.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 480;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    this.wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.wind.start();
    // boost hum oscillator
    this.hum = this.ctx.createOscillator();
    this.hum.type = 'sawtooth';
    this.hum.frequency.value = 72;
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0;
    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 420;
    this.hum.connect(humFilter).connect(this.humGain).connect(this.master);
    this.hum.start();
  }
  setFlight(speed, skimming, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const target = this.muted ? 0 : Math.min(0.34, speed / 620) + (skimming ? 0.1 : 0);
    this.windGain.gain.setTargetAtTime(target, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(340 + speed * 4.4 + (skimming ? 500 : 0), t, 0.12);
    this.humGain.gain.setTargetAtTime(this.muted || !boosting ? 0 : 0.055, t, 0.09);
    this.hum.frequency.setTargetAtTime(64 + speed * 0.55, t, 0.1);
  }
  tone(freq, dur, type = 'sine', gain = 0.16, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
  ring(streak) {
    const base = 660 * Math.pow(1.059, Math.min(streak, 10));
    this.tone(base, 0.7, 'sine', 0.18);
    this.tone(base * 2, 0.45, 'sine', 0.07);
  }
  mend() {
    [261.6, 392, 523.3, 659.3, 784].forEach((f, i) => this.tone(f, 1.9, 'triangle', 0.15, i * 0.11));
    this.tone(130.8, 2.4, 'sine', 0.2);
  }
  thermal() { this.tone(440, 0.5, 'sine', 0.06); this.tone(880, 0.6, 'sine', 0.05, 0.09); }
  won() { [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 2.6, 'triangle', 0.16, i * 0.16)); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
