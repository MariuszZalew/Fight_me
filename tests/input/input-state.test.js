// Checks the input buffer, held keys and key bindings.
import { test, expect, describe } from 'vitest';
import { InputState } from '../../src/input/input-state.js';
import {
  SOLO_BINDINGS,
  TWO_PLAYER_BINDINGS,
  GAME_KEYS,
  bindingsForMode,
} from '../../src/config/key-bindings.js';

describe('InputState', () => {
  test('starts in enabled solo mode with old tap times', () => {
    const input = new InputState();
    expect(input.mode).toBe('solo');
    expect(input.enabled).toBe(true);
    expect(input.lastKeyTap).toEqual([
      { left: -9, right: -9 },
      { left: -9, right: -9 },
    ]);
    expect(input.touchTapTimes).toEqual(input.lastKeyTap);
  });

  test('consume takes the first wanted action in priority order', () => {
    const input = new InputState();
    input.pushAction(0, 'light');
    input.pushAction(0, 'heavy');
    expect(input.consume(0, ['ult', 'heavy', 'light'])).toBe('heavy');
    expect(input.consume(0, ['ult', 'heavy', 'light'])).toBe('light');
    expect(input.consume(0, ['ult', 'heavy', 'light'])).toBe(null);
    expect(input.consume(1, ['light'])).toBe(null);
  });

  test('buffer keeps the six newest actions', () => {
    const input = new InputState();
    for (const action of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) input.pushAction(0, action);
    expect(input.buf[0].map((entry) => entry.action)).toEqual(['b', 'c', 'd', 'e', 'f', 'g']);
  });

  test('a buffered action expires after 0.18 s', () => {
    const input = new InputState();
    input.pushAction(0, 'light');
    input.update(0.17);
    expect(input.buf[0]).toHaveLength(1);
    input.update(0.02);
    expect(input.buf[0]).toHaveLength(0);
    expect(input.simTime).toBeCloseTo(0.19, 10);
  });

  test('readHeld merges keys of the active mode with touch', () => {
    const input = new InputState();
    input.held.add('ArrowLeft');
    input.held.add('Space');
    input.touchHeld[0].add('down');
    expect(input.readHeld(0)).toEqual({ left: true, right: false, down: true, jump: true });
    input.mode = 'two';
    expect(input.readHeld(0)).toEqual({ left: false, right: false, down: true, jump: false });
    expect(input.readHeld(1)).toEqual({ left: true, right: false, down: false, jump: false });
  });

  test('releaseAll drops held keys and touches but keeps the buffers', () => {
    const input = new InputState();
    input.held.add('KeyA');
    input.touchHeld[0].add('left');
    input.touchHeld[1].add('right');
    input.pushAction(0, 'light');
    input.releaseAll();
    expect(input.held.size + input.touchHeld[0].size + input.touchHeld[1].size).toBe(0);
    expect(input.buf[0]).toHaveLength(1);
    input.clearBuffers();
    expect(input.buf[0]).toHaveLength(0);
  });
});

describe('key bindings', () => {
  test('bindingsForMode picks the table', () => {
    expect(bindingsForMode('solo')).toBe(SOLO_BINDINGS);
    expect(bindingsForMode('two')).toBe(TWO_PLAYER_BINDINGS);
    expect(SOLO_BINDINGS).toHaveLength(1);
    expect(TWO_PLAYER_BINDINGS).toHaveLength(2);
  });

  test('tables and game keys', () => {
    expect(SOLO_BINDINGS[0].jump).toEqual(['KeyW', 'ArrowUp', 'Space']);
    expect(TWO_PLAYER_BINDINGS[1].dash).toEqual(['ShiftRight', 'Period']);
    const bound = [...SOLO_BINDINGS, ...TWO_PLAYER_BINDINGS].flatMap((keys) => Object.values(keys));
    expect(bound.flat()).toEqual(expect.arrayContaining([...GAME_KEYS]));
    expect(GAME_KEYS.has('Space')).toBe(true);
    expect(GAME_KEYS.has('Period')).toBe(false);
  });
});
