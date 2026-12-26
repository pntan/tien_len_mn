class SoundManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration = 0.08, type = 'triangle', gainPeak = 0.12, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  select() { this.tone(620, 0.045, 'sine', 0.08); }
  playCard() {
    this.tone(320, 0.06, 'triangle', 0.14, 0);
    this.tone(540, 0.07, 'sine', 0.08, 0.02);
  }
  pass() { this.tone(240, 0.12, 'sine', 0.08); }
  chop() {
    this.tone(520, 0.08, 'sawtooth', 0.1, 0);
    this.tone(780, 0.14, 'triangle', 0.12, 0.06);
  }
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.18, 'triangle', 0.12, i * 0.08);
    });
  }
}

export const sound = new SoundManager();