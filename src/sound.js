// PaperSoundEngine: Web Audio synthesis only (no audio files, NO BGM by design decision).
// AudioContext is created inside a user gesture handler (click/touchend) by main.js calling unlock().
export class PaperSoundEngine {
  constructor() { this.ctx = null; this.master = null; this.noiseBuf = null; this.prevT = null; this.lastRustle = 0; }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = (last * 3.2 + w * 0.25) * 0.6; }
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  _noise({ dur = 0.18, gain = 0.2, type = 'bandpass', f0 = 1400, f1 = null, q = 1.1 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime, src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const flt = this.ctx.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(f0, t0); flt.Q.value = q;
    if (f1) flt.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master); src.start(t0); src.stop(t0 + dur + 0.05);
  }
  _thock() {
    if (!this.ctx) return; const t0 = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(180, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + 0.12);
    g.gain.setValueAtTime(0.18, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + 0.16);
  }
  onSpreadProgress(t, dt) {
    if (!this.ctx || dt <= 0) return;
    if (this.prevT === null) { this.prevT = t; return; }
    const d = Math.abs(t - this.prevT), now = performance.now();
    if (d > 0.003 && now - this.lastRustle > 70) {
      const speed = d / dt;
      this._noise({ dur: 0.12, gain: Math.min(0.3, 0.05 + speed * 0.12), f0: 1150 + Math.min(950, speed * 500) });
      this.lastRustle = now;
    }
    this.prevT = t;
  }
  resetSpreadTracker(startT) { this.prevT = startT; }
  setMuted(muted) { if (this.master) this.master.gain.value = muted ? 0 : 0.5; this.muted = muted; }
  onGimmickTap(type, isActive) {
    if (!this.ctx) return;
    if (type === 'pull_tab') this._noise({ dur: 0.28, gain: 0.22, f0: isActive ? 900 : 1900, f1: isActive ? 1900 : 900 });
    else if (type === 'flap') { this._noise({ dur: 0.16, gain: 0.24, type: 'highpass', f0: 1800 }); this._thock(); }
    else this._noise({ dur: 0.2, gain: 0.16, f0: 1200 });
  }
}
