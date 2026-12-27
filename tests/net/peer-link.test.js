// The PeerJS link against a fake of the library: rooms, the single guest, errors and closing.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createPeerLink } from '../../src/net/peer-link.js';

const fake = vi.hoisted(() => {
  class Emitter {
    handlers = {};
    on(name, handler) {
      (this.handlers[name] ||= []).push(handler);
    }
    emit(name, value) {
      for (const handler of this.handlers[name] || []) handler(value);
    }
  }
  class Connection extends Emitter {
    open = false;
    log = [];
    send(message) {
      this.log.push(['send', message]);
    }
    close(options) {
      this.log.push(['close', options]);
    }
    openNow() {
      this.open = true;
      this.emit('open');
    }
  }
  const peers = [];
  class Peer extends Emitter {
    connections = [];
    destroyed = false;
    constructor(id) {
      super();
      this.id = id;
      peers.push(this);
    }
    connect(target, options) {
      const connection = new Connection();
      Object.assign(connection, { target, options });
      this.connections.push(connection);
      return connection;
    }
    destroy() {
      this.destroyed = true;
      this.connections.forEach((connection) => connection.log.push(['destroy']));
    }
  }
  return { Peer, Connection, peers };
});

vi.mock('peerjs', () => ({ Peer: fake.Peer }));

const error = (type) => Object.assign(new Error(type), { type });

function open(role, code) {
  const log = [];
  const events = {};
  for (const name of ['onRoom', 'onConnected', 'onMessage', 'onClosed', 'onError']) {
    events[name] = (...args) => log.push([name, ...args]);
  }
  const link = createPeerLink({ role, code, events });
  return { link, log, peer: () => fake.peers.at(-1) };
}

function connectedHost() {
  const host = open('host');
  const connection = new fake.Connection();
  host.peer().emit('open');
  host.peer().connections.push(connection);
  host.peer().emit('connection', connection);
  connection.openNow();
  host.log.length = 0;
  return { ...host, connection };
}

function connectedGuest() {
  const guest = open('guest', 'ABCD2');
  guest.peer().emit('open');
  const [connection] = guest.peer().connections;
  connection.openNow();
  guest.log.length = 0;
  return { ...guest, connection };
}

beforeEach(() => {
  vi.useFakeTimers();
  fake.peers.length = 0;
});
afterEach(() => vi.useRealTimers());

describe('host', () => {
  test('opens a room under the peer id of a fresh code', () => {
    const { log, peer } = open('host');
    peer().emit('open');
    const [[name, code]] = log;
    expect(name).toBe('onRoom');
    expect(peer().id).toBe(`cinder-ring-${code}`);
  });

  test('retries with a new code when the id is taken, at most 5 times', () => {
    const { log, peer } = open('host');
    for (let i = 0; i < 5; i++) peer().emit('error', error('unavailable-id'));
    expect(fake.peers).toHaveLength(6);
    expect(new Set(fake.peers.map((entry) => entry.id)).size).toBe(6);
    expect(log).toEqual([]);
    peer().emit('error', error('unavailable-id'));
    expect(fake.peers).toHaveLength(6);
    expect(log).toEqual([['onError', 'network']]);
  });

  test('connects the first guest and relays both directions', () => {
    const { link, log, peer } = open('host');
    const connection = new fake.Connection();
    peer().emit('connection', connection);
    link.send({ t: 'early' });
    connection.openNow();
    connection.emit('data', { t: 'hello', v: 1 });
    link.send({ t: 'bye' });
    expect(log).toEqual([['onConnected'], ['onMessage', { t: 'hello', v: 1 }]]);
    expect(connection.log).toEqual([['send', { t: 'bye' }]]);
  });

  test('tells a later guest that the room is full', () => {
    const { log, peer } = connectedHost();
    const late = new fake.Connection();
    peer().emit('connection', late);
    late.openNow();
    late.emit('data', { t: 'hello', v: 1 });
    late.emit('close');
    expect(late.log).toEqual([
      ['send', { t: 'full' }],
      ['close', { flush: true }],
    ]);
    expect(log).toEqual([]);
  });

  test('keeps the room when one connection attempt fails', () => {
    const { log, peer } = open('host');
    peer().emit('open');
    log.length = 0;
    const attempt = new fake.Connection();
    peer().emit('connection', attempt);
    attempt.emit('error', error('negotiation-failed'));
    peer().emit('error', error('peer-unavailable'));
    expect(log).toEqual([]);
    expect(peer().destroyed).toBe(false);
  });

  test.each([
    ['browser-incompatible', 'unsupported'],
    ['network', 'network'],
    ['server-error', 'network'],
    ['socket-error', 'network'],
    ['socket-closed', 'network'],
    ['invalid-key', 'network'],
  ])('reports %s as %s and destroys the peer', (type, kind) => {
    const { log, peer } = open('host');
    peer().emit('error', error(type));
    peer().emit('error', error(type));
    expect(log).toEqual([['onError', kind]]);
    expect(peer().destroyed).toBe(true);
  });

  // PeerJS reports a single unusable network candidate this way, others may still connect.
  test.each(['host', 'guest'])('a webrtc error does not end the wait of the %s', (role) => {
    const { log, peer } = open(role, 'ABCD2');
    peer().emit('error', error('webrtc'));
    expect(log).toEqual([]);
    expect(peer().destroyed).toBe(false);
  });

  test('ignores signalling errors once the guest is connected', () => {
    const { log, peer, connection } = connectedHost();
    peer().emit('error', error('network'));
    peer().emit('error', error('server-error'));
    expect(log).toEqual([]);
    expect(peer().destroyed).toBe(false);
    connection.emit('data', 1);
    expect(log).toEqual([['onMessage', 1]]);
  });
});

describe('guest', () => {
  test('connects to the peer of the code with a reliable JSON channel', () => {
    const { log, peer } = open('guest', 'ABCD2');
    peer().emit('open');
    const [connection] = peer().connections;
    expect(connection.target).toBe('cinder-ring-ABCD2');
    expect(connection.options).toEqual({ reliable: true, serialization: 'json' });
    connection.openNow();
    expect(log).toEqual([['onConnected']]);
    vi.advanceTimersByTime(60000);
    expect(log).toEqual([['onConnected']]);
  });

  test('gives up after 20 seconds', () => {
    const { log, peer } = open('guest', 'ABCD2');
    peer().emit('open');
    vi.advanceTimersByTime(19999);
    expect(log).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(log).toEqual([['onError', 'timeout']]);
    expect(peer().destroyed).toBe(true);
    peer().connections[0].openNow();
    expect(log).toEqual([['onError', 'timeout']]);
  });

  test('reports an unknown code', () => {
    const { log, peer } = open('guest', 'ABCD2');
    peer().emit('open');
    peer().emit('error', error('peer-unavailable'));
    expect(log).toEqual([['onError', 'not-found']]);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('reports a failed negotiation', () => {
    const { log, peer } = open('guest', 'ABCD2');
    peer().emit('open');
    peer().connections[0].emit('error', error('negotiation-failed'));
    expect(log).toEqual([['onError', 'network']]);
  });

  test('passes the full message on as any other', () => {
    const { log, connection } = connectedGuest();
    connection.emit('data', { t: 'full' });
    expect(log).toEqual([['onMessage', { t: 'full' }]]);
  });

  test.each([
    ['socket-error', 'network'],
    ['browser-incompatible', 'unsupported'],
  ])('reports %s as %s', (type, kind) => {
    const { log, peer } = open('guest', 'ABCD2');
    peer().emit('error', error(type));
    expect(log).toEqual([['onError', kind]]);
    expect(peer().destroyed).toBe(true);
  });
});

describe('closing', () => {
  test('reports a channel closed by the other side and destroys without a flush', () => {
    const { link, log, peer, connection } = connectedGuest();
    connection.open = false;
    connection.emit('close');
    expect(log).toEqual([['onClosed']]);
    link.close();
    expect(peer().destroyed).toBe(true);
    expect(connection.log).toEqual([['destroy']]);
  });

  test('flushes the channel before it destroys the peer', () => {
    const { link, peer, connection } = connectedGuest();
    link.send({ t: 'bye' });
    link.close();
    link.close();
    expect(connection.log).toEqual([
      ['send', { t: 'bye' }],
      ['close', { flush: true }],
    ]);
    expect(peer().destroyed).toBe(false);
    vi.advanceTimersByTime(299);
    expect(peer().destroyed).toBe(false);
    vi.advanceTimersByTime(1);
    expect(peer().destroyed).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('destroys the peer as soon as the flushed channel reports close', () => {
    const { link, log, peer, connection } = connectedHost();
    link.close();
    connection.open = false;
    connection.emit('close');
    expect(peer().destroyed).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(log).toEqual([]);
  });

  test('raises no event and sends nothing after close', () => {
    const { link, log, peer, connection } = connectedHost();
    link.close();
    link.send({ t: 'bye' });
    connection.emit('data', { t: 'bye' });
    connection.emit('close');
    peer().emit('error', error('network'));
    peer().emit('open');
    expect(log).toEqual([]);
    expect(connection.log).toEqual([['close', { flush: true }], ['destroy']]);
  });

  test('a room closed before a guest came stays silent', () => {
    const { link, log, peer } = open('host');
    link.close();
    const connection = new fake.Connection();
    peer().emit('open');
    peer().emit('connection', connection);
    connection.openNow();
    peer().emit('error', error('network'));
    expect(log).toEqual([]);
    expect(peer().destroyed).toBe(true);
  });
});
