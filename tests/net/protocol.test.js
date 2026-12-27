// Room codes and the validation of messages from the untrusted peer.
import { describe, expect, test } from 'vitest';
import {
  CODE_LENGTH,
  PROTOCOL_VERSION,
  createRoomCode,
  normalizeRoomCode,
  parseMessage,
  peerIdForCode,
} from '../../src/net/protocol.js';

describe('room codes', () => {
  test('use five characters without the look-alikes', () => {
    for (let i = 0; i < 200; i++) {
      expect(createRoomCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/);
    }
    expect(CODE_LENGTH).toBe(5);
    expect(PROTOCOL_VERSION).toBe(1);
  });

  test('are normalized from what a player types', () => {
    expect(normalizeRoomCode(' ab-c d2 ')).toBe('ABCD2');
    expect(normalizeRoomCode('ABCD')).toBeNull();
    expect(normalizeRoomCode('ABCDEF')).toBeNull();
    expect(normalizeRoomCode('ABCD0')).toBeNull();
    expect(normalizeRoomCode('ABCDO')).toBeNull();
    expect(normalizeRoomCode('')).toBeNull();
  });

  test('map to a peer id', () => {
    expect(peerIdForCode('ABCD2')).toBe('cinder-ring-ABCD2');
  });
});

describe('parseMessage', () => {
  test.each([
    { t: 'hello', v: 1 },
    { t: 'ping', id: 5 },
    { t: 'pong', id: 1767000000000 },
    { t: 'start', m: 1, d: 1 },
    { t: 'start', m: 2, d: 20 },
    { t: 'input', m: 1, n: 0, h: 0, a: [] },
    { t: 'input', m: 1, n: 9, h: 7, a: ['light', 'heavy', 'special', 'ult', 'dash', 'jump'] },
    { t: 'hash', m: 1, n: 60, h: 4294967295 },
    { t: 'rematch', m: 3 },
    { t: 'bye' },
    { t: 'full' },
  ])('accepts %o', (message) => {
    expect(parseMessage({ ...message, extra: 1 })).toEqual(message);
  });

  test.each([
    null,
    undefined,
    'hello',
    42,
    [],
    {},
    { t: 'nope' },
    { t: 'rematch' },
    { t: 'rematch', m: 0 },
    { t: 'hello' },
    { t: 'hello', v: '1' },
    { t: 'ping', id: -1 },
    { t: 'pong', id: 1.5 },
    { t: 'start', m: 0, d: 3 },
    { t: 'start', m: 1, d: 0 },
    { t: 'start', m: 1, d: 21 },
    { t: 'start', m: 1 },
    { t: 'input', m: 1, n: -1, h: 0, a: [] },
    { t: 'input', m: 1, n: 0, h: 8, a: [] },
    { t: 'input', m: 1, n: 0, h: 0, a: 'light' },
    { t: 'input', m: 1, n: 0, h: 0, a: ['taunt'] },
    { t: 'input', m: 1, n: 0, h: 0, a: Array(7).fill('light') },
    { t: 'input', n: 0, h: 0, a: [] },
    { t: 'hash', m: 1, n: 60, h: -1 },
    { t: 'hash', m: 1, n: 60, h: 4294967296 },
    { t: 'hash', m: 1, h: 1 },
  ])('rejects %o', (data) => {
    expect(parseMessage(data)).toBeNull();
  });
});
