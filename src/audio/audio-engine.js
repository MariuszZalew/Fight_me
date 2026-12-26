// Web Audio synth: sound effects and the master/music buses. Everything is generated, no samples.
import { playMusicStep } from './music.js';

const MASTER_GAIN = 0.72;

function hashInt(value) {
  let hash = value ^ 61 ^ (value >>> 16);
  hash = (hash + (hash << 3)) | 0;
  hash = hash ^ (hash >>> 4);
  hash = Math.imul(hash, 668265261);
  hash = hash ^ (hash >>> 15);
  return hash >>> 0;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.music = null;
    this.noiseBuf = null;
    this.muted = false;
    this.mode = 'title';
    this.intensity = 0.3;
    this.step = 0;
    this.noiseCount = 0;
    this.nextNote = 0;
    this.timer = null;
  }

  // Browsers allow audio only after a user gesture, so the graph is built on the first one.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try {
      this.ctx = new Context();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.9;
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.32;
      this.sfx.connect(this.master);
      this.music.connect(this.master);
      this.master.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.noiseBuf = this.createNoiseBuffer();
      this.nextNote = this.ctx.currentTime + 0.06;
      this.timer = setInterval(() => this.schedule(), 40);
    } catch {
      this.ctx = null;
    }
  }

  // One second of white noise from a fixed seed.
  createNoiseBuffer() {
    const length = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 1337;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 4294967296) * 2 - 1;
    }
    return buffer;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : MASTER_GAIN, this.ctx.currentTime, 0.02);
    }
  }

  tone(from, to, type, duration, volume, delay = 0, output = null) {
    if (!this.ctx || this.muted) return;
    const start = Math.max(this.ctx.currentTime, this.ctx.currentTime + delay);
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, from), start);
    if (to && to !== from) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
    }
    gain.gain.setValueAtTime(1e-4, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.008, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(1e-4, start + duration);
    oscillator.connect(gain);
    gain.connect(output || this.sfx);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  noise(duration, from, to, filterType, volume, q = 1, delay = 0, output = null) {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    const start = Math.max(this.ctx.currentTime, this.ctx.currentTime + delay);
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuf;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, start);
    if (to && to !== from) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + duration);
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(1e-4, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(1e-4, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(output || this.sfx);
    source.start(start, (hashInt(this.noiseCount++) % 500) / 1000);
    source.stop(start + duration + 0.02);
  }

  ui() {
    this.tone(520, 880, 'triangle', 0.07, 0.16);
  }

  jump() {
    this.noise(0.14, 400, 1400, 'bandpass', 0.12, 1.4);
    this.tone(150, 280, 'sine', 0.1, 0.12);
  }

  dash() {
    this.noise(0.2, 1800, 260, 'bandpass', 0.24, 1.6);
  }

  swing(heavy = false) {
    this.noise(
      heavy ? 0.24 : 0.12,
      heavy ? 700 : 1400,
      heavy ? 180 : 500,
      'bandpass',
      heavy ? 0.24 : 0.16,
      1.8,
    );
  }

  hit(heavy = false) {
    this.tone(
      heavy ? 140 : 190,
      heavy ? 38 : 65,
      'sine',
      heavy ? 0.26 : 0.14,
      heavy ? 0.62 : 0.42,
    );
    this.noise(heavy ? 0.2 : 0.09, heavy ? 2600 : 3400, 400, 'lowpass', heavy ? 0.45 : 0.3, 0.8);
    if (heavy) this.tone(620, 190, 'sawtooth', 0.11, 0.12);
  }

  block() {
    this.tone(880, 620, 'square', 0.08, 0.12);
    this.tone(1320, 980, 'triangle', 0.12, 0.12);
    this.noise(0.07, 4200, 2000, 'highpass', 0.16, 2);
  }

  parry() {
    this.tone(1180, 1760, 'sine', 0.28, 0.25);
    this.tone(1568, 2349, 'triangle', 0.32, 0.2, 0.02);
    this.tone(2093, 2637, 'sine', 0.36, 0.14, 0.04);
    this.noise(0.12, 5200, 3000, 'highpass', 0.18, 3);
  }

  guardBreak() {
    this.noise(0.45, 3400, 350, 'lowpass', 0.42, 1.2);
    this.tone(320, 65, 'sawtooth', 0.42, 0.26);
    this.tone(1200, 300, 'square', 0.25, 0.12);
  }

  fireball() {
    this.noise(0.36, 600, 2600, 'bandpass', 0.3, 1.5);
    this.tone(220, 95, 'sawtooth', 0.32, 0.2);
  }

  explosion() {
    this.noise(0.55, 1800, 120, 'lowpass', 0.5, 0.9);
    this.tone(110, 32, 'sine', 0.5, 0.6);
  }

  ultCharge() {
    this.tone(110, 660, 'sawtooth', 0.45, 0.2);
    this.tone(220, 880, 'triangle', 0.5, 0.14);
    this.noise(0.5, 300, 3600, 'bandpass', 0.22, 2);
  }

  ko() {
    this.tone(150, 28, 'sine', 0.9, 0.75);
    this.noise(0.85, 2400, 90, 'lowpass', 0.55, 1);
    this.tone(440, 110, 'sawtooth', 0.7, 0.16, 0.05);
  }

  announce(high = false) {
    const root = high ? 293.66 : 146.83;
    this.tone(root, root * 0.99, 'sawtooth', 0.34, 0.14);
    this.tone(root * 1.5, root * 1.5, 'sawtooth', 0.34, 0.1);
    this.tone(root * 2, root * 2, 'triangle', 0.42, 0.12, 0.03);
    this.noise(0.2, 1800, 600, 'lowpass', 0.22, 1);
  }

  // Queues the sixteenth notes that start within the next 160 ms.
  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const stepDuration = 60 / (this.mode === 'fight' ? 124 : 92) / 4;
    while (this.nextNote < this.ctx.currentTime + 0.16) {
      if (!this.muted && this.mode !== 'paused') {
        this.playStep(this.step, this.nextNote, stepDuration);
      }
      this.nextNote += stepDuration;
      this.step = (this.step + 1) % 64;
    }
  }

  playStep(step, time, stepDuration) {
    playMusicStep(this, step, time, stepDuration);
  }
}
