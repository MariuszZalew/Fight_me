// The online session over a fake link: handshake, ticks, rematch and every way it can end.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { OnlineSession } from '../../src/net/session.js';
import { createNetwork } from './fake-link.js';

const EMPTY = { held: 0, actions: [] };
const EVENTS = ['onRoom', 'onConnected', 'onStart', 'onRematchWanted', 'onEnded'];

function join(network, role, options) {
  const log = [];
  const events = {};
  for (const name of EVENTS) events[name] = (...args) => log.push([name, ...args]);
  const session = new OnlineSession({
    role,
    code: 'ABCD2',
    events,
    createLink: network.createLink,
    now: () => Date.now(),
    ...options,
  });
  const calls = (name) => log.filter((entry) => entry[0] === name).map((entry) => entry.slice(1));
  return { session, log, calls };
}

// Two sessions that went through the handshake.
function startedPair(options) {
  const network = createNetwork(options);
  const host = join(network, 'host');
  const guest = join(network, 'guest');
  network.connect();
  vi.advanceTimersByTime(3000);
  return { network, host, guest };
}

// One session against a link that the test drives by hand.
function rawPair(role) {
  const network = createNetwork();
  const side = join(network, role);
  const received = [];
  const raw = network.createLink({
    role: role === 'host' ? 'guest' : 'host',
    events: {
      onConnected() {},
      onMessage: (message) => received.push(message),
      onClosed() {},
    },
  });
  network.connect();
  const send = (...messages) => {
    for (const message of messages) raw.send(message);
    vi.advanceTimersByTime(20);
  };
  return { network, side, send, received };
}

// A raw guest that answers the pings until the host sends start.
function rawGuestStarted() {
  const pair = rawPair('host');
  pair.send({ t: 'hello', v: 1 });
  let answered = 0;
  for (let i = 0; i < 100 && !pair.side.session.lockstep; i++) {
    vi.advanceTimersByTime(20);
    for (const message of pair.received.slice(answered)) {
      answered++;
      if (message.t === 'ping') pair.send({ t: 'pong', id: message.id });
    }
  }
  return pair;
}

// Ticks every side that can, then lets the network move.
function play(sides, rounds, hashOf = () => 1) {
  for (let i = 0; i < rounds; i++) {
    for (const side of sides) {
      if (!side.session.canTick()) continue;
      side.session.tick(EMPTY);
      side.session.reportState(hashOf(side, side.session.lockstep.tick));
    }
    vi.advanceTimersByTime(17);
  }
}

function expectEnded(side, reason) {
  expect(side.calls('onEnded')).toEqual([[reason]]);
  expect(side.session.canTick()).toBe(false);
}

function expectNoTimers() {
  vi.advanceTimersByTime(1000);
  expect(vi.getTimerCount()).toBe(0);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('handshake', () => {
  test('both sides connect and start the first match', () => {
    const { network, host, guest } = startedPair({ latency: 10 });
    for (const side of [host, guest]) {
      expect(side.calls('onConnected')).toHaveLength(1);
      expect(side.calls('onStart')).toHaveLength(1);
      expect(side.session.canTick()).toBe(true);
      expect(side.session.rtt).toBe(20);
    }
    expect([host.session.localId, guest.session.localId]).toEqual([0, 1]);
    expect(network.ends.host.sent[0]).toEqual({ t: 'hello', v: 1 });
    expect(network.ends.guest.sent[0]).toEqual({ t: 'hello', v: 1 });
    expect(network.ends.host.sent.filter((m) => m.t === 'start')).toHaveLength(1);
  });

  test.each([
    [1, 3],
    [10, 3],
    [50, 5],
    [100, 8],
    [500, 12],
  ])('a latency of %i ms gives a delay of %i ticks', (latency, delay) => {
    const { host, guest } = startedPair({ latency });
    expect(host.session.lockstep.delay).toBe(delay);
    expect(guest.session.lockstep.delay).toBe(delay);
  });

  test('passes the room code on', () => {
    const { network, side } = rawPair('host');
    network.ends.host.events.onRoom('ABCD2');
    expect(side.calls('onRoom')).toEqual([['ABCD2']]);
  });

  test.each(['host', 'guest'])('the %s ends on another protocol version', (role) => {
    const { side, send } = rawPair(role);
    send({ t: 'hello', v: 2 });
    expectEnded(side, 'version');
    expectNoTimers();
  });

  test('the first start waits until the host can start', () => {
    const network = createNetwork();
    let visible = false;
    const host = join(network, 'host', { canStart: () => visible });
    const guest = join(network, 'guest');
    network.connect();
    vi.advanceTimersByTime(60000);
    expect(host.calls('onStart')).toEqual([]);
    expect(guest.calls('onStart')).toEqual([]);
    expect(host.calls('onEnded')).toEqual([]);
    visible = true;
    vi.advanceTimersByTime(1100);
    expect(host.calls('onStart')).toHaveLength(1);
    expect(guest.calls('onStart')).toHaveLength(1);
    visible = false;
    host.session.requestRematch();
    guest.session.requestRematch();
    vi.advanceTimersByTime(100);
    expect(host.calls('onStart')).toHaveLength(2);
  });

  test('a host that still waits for a guest has no time limit', () => {
    const network = createNetwork();
    const host = join(network, 'host');
    vi.advanceTimersByTime(600000);
    expect(host.calls('onEnded')).toEqual([]);
  });
});

describe('ticks', () => {
  test('a local frame reaches both sides after the delay', () => {
    const { host, guest } = startedPair();
    const frames = { host: [], guest: [] };
    for (let tick = 0; tick < 5; tick++) {
      const local = tick === 0 ? { held: 2, actions: ['light'] } : EMPTY;
      frames.host.push(host.session.tick(local));
      frames.guest.push(guest.session.tick(EMPTY));
      vi.advanceTimersByTime(17);
    }
    expect(frames.host[3]).toEqual([{ held: 2, actions: ['light'] }, EMPTY]);
    expect(frames.guest).toEqual(frames.host);
  });

  test('stops at the delay while the other side is silent', () => {
    const { host } = startedPair();
    play([host], 20);
    expect(host.session.lockstep.tick).toBe(3);
    expect(host.session.canTick()).toBe(false);
  });

  test('drops messages of another match and malformed ones', () => {
    const { side, send } = rawGuestStarted();
    play([side], 5);
    send(
      { t: 'input', m: 2, n: 3, h: 1, a: [] },
      { t: 'hash', m: 2, n: 3, h: 999 },
      { t: 'rematch', m: 2 },
      { t: 'input', m: 1, n: 3, h: 99, a: [] },
      { t: 'start', m: 9, d: 3 },
      null,
      'junk',
      { t: 'nope' },
    );
    expect(side.session.canTick()).toBe(false);
    expect(side.session.opponentWantsRematch).toBe(false);
    expect(side.calls('onStart')).toHaveLength(1);
    send({ t: 'input', m: 1, n: 3, h: 1, a: [] });
    expect(side.session.tick(EMPTY)[1]).toEqual({ held: 1, actions: [] });
    expect(side.calls('onEnded')).toEqual([]);
  });

  test('a guest ignores a start it already had', () => {
    const { side, send } = rawPair('guest');
    send({ t: 'hello', v: 1 }, { t: 'start', m: 2, d: 3 });
    play([side], 2);
    send({ t: 'start', m: 2, d: 3 }, { t: 'start', m: 1, d: 3 });
    expect(side.calls('onStart')).toHaveLength(1);
    expect(side.session.lockstep.tick).toBe(2);
  });
});

describe('stall limit', () => {
  test('ends a match that waits 30 s for the same tick, and says bye', () => {
    const { network, host, guest } = startedPair();
    play([host], 1500);
    expect(host.calls('onEnded')).toEqual([]);
    play([host], 400);
    expectEnded(host, 'lost');
    expect(network.ends.host.sent.at(-1)).toEqual({ t: 'bye' });
    vi.advanceTimersByTime(100);
    expectEnded(guest, 'left');
    expectNoTimers();
  });

  test('does not count the time in which nobody asks', () => {
    const { host, guest } = startedPair();
    play([host], 100);
    vi.advanceTimersByTime(120000);
    play([host], 100);
    expect(host.calls('onEnded')).toEqual([]);
    expect(guest.calls('onEnded')).toEqual([]);
  });

  test('starts again when the tick advances', () => {
    const { host, guest } = startedPair();
    play([host], 1200);
    play([guest], 3);
    play([host], 1200);
    expect(host.calls('onEnded')).toEqual([]);
  });
});

describe('state hashes', () => {
  test('equal hashes keep the session running', () => {
    const { network, host, guest } = startedPair();
    play([host, guest], 200);
    expect(host.session.lockstep.tick).toBeGreaterThan(150);
    expect(host.calls('onEnded')).toEqual([]);
    expect(guest.calls('onEnded')).toEqual([]);
    const sent = network.ends.host.sent.filter((m) => m.t === 'hash').map((m) => m.n);
    expect(sent).toEqual([60, 120, 180]);
  });

  test('a different hash ends both sides with desync', () => {
    const { host, guest } = startedPair();
    play([host, guest], 100, (side, tick) => (side === guest && tick === 60 ? 2 : 1));
    expectEnded(host, 'desync');
    expectEnded(guest, 'desync');
    expectNoTimers();
  });

  test('a different final hash is found between two periodic ones', () => {
    const { host, guest } = startedPair();
    play([host, guest], 20);
    host.session.tick(EMPTY);
    host.session.reportState(1, true);
    guest.session.tick(EMPTY);
    guest.session.reportState(2);
    vi.advanceTimersByTime(100);
    expectEnded(host, 'desync');
    expectEnded(guest, 'desync');
    expectNoTimers();
  });
});

describe('rematch', () => {
  test.each([
    ['host', 'guest'],
    ['guest', 'host'],
  ])('starts when the %s and then the %s asked', (first, second) => {
    const sides = startedPair();
    const { network, host, guest } = sides;
    play([host, guest], 30);
    sides[first].session.requestRematch();
    sides[first].session.requestRematch();
    vi.advanceTimersByTime(100);
    expect(network.ends[first].sent.filter((m) => m.t === 'rematch')).toEqual([
      { t: 'rematch', m: 1 },
    ]);
    expect(sides[second].calls('onRematchWanted')).toHaveLength(1);
    expect(sides[second].session.opponentWantsRematch).toBe(true);
    expect(host.calls('onStart')).toHaveLength(1);
    sides[second].session.requestRematch();
    vi.advanceTimersByTime(100);
    for (const side of [host, guest]) {
      expect(side.calls('onStart')).toHaveLength(2);
      expect(side.session.lockstep.tick).toBe(0);
      expect(side.session.opponentWantsRematch).toBe(false);
    }
    play([host, guest], 200);
    expect(host.calls('onEnded')).toEqual([]);
    expect(guest.calls('onEnded')).toEqual([]);
    expect(guest.session.lockstep.tick).toBeGreaterThan(150);
  });

  test('a request does not disturb a side that still finishes the match', () => {
    const { host, guest } = startedPair();
    play([host, guest], 10);
    host.session.requestRematch();
    play([guest], 1);
    vi.advanceTimersByTime(100);
    const tick = guest.session.lockstep.tick;
    expect(guest.session.canTick()).toBe(true);
    play([guest], 1);
    expect(guest.session.lockstep.tick).toBe(tick + 1);
    expect(guest.calls('onStart')).toHaveLength(1);
  });

  test('both asking at the same moment starts one match', () => {
    const { host, guest } = startedPair();
    host.session.requestRematch();
    guest.session.requestRematch();
    vi.advanceTimersByTime(100);
    expect(host.calls('onStart')).toHaveLength(2);
    expect(guest.calls('onStart')).toHaveLength(2);
    expect(guest.calls('onRematchWanted')).toHaveLength(0);
  });

  test('uses the latest round trips for the delay', () => {
    const { network, host, guest } = startedPair({ latency: 10 });
    network.latency = 100;
    vi.advanceTimersByTime(6000);
    host.session.requestRematch();
    guest.session.requestRematch();
    vi.advanceTimersByTime(500);
    expect(host.session.rtt).toBe(200);
    expect(guest.session.lockstep.delay).toBe(8);
  });

  test('cannot be asked before the first start', () => {
    const { side, received } = rawPair('guest');
    side.session.requestRematch();
    vi.advanceTimersByTime(100);
    expect(received.filter((m) => m.t === 'rematch')).toEqual([]);
  });
});

describe('end of the session', () => {
  test.each(['not-found', 'network', 'timeout', 'unsupported'])(
    'reports the link error %s once',
    (kind) => {
      const { network, side } = rawPair('guest');
      network.ends.guest.events.onError(kind);
      network.ends.guest.events.onError('network');
      network.ends.guest.events.onClosed();
      expectEnded(side, kind);
      expectNoTimers();
    },
  );

  test('a guest ends with full on that message', () => {
    const { side, send } = rawPair('guest');
    send({ t: 'full' });
    expectEnded(side, 'full');
    expectNoTimers();
  });

  test('a host ignores the full message', () => {
    const { side, send } = rawPair('host');
    send({ t: 'full' });
    expect(side.calls('onEnded')).toEqual([]);
  });

  test('tells the other side that this one left', () => {
    const { host, guest } = startedPair();
    host.session.leave();
    host.session.leave();
    expectNoTimers();
    expectEnded(guest, 'left');
    expect(host.calls('onEnded')).toEqual([]);
    expect(host.session.canTick()).toBe(false);
  });

  test('stays silent after leave', () => {
    const { network, host } = startedPair();
    host.session.leave();
    const before = host.log.length;
    const { events } = network.ends.host;
    events.onMessage({ t: 'bye' });
    events.onMessage({ t: 'rematch', m: 1 });
    events.onClosed();
    events.onError('network');
    events.onConnected();
    events.onRoom('ABCD2');
    host.session.requestRematch();
    host.session.reportState(1, true);
    expect(host.log).toHaveLength(before);
    expectNoTimers();
  });

  test('reports a closed channel as lost', () => {
    const { network, host, guest } = startedPair();
    network.ends.host.events.onClosed();
    expectEnded(host, 'lost');
    vi.advanceTimersByTime(100);
    expectEnded(guest, 'lost');
    expectNoTimers();
  });

  test('stays up while both sides only ping', () => {
    const { host, guest } = startedPair();
    vi.advanceTimersByTime(60000);
    expect(host.calls('onEnded')).toEqual([]);
    expect(guest.calls('onEnded')).toEqual([]);
  });

  test('is lost after 8 seconds of silence', () => {
    const { network, host, guest } = startedPair();
    network.cut = true;
    vi.advanceTimersByTime(6000);
    expect(host.calls('onEnded')).toEqual([]);
    vi.advanceTimersByTime(3000);
    expectEnded(host, 'lost');
    expectEnded(guest, 'lost');
    expectNoTimers();
  });

  test('malformed messages do not keep it alive', () => {
    const { side, send } = rawPair('host');
    for (let i = 0; i < 10; i++) {
      send({ t: 'nope' });
      vi.advanceTimersByTime(1000);
    }
    expectEnded(side, 'lost');
    expectNoTimers();
  });

  test('leaving before the other side connected leaves no timers', () => {
    const network = createNetwork();
    const host = join(network, 'host');
    network.createLink({ role: 'guest', events: { onMessage() {}, onClosed() {} } });
    host.session.leave();
    expectNoTimers();
  });
});
