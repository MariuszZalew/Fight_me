// One online session: handshake, input delay, lockstep ticks, state hashes, rematch and end.
import { STEP } from '../config/constants.js';
import { clamp } from '../core/math.js';
import { Lockstep } from './lockstep.js';
import { createPeerLink } from './peer-link.js';
import { PROTOCOL_VERSION, parseMessage } from './protocol.js';

const DELAY_PINGS = 5;
const DELAY_PING_MS = 100;
const HEARTBEAT_MS = 1000;
const LOST_MS = 8000;
const STALL_MS = 30000;
// A longer pause between two canTick() calls means nobody was waiting in between.
const STALL_GAP_MS = 1000;
const MIN_DELAY = 3;
const MAX_DELAY = 12;
// Ticks added to the one-way trip to absorb jitter.
const SPARE_DELAY = 2;
const HASH_EVERY = 60;
// Hashes this many ticks away cannot be compared any more, so they are dropped.
const HASH_WINDOW = 120;

export class OnlineSession {
  constructor({
    role,
    code,
    events,
    createLink = createPeerLink,
    now = () => performance.now(),
    canStart = () => true, // false holds back the first match, for example in a hidden tab
  }) {
    this.isHost = role === 'host';
    this.localId = this.isHost ? 0 : 1;
    this.events = events;
    this.now = now;
    this.canStart = canStart;
    this.rtt = 0;
    this.roundTrips = [];
    this.greeted = false;
    this.ended = false;
    this.matchNumber = 0;
    this.lockstep = null;
    this.stall = null;
    this.rematchAsked = false;
    this.opponentWantsRematch = false;
    this.ownHashes = new Map();
    this.remoteHashes = new Map();
    this.link = createLink({
      role,
      code,
      events: {
        onRoom: (roomCode) => {
          if (!this.ended) events.onRoom(roomCode);
        },
        onConnected: () => this.handleConnected(),
        onMessage: (data) => this.handleMessage(data),
        onClosed: () => this.end('lost'),
        onError: (kind) => this.end(kind),
      },
    });
  }

  handleConnected() {
    if (this.ended) return;
    this.lastHeard = this.now();
    this.link.send({ t: 'hello', v: PROTOCOL_VERSION });
    this.heartbeat = setInterval(() => {
      if (this.now() - this.lastHeard >= LOST_MS) {
        this.end('lost');
        return;
      }
      this.ping();
      this.startFirstMatch();
    }, HEARTBEAT_MS);
    this.events.onConnected();
  }

  // The id is the send time, so a pong needs no table of the pings.
  ping() {
    this.link.send({ t: 'ping', id: Math.round(this.now()) });
  }

  handleMessage(data) {
    const message = parseMessage(data);
    if (this.ended || !message) return;
    this.lastHeard = this.now();
    const ofThisMatch = this.lockstep && message.m === this.matchNumber;
    switch (message.t) {
      case 'hello':
        this.handleHello(message.v);
        break;
      case 'ping':
        this.link.send({ t: 'pong', id: message.id });
        break;
      case 'pong':
        this.handlePong(message.id);
        break;
      case 'start':
        if (!this.isHost && this.greeted && message.m > this.matchNumber) {
          this.beginMatch(message.m, message.d);
        }
        break;
      case 'input':
        if (ofThisMatch) this.lockstep.receive(message.n, { held: message.h, actions: message.a });
        break;
      case 'hash':
        if (ofThisMatch && Math.abs(message.n - this.lockstep.tick) <= HASH_WINDOW) {
          this.remoteHashes.set(message.n, message.h);
          this.compareHashes(message.n);
        }
        break;
      case 'rematch':
        if (ofThisMatch) this.handleRematch();
        break;
      case 'bye':
        this.end('left');
        break;
      case 'full':
        if (!this.isHost) this.end('full');
        break;
    }
  }

  handleHello(version) {
    if (version !== PROTOCOL_VERSION) {
      this.end('version');
      return;
    }
    if (this.greeted) return;
    this.greeted = true;
    if (!this.isHost) return;
    let sent = 0;
    this.delayPings = setInterval(() => {
      this.ping();
      if (++sent === DELAY_PINGS) clearInterval(this.delayPings);
    }, DELAY_PING_MS);
  }

  handlePong(sentAt) {
    this.roundTrips = [...this.roundTrips, this.now() - sentAt].slice(-DELAY_PINGS);
    const sorted = [...this.roundTrips].sort((a, b) => a - b);
    this.rtt = sorted[Math.floor(sorted.length / 2)];
    this.startFirstMatch();
  }

  // Later matches are started by the rematch requests of both players.
  startFirstMatch() {
    const measured = this.roundTrips.length === DELAY_PINGS;
    if (this.isHost && this.greeted && measured && !this.lockstep && this.canStart()) {
      this.startMatch();
    }
  }

  // Host only. The start goes out first, so no input of the new match can arrive before it.
  startMatch() {
    const oneWayTicks = Math.ceil(this.rtt / 2 / (STEP * 1000));
    const delay = clamp(oneWayTicks + SPARE_DELAY, MIN_DELAY, MAX_DELAY);
    const matchNumber = this.matchNumber + 1;
    this.link.send({ t: 'start', m: matchNumber, d: delay });
    this.beginMatch(matchNumber, delay);
  }

  beginMatch(matchNumber, delay) {
    this.matchNumber = matchNumber;
    this.lockstep = new Lockstep({ localId: this.localId, delay });
    this.stall = null;
    this.ownHashes.clear();
    this.remoteHashes.clear();
    this.rematchAsked = false;
    this.opponentWantsRematch = false;
    this.events.onStart();
  }

  // Ask only while the match runs: 30 s of "no" for one tick ends the session.
  canTick() {
    if (this.ended || !this.lockstep) return false;
    if (this.lockstep.canAdvance()) return true;
    const now = this.now();
    const { tick } = this.lockstep;
    if (this.stall?.tick !== tick || now - this.stall.askedAt > STALL_GAP_MS) {
      this.stall = { tick, since: now };
    }
    this.stall.askedAt = now;
    if (now - this.stall.since >= STALL_MS) {
      this.link.send({ t: 'bye' });
      this.end('lost');
    }
    return false;
  }

  // Call only after canTick() returned true.
  tick(localFrame) {
    const { scheduledTick, frames } = this.lockstep.advance(localFrame);
    const { held, actions } = localFrame;
    this.link.send({ t: 'input', m: this.matchNumber, n: scheduledTick, h: held, a: actions });
    return frames;
  }

  // isFinal marks the last tick of a match, which no later periodic hash would cover.
  reportState(hash, isFinal = false) {
    if (this.ended || !this.lockstep) return;
    const { tick } = this.lockstep;
    this.ownHashes.set(tick, hash);
    this.ownHashes.delete(tick - HASH_WINDOW);
    this.remoteHashes.delete(tick - HASH_WINDOW);
    if (isFinal || tick % HASH_EVERY === 0) this.sendHash(tick);
    this.compareHashes(tick);
  }

  sendHash(tick) {
    this.link.send({ t: 'hash', m: this.matchNumber, n: tick, h: this.ownHashes.get(tick) });
  }

  compareHashes(tick) {
    if (!this.ownHashes.has(tick) || !this.remoteHashes.has(tick)) return;
    const same = this.ownHashes.get(tick) === this.remoteHashes.get(tick);
    this.remoteHashes.delete(tick);
    if (same) return;
    // The other side may never have got our hash of this tick, so it gets it now.
    this.sendHash(tick);
    this.end('desync');
  }

  requestRematch() {
    if (this.ended || !this.lockstep || this.rematchAsked) return;
    this.rematchAsked = true;
    if (this.isHost && this.opponentWantsRematch) this.startMatch();
    else this.link.send({ t: 'rematch', m: this.matchNumber });
  }

  handleRematch() {
    if (this.opponentWantsRematch) return;
    this.opponentWantsRematch = true;
    if (this.isHost && this.rematchAsked) this.startMatch();
    else if (!this.rematchAsked) this.events.onRematchWanted();
  }

  leave() {
    if (this.ended) return;
    this.link.send({ t: 'bye' });
    this.stop();
  }

  end(reason) {
    if (this.ended) return;
    this.stop();
    this.events.onEnded(reason);
  }

  stop() {
    this.ended = true;
    clearInterval(this.heartbeat);
    clearInterval(this.delayPings);
    this.link.close();
  }
}
