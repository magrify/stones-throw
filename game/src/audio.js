// Stone's Throw — sound, all synthesised with WebAudio, no audio files.
//
// A low rumble follows the sliding stone, a scrub joins it while the stone
// is swept, stone on stone is a granite clack, and an end scored gets two
// soft notes. The context is made on the first click or key press, as
// browsers require, and M or the SOUND button mutes everything.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.scrubGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(ctx.destination);

    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;

    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 320;
    this.slideGain = ctx.createGain();
    this.slideGain.gain.value = 0;
    noise.connect(rumbleFilter).connect(this.slideGain).connect(this.master);

    const scrubFilter = ctx.createBiquadFilter();
    scrubFilter.type = 'bandpass';
    scrubFilter.frequency.value = 1_800;
    scrubFilter.Q.value = 0.8;
    this.scrubGain = ctx.createGain();
    this.scrubGain.gain.value = 0;
    noise.connect(scrubFilter).connect(this.scrubGain).connect(this.master);
    noise.start();
  }

  /** Follow the live stone: louder and rougher the faster it runs. */
  setSlide(speed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const slide = Math.min(0.20, speed * 0.016);
    this.slideGain.gain.setTargetAtTime(slide, t, 0.08);
    this.scrubGain.gain.setTargetAtTime(sweeping && speed > 0.4 ? 0.10 : 0, t, 0.05);
  }

  clack(force) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190 + force * 120, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25 * force + 0.03, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  chime() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    for (const [i, freq] of [523.25, 783.99].entries()) {
      const t = ctx.currentTime + i * 0.16;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.55);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.master.gain.value = muted ? 0 : 0.55;
  }
}
