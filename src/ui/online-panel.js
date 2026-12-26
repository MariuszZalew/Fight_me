// Online lobby on the title screen: create or join a room, room code, status and errors.
import { byId } from './dom.js';

const COPY_FEEDBACK_MS = 1600;

const STATUS = {
  idle: '',
  opening: 'Creating your room…',
  hosting: 'Waiting for your opponent. Send them this code.',
  joining: 'Connecting to the room…',
  connected: 'Opponent found. The fight starts when both players look at the game.',
};

const END_MESSAGES = {
  'bad-code': {
    title: 'CHECK THE CODE',
    text: 'Not a room code. A code has 5 characters like K7MPQ, and never 0, 1, I, L or O.',
  },
  'not-found': {
    title: 'ROOM NOT FOUND',
    text: 'No open room has this code. Check it, or ask your friend for a new one.',
  },
  network: {
    title: 'NO CONNECTION',
    text: 'The online service cannot be reached. Check your internet connection and try again.',
  },
  timeout: {
    title: 'NO ANSWER',
    text: 'The other player did not answer in time. Check the code, or try another network.',
  },
  unsupported: {
    title: 'BROWSER NOT SUPPORTED',
    text: 'This browser cannot play online. Try a recent Chrome, Edge, Firefox or Safari.',
  },
  full: {
    title: 'ROOM IS FULL',
    text: 'This room already has two players. Create your own room and share its code.',
  },
  version: {
    title: 'VERSIONS DIFFER',
    text: 'You and your opponent have different versions of the game. Reload it on both sides.',
  },
  left: {
    title: 'OPPONENT LEFT',
    text: 'Your opponent left the match. Create a new room to play again.',
  },
  lost: {
    title: 'CONNECTION LOST',
    text: 'The connection to your opponent dropped. Create a new room to play again.',
  },
  desync: {
    title: 'OUT OF SYNC',
    text: 'The two games no longer match, so the fight ended. Create a new room to play again.',
  },
};

export const endMessage = (reason) => END_MESSAGES[reason];

let currentView = 'idle';
let copyTimer;

export function bindOnlinePanel({ create, join, cancel }) {
  byId('btn-create-room').addEventListener('click', () => create());
  byId('btn-cancel-room').addEventListener('click', () => cancel());
  byId('btn-copy-code').addEventListener('click', copyCode);
  byId('join-form').addEventListener('submit', (event) => {
    event.preventDefault();
    join(byId('join-code').value);
  });
}

export function showOnlineView({ name, code, error = '' }) {
  const previousView = currentView;
  currentView = name;
  const idle = name === 'idle';
  const hadFocus = byId('online-panel').contains(document.activeElement);

  byId('online-lobby').classList.toggle('hidden', !idle);
  byId('online-room').classList.toggle('hidden', idle);
  byId('btn-copy-code').classList.toggle('hidden', name !== 'hosting');
  if (code) byId('room-code').textContent = code;
  if (name === 'opening') byId('room-code').textContent = '·····';
  resetCopyLabel();

  byId('online-status-text').textContent = error || STATUS[name];
  byId('online-status').classList.toggle('error', error !== '');
  byId('online-status').classList.toggle('busy', !idle);

  if (hadFocus && previousView === 'opening' && name === 'hosting') byId('btn-copy-code').focus();
  if (hadFocus && document.activeElement.closest('.hidden')) focusView(name, previousView);
}

function focusView(name, previousView) {
  if (name !== 'idle') byId('btn-cancel-room').focus();
  else byId(previousView === 'joining' ? 'join-code' : 'btn-create-room').focus();
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(byId('room-code').textContent);
    showCopyLabel('COPIED');
  } catch {
    // Without clipboard access the player copies the selected code by hand.
    getSelection().selectAllChildren(byId('room-code'));
    showCopyLabel('SELECTED');
    byId('online-status-text').textContent = 'Copy the selected code by hand and send it.';
  }
}

function showCopyLabel(text) {
  clearTimeout(copyTimer);
  byId('copy-label').textContent = text;
  copyTimer = setTimeout(resetCopyLabel, COPY_FEEDBACK_MS);
}

function resetCopyLabel() {
  clearTimeout(copyTimer);
  byId('copy-label').textContent = 'COPY';
}
