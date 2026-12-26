// Room codes, the peer id of a room and the validation of the messages between two players.

export const PROTOCOL_VERSION = 1;
export const CODE_LENGTH = 5;
// No I, L, O, 0 or 1: players read the code aloud or retype it.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ACTIONS = new Set(['light', 'heavy', 'special', 'ult', 'dash', 'jump']);
const MAX_ACTIONS = 6;
const MAX_DELAY = 20;

export function createRoomCode() {
  const random = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
  return Array.from(random, (value) => CODE_ALPHABET[value % CODE_ALPHABET.length]).join('');
}

export function normalizeRoomCode(text) {
  const code = text.toUpperCase().replace(/[\s-]/g, '');
  const valid = code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c));
  return valid ? code : null;
}

export function peerIdForCode(code) {
  return `cinder-ring-${code}`;
}

const isInteger = (value, min, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= min && value <= max;

const isActionList = (list) =>
  Array.isArray(list) && list.length <= MAX_ACTIONS && list.every((entry) => ACTIONS.has(entry));

// The peer is untrusted: returns a copy with only the known fields, or null.
export function parseMessage(data) {
  if (!data || typeof data !== 'object') return null;
  const { t, v, id, m, d, n, h, a } = data;
  switch (t) {
    case 'hello':
      return isInteger(v, 0) ? { t, v } : null;
    case 'ping':
    case 'pong':
      return isInteger(id, 0) ? { t, id } : null;
    case 'start':
      return isInteger(m, 1) && isInteger(d, 1, MAX_DELAY) ? { t, m, d } : null;
    case 'input':
      return isInteger(m, 1) && isInteger(n, 0) && isInteger(h, 0, 7) && isActionList(a)
        ? { t, m, n, h, a: [...a] }
        : null;
    case 'hash':
      return isInteger(m, 1) && isInteger(n, 0) && isInteger(h, 0, 0xffffffff)
        ? { t, m, n, h }
        : null;
    case 'rematch':
      return isInteger(m, 1) ? { t, m } : null;
    case 'bye':
    case 'full':
      return { t };
    default:
      return null;
  }
}
