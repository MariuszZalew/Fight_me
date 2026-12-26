// The only user of PeerJS: opens or joins a room and carries the one channel between two players.
import { Peer } from 'peerjs';
import { createRoomCode, peerIdForCode } from './protocol.js';

const CHANNEL_OPTIONS = { reliable: true, serialization: 'json' };
const CODE_RETRIES = 5;
const JOIN_TIMEOUT_MS = 20000;
const FLUSH_MS = 300;

function errorKind(type) {
  if (type === 'peer-unavailable') return 'not-found';
  if (type === 'browser-incompatible') return 'unsupported';
  return 'network';
}

export function createPeerLink({ role, code, events }) {
  let peer;
  let channel = null;
  let closed = false;
  let joinTimer;
  let flushTimer;
  let retries = 0;

  function destroy() {
    clearTimeout(flushTimer);
    peer.destroy();
  }

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(joinTimer);
    if (!channel?.open) {
      destroy();
      return;
    }
    // destroy() drops unsent data, so the other side first gets time to read it and close.
    channel.close({ flush: true });
    flushTimer = setTimeout(destroy, FLUSH_MS);
  }

  function fail(kind) {
    if (closed) return;
    close();
    events.onError(kind);
  }

  function adopt(connection) {
    channel = connection;
    clearTimeout(joinTimer);
    connection.on('data', (data) => {
      if (!closed) events.onMessage(data);
    });
    connection.on('close', () => {
      if (closed) destroy();
      else events.onClosed();
    });
    events.onConnected();
  }

  function host() {
    const roomCode = createRoomCode();
    peer = new Peer(peerIdForCode(roomCode));
    peer.on('open', () => {
      if (!closed) events.onRoom(roomCode);
    });
    peer.on('connection', (connection) => {
      connection.on('open', () => {
        if (closed) return;
        if (!channel) {
          adopt(connection);
          return;
        }
        connection.send({ t: 'full' });
        connection.close({ flush: true });
      });
    });
    peer.on('error', ({ type }) => {
      // An open channel needs no signalling server, and the ignored types are about one guest only.
      if (closed || channel || type === 'peer-unavailable' || type === 'webrtc') return;
      if (type === 'unavailable-id' && retries < CODE_RETRIES) {
        retries++;
        peer.destroy();
        host();
      } else {
        fail(errorKind(type));
      }
    });
  }

  function join() {
    peer = new Peer();
    peer.on('open', () => {
      if (closed) return;
      const connection = peer.connect(peerIdForCode(code), CHANNEL_OPTIONS);
      connection.on('open', () => {
        if (!closed) adopt(connection);
      });
      // A failed negotiation before the channel opened raises no close event.
      connection.on('error', () => {
        if (!channel) fail('network');
      });
    });
    peer.on('error', ({ type }) => {
      // One unusable network candidate gives 'webrtc'. Others may work, or the timer ends the wait.
      if (!channel && type !== 'webrtc') fail(errorKind(type));
    });
    joinTimer = setTimeout(() => fail('timeout'), JOIN_TIMEOUT_MS);
  }

  if (role === 'host') host();
  else join();

  return {
    send(message) {
      if (!closed && channel?.open) channel.send(message);
    },
    close,
  };
}
