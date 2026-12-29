export class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgGain = null;
    this.bgOsc = null;
    this.bgStarted = false;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startBackground() {
    if (this.bgStarted) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    this.bgGain = ctx.createGain();
    this.bgGain.gain.value = this.muted ? 0 : 0.035;
    this.bgGain.connect(ctx.destination);

    // Low ambient substation hum
    this.bgOsc = ctx.createOscillator();
    this.bgOsc.type = 'triangle';
    this.bgOsc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    this.bgOsc.connect(filter);
    filter.connect(this.bgGain);
    this.bgOsc.start();
    this.bgStarted = true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.bgGain && this.ctx) {
      this.bgGain.gain.setTargetAtTime(this.muted ? 0 : 0.035, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  _tone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
    if (this.muted) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playBeamFire() {
    this._tone(180, 0.14, 'sawtooth', 0.05);
    this._tone(360, 0.1, 'triangle', 0.04);
  }

  playTokenCollect(type = 'standard') {
    if (type === 'critical') {
      this._tone(587.33, 0.12, 'triangle', 0.09, 0);
      this._tone(880, 0.22, 'triangle', 0.09, 0.07);
    } else if (type === 'lightweight') {
      this._tone(659.25, 0.12, 'sine', 0.07, 0);
    } else {
      this._tone(523.25, 0.12, 'triangle', 0.08, 0);
      this._tone(783.99, 0.16, 'triangle', 0.07, 0.06);
    }
  }

  playTargetLock() {
    this._tone(440, 0.15, 'triangle', 0.09, 0);
    this._tone(554.37, 0.18, 'triangle', 0.09, 0.08);
    this._tone(659.25, 0.28, 'sine', 0.1, 0.16);
  }

  playSurgeHit() {
    this._tone(130, 0.22, 'sawtooth', 0.1, 0);
    this._tone(92, 0.25, 'square', 0.07, 0.05);
  }

  playLevelComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.26, 'triangle', 0.09, idx * 0.1);
    });
  }
}
