// @vitest-environment jsdom
// Tests for keyboard and touch listeners feeding the input state.
import { test, expect, beforeEach, vi } from 'vitest';
import { InputState } from '../../src/input/input-state.js';
import { bindKeyboard } from '../../src/input/keyboard.js';
import { bindTouchButtons } from '../../src/input/touch.js';
import { loadPage } from './page.js';

const press = (code, type = 'keydown', options = {}) => {
  const event = new KeyboardEvent(type, { code, cancelable: true, ...options });
  window.dispatchEvent(event);
  return event;
};

const pointer = (element, type, pointerId = 1) => {
  const event = new Event(type, { cancelable: true });
  event.pointerId = pointerId;
  element.dispatchEvent(event);
};

const callbacks = () => ({
  onGesture: vi.fn(),
  onPause: vi.fn(),
  onMute: vi.fn(),
  onConfirm: vi.fn(() => false),
  onBlur: vi.fn(),
});

beforeEach(loadPage);

test('keys push actions, double taps dash and system keys call back', () => {
  const input = new InputState();
  const spies = callbacks();
  bindKeyboard(input, spies);
  expect(press('KeyJ').defaultPrevented).toBe(true);
  expect(input.consume(0, ['light'])).toBe('light');
  press('KeyD');
  press('KeyD', 'keyup');
  press('KeyD');
  expect(input.consume(0, ['dash'])).toBe('dash');
  expect(input.readHeld(0).right).toBe(true);
  press('Escape');
  press('KeyM');
  press('Space');
  expect(spies.onPause).toHaveBeenCalledTimes(1);
  expect(spies.onMute).toHaveBeenCalledTimes(1);
  expect(spies.onConfirm).toHaveBeenCalledWith('Space');
  window.dispatchEvent(new Event('blur'));
  expect(input.readHeld(0).right).toBe(false);
  expect(spies.onBlur).toHaveBeenCalledTimes(1);
});

test('a confirmed key and a repeated key push no action', () => {
  const input = new InputState();
  bindKeyboard(input, { ...callbacks(), onConfirm: () => true });
  press('Space');
  press('KeyK', 'keydown', { repeat: true });
  expect(input.consume(0, ['jump', 'heavy'])).toBeNull();
  press('Space', 'keyup');
});

test('touch buttons hold directions and push actions', () => {
  const input = new InputState();
  const spies = callbacks();
  bindTouchButtons(input, spies);
  const left = document.querySelector('[data-touch="left"]');
  pointer(left, 'pointerdown');
  expect(left.classList.contains('pressed')).toBe(true);
  expect(input.readHeld(0).left).toBe(true);
  pointer(left, 'pointerup');
  expect(input.readHeld(0).left).toBe(false);
  pointer(left, 'pointerdown');
  expect(input.consume(0, ['dash'])).toBe('dash');
  pointer(document.querySelector('[data-touch="jump"]'), 'pointerdown', 2);
  pointer(document.querySelector('[data-touch="heavy"]'), 'pointerdown', 3);
  expect(input.consume(0, ['jump'])).toBe('jump');
  expect(input.consume(0, ['heavy'])).toBe('heavy');
  expect(spies.onGesture).toHaveBeenCalledTimes(4);
});
