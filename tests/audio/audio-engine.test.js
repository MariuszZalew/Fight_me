// Tests for the synthesised sound effects and the music sequencer, on a fake AudioContext.
import { test, expect, beforeEach, vi } from 'vitest';
import { AudioEngine } from '../../src/audio/audio-engine.js';

const param = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  setTargetAtTime: vi.fn(),
});

class FakeContext {
  constructor() {
    this.state = 'running';
    this.currentTime = 0;
    this.sampleRate = 100;
    this.destination = {};
    this.oscillators = [];
    this.sources = [];
  }
  node(extra) {
    return { connect: vi.fn(), ...extra };
  }
  createDynamicsCompressor() {
    return this.node({ threshold: param(), ratio: param(), attack: param(), release: param() });
  }
  createGain() {
    return this.node({ gain: param() });
  }
  createBiquadFilter() {
    return this.node({ Q: param(), frequency: param() });
  }
  createOscillator() {
    const oscillator = this.node({ frequency: param(), start: vi.fn(), stop: vi.fn() });
    this.oscillators.push(oscillator);
    return oscillator;
  }
  createBufferSource() {
    const source = this.node({ start: vi.fn(), stop: vi.fn() });
    this.sources.push(source);
    return source;
  }
  createBuffer(channels, length) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', { AudioContext: FakeContext });
});

const unlocked = () => {
  const audio = new AudioEngine();
  audio.unlock();
  return audio;
};

test('stays silent before unlock', () => {
  const audio = new AudioEngine();
  audio.hit(true);
  audio.schedule();
  expect(audio.ctx).toBeNull();
  expect(audio.step).toBe(0);
});

test('unlock builds the graph once', () => {
  const audio = unlocked();
  const context = audio.ctx;
  audio.unlock();
  expect(audio.ctx).toBe(context);
  expect(audio.master.gain.value).toBe(0.72);
  expect(audio.sfx.gain.value).toBe(0.9);
  expect(audio.music.gain.value).toBe(0.32);
});

test('a heavy hit plays two tones and one noise burst', () => {
  const audio = unlocked();
  audio.hit(true);
  expect(audio.ctx.oscillators).toHaveLength(2);
  expect(audio.ctx.sources).toHaveLength(1);
  expect(audio.ctx.oscillators[0].frequency.setValueAtTime).toHaveBeenCalledWith(140, 0);
  expect(audio.step).toBe(0);
});

test('muting silences effects and ramps the master gain', () => {
  const audio = unlocked();
  audio.setMuted(true);
  audio.parry();
  expect(audio.ctx.oscillators).toHaveLength(0);
  expect(audio.master.gain.setTargetAtTime).toHaveBeenCalledWith(0, 0, 0.02);
});

test('the scheduler looks ahead and plays nothing while paused', () => {
  const audio = unlocked();
  audio.mode = 'paused';
  audio.ctx.currentTime = 1;
  audio.schedule();
  expect(audio.ctx.oscillators).toHaveLength(0);
  expect(audio.nextNote).toBeGreaterThanOrEqual(1.16);
  audio.mode = 'fight';
  audio.step = 0;
  audio.ctx.currentTime = audio.nextNote;
  audio.schedule();
  expect(audio.ctx.oscillators.length).toBeGreaterThan(0);
});

test('noise bursts start at different offsets and do not move the music step', () => {
  const audio = unlocked();
  audio.hit(true);
  audio.hit(true);
  const [first, second] = audio.ctx.sources.map((source) => source.start.mock.calls[0][1]);
  expect(first).not.toBe(second);
  expect(audio.step).toBe(0);
});
