/**
 * Procedural Web Audio API sound effects — zero external audio assets required
 */
class SoundEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', gainVal = 0.14, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playMove() {
    this._tone(210, 0.06, 'triangle', 0.18);
    this._tone(120, 0.04, 'sine', 0.12, 0.01);
  }

  playCapture() {
    this._tone(320, 0.07, 'sawtooth', 0.12);
    this._tone(150, 0.08, 'triangle', 0.18, 0.01);
  }

  playCastle() {
    this._tone(220, 0.05, 'triangle', 0.15, 0);
    this._tone(260, 0.06, 'triangle', 0.15, 0.07);
  }

  playCheck() {
    this._tone(520, 0.12, 'sine', 0.16);
    this._tone(680, 0.10, 'triangle', 0.1, 0.03);
  }

  playGameEnd() {
    this._tone(392, 0.12, 'sine', 0.15, 0);
    this._tone(523.25, 0.18, 'sine', 0.15, 0.1);
  }

  playSuccess() {
    this._tone(587.33, 0.08, 'sine', 0.12, 0);
    this._tone(880, 0.14, 'sine', 0.12, 0.07);
  }

  playError() {
    this._tone(180, 0.14, 'sawtooth', 0.1, 0);
  }
}

export const sound = new SoundEngine();
