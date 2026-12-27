// Network-fed input state and the capture of the local frame.
import { describe, expect, test } from 'vitest';
import { STEP } from '../../src/config/constants.js';
import { InputState } from '../../src/input/input-state.js';
import { OnlineInput, captureFrame } from '../../src/net/online-input.js';

describe('OnlineInput', () => {
  test('reads the held state and actions that the frames carry', () => {
    const input = new OnlineInput();
    input.applyFrames([
      { held: 1, actions: ['light', 'dash'] },
      { held: 6, actions: ['jump'] },
    ]);
    expect(input.readHeld(0)).toEqual({ left: true, right: false, down: false, jump: false });
    expect(input.readHeld(1)).toEqual({ left: false, right: true, down: true, jump: false });
    expect(input.consume(0, ['dash'])).toBe('dash');
    expect(input.consume(0, ['light'])).toBe('light');
    expect(input.consume(1, ['jump'])).toBe('jump');
  });

  test('ignores the local keyboard and keeps the network state on release', () => {
    const input = new OnlineInput();
    input.held.add('KeyA');
    input.applyFrames([
      { held: 2, actions: [] },
      { held: 0, actions: [] },
    ]);
    input.releaseAll();
    expect(input.readHeld(0)).toEqual({ left: false, right: true, down: false, jump: false });
  });
});

describe('captureFrame', () => {
  test('takes the held keys and drains the actions of player 0', () => {
    const local = new InputState();
    local.mode = 'online';
    local.held.add('ArrowLeft').add('KeyD').add('KeyS');
    local.pushAction(0, 'light');
    local.pushAction(0, 'jump');
    expect(captureFrame(local)).toEqual({ held: 7, actions: ['light', 'jump'] });
    expect(captureFrame(local)).toEqual({ held: 7, actions: [] });
  });

  test('reads the touch buttons and advances the double-tap clock', () => {
    const local = new InputState();
    local.touchHeld[0].add('down');
    expect(captureFrame(local).held).toBe(4);
    expect(local.simTime).toBeCloseTo(STEP);
  });
});
