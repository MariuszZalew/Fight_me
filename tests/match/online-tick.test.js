// One online tick without frame time, and the state hash that both sides compare.
import { describe, expect, test } from 'vitest';
import { STEP } from '../../src/config/constants.js';
import { createRng } from '../../src/core/rng.js';
import { advanceOnlineTick, createOnlineClock, hashMatch } from '../../src/match/online-tick.js';
import { OnlineInput } from '../../src/net/online-input.js';
import { makeMatch, startFight } from './make-match.js';

// An online match reads OnlineInput, which holds the frames of both players.
function withOnlineInput(setup) {
  setup.input = setup.match.input = new OnlineInput();
  return setup;
}

const startOnlineFight = () => withOnlineInput(startFight({ mode: 'online' }));

const ticks = (match, clock, count) => {
  for (let i = 0; i < count; i++) advanceOnlineTick(match, clock);
};

describe('advanceOnlineTick', () => {
  test('steps the match once per tick at normal speed', () => {
    const { match } = startOnlineFight();
    ticks(match, createOnlineClock(), 30);
    expect(match.time).toBeCloseTo(30 * STEP);
  });

  test('counts hitstop down without a step', () => {
    const { match } = startOnlineFight();
    const clock = createOnlineClock();
    match.hitstop = 3 * STEP - STEP / 2;
    ticks(match, clock, 3);
    expect(match.time).toBe(0);
    expect(match.hitstop).toBeLessThanOrEqual(0);
    ticks(match, clock, 1);
    expect(match.time).toBeCloseTo(STEP);
  });

  test('steps less often in slow motion and returns to normal speed', () => {
    const { match } = startOnlineFight();
    const clock = createOnlineClock();
    match.timeScale = 0.24;
    match.slowmoTimer = 100.5 * STEP;
    ticks(match, clock, 100);
    expect(Math.round(match.time / STEP)).toBe(24);
    ticks(match, clock, 10);
    expect(match.timeScale).toBe(1);
    expect(Math.round(match.time / STEP)).toBe(34);
  });

  test('gives every match its own clock', () => {
    const first = createOnlineClock();
    first.accumulator = STEP / 3;
    expect(createOnlineClock()).toEqual({ accumulator: 0 });
  });

  test('two sides whose title fights ran for different times stay equal', () => {
    const sides = [5, 17].map((titleSeconds) => {
      const rng = createRng(titleSeconds);
      const setup = withOnlineInput(makeMatch({ mode: 'online', rng }));
      for (let i = 0; i < titleSeconds * 60; i++) setup.match.step(STEP);
      setup.match.startMatch();
      return { ...setup, clock: createOnlineClock() };
    });
    const histories = sides.map(({ match, input, clock, p1, p2 }) => {
      ticks(match, clock, 130);
      match.forceRoundWin(0);
      const rows = [];
      for (let i = 0; i < 400; i++) {
        if (i % 20 === 0) input.pushAction(0, 'light');
        advanceOnlineTick(match, clock);
        rows.push([hashMatch(match), p1.x, p2.x, p1.hp, p2.hp, clock.accumulator]);
      }
      return rows;
    });
    expect(histories[0]).toEqual(histories[1]);
  });
});

describe('hashMatch', () => {
  const hashAfter = (change) => {
    const setup = startOnlineFight();
    change(setup);
    return hashMatch(setup.match);
  };
  const base = () => hashAfter(() => {});

  test('is an unsigned 32-bit integer, equal for equal states', () => {
    const hash = base();
    expect(Number.isInteger(hash)).toBe(true);
    expect(hash).toBeGreaterThanOrEqual(0);
    expect(hash).toBeLessThanOrEqual(0xffffffff);
    expect(base()).toBe(hash);
  });

  test.each([
    ['phase', ({ match }) => (match.phase = 'roundEnd')],
    ['round', ({ match }) => (match.round = 2)],
    ['wins', ({ p2 }) => (p2.wins = 1)],
    ['state', ({ p1 }) => (p1.state = 'block')],
    ['move', ({ p1 }) => (p1.move = { id: 'jab' })],
    ['x', ({ p1 }) => (p1.x += 0.01)],
    ['y', ({ p2 }) => (p2.y = 0.01)],
    ['health', ({ p2 }) => (p2.hp -= 1)],
    ['fury', ({ p1 }) => (p1.fury += 0.5)],
    ['guard', ({ p1 }) => (p1.guard -= 0.5)],
  ])('changes with the %s', (_, change) => {
    expect(hashAfter(change)).not.toBe(base());
  });

  test('rounds to two decimals', () => {
    expect(hashAfter(({ p1 }) => (p1.x += 0.0001))).toBe(base());
  });
});
