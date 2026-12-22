// WebAudio synth only — no samples, no network. Engine hum follows speed,
// drift screech, a chime ladder as the bank fills, boost whoosh, wall thud,
// countdown beeps, podium jingle. M mutes everything.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bankStep = 0;
  }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'square';
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 900;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(filt); this.engineOsc2.connect(filt);
    filt.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    // Drift screech: filtered noise.
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const noise = ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 6;
    this.screechGain = ctx.createGain(); this.screechGain.gain.value = 0;
    noise.connect(bp); bp.connect(this.screechGain); this.screechGain.connect(this.master);
    noise.start();
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
  update(player, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = racing ? 55 + Math.abs(player.speed) * 0.42 + (player.boosting ? 60 : 0) : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 : 0, t, 0.1);
    this.screechGain.gain.setTargetAtTime(player.drifting ? 0.05 : 0, t, 0.05);
    // Chime ladder: a brighter ping every 20 bank.
    const step = Math.floor(player.bank / 20);
    if (step > this.bankStep && player.bank > 0) this.tone(660 + step * 110, 0.09, 'sine', 0.12);
    this.bankStep = step;
  }
  tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  noiseBurst(dur, freq, vol) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }
  event(type) {
    if (!this.ctx) return;
    if (type === 'gate') { this.tone(880, 0.12, 'triangle', 0.16); this.tone(1318, 0.16, 'triangle', 0.12); }
    else if (type === 'boost') this.tone(220, 0.45, 'sawtooth', 0.1, 880);
    else if (type === 'fine') { this.noiseBurst(0.25, 300, 0.3); this.tone(160, 0.3, 'square', 0.14, 70); }
    else if (type === 'wall') this.noiseBurst(0.15, 420, 0.18);
    else if (type === 'lap') this.tone(784, 0.14, 'triangle', 0.15);
    else if (type === 'beep') this.tone(440, 0.12, 'square', 0.1);
    else if (type === 'go') this.tone(880, 0.35, 'square', 0.14);
    else if (type === 'finish') [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.28, 'triangle', 0.16), i * 140));
  }
}
