// Checks body integration, wall bounce, arena walls and fighter separation.
import { test, expect, describe } from 'vitest';
import { startFight } from '../match/make-match.js';
import { integrateBody, separateFighters } from '../../src/combat/physics.js';
import { STEP } from '../../src/config/constants.js';

describe('walls', () => {
  test('a fast fighter in hitstun bounces off the wall', () => {
    const { match, p1, calls } = startFight();
    Object.assign(p1, { x: 8.3, vx: 10, state: 'hitstun', stun: 0.1 });
    integrateBody(match, p1, STEP);
    expect(p1.x).toBe(8.35);
    expect(p1.vx).toBeCloseTo(-(10 * Math.exp(-10 * STEP)) * 0.66);
    expect([p1.vy, p1.grounded, p1.stun, p1.wallCd, p1.hp]).toEqual([6.2, false, 0.5, 1.3, 978]);
    expect(match.hitstop).toBe(0.06);
    expect(calls('wallBounced')).toEqual([[p1, 1]]);
  });

  test('otherwise the wall stops the fighter', () => {
    const { match, p1, calls } = startFight();
    Object.assign(p1, { x: -8.3, vx: -10, state: 'walk' });
    integrateBody(match, p1, STEP);
    expect([p1.x, p1.vx]).toEqual([-8.35, 0]);
    expect(calls('wallBounced')).toEqual([]);
  });

  test('gravity is weaker during an air attack and landing ends its active part', () => {
    const { match, p1 } = startFight();
    const move = { air: true, startup: 0.11, active: 0.24 };
    Object.assign(p1, { y: 2, vy: 0, grounded: false, state: 'attack', move, moveTime: 0 });
    integrateBody(match, p1, STEP);
    expect(p1.vy).toBe(-15 * STEP);
    p1.y = 0.001;
    integrateBody(match, p1, STEP);
    expect(p1.grounded).toBe(true);
    expect(p1.moveTime).toBe(0.11 + 0.24);
  });
});

describe('separation', () => {
  test('overlapping fighters are pushed apart to 0.84', () => {
    const { match, p1, p2 } = startFight();
    p1.x = 0;
    p2.x = 0.4;
    separateFighters(match);
    expect(p2.x - p1.x).toBeCloseTo(0.84, 10);
  });

  test('no push when one is high above or knocked out', () => {
    const { match, p1, p2 } = startFight();
    p1.x = p2.x = 0;
    p2.y = 2;
    separateFighters(match);
    expect(p2.x).toBe(0);
    p2.y = 0;
    p2.state = 'ko';
    separateFighters(match);
    expect(p2.x).toBe(0);
  });
});
