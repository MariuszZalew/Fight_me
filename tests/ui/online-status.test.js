// @vitest-environment jsdom
// Tests for the online parts of a fight: YOU tag, waiting strip, ping and the end notice.
import { test, expect, beforeEach, vi } from 'vitest';
import {
  bindOnlineStatus,
  showOnlineNotice,
  showPing,
  showPlayerTag,
  showWaiting,
} from '../../src/ui/online-status.js';
import { loadPage, byId } from './page.js';

const hidden = (id) => byId(id).classList.contains('hidden');

beforeEach(loadPage);

test('nothing online shows in the initial page', () => {
  const ids = ['p1-you', 'p2-you', 'waiting-strip', 'ping', 'online-notice'];
  expect(ids.map(hidden)).toEqual([true, true, true, true, true]);
});

test('the YOU tag marks only the local player', () => {
  showPlayerTag(1);
  expect([hidden('p1-you'), hidden('p2-you')]).toEqual([true, false]);
  showPlayerTag(0);
  expect([hidden('p1-you'), hidden('p2-you')]).toEqual([false, true]);
  showPlayerTag(null);
  expect([hidden('p1-you'), hidden('p2-you')]).toEqual([true, true]);
});

test('the waiting strip and the ping appear and go', () => {
  showWaiting(true);
  expect(hidden('waiting-strip')).toBe(false);
  showWaiting(false);
  expect(hidden('waiting-strip')).toBe(true);
  showPing(48.4);
  expect([hidden('ping'), byId('ping').textContent]).toEqual([false, 'PING 48 MS']);
  showPing(null);
  expect(hidden('ping')).toBe(true);
});

test('the notice shows plain text, takes the focus and leaves through its button', () => {
  const leave = vi.fn();
  bindOnlineStatus({ leave });
  showOnlineNotice({ title: 'OPPONENT LEFT', text: '<i>gone</i>' });
  expect(hidden('online-notice')).toBe(false);
  expect(byId('notice-title').textContent).toBe('OPPONENT LEFT');
  expect(byId('notice-text').textContent).toBe('<i>gone</i>');
  expect(document.activeElement).toBe(byId('btn-notice-title'));
  byId('btn-notice-title').click();
  expect(leave).toHaveBeenCalledOnce();
  showOnlineNotice(null);
  expect(hidden('online-notice')).toBe(true);
});
