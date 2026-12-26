// Checks the CPU decisions with scripted and seeded random numbers.
import { test, expect, describe } from 'vitest';
import { startFight } from '../match/make-match.js';
import { thinkCpu } from '../../src/combat/cpu.js';
import { spawnProjectile } from '../../src/combat/projectiles.js';
import { createRng } from '../../src/core/rng.js';
import { MOVES } from '../../src/config/moves.js';
import { STEP } from '../../src/config/constants.js';

function setup(roll) {
  const counter = { calls: 0 };
  const rng = () => {
    counter.calls++;
    return roll;
  };
  return { ...startFight({ rng, mode: 'solo' }), counter };
}

const buffered = (input) => input.buf[1].map((entry) => entry.action);

describe('thinkCpu', () => {
  test('far away it walks towards the opponent', () => {
    const { match, input, p1, p2, counter } = setup(0.5);
    thinkCpu(match, p2, p1, STEP, 'warrior');
    expect(p2.ai.timer).toBe(0.22);
    expect(p2.aiHeld).toEqual({ left: true, right: false, down: false });
    expect(buffered(input)).toEqual([]);
    expect(counter.calls).toBe(3);
  });

  test('jumps over or blocks an incoming projectile', () => {
    for (const [roll, actions, down] of [
      [0, ['jump'], false],
      [0.99, [], true],
    ]) {
      const { match, input, p1, p2 } = setup(roll);
      spawnProjectile(match, p1);
      match.projectiles[0].x = 0;
      p2.ai.timer = 1;
      thinkCpu(match, p2, p1, STEP, 'warrior');
      expect(buffered(input)).toEqual(actions);
      expect(p2.aiHeld.down).toBe(down);
      expect(p2.ai.projCd).toBe(0.55);
    }
  });

  test('parries an attack that is about to land', () => {
    const { match, p1, p2 } = setup(0);
    Object.assign(p1, { x: 1.9, state: 'attack', move: MOVES.jab, moveTime: 0.05 });
    p1.attackSerial = 1;
    p2.ai.timer = 1;
    thinkCpu(match, p2, p1, STEP, 'warrior');
    expect(p2.ai).toMatchObject({ assessed: 1, wantParry: true, wantBlock: false });
    expect(p2.ai.blockHold).toBe(0.24);
    expect(p2.aiHeld.down).toBe(true);
  });

  test('anti-airs with a heavy', () => {
    const { match, input, p1, p2 } = setup(0);
    Object.assign(p1, { x: 2, y: 1 });
    thinkCpu(match, p2, p1, STEP, 'master');
    expect(buffered(input)).toEqual(['heavy']);
  });

  test('an unknown difficulty plays as warrior', () => {
    const { match, p1, p2 } = setup(0.5);
    thinkCpu(match, p2, p1, STEP, 'nope');
    expect(p2.ai.timer).toBe(0.22);
  });

  test('the same seed gives the same fight', () => {
    const run = () => {
      const { match, p1, p2 } = startFight({ rng: createRng(7), mode: 'solo' });
      for (let i = 0; i < 900; i++) match.step(STEP);
      return [p1.x, p1.hp, p2.x, p2.hp, p2.fury, p2.state];
    };
    const first = run();
    expect(first).toEqual(run());
    expect(first[1]).toBeLessThan(1000);
  });
});
