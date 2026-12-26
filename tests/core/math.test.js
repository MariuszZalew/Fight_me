// The rounded exponential decay used by the simulation.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { STEP } from '../../src/config/constants.js';
import { decay } from '../../src/core/math.js';

afterEach(() => vi.restoreAllMocks());

describe('decay', () => {
  test('is the exponential decay of a rate over a time step', () => {
    expect(decay(10, STEP)).toBeCloseTo(Math.exp(-10 * STEP), 11);
    expect(decay(0, STEP)).toBe(1);
  });

  test('gives the same value when Math.exp differs in the last bit', () => {
    const rates = [0.8, 0.9, 2, 2.2, 4, 5, 5.5, 9, 10, 15, 16];
    const expected = rates.map((rate) => decay(rate, STEP));
    const exact = Math.exp;
    vi.spyOn(Math, 'exp').mockImplementation((x) => exact(x) * (1 + Number.EPSILON));
    expect(rates.map((rate) => decay(rate, STEP))).toEqual(expected);
  });
});
