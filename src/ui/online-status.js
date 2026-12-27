// Online parts of a fight: YOU tag, waiting strip, ping and the notice when the match ends early.
import { byId } from './dom.js';

const setHidden = (id, hidden) => byId(id).classList.toggle('hidden', hidden);

export function bindOnlineStatus({ leave }) {
  byId('btn-notice-title').addEventListener('click', () => leave());
}

export function showPlayerTag(localId) {
  setHidden('p1-you', localId !== 0);
  setHidden('p2-you', localId !== 1);
}

export const showWaiting = (visible) => setHidden('waiting-strip', !visible);

export function showPing(ms) {
  setHidden('ping', ms === null);
  if (ms !== null) byId('ping').textContent = `PING ${Math.round(ms)} MS`;
}

export function showOnlineNotice(notice) {
  setHidden('online-notice', notice === null);
  if (notice === null) return;
  byId('notice-title').textContent = notice.title;
  byId('notice-text').textContent = notice.text;
  byId('btn-notice-title').focus();
}
