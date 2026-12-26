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

test.each(['ctrlKey', 'metaKey', 'altKey'])('a shortcut with %s is left alone', (modifier) => {
  const input = new InputState();
  const spies = callbacks();
  bindKeyboard(input, spies);
  for (const code of ['KeyD', 'KeyM', 'KeyP', 'Space']) {
    expect(press(code, 'keydown', { [modifier]: true }).defaultPrevented).toBe(false);
  }
  expect(input.held.size).toBe(0);
  expect(spies.onMute).not.toHaveBeenCalled();
  expect(spies.onPause).not.toHaveBeenCalled();
  expect(spies.onConfirm).not.toHaveBeenCalled();
});

test('a key held before Ctrl is still released', () => {
  const input = new InputState();
  bindKeyboard(input, callbacks());
  press('KeyD');
  press('KeyD', 'keyup', { ctrlKey: true });
  expect(input.held.has('KeyD')).toBe(false);
});

const pressOn = (element, code) => {
  const event = new KeyboardEvent('keydown', { code, cancelable: true, bubbles: true });
  element.dispatchEvent(event);
  return event;
};

test.each(['input', 'textarea', 'select'])('typing into a %s reaches no game key', (tag) => {
  const input = new InputState();
  const spies = callbacks();
  bindKeyboard(input, spies);
  const field = document.body.appendChild(document.createElement(tag));
  for (const code of ['KeyW', 'KeyJ', 'KeyM', 'KeyP', 'Enter', 'Space', 'Escape']) {
    expect(pressOn(field, code).defaultPrevented).toBe(false);
  }
  expect(input.held.size).toBe(0);
  expect(input.consume(0, ['jump', 'light'])).toBeNull();
  expect(spies.onMute).not.toHaveBeenCalled();
  expect(spies.onPause).not.toHaveBeenCalled();
  expect(spies.onConfirm).not.toHaveBeenCalled();
});

test('Space and Enter belong to a focused button, other keys work', () => {
  const input = new InputState();
  const spies = callbacks();
  bindKeyboard(input, spies);
  const label = document.querySelector('#btn-start .cta-text');
  for (const code of ['Space', 'Enter']) {
    expect(pressOn(label, code).defaultPrevented).toBe(false);
  }
  expect(spies.onConfirm).not.toHaveBeenCalled();
  expect(input.held.size).toBe(0);
  expect(pressOn(label, 'KeyM').defaultPrevented).toBe(false);
  expect(pressOn(label, 'KeyJ').defaultPrevented).toBe(true);
  expect(spies.onMute).toHaveBeenCalledTimes(1);
  expect(input.consume(0, ['light'])).toBe('light');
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
