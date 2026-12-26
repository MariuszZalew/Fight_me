// @vitest-environment jsdom
// Tests that a button gives up focus after a pointer click and keeps it after a key press.
import { test, expect, beforeAll, vi } from 'vitest';
import { bindMenus } from '../../src/ui/menus.js';
import { loadPage, byId } from './page.js';

beforeAll(() => {
  loadPage();
  bindMenus(new Proxy({}, { get: () => vi.fn() }));
});

const click = (element, detail) =>
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));

test('a pointer click leaves no focus on the button', () => {
  const button = document.querySelector('.mode-btn');
  button.focus();
  click(button.querySelector('span'), 1);
  expect(document.activeElement).toBe(document.body);
});

test('a click made with the keyboard keeps the focus', () => {
  const button = byId('btn-start');
  button.focus();
  click(button, 0);
  expect(document.activeElement).toBe(button);
});

test('a pointer click that moves the focus to another button clears that focus too', () => {
  const button = byId('btn-create-room');
  button.addEventListener('click', () => byId('btn-cancel-room').focus());
  button.focus();
  click(button, 1);
  expect(document.activeElement).toBe(document.body);
});
