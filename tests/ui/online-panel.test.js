// @vitest-environment jsdom
// Tests for the online lobby on the title screen: views, form, copy button and messages.
import { test, expect, beforeEach, afterEach, vi } from 'vitest';
import { bindOnlinePanel, endMessage, showOnlineView } from '../../src/ui/online-panel.js';
import { loadPage, byId } from './page.js';

const hidden = (id) => byId(id).closest('.hidden') !== null;
const status = () => byId('online-status-text').textContent;

let handlers;

beforeEach(() => {
  loadPage();
  byId('online-panel').classList.remove('hidden');
  handlers = { create: vi.fn(), join: vi.fn(), cancel: vi.fn() };
  bindOnlinePanel(handlers);
});

afterEach(() => {
  vi.useRealTimers();
  delete navigator.clipboard;
});

const setClipboard = (writeText) =>
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

test('create, join and cancel call their handlers, join with the raw text', () => {
  byId('btn-create-room').click();
  byId('join-code').value = 'k7m-pq';
  byId('btn-join-room').click();
  byId('btn-cancel-room').click();
  expect(handlers.create).toHaveBeenCalledOnce();
  expect(handlers.join).toHaveBeenCalledExactlyOnceWith('k7m-pq');
  expect(handlers.cancel).toHaveBeenCalledOnce();
});

test('the code field is labelled and leaves room for a separated code', () => {
  const field = byId('join-code');
  expect(field.labels[0].textContent).toContain('CODE');
  expect(field.maxLength).toBeGreaterThanOrEqual('K 7 M P Q'.length);
  expect(field.getAttribute('autocomplete')).toBe('off');
  expect(field.getAttribute('autocapitalize')).toBe('characters');
  expect(field.getAttribute('spellcheck')).toBe('false');
});

test('idle shows create and join, with the error as text in the live region', () => {
  showOnlineView({ name: 'idle', error: '<b>No room</b>' });
  expect([hidden('btn-create-room'), hidden('join-form'), hidden('btn-cancel-room')]).toEqual([
    false,
    false,
    true,
  ]);
  expect(status()).toBe('<b>No room</b>');
  expect(byId('online-status').classList.contains('error')).toBe(true);
  expect(byId('online-status').getAttribute('aria-live')).toBe('polite');
  showOnlineView({ name: 'idle' });
  expect(status()).toBe('');
  expect(byId('online-status').classList.contains('error')).toBe(false);
});

test('opening offers cancel but no code to copy yet', () => {
  showOnlineView({ name: 'opening' });
  expect([hidden('btn-create-room'), hidden('btn-cancel-room'), hidden('btn-copy-code')]).toEqual([
    true,
    false,
    true,
  ]);
  expect(status()).toContain('Creating');
});

test('hosting shows the code, copy and cancel', () => {
  showOnlineView({ name: 'hosting', code: 'K7MPQ' });
  expect(byId('room-code').textContent).toBe('K7MPQ');
  expect([hidden('btn-copy-code'), hidden('btn-cancel-room')]).toEqual([false, false]);
  expect(status()).toContain('Waiting for your opponent');
});

test('joining shows the code without copy, connected keeps cancel', () => {
  showOnlineView({ name: 'joining', code: 'K7MPQ' });
  expect(byId('room-code').textContent).toBe('K7MPQ');
  expect([hidden('btn-copy-code'), hidden('btn-cancel-room')]).toEqual([true, false]);
  expect(status()).toContain('Connecting');
  showOnlineView({ name: 'connected' });
  expect(byId('room-code').textContent).toBe('K7MPQ');
  expect(hidden('btn-cancel-room')).toBe(false);
  expect(status()).toContain('Opponent found');
});

test('focus follows only when the focused control disappears', () => {
  byId('btn-create-room').focus();
  showOnlineView({ name: 'opening' });
  expect(document.activeElement).toBe(byId('btn-cancel-room'));
  showOnlineView({ name: 'hosting', code: 'K7MPQ' });
  expect(document.activeElement).toBe(byId('btn-copy-code'));
  showOnlineView({ name: 'idle' });
  expect(document.activeElement).toBe(byId('btn-create-room'));
  byId('btn-sound-title').focus();
  showOnlineView({ name: 'joining', code: 'K7MPQ' });
  expect(document.activeElement).toBe(byId('btn-sound-title'));
  byId('btn-cancel-room').focus();
  showOnlineView({ name: 'idle', error: 'No room' });
  expect(document.activeElement).toBe(byId('join-code'));
  showOnlineView({ name: 'connected' });
  expect(document.activeElement).toBe(byId('btn-cancel-room'));
});

test('copy writes the code and says so for a moment', async () => {
  vi.useFakeTimers();
  const writeText = vi.fn().mockResolvedValue();
  setClipboard(writeText);
  showOnlineView({ name: 'hosting', code: 'K7MPQ' });
  byId('btn-copy-code').click();
  await vi.advanceTimersByTimeAsync(0);
  expect(writeText).toHaveBeenCalledWith('K7MPQ');
  expect(byId('btn-copy-code').textContent.trim()).toBe('COPIED');
  await vi.advanceTimersByTimeAsync(2000);
  expect(byId('btn-copy-code').textContent.trim()).toBe('COPY');
});

test.each([
  ['refused', () => setClipboard(vi.fn().mockRejectedValue(new Error('denied')))],
  ['missing', () => {}],
])('a %s clipboard selects the code instead', async (_, prepare) => {
  prepare();
  showOnlineView({ name: 'hosting', code: 'K7MPQ' });
  byId('btn-copy-code').click();
  await vi.waitFor(() => expect(String(getSelection())).toBe('K7MPQ'));
  expect(byId('btn-copy-code').textContent.trim()).toBe('SELECTED');
  expect(status()).toContain('by hand');
});

test('every end reason has its own title and text', () => {
  const reasons = [
    'not-found',
    'network',
    'timeout',
    'unsupported',
    'full',
    'version',
    'left',
    'lost',
    'desync',
    'bad-code',
  ];
  const messages = reasons.map(endMessage);
  for (const { title, text } of messages) {
    expect(title).toMatch(/\S/);
    expect(text).toMatch(/\.$/);
  }
  expect(new Set(messages.map(({ text }) => text)).size).toBe(reasons.length);
});
