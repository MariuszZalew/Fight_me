// Two full games in one test: own match, input and session on each side, over a jittery link.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { STEP } from '../../src/config/constants.js';
import { createRng } from '../../src/core/rng.js';
import { InputState } from '../../src/input/input-state.js';
import { Match } from '../../src/match/match.js';
import { createNullFeedback } from '../../src/match/null-feedback.js';
import { advanceOnlineTick, createOnlineClock, hashMatch } from '../../src/match/online-tick.js';
import { OnlineInput, captureFrame } from '../../src/net/online-input.js';
import { OnlineSession } from '../../src/net/session.js';
import { createNetwork } from './fake-link.js';

const SAMPLE_EVERY = 50;

// The scripted keys of one player: approach and attack, then guard, with rarer moves on top.
function pressKeys({ id, tickCount, match, local }) {
  const me = match.fighters[id];
  const opponent = match.fighters[1 - id];
  const cycle = (tickCount + id * 70) % 180;
  local.held.clear();
  if (cycle < 140) local.held.add(opponent.x >= me.x ? 'KeyD' : 'KeyA');
  else local.held.add('KeyS');
  if (cycle < 140 && tickCount % (14 + id * 9) === 0) local.pushAction(0, 'light');
  if (tickCount % (97 + id * 16) === 0) local.pushAction(0, 'heavy');
  if (tickCount % 151 === 0) local.pushAction(0, 'special');
  if (tickCount % 223 === 0) local.pushAction(0, 'dash');
  if (tickCount % 401 === 0) local.pushAction(0, 'jump');
}

function createSide(network, role, titleSeconds) {
  const input = new OnlineInput();
  const local = new InputState();
  local.mode = 'online';
  const save = { muted: false, quality: 'high', difficulty: 'warrior', bestCombo: 0, wins: 0 };
  const rng = createRng(titleSeconds + 1);
  const match = new Match({ rng, input, feedback: createNullFeedback(), save });
  match.mode = 'online';
  for (let i = 0; i < titleSeconds * 60; i++) match.step(STEP);

  const side = { id: role === 'host' ? 0 : 1, match, input, local, starts: 0, endedWith: [] };
  side.session = new OnlineSession({
    role,
    code: 'ABCD2',
    createLink: network.createLink,
    now: () => Date.now(),
    events: {
      onRoom() {},
      onConnected() {},
      onRematchWanted() {},
      onStart: () => {
        side.match.startMatch();
        side.clock = createOnlineClock();
        side.tickCount = 0;
        side.samples = new Map();
        side.running = true;
        side.starts++;
      },
      onEnded: (reason) => side.endedWith.push(reason),
    },
  });
  return side;
}

function tickSide(side) {
  const { match, session } = side;
  if (!side.running || !session.canTick()) return;
  pressKeys(side);
  side.input.applyFrames(session.tick(captureFrame(side.local)));
  advanceOnlineTick(match, side.clock);
  side.tickCount++;
  const finished = match.screen === 'result';
  session.reportState(hashMatch(match), finished);
  if (finished) side.running = false;
  if (finished || side.tickCount % SAMPLE_EVERY === 0) {
    const { phase, round, roundTimer, fighters, projectiles } = match;
    const state = { phase, round, roundTimer, fighters, projectiles };
    side.samples.set(side.tickCount, { hash: hashMatch(match), ...structuredClone(state) });
  }
}

// The host runs a little faster than the guest, so it keeps waiting for inputs.
function setUp(titleSeconds = [0, 0]) {
  const rng = createRng(7);
  const network = createNetwork({ latency: 40, jitter: 40, rng });
  const host = createSide(network, 'host', titleSeconds[0]);
  const guest = createSide(network, 'guest', titleSeconds[1]);
  setInterval(() => tickSide(host), 16);
  setInterval(() => tickSide(guest), 17);
  network.connect();
  vi.advanceTimersByTime(1000);
  return { network, host, guest };
}

function playToTheResult(host, guest) {
  for (let second = 0; second < 400 && (host.running || guest.running); second++) {
    vi.advanceTimersByTime(1000);
  }
  vi.advanceTimersByTime(1000);
}

function expectSameMatch(host, guest) {
  expect(host.endedWith).toEqual([]);
  expect(guest.endedWith).toEqual([]);
  expect(host.match.screen).toBe('result');
  expect(guest.match.screen).toBe('result');
  expect(guest.tickCount).toBe(host.tickCount);
  expect(hashMatch(guest.match)).toBe(hashMatch(host.match));
  expect([...guest.samples.keys()]).toEqual([...host.samples.keys()]);
  for (const [tick, sample] of host.samples) {
    expect({ tick, ...guest.samples.get(tick) }).toEqual({ tick, ...sample });
  }
  const [first, second] = host.match.fighters;
  expect(Math.max(first.wins, second.wins)).toBe(2);
  for (const fighter of [first, second]) {
    expect(fighter.stats.damage).toBeGreaterThan(0);
    expect(fighter.stats.specials).toBeGreaterThan(0);
  }
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('an online match between two sides', () => {
  test('ends in the same state on both, and so does the rematch', () => {
    const { host, guest } = setUp();
    playToTheResult(host, guest);
    expectSameMatch(host, guest);
    expect(host.samples.size).toBeGreaterThan(20);

    guest.session.requestRematch();
    vi.advanceTimersByTime(500);
    host.session.requestRematch();
    vi.advanceTimersByTime(500);
    expect([host.starts, guest.starts]).toEqual([2, 2]);
    playToTheResult(host, guest);
    expectSameMatch(host, guest);
  });

  test('stays in step after title fights of different length', () => {
    const { host, guest } = setUp([4, 11]);
    playToTheResult(host, guest);
    expect(host.endedWith).toEqual([]);
    expect(guest.endedWith).toEqual([]);
    expect(host.match.screen).toBe('result');
    expect(guest.tickCount).toBe(host.tickCount);
    expect(hashMatch(guest.match)).toBe(hashMatch(host.match));
  });

  test('ends on both sides with desync when one state drifts', () => {
    const { host, guest } = setUp();
    vi.advanceTimersByTime(8000);
    expect(host.tickCount).toBeGreaterThan(300);
    host.match.fighters[1].hp -= 1;
    vi.advanceTimersByTime(3000);
    expect(host.endedWith).toEqual(['desync']);
    expect(guest.endedWith).toEqual(['desync']);
  });
});
