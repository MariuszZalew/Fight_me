// Input-delay lockstep: which ticks can advance and what each one receives.
import { describe, expect, test } from 'vitest';
import { Lockstep } from '../../src/net/lockstep.js';

const EMPTY = { held: 0, actions: [] };
const frame = (held, ...actions) => ({ held, actions });

describe('Lockstep', () => {
  test('starts with empty frames for the delay ticks', () => {
    const lockstep = new Lockstep({ localId: 0, delay: 3 });
    for (let tick = 0; tick < 3; tick++) {
      expect(lockstep.canAdvance()).toBe(true);
      expect(lockstep.advance(frame(1))).toEqual({
        scheduledTick: tick + 3,
        frames: [EMPTY, EMPTY],
      });
    }
    expect(lockstep.tick).toBe(3);
    expect(lockstep.canAdvance()).toBe(false);
  });

  test('orders the frames by player, whoever is local', () => {
    const lockstep = new Lockstep({ localId: 1, delay: 1 });
    lockstep.advance(frame(2, 'jump'));
    lockstep.receive(1, frame(1, 'light'));
    expect(lockstep.advance(EMPTY).frames).toEqual([frame(1, 'light'), frame(2, 'jump')]);
  });

  test('ignores old, duplicate and far-future ticks', () => {
    const lockstep = new Lockstep({ localId: 0, delay: 1 });
    lockstep.receive(0, frame(7));
    expect(lockstep.advance(EMPTY).frames).toEqual([EMPTY, EMPTY]);
    lockstep.receive(0, frame(7));
    lockstep.receive(122, frame(7));
    lockstep.receive(121, frame(4));
    lockstep.receive(1, frame(1));
    lockstep.receive(1, frame(2));
    expect(lockstep.advance(EMPTY).frames[1]).toEqual(frame(1));
    expect(lockstep.frames[1].has(122)).toBe(false);
    expect(lockstep.frames[1].has(121)).toBe(true);
    expect(lockstep.frames[1].has(0)).toBe(false);
  });

  test('deletes used frames', () => {
    const lockstep = new Lockstep({ localId: 0, delay: 2 });
    for (let tick = 0; tick < 50; tick++) {
      lockstep.receive(tick + 2, EMPTY);
      lockstep.advance(EMPTY);
    }
    expect(lockstep.frames[0].size).toBe(2);
    expect(lockstep.frames[1].size).toBe(2);
  });
});
